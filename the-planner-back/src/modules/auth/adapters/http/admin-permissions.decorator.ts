import { SetMetadata } from '@nestjs/common';
import type { PlatformPermission } from '../../../roles/domain/permission.js';

export const ADMIN_PERMISSIONS_KEY = 'admin:permissions';

/**
 * Declares the platform permissions a route needs. `AdminGuard` reads this
 * metadata and compares it with the permissions attached to the signed-in
 * user by `JwtAuthGuard`.
 */
export const RequireAdminPermissions = (...permissions: PlatformPermission[]) =>
  SetMetadata(ADMIN_PERMISSIONS_KEY, permissions);
