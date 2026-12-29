import { z } from 'zod';

export const createTenantUserSchema = z.object({
  email: z.string().trim().toLowerCase().email(),
  displayName: z.string().trim().min(2).max(80),
  password: z.string().min(8).max(128),
  roleId: z.string().min(1).optional(),
});
export type CreateTenantUserDto = z.infer<typeof createTenantUserSchema>;

export const updateTenantUserSchema = z.object({
  displayName: z.string().trim().min(2).max(80).optional(),
  password: z.string().min(8).max(128).optional(),
  roleId: z.string().min(1).optional(),
  active: z.boolean().optional(),
});
export type UpdateTenantUserDto = z.infer<typeof updateTenantUserSchema>;

export const tenantWorkspaceAssignmentsSchema = z.object({
  workspaceAssignments: z
    .array(
      z.object({
        workspaceId: z.string().min(1),
        groupId: z.string().min(1),
      }),
    )
    .max(200),
});
export type TenantWorkspaceAssignmentsDto = z.infer<
  typeof tenantWorkspaceAssignmentsSchema
>;
