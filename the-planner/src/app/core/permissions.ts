import type { Permission } from './models';

export interface PermissionOption {
  permission: Permission;
  label: string;
  group: string;
}

export const PERMISSION_OPTIONS: PermissionOption[] = [
  { permission: 'posts:view', label: 'View posts', group: 'Posts' },
  { permission: 'posts:create', label: 'Create posts', group: 'Posts' },
  { permission: 'posts:edit', label: 'Edit posts', group: 'Posts' },
  { permission: 'posts:submit', label: 'Submit for approval', group: 'Posts' },
  { permission: 'posts:approve', label: 'Approve / request changes', group: 'Posts' },
  { permission: 'posts:publish', label: 'Schedule / publish', group: 'Posts' },
  { permission: 'media:upload', label: 'Upload media', group: 'Content' },
  { permission: 'feedback:create', label: 'Give feedback', group: 'Content' },
  { permission: 'feedback:resolve', label: 'Resolve feedback', group: 'Content' },
  { permission: 'members:manage', label: 'Manage members', group: 'Workspace' },
  { permission: 'roles:manage', label: 'Manage permission groups', group: 'Workspace' },
  { permission: 'social:manage', label: 'Link social accounts', group: 'Workspace' },
  { permission: 'workspace:manage', label: 'Manage workspace', group: 'Workspace' },
  { permission: 'analytics:view', label: 'View analytics', group: 'Analytics' },
];

export const PERMISSION_GROUPS = [...new Set(PERMISSION_OPTIONS.map((option) => option.group))];

export const permissionLabel = (permission: Permission): string =>
  PERMISSION_OPTIONS.find((option) => option.permission === permission)?.label ?? permission;
