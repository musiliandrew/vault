"""
Django REST Framework API endpoints for .vault:
- Auth & Session management (register, login, logout, password reset)
- Onboarding & Workspace/Project CRUD
- Environment variables (masked list, audited secret reveal, code-editor batch save)
- Revision publishing vs. Collaborator ChangeProposal routing (Owner approval gate)
- Immutable revision history, side-by-side diffs & non-destructive rollback
- Cross-environment promotion (dev -> staging -> prod)
- Project member permissions matrix (toggle collaborator between Direct Edit and Owner Approval)
- Security Center, KMS key rotation, API tokens, Machine Identities, and Audit trail
"""

import hashlib
import json
import os
import secrets
import urllib.error
import urllib.parse
import urllib.request
import uuid
from typing import Dict
from django.conf import settings
from django.db import transaction
from django.db.models import Q
from django.http import Http404
from django.shortcuts import get_object_or_404
from django.utils import timezone
from django.utils.text import slugify
from rest_framework import status
from rest_framework.decorators import api_view
from rest_framework.exceptions import AuthenticationFailed, PermissionDenied
from rest_framework.request import Request
from rest_framework.response import Response

from .crypto import (
    CURRENT_KEK_VERSION,
    decrypt_secret_envelope,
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
    Folder,
    Invitation,
    MachineIdentity,
    Project,
    ProjectMember,
    RevisionVariable,
    User,
    Workspace,
    WorkspaceMember,
)
from .services import (
    create_change_proposal,
    ensure_seeded_database,
    get_effective_env_permission,
    publish_environment_revision,
    record_audit_event,
    review_change_proposal,
    rollback_environment_to_revision,
)


def get_current_actor(request: Request) -> User:
    """
    Resolves the authenticated user via cryptographic SHA-256 Bearer token verification.
    - When `Authorization: Bearer <token>` is present, verifies the SHA-256 token hash
      against active (non-revoked) ApiTokens. Rejects invalid or revoked tokens immediately (401).
    - In production (`DJANGO_DEBUG=false`), a valid Bearer token is strictly required on all
      protected endpoints (header impersonation is disabled).
    """
    ensure_seeded_database()

    auth_header = request.headers.get("Authorization", "")
    if auth_header.startswith("Bearer "):
        raw_token = auth_header.replace("Bearer ", "").strip()
        if not raw_token:
            raise AuthenticationFailed("Empty Bearer token provided.")
        token_hash = hashlib.sha256(raw_token.encode("utf-8")).hexdigest()
        api_token = ApiToken.objects.filter(
            token_hash=token_hash, is_revoked=False
        ).first()
        if not api_token:
            raise AuthenticationFailed(
                "Invalid or revoked authentication token. Please sign in again."
            )
        if api_token.expires_at and api_token.expires_at < timezone.now():
            raise AuthenticationFailed("Authentication token has expired.")
        api_token.last_used_at = timezone.now()
        api_token.save(update_fields=["last_used_at"])
        return api_token.user

    # In production (DEBUG=False) or strict auth mode, never allow unauthenticated header fallback
    strict_auth = (
        not settings.DEBUG
        or os.environ.get("VAULT_STRICT_AUTH", "false").lower() == "true"
    )
    if strict_auth:
        raise AuthenticationFailed(
            "Authentication credentials were not provided. Please sign in."
        )

    actor_header = (
        request.headers.get("X-Vault-User")
        or request.query_params.get("actor")
    )
    if actor_header:
        user = (
            User.objects.filter(handle=actor_header).first()
            or User.objects.filter(email=actor_header).first()
        )
    else:
        user = User.objects.first()
    return user


def serialize_user(u: User) -> dict:
    return {
        "id": str(u.id),
        "name": u.name or u.username,
        "handle": u.handle,
        "email": u.email,
        "mfa_enabled": u.mfa_enabled,
        "onboarded": u.onboarded,
    }


def _get_actor_workspace(actor: User) -> Workspace:
    """
    Returns the user's own personal workspace (or the first workspace they are a member of).
    Creates a clean personal workspace if they don't have one yet.
    """
    ws = (
        Workspace.objects.filter(owner=actor).first()
        or Workspace.objects.filter(members__user=actor).first()
    )
    if not ws:
        slug_base = slugify(f"{actor.handle}-workspace") or f"ws-{secrets.token_hex(3)}"
        slug = slug_base
        idx = 1
        while Workspace.objects.filter(slug=slug).exists():
            idx += 1
            slug = f"{slug_base}-{idx}"
        ws = Workspace.objects.create(
            name=f"{actor.name or actor.handle}'s Workspace",
            slug=slug,
            plan="FREE_DEVELOPER",
            owner=actor,
        )
        WorkspaceMember.objects.get_or_create(
            workspace=ws, user=actor, defaults={"role": "OWNER"}
        )
    return ws


def models_Q_for_actor(actor: User, workspace: Workspace) -> Q:
    """
    Filters projects to only those inside the actor's own workspace OR projects where the actor was explicitly invited as a member.
    """
    return Q(workspace=workspace) | Q(members__user=actor)


def _issue_session_token(user: User, workspace: Workspace) -> str:
    raw_token = f"vlt_sess_{user.handle}_{secrets.token_hex(16)}"
    token_hash = hashlib.sha256(raw_token.encode("utf-8")).hexdigest()
    ApiToken.objects.create(
        workspace=workspace,
        user=user,
        name=f"Web Session ({user.handle})",
        token_prefix=f"{raw_token[:18]}...",
        token_hash=token_hash,
        scopes=["session:web", "env:read", "env:write"],
        last_used_at=timezone.now(),
    )
    return raw_token


@api_view(["GET", "POST"])
def auth_session_view(request: Request):
    """
    GET: Returns active user, available personas, and active workspace.
    POST: Login, register, or logout user with real password verification and session token issuance.
    """
    ensure_seeded_database()
    if request.method == "GET":
        actor = get_current_actor(request)
        all_users = User.objects.all().order_by("date_joined")
        workspace = (
            Workspace.objects.filter(owner=actor).first()
            or Workspace.objects.filter(members__user=actor).first()
            or Workspace.objects.first()
        )
        return Response(
            {
                "user": serialize_user(actor),
                "personas": [serialize_user(u) for u in all_users],
                "workspace": {
                    "id": str(workspace.id),
                    "name": workspace.name,
                    "slug": workspace.slug,
                    "plan": workspace.plan,
                    "owner_handle": workspace.owner.handle,
                }
                if workspace
                else None,
            }
        )

    action = request.data.get("action", "login")
    email_or_handle = (request.data.get("email") or "").strip().lower()
    password = request.data.get("password") or ""
    name = (request.data.get("name") or "").strip()

    if action == "reset_password":
        user = (
            User.objects.filter(email__iexact=email_or_handle).first()
            or User.objects.filter(handle__iexact=email_or_handle).first()
        )
        if not user:
            return Response(
                {"error": f"No account found for '{email_or_handle}'."},
                status=status.HTTP_404_NOT_FOUND,
            )
        new_password = request.data.get("new_password") or ""
        if len(new_password) < 6:
            return Response(
                {"error": "New password must be at least 6 characters."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        user.set_password(new_password)
        user.save()
        ws = Workspace.objects.first()
        if ws:
            record_audit_event(
                workspace=ws,
                actor=user,
                event_type="auth.password_reset",
                summary=f"@{user.handle} reset their account password",
            )
        return Response({"reset": True, "user": serialize_user(user)})

    if action == "logout":
        actor = get_current_actor(request)
        auth_header = request.headers.get("Authorization", "")
        if auth_header.startswith("Bearer "):
            raw_token = auth_header.replace("Bearer ", "").strip()
            token_hash = hashlib.sha256(raw_token.encode("utf-8")).hexdigest()
            ApiToken.objects.filter(token_hash=token_hash).update(is_revoked=True)
        ws = Workspace.objects.first()
        if ws and actor:
            record_audit_event(
                workspace=ws,
                actor=actor,
                event_type="auth.logout",
                summary=f"@{actor.handle} signed out of .vault",
            )
        return Response({"logged_out": True})

    if action == "register":
        if not email_or_handle or "@" not in email_or_handle:
            return Response(
                {"error": "Please enter a valid email address."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        if len(password) < 6:
            return Response(
                {"error": "Password must be at least 6 characters long."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        if User.objects.filter(email__iexact=email_or_handle).exists():
            return Response(
                {
                    "error": f"An account with email '{email_or_handle}' already exists. Please sign in instead."
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        handle = slugify(name or email_or_handle.split("@")[0] or "dev").replace(
            "-", ""
        )
        if not handle:
            handle = f"dev{secrets.token_hex(2)}"
        base_handle = handle
        counter = 1
        while User.objects.filter(handle=handle).exists():
            counter += 1
            handle = f"{base_handle}{counter}"

        with transaction.atomic():
            user = User.objects.create(
                username=handle,
                handle=handle,
                email=email_or_handle,
                name=name or handle.capitalize(),
                onboarded=False,
            )
            user.set_password(password)
            user.save()

            ws_slug_base = slugify(f"{handle}-workspace") or f"ws-{secrets.token_hex(3)}"
            ws_slug = ws_slug_base
            w_idx = 1
            while Workspace.objects.filter(slug=ws_slug).exists():
                w_idx += 1
                ws_slug = f"{ws_slug_base}-{w_idx}"

            ws = Workspace.objects.create(
                name=f"{user.name}'s Workspace",
                slug=ws_slug,
                plan="FREE_DEVELOPER",
                owner=user,
            )
            WorkspaceMember.objects.create(
                workspace=ws, user=user, role="OWNER"
            )
            record_audit_event(
                workspace=ws,
                actor=user,
                event_type="auth.register",
                summary=f"Created new developer account @{user.handle} ({user.email})",
            )
            session_token = _issue_session_token(user, ws)

        return Response(
            {"user": serialize_user(user), "token": session_token},
            status=status.HTTP_201_CREATED,
        )

    # Login flow
    if not email_or_handle:
        return Response(
            {"error": "Please enter your email or handle."},
            status=status.HTTP_400_BAD_REQUEST,
        )

    user = (
        User.objects.filter(email__iexact=email_or_handle).first()
        or User.objects.filter(handle__iexact=email_or_handle).first()
    )
    if not user:
        return Response(
            {
                "error": f"No account found for '{email_or_handle}'. Check your email/handle or create a new account."
            },
            status=status.HTTP_401_UNAUTHORIZED,
        )

    is_demo_quick_switch = bool(
        request.data.get("quick_switch", False) and settings.DEBUG
    )
    if not is_demo_quick_switch:
        if not password or not user.check_password(password):
            return Response(
                {"error": "Invalid password. Please try again."},
                status=status.HTTP_401_UNAUTHORIZED,
            )

    ws = _get_actor_workspace(user)
    session_token = _issue_session_token(user, ws)
    record_audit_event(
        workspace=ws,
        actor=user,
        event_type="auth.login",
        summary=f"@{user.handle} signed in to .vault",
    )
    return Response({"user": serialize_user(user), "token": session_token})


OAUTH_PROVIDER_CONFIG = {
    "google": {
        "label": "Google",
        "client_id_env": "GOOGLE_OAUTH_CLIENT_ID",
        "client_secret_env": "GOOGLE_OAUTH_CLIENT_SECRET",
        "authorize_url": "https://accounts.google.com/o/oauth2/v2/auth",
        "token_url": "https://oauth2.googleapis.com/token",
        "userinfo_url": "https://openidconnect.googleapis.com/v1/userinfo",
        "scope": "openid email profile",
    },
    "github": {
        "label": "GitHub",
        "client_id_env": "GITHUB_OAUTH_CLIENT_ID",
        "client_secret_env": "GITHUB_OAUTH_CLIENT_SECRET",
        "authorize_url": "https://github.com/login/oauth/authorize",
        "token_url": "https://github.com/login/oauth/access_token",
        "userinfo_url": "https://api.github.com/user",
        "scope": "read:user user:email",
    },
}


def _get_oauth_credentials(provider: str):
    cfg = OAUTH_PROVIDER_CONFIG.get(provider)
    if not cfg:
        return None, "", ""
    client_id = (os.environ.get(cfg["client_id_env"]) or "").strip()
    client_secret = (os.environ.get(cfg["client_secret_env"]) or "").strip()
    return cfg, client_id, client_secret


@api_view(["GET", "POST"])
def oauth_start_view(request: Request):
    """
    GET: Returns availability status for Google and GitHub OAuth providers.
    POST: Starts OAuth sign-in for `google` or `github`. Returns `coming_soon: true`
          when provider credentials are not configured in environment variables.
    """
    ensure_seeded_database()

    if request.method == "GET":
        providers = {}
        for key, cfg in OAUTH_PROVIDER_CONFIG.items():
            _, cid, csec = _get_oauth_credentials(key)
            configured = bool(cid and csec)
            providers[key] = {
                "label": cfg["label"],
                "available": configured,
                "coming_soon": not configured,
            }
        return Response({"providers": providers})

    provider = (request.data.get("provider") or "").strip().lower()
    cfg, client_id, client_secret = _get_oauth_credentials(provider)
    if not cfg:
        return Response(
            {"error": "Unsupported OAuth provider. Expected 'google' or 'github'."},
            status=status.HTTP_400_BAD_REQUEST,
        )

    if not client_id or not client_secret:
        return Response(
            {
                "provider": provider,
                "label": cfg["label"],
                "available": False,
                "coming_soon": True,
                "message": f"Continue with {cfg['label']} — Coming Soon",
            }
        )

    redirect_base = (
        os.environ.get("OAUTH_REDIRECT_BASE_URL") or "http://localhost:3000"
    ).rstrip("/")
    redirect_uri = f"{redirect_base}/auth/callback/{provider}"
    state = secrets.token_urlsafe(24)

    params = {
        "client_id": client_id,
        "redirect_uri": redirect_uri,
        "scope": cfg["scope"],
        "state": state,
    }
    if provider == "google":
        params["response_type"] = "code"
        params["access_type"] = "online"
        params["prompt"] = "select_account"

    authorize_url = f"{cfg['authorize_url']}?{urllib.parse.urlencode(params)}"
    return Response(
        {
            "provider": provider,
            "label": cfg["label"],
            "available": True,
            "coming_soon": False,
            "authorize_url": authorize_url,
            "state": state,
        }
    )


@api_view(["POST"])
def oauth_callback_view(request: Request):
    """
    Exchanges an OAuth authorization code for a Google/GitHub user profile,
    provisions or locates the corresponding .vault User + Workspace, and issues a session token.
    """
    ensure_seeded_database()

    provider = (request.data.get("provider") or "").strip().lower()
    code = (request.data.get("code") or "").strip()
    cfg, client_id, client_secret = _get_oauth_credentials(provider)

    if not cfg:
        return Response(
            {"error": "Unsupported OAuth provider."},
            status=status.HTTP_400_BAD_REQUEST,
        )
    if not client_id or not client_secret:
        return Response(
            {
                "provider": provider,
                "available": False,
                "coming_soon": True,
                "message": f"Continue with {cfg['label']} — Coming Soon",
            }
        )
    if not code:
        return Response(
            {"error": "Missing OAuth authorization code."},
            status=status.HTTP_400_BAD_REQUEST,
        )

    redirect_base = (
        os.environ.get("OAUTH_REDIRECT_BASE_URL") or "http://localhost:3000"
    ).rstrip("/")
    redirect_uri = f"{redirect_base}/auth/callback/{provider}"

    token_payload = urllib.parse.urlencode(
        {
            "client_id": client_id,
            "client_secret": client_secret,
            "code": code,
            "redirect_uri": redirect_uri,
            **({"grant_type": "authorization_code"} if provider == "google" else {}),
        }
    ).encode("utf-8")

    try:
        token_req = urllib.request.Request(
            cfg["token_url"],
            data=token_payload,
            headers={
                "Accept": "application/json",
                "Content-Type": "application/x-www-form-urlencoded",
            },
            method="POST",
        )
        with urllib.request.urlopen(token_req, timeout=10) as resp:
            token_data = json.loads(resp.read().decode("utf-8"))
        access_token = token_data.get("access_token")
        if not access_token:
            return Response(
                {"error": f"Failed to obtain access token from {cfg['label']}."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        profile_req = urllib.request.Request(
            cfg["userinfo_url"],
            headers={
                "Authorization": f"Bearer {access_token}",
                "Accept": "application/json",
                "User-Agent": "vault-oauth",
            },
        )
        with urllib.request.urlopen(profile_req, timeout=10) as resp:
            profile = json.loads(resp.read().decode("utf-8"))

        email = (profile.get("email") or "").strip().lower()
        display_name = (
            profile.get("name") or profile.get("login") or ""
        ).strip()

        if provider == "github" and not email:
            emails_req = urllib.request.Request(
                "https://api.github.com/user/emails",
                headers={
                    "Authorization": f"Bearer {access_token}",
                    "Accept": "application/json",
                    "User-Agent": "vault-oauth",
                },
            )
            with urllib.request.urlopen(emails_req, timeout=10) as resp:
                emails = json.loads(resp.read().decode("utf-8"))
            primary = next(
                (e for e in emails if e.get("primary") and e.get("verified")),
                None,
            ) or next((e for e in emails if e.get("verified")), None)
            if primary:
                email = (primary.get("email") or "").strip().lower()

        if not email:
            return Response(
                {"error": f"Could not retrieve a verified email from {cfg['label']}."},
                status=status.HTTP_400_BAD_REQUEST,
            )
    except (urllib.error.URLError, json.JSONDecodeError, TimeoutError):
        return Response(
            {"error": f"Unable to complete {cfg['label']} authentication."},
            status=status.HTTP_502_BAD_GATEWAY,
        )

    user = User.objects.filter(email__iexact=email).first()
    created = False
    if not user:
        handle = slugify(display_name or email.split("@")[0] or "dev").replace("-", "")
        if not handle:
            handle = f"dev{secrets.token_hex(2)}"
        base_handle = handle
        counter = 1
        while User.objects.filter(handle=handle).exists():
            counter += 1
            handle = f"{base_handle}{counter}"
        with transaction.atomic():
            user = User.objects.create(
                username=handle,
                handle=handle,
                email=email,
                name=display_name or handle.capitalize(),
                onboarded=False,
            )
            user.set_unusable_password()
            user.save()
            created = True

    ws = _get_actor_workspace(user)
    session_token = _issue_session_token(user, ws)
    record_audit_event(
        workspace=ws,
        actor=user,
        event_type="auth.oauth_register" if created else "auth.oauth_login",
        summary=f"@{user.handle} authenticated with {cfg['label']}",
    )
    return Response(
        {"user": serialize_user(user), "token": session_token, "created": created}
    )


@api_view(["POST"])
def onboarding_complete_view(request: Request):
    """
    Completes the 5-step onboarding wizard: updates the user's personal workspace,
    creates their first project, and initializes clean environments with zero hardcoded variables.
    """
    actor = get_current_actor(request)
    workspace_name = (request.data.get("workspace_name") or "").strip()
    workspace_slug = slugify(request.data.get("workspace_slug") or "")
    project_name = (request.data.get("project_name") or "").strip()
    description = (request.data.get("description") or "").strip()
    framework = (request.data.get("framework") or "").strip()
    repository_url = (request.data.get("repository_url") or "").strip()
    env_names = request.data.get("environments") or [
        "development",
        "staging",
        "production",
    ]
    # Only include variables if the user explicitly passed custom ones; never inject hardcoded ones!
    initial_vars = request.data.get("initial_variables") or {}

    workspace = _get_actor_workspace(actor)
    if workspace_name:
        workspace.name = workspace_name
        if (
            workspace_slug
            and not Workspace.objects.filter(slug=workspace_slug)
            .exclude(id=workspace.id)
            .exists()
        ):
            workspace.slug = workspace_slug
        workspace.save()

    if not project_name:
        actor.onboarded = True
        actor.save(update_fields=["onboarded"])
        return Response({"project_slug": None, "project_id": None})

    slug = slugify(project_name) or f"project-{secrets.token_hex(3)}"
    base_slug = slug
    idx = 1
    while Project.objects.filter(workspace=workspace, slug=slug).exists():
        idx += 1
        slug = f"{base_slug}-{idx}"

    with transaction.atomic():
        project = Project.objects.create(
            workspace=workspace,
            name=project_name,
            slug=slug,
            description=description,
            framework=framework or "Custom",
            repository_url=repository_url,
            created_by=actor,
        )
        ProjectMember.objects.create(project=project, user=actor, role="OWNER")

        for env_raw in env_names:
            env_slug = slugify(env_raw) or "development"
            etype = (
                "PRODUCTION"
                if "prod" in env_slug
                else ("STAGING" if "stag" in env_slug else "DEVELOPMENT")
            )
            env_obj = Environment.objects.create(
                project=project,
                name=env_slug,
                slug=env_slug,
                env_type=etype,
                description=f"{env_slug.capitalize()} environment",
                current_revision_number=0,
                require_approval_for_contributors=(etype == "PRODUCTION"),
            )
            if initial_vars:
                publish_environment_revision(
                    environment=env_obj,
                    author=actor,
                    variables_dict=initial_vars,
                    commit_message=f"Initial {env_slug} configuration",
                )

        actor.onboarded = True
        actor.save(update_fields=["onboarded"])

    return Response(
        {"project_slug": project.slug, "project_id": str(project.id)},
        status=status.HTTP_201_CREATED,
    )


@api_view(["GET"])
def dashboard_overview_view(request: Request):
    """
    Returns dashboard summary statistics, projects list (only projects the user owns or is a member of),
    pending approvals count, and recent audit activity.
    """
    actor = get_current_actor(request)
    workspace = _get_actor_workspace(actor)
    projects = (
        Project.objects.filter(
            models_Q_for_actor(actor, workspace), is_archived=False
        )
        .distinct()
        .order_by("-updated_at")
    )

    total_envs = Environment.objects.filter(
        project__in=projects, folder__isnull=True
    ).count()
    total_revisions = ConfigurationRevision.objects.filter(
        environment__project__in=projects
    ).count()
    pending_proposals = ChangeProposal.objects.filter(
        environment__project__in=projects, status="PENDING"
    )

    project_cards = []
    for p in projects:
        envs = Environment.objects.filter(project=p, folder__isnull=True).order_by("name")
        latest_rev = (
            ConfigurationRevision.objects.filter(environment__project=p)
            .order_by("-created_at")
            .first()
        )
        member_count = ProjectMember.objects.filter(project=p).count()
        pending_count = ChangeProposal.objects.filter(
            environment__project=p, status="PENDING"
        ).count()
        env_items = [
            {
                "id": str(e.id),
                "name": e.name,
                "slug": e.slug,
                "env_type": e.env_type,
                "current_revision": f"v{e.current_revision_number}",
                "variable_count": EnvironmentVariable.objects.filter(
                    environment=e
                ).count(),
            }
            for e in envs
        ]
        folder_items = _serialize_project_folders(p)
        total_variable_count = sum(
            e["variable_count"] for e in env_items
        ) + sum(f["variable_count"] for f in folder_items)

        project_cards.append(
            {
                "id": str(p.id),
                "name": p.name,
                "slug": p.slug,
                "description": p.description,
                "framework": p.framework,
                "repository_url": p.repository_url,
                "environment_count": envs.count(),
                "folder_count": len(folder_items),
                "total_variable_count": total_variable_count,
                "member_count": member_count,
                "pending_proposals_count": pending_count,
                "updated_at": p.updated_at.isoformat(),
                "latest_revision": f"v{latest_rev.revision_number}"
                if latest_rev
                else "v0",
                "latest_environment": latest_rev.environment.slug
                if latest_rev
                else "development",
                "environments": env_items,
                "folders": folder_items,
            }
        )

    recent_events = AuditEvent.objects.filter(workspace=workspace)[:15]
    return Response(
        {
            "actor": serialize_user(actor),
            "workspace": {
                "id": str(workspace.id),
                "name": workspace.name,
                "slug": workspace.slug,
                "plan": workspace.plan,
                "is_owner": workspace.owner_id == actor.id,
            },
            "stats": {
                "total_projects": projects.count(),
                "total_environments": total_envs,
                "total_revisions": total_revisions,
                "pending_approvals": pending_proposals.count(),
            },
            "projects": project_cards,
            "pending_proposals": [
                {
                    "id": str(cp.id),
                    "project_slug": cp.environment.project.slug,
                    "environment_slug": cp.environment.slug,
                    "author_handle": cp.author.handle,
                    "author_name": cp.author.name,
                    "commit_message": cp.commit_message,
                    "base_revision": f"v{cp.base_revision_number}",
                    "diff_summary": cp.diff_summary,
                    "created_at": cp.created_at.isoformat(),
                }
                for cp in pending_proposals
            ],
            "recent_activity": [
                {
                    "id": str(ev.id),
                    "event_type": ev.event_type,
                    "summary": ev.summary,
                    "actor_label": ev.actor_label,
                    "project_slug": ev.project.slug if ev.project else None,
                    "environment_name": ev.environment_name,
                    "metadata": ev.metadata,
                    "created_at": ev.created_at.isoformat(),
                }
                for ev in recent_events
            ],
        }
    )


@api_view(["GET", "POST"])
def projects_list_create_view(request: Request):
    actor = get_current_actor(request)
    workspace = _get_actor_workspace(actor)

    if request.method == "GET":
        return dashboard_overview_view(request._request)

    name = (request.data.get("name") or "").strip()
    if not name:
        return Response(
            {"error": "Project name is required."}, status=status.HTTP_400_BAD_REQUEST
        )
    slug = slugify(name) or f"project-{secrets.token_hex(3)}"
    if Project.objects.filter(workspace=workspace, slug=slug).exists():
        slug = f"{slug}-{secrets.token_hex(2)}"

    description = (request.data.get("description") or "").strip()
    framework = (request.data.get("framework") or "Custom").strip()
    repository_url = (request.data.get("repository_url") or "").strip()
    env_list = request.data.get("environments") or [
        "development",
        "staging",
        "production",
    ]

    with transaction.atomic():
        project = Project.objects.create(
            workspace=workspace,
            name=name,
            slug=slug,
            description=description,
            framework=framework,
            repository_url=repository_url,
            created_by=actor,
        )
        ProjectMember.objects.create(project=project, user=actor, role="OWNER")

        for env_raw in env_list:
            eslug = slugify(env_raw) or "development"
            etype = (
                "PRODUCTION"
                if "prod" in eslug
                else ("STAGING" if "stag" in eslug else "DEVELOPMENT")
            )
            Environment.objects.create(
                project=project,
                name=eslug,
                slug=eslug,
                env_type=etype,
                description=f"{eslug.capitalize()} environment for {project.name}",
                current_revision_number=0,
                require_approval_for_contributors=(etype == "PRODUCTION"),
            )

        record_audit_event(
            workspace=workspace,
            project=project,
            actor=actor,
            event_type="project.create",
            summary=f"Created project {project.slug} with {len(env_list)} clean environments",
        )

    return Response(
        {"id": str(project.id), "slug": project.slug, "name": project.name},
        status=status.HTTP_201_CREATED,
    )


def _resolve_project(project_key: str, actor: User) -> Project:
    """
    Resolves a project by slug or UUID and strictly enforces tenant isolation:
    the actor MUST be the workspace owner or an explicit ProjectMember.
    Prevents IDOR / cross-tenant project enumeration.
    """
    ensure_seeded_database()
    workspace = _get_actor_workspace(actor)
    allowed_qs = Project.objects.filter(
        models_Q_for_actor(actor, workspace)
    ).distinct()

    proj = allowed_qs.filter(slug=project_key).first()
    if proj:
        return proj

    try:
        uuid.UUID(str(project_key))
    except ValueError:
        raise Http404("Project not found or access denied.")

    return get_object_or_404(allowed_qs, id=project_key)


# ---------------------------------------------------------------------------
# Folders (nestable, one encrypted .env per folder)
# ---------------------------------------------------------------------------

FOLDER_NAME_MAX = 100


def _can_manage_folders(actor: User, project: Project) -> bool:
    if project.workspace.owner_id == actor.id:
        return True
    member = ProjectMember.objects.filter(project=project, user=actor).first()
    if member:
        return member.role in ("OWNER", "ADMIN", "DEVELOPER")
    ws_member = WorkspaceMember.objects.filter(
        workspace=project.workspace, user=actor
    ).first()
    return bool(ws_member and ws_member.role in ("OWNER", "ADMIN"))


def _folder_path_parts(folder: Folder, by_id: Dict = None) -> list:
    parts = []
    node = folder
    guard = 0
    while node is not None and guard < 64:
        parts.append(node)
        if by_id is not None:
            node = by_id.get(node.parent_id) if node.parent_id else None
        else:
            node = node.parent
        guard += 1
    return list(reversed(parts))


def _serialize_project_folders(project: Project) -> list:
    folders = list(Folder.objects.filter(project=project))
    by_id = {f.id: f for f in folders}
    envs = {
        e.folder_id: e
        for e in Environment.objects.filter(project=project, folder__isnull=False)
    }
    counts = {}
    for env_id in EnvironmentVariable.objects.filter(
        environment__in=envs.values()
    ).values_list("environment_id", flat=True):
        counts[env_id] = counts.get(env_id, 0) + 1

    out = []
    for f in folders:
        env = envs.get(f.id)
        path = "/".join(p.name for p in _folder_path_parts(f, by_id))
        out.append(
            {
                "id": str(f.id),
                "name": f.name,
                "parent_id": str(f.parent_id) if f.parent_id else None,
                "path": path,
                "env_slug": env.slug if env else None,
                "variable_count": counts.get(env.id, 0) if env else 0,
                "current_revision": f"v{env.current_revision_number}" if env else "v0",
                "updated_at": (env.updated_at if env else f.created_at).isoformat(),
            }
        )
    out.sort(key=lambda x: x["path"].lower())
    return out


def _clean_folder_name(raw) -> str:
    name = (raw or "").strip().strip("/").strip()
    if not name:
        raise ValueError("Folder name is required.")
    if "/" in name or "\\" in name:
        raise ValueError("Folder name cannot contain slashes.")
    if len(name) > FOLDER_NAME_MAX:
        raise ValueError(f"Folder name must be at most {FOLDER_NAME_MAX} characters.")
    return name


def _sibling_name_taken(project, parent, name, exclude_id=None) -> bool:
    qs = Folder.objects.filter(project=project, parent=parent, name__iexact=name)
    if exclude_id:
        qs = qs.exclude(id=exclude_id)
    return qs.exists()


@api_view(["POST"])
def project_folders_view(request: Request, project_key: str):
    """Create a folder (optionally inside another folder) with its own empty .env."""
    actor = get_current_actor(request)
    project = _resolve_project(project_key, actor)
    if not _can_manage_folders(actor, project):
        raise PermissionDenied("You do not have permission to create folders here.")

    try:
        name = _clean_folder_name(request.data.get("name"))
    except ValueError as exc:
        return Response({"error": str(exc)}, status=status.HTTP_400_BAD_REQUEST)

    parent = None
    parent_id = request.data.get("parent_id")
    if parent_id:
        try:
            uuid.UUID(str(parent_id))
        except ValueError:
            return Response(
                {"error": "Invalid parent folder."}, status=status.HTTP_400_BAD_REQUEST
            )
        parent = get_object_or_404(Folder, id=parent_id, project=project)

    if _sibling_name_taken(project, parent, name):
        return Response(
            {"error": f"A folder named '{name}' already exists here."},
            status=status.HTTP_400_BAD_REQUEST,
        )

    with transaction.atomic():
        folder = Folder.objects.create(
            project=project, parent=parent, name=name, created_by=actor
        )
        slug = f"f-{secrets.token_hex(4)}"
        while Environment.objects.filter(project=project, slug=slug).exists():
            slug = f"f-{secrets.token_hex(4)}"
        env = Environment.objects.create(
            project=project,
            folder=folder,
            name=name[:64],
            slug=slug,
            env_type="FOLDER",
            description="",
            current_revision_number=0,
            require_approval_for_contributors=False,
        )
        path = "/".join(p.name for p in _folder_path_parts(folder))
        record_audit_event(
            workspace=project.workspace,
            project=project,
            environment_name=slug,
            actor=actor,
            event_type="folder.create",
            summary=f"Created folder {project.slug}/{path}",
        )

    return Response(
        {
            "id": str(folder.id),
            "name": folder.name,
            "parent_id": str(parent.id) if parent else None,
            "path": path,
            "env_slug": env.slug,
        },
        status=status.HTTP_201_CREATED,
    )


@api_view(["PATCH", "DELETE"])
def project_folder_detail_view(request: Request, project_key: str, folder_id: str):
    """Rename or delete a folder. Deleting removes its subfolders and their .env files."""
    actor = get_current_actor(request)
    project = _resolve_project(project_key, actor)
    if not _can_manage_folders(actor, project):
        raise PermissionDenied("You do not have permission to modify folders here.")
    try:
        uuid.UUID(str(folder_id))
    except ValueError:
        raise Http404("Folder not found.")
    folder = get_object_or_404(Folder, id=folder_id, project=project)
    old_path = "/".join(p.name for p in _folder_path_parts(folder))

    if request.method == "DELETE":
        with transaction.atomic():
            folder.delete()
            record_audit_event(
                workspace=project.workspace,
                project=project,
                actor=actor,
                event_type="folder.delete",
                summary=f"Deleted folder {project.slug}/{old_path}",
            )
        return Response({"deleted": True})

    try:
        name = _clean_folder_name(request.data.get("name"))
    except ValueError as exc:
        return Response({"error": str(exc)}, status=status.HTTP_400_BAD_REQUEST)
    if _sibling_name_taken(project, folder.parent, name, exclude_id=folder.id):
        return Response(
            {"error": f"A folder named '{name}' already exists here."},
            status=status.HTTP_400_BAD_REQUEST,
        )
    with transaction.atomic():
        folder.name = name
        folder.save(update_fields=["name"])
        Environment.objects.filter(folder=folder).update(name=name[:64])
        new_path = "/".join(p.name for p in _folder_path_parts(folder))
        record_audit_event(
            workspace=project.workspace,
            project=project,
            actor=actor,
            event_type="folder.rename",
            summary=f"Renamed folder {project.slug}/{old_path} → {new_path}",
        )
    return Response({"id": str(folder.id), "name": folder.name, "path": new_path})


def _environment_folder_payload(environment: Environment):
    if not environment.folder_id:
        return None
    folder = environment.folder
    chain = _folder_path_parts(folder)
    chain_envs = {
        e.folder_id: e.slug
        for e in Environment.objects.filter(folder__in=chain)
    }
    children = list(Folder.objects.filter(parent=folder))
    child_envs = {
        e.folder_id: e for e in Environment.objects.filter(folder__in=children)
    }
    return {
        "id": str(folder.id),
        "name": folder.name,
        "parent_id": str(folder.parent_id) if folder.parent_id else None,
        "path": "/".join(p.name for p in chain),
        "breadcrumbs": [
            {"id": str(p.id), "name": p.name, "env_slug": chain_envs.get(p.id)}
            for p in chain
        ],
        "children": [
            {
                "id": str(c.id),
                "name": c.name,
                "env_slug": child_envs[c.id].slug if c.id in child_envs else None,
                "variable_count": EnvironmentVariable.objects.filter(
                    environment=child_envs[c.id]
                ).count()
                if c.id in child_envs
                else 0,
            }
            for c in children
        ],
    }


@api_view(["GET", "PATCH", "DELETE"])
def project_detail_view(request: Request, project_key: str):
    actor = get_current_actor(request)
    project = _resolve_project(project_key, actor)

    if request.method in ("DELETE", "PATCH"):
        actor_member = ProjectMember.objects.filter(
            project=project, user=actor
        ).first()
        is_owner_or_admin = project.workspace.owner_id == actor.id or (
            actor_member and actor_member.role in ("OWNER", "ADMIN")
        )
        if not is_owner_or_admin:
            raise PermissionDenied(
                "Only the project Owner or Admin can modify or delete this project."
            )

    if request.method == "DELETE":
        ws = project.workspace
        slug = project.slug
        project.delete()
        record_audit_event(
            workspace=ws,
            actor=actor,
            event_type="project.delete",
            summary=f"Deleted project {slug}",
        )
        return Response({"deleted": True})

    if request.method == "PATCH":
        if "name" in request.data:
            project.name = request.data["name"].strip()
        if "description" in request.data:
            project.description = request.data["description"].strip()
        if "repository_url" in request.data:
            project.repository_url = request.data["repository_url"].strip()
        if "framework" in request.data:
            project.framework = request.data["framework"].strip()
        if "is_archived" in request.data:
            project.is_archived = bool(request.data["is_archived"])
        project.save()
        record_audit_event(
            workspace=project.workspace,
            project=project,
            actor=actor,
            event_type="project.update",
            summary=f"Updated settings for project {project.slug}",
        )

    envs = Environment.objects.filter(project=project, folder__isnull=True)
    env_order = {"DEVELOPMENT": 1, "STAGING": 2, "PRODUCTION": 3, "CUSTOM": 4}
    sorted_envs = sorted(envs, key=lambda x: env_order.get(x.env_type, 9))

    members = ProjectMember.objects.filter(project=project).select_related("user")
    member_list = []
    for m in members:
        perms = {
            ep.environment.slug: {
                "read_access": ep.read_access,
                "write_mode": ep.write_mode,
            }
            for ep in EnvironmentPermission.objects.filter(project_member=m)
        }
        # Fill defaults for environments without explicit row
        for e in sorted_envs:
            if e.slug not in perms:
                if m.role in ("OWNER", "ADMIN"):
                    perms[e.slug] = {
                        "read_access": "READ_AND_PULL",
                        "write_mode": "DIRECT_EDIT",
                    }
                elif m.role == "VIEWER":
                    perms[e.slug] = {
                        "read_access": "METADATA_ONLY",
                        "write_mode": "NONE",
                    }
                else:
                    perms[e.slug] = {
                        "read_access": "READ_AND_PULL",
                        "write_mode": "PROPOSE_ONLY"
                        if e.env_type == "PRODUCTION"
                        else "DIRECT_EDIT",
                    }

        member_list.append(
            {
                "member_id": str(m.id),
                "user": serialize_user(m.user),
                "role": m.role,
                "permissions": perms,
                "created_at": m.created_at.isoformat(),
            }
        )

    revisions = ConfigurationRevision.objects.filter(
        environment__project=project
    ).select_related("environment", "author", "approved_by")[:20]

    proposals = ChangeProposal.objects.filter(
        environment__project=project
    ).select_related("environment", "author", "reviewed_by")[:20]

    audit_events = AuditEvent.objects.filter(project=project)[:25]

    return Response(
        {
            "actor": serialize_user(actor),
            "project": {
                "id": str(project.id),
                "name": project.name,
                "slug": project.slug,
                "description": project.description,
                "framework": project.framework,
                "repository_url": project.repository_url,
                "is_archived": project.is_archived,
                "updated_at": project.updated_at.isoformat(),
            },
            "environments": [
                {
                    "id": str(e.id),
                    "name": e.name,
                    "slug": e.slug,
                    "env_type": e.env_type,
                    "description": e.description,
                    "current_revision_number": e.current_revision_number,
                    "current_revision": f"v{e.current_revision_number}",
                    "require_approval_for_contributors": e.require_approval_for_contributors,
                    "variable_count": EnvironmentVariable.objects.filter(
                        environment=e
                    ).count(),
                    "pending_proposals_count": ChangeProposal.objects.filter(
                        environment=e, status="PENDING"
                    ).count(),
                    "updated_at": e.updated_at.isoformat(),
                    "effective_permission": {
                        "role": get_effective_env_permission(actor, e)[0],
                        "read_access": get_effective_env_permission(actor, e)[1],
                        "write_mode": get_effective_env_permission(actor, e)[2],
                    },
                }
                for e in sorted_envs
            ],
            "folders": _serialize_project_folders(project),
            "can_manage_folders": _can_manage_folders(actor, project),
            "members": member_list,
            "recent_revisions": [
                {
                    "id": str(r.id),
                    "environment_slug": r.environment.slug,
                    "revision_number": r.revision_number,
                    "revision_label": f"v{r.revision_number}",
                    "author_handle": r.author.handle if r.author else "system",
                    "approved_by_handle": r.approved_by.handle
                    if r.approved_by
                    else None,
                    "commit_message": r.commit_message,
                    "changed_keys_summary": r.changed_keys_summary,
                    "is_rollback": r.is_rollback,
                    "restored_from": f"v{r.restored_from_revision_number}"
                    if r.restored_from_revision_number
                    else None,
                    "created_at": r.created_at.isoformat(),
                }
                for r in revisions
            ],
            "proposals": [
                {
                    "id": str(cp.id),
                    "environment_slug": cp.environment.slug,
                    "base_revision": f"v{cp.base_revision_number}",
                    "author_handle": cp.author.handle,
                    "author_name": cp.author.name,
                    "commit_message": cp.commit_message,
                    "status": cp.status,
                    "diff_summary": cp.diff_summary,
                    "reviewed_by_handle": cp.reviewed_by.handle
                    if cp.reviewed_by
                    else None,
                    "review_note": cp.review_note,
                    "published_revision": f"v{cp.published_revision_number}"
                    if cp.published_revision_number
                    else None,
                    "created_at": cp.created_at.isoformat(),
                }
                for cp in proposals
            ],
            "activity": [
                {
                    "id": str(ev.id),
                    "event_type": ev.event_type,
                    "summary": ev.summary,
                    "actor_label": ev.actor_label,
                    "environment_name": ev.environment_name,
                    "created_at": ev.created_at.isoformat(),
                }
                for ev in audit_events
            ],
        }
    )


@api_view(["GET", "POST"])
def environment_detail_view(request: Request, project_key: str, env_slug: str):
    """
    GET: Returns masked variables (or revealed if ?reveal=true and authorized), revision history,
         pending proposals, and the active user's effective permission (DIRECT_EDIT vs. PROPOSE_ONLY).
    POST: Saves variable changes.
          - If user's write_mode == DIRECT_EDIT, immediately publishes vN+1.
          - If user's write_mode == PROPOSE_ONLY, creates a ChangeProposal waiting for owner approval.
    """
    actor = get_current_actor(request)
    project = _resolve_project(project_key, actor)
    environment = get_object_or_404(Environment, project=project, slug=env_slug)

    role, read_access, write_mode = get_effective_env_permission(actor, environment)
    if read_access == "NONE":
        return Response(
            {
                "error": f"@{actor.handle} does not have read access to {project.slug}/{environment.slug}."
            },
            status=status.HTTP_403_FORBIDDEN,
        )

    if request.method == "POST":
        if write_mode == "NONE":
            return Response(
                {
                    "error": f"@{actor.handle} has read-only access on {project.slug}/{environment.slug}."
                },
                status=status.HTTP_403_FORBIDDEN,
            )

        variables_dict: Dict[str, str] = request.data.get("variables") or {}
        commit_message = (
            request.data.get("commit_message") or "Updated environment configuration"
        ).strip()
        shared_keys = request.data.get("shared_keys") or []
        force_propose = bool(request.data.get("force_propose", False))

        if write_mode == "PROPOSE_ONLY" or force_propose:
            proposal = create_change_proposal(
                environment=environment,
                author=actor,
                variables_dict=variables_dict,
                commit_message=commit_message,
            )
            return Response(
                {
                    "mode": "PROPOSAL_CREATED",
                    "message": f"Change proposal submitted — waiting for owner approval before publishing to {environment.slug}.",
                    "proposal": {
                        "id": str(proposal.id),
                        "status": proposal.status,
                        "commit_message": proposal.commit_message,
                        "diff_summary": proposal.diff_summary,
                    },
                },
                status=status.HTTP_201_CREATED,
            )

        # DIRECT_EDIT mode -> publish new immutable revision immediately
        revision = publish_environment_revision(
            environment=environment,
            author=actor,
            variables_dict=variables_dict,
            commit_message=commit_message,
            shared_keys=shared_keys,
        )
        return Response(
            {
                "mode": "REVISION_PUBLISHED",
                "message": f"Published immutable revision v{revision.revision_number} to {environment.slug}.",
                "revision": {
                    "id": str(revision.id),
                    "revision_number": revision.revision_number,
                    "revision_label": f"v{revision.revision_number}",
                    "commit_message": revision.commit_message,
                    "changed_keys_summary": revision.changed_keys_summary,
                },
            },
            status=status.HTTP_201_CREATED,
        )

    # GET handler
    reveal_all = (
        request.query_params.get("reveal", "false").lower() == "true"
        and read_access == "READ_AND_PULL"
    )
    if reveal_all:
        record_audit_event(
            workspace=project.workspace,
            project=project,
            environment_name=environment.slug,
            actor=actor,
            event_type="secret.pull",
            summary=f"@{actor.handle} pulled decrypted variables from {project.slug}/{environment.slug}",
        )

    vars_qs = EnvironmentVariable.objects.filter(environment=environment).select_related(
        "updated_by"
    )
    variables_payload = []
    for v in vars_qs:
        decrypted_val = None
        if reveal_all:
            decrypted_val = decrypt_secret_envelope(
                ciphertext_b64=v.ciphertext,
                iv_b64=v.iv,
                auth_tag_b64=v.auth_tag,
                encrypted_dek=v.encrypted_dek,
                kek_version=v.kek_version,
                stored_aad_context=v.aad_context,
                workspace_id=str(project.workspace_id),
                project_id=str(project.id),
                environment_id=str(environment.id),
                variable_key=v.key,
            )
        variables_payload.append(
            {
                "id": str(v.id),
                "key": v.key,
                "masked_value": "••••••••••••",
                "value": decrypted_val,
                "is_shared_config": v.is_shared_config,
                "kek_version": v.kek_version,
                "value_fingerprint": v.value_fingerprint[:12],
                "updated_by_handle": v.updated_by.handle if v.updated_by else "system",
                "updated_at": v.updated_at.isoformat(),
            }
        )

    revisions_qs = ConfigurationRevision.objects.filter(
        environment=environment
    ).select_related("author", "approved_by")
    proposals_qs = ChangeProposal.objects.filter(
        environment=environment
    ).select_related("author", "reviewed_by")

    return Response(
        {
            "actor": serialize_user(actor),
            "effective_permission": {
                "role": role,
                "read_access": read_access,
                "write_mode": write_mode,
            },
            "project": {
                "id": str(project.id),
                "name": project.name,
                "slug": project.slug,
            },
            "environment": {
                "id": str(environment.id),
                "name": environment.name,
                "slug": environment.slug,
                "env_type": environment.env_type,
                "description": environment.description,
                "current_revision_number": environment.current_revision_number,
                "current_revision": f"v{environment.current_revision_number}",
                "require_approval_for_contributors": environment.require_approval_for_contributors,
                "updated_at": environment.updated_at.isoformat(),
            },
            "folder": _environment_folder_payload(environment),
            "can_manage_folders": _can_manage_folders(actor, project),
            "variables": variables_payload,
            "revisions": [
                {
                    "id": str(r.id),
                    "revision_number": r.revision_number,
                    "revision_label": f"v{r.revision_number}",
                    "author_handle": r.author.handle if r.author else "system",
                    "author_name": r.author.name if r.author else "System",
                    "approved_by_handle": r.approved_by.handle
                    if r.approved_by
                    else None,
                    "commit_message": r.commit_message,
                    "changed_keys_summary": r.changed_keys_summary,
                    "is_rollback": r.is_rollback,
                    "restored_from": f"v{r.restored_from_revision_number}"
                    if r.restored_from_revision_number
                    else None,
                    "created_at": r.created_at.isoformat(),
                }
                for r in revisions_qs
            ],
            "proposals": [
                {
                    "id": str(cp.id),
                    "base_revision": f"v{cp.base_revision_number}",
                    "author_handle": cp.author.handle,
                    "author_name": cp.author.name,
                    "commit_message": cp.commit_message,
                    "status": cp.status,
                    "diff_summary": cp.diff_summary,
                    "reviewed_by_handle": cp.reviewed_by.handle
                    if cp.reviewed_by
                    else None,
                    "review_note": cp.review_note,
                    "published_revision": f"v{cp.published_revision_number}"
                    if cp.published_revision_number
                    else None,
                    "created_at": cp.created_at.isoformat(),
                }
                for cp in proposals_qs
            ],
        }
    )


@api_view(["POST"])
def secret_reveal_view(request: Request, project_key: str, env_slug: str):
    """
    Reveals a single secret key or all keys in an environment, enforcing READ_AND_PULL permission
    and writing an immutable AuditEvent (`secret.reveal`).
    """
    actor = get_current_actor(request)
    project = _resolve_project(project_key, actor)
    environment = get_object_or_404(Environment, project=project, slug=env_slug)

    _, read_access, _ = get_effective_env_permission(actor, environment)
    if read_access != "READ_AND_PULL":
        return Response(
            {
                "error": f"Permission denied: @{actor.handle} has {read_access} access on {environment.slug} and cannot reveal secret values."
            },
            status=status.HTTP_403_FORBIDDEN,
        )

    target_key = request.data.get("key")
    if target_key:
        var_obj = get_object_or_404(
            EnvironmentVariable, environment=environment, key=target_key
        )
        plaintext = decrypt_secret_envelope(
            ciphertext_b64=var_obj.ciphertext,
            iv_b64=var_obj.iv,
            auth_tag_b64=var_obj.auth_tag,
            encrypted_dek=var_obj.encrypted_dek,
            kek_version=var_obj.kek_version,
            stored_aad_context=var_obj.aad_context,
            workspace_id=str(project.workspace_id),
            project_id=str(project.id),
            environment_id=str(environment.id),
            variable_key=var_obj.key,
        )
        record_audit_event(
            workspace=project.workspace,
            project=project,
            environment_name=environment.slug,
            actor=actor,
            event_type="secret.reveal",
            summary=f"@{actor.handle} revealed {var_obj.key} in {project.slug}/{environment.slug}",
            metadata={"key": var_obj.key},
        )
        return Response({"key": var_obj.key, "value": plaintext})

    # Reveal all for code editor / export
    all_vars = EnvironmentVariable.objects.filter(environment=environment)
    decrypted_map = {}
    for v in all_vars:
        decrypted_map[v.key] = decrypt_secret_envelope(
            ciphertext_b64=v.ciphertext,
            iv_b64=v.iv,
            auth_tag_b64=v.auth_tag,
            encrypted_dek=v.encrypted_dek,
            kek_version=v.kek_version,
            stored_aad_context=v.aad_context,
            workspace_id=str(project.workspace_id),
            project_id=str(project.id),
            environment_id=str(environment.id),
            variable_key=v.key,
        )
    record_audit_event(
        workspace=project.workspace,
        project=project,
        environment_name=environment.slug,
        actor=actor,
        event_type="secret.reveal_all",
        summary=f"@{actor.handle} decrypted {len(decrypted_map)} variables in {project.slug}/{environment.slug} editor",
        metadata={"count": len(decrypted_map)},
    )
    return Response({"variables": decrypted_map})


@api_view(["GET"])
def revision_compare_view(request: Request, project_key: str, env_slug: str):
    """
    Compares any two historical revisions (e.g. ?base=10&target=12) using HMAC-SHA-256 fingerprints
    without revealing secret values by default.
    """
    actor = get_current_actor(request)
    project = _resolve_project(project_key, actor)
    environment = get_object_or_404(Environment, project=project, slug=env_slug)

    _, read_access, _ = get_effective_env_permission(actor, environment)
    if read_access == "NONE":
        return Response({"error": "Access denied"}, status=status.HTTP_403_FORBIDDEN)

    target_num = int(
        request.query_params.get("target") or environment.current_revision_number
    )
    base_num = int(request.query_params.get("base") or max(1, target_num - 1))

    target_rev = get_object_or_404(
        ConfigurationRevision, environment=environment, revision_number=target_num
    )
    base_rev = (
        ConfigurationRevision.objects.filter(
            environment=environment, revision_number=base_num
        ).first()
        or target_rev
    )

    base_vars = {
        sv.key: sv for sv in RevisionVariable.objects.filter(revision=base_rev)
    }
    target_vars = {
        sv.key: sv for sv in RevisionVariable.objects.filter(revision=target_rev)
    }

    all_keys = sorted(set(base_vars.keys()) | set(target_vars.keys()))
    diff_rows = []
    for k in all_keys:
        in_base = k in base_vars
        in_target = k in target_vars
        if in_target and not in_base:
            diff_rows.append(
                {
                    "action": "+",
                    "key": k,
                    "status": "added",
                    "base_fingerprint": None,
                    "target_fingerprint": target_vars[k].value_fingerprint[:12],
                }
            )
        elif in_base and not in_target:
            diff_rows.append(
                {
                    "action": "-",
                    "key": k,
                    "status": "removed",
                    "base_fingerprint": base_vars[k].value_fingerprint[:12],
                    "target_fingerprint": None,
                }
            )
        else:
            changed = (
                base_vars[k].value_fingerprint != target_vars[k].value_fingerprint
            )
            diff_rows.append(
                {
                    "action": "~" if changed else "=",
                    "key": k,
                    "status": "modified" if changed else "unchanged",
                    "base_fingerprint": base_vars[k].value_fingerprint[:12],
                    "target_fingerprint": target_vars[k].value_fingerprint[:12],
                }
            )

    return Response(
        {
            "base_revision": {
                "revision_number": base_rev.revision_number,
                "label": f"v{base_rev.revision_number}",
                "commit_message": base_rev.commit_message,
                "author_handle": base_rev.author.handle if base_rev.author else "system",
                "created_at": base_rev.created_at.isoformat(),
            },
            "target_revision": {
                "revision_number": target_rev.revision_number,
                "label": f"v{target_rev.revision_number}",
                "commit_message": target_rev.commit_message,
                "author_handle": target_rev.author.handle
                if target_rev.author
                else "system",
                "created_at": target_rev.created_at.isoformat(),
            },
            "diffs": diff_rows,
        }
    )


@api_view(["POST"])
def environment_rollback_view(request: Request, project_key: str, env_slug: str):
    """
    Rolls back an environment to a historical revision number, creating a new revision (vN+1).
    """
    actor = get_current_actor(request)
    project = _resolve_project(project_key, actor)
    environment = get_object_or_404(Environment, project=project, slug=env_slug)

    _, _, write_mode = get_effective_env_permission(actor, environment)
    if write_mode != "DIRECT_EDIT":
        return Response(
            {
                "error": f"@{actor.handle} requires owner approval on {environment.slug} and cannot trigger direct rollbacks."
            },
            status=status.HTTP_403_FORBIDDEN,
        )

    target_rev_num = int(request.data.get("target_revision_number"))
    new_rev = rollback_environment_to_revision(
        environment=environment,
        target_revision_number=target_rev_num,
        actor=actor,
    )
    return Response(
        {
            "message": f"Rolled back to v{target_rev_num} → created immutable revision v{new_rev.revision_number}",
            "revision": {
                "id": str(new_rev.id),
                "revision_number": new_rev.revision_number,
                "revision_label": f"v{new_rev.revision_number}",
                "commit_message": new_rev.commit_message,
                "changed_keys_summary": new_rev.changed_keys_summary,
            },
        }
    )


@api_view(["GET", "POST"])
def environment_promote_view(request: Request, project_key: str):
    """
    GET: Computes promotion diff preview between source_env and target_env (?source=development&target=staging).
    POST: Promotes selected keys from source_env to target_env (respecting shared vs. environment-specific secrets
          and routing through ChangeProposal if the actor requires approval on target_env).
    """
    actor = get_current_actor(request)
    project = _resolve_project(project_key, actor)

    source_slug = request.query_params.get("source") or request.data.get("source_env") or "development"
    target_slug = request.query_params.get("target") or request.data.get("target_env") or "staging"

    source_env = get_object_or_404(
        Environment, project=project, slug=source_slug, folder__isnull=True
    )
    target_env = get_object_or_404(
        Environment, project=project, slug=target_slug, folder__isnull=True
    )

    source_vars = {
        v.key: v for v in EnvironmentVariable.objects.filter(environment=source_env)
    }
    target_vars = {
        v.key: v for v in EnvironmentVariable.objects.filter(environment=target_env)
    }

    if request.method == "GET":
        candidates = []
        for k, sv in sorted(source_vars.items()):
            if k not in target_vars:
                candidates.append(
                    {
                        "key": k,
                        "status": "MISSING_IN_TARGET",
                        "is_shared_config": sv.is_shared_config,
                        "recommended": True,
                    }
                )
            elif sv.value_fingerprint != target_vars[k].value_fingerprint:
                candidates.append(
                    {
                        "key": k,
                        "status": "DIFFERENT_VALUE",
                        "is_shared_config": sv.is_shared_config,
                        "recommended": sv.is_shared_config,  # Only auto-recommend overwriting shared config, not env-specific secrets!
                    }
                )
        return Response(
            {
                "source_env": source_env.slug,
                "target_env": target_env.slug,
                "is_production_target": target_env.env_type == "PRODUCTION",
                "candidates": candidates,
            }
        )

    # POST: promote selected keys
    keys_to_promote = set(request.data.get("keys") or [])
    if not keys_to_promote:
        return Response(
            {"error": "Select at least one key to promote."},
            status=status.HTTP_400_BAD_REQUEST,
        )

    _, _, target_write_mode = get_effective_env_permission(actor, target_env)
    if target_write_mode == "NONE":
        return Response(
            {"error": f"No write permission on {target_env.slug}."},
            status=status.HTTP_403_FORBIDDEN,
        )

    # Build target merged plaintext dictionary
    merged_dict: Dict[str, str] = {}
    for k, tv in target_vars.items():
        merged_dict[k] = decrypt_secret_envelope(
            ciphertext_b64=tv.ciphertext,
            iv_b64=tv.iv,
            auth_tag_b64=tv.auth_tag,
            encrypted_dek=tv.encrypted_dek,
            kek_version=tv.kek_version,
            stored_aad_context=tv.aad_context,
            workspace_id=str(project.workspace_id),
            project_id=str(project.id),
            environment_id=str(target_env.id),
            variable_key=k,
        )

    for k in keys_to_promote:
        if k in source_vars:
            sv = source_vars[k]
            merged_dict[k] = decrypt_secret_envelope(
                ciphertext_b64=sv.ciphertext,
                iv_b64=sv.iv,
                auth_tag_b64=sv.auth_tag,
                encrypted_dek=sv.encrypted_dek,
                kek_version=sv.kek_version,
                stored_aad_context=sv.aad_context,
                workspace_id=str(project.workspace_id),
                project_id=str(project.id),
                environment_id=str(source_env.id),
                variable_key=k,
            )

    commit_msg = f"Promoted {len(keys_to_promote)} variable(s) from {source_env.slug} to {target_env.slug}"

    if target_write_mode == "PROPOSE_ONLY":
        proposal = create_change_proposal(
            environment=target_env,
            author=actor,
            variables_dict=merged_dict,
            commit_message=commit_msg,
        )
        return Response(
            {
                "mode": "PROPOSAL_CREATED",
                "message": f"Promotion proposed to {target_env.slug} — waiting for owner approval.",
                "proposal_id": str(proposal.id),
            }
        )

    rev = publish_environment_revision(
        environment=target_env,
        author=actor,
        variables_dict=merged_dict,
        commit_message=commit_msg,
    )
    return Response(
        {
            "mode": "REVISION_PUBLISHED",
            "message": f"Promoted to {target_env.slug} as v{rev.revision_number}",
            "revision_label": f"v{rev.revision_number}",
        }
    )


@api_view(["POST"])
def proposal_review_view(request: Request, project_key: str, proposal_id: str):
    """
    Allows the Project Owner/Admin to Approve or Reject a collaborator's pending ChangeProposal.
    """
    actor = get_current_actor(request)
    project = _resolve_project(project_key, actor)
    proposal = get_object_or_404(
        ChangeProposal, id=proposal_id, environment__project=project
    )

    role, _, _ = get_effective_env_permission(actor, proposal.environment)
    if role not in ("OWNER", "ADMIN"):
        return Response(
            {
                "error": f"Only a project Owner or Admin can approve/reject change proposals (current role: {role})."
            },
            status=status.HTTP_403_FORBIDDEN,
        )

    decision = (request.data.get("decision") or "APPROVE").upper()
    review_note = (request.data.get("review_note") or "").strip()

    updated_proposal, new_rev = review_change_proposal(
        proposal=proposal,
        reviewer=actor,
        decision=decision,
        review_note=review_note,
    )
    return Response(
        {
            "status": updated_proposal.status,
            "published_revision": f"v{new_rev.revision_number}" if new_rev else None,
            "message": (
                f"Approved @{proposal.author.handle}'s change → published immutable revision v{new_rev.revision_number}"
                if new_rev
                else f"Rejected @{proposal.author.handle}'s change proposal."
            ),
        }
    )


@api_view(["GET", "POST", "PATCH", "DELETE"])
def project_members_permissions_view(request: Request, project_key: str):
    """
    Manages the Solo-to-Collaborative workflow:
    - POST: Owner invites a person (by email/handle/name) and sets their initial role & per-environment write mode
            (Direct Edit vs. Requires Owner Approval).
    - PATCH: Owner toggles a collaborator's per-environment `read_access` or `write_mode` (`DIRECT_EDIT` vs. `PROPOSE_ONLY`).
    - DELETE: Owner revokes a collaborator's membership.
    """
    actor = get_current_actor(request)
    project = _resolve_project(project_key, actor)

    if request.method == "GET":
        return project_detail_view(request._request, project_key)

    # Verify Owner/Admin permission
    actor_member = ProjectMember.objects.filter(project=project, user=actor).first()
    is_owner_or_admin = (
        project.workspace.owner_id == actor.id
        or (actor_member and actor_member.role in ("OWNER", "ADMIN"))
    )
    if not is_owner_or_admin:
        return Response(
            {"error": "Only the project Owner or Admin can modify member permissions."},
            status=status.HTTP_403_FORBIDDEN,
        )

    if request.method == "POST":
        email = (request.data.get("email") or "").strip().lower()
        name = (request.data.get("name") or "").strip()
        role = (request.data.get("role") or "DEVELOPER").upper()
        prod_write_mode = request.data.get("prod_write_mode") or "PROPOSE_ONLY"
        dev_write_mode = request.data.get("dev_write_mode") or "DIRECT_EDIT"

        if not email:
            return Response(
                {"error": "Collaborator email or handle is required."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        handle = slugify(name or email.split("@")[0]).replace("-", "") or f"dev{secrets.token_hex(2)}"
        user = (
            User.objects.filter(email__iexact=email).first()
            or User.objects.filter(handle__iexact=email).first()
        )
        if not user:
            while User.objects.filter(handle=handle).exists():
                handle = f"{handle}{secrets.token_hex(1)}"
            user = User.objects.create(
                username=handle,
                handle=handle,
                email=email if "@" in email else f"{handle}@vault.dev",
                name=name or handle.capitalize(),
                onboarded=True,
            )
            user.set_password(secrets.token_urlsafe(32))
            user.save()

        WorkspaceMember.objects.get_or_create(
            workspace=project.workspace, user=user, defaults={"role": role}
        )
        pm, _ = ProjectMember.objects.update_or_create(
            project=project,
            user=user,
            defaults={"role": role, "invited_by": actor},
        )

        for e in Environment.objects.filter(project=project, folder__isnull=True):
            w_mode = prod_write_mode if e.env_type == "PRODUCTION" else dev_write_mode
            r_mode = "METADATA_ONLY" if role == "VIEWER" else "READ_AND_PULL"
            if role == "VIEWER":
                w_mode = "NONE"
            EnvironmentPermission.objects.update_or_create(
                project_member=pm,
                environment=e,
                defaults={"read_access": r_mode, "write_mode": w_mode},
            )

        record_audit_event(
            workspace=project.workspace,
            project=project,
            actor=actor,
            event_type="member.invite",
            summary=f"@{actor.handle} invited @{user.handle} ({role}) to {project.slug}",
            metadata={
                "member": user.handle,
                "role": role,
                "prod_write_mode": prod_write_mode,
            },
        )
        return Response(
            {
                "message": f"Added @{user.handle} to {project.slug}",
                "user": serialize_user(user),
            },
            status=status.HTTP_201_CREATED,
        )

    if request.method == "PATCH":
        member_id = request.data.get("member_id")
        env_slug = request.data.get("environment_slug")
        read_access = request.data.get("read_access")
        write_mode = request.data.get("write_mode")
        new_role = request.data.get("role")

        pm = get_object_or_404(ProjectMember, id=member_id, project=project)
        if new_role:
            pm.role = new_role
            pm.save(update_fields=["role"])

        if env_slug:
            env_obj = get_object_or_404(Environment, project=project, slug=env_slug)
            ep, _ = EnvironmentPermission.objects.get_or_create(
                project_member=pm, environment=env_obj
            )
            if read_access:
                ep.read_access = read_access
            if write_mode:
                ep.write_mode = write_mode
            ep.save()

            record_audit_event(
                workspace=project.workspace,
                project=project,
                environment_name=env_obj.slug,
                actor=actor,
                event_type="permission.update",
                summary=(
                    f"@{actor.handle} updated @{pm.user.handle}'s rule on "
                    f"{project.slug}/{env_obj.slug} → read={ep.read_access}, write={ep.write_mode}"
                ),
                metadata={
                    "target_user": pm.user.handle,
                    "environment": env_obj.slug,
                    "read_access": ep.read_access,
                    "write_mode": ep.write_mode,
                },
            )
        return Response({"updated": True})

    if request.method == "DELETE":
        member_id = request.data.get("member_id") or request.query_params.get("member_id")
        pm = get_object_or_404(ProjectMember, id=member_id, project=project)
        if pm.role == "OWNER":
            return Response(
                {"error": "Cannot remove the project Owner."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        removed_handle = pm.user.handle
        pm.delete()
        record_audit_event(
            workspace=project.workspace,
            project=project,
            actor=actor,
            event_type="member.revoke",
            summary=f"@{actor.handle} revoked @{removed_handle}'s access to {project.slug}",
        )
        return Response({"revoked": True})


@api_view(["GET", "POST", "DELETE"])
def tokens_and_machines_view(request: Request):
    """
    Manages scoped personal API Tokens and deployment Machine Identities.
    Raw tokens are returned ONCE on creation and stored only as SHA-256 hashes.
    """
    actor = get_current_actor(request)
    workspace = _get_actor_workspace(actor)

    if request.method == "GET":
        tokens = ApiToken.objects.filter(workspace=workspace).select_related(
            "user", "project"
        )
        machines = MachineIdentity.objects.filter(
            project__workspace=workspace
        ).select_related("project", "environment")
        return Response(
            {
                "api_tokens": [
                    {
                        "id": str(t.id),
                        "name": t.name,
                        "token_prefix": t.token_prefix,
                        "user_handle": t.user.handle,
                        "project_slug": t.project.slug if t.project else "All authorized",
                        "scopes": t.scopes,
                        "is_revoked": t.is_revoked,
                        "last_used_at": t.last_used_at.isoformat()
                        if t.last_used_at
                        else None,
                        "created_at": t.created_at.isoformat(),
                    }
                    for t in tokens
                ],
                "machine_identities": [
                    {
                        "id": str(m.id),
                        "name": m.name,
                        "token_prefix": m.token_prefix,
                        "project_slug": m.project.slug,
                        "environment_slug": m.environment.slug,
                        "is_revoked": m.is_revoked,
                        "last_pulled_at": m.last_pulled_at.isoformat()
                        if m.last_pulled_at
                        else None,
                        "created_at": m.created_at.isoformat(),
                    }
                    for m in machines
                ],
            }
        )

    if request.method == "POST":
        kind = request.data.get("kind", "api_token")
        name = (request.data.get("name") or "CLI Token").strip()
        project_slug = request.data.get("project_slug")
        allowed_projects = Project.objects.filter(
            models_Q_for_actor(actor, workspace)
        ).distinct()
        project = (
            allowed_projects.filter(slug=project_slug).first()
            if project_slug
            else allowed_projects.first()
        )

        if kind == "machine_identity":
            if not project:
                return Response(
                    {"error": "Create a project in your workspace first before issuing a machine identity."},
                    status=status.HTTP_400_BAD_REQUEST,
                )
            env_slug = request.data.get("environment_slug") or "production"
            env_obj = get_object_or_404(Environment, project=project, slug=env_slug)
            raw_secret = f"vlt_mch_{project.slug}_{env_obj.slug}_{secrets.token_hex(16)}"
            token_hash = hashlib.sha256(raw_secret.encode("utf-8")).hexdigest()
            m = MachineIdentity.objects.create(
                project=project,
                environment=env_obj,
                name=name,
                token_prefix=f"{raw_secret[:18]}...",
                token_hash=token_hash,
            )
            record_audit_event(
                workspace=workspace,
                project=project,
                environment_name=env_obj.slug,
                actor=actor,
                event_type="machine_identity.create",
                summary=f"Created scoped machine identity '{name}' for {project.slug}/{env_obj.slug}",
            )
            return Response(
                {
                    "id": str(m.id),
                    "name": m.name,
                    "raw_token": raw_secret,
                    "token_prefix": m.token_prefix,
                    "note": "Copy this token now. It will never be displayed again.",
                },
                status=status.HTTP_201_CREATED,
            )

        raw_secret = f"vlt_cli_{actor.handle}_{secrets.token_hex(16)}"
        token_hash = hashlib.sha256(raw_secret.encode("utf-8")).hexdigest()
        scopes = request.data.get("scopes") or ["env:read", "env:write"]
        t = ApiToken.objects.create(
            workspace=workspace,
            user=actor,
            project=project,
            name=name,
            token_prefix=f"{raw_secret[:18]}...",
            token_hash=token_hash,
            scopes=scopes,
        )
        record_audit_event(
            workspace=workspace,
            project=project,
            actor=actor,
            event_type="token.create",
            summary=f"@{actor.handle} created scoped API token '{name}'",
        )
        return Response(
            {
                "id": str(t.id),
                "name": t.name,
                "raw_token": raw_secret,
                "token_prefix": t.token_prefix,
                "note": "Copy this token now. It will never be displayed again.",
            },
            status=status.HTTP_201_CREATED,
        )

    if request.method == "DELETE":
        token_id = request.data.get("id") or request.query_params.get("id")
        kind = request.data.get("kind") or request.query_params.get("kind") or "api_token"
        if kind == "machine_identity":
            m = get_object_or_404(
                MachineIdentity, id=token_id, project__workspace=workspace
            )
            m.is_revoked = True
            m.save(update_fields=["is_revoked"])
            record_audit_event(
                workspace=workspace,
                project=m.project,
                environment_name=m.environment.slug,
                actor=actor,
                event_type="machine_identity.revoke",
                summary=f"Revoked machine identity '{m.name}'",
            )
        else:
            t = get_object_or_404(ApiToken, id=token_id, workspace=workspace)
            t.is_revoked = True
            t.save(update_fields=["is_revoked"])
            record_audit_event(
                workspace=workspace,
                project=t.project,
                actor=actor,
                event_type="token.revoke",
                summary=f"Revoked API token '{t.name}'",
            )
        return Response({"revoked": True})


@api_view(["GET", "POST"])
def security_center_view(request: Request):
    """
    GET: Returns KMS key management status, encrypted variable counts, active sessions,
         recent secret access events, and full audit log.
    POST: Performs live KMS Key Rotation & Envelope Re-wrapping across all stored DEKs without exposing plaintext!
    """
    actor = get_current_actor(request)
    workspace = _get_actor_workspace(actor)

    if request.method == "POST":
        action = request.data.get("action")
        if action == "rotate_kms_key":
            latest_key = (
                EncryptionKeyReference.objects.filter(is_active=True)
                .order_by("-created_at")
                .first()
            )
            current_ver = latest_key.version if latest_key else CURRENT_KEK_VERSION
            ver_num = 1
            if "-v" in current_ver:
                try:
                    ver_num = int(current_ver.split("-v")[-1])
                except ValueError:
                    ver_num = 1
            new_version = f"kms-kek-v{ver_num + 1}"

            with transaction.atomic():
                EncryptionKeyReference.objects.filter(is_active=True).update(
                    is_active=False, rotated_at=timezone.now()
                )
                EncryptionKeyReference.objects.create(
                    version=new_version,
                    provider="AWS-KMS / Local-KMS-Adapter",
                    algorithm="AES-256-GCM",
                    is_active=True,
                )

                rewrapped_count = 0
                for ev in EnvironmentVariable.objects.filter(
                    environment__project__workspace=workspace
                ):
                    ev.encrypted_dek = rewrap_envelope_kek(
                        encrypted_dek=ev.encrypted_dek,
                        old_kek_version=ev.kek_version,
                        new_kek_version=new_version,
                        aad_context=ev.aad_context,
                    )
                    ev.kek_version = new_version
                    ev.save(update_fields=["encrypted_dek", "kek_version"])
                    rewrapped_count += 1

                for rv in RevisionVariable.objects.filter(
                    revision__environment__project__workspace=workspace
                ):
                    rv.encrypted_dek = rewrap_envelope_kek(
                        encrypted_dek=rv.encrypted_dek,
                        old_kek_version=rv.kek_version,
                        new_kek_version=new_version,
                        aad_context=rv.aad_context,
                    )
                    rv.kek_version = new_version
                    rv.save(update_fields=["encrypted_dek", "kek_version"])

                record_audit_event(
                    workspace=workspace,
                    actor=actor,
                    event_type="kms.rotate",
                    summary=f"Rotated KMS Key Encryption Key to {new_version} and re-wrapped {rewrapped_count} active DEKs in {workspace.name}",
                    metadata={
                        "old_version": current_ver,
                        "new_version": new_version,
                        "rewrapped_variables": rewrapped_count,
                    },
                )
            return Response(
                {
                    "new_kek_version": new_version,
                    "rewrapped_variables": rewrapped_count,
                    "message": f"Rotated KMS KEK to {new_version} and re-wrapped {rewrapped_count} variable DEKs in your workspace.",
                }
            )

    keys = EncryptionKeyReference.objects.all().order_by("-created_at")
    audit_events = AuditEvent.objects.filter(workspace=workspace)[:50]
    secret_events = AuditEvent.objects.filter(
        workspace=workspace,
        event_type__in=["secret.reveal", "secret.reveal_all", "secret.pull"],
    )[:20]
    active_sessions = ApiToken.objects.filter(
        workspace=workspace, is_revoked=False
    ).select_related("user")

    ws_active_vars_count = EnvironmentVariable.objects.filter(
        environment__project__workspace=workspace
    ).count()
    ws_revision_vars_count = RevisionVariable.objects.filter(
        revision__environment__project__workspace=workspace
    ).count()

    return Response(
        {
            "actor": serialize_user(actor),
            "workspace": {
                "id": str(workspace.id),
                "name": workspace.name,
                "slug": workspace.slug,
            },
            "kms_keys": [
                {
                    "id": str(k.id),
                    "version": k.version,
                    "provider": k.provider,
                    "algorithm": k.algorithm,
                    "is_active": k.is_active,
                    "created_at": k.created_at.isoformat(),
                    "rotated_at": k.rotated_at.isoformat() if k.rotated_at else None,
                }
                for k in keys
            ],
            "active_sessions": [
                {
                    "id": str(s.id),
                    "name": s.name,
                    "token_prefix": s.token_prefix,
                    "user_handle": s.user.handle,
                    "last_used_at": s.last_used_at.isoformat()
                    if s.last_used_at
                    else s.created_at.isoformat(),
                }
                for s in active_sessions
            ],
            "encryption_summary": {
                "cipher": "AES-256-GCM (96-bit random IV, 128-bit auth tag)",
                "envelope_mode": "Per-secret 256-bit DEK wrapped by KMS KEK",
                "fingerprint_algorithm": "Keyed HMAC-SHA-256",
                "aad_binding": "workspace_id:project_id:environment_id:variable_key",
                "total_encrypted_active_variables": ws_active_vars_count,
                "total_encrypted_revision_snapshots": ws_revision_vars_count,
            },
            "secret_access_events": [
                {
                    "id": str(ev.id),
                    "event_type": ev.event_type,
                    "summary": ev.summary,
                    "actor_label": ev.actor_label,
                    "project_slug": ev.project.slug if ev.project else None,
                    "environment_name": ev.environment_name,
                    "created_at": ev.created_at.isoformat(),
                }
                for ev in secret_events
            ],
            "audit_events": [
                {
                    "id": str(ev.id),
                    "event_type": ev.event_type,
                    "summary": ev.summary,
                    "actor_label": ev.actor_label,
                    "project_slug": ev.project.slug if ev.project else None,
                    "environment_name": ev.environment_name,
                    "metadata": ev.metadata,
                    "created_at": ev.created_at.isoformat(),
                }
                for ev in audit_events
            ],
        }
    )
