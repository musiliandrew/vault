"""
Transactional services for .vault:
- Permission resolution (Owner vs. Collaborator Direct Edit vs. Collaborator Propose-Only)
- Publishing immutable revisions with AES-256-GCM envelope encryption
- Creating & reviewing collaborator ChangeProposals (Owner/Admin approves/rejects collaborator changes)
- Non-destructive Rollbacks (v12 -> rollback to v10 -> creates v13)
- Cross-environment Promotion (dev -> staging -> prod)
- KMS key reference initialization
"""

import hashlib
import secrets
from typing import Any, Dict, List, Optional, Tuple
from django.db import transaction
from django.utils import timezone

from .crypto import (
    CURRENT_KEK_VERSION,
    decrypt_secret_envelope,
    encrypt_secret_envelope,
    rewrap_envelope_kek,
)
from .models import (
    ApiToken,
    AuditEvent,
    ChangeProposal,
    ConfigurationRevision,
    EncryptionKeyReference,
    Environment,
    EnvironmentPermission,
    EnvironmentVariable,
    MachineIdentity,
    Project,
    ProjectMember,
    RevisionVariable,
    User,
    Workspace,
    WorkspaceMember,
)


def record_audit_event(
    workspace: Workspace,
    actor: Optional[User],
    event_type: str,
    summary: str,
    project: Optional[Project] = None,
    environment_name: str = "",
    metadata: Optional[Dict[str, Any]] = None,
    actor_label_override: str = "",
) -> AuditEvent:
    actor_label = (
        actor_label_override
        or (f"{actor.name} (@{actor.handle})" if actor else "System / Machine Identity")
    )
    return AuditEvent.objects.create(
        workspace=workspace,
        project=project,
        environment_name=environment_name,
        actor=actor,
        actor_label=actor_label,
        event_type=event_type,
        summary=summary,
        metadata=metadata or {},
    )


def get_effective_env_permission(
    user: User, environment: Environment
) -> Tuple[str, str, str]:
    """
    Returns (project_role, read_access, write_mode) for a user on an environment.
    Owners and Admins always have ("OWNER"/"ADMIN", "READ_AND_PULL", "DIRECT_EDIT").
    """
    project = environment.project
    if project.workspace.owner_id == user.id:
        return ("OWNER", "READ_AND_PULL", "DIRECT_EDIT")

    member = ProjectMember.objects.filter(project=project, user=user).first()
    if not member:
        ws_member = WorkspaceMember.objects.filter(
            workspace=project.workspace, user=user
        ).first()
        if ws_member and ws_member.role in ("OWNER", "ADMIN"):
            return (ws_member.role, "READ_AND_PULL", "DIRECT_EDIT")
        return ("NONE", "NONE", "NONE")

    if member.role in ("OWNER", "ADMIN"):
        return (member.role, "READ_AND_PULL", "DIRECT_EDIT")

    if member.role == "VIEWER":
        return ("VIEWER", "METADATA_ONLY", "NONE")

    env_perm = EnvironmentPermission.objects.filter(
        project_member=member, environment=environment
    ).first()
    if env_perm:
        return (member.role, env_perm.read_access, env_perm.write_mode)

    # Default fallback for Developer role
    default_write = (
        "PROPOSE_ONLY"
        if environment.env_type == "PRODUCTION"
        or environment.require_approval_for_contributors
        else "DIRECT_EDIT"
    )
    return (member.role, "READ_AND_PULL", default_write)


