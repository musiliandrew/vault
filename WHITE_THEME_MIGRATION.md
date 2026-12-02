# `.vault` White Theme (Default Light Mode) Migration Plan

This checklist tracks migrating **all screens, components, brand assets, and modals** in `.vault` from the current dark-first palette to a crisp **white theme as the default**.

Mark items `[x]` as each step is completed and visually verified.

---

## 1. Architecture Overview & Design Tokens

Most of the frontend already uses semantic Tailwind v4 tokens in [`app/globals.css`](app/globals.css), so updating the root `@theme` tokens will shift ~85% of the UI automatically. The remaining work is replacing hardcoded dark hex colors (`hover:bg-[#a3b1ff]`, heavy black drop-shadows, dark SVG fills) and refining all **9 modals** so backdrops, surfaces, borders, and contrast look clean on white.

### Target Light-Theme Token Palette (`app/globals.css`)

| Token | Current (Dark) | New Default (Light) | Role & Contrast Notes |
| :--- | :--- | :--- | :--- |
| `--color-bg` | `#090b0f` | `#ffffff` | Primary page canvas, input backgrounds, modal card backgrounds, text on filled buttons (`text-bg`) |
| `--color-bg-2` | `#101318` | `#f7f8fa` | Subtle secondary panels, sidebar, table headers, cards |
| `--color-surface` | `#151922` | `#eef1f6` | Hover states, inline code pills, subtle badges, secondary buttons |
| `--color-line` | `#252b36` | `#dde2eb` | Crisp 1px borders and dividers |
| `--color-ink` | `#f2f4f7` | `#0d1321` | Primary text (~18.5:1 contrast on `#ffffff`) |
| `--color-ink-2` | `#929aa8` | `#556070` | Secondary/muted text (~6.2:1 contrast on `#ffffff`, WCAG AA) |
| `--color-accent` | `#8b9cff` | `#4f46e5` | Primary indigo CTA & links (~6.3:1 with white `text-bg`) |
| `--color-accent-hover` | *(hardcoded `#a3b1ff`)* | `#4338ca` | **New token** replacing all 17 hardcoded `hover:bg-[#a3b1ff]` classes |
| `--color-ok` | `#35c98b` | `#0f8a5f` | Success badges, `ALLOW` / `Direct Edit` buttons (~4.55:1 with white `text-bg`) |
| `--color-warn` | `#e9b65c` | `#b45309` | Warnings, `Propose Changes` buttons (~5.02:1 with white `text-bg`) |
| `--color-bad` | `#f16d75` | `#dc2626` | Destructive actions, errors, `Delete` buttons (~4.83:1 with white `text-bg`) |
| `html { color-scheme }` | `dark` | `light` | Ensures native `<select>`, scrollbars, and form controls render in light mode |

### Standard Modal Styling (Light Mode)
- **Backdrop:** Replace `bg-black/75` and `bg-black/70` with `bg-ink/35 backdrop-blur-[2px]`
- **Modal Card:** Replace `bg-bg-2 shadow-2xl` with `bg-bg shadow-[0_20px_50px_-12px_rgba(15,23,42,0.18)]`
- **Borders:** `border-line` for standard modals, `border-bad/40` for destructive modals

---

## Phase 1: Core Theme Foundation & Brand Assets

- [x] **1.1 Global theme tokens** — [`app/globals.css`](app/globals.css)
  - Update `@theme` color variables to the light palette above
  - Add `--color-accent-hover: #4338ca;`
  - Change `color-scheme: dark;` → `color-scheme: light;`
  - Tune `::selection` tint for light backgrounds (`color-mix(in srgb, var(--color-accent) 18%, transparent)`)
- [x] **1.2 React Logo component** — [`app/components/Logo.tsx`](app/components/Logo.tsx)
  - Update `LogoMark` SVG fills/strokes (`#101318`, `#252B36`, `#8B9CFF`, `#F2F4F7`) so the mark looks sharp on white surfaces
  - Update `.vault` dot glow (`shadow-[0_0_10px_rgba(139,156,255,0.45)]` → subtle indigo glow or crisp solid dot)
