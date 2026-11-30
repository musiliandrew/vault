<p align="center">
  <img src="public/logo.svg" alt=".vault logo" height="44" />
</p>

<h1 align="center">.vault — Secrets deserve version control.</h1>

<p align="center">
  A developer-first environment variable versioning, team approval, and secrets management platform built with <strong>Next.js 16</strong> and <strong>Django REST Framework</strong>.
</p>

---

## Overview

**`.vault`** is a developer-first platform for securely storing, versioning, comparing, sharing, and deploying environment configurations and application secrets across `development`, `staging`, `production`, and custom environments.

- **Security by Architecture:** Every secret is encrypted at rest using **AES-256-GCM Envelope Encryption** with unique 256-bit Data Encryption Keys (DEKs), KMS-backed Key Encryption Keys (KEKs), Authenticated Additional Data (`AAD`) binding (`workspace:project:environment:key`), and keyed **HMAC-SHA-256** fingerprints. Plaintext secrets never sit in database columns.
- **Immutable Version Control:** Every configuration change mints an immutable revision (`v1 → vN`). Compare any two revisions side-by-side without exposing secret values, and roll back non-destructively (`v12 → rollback to v10 → creates v13`).
- **Seamless Solo-to-Collaborative Workflow:** Start solo in your own clean workspace. When you invite a collaborator to a project, you control their permissions per environment—allowing **Direct Edit (no approval needed)** on `development` while requiring **Owner Approval (`Propose Changes`)** before their changes publish a new revision to `production`.
- **Dashboard & CLI Parity:** Manage secrets from the dark-first web interface or directly from your terminal with `@vault/cli` (`cli/vault.mjs`).

---

## Core Features

| Feature | Description |
| :--- | :--- |
| **AES-256-GCM Envelope Encryption** | Per-secret 256-bit random DEKs wrapped by versioned KMS KEKs (`kms-kek-v1`, rotatable live with automatic DEK re-wrapping). |
| **Zero-Plaintext HMAC Diffs** | Keyed `HMAC-SHA-256` fingerprints detect added (`+`), modified (`~`), and removed (`-`) secrets across revisions and environments without decrypting values. |
| **Immutable Revision History & Rollback** | Every save creates an append-only snapshot. Rolling back restores a historical snapshot by minting a new revision so audit history remains intact. |
| **Owner Approval vs. Direct Edit** | Granular per-collaborator, per-environment access matrix (`No Access`, `Metadata Only`, `Read & Pull`, `Propose Changes (Owner Allows)`, `Direct Edit`). |
| **Cross-Environment Promotion** | Promote variables across `development → staging → production` while distinguishing shared configuration from environment-specific secrets. |
| **Table & `.env` Code Editor** | Switch between a masked variable table (with audited single-key reveal & copy) and a line-numbered multiline `.env` code editor with import/export. |
| **Security Center & Audit Trail** | Live KMS key rotation, active session & token revocation, secret reveal telemetry, and an append-only workspace audit log. |
| **`@vault/cli` Integration** | Functional Node.js CLI (`login`, `env list`, `pull`, `push`, `diff`, `rollback`) communicating directly with the Django REST API. |

---

## Tech Stack

- **Frontend:** Next.js `16.4.6` (App Router, Turbopack), React `19.3`, TypeScript `5`, Tailwind CSS `v4`, self-hosted `Schibsted Grotesk Variable` & `JetBrains Mono Variable`.
- **Backend:** Python `3.11+`, Django `6.1`, Django REST Framework, `django-cors-headers`, `cryptography` (`AESGCM`).
- **Database:** PostgreSQL (configurable via `POSTGRES_*` environment variables) with automatic zero-config SQLite local development fallback.
- **CLI:** Node.js ES Module CLI (`cli/vault.mjs`).

---

## Project Structure

