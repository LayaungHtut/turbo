# PlaneKit — Project & Issue Management in SvelteKit

A full-stack, open-source project and issue management platform inspired by Plane and Jira, built from the ground up with **SvelteKit 3**, **Svelte 5 (Runes)**, **Tailwind CSS 4**, **Drizzle ORM**, and **PostgreSQL (Neon)**.

---

## Features

### Core Project & Work Item Management
- **Multi-Tenant Workspaces & Projects:** Isolated workspaces with custom slugs, projects with short identifiers (`ENG`, `MOB`), and automatic seeding of 6 workflow states (`Backlog`, `Todo`, `In Progress`, `Done`, `Cancelled`, `Triage`).
- **5 Work Item Layouts:** Switch seamlessly between **Kanban** (drag-and-drop with O(1) fractional `sort_order`), **List**, **Table (Spreadsheet)**, **Calendar** (monthly grid), and **Gantt Timeline** (28-day window).
- **Rich Work Items:** Gapless per-project issue keys (`ENG-42`) via PostgreSQL `pg_advisory_xact_lock`, sub-issues, bidirectional relations (`blocked_by`, `relates_to`, `duplicate`, `start_before`, `finish_before`), colored labels, start/due dates, story points, emoji reactions, comments, and full activity audit trail.
- **Direct Short-Key Permalinks:** Navigate directly to `/<workspaceSlug>/browse/ENG-42`.
- **Saved Views, Drafts & Archives:** Save filter/layout combinations, jot down private drafts in `/drafts` and publish them to any project, and archive/restore work items.

### Agile Planning & Docs
- **Cycles (Sprints):** Time-boxed sprints with issue assignment, completion progress bars, and an SVG **Sprint Burndown Chart** (ideal vs. actual remaining).
- **Modules (Epics):** Group related work items into milestones with status tracking.
- **Intake (Triage):** Review incoming bugs/requests with **Accept**, **Snooze**, or **Reject** actions.
- **Wiki Pages:** Project documentation with an XSS-safe Markdown formatting toolbar and live Write/Preview editor.
- **Estimates:** Configurable project estimation scales (`points` Fibonacci, `categories` T-Shirt sizes, or `time`).

### Real-Time, Platform & Governance
- **Real-Time Live Sync (SSE):** Per-project Server-Sent Events stream updates connected browsers live when work items are created, edited, moved, archived, or deleted.
- **Multi-Select Bulk Actions:** Floating action bar to bulk-move states, update priority, archive, or delete up to 200 items at once.
- **Keyboard-First UX:** `⌘K` / `Ctrl+K` global workspace search & navigation palette, `C` to quick-create, `1–5` to switch layouts, `Esc` to close/clear, `?` for shortcuts help.
- **3-Tier Numeric RBAC:** Workspace and project-scoped `Admin (20)`, `Member (15)`, and `Guest (5)` roles with workspace-admin inheritance and restricted guest isolation.
- **Workspace Invitations & My Work:** Email-based workspace invitations (`/invitations`) that auto-join public projects, plus a personal `/profile` dashboard.
- **Analytics & Notifications:** Workspace-wide KPIs, state-group & priority distributions, project health table, and unread-filterable notification inbox.
- **HMAC-SHA256 Webhooks & Public REST API v1:** SSRF-guarded outbound webhooks (`X-Plane-Signature-256`) with delivery logs, plus `X-API-Key` authenticated `/api/v1/` endpoints and RFC-4180 formula-safe CSV export.
- **Public Spaces & Instance Admin ("God Mode"):** Publish read-only public roadmaps with community upvoting at `/spaces/<workspace>/<PROJECT>` and manage users/workspaces globally at `/god-mode` (first registered user is automatically promoted to superuser).

---

## Tech Stack

- **Framework:** SvelteKit 3 + Svelte 5 (Runes) + TypeScript 6
- **Styling:** Tailwind CSS 4 (`@tailwindcss/forms`, `@tailwindcss/typography`)
- **Database:** PostgreSQL (Neon Serverless) + Drizzle ORM (30 tables with UUID PKs & soft-delete partial unique indexes)
- **Auth:** `node:crypto` `scrypt` password hashing + SHA-256 HTTP-only sliding session cookies
- **Testing & Tooling:** Vitest, Playwright, ESLint, Prettier, `svelte-check`

---

## Getting Started

### 1. Prerequisites
- Node.js `>= 22`
- A PostgreSQL database (e.g. [Neon](https://neon.tech))

### 2. Install & Configure
```bash
npm install
```

Copy `.env.example` to `.env` and set your PostgreSQL connection string:
```env
DATABASE_URL="postgres://user:password@host/dbname?sslmode=require"
```

### 3. Push Database Schema
```bash
npm run db:push
```

### 4. Run Locally
```bash
npm run dev
```

Visit `http://localhost:5173/sign-up` to create your account (the first account is automatically granted instance superuser access for `/god-mode`) and launch your first workspace.

---

## Scripts

| Command | Description |
| :--- | :--- |
| `npm run dev` | Start Vite development server |
| `npm run build` | Build production SSR + client bundles |
| `npm run preview` | Preview production build locally |
| `npm run check` | Run `svelte-kit sync` and `svelte-check` |
| `npm run lint` | Check formatting (Prettier) and lint (ESLint) |
| `npm run format` | Auto-format codebase with Prettier |
| `npx vitest run --project server` | Run server unit tests |
| `npm run db:push` | Push Drizzle schema to PostgreSQL |
| `npm run db:studio` | Open Drizzle Studio database browser |

---

## Public REST API v1

Generate an API token under **Workspace -> API Tokens**, then authenticate requests with `X-API-Key`:

```bash
# List projects in a workspace
curl -H "X-API-Key: pk_live_..." \
  http://localhost:5173/api/v1/workspaces/<slug>/projects

# Create a work item
curl -X POST \
  -H "X-API-Key: pk_live_..." \
  -H "Content-Type: application/json" \
  -d '{"name":"Ship v1.0","priority":"high"}' \
  http://localhost:5173/api/v1/workspaces/<slug>/projects/<projectId>/work-items
```

---

## License

MIT — see [LICENSE](./LICENSE) for details.