- [x] **1.3 Static brand SVGs (optional/recommended)** — [`app/icon.svg`](app/icon.svg), [`public/logo-mark.svg`](public/logo-mark.svg), [`public/logo.svg`](public/logo.svg)
  - Align `public/logo.svg` wordmark fill (`#F2F4F7` → `#0D1321` or theme-matched mark) so it is readable on light backgrounds

---

## Phase 2: All Modals (9 Modals Across 4 Files)

Audit and update every modal overlay, card surface, input field, badge, and action button:

- [x] **2.1 Command Palette Modal (`Cmd/Ctrl+K`)** — [`app/dashboard/layout.tsx`](app/dashboard/layout.tsx) *(line 351)*
  - Backdrop `bg-black/70` → `bg-ink/35 backdrop-blur-[2px]`
  - Card `bg-bg-2 shadow-2xl` → `bg-bg` with light shadow
  - Verify search input, keyboard hint `<kbd>`, and hover item contrast
- [x] **2.2 Delete Project Confirmation Modal** — [`app/dashboard/projects/[projectId]/page.tsx`](app/dashboard/projects/[projectId]/page.tsx) *(line 609)*
  - Backdrop `bg-black/75` → `bg-ink/35 backdrop-blur-[2px]`
  - Card `bg-bg-2` → `bg-bg`, crisp `border-bad/40`, verify confirmation input & destructive button contrast
- [x] **2.3 Promote Environment Modal** — [`app/dashboard/projects/[projectId]/page.tsx`](app/dashboard/projects/[projectId]/page.tsx) *(line 695)*
  - Backdrop `bg-black/75` → `bg-ink/35 backdrop-blur-[2px]`
  - Card `bg-bg-2` → `bg-bg`, verify `<select>` dropdowns, warning banner, and key diff pills
- [x] **2.4 Create Folder Modal** — [`app/components/FolderManager.tsx`](app/components/FolderManager.tsx) *(line 260)*
  - Backdrop `bg-black/75` → `bg-ink/35 backdrop-blur-[2px]`
  - Card `bg-bg-2` → `bg-bg`, verify error banner, input, and submit button
- [x] **2.5 Rename Folder Modal (FolderManager)** — [`app/components/FolderManager.tsx`](app/components/FolderManager.tsx) *(line 313)*
  - Backdrop `bg-black/75` → `bg-ink/35 backdrop-blur-[2px]`
  - Card `bg-bg-2` → `bg-bg`
- [x] **2.6 Delete Folder Modal (FolderManager)** — [`app/components/FolderManager.tsx`](app/components/FolderManager.tsx) *(line 360)*
  - Backdrop `bg-black/75` → `bg-ink/35 backdrop-blur-[2px]`
  - Card `bg-bg-2` → `bg-bg`, verify `border-bad/40` and delete button contrast
- [x] **2.7 Subfolder Create Modal (Environment View)** — [`app/dashboard/projects/[projectId]/environments/[environmentId]/page.tsx`](app/dashboard/projects/[projectId]/environments/[environmentId]/page.tsx) *(line 988)*
  - Backdrop `bg-black/75` → `bg-ink/35 backdrop-blur-[2px]`
  - Card `bg-bg-2` → `bg-bg`
- [x] **2.8 Rename Folder Modal (Environment View)** — [`app/dashboard/projects/[projectId]/environments/[environmentId]/page.tsx`](app/dashboard/projects/[projectId]/environments/[environmentId]/page.tsx) *(line 1039)*
  - Backdrop `bg-black/75` → `bg-ink/35 backdrop-blur-[2px]`
  - Card `bg-bg-2` → `bg-bg`
- [x] **2.9 Delete Folder Modal (Environment View)** — [`app/dashboard/projects/[projectId]/environments/[environmentId]/page.tsx`](app/dashboard/projects/[projectId]/environments/[environmentId]/page.tsx) *(line 1086)*
  - Backdrop `bg-black/75` → `bg-ink/35 backdrop-blur-[2px]`
  - Card `bg-bg-2` → `bg-bg`, verify `border-bad/40` and delete button contrast

---

## Phase 3: Public & Auth Screens (5 Screens + 2 Shared Components)

