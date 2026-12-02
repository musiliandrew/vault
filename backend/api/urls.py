from django.urls import path
from . import views

urlpatterns = [
    path("auth/session/", views.auth_session_view, name="auth-session"),
    path("auth/oauth/", views.oauth_start_view, name="auth-oauth-start"),
    path("auth/oauth/callback/", views.oauth_callback_view, name="auth-oauth-callback"),
    path("onboarding/complete/", views.onboarding_complete_view, name="onboarding-complete"),
    path("dashboard/", views.dashboard_overview_view, name="dashboard-overview"),
    path("projects/", views.projects_list_create_view, name="projects-list-create"),
    path("projects/<str:project_key>/", views.project_detail_view, name="project-detail"),
    path(
        "projects/<str:project_key>/members/",
        views.project_members_permissions_view,
        name="project-members-permissions",
    ),
    path(
        "projects/<str:project_key>/folders/",
        views.project_folders_view,
        name="project-folders",
    ),
    path(
        "projects/<str:project_key>/folders/<str:folder_id>/",
        views.project_folder_detail_view,
        name="project-folder-detail",
    ),
    path(
        "projects/<str:project_key>/promote/",
        views.environment_promote_view,
        name="environment-promote",
    ),
    path(
        "projects/<str:project_key>/proposals/<str:proposal_id>/review/",
        views.proposal_review_view,
        name="proposal-review",
    ),
    path(
        "projects/<str:project_key>/environments/<str:env_slug>/",
        views.environment_detail_view,
        name="environment-detail",
    ),
    path(
        "projects/<str:project_key>/environments/<str:env_slug>/reveal/",
        views.secret_reveal_view,
        name="secret-reveal",
    ),
    path(
        "projects/<str:project_key>/environments/<str:env_slug>/compare/",
        views.revision_compare_view,
        name="revision-compare",
    ),
    path(
        "projects/<str:project_key>/environments/<str:env_slug>/rollback/",
        views.environment_rollback_view,
        name="environment-rollback",
    ),
    path("tokens/", views.tokens_and_machines_view, name="tokens-and-machines"),
    path("security/", views.security_center_view, name="security-center"),
]
