# Architecture

The backend follows the same hexagonal (ports & adapters) shape as the reference
application in `~/Documents/coding/archivador`, adapted to this project's
feature-module layout.

```
src/
  modules/<bounded-context>/
    domain/            entities, value rules, repository/output ports
    application/       focused use cases or cohesive application services,
                       orchestrating collaborators, input/result types
      use-cases/
      collaborators/
    infrastructure/    Mongoose/in-memory repositories, external adapters, scheduling
    adapters/http/     Nest controllers, Zod schemas, presenters, guards
  shared/
    domain/            framework-free shared errors, ids, password port
    adapters/http/     global filter, decorators, shared presenters
    infrastructure/    database bootstrap, password hashing implementation
```

## Dependency direction

| Layer            | May depend on                                                                                       | Must not depend on                                                   |
| ---------------- | --------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------- |
| `domain`         | other domain code, shared domain                                                                    | Nest, Mongoose, Express, `application`, `infrastructure`, `adapters` |
| `application`    | its own domain, other contexts' domain types, its own ports, focused application services/use cases | `adapters/http`, `infrastructure`, `@nestjs/schedule`                |
| `infrastructure` | domain/application types and ports, Nest, Mongoose, third-party SDKs                                | HTTP controllers                                                     |
| `adapters/http`  | application, domain types, Nest, Zod                                                                | infrastructure implementations                                       |

`test/architecture.spec.ts` scans every non-spec source file and fails the
suite when a layer imports across a forbidden boundary, or when a scheduler
appears outside `infrastructure`.

Application classes use `@nestjs/common` decorators (`@Injectable`, `@Inject`)
because Nest is the composition root; they contain no HTTP or persistence
framework code.

## Bounded contexts and modules

| Context      | Responsibility                                                | Main collaborators                                                                                              |
| ------------ | ------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| `auth`       | Login, JWT guard, admin guard                                 | `UsersService`, `PasswordHasherPort`                                                                            |
| `users`      | User write model and role hydration                           | `UserRepositoryPort`, `RolesService`, `PasswordHasherPort`                                                      |
| `roles`      | Role/permission catalog, system-role seeding                  | `RoleRepositoryPort`, `PermissionRepositoryPort`                                                                |
| `tenants`    | Tenant lifecycle                                              | `TenantRepositoryPort`                                                                                          |
| `workspaces` | Workspaces, members, permission groups, social accounts       | workspace/group/account ports, `WorkspaceAccessService`                                                         |
| `posts`      | Post state machine, workflow, feedback, publishing, metrics   | post/account ports, publisher registry, media storage                                                           |
| `admin`      | Admin console queries and user/workspace/role/tenant commands | `AdminRegistryPort`, `AdminQueryService`, `AdminUserService`, `AdminWorkspaceService`, `AdminRoleTenantService` |
| `seed`       | Demo data bootstrap                                           | repositories, focused workspace/user use cases                                                                  |

Nest module imports form a directed acyclic graph:

```
AuthModule -> UsersModule -> RolesModule
WorkspacesModule -> UsersModule -> RolesModule
PostsModule -> WorkspacesModule
AdminModule -> Auth, Users, Workspaces, Posts, Roles, Tenants
SeedModule -> Users, Workspaces, Posts, Tenants
```

`AdminModule` is the only consumer that aggregates several contexts. It does not
own those contexts and is never imported by them.

## Module profiles

The hexagonal shape is applied at different depths depending on what each module
actually protects:

- Core rich domains (`users`, `roles`, `tenants`, `workspaces`, `posts`) use the
  full treatment: domain rules/entities, focused use cases, ports and
  infrastructure adapters.
- `admin` is a console over other contexts. Its application layer is pragmatic:
  four cohesive services (`AdminQueryService` for read models,
  `AdminUserService`, `AdminWorkspaceService` and `AdminRoleTenantService` for
  commands) sequence real policy collaborators and cross-context services. It
  keeps the `AdminRegistryPort` for cross-context reads and the HTTP presenters,
  but does not grow an admin domain model or one class per operation.
- `seed` is bootstrap infrastructure. It reuses application services to write
  demo data and intentionally has no domain/application ports or presenters of
  its own.

### Cross-context orchestration

Repository access across contexts is always hidden behind a consumer-owned port
(`AdminRegistryPort`, `PostSocialAccountsPort`). Application-to-application calls
are limited to narrow, already focused services:

- Workspace member/creation use cases call `UsersService` for user lookup and
  tenant attachment.
- Admin application services call `UsersService`, `RolesService` and
  `TenantsService`, plus `CreateWorkspaceForOwnerUseCase` to reuse the
  default-group/owner-membership policy.

Those calls are preferable to duplicating identity or workspace-creation rules.
If a new consumer appears, promote the shared operation to a dedicated
consumer-owned port instead of widening an existing service.

## Ports and adapters

| Port                          | Defined in          | Adapter(s)                                                         | Selected by                |
| ----------------------------- | ------------------- | ------------------------------------------------------------------ | -------------------------- |
| `USER_REPOSITORY`             | `users/domain`      | `InMemoryUserRepository`, `MongoUserRepository`                    | `UsersModule` factory      |
| `ROLE_REPOSITORY`             | `roles/domain`      | in-memory, Mongo                                                   | `RolesModule` factory      |
| `PERMISSION_REPOSITORY`       | `roles/domain`      | in-memory, Mongo                                                   | `RolesModule` factory      |
| `TENANT_REPOSITORY`           | `tenants/domain`    | in-memory, Mongo                                                   | `TenantsModule` factory    |
| `WORKSPACE_REPOSITORY`        | `workspaces/domain` | in-memory, Mongo                                                   | `WorkspacesModule` factory |
| `PERMISSION_GROUP_REPOSITORY` | `workspaces/domain` | in-memory, Mongo                                                   | `WorkspacesModule` factory |
| `SOCIAL_ACCOUNT_REPOSITORY`   | `workspaces/domain` | in-memory, Mongo                                                   | `WorkspacesModule` factory |
| `POST_REPOSITORY`             | `posts/domain`      | in-memory, Mongo                                                   | `PostsModule` factory      |
| `POST_SOCIAL_ACCOUNTS`        | `posts/domain`      | `PostSocialAccountsAdapter` (delegates to workspaces)              | `PostsModule`              |
| `SOCIAL_PUBLISHER_REGISTRY`   | `posts/domain`      | `SocialPublisherRegistry` + Instagram/TikTok adapters              | `PostsModule`              |
| `MEDIA_STORAGE`               | `posts/domain`      | `LocalMediaStorage`                                                | `PostsModule`              |
| `ADMIN_REGISTRY`              | `admin/domain`      | `AdminRegistryAdapter` (workspace/group/account/post repositories) | `AdminModule`              |
| `PASSWORD_HASHER`             | `shared/domain`     | `ScryptPasswordHasher`                                             | global `SecurityModule`    |

When `MONGODB_URI` is absent, the module factories select the in-memory
adapters. The HTTP/application behavior is identical.

### Admin registry port

The former `AdminService` used to inject the post, workspace, permission-group
and social account repositories of other contexts. Those reads now go through
the admin-owned `AdminRegistryPort`. The adapter is the only place where admin
infrastructure touches other contexts' repository tokens. Admin application
services still call narrow application services for user/role/tenant operations
and the focused `CreateWorkspaceForOwnerUseCase` for workspace creation. That
small amount of application-to-application orchestration is intentional: it
reuses the same workspace creation policy (default groups + owner membership)
instead of duplicating it or defining a write port for one call site.

### Password hashing

`PasswordHasherPort` lives in `shared/domain`. `ScryptPasswordHasher` wraps the
scrypt primitives in `shared/infrastructure/security/password.ts`. `UsersService`
and `AuthService` inject `PASSWORD_HASHER`; neither imports infrastructure.

### Scheduling

`PostScheduler` is a Nest driving adapter in
`posts/infrastructure/scheduling/post.scheduler.ts`. It wakes every 30 seconds
and calls `PublishDuePostsUseCase`, which uses the shared `PostPublisher`
collaborator. The application layer contains no `@nestjs/schedule` import.

## Focused use cases

### Admin (`application`)

The admin console groups related operations into cohesive services instead of
one class per route:

- `AdminQueryService` — dashboard stats, user list, workspace list, workspace
  detail.
- `AdminUserService` — create/update user, sequencing role, tenant and
  workspace assignment policy.
- `AdminWorkspaceService` — create workspace and set workspace managers.
- `AdminRoleTenantService` — list/delete roles and list tenants.

Role create/update and the permission catalog stay on `RolesService`.

Shared policy lives in `application/collaborators`:

- `AdminRoleAssignmentService` — assignable-role and tenant resolution.
- `AdminUserTenantService` — manager tenant provisioning, planned-tenant checks,
  cross-tenant cleanup, manager assignment cleanup.
- `AdminWorkspaceAssignmentService` — worker group assignments and manager
  workspace assignments.
- `admin-scope.ts` — pure workspace scoping/access checks and platform
  permission checks.

### Workspaces (`application/use-cases`)

- Workspaces: `ListWorkspacesUseCase`, `GetWorkspaceUseCase`,
  `CreateWorkspaceUseCase`, `CreateWorkspaceForOwnerUseCase`,
  `UpdateWorkspaceUseCase`.
- Members/managers: `ListWorkspaceMembersUseCase`,
  `ListWorkspaceManagersUseCase`, `AddWorkspaceMemberUseCase`,
  `SetWorkspaceMemberGroupUseCase`, `RemoveWorkspaceMemberUseCase`.
- Groups: `ListPermissionGroupsUseCase`, `CreatePermissionGroupUseCase`,
  `UpdatePermissionGroupUseCase`, `DeletePermissionGroupUseCase`,
  `GetPermissionCatalogUseCase`.
- Accounts: `ListSocialAccountsUseCase`, `CreateSocialAccountUseCase`,
  `UpdateSocialAccountUseCase`, `DeleteSocialAccountUseCase`.

`WorkspaceAccessService` remains the single access-context calculation.
`workspace-member-access.ts` holds the pure group + tenant-role permission union
used by member listings, and `WorkspaceMemberPolicy` holds the shared
"manager may only manage workers" guard.

### Posts (`application/use-cases`)

- `ListPostsUseCase`, `GetPostUseCase`, `CreatePostUseCase`, `UpdatePostUseCase`
- `SubmitPostUseCase`, `ApprovePostUseCase`, `RequestPostChangesUseCase`,
  `SchedulePostUseCase`, `PublishPostNowUseCase`
- `AddPostFeedbackUseCase`, `ResolvePostFeedbackUseCase`
- `UploadPostMediaUseCase`, `GetPostMetricsUseCase`
- `PublishDuePostsUseCase`

Shared collaborators: `PostLoader` (workspace-scoped lookup), `PostTargetResolver`
(account validation), `PostPublisher` (state-machine publishing), and
`post-actor.ts` (date/actor helpers). The `Post` entity state machine is
unchanged.

## HTTP layer

Controllers validate input with Zod schemas and call application services or
focused use cases. Presenters convert application/domain results into JSON
responses:

- `AuthPresenter` + shared `UserPresenter`.
- `AdminUserPresenter`, `AdminWorkspacePresenter`, `AdminStatsPresenter`,
  `RolePresenter`, `AdminTenantPresenter`.
- `WorkspacePresenter` for workspace items, groups, members, managers and
  accounts.
- `PostPresenter`, `PostMetricsPresenter`, `MediaPresenter`.

Dates are serialized as ISO strings and nullable dates stay `null`, preserving
the JSON shape the Angular clients already consume. Each response keeps the
same field set as before the refactor (presenters do not add or remove fields
such as `updatedAt`, `workspaceId` or `tenantName`).

## Tests

- `npm test` runs the focused unit specs and `test/architecture.spec.ts`.
- Reusable in-memory fakes and the unit-test strategy are documented in
  `TESTING.md`.
- `test/module-wiring.spec.ts` compiles `AppModule` to catch missing providers or
  circular module dependencies.
- `src/modules/posts/domain/post.spec.ts` continues to cover the state machine.
- Existing admin and workspace assignment tests were adapted to the new service
  graph without changing their assertions about behavior.
- Broad end-to-end coverage remains in `test/app.e2e-spec.ts` and the Playwright
  suite outside this project.

## Intentional deferrals

- `UsersService`, `RolesService`, `TenantsService` and `AuthService` remain
  smaller application services; splitting them would add files without reducing
  coupling.
- Role creation/update and the permission catalog endpoint still use
  `RolesService` methods. They are already single-purpose operations.
- Ownership transfer for workspaces is not implemented; the existing domain
  conflict remains the guard when moving a user between tenants.
- The admin registry port is read-mostly by design. Admin writes to workspace
  membership/managers go through its `saveWorkspace` seam; a dedicated workspace
  write port can replace that if a second consumer appears.
- `posts/domain` still imports the `SocialAccount` type from the workspaces
  domain for publisher contracts. Repository access is decoupled through
  `PostSocialAccountsPort`; extracting a shared kernel type is deferred.
