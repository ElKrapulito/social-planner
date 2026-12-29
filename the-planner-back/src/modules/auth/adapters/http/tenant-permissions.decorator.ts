import { SetMetadata } from '@nestjs/common';
import type { PlatformPermission } from '../../../roles/domain/permission.js';

export const TENANT_PERMISSIONS_KEY = 'tenant:permissions';

/**
 * Declares the platform permissions a tenant-facing route needs.
 * `TenantPermissionsGuard` reads this metadata; unlike the admin decorator it
 * does not require `platform:access`.
 */
export const RequireTenantPermissions = (
  ...permissions: PlatformPermission[]
) => SetMetadata(TENANT_PERMISSIONS_KEY, permissions);
