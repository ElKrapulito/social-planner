# The Planner

A social media planning tool for teams that publish to Instagram and TikTok. It combines a
publishing calendar, an approval workflow with section-level feedback, flexible workspace
permissions, and a super-admin console.

This monorepo contains four projects plus Docker orchestration. Each project keeps its own
`package.json`, build configuration and tests:

| Folder | What it is | Stack |
| --- | --- | --- |
| `the-planner-back` | Core API | NestJS 12, hexagonal architecture, MongoDB/Mongoose, JWT |
| `the-planner` | Team-facing planner | Angular 22, shared `ui-lib` design system |
| `the-planner-admin` | Super admin console | Angular 22, terminal-inspired TUI theme |
| `e2e` | Cross-app end-to-end tests | Playwright |
| `docker-compose.yml` | Full local/prod-like stack | MongoDB 7, Node 24, Nginx |

## Run with Docker

```bash
cp .env.example .env
# edit .env and set a real JWT_SECRET
docker compose up --build -d
```

| Service | URL |
| --- | --- |
| Planner | http://localhost:4200 |
| Admin console | http://localhost:4201 |
| API | http://localhost:3000/api |
| Health check | http://localhost:3000/api/health |
| MongoDB | `mongodb://localhost:27017/the-planner` |

Nginx serves each Angular app and proxies `/api` and `/uploads` to the API, so the browser only
talks to the same origin.

### Demo accounts

The API seeds two workspaces, six users, linked Instagram/TikTok accounts and posts across every
status on first boot. Seeding is skipped once users exist. Set `SEED_DEMO_DATA=false` to disable it
completely.

The current demo seed is **v3**. On a fresh database the API records `{ _id: 'demo', version: 3,
appliedAt }` in the `seed_state` collection. Seed changes are **not** applied automatically to a
database that already has users: startup logs a warning when the stored version is missing or older
instead of rewriting existing users and workspaces. If the backend reports a seed-version mismatch,
reset the demo data and let it reseed:

```bash
docker compose down -v && docker compose up -d
```

| Account | Email | Password | Access |
| --- | --- | --- | --- |
| Super admin | `admin@theplanner.dev` | `Admin123!` | Admin console + every workspace |
| Tenant manager | `manager@theplanner.dev` | `Manager123!` | Tenant manager for Northlight Studio and Andes Coffee, tenant-scoped admin console |
| Creator | `maya@theplanner.dev` | `Planner123!` | Northlight Studio owner, Andes Coffee creator |
| Creator | `leo@theplanner.dev` | `Planner123!` | Northlight creator, Andes approver |
| Approver | `sofia@theplanner.dev` | `Planner123!` | Northlight approver, Andes owner |
| Viewer | `noah@theplanner.dev` | `Planner123!` | Northlight viewer |

Databases seeded before the tenant refactor are seed v1: they use `maya@theplanner.dev` as the
Northlight manager and do not have the `manager@theplanner.dev` account. They keep their existing
data until the reset above is run.

### Volumes and useful commands

- `mongo-data` keeps the database between restarts.
- `uploads` keeps uploaded media and seeded demo posters.

```bash
docker compose ps                  # service status
docker compose logs -f backend     # API logs
docker compose down                # stop, keep data
docker compose down -v             # stop and wipe Mongo + uploads (reseeds on next start)
docker compose up --build -d       # rebuild changed images and start
```

## What is implemented

### Calendar
- Month, week and day views with previous/next/today navigation.
- Platform (Instagram/TikTok) and status filters.
- Posts placed by local date/time; week and day timelines start at 06:00.
- Unscheduled queue for drafts and approved posts without a date.
- Create a post directly from a day, a time slot, or the "New post" action.

### Posts
- Image or video upload (15 MB limit; JPG, PNG, WebP, GIF, AVIF, MP4, WebM, MOV).
- Caption, hashtags, alt text, schedule, and one or more linked social accounts.
- Draft → pending approval → approved / changes requested → scheduled → published / failed.
- Approval desk with approve and request-changes actions.
- Feedback anchored to a specific section: caption, media, hashtags, schedule, accounts, general.
- Resolve feedback items and keep an immutable audit history of edits and decisions.
- Scheduled posts are published automatically by a worker every 30 seconds.
- Manual "publish now" for approved or scheduled posts.

### Workspaces & permissions
- Multiple workspaces per account with a workspace switcher.
- Tenant managers manage tenant users from **People**: create accounts, edit roles/status and assign
  each person to workspaces with a permission group. Viewers and workspace-only managers keep the
  workspace roster and effective-access view.