@transaction.atomic
def publish_environment_revision(
    environment: Environment,
    author: User,
    variables_dict: Dict[str, str],
    commit_message: str,
    approved_by: Optional[User] = None,
    is_rollback: bool = False,
    restored_from_revision_number: Optional[int] = None,
    shared_keys: Optional[List[str]] = None,
) -> ConfigurationRevision:
    """
    Atomically encrypts and saves a new full state of variables for `environment`
    and creates a new immutable ConfigurationRevision (vN+1).
    """
    project = environment.project
    workspace = project.workspace

    existing_vars = {
        v.key: v for v in EnvironmentVariable.objects.filter(environment=environment)
    }
    shared_set = set(shared_keys or [])

    changed_keys_summary = []
    new_envelopes = {}

    # Identify added and updated keys
    for key, raw_value in sorted(variables_dict.items()):
        clean_key = key.strip()
        if not clean_key:
            continue
        env_blob = encrypt_secret_envelope(
            plaintext=raw_value,
            workspace_id=str(workspace.id),
            project_id=str(project.id),
            environment_id=str(environment.id),
            variable_key=clean_key,
        )
        new_envelopes[clean_key] = env_blob

        if clean_key not in existing_vars:
            changed_keys_summary.append(
                {
                    "action": "+",
                    "key": clean_key,
                    "fingerprint": env_blob.value_fingerprint[:12],
                }
            )
        elif existing_vars[clean_key].value_fingerprint != env_blob.value_fingerprint:
            changed_keys_summary.append(
                {
                    "action": "~",
                    "key": clean_key,
                    "fingerprint": env_blob.value_fingerprint[:12],
                    "previous_fingerprint": existing_vars[
                        clean_key
                    ].value_fingerprint[:12],
                }
            )

    # Identify removed keys
    for old_key, old_var in existing_vars.items():
        if old_key not in new_envelopes:
            changed_keys_summary.append(
                {
                    "action": "-",
                    "key": old_key,
                    "fingerprint": old_var.value_fingerprint[:12],
                }
            )

    # Replace active EnvironmentVariable rows
    EnvironmentVariable.objects.filter(environment=environment).exclude(
        key__in=list(new_envelopes.keys())
    ).delete()

    for clean_key, env_blob in new_envelopes.items():
        is_shared = (
            clean_key in shared_set
            or (
                clean_key in existing_vars
                and existing_vars[clean_key].is_shared_config
            )
        )
        EnvironmentVariable.objects.update_or_create(
            environment=environment,
            key=clean_key,
            defaults={
                "is_shared_config": is_shared,
                "ciphertext": env_blob.ciphertext,
                "iv": env_blob.iv,
                "auth_tag": env_blob.auth_tag,
                "encrypted_dek": env_blob.encrypted_dek,
                "kek_version": env_blob.kek_version,
                "aad_context": env_blob.aad_context,
                "value_fingerprint": env_blob.value_fingerprint,
                "updated_by": author,
            },
        )

    parent_rev = (
        ConfigurationRevision.objects.filter(environment=environment)
        .order_by("-revision_number")
        .first()
    )
    next_rev_num = (
        (parent_rev.revision_number + 1)
        if parent_rev
        else (environment.current_revision_number + 1)
    )

    revision = ConfigurationRevision.objects.create(
        environment=environment,
        revision_number=next_rev_num,
        parent_revision=parent_rev,
        author=author,
        approved_by=approved_by,
        commit_message=commit_message,
        changed_keys_summary=changed_keys_summary,
        is_rollback=is_rollback,
        restored_from_revision_number=restored_from_revision_number,
    )

    # Create immutable RevisionVariable snapshot entries
    snapshot_objs = []
    for clean_key, env_blob in new_envelopes.items():
        is_shared = (
            clean_key in shared_set
            or (
                clean_key in existing_vars
                and existing_vars[clean_key].is_shared_config
            )
        )
        snapshot_objs.append(
            RevisionVariable(
                revision=revision,
                key=clean_key,
                is_shared_config=is_shared,
                ciphertext=env_blob.ciphertext,
                iv=env_blob.iv,
                auth_tag=env_blob.auth_tag,
                encrypted_dek=env_blob.encrypted_dek,
                kek_version=env_blob.kek_version,
                aad_context=env_blob.aad_context,
                value_fingerprint=env_blob.value_fingerprint,
            )
        )
    RevisionVariable.objects.bulk_create(snapshot_objs)

    environment.current_revision_number = next_rev_num
    environment.save(update_fields=["current_revision_number", "updated_at"])
    project.save(update_fields=["updated_at"])

    event_type = "revision.rollback" if is_rollback else "revision.publish"
    record_audit_event(
        workspace=workspace,
        project=project,
        environment_name=environment.slug,
        actor=approved_by or author,
        event_type=event_type,
        summary=f"Published v{next_rev_num} on {project.slug}/{environment.slug}: {commit_message}",
        metadata={
            "revision": f"v{next_rev_num}",
            "author": author.handle if author else "system",
            "approved_by": approved_by.handle if approved_by else None,
            "changed_keys": [c["key"] for c in changed_keys_summary],
            "is_rollback": is_rollback,
        },
    )
    return revision


@transaction.atomic
def create_change_proposal(
    environment: Environment,
    author: User,
    variables_dict: Dict[str, str],
    commit_message: str,
) -> ChangeProposal:
    """
    Encrypts a collaborator's proposed full state and records a PENDING ChangeProposal
    waiting for Owner/Admin to approve.
    """
    project = environment.project
    workspace = project.workspace
    existing_vars = {
        v.key: v for v in EnvironmentVariable.objects.filter(environment=environment)
    }

    encrypted_ops = []
    diff_summary = []

    for key, raw_value in sorted(variables_dict.items()):
        clean_key = key.strip()
        if not clean_key:
            continue
        env_blob = encrypt_secret_envelope(
            plaintext=raw_value,
            workspace_id=str(workspace.id),
            project_id=str(project.id),
            environment_id=str(environment.id),
            variable_key=clean_key,
        )
        action = "UNCHANGED"
        if clean_key not in existing_vars:
            action = "+"
        elif existing_vars[clean_key].value_fingerprint != env_blob.value_fingerprint:
            action = "~"

        if action in ("+", "~"):
            diff_summary.append(
                {
                    "action": action,
                    "key": clean_key,
                    "fingerprint": env_blob.value_fingerprint[:12],
                }
            )

        encrypted_ops.append(
            {
                "op": "SET",
                "key": clean_key,
                "ciphertext": env_blob.ciphertext,
                "iv": env_blob.iv,
                "auth_tag": env_blob.auth_tag,
                "encrypted_dek": env_blob.encrypted_dek,
                "kek_version": env_blob.kek_version,
                "aad_context": env_blob.aad_context,
                "value_fingerprint": env_blob.value_fingerprint,
            }
        )

    new_keys_set = {k.strip() for k in variables_dict.keys() if k.strip()}
    for old_key, old_var in existing_vars.items():
        if old_key not in new_keys_set:
            diff_summary.append(
                {
                    "action": "-",
                    "key": old_key,
                    "fingerprint": old_var.value_fingerprint[:12],
                }
            )

    proposal = ChangeProposal.objects.create(
        environment=environment,
        base_revision_number=environment.current_revision_number,
        author=author,
        commit_message=commit_message,
        status="PENDING",
        encrypted_operations=encrypted_ops,
        diff_summary=diff_summary,
    )

    record_audit_event(
        workspace=workspace,
        project=project,
        environment_name=environment.slug,
        actor=author,
        event_type="proposal.create",
        summary=f"@{author.handle} proposed changes to {project.slug}/{environment.slug}: {commit_message}",
        metadata={
            "proposal_id": str(proposal.id),
            "base_revision": f"v{environment.current_revision_number}",
            "changed_keys": [d["key"] for d in diff_summary],
        },
    )
    return proposal


