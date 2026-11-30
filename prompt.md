# .vault — Complete Product Design & Engineering Specification

You are a senior product designer, staff software engineer, security architect, and developer tooling specialist.

Your task is to design and build **.vault**, a production-quality, developer-first environment variable versioning and secrets management platform.

Do not build a generic SaaS dashboard. Build something that developers would genuinely enjoy using every day.

The product must have a coherent design system, polished interactions, a strong information architecture, and a functional backend.

---

# 1. PRODUCT IDENTITY

**Product name:** `.vault`

**Tagline:** Secrets deserve version control.

**Product description:**

.vault is a developer-first platform for securely storing, managing, versioning, comparing, and deploying environment configurations and application secrets.

Developers create projects, configure environments, store secrets, track every configuration change, roll back revisions, and retrieve authorized configurations through a CLI or API.

The platform is free for individual developers.

**Core philosophy:**
- Developer-first.
- Free for individual developers.
- Security by architecture, not marketing.
- Configuration history should be immutable.
- Simple UX, powerful underlying infrastructure.
- CLI-first compatibility with a polished web experience.

**Target users:**
- Independent developers.
- Full-stack developers.
- AI/ML engineers.
- Startup founders.
- Software development agencies.
- Small engineering teams.

---

# 2. DESIGN DIRECTION

The design should feel like a combination of:

- Linear: clean interface, typography, spacing and navigation.
- Vercel: developer-centric minimalism.
- GitHub: project organization and version history.
- Raycast: polished interactions and command-oriented workflows.
- Terminal: subtle developer aesthetics.

Do not copy any of these products. Create an original visual identity.

## Color system

Use a dark-first design.

Primary background: #090B0F  
Secondary background: #101318  
Elevated surface: #151922  
Borders: #252B36  
Primary text: #F2F4F7  
Secondary text: #929AA8  
Accent: #8B9CFF  
Success: #35C98B  
Warning: #E9B65C  
Danger: #F16D75

Use restrained accent colors. Avoid excessive gradients, glowing effects, glassmorphism and oversized rounded cards.

Use monospace typography for:
- Environment variables.
- Terminal commands.
- Version identifiers.
- Technical metadata.
- Code examples.

Use a clean sans-serif font for general interface content.

Use consistent 4px/8px spacing increments.

The interface should be compact, information-dense, professional and comfortable for extended developer sessions.

## Logo

Create a minimal `.vault` wordmark.

The dot should be visually distinctive but subtle.

Use a small lock, terminal cursor or vault-inspired geometric symbol as an optional icon.

Avoid generic shield logos.

---

# 3. PUBLIC WEBSITE — LANDING PAGE

Create a beautiful, responsive landing page.

Route: `/`

## Navigation

Left:
- `.vault` logo.

Center:
- Product
- Documentation
- Security
- Pricing

Right:
- Sign in
- Get started (primary button)

Keep the navigation minimal and sticky.

## Hero section

Headline:

"Secrets deserve version control."

Supporting text:

"Store, version, and deploy your environment variables securely. One vault for every project, every environment, and every deployment."

Primary CTA:
"Start building — it's free"

Secondary CTA:
"Explore documentation"

Underneath, display:

"No credit card. No complicated setup. Just better secrets management."

## Hero visual

Create an authentic product screenshot/mockup of the actual application.

Display a dark interface containing:

Project: quantiq-api

Environment: production

Variables:
DATABASE_URL       ••••••••••••
JWT_SECRET         ••••••••••••
STRIPE_SECRET_KEY  ••••••••••••
REDIS_URL          ••••••••••••

Revision: v12

Latest activity:
- Updated DATABASE_POOL_SIZE
- Added REDIS_URL
- Production configuration saved

Include a small version history panel.

This should look like an actual working developer product, not an abstract illustration.

## Feature section

Title: "Everything your .env needs. Nothing it doesn't."

Feature cards:

1. Secure secret storage
   Encrypt sensitive environment variables at rest.

2. Version history
   Every save creates a revision. Compare changes and roll back whenever necessary.

3. Environment separation
   Organize development, staging, production and custom environments.

4. CLI integration
   Pull configurations into local development and deployment workflows.

5. Access control
   Manage project membership and environment-level permissions.

