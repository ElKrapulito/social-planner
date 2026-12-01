import { z } from 'zod';

export const listUsersQuerySchema = z.object({
  search: z.string().trim().max(120).optional(),
});
export type ListUsersQuery = z.infer<typeof listUsersQuerySchema>;

export const createAdminUserSchema = z.object({
  email: z.string().trim().toLowerCase().email(),
  displayName: z.string().trim().min(2).max(80),
  password: z.string().min(8).max(128),
  globalRole: z.enum(['superadmin', 'user']).default('user'),
});
export type CreateAdminUserDto = z.infer<typeof createAdminUserSchema>;

export const updateAdminUserSchema = z.object({
  displayName: z.string().trim().min(2).max(80).optional(),
  password: z.string().min(8).max(128).optional(),
  globalRole: z.enum(['superadmin', 'user']).optional(),
  active: z.boolean().optional(),
});
export type UpdateAdminUserDto = z.infer<typeof updateAdminUserSchema>;

export const createAdminWorkspaceSchema = z.object({
  name: z.string().trim().min(2).max(80),
  description: z.string().trim().max(280).optional(),
  ownerEmail: z.string().trim().toLowerCase().email(),
});
export type CreateAdminWorkspaceDto = z.infer<typeof createAdminWorkspaceSchema>;