- [x] **3.1 Top Navigation Bar** — [`app/components/Nav.tsx`](app/components/Nav.tsx)
  - Replace `hover:bg-[#a3b1ff]` with `hover:bg-accent-hover`
  - Verify sticky translucent header (`bg-bg/90 backdrop-blur-sm`) over white sections
- [x] **3.2 Interactive Product Mockup** — [`app/components/AppMockup.tsx`](app/components/AppMockup.tsx)
  - Replace heavy dark shadow `shadow-[0_24px_60px_-24px_rgba(0,0,0,0.85)]` with light elevation shadow `shadow-[0_20px_50px_-20px_rgba(15,23,42,0.14)]`
  - Verify tabs, approval banner, diff pills (`+`, `~`, `-`), and rollback button readability
- [x] **3.3 Landing Page (`/`)** — [`app/page.tsx`](app/page.tsx)
  - Replace `hover:bg-[#a3b1ff]` (lines 158, 472) with `hover:bg-accent-hover`
  - Replace CLI preview shadow `shadow-[0_20px_50px_-24px_rgba(0,0,0,0.8)]` (line 329) with light shadow
  - Verify Hero, Feature cards, Security section, Pricing cards, and Footer contrast
- [x] **3.4 Login Screen (`/login`)** — [`app/login/page.tsx`](app/login/page.tsx)
  - Replace `hover:bg-[#a3b1ff]` (line 100) with `hover:bg-accent-hover`
  - Verify card surface, borders, inputs, and error alert on white
- [x] **3.5 Register Screen (`/register`)** — [`app/register/page.tsx`](app/register/page.tsx)
  - Replace `hover:bg-[#a3b1ff]` (line 116) with `hover:bg-accent-hover`
  - Verify form inputs and validation alerts
- [x] **3.6 Forgot Password Screen (`/forgot-password`)** — [`app/forgot-password/page.tsx`](app/forgot-password/page.tsx)
  - Replace `hover:bg-[#a3b1ff]` (lines 68, 105) with `hover:bg-accent-hover`
- [x] **3.7 Onboarding Wizard (`/onboarding`)** — [`app/onboarding/page.tsx`](app/onboarding/page.tsx)
  - Replace all 5 `hover:bg-[#a3b1ff]` occurrences (lines 134, 196, 280, 361, 404) with `hover:bg-accent-hover`
  - Verify step progress bar, environment checkboxes, and `.env` textarea contrast

---

## Phase 4: Dashboard Shell & Core Project/Environment Screens (7 Screens + FolderManager)

- [x] **4.1 Dashboard Layout & Sidebar** — [`app/dashboard/layout.tsx`](app/dashboard/layout.tsx)
  - Replace `hover:bg-[#a3b1ff]` (line 336) with `hover:bg-accent-hover`
  - Verify active nav item highlight, collapsed sidebar, workspace badge, pending approvals pill, and top bar
- [x] **4.2 Dashboard Overview (`/dashboard`)** — [`app/dashboard/page.tsx`](app/dashboard/page.tsx)
  - Replace `hover:bg-[#a3b1ff]` (line 108) with `hover:bg-accent-hover`
  - Verify KPI stat cards, recent projects, pending approvals, and activity feed
- [x] **4.3 Projects List (`/dashboard/projects`)** — [`app/dashboard/projects/page.tsx`](app/dashboard/projects/page.tsx)
  - Replace `hover:bg-[#a3b1ff]` (line 36) with `hover:bg-accent-hover`
  - Verify project cards, framework badges, and environment pills
- [x] **4.4 New Project (`/dashboard/projects/new`)** — [`app/dashboard/projects/new/page.tsx`](app/dashboard/projects/new/page.tsx)
  - Replace `hover:bg-[#a3b1ff]` (line 170) with `hover:bg-accent-hover`
  - Verify form fields and environment starter cards
- [x] **4.5 Folder Manager Component** — [`app/components/FolderManager.tsx`](app/components/FolderManager.tsx)
  - Replace `hover:bg-[#a3b1ff]` (line 231) with `hover:bg-accent-hover`
  - Verify nested tree connector lines, folder rows, and action buttons on white
- [x] **4.6 Project Overview (`/dashboard/projects/[projectId]`)** — [`app/dashboard/projects/[projectId]/page.tsx`](app/dashboard/projects/[projectId]/page.tsx)
  - Replace `hover:bg-[#a3b1ff]` (line 212) with `hover:bg-accent-hover`
  - Verify environment cards, status dots, tabs, danger zone card, and audit snippet