6. Audit history
   Track configuration changes and access events.

## How it works

Show a three-step workflow:

01 — Create a project
Connect your application to .vault.

02 — Add your environments
Configure development, staging and production.

03 — Ship with confidence
Retrieve authorized secrets and roll back configuration changes when needed.

## Developer workflow section

Show a realistic terminal:

```bash
npm install -g @vault/cli

vault login

vault init

vault env list

vault pull development

vault diff production

vault rollback production v11
```

Explain that developers can use .vault through both the dashboard and CLI.

## Security section

Title:

"Your secrets stay secret."

Explain:

- Authenticated encryption.
- Envelope encryption.
- KMS-backed key management.
- Strict access controls.
- Secret masking.
- Audit trails.
- Secure machine authentication.

Never claim end-to-end encryption unless the architecture actually supports client-side encryption and the associated key-management constraints.

## Pricing section

Title: "Developer tools should be accessible."

Free developer plan:

- Unlimited personal projects, subject to reasonable abuse protections.
- Development, staging and production environments.
- Version history.
- CLI access.
- Encrypted secret storage.
- Manual configuration rollback.
- Personal account.

Future Team plan:

- Team workspaces.
- Advanced permissions.
- Approval workflows.
- Extended audit retention.
- Team collaboration.
- Advanced integrations.

Do not introduce artificial limitations that make the individual developer experience frustrating.

## Footer

Include:

Product, Documentation, Security, GitHub, Changelog, Terms, Privacy.

---

# 4. AUTHENTICATION

Routes:

`/login`
`/register`
`/forgot-password`

Design a minimal authentication experience.

Support:
- Email and password.
- Google OAuth as an optional provider.
- Email verification.
- Password reset.
- Secure session handling.
- MFA support in the security roadmap.

After registration, redirect users into onboarding.

---

# 5. ONBOARDING

Route: `/onboarding`

Create a short onboarding process.

Step 1: Welcome.

"Let's secure your environment."

Step 2: Create workspace.

Fields:
- Workspace name.
- Workspace slug.

Default workspace name should be the user's name or personal workspace.

Step 3: Create first project.

Fields:
- Project name.
- Description (optional).
- Framework (optional).
- Repository URL (optional).

Step 4: Select initial environments.

Default:
- Development
- Staging
- Production

Step 5: Success.

"Your vault is ready."

Provide commands:

```bash
npm install -g @vault/cli
vault login
vault init
```

Allow users to skip CLI setup and continue directly to the dashboard.

---

# 6. AUTHENTICATED APPLICATION

Base route: `/dashboard`

Use a persistent left sidebar and a compact top navigation.

## Sidebar

Workspace switcher at the top.

Navigation:

OVERVIEW
- Dashboard

WORKSPACE
- Projects
- Environments
- Members

DEVELOPER TOOLS
- CLI & Integrations
- API Tokens

ACCOUNT
- Settings
- Security
- Billing

Bottom:
- User avatar.
- Account name.
- Help/documentation.

Sidebar should be collapsible.

The main content area should use the available screen space efficiently.

---

# 7. DASHBOARD

Route: `/dashboard`

The dashboard should provide a quick overview of the user's projects and configuration activity.

Header:

"Good afternoon, [name]."

Supporting text:

"Here's what's happening across your projects."

Statistics:

- Total projects.
- Total environments.
- Configuration revisions.
- Recent activity.

Projects section:

Display project rows/cards with:

- Project name.
- Description.
- Environment count.
- Last updated.
- Last revision.
- Quick access.

Recent activity:

- Project created.
- Environment updated.
- New revision published.
- Secret rotated.
- Member added.
- Configuration rolled back.

Primary action:

"+ New project"

Include an empty state for new accounts.

---

# 8. PROJECT MANAGEMENT

Routes:

`/dashboard/projects`
`/dashboard/projects/new`
`/dashboard/projects/[projectId]`

Project creation:

- Project name.
- Description.
- Repository URL.
- Framework.
- Initial environments.

Project details page:

Header:
- Project name.
- Project description.
- Repository link.
- Project settings.
- Environment status.

Tabs:

- Overview
- Environments
- Activity
- Members
- Settings

Project overview should show:

