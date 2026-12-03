import { z } from 'zod';
import { PLATFORM_PERMISSIONS } from '../../../roles/domain/permission.js';
import { PERMISSIONS } from '../../../workspaces/domain/permission.js';

export const listUsersQuerySchema = z.object({
  search: z.string().trim().max(120).optional(),
});
export type ListUsersQuery = z.infer<typeof listUsersQuerySchema>;

const workspaceIdsSchema = z.array(z.string().min(1)).max(200).optional();

export const workspaceAssignmentsSchema = z
  .array(
    z.object({
      workspaceId: z.string().min(1),
      groupId: z.string().min(1),
    }),
  )
  .max(200)
  .optional();
export type WorkspaceAssignmentDto = NonNullable<
  z.infer<typeof workspaceAssignmentsSchema>
>[number];

export const createAdminUserSchema = z.object({
  email: z.string().trim().toLowerCase().email(),
  displayName: z.string().trim().min(2).max(80),
  password: z.string().min(8).max(128),
  roleId: z.string().min(1).optional(),
  globalRole: z.string().trim().min(1).max(80).optional(),
  tenantId: z.string().min(1).nullable().optional(),
  tenantName: z.string().trim().min(2).max(80).optional(),
  workspaceIds: workspaceIdsSchema,
  workspaceAssignments: workspaceAssignmentsSchema,
  managedWorkspaceIds: workspaceIdsSchema,
});
export type CreateAdminUserDto = z.infer<typeof createAdminUserSchema>;

export const updateAdminUserSchema = z.object({
  displayName: z.string().trim().min(2).max(80).optional(),
  password: z.string().min(8).max(128).optional(),
  roleId: z.string().min(1).optional(),
  globalRole: z.string().trim().min(1).max(80).optional(),
  tenantId: z.string().min(1).nullable().optional(),
  tenantName: z.string().trim().min(2).max(80).optional(),
  active: z.boolean().optional(),
  workspaceIds: workspaceIdsSchema,
  workspaceAssignments: workspaceAssignmentsSchema,
  managedWorkspaceIds: workspaceIdsSchema,
});
export type UpdateAdminUserDto = z.infer<typeof updateAdminUserSchema>;

export const createAdminWorkspaceSchema = z.object({
  name: z.string().trim().min(2).max(80),
  description: z.string().trim().max(280).optional(),
  ownerEmail: z.string().trim().toLowerCase().email().optional(),
  tenantId: z.string().min(1).nullable().optional(),
});
export type CreateAdminWorkspaceDto = z.infer<
  typeof createAdminWorkspaceSchema
>;

export const setWorkspaceManagersSchema = z.object({
  managerIds: z.array(z.string().min(1)).max(200),
});
export type SetWorkspaceManagersDto = z.infer<
  typeof setWorkspaceManagersSchema
>;

export const createRoleSchema = z.object({
  tenantId: z.string().min(1).optional(),
  name: z.string().trim().min(2).max(60),
  description: z.string().trim().max(280).optional(),
  permissions: z
    .array(z.enum(PLATFORM_PERMISSIONS))
    .max(PLATFORM_PERMISSIONS.length),
  workspacePermissions: z
    .array(z.enum(PERMISSIONS))
    .max(PERMISSIONS.length)
    .optional(),
});
export type CreateRoleDto = z.infer<typeof createRoleSchema>;

export const updateRoleSchema = z.object({
  name: z.string().trim().min(2).max(60).optional(),
  description: z.string().trim().max(280).optional(),
  permissions: z
    .array(z.enum(PLATFORM_PERMISSIONS))
    .max(PLATFORM_PERMISSIONS.length)
    .optional(),
  workspacePermissions: z
    .array(z.enum(PERMISSIONS))
    .max(PERMISSIONS.length)
    .optional(),
});
export type UpdateRoleDto = z.infer<typeof updateRoleSchema>;