- Workspaces belong to a tenant. Cross-workspace collaboration is supported only inside that tenant;
  users and workspaces from another tenant are never exposed in tenant People management.
- Members with one permission group each.
- Default groups: Managers (locked), Creators, Approvers, Viewers.
- Custom permission groups with any subset of 14 permissions.
- Permission checks for creating, editing, submitting, approving, publishing, uploading media,
  feedback, member management, role management, social account management, workspace settings and
  analytics.
- Super admins bypass workspace membership checks.
- Workspace owner cannot be removed from the Managers group.

### Permission model

Workspace access is assembled from two overlapping sources and scoped by tenant:

- **Platform role (tenant role):** controls admin-console capabilities and carries a **tenant
  workspace baseline** (`workspacePermissions`). The baseline never grants workspace access by
  itself.
- **Workspace permission group:** every workspace member has exactly one group. This is the
  membership-scoped grant.
- **Effective workspace permissions:** the unique union of the member's group permissions and the
  role's workspace baseline. The baseline is added only when the workspace has a tenant and
  `workspace.tenantId === user.tenantId`; a tenant-less workspace, or a user from another tenant,
  receives only the group permissions. Membership is always required, and overlapping permissions
  count once.
- Owners, workspace managers, tenant managers inside their own tenant, and super admins bypass the
  union and receive every workspace permission through `WorkspaceAccessService`.

### Social accounts
- Instagram and TikTok accounts linked per workspace.
- Tokens are stored server-side and never returned by the API.
- Publishing adapters are separated behind a port. `SOCIAL_PUBLISH_MODE=mock` (default) simulates
  publishing so the entire workflow works without app review.

### Admin console (TUI)
- Login requires the `platform:access` permission. Super admins see the whole platform; managers
  and custom tenant roles are scoped to their tenant.
- Overview with user/workspace/post counts, pipeline chart and latest audit activity.
- User registry: search, create users, change global role, enable/disable, reset password.
- Workspace registry: create workspaces by owner email, inspect members, permission groups and
  linked channels.
- Terminal-inspired visual system: near-black green background, phosphor teal, sand highlights,
  Monaspace Krypton, 1px ruled panels, no decorative effects.

### Cross-app navigation
- The admin workspace inspector links to `${planner}/calendar?workspace=<id>`. The planner selects
  that workspace after the workspace list loads and removes the query parameter; unknown or
  inaccessible ids keep the preferred workspace.
- Planner super admins get an "Admin console" link in the sidebar.
- Each app reads the other app's base URL from a meta tag in its `src/index.html`
  (`planner-url` in the admin console, `admin-url` in the planner). Change those values per
  deployment; components never hardcode the other origin.

## Architecture

### Backend: hexagonal (ports & adapters)

```
src/modules/<feature>/
  domain/            entities, value rules, repository/output ports
  application/       focused use cases, collaborators, input/result types
  infrastructure/    Mongoose repositories, publishers, storage, scheduling
  adapters/http/     Nest controllers, Zod schemas, presenters, guards
```

- Domain entities are framework-free. They enforce the post state machine, feedback and history.
- Application use cases depend on domain ports and narrow application collaborators. They never
  import HTTP adapters or infrastructure; a shared `PasswordHasherPort` keeps scrypt out of
  `UsersService` and `AuthService`.
- The admin context reads other contexts through its own `AdminRegistryPort`, implemented in
  `admin/infrastructure`, instead of injecting their repositories.
- Controllers call focused per-operation use cases; HTTP presenters own response mapping so JSON
  shapes are explicit and stable.
- `PostScheduler` is an infrastructure driving adapter that calls the due-post publishing use case.
- Mongo adapters and in-memory adapters implement the same ports. When `MONGODB_URI` is absent the
  API runs fully in memory, which keeps unit tests and zero-setup development simple.
- Controllers validate input with Zod through Nest's `StandardSchemaValidationPipe`.
- Domain errors are translated to HTTP by a global filter.
- JWT auth and a super-admin guard protect the API; workspace access is resolved centrally by
  `WorkspaceAccessService`.
- `test/architecture.spec.ts` fails the test suite when a layer imports across a forbidden boundary.

See [`the-planner-back/ARCHITECTURE.md`](the-planner-back/ARCHITECTURE.md) for the layer map,
module boundaries, use-case list and port/adapter map.