- Environment summary.
- Recent revisions.
- Recent activity.
- Quick actions.

Allow project owners to rename, archive and delete projects with appropriate confirmations.

---

# 9. ENVIRONMENT MANAGEMENT

Routes:

`/dashboard/projects/[projectId]/environments`
`/dashboard/projects/[projectId]/environments/[environmentId]`

Default environments:

- Development
- Staging
- Production

Each environment should have:

- Name.
- Environment type.
- Description.
- Variables count.
- Latest revision.
- Last updated.
- Access policy.

Environment page is one of the most important interfaces.

## Environment header

Example:

quantiq-api / production

Show:
- Environment badge.
- Current revision.
- Last updated.
- Configuration status.

Actions:

- Add variable.
- Import .env.
- Export .env.
- Save revision.
- Compare revisions.
- Rollback.
- Environment settings.

## Variables interface

Display a clean, compact table.

Columns:

KEY | VALUE | UPDATED | ACTIONS

Example:

DATABASE_URL       ••••••••••••
JWT_SECRET         ••••••••••••
STRIPE_SECRET_KEY  ••••••••••••
REDIS_URL          ••••••••••••

Actions per variable:

- Reveal/hide.
- Copy (with explicit reveal permission).
- Edit.
- Delete.

Provide a search input.

Allow users to add variables using:

- Key/value form.
- Multiline editor.
- `.env` file import.

Validate variable names.

Preserve multiline values, quotes and special characters.

Never expose secret values through ordinary application logs or error messages.

## Environment editor

Create a code-editor-like interface.

Allow editing multiple key/value pairs.

Support:
- Syntax highlighting.
- Search.
- Validation.
- Unsaved changes indicator.
- Save as new revision.
- Cancel changes.

Avoid making a plain textarea the only editing experience.

---

# 10. VERSION CONTROL

Route:

`/dashboard/projects/[projectId]/environments/[environmentId]/history`

This is a core differentiating feature.

Every successful configuration save creates an immutable revision.

Revision structure:

- Revision ID.
- Revision number.
- Parent revision.
- Author.
- Timestamp.
- Commit message.
- Changed key metadata.
- Encrypted snapshot reference.

History interface:

v12 — Latest
v11
v10
v9

Show:
- Author.
- Time.
- Commit message.
- Number of changed variables.

## Revision comparison

Create a side-by-side diff experience.

Example:

```diff
+ REDIS_URL
~ DATABASE_POOL_SIZE: changed
- OLD_API_KEY
```

For secrets, do not reveal actual values by default.

Display whether a value was added, modified or removed.

## Rollback

Allow rollback to a selected historical revision.

Important:

Rollback must create a new revision containing the previous configuration state.

Never delete historical revisions.

Example:

v12 → rollback to v10 → creates v13.

The version history remains intact.

---

# 11. ENVIRONMENT PROMOTION

Allow users to promote configuration between environments.

Example:

Development → Staging → Production.

Promotion must be an explicit operation.

Before promotion:
- Show a configuration diff.
- Identify changed keys.
- Warn about production changes.
- Require confirmation.

Do not automatically overwrite environment-specific secrets.

Allow the system to distinguish shared configuration from environment-specific secrets.

---

# 12. TEAM AND ACCESS MANAGEMENT

Routes:

`/dashboard/members`
`/dashboard/projects/[projectId]/members`
`/dashboard/projects/[projectId]/environments/[environmentId]/proposals`

Support roles:

Owner:
- Full control over project, environments, members, and approval rules.

Admin:
- Project and member administration, plus approval authority.

Developer:
- Read/write access to authorized environments (configurable per environment as either Direct Edit or Approval Required).

Viewer:
- Metadata and history access without secret reveal.

Deployment identity:
- Machine-level, scoped access.

## Seamless Solo-to-Collaborative Flow

A project starts as a single developer's project (e.g., Andrew creates a project and configures `.env`). The moment Andrew invites another person, the project seamlessly becomes a multi-person collaborative project without requiring complex organization upgrades.

When inviting or managing a collaborator, the Owner (Andrew) configures two things per environment (`development`, `staging`, `production`, etc.):