```text
.
├── app/                                # Next.js 16 App Router Frontend
│   ├── components/                     # Logo, Nav, interactive AppMockup
│   ├── login/                          # Sign in + instant demo role switcher
│   ├── register/                       # Account registration (clean workspace)
│   ├── forgot-password/                # Password reset flow
│   ├── onboarding/                     # 5-step guided workspace & project setup
│   ├── dashboard/                      # Authenticated application
│   │   ├── projects/                   # Project list, creation, overview, promotion & delete modal
│   │   │   └── [projectId]/
│   │   │       ├── environments/       # Masked variable table, .env code editor & revision history
│   │   │       └── members/            # Collaborator invite & Direct Edit vs. Owner Approval matrix
│   │   ├── environments/               # Cross-project environment matrix
│   │   ├── members/                    # Workspace members overview
│   │   ├── integrations/               # Live CLI executor & CI/CD deployment snippets
│   │   ├── tokens/                     # Scoped API tokens & Machine Identities
│   │   ├── security/                   # KMS key rotation, active sessions & audit log
│   │   ├── settings/                   # Account & workspace profile
│   │   └── billing/                    # Free Developer Plan & Team governance overview
│   ├── icon.svg                        # Vector browser favicon
│   └── favicon.ico                     # Binary multi-platform favicon
├── backend/                            # Django REST Framework Backend
│   ├── api/
│   │   ├── crypto.py                   # AES-256-GCM envelope encryption, KMS KEK wrapping & HMAC-SHA-256
│   │   ├── models.py                   # 16 multi-tenant models (Workspace, Project, Revision, Proposal, Audit...)
│   │   ├── services.py                 # Transactional revision publishing, proposal review & rollback engine
│   │   ├── views.py                    # REST API views (/api/v1/...)
│   │   └── urls.py                     # API route definitions
│   ├── vault_backend/                  # Django project settings & WSGI/URL config
│   ├── manage.py
│   └── requirements.txt
├── cli/
│   └── vault.mjs                       # Functional @vault/cli binary
└── public/                             # Static SVG brand assets (logo.svg, logo-mark.svg)
```

---

## Getting Started Locally

### 1. Start the Django Backend (`http://localhost:8000`)

```bash
# Create and activate a Python virtual environment
python -m venv backend/.venv

# Windows (PowerShell)
backend\.venv\Scripts\pip install -r backend\requirements.txt
backend\.venv\Scripts\python backend\manage.py migrate
backend\.venv\Scripts\python backend\manage.py runserver 8000

# macOS / Linux
source backend/.venv/bin/activate
pip install -r backend/requirements.txt
python backend/manage.py migrate
python backend/manage.py runserver 8000
```

### 2. Start the Next.js Frontend (`http://localhost:3000`)

```bash
npm install
npm run dev
```

Open **[http://localhost:3000](http://localhost:3000)** in your browser:
- Create a fresh, empty personal account at **[http://localhost:3000/register](http://localhost:3000/register)**, or
- Sign in at **[http://localhost:3000/login](http://localhost:3000/login)** (or use the instant demo accounts `@andrew` Owner / `@kofi` Collaborator to test the collaborative approval workflow).

### 3. Use the `@vault/cli` From Your Terminal

```bash
# Authenticate with the Django backend
node cli/vault.mjs login andrew

# List environments and revision status
node cli/vault.mjs env list quantiq-api

# Pull decrypted environment variables
node cli/vault.mjs pull quantiq-api development

# Push a variable update (creates a revision or submits an approval proposal)
node cli/vault.mjs push quantiq-api development REDIS_CACHE_TTL=3600

# Compare two revisions using zero-plaintext HMAC fingerprints
node cli/vault.mjs diff quantiq-api production 10 12

# Roll back non-destructively to a previous snapshot (mints a new revision)
node cli/vault.mjs rollback quantiq-api production 11
```

---

## Security Rules Enforced

1. **Zero Plaintext at Rest:** Secret values are encrypted with `AES-256-GCM` before database persistence.
2. **AAD Context Binding:** Every ciphertext is cryptographically bound to `workspace_id:project_id:environment_id:variable_key` so ciphertext cannot be moved across tenants or environments.
3. **Immutable History:** Revisions are append-only; rollbacks create a new revision (`vN+1`) from the historical snapshot.
4. **One-Time Token Display:** Personal CLI tokens and Machine Identities are shown only once at creation and stored as `SHA-256` digests.
5. **Zero-Plaintext Audit Trail:** Every login, secret reveal, pull, revision publish, proposal approval, permission change, and KMS key rotation is logged without secret values.

---

## License

MIT © [Andrew Musili](https://github.com/musiliandrew)
