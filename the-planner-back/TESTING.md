# Testing

The backend uses Vitest for fast, in-process unit tests. The suite exercises
the hexagonal layers through their public behaviour: entities and value rules,
use cases with real collaborators wired to in-memory fakes, and the adapters
that carry non-trivial logic.

## Commands

```bash
npm test          # unit + architecture/wiring/parity specs
npm run test:cov  # the same suite with a V8 coverage report
npm run lint      # oxlint, type-aware
npm run build     # Nest/TypeScript build
npm run test:e2e  # HTTP e2e; outside the unit suite
```

Unit tests do not need MongoDB, Docker, Nest HTTP or network access. The
publisher adapter specs stub `fetch` and the media-storage spec writes to a
temporary directory under `/tmp/opencode`.

## Layout and strategy

- Specs live beside the code they cover (`*.spec.ts`).
- `test/support/fakes.ts` holds reusable in-memory implementations of the
  domain ports plus entity builders (`makeUser`, `makeWorkspace`,
  `makeRole`, ...). Use these instead of copy-pasted inline mocks.
- Use cases are normally constructed directly with fakes. Domain services
  (`UsersService`, `RolesService`, `TenantsService`, `WorkspaceAccessService`)
  are wired with in-memory repositories so role hydration and permission
  resolution behave like production.
- `Test.createTestingModule` is reserved for `test/module-wiring.spec.ts`,
  which compiles `AppModule` to catch missing providers or cycles.
- `test/architecture.spec.ts` enforces dependency direction;
  `test/presenter-parity.spec.ts` locks the JSON shape consumed by clients.
- Tests assert observable results, domain error codes/messages and persisted
  state. Private helpers and internal call order are not asserted unless the
  order is a real invariant (for example, seed state is written after demo
  data is applied).

## Coverage focus

The suite concentrates on the critical paths rather than a numeric target:

- Posts: creation/update validation and target scoping, every workflow
  transition and its permission guard, due-post publishing and idempotency,
  feedback rules, media upload validation, metrics aggregation, publisher
  retry/partial-failure behaviour, and the state machine's edge cases.
- Workspaces: access-context resolution (superadmin, tenant manager, explicit
  manager, group + tenant-role union, non-members), default workspace
  creation, member/manager policies, permission-group rules, social account
  uniqueness and update/delete scoping, member access composition.
- Admin: scope helpers, role assignment/tenant resolution, tenant
  reconciliation and the ownership-move guard, worker/manager workspace
  assignment policy, stats composition, query/user/workspace/role-tenant
  application services.
- Auth/users/roles: scrypt hashing and malformed hashes, login/session-version
  and JWT/admin guards, role hydration, role catalog seeding and the
  create/update/delete/assignability rules.
- Adapters/presenters: publish adapters (mock and stubbed live flows), local
  media storage, metrics date serialization and presenter shape parity.

Run `npm run test:cov` and open `coverage/index.html` for line-level gaps.
Remaining uncovered code is mostly untested HTTP controller wiring, Mongoose
mappers/repositories, demo seeding and the scheduler driving adapter, which
are covered by the e2e and Playwright suites or require a real database.