1. **Read Access Level:**
   - `No Access`: Environment is hidden/inaccessible.
   - `Metadata Only`: Collaborator can see key names, timestamps, and revision diffs (to verify schema parity) without revealing or pulling secret values.
   - `Read & Pull`: Collaborator can reveal authorized secrets and pull `.env` via CLI/UI.

2. **Write & Approval Mode (How collaborator changes are applied):**
   - `Read Only`: Cannot modify variables.
   - `Propose Changes (Owner Approval Required)`: Collaborator can add, update, or remove variables in the UI or via `vault push`, which creates a **Change Proposal (Pending Revision)**. The live environment configuration does NOT change until the Owner/Admin reviews the diff and clicks **Approve & Publish** (which mints the next immutable revision, e.g., `v13`, recording both the author and the approver).
   - `Direct Edit (No Approval Needed)`: Trusted collaborator whose saves or `vault push` commands immediately publish a new immutable revision (`v13`) without waiting for owner approval, while still logging full authorship in revision history for 1-click rollback.

The Owner can toggle a collaborator between **Propose Changes (Approval Required)** and **Direct Edit (No Approval Needed)** at any time, globally or per environment (for example: Direct Edit on `development`, Approval Required on `production`).

Permissions should be granular.

A developer may have access to development and staging but not production.

Production access should be separately controllable.

Implement invitation workflows, change proposal review/approval, and membership revocation.

---

# 13. SECURITY CENTER

Route: `/dashboard/security`

Display:

- Account security status.
- Active sessions.
- API tokens.
- Machine identities.
- Recent secret access events.
- Recent security events.
- MFA status.
- Key-management status.

Allow:
- Session revocation.
- Token revocation.
- Token rotation.
- Member access review.

Never display raw tokens after their initial creation.

---

# 14. CLI AND INTEGRATIONS

Route: `/dashboard/integrations`

Provide a dedicated developer setup page.

Show installation commands.

Example:

```bash
npm install -g @vault/cli
```

Authentication:

```bash
vault login
```

Initialize:

```bash
vault init
```

Pull environment:

```bash
vault pull development
```

Push environment:

```bash
vault push development
```

Compare revisions:

```bash
vault diff production v11 v12
```

Run application with injected environment:

```bash
vault run --env production -- npm start
```

Support:
- GitHub Actions.
- Docker.
- Local development.
- Deployment automation.
- Scoped service tokens.

Build a CLI that actually communicates with the backend. Do not present fake commands as functional.

Use scoped credentials, expiration and revocation.

Never embed master encryption keys inside the CLI binary.

---

# 15. DATABASE AND BACKEND ARCHITECTURE

Build a multi-tenant architecture.

Core entities:

User
Workspace
WorkspaceMember
Project
ProjectMember
EnvironmentPermission
Environment
EnvironmentVariable
ConfigurationRevision
RevisionVariable
ChangeProposal
ApiToken
MachineIdentity
AuditEvent
Invitation
EncryptionKeyReference

Suggested relationships:

User → WorkspaceMembership → Workspace

Workspace → Projects

Project → Environments

Environment → Variables

Environment → Revisions

Revision → Immutable encrypted snapshot

Project → Members

Workspace → AuditEvents

Enforce tenant isolation at the database and service layers.

Never rely solely on frontend authorization.

Use database transactions when publishing configuration revisions.

Ensure revisions cannot be modified after creation.

## Secret storage

Implement envelope encryption.

Use:
- AES-256-GCM for authenticated encryption.
- Secure random data encryption keys.
- KMS-backed key encryption keys.
- Per-secret or per-snapshot data encryption keys.
- Key version metadata.
- Secure nonce generation.
- Authenticated additional data binding ciphertext to its tenant, project, environment and variable identity.

Store encrypted payloads only.

Never store production secret plaintext in database columns.

Use keyed HMAC-SHA-256 for fingerprints where needed.

Never use reversible encryption as a substitute for authentication or access control.

Implement key rotation and rewrapping strategy.

Use a managed KMS in production. Do not hardcode encryption keys or commit them to source control.

## Audit logging

Track:
- Authentication events.
- Secret reveals.
- Secret updates.
- Revision creation.
- Rollbacks.
- Token creation.
- Token revocation.
- Permission changes.
- Environment exports.
- Deployment access.