- [x] **4.7 Environment & Folder `.env` Editor (`/dashboard/projects/[projectId]/environments/[environmentId]`)** — [`app/dashboard/projects/[projectId]/environments/[environmentId]/page.tsx`](app/dashboard/projects/[projectId]/environments/[environmentId]/page.tsx)
  - Replace `hover:bg-[#a3b1ff]` (lines 515, 704) with `hover:bg-accent-hover`
  - Verify masked variable table, reveal/copy buttons, unsaved-changes bar, proposal review cards, and multiline `.env` code editor with line numbers
- [x] **4.8 Revision History & Diff (`/dashboard/projects/[projectId]/environments/[environmentId]/history`)** — [`app/dashboard/projects/[projectId]/environments/[environmentId]/history/page.tsx`](app/dashboard/projects/[projectId]/environments/[environmentId]/history/page.tsx)
  - Verify revision timeline, side-by-side diff (`+`, `~`, `-` tints), and rollback buttons

---

## Phase 5: Team, Developer Tools & Account Screens (8 Screens)

- [x] **5.1 Project Members & Permissions Matrix (`/dashboard/projects/[projectId]/members`)** — [`app/dashboard/projects/[projectId]/members/page.tsx`](app/dashboard/projects/[projectId]/members/page.tsx)
  - Replace `hover:bg-[#a3b1ff]` (line 255) with `hover:bg-accent-hover`
  - Verify invite form and per-environment permission `<select>` dropdowns
- [x] **5.2 Workspace Environments Matrix (`/dashboard/environments`)** — [`app/dashboard/environments/page.tsx`](app/dashboard/environments/page.tsx)
  - Verify cross-project table rows, revision badges, and status indicators
- [x] **5.3 Workspace Members (`/dashboard/members`)** — [`app/dashboard/members/page.tsx`](app/dashboard/members/page.tsx)
  - Verify member list, role badges, and project membership chips
- [x] **5.4 CLI & Integrations (`/dashboard/integrations`)** — [`app/dashboard/integrations/page.tsx`](app/dashboard/integrations/page.tsx)
  - Verify live CLI output console, project selector, and CI/CD code snippets (GitHub Actions, Docker, etc.)
- [x] **5.5 API Tokens & Machine Identities (`/dashboard/tokens`)** — [`app/dashboard/tokens/page.tsx`](app/dashboard/tokens/page.tsx)
  - Replace `hover:bg-[#a3b1ff]` (line 162) with `hover:bg-accent-hover`
  - Verify one-time token banner, active/revoked badges, and revoke buttons
- [x] **5.6 Security Center (`/dashboard/security`)** — [`app/dashboard/security/page.tsx`](app/dashboard/security/page.tsx)
  - Replace `hover:bg-[#a3b1ff]` (line 87) with `hover:bg-accent-hover`
  - Verify KMS key rotation banner, active sessions table, encryption summary cards, and audit log table
- [x] **5.7 Account & Workspace Settings (`/dashboard/settings`)** — [`app/dashboard/settings/page.tsx`](app/dashboard/settings/page.tsx)
  - Verify profile card, workspace settings, and security toggles
- [x] **5.8 Billing & Plan (`/dashboard/billing`)** — [`app/dashboard/billing/page.tsx`](app/dashboard/billing/page.tsx)
  - Verify plan summary card, feature comparison grid, and usage indicators

---

## Phase 6: Final Verification & Visual QA

- [x] **6.1 Codebase sweep** — Confirm zero leftover hardcoded dark styles:
  - `hover:bg-[#a3b1ff]` → `0` matches
  - `bg-black/75` / `bg-black/70` → `0` matches
  - `rgba(0,0,0,0.8` → `0` matches
  - `color-scheme: dark` → `0` matches
- [x] **6.2 Production build check** — Run `npm install && npm run build` and verify zero CSS/TypeScript errors
- [ ] **6.3 Visual walkthrough** — Inspect landing, auth, onboarding, dashboard pages, code editor, and all 9 modals in the browser for contrast, borders, shadows, and native `<select>` readability
