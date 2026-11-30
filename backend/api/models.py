import uuid
from django.contrib.auth.models import AbstractUser
from django.db import models


class User(AbstractUser):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    name = models.CharField(max_length=150, blank=True)
    handle = models.CharField(max_length=64, unique=True)
    mfa_enabled = models.BooleanField(default=True)
    onboarded = models.BooleanField(default=True)

    def __str__(self):
        return f"{self.name or self.username} (@{self.handle})"


class EncryptionKeyReference(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    version = models.CharField(max_length=64, unique=True)  # e.g., "kms-kek-v1"
    provider = models.CharField(max_length=64, default="AWS-KMS / Local-KMS-Adapter")
    algorithm = models.CharField(max_length=64, default="AES-256-GCM")
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)
    rotated_at = models.DateTimeField(null=True, blank=True)

    def __str__(self):
        return f"{self.version} ({'active' if self.is_active else 'retired'})"


class Workspace(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    name = models.CharField(max_length=150)
    slug = models.SlugField(max_length=100, unique=True)
    plan = models.CharField(max_length=32, default="FREE_DEVELOPER")
    owner = models.ForeignKey(
        User, on_delete=models.CASCADE, related_name="owned_workspaces"
    )
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"{self.name} ({self.slug})"


class WorkspaceMember(models.Model):
    ROLE_CHOICES = [
        ("OWNER", "Owner"),
        ("ADMIN", "Admin"),
        ("DEVELOPER", "Developer"),
        ("VIEWER", "Viewer"),
    ]
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    workspace = models.ForeignKey(
        Workspace, on_delete=models.CASCADE, related_name="members"
    )
    user = models.ForeignKey(
        User, on_delete=models.CASCADE, related_name="workspace_memberships"
    )
    role = models.CharField(max_length=24, choices=ROLE_CHOICES, default="DEVELOPER")
    joined_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        unique_together = ("workspace", "user")


class Project(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    workspace = models.ForeignKey(
        Workspace, on_delete=models.CASCADE, related_name="projects"
    )
    name = models.CharField(max_length=150)
    slug = models.SlugField(max_length=120)
    description = models.TextField(blank=True)
    framework = models.CharField(max_length=64, default="Next.js / Django")
    repository_url = models.CharField(max_length=255, blank=True)
    is_archived = models.BooleanField(default=False)
    created_by = models.ForeignKey(
        User, on_delete=models.SET_NULL, null=True, related_name="created_projects"
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        unique_together = ("workspace", "slug")

    def __str__(self):
        return self.name


class ProjectMember(models.Model):
    ROLE_CHOICES = [
        ("OWNER", "Owner"),
        ("ADMIN", "Admin"),
        ("DEVELOPER", "Developer"),
        ("VIEWER", "Viewer"),
    ]
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    project = models.ForeignKey(
        Project, on_delete=models.CASCADE, related_name="members"
    )
    user = models.ForeignKey(
        User, on_delete=models.CASCADE, related_name="project_memberships"
    )
    role = models.CharField(max_length=24, choices=ROLE_CHOICES, default="DEVELOPER")
    invited_by = models.ForeignKey(
        User,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="dispatched_project_invites",
    )
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        unique_together = ("project", "user")


class Folder(models.Model):
    """
    A nestable folder inside a project. Each folder owns exactly one `.env`,
    backed by an Environment row (env_type="FOLDER") so it reuses encryption,
    revisions and rollback.
    """

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    project = models.ForeignKey(
        Project, on_delete=models.CASCADE, related_name="folders"
    )
    parent = models.ForeignKey(
        "self",
        on_delete=models.CASCADE,
        null=True,
        blank=True,
        related_name="children",
    )
    name = models.CharField(max_length=100)
    created_by = models.ForeignKey(
        User, on_delete=models.SET_NULL, null=True, related_name="created_folders"
    )
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["name"]

    def __str__(self):
        return f"{self.project.slug}/{self.name}"


class Environment(models.Model):
    ENV_TYPE_CHOICES = [
        ("DEVELOPMENT", "Development"),
        ("STAGING", "Staging"),
        ("PRODUCTION", "Production"),
        ("CUSTOM", "Custom"),
        ("FOLDER", "Folder"),
    ]
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    project = models.ForeignKey(
        Project, on_delete=models.CASCADE, related_name="environments"
    )
    folder = models.OneToOneField(
        Folder,
        on_delete=models.CASCADE,
        null=True,
        blank=True,
        related_name="env_file",
    )
    name = models.CharField(max_length=64)  # e.g., "development", "staging", "production"
    slug = models.SlugField(max_length=64)
    env_type = models.CharField(
        max_length=24, choices=ENV_TYPE_CHOICES, default="DEVELOPMENT"
    )
    description = models.CharField(max_length=255, blank=True)
    current_revision_number = models.PositiveIntegerField(default=0)
    require_approval_for_contributors = models.BooleanField(default=False)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        unique_together = ("project", "slug")

    def __str__(self):
        return f"{self.project.slug}/{self.slug}"


class EnvironmentPermission(models.Model):
    """
    Granular per-member, per-environment access & approval mode configured by the Owner.
    """

    READ_CHOICES = [
        ("NONE", "No Access"),
        ("METADATA_ONLY", "Metadata Only"),
        ("READ_AND_PULL", "Read & Pull"),
    ]
    WRITE_CHOICES = [
        ("NONE", "Read Only"),
        ("PROPOSE_ONLY", "Propose Changes (Owner Approval Required)"),
        ("DIRECT_EDIT", "Direct Edit (No Approval Needed)"),
    ]
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    project_member = models.ForeignKey(
        ProjectMember, on_delete=models.CASCADE, related_name="env_permissions"
    )
    environment = models.ForeignKey(
        Environment, on_delete=models.CASCADE, related_name="member_permissions"
    )
    read_access = models.CharField(
        max_length=24, choices=READ_CHOICES, default="READ_AND_PULL"
    )
    write_mode = models.CharField(
        max_length=24, choices=WRITE_CHOICES, default="PROPOSE_ONLY"
    )

    class Meta:
        unique_together = ("project_member", "environment")


class EnvironmentVariable(models.Model):
    """
    Active encrypted variable in an environment. Plaintext is NEVER stored in DB columns.
    """

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    environment = models.ForeignKey(
        Environment, on_delete=models.CASCADE, related_name="variables"
    )
    key = models.CharField(max_length=128)
    is_shared_config = models.BooleanField(
        default=False
    )  # Distinguishes shared config vs environment-specific secrets
    # Envelope encryption fields
    ciphertext = models.TextField()
    iv = models.CharField(max_length=64)
    auth_tag = models.CharField(max_length=64)
    encrypted_dek = models.TextField()
    kek_version = models.CharField(max_length=64)
    aad_context = models.CharField(max_length=512)
    value_fingerprint = models.CharField(max_length=64)
    updated_by = models.ForeignKey(
        User, on_delete=models.SET_NULL, null=True, related_name="updated_variables"
    )
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        unique_together = ("environment", "key")
        ordering = ["key"]


class ConfigurationRevision(models.Model):
    """
    Immutable configuration snapshot created on every direct save, rollback, promotion, or approved proposal.
    """

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    environment = models.ForeignKey(
        Environment, on_delete=models.CASCADE, related_name="revisions"
    )
    revision_number = models.PositiveIntegerField()  # 1 -> v1, 12 -> v12
    parent_revision = models.ForeignKey(
        "self",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="child_revisions",
    )
    author = models.ForeignKey(
        User, on_delete=models.SET_NULL, null=True, related_name="authored_revisions"
    )
    approved_by = models.ForeignKey(
        User,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="approved_revisions",
    )
    commit_message = models.CharField(max_length=255)
    changed_keys_summary = models.JSONField(
        default=list
    )  # List of { "action": "+" | "~" | "-", "key": "REDIS_URL", "fingerprint": "..." }
    is_rollback = models.BooleanField(default=False)
    restored_from_revision_number = models.PositiveIntegerField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        unique_together = ("environment", "revision_number")
        ordering = ["-revision_number"]


class RevisionVariable(models.Model):
    """
    Immutable encrypted variable entry belonging to a specific ConfigurationRevision snapshot.
    """

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    revision = models.ForeignKey(
        ConfigurationRevision, on_delete=models.CASCADE, related_name="snapshot_variables"
    )
    key = models.CharField(max_length=128)
    is_shared_config = models.BooleanField(default=False)
    ciphertext = models.TextField()
    iv = models.CharField(max_length=64)
    auth_tag = models.CharField(max_length=64)
    encrypted_dek = models.TextField()
    kek_version = models.CharField(max_length=64)
    aad_context = models.CharField(max_length=512)
    value_fingerprint = models.CharField(max_length=64)

    class Meta:
        unique_together = ("revision", "key")
        ordering = ["key"]


class ChangeProposal(models.Model):
    """
    Created when a collaborator whose write_mode is PROPOSE_ONLY saves changes.
    Requires the Owner/Admin to Approve before minting a new ConfigurationRevision.
    """

    STATUS_CHOICES = [
        ("PENDING", "Pending Owner Approval"),
        ("APPROVED", "Approved & Published"),
        ("REJECTED", "Rejected"),
    ]
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    environment = models.ForeignKey(
        Environment, on_delete=models.CASCADE, related_name="proposals"
    )
    base_revision_number = models.PositiveIntegerField()
    author = models.ForeignKey(
        User, on_delete=models.CASCADE, related_name="authored_proposals"
    )
    commit_message = models.CharField(max_length=255)
    status = models.CharField(max_length=24, choices=STATUS_CHOICES, default="PENDING")
    # Encrypted proposed operations: list of { action: 'SET'|'DELETE', key, ciphertext, iv, auth_tag, encrypted_dek, kek_version, aad_context, value_fingerprint }
    encrypted_operations = models.JSONField(default=list)
    diff_summary = models.JSONField(default=list)  # [{ action: '+'|'~'|'-', key }]
    reviewed_by = models.ForeignKey(
        User,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="reviewed_proposals",
    )
    review_note = models.CharField(max_length=255, blank=True)
    published_revision_number = models.PositiveIntegerField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    reviewed_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ["-created_at"]


class ApiToken(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    workspace = models.ForeignKey(
        Workspace, on_delete=models.CASCADE, related_name="api_tokens"
    )
    user = models.ForeignKey(
        User, on_delete=models.CASCADE, related_name="api_tokens"
    )
    project = models.ForeignKey(
        Project, on_delete=models.CASCADE, null=True, blank=True, related_name="api_tokens"
    )
    name = models.CharField(max_length=120)
    token_prefix = models.CharField(max_length=24)  # e.g., "vlt_cli_9a8f..."
    token_hash = models.CharField(max_length=128, unique=True)  # SHA-256 hash
    scopes = models.JSONField(default=list)  # ["env:read", "env:write"]
    is_revoked = models.BooleanField(default=False)
    last_used_at = models.DateTimeField(null=True, blank=True)
    expires_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)


class MachineIdentity(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    project = models.ForeignKey(
        Project, on_delete=models.CASCADE, related_name="machine_identities"
    )
    environment = models.ForeignKey(
        Environment, on_delete=models.CASCADE, related_name="machine_identities"
    )
    name = models.CharField(max_length=120)  # e.g., "GitHub Actions Prod Deploy"
    token_prefix = models.CharField(max_length=24)  # e.g., "vlt_mch_4d2e..."
    token_hash = models.CharField(max_length=128, unique=True)
    is_revoked = models.BooleanField(default=False)
    last_pulled_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)


class Invitation(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    project = models.ForeignKey(
        Project, on_delete=models.CASCADE, related_name="invitations"
    )
    email = models.EmailField()
    role = models.CharField(max_length=24, default="DEVELOPER")
    invited_by = models.ForeignKey(
        User, on_delete=models.CASCADE, related_name="sent_invitations"
    )
    status = models.CharField(max_length=24, default="PENDING")
    created_at = models.DateTimeField(auto_now_add=True)


class AuditEvent(models.Model):
    """
    Append-only security & configuration audit trail. Never records plaintext secrets.
    """

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    workspace = models.ForeignKey(
        Workspace, on_delete=models.CASCADE, related_name="audit_events"
    )
    project = models.ForeignKey(
        Project,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="audit_events",
    )
    environment_name = models.CharField(max_length=64, blank=True)
    actor = models.ForeignKey(
        User, on_delete=models.SET_NULL, null=True, blank=True, related_name="audit_events"
    )
    actor_label = models.CharField(max_length=120)
    event_type = models.CharField(max_length=64)  # e.g. "secret.reveal", "revision.publish", "proposal.approve"
    summary = models.CharField(max_length=255)
    metadata = models.JSONField(default=dict)  # Key names, revision numbers, IP/source—never secret values
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]