### Frontend
- Angular standalone components, signals, OnPush change detection.
- `ui-lib` contains the shared Calucha-inspired design system used by the planner.
- Lazy-loaded feature routes: calendar, approvals, metrics, people, settings.
- The admin console is standalone and owns its TUI styling (including the bundled Monaspace font).

## API overview

All routes are under `/api`. Auth uses `Authorization: Bearer <jwt>`.

| Method | Route | Purpose |
| --- | --- | --- |
| POST | `/auth/login` | Sign in |
| GET | `/auth/me` | Current user |
| GET | `/workspaces` | Workspaces and effective permissions |
| POST | `/workspaces` | Create workspace (owner becomes Manager) |
| GET | `/workspaces/:id/posts` | List posts |
| POST | `/workspaces/:id/posts` | Create draft |
| PATCH | `/workspaces/:id/posts/:postId` | Edit draft / changes-requested post |
| POST | `/workspaces/:id/posts/:postId/submit` | Submit for approval |
| POST | `/workspaces/:id/posts/:postId/approve` | Approve |
| POST | `/workspaces/:id/posts/:postId/request-changes` | Send back with section feedback |
| POST | `/workspaces/:id/posts/:postId/schedule` | Schedule an approved post |
| POST | `/workspaces/:id/posts/:postId/publish` | Publish now |
| POST | `/workspaces/:id/posts/:postId/feedback` | Add section feedback |
| POST | `/workspaces/:id/posts/:postId/feedback/:feedbackId/resolve` | Resolve feedback |
| POST | `/workspaces/:id/media` | Multipart media upload (`file`) |
| GET | `/workspaces/:id/metrics/overview` | Publishing metrics |
| GET/POST/PATCH/DELETE | `/workspaces/:id/members` | Member management |
| GET/POST/PATCH/DELETE | `/workspaces/:id/groups` | Permission groups |
| GET/POST/PATCH/DELETE | `/workspaces/:id/social-accounts` | Link accounts |
| GET | `/admin/stats` | Admin overview (superadmin) |
| GET/POST/PATCH | `/admin/users` | User registry (superadmin) |
| GET/POST | `/admin/workspaces` | Workspace registry (superadmin) |

## Live social publishing

The default is `SOCIAL_PUBLISH_MODE=mock`. To attempt real publishing:

```env
SOCIAL_PUBLISH_MODE=live
PUBLIC_MEDIA_BASE_URL=https://your-public-host.example
```

Requirements:
- **Instagram**: a Business/Creator account linked to a Facebook app, a long-lived access token,
  and the Instagram business account id stored on the linked account. The Graph API fetches the
  image/video from a publicly reachable URL, which is why `PUBLIC_MEDIA_BASE_URL` must be public.
- **TikTok**: a TikTok developer app approved for the Content Posting API, an access token, and a
  publicly reachable video URL. The adapter uses the `PULL_FROM_URL` flow with `SELF_ONLY` privacy
  for safety.

Tokens are stored on the `social_accounts` documents. For production, encrypt them at rest and
switch the media adapter from local disk to S3 or another public object store. Those are explicit
extension points (`SocialPublisherPort`, `MediaStoragePort`).

## Local development without Docker

Prerequisites: Node 24, npm 12. MongoDB is optional.

```bash
# API — runs with an in-memory adapter if MONGODB_URI is not set
cd the-planner-back
npm install
npm run start:dev

# Planner
cd the-planner
npm install
npm start            # proxies /api to localhost:3000

# Admin console
cd the-planner-admin
npm install
npm start -- --port 4201
```

To use Mongo locally, copy `the-planner-back/.env.example` to `.env` and point `MONGODB_URI` at a
running MongoDB.

## Tests

```bash
cd the-planner-back && npm test && npm run test:e2e
cd the-planner && npx ng test --watch=false
cd the-planner-admin && npx ng test --watch=false

# Browser end-to-end tests (requires the Docker stack)
cd e2e && npm install && npx playwright install chromium && npm test
```

## Current boundaries / next steps

- Campaigns are represented by an optional `campaignId` on posts; a dedicated campaign UI and
  reporting module are not built yet.
- Instagram/TikTok insight metrics (reach, engagement, followers) are not fetched yet. The metrics
  page reports publishing throughput and queue health; the schema and account model are ready for
  insights adapters.
- User invitations are by email lookup against existing accounts. Email delivery and invite tokens
  are not implemented.
- Social account linking accepts a token manually. A production version should use OAuth connect
  flows for both providers.
- Scheduled publishing runs in-process. A multi-instance deployment should move it to a queue
  worker with a distributed lock (the `PostScheduler` adapter is the seam).