@transaction.atomic
def review_change_proposal(
    proposal: ChangeProposal,
    reviewer: User,
    decision: str,  # "APPROVE" or "REJECT"
    review_note: str = "",
) -> Tuple[ChangeProposal, Optional[ConfigurationRevision]]:
    """
    Allows the Owner/Admin to approve or reject a collaborator's ChangeProposal.
    When approved, decrypts the proposed envelopes in memory and atomically mints a new immutable revision.
    """
    if proposal.status != "PENDING":
        raise ValueError("Proposal has already been reviewed.")

    environment = proposal.environment
    project = environment.project
    workspace = project.workspace

    if decision.upper() == "REJECT":
        proposal.status = "REJECTED"
        proposal.reviewed_by = reviewer
        proposal.review_note = review_note or "Rejected by project owner"
        proposal.reviewed_at = timezone.now()
        proposal.save()

        record_audit_event(
            workspace=workspace,
            project=project,
            environment_name=environment.slug,
            actor=reviewer,
            event_type="proposal.reject",
            summary=f"@{reviewer.handle} rejected proposal from @{proposal.author.handle} on {project.slug}/{environment.slug}",
            metadata={"proposal_id": str(proposal.id), "note": proposal.review_note},
        )
        return (proposal, None)

    # Reconstruct plaintext dictionary in memory from proposal's encrypted operations
    variables_dict: Dict[str, str] = {}
    for item in proposal.encrypted_operations:
        if item.get("op") == "SET":
            key = item["key"]
            plaintext = decrypt_secret_envelope(
                ciphertext_b64=item["ciphertext"],
                iv_b64=item["iv"],
                auth_tag_b64=item["auth_tag"],
                encrypted_dek=item["encrypted_dek"],
                kek_version=item["kek_version"],
                stored_aad_context=item["aad_context"],
                workspace_id=str(workspace.id),
                project_id=str(project.id),
                environment_id=str(environment.id),
                variable_key=key,
            )
            variables_dict[key] = plaintext

    revision = publish_environment_revision(
        environment=environment,
        author=proposal.author,
        approved_by=reviewer,
        variables_dict=variables_dict,
        commit_message=proposal.commit_message,
    )

    proposal.status = "APPROVED"
    proposal.reviewed_by = reviewer
    proposal.review_note = review_note or "Approved & published"
    proposal.published_revision_number = revision.revision_number
    proposal.reviewed_at = timezone.now()
    proposal.save()

    return (proposal, revision)


@transaction.atomic
def rollback_environment_to_revision(
    environment: Environment,
    target_revision_number: int,
    actor: User,
) -> ConfigurationRevision:
    """
    Restores the encrypted snapshot from `target_revision_number` and mints a NEW revision (e.g., v12 -> rollback to v10 -> creates v13).
    Never deletes historical revisions.
    """
    target_rev = ConfigurationRevision.objects.filter(
        environment=environment, revision_number=target_revision_number
    ).first()
    if not target_rev:
        raise ValueError(f"Revision v{target_revision_number} not found.")

    project = environment.project
    workspace = project.workspace
    snapshot_vars = RevisionVariable.objects.filter(revision=target_rev)

    restored_dict: Dict[str, str] = {}
    shared_keys: List[str] = []
    for sv in snapshot_vars:
        plaintext = decrypt_secret_envelope(
            ciphertext_b64=sv.ciphertext,
            iv_b64=sv.iv,
            auth_tag_b64=sv.auth_tag,
            encrypted_dek=sv.encrypted_dek,
            kek_version=sv.kek_version,
            stored_aad_context=sv.aad_context,
            workspace_id=str(workspace.id),
            project_id=str(project.id),
            environment_id=str(environment.id),
            variable_key=sv.key,
        )
        restored_dict[sv.key] = plaintext
        if sv.is_shared_config:
            shared_keys.append(sv.key)

    return publish_environment_revision(
        environment=environment,
        author=actor,
        variables_dict=restored_dict,
        commit_message=f"Rolled back to v{target_revision_number} snapshot ({target_rev.commit_message})",
        is_rollback=True,
        restored_from_revision_number=target_revision_number,
        shared_keys=shared_keys,
    )


def ensure_seeded_database() -> None:
    """
    Ensures the active KMS encryption key reference exists.
    No demo users, workspaces, or hardcoded credentials are seeded.
    """
    EncryptionKeyReference.objects.get_or_create(
        version=CURRENT_KEK_VERSION,
        defaults={
            "provider": "AWS-KMS / Local-KMS-Adapter",
            "algorithm": "AES-256-GCM",
            "is_active": True,
        },
    )