Never include secret values in logs.

---

# 16. TECH STACK

Use the existing repository's architecture where appropriate.

If starting from scratch, preferred stack:

Frontend:
- Next.js.
- TypeScript.
- Tailwind CSS.
- shadcn/ui.
- Lucide icons.
- Monaco Editor or CodeMirror for configuration editing.

Backend:
- Dedicated Python **Django** + **Django REST Framework** backend service (`backend/`).
- PostgreSQL (with SQLite local dev fallback) via Django ORM.
- Python `cryptography` (`AESGCM`) for AES-256-GCM envelope encryption, KMS KEK wrapping, AAD binding, and HMAC-SHA-256 fingerprinting.
- Redis where background processing is required.

Authentication:
- Secure session-based authentication.
- OAuth support.

Security:
- Managed KMS.
- AES-256-GCM.
- HMAC-SHA-256.
- TLS.
- Strict server-side authorization.

CLI:
- TypeScript.
- Node.js.
- Commander.js or an equivalent CLI framework.

Testing:
- Unit tests.
- Integration tests.
- Authorization tests.
- Encryption/decryption tests.
- Tenant isolation tests.
- CLI integration tests.

Use migrations and environment-specific configuration.

---

# 17. UX AND INTERACTION REQUIREMENTS

Every page must be responsive.

Desktop is the primary experience, but mobile must remain usable.

Implement:

- Loading states.
- Empty states.
- Error states.
- Toast notifications.
- Confirmation dialogs.
- Search.
- Keyboard navigation.
- Accessible controls.
- Consistent breadcrumbs.
- Command palette (Cmd/Ctrl + K).
- Skeleton loaders.

Use realistic sample data for initial development.

Do not create inert buttons.

Every visible action should work or be clearly marked as unavailable in the current release.

Do not fabricate successful security operations.

---

# 18. NON-NEGOTIABLE SECURITY RULES

1. Never store plaintext secrets in the database.
2. Never log secrets.
3. Never expose secrets in URLs.
4. Never put master keys in source code.
5. Never expose unrestricted workspace-wide credentials to deployment processes.
6. Enforce permissions server-side.
7. Ensure all secret access is authorized and audited.
8. Use secure secret delivery.
9. Ensure immutable revision history.
10. Validate tenant ownership on every resource operation.
11. Protect against CSRF, XSS, SQL injection and broken object-level authorization.
12. Avoid caching decrypted secrets in shared caches.
13. Never claim encryption guarantees that have not been implemented and tested.

---

# 19. DEVELOPMENT EXECUTION PLAN

Do not attempt to implement every feature in one uncontrolled pass.

First inspect the existing repository.

Then:

Phase 1 — Foundation:
- Architecture.
- Design system.
- Database schema.
- Authentication.
- Workspace and project management.

Phase 2 — Core product:
- Environment management.
- Variable editor.
- Encryption service.
- Immutable revisions.
- Diff and rollback.

Phase 3 — Security:
- Access control.
- Audit events.
- Key lifecycle.
- Security center.

Phase 4 — Developer experience:
- CLI.
- API tokens.
- Machine identities.
- Environment retrieval.
- Integrations.

Phase 5 — Polish:
- Landing page.
- Documentation.
- Empty states.
- Responsive layouts.
- Testing.
- Performance.

Before implementation, produce:
1. Repository assessment.
2. Architecture proposal.
3. Database schema.
4. Page and route map.
5. Security threat model.
6. Implementation sequence.

Then implement incrementally, testing each phase.

Do not substitute mock functionality for real security infrastructure.

Where a managed service or credential is not configured, implement an explicit development adapter and document the production configuration required.

---

# FINAL PRODUCT STANDARD

The final result should feel like a real developer infrastructure company, not a hackathon prototype.

A developer should be able to:

1. Visit .vault.
2. Understand the product in seconds.
3. Create an account.
4. Create a project.
5. Add development, staging and production environments.
6. Store encrypted secrets.
7. Save configuration revisions.
8. Compare revisions.
9. Roll back safely.
10. Retrieve authorized configurations through the CLI.

Make the experience exceptionally polished.

Build .vault as a product that developers trust with their most important application configuration.