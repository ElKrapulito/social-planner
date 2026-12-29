export const PERMISSIONS = [
  'posts:view',
  'posts:create',
  'posts:edit',
  'posts:submit',
  'posts:approve',
  'posts:publish',
  'media:upload',
  'feedback:create',
  'feedback:resolve',
  'members:manage',
  'roles:manage',
  'social:manage',
  'workspace:manage',
  'analytics:view',
] as const;

export type Permission = (typeof PERMISSIONS)[number];

export const ALL_PERMISSIONS: Permission[] = [...PERMISSIONS];

export const PERMISSION_CATALOG: Array<{
  permission: Permission;
  label: string;
  group: string;
}> = [
  { permission: 'posts:view', label: 'View posts', group: 'Posts' },
  { permission: 'posts:create', label: 'Create posts', group: 'Posts' },
  { permission: 'posts:edit', label: 'Edit posts', group: 'Posts' },
  { permission: 'posts:submit', label: 'Submit for approval', group: 'Posts' },
  {
    permission: 'posts:approve',
    label: 'Approve or request changes',
    group: 'Posts',
  },
  {
    permission: 'posts:publish',
    label: 'Schedule and publish',
    group: 'Posts',
  },
  { permission: 'media:upload', label: 'Upload media', group: 'Content' },
  { permission: 'feedback:create', label: 'Give feedback', group: 'Content' },
  {
    permission: 'feedback:resolve',
    label: 'Resolve feedback',
    group: 'Content',
  },
  { permission: 'members:manage', label: 'Manage members', group: 'Workspace' },
  {
    permission: 'roles:manage',
    label: 'Manage permission groups',
    group: 'Workspace',
  },
  {
    permission: 'social:manage',
    label: 'Link social accounts',
    group: 'Workspace',
  },
  {
    permission: 'workspace:manage',
    label: 'Manage workspace settings',
    group: 'Workspace',
  },
  { permission: 'analytics:view', label: 'View analytics', group: 'Analytics' },
];

export interface DefaultGroup {
  name: string;
  description: string;
  permissions: Permission[];
}

export const DEFAULT_GROUPS: DefaultGroup[] = [
  {
    name: 'Managers',
    description:
      'Full control over the workspace, its people and its publishing queue.',
    permissions: ALL_PERMISSIONS,
  },
  {
    name: 'Creators',
    description: 'Draft posts, upload media, submit work and leave feedback.',
    permissions: [
      'posts:view',
      'posts:create',
      'posts:edit',
      'posts:submit',
      'media:upload',
      'feedback:create',
      'analytics:view',
    ],
  },
  {
    name: 'Approvers',
    description:
      'Review posts, approve them, request changes and publish approved work.',
    permissions: [
      'posts:view',
      'posts:approve',
      'posts:publish',
      'feedback:create',
      'feedback:resolve',
      'analytics:view',
    ],
  },
  {
    name: 'Viewers',
    description: 'Read-only access to the calendar and reports.',
    permissions: ['posts:view', 'analytics:view'],
  },
  {
    name: 'Workers',
    description:
      'Baseline workspace access for accounts assigned from the admin console. Capabilities come from their tenant role.',
    permissions: [],
  },
];

export const isPermission = (value: string): value is Permission =>
  (PERMISSIONS as readonly string[]).includes(value);
