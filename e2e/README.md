# Social Planner E2E

Playwright end-to-end suite for the two Angular applications in this repository:

| Project | Application | URL |
| --- | --- | --- |
| `planner` | `the-planner` — team-facing calendar and approval desk | http://localhost:4200 |
| `admin` | `the-planner-admin` — super admin console | http://localhost:4201 |

Both projects talk to the NestJS API on `http://localhost:3000/api`.

## Prerequisites

The Docker stack must be running and seeded with the demo data:

```bash
# from the repository root
docker compose up -d
```

The suite checks the API and both apps in a global setup step and fails with a clear message if
anything is unreachable.

## Install

```bash
cd e2e
npm install
npx playwright install chromium
```

## Run

```bash
npm test                 # both projects
npm run test:planner     # the-planner only
npm run test:admin       # the-planner-admin only
npm run test:headed      # watch the browser
npm run test:ui          # Playwright UI mode
npm run report           # open the last HTML report
```

Useful filters:

```bash
npx playwright test tests/planner/post-lifecycle.spec.ts
npx playwright test --project=planner -g "calendar"
npx playwright test --project=admin --workers=1
```

## Configuration

| Variable | Default | Purpose |
| --- | --- | --- |
| `PLANNER_URL` | `http://localhost:4200` | Planner base URL |
| `ADMIN_URL` | `http://localhost:4201` | Admin console base URL |
| `API_URL` | `http://localhost:3000/api` | API base URL used for login/health checks |

Example against another environment:

```bash
PLANNER_URL=https://planner.example.test \
ADMIN_URL=https://admin.example.test \
API_URL=https://planner.example.test/api \
npm test
```

The target environment must use the same demo accounts described below.

## Authentication

A global setup authenticates through the API once per run and writes Playwright storage states to
`.auth/` (git-ignored). The tests then start already signed in, so each test focuses on UI behavior
instead of repeating the login form.

| Storage state | Account | Used by |
| --- | --- | --- |
| `planner-manager.json` | detected manager — see below | Planner project default |
| `planner-maya.json` | `maya@theplanner.dev` / `Planner123!` | Workspace switching test |
| `planner-viewer.json` | `noah@theplanner.dev` / `Planner123!` | Viewer permission tests |
| `planner-superadmin.json` | `admin@theplanner.dev` / `Admin123!` | Super admin workspace test |
| `admin-superadmin.json` | `admin@theplanner.dev` / `Admin123!` | Admin project default |

The setup detects which demo seed the database uses, because an existing database may predate
seed v3:

- **Current seed (v3):** `manager@theplanner.dev` / `Manager123!` is the tenant manager; both demo
  workspaces and all demo users belong to that tenant and the API records `seed_state` version 3.
- **Legacy seed (v1, no matching `seed_state` marker):** that account does not exist, so
  `maya@theplanner.dev` is used as the manager. The suite normalizes expectations from the API
  response rather than assuming a fixed role per workspace.

The detected account, the tenant name, and Maya's workspace group names and ids are written to
`.auth/seed.json` and reused by the tests.
This keeps the suite working both on existing databases and after `docker compose down -v`.

Auth specs explicitly start without a storage state so the signed-out flows are exercised for real.

## What is covered

### `the-planner`

| Spec | Coverage |
| --- | --- |
| `auth.spec.ts` | Guard redirects, demo login, invalid credentials, sign out |
| `calendar.spec.ts` | Summary cards, month/week/day views, period navigation, platform/status filters, workspace switching, English ↔ Spanish |
| `post-lifecycle.spec.ts` | Upload media, create draft, submit for approval, approve, publish now; media validation |
| `pages.spec.ts` | Board filters, approval desk, metrics KPIs and refresh |
| `people.spec.ts` | Tenant directory and default groups; viewer roster, workspace managers and effective access; custom permission groups |
| `tenant-people.spec.ts` | Tenant user creation, workspace assignment, API sign-in, edit + deactivate, cleanup |
| `settings.spec.ts` | Workspace profile, linked channels, link + disconnect a social account |
| `permissions.spec.ts` | Viewer read-only UI, super admin access to every workspace |

### `the-planner-admin`

| Spec | Coverage |
| --- | --- |
| `auth.spec.ts` | Guard redirects, super admin login, invalid credentials, worker rejection, tenant-manager login, sign out |
| `overview.spec.ts` | Stats, pipeline, activity, system notes, section navigation |
| `users.spec.ts` | Search/clear, edit dialog, create worker and deactivate it |
| `workspaces.spec.ts` | Workspace cards, inspector (managers/members/channels/groups), create dialog |
| `roles.spec.ts` | Role matrix, locked super admin role, create + delete a custom tenant role |

## Test data and side effects

The suite runs against the demo database, not an isolated fixture database.

- Tests use unique captions, names, handles and emails so parallel/repeated runs do not collide.
- Custom permission groups, roles and linked social accounts are deleted again at the end of their
  tests.
- A post created by `post-lifecycle.spec.ts` is intentionally left published so the full lifecycle
  stays verifiable.
- A user created by `users.spec.ts` or `tenant-people.spec.ts` is deactivated but cannot be deleted
  through the API, so it remains in the registry with an `e2e.*@theplanner.dev` address.
- Assertions avoid hard-coded global counts; they check structure and the specific records created
  by each test.

To start from a clean demo database:

```bash
docker compose down -v
docker compose up -d
```

## Project layout

```
e2e/
├── fixtures/e2e-post.png        # media uploaded by the lifecycle test
├── support/
│   ├── accounts.ts              # URLs, demo accounts, storage-state paths
│   ├── global-setup.ts          # health check + API login + storage states
│   └── helpers.ts               # toasts, select helper, confirms, unique ids
├── tests/
│   ├── planner/
│   └── admin/
└── playwright.config.ts
```

## Failure artifacts

On failure Playwright keeps a screenshot, video and trace. Open a trace with:

```bash
npx playwright show-trace test-results/<test-folder>/trace.zip
```

Artifacts are written to `test-results/`; the HTML report is written to `playwright-report/`.

## Troubleshooting

- **`The Planner API is not reachable`** — start the stack with `docker compose up -d` and verify
  `curl http://localhost:3000/api/health`.
- **`Executable doesn't exist`** — run `npx playwright install chromium`.
- **`Email or password is incorrect` during setup** — the demo data may have been modified. Reset
  it with `docker compose down -v && docker compose up -d`; global setup supports both the current
  and the legacy seed shape.
- **Flaky timeout on a slow machine** — run with `--workers=1`; the suite is safe to run serially.
