import { z } from 'zod';
import { PERMISSIONS } from '../../domain/permission.js';

export const createWorkspaceSchema = z.object({
  name: z.string().trim().min(2).max(80),
  description: z.string().trim().max(280).optional(),
});
export type CreateWorkspaceDto = z.infer<typeof createWorkspaceSchema>;

export const updateWorkspaceSchema = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  description: z.string().trim().max(280).optional(),
});
export type UpdateWorkspaceDto = z.infer<typeof updateWorkspaceSchema>;

export const addMemberSchema = z.object({
  email: z.string().trim().toLowerCase().email(),
  groupId: z.string().min(1),
});
export type AddMemberDto = z.infer<typeof addMemberSchema>;

export const setMemberGroupSchema = z.object({
  groupId: z.string().min(1),
});
export type SetMemberGroupDto = z.infer<typeof setMemberGroupSchema>;

export const permissionSchema = z.enum(PERMISSIONS);

export const createGroupSchema = z.object({
  name: z.string().trim().min(2).max(60),
  description: z.string().trim().max(280).optional(),
  permissions: z.array(permissionSchema).max(PERMISSIONS.length),
});
export type CreateGroupDto = z.infer<typeof createGroupSchema>;

export const updateGroupSchema = z.object({
  name: z.string().trim().min(2).max(60).optional(),
  description: z.string().trim().max(280).optional(),
  permissions: z.array(permissionSchema).max(PERMISSIONS.length).optional(),
});
export type UpdateGroupDto = z.infer<typeof updateGroupSchema>;

export const createSocialAccountSchema = z.object({
  platform: z.enum(['instagram', 'tiktok']),
  handle: z.string().trim().min(1).max(80),
  displayName: z.string().trim().max(80).optional(),
  externalAccountId: z.string().trim().max(120).optional(),
  accessToken: z.string().trim().max(2000).optional(),
});
export type CreateSocialAccountDto = z.infer<typeof createSocialAccountSchema>;

export const updateSocialAccountSchema = z.object({
  handle: z.string().trim().min(1).max(80).optional(),
  displayName: z.string().trim().max(80).optional(),
  externalAccountId: z.string().trim().max(120).nullable().optional(),
  accessToken: z.string().trim().max(2000).nullable().optional(),
});
export type UpdateSocialAccountDto = z.infer<typeof updateSocialAccountSchema>;
