/**
 * Version of the demo data shape written by DemoDataSeeder.
 *
 * Bump this whenever the seeded users, tenants, workspaces, roles or posts
 * change. Existing databases are never migrated destructively: SeedService
 * only records the version after a fresh seed and warns when a database still
 * has a different version.
 *
 * v1: original seed (no tenant manager, maya was the Northlight manager).
 * v2: tenant refactor (manager@theplanner.dev, manager tenant, role-based
 *     workspace permissions).
 * v3: both demo workspaces and all demo users belong to the manager tenant;
 *     cross-workspace collaboration stays inside that tenant.
 */
export const DEMO_SEED_VERSION = 3;

export interface DemoSeedState {
  version: number;
  appliedAt: Date;
}
