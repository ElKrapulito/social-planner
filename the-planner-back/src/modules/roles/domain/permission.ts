/**
 * Platform (admin console) permissions.
 *
 * Workspace permissions live in `modules/workspaces/domain/permission.ts` and
 * are granted through permission groups inside a workspace. The permissions
 * below answer a different question: what may a global role do across the
 * platform and its admin console?
 */
export const PLATFORM_PERMISSIONS = [
  'platform:access',
  'stats:view',
  'users:view',
  'users:create',
  'users:update',
  'users:deactivate',
  'roles:view',
  'roles:manage',
  'tenants:view',
  'workspaces:view',
  'workspaces:create',
  'workspaces:update',
  'workspaces:assign-managers',
  'workspace-members:view',
  'workspace-members:assign',
  'workspace-members:remove',
] as const;

export type PlatformPermission = (typeof PLATFORM_PERMISSIONS)[number];

export const ALL_PLATFORM_PERMISSIONS: PlatformPermission[] = [
  ...PLATFORM_PERMISSIONS,
];

export interface PermissionDefinition {
  key: PlatformPermission;
  label: string;
  description: string;
  group: string;
  order: number;
}

export class Permission {
  key: PlatformPermission;
  label: string;
  description: string;
  group: string;
  order: number;
  system: boolean;

  constructor(props: PermissionDefinition & { system?: boolean }) {
    this.key = props.key;
    this.label = props.label;
    this.description = props.description;
    this.group = props.group;
    this.order = props.order;
    this.system = props.system ?? true;
  }
}

export const PERMISSION_CATALOG: PermissionDefinition[] = [
  {
    key: 'platform:access',
    label: 'Access the admin console',
    description:
      'Sign in to this console and use the sections allowed by the role.',
    group: 'Console',
    order: 10,
  },
  {
    key: 'stats:view',
    label: 'View platform overview',
    description: 'See users, workspaces, publishing and activity figures.',
    group: 'Console',
    order: 20,
  },
  {
    key: 'users:view',
    label: 'View users',
    description:
      'List accounts and inspect their role and workspace assignments.',
    group: 'Users',
    order: 30,
  },
  {
    key: 'users:create',
    label: 'Create users',
    description: 'Create new accounts. Managers can only create workers.',
    group: 'Users',
    order: 40,
  },
  {
    key: 'users:update',
    label: 'Edit users',
    description:
      'Change profile details and reset passwords. Managers can only edit workers.',
    group: 'Users',
    order: 50,
  },
  {
    key: 'users:deactivate',
    label: 'Enable / disable accounts',
    description: 'Block or restore access without deleting the account.',
    group: 'Users',
    order: 60,
  },
  {
    key: 'roles:view',
    label: 'View roles',
    description: 'See the role matrix and every permission definition.',
    group: 'Roles',
    order: 70,
  },
  {
    key: 'roles:manage',
    label: 'Manage role permissions',
    description: 'Change what the manager and worker roles are allowed to do.',
    group: 'Roles',
    order: 80,
  },
  {
    key: 'tenants:view',
    label: 'View tenants',
    description: 'See the tenant that owns the workspaces and custom roles.',
    group: 'Tenants',
    order: 85,
  },
  {
    key: 'workspaces:view',
    label: 'View workspaces',
    description: 'List the workspaces visible to the role.',
    group: 'Workspaces',
    order: 90,
  },
  {
    key: 'workspaces:create',
    label: 'Create workspaces',
    description: 'Create new workspaces and choose an owner.',
    group: 'Workspaces',
    order: 100,
  },
  {
    key: 'workspaces:update',
    label: 'Edit workspaces',
    description: 'Change workspace names and descriptions.',
    group: 'Workspaces',
    order: 110,
  },
  {
    key: 'workspaces:assign-managers',
    label: 'Assign workspace managers',
    description: 'Give a manager access to one or more workspaces.',
    group: 'Workspaces',
    order: 120,
  },
  {
    key: 'workspace-members:view',
    label: 'View workspace members',
    description: 'Inspect the people attached to a workspace.',
    group: 'Members',
    order: 130,
  },
  {
    key: 'workspace-members:assign',
    label: 'Assign workers to workspaces',
    description: 'Add worker accounts to workspaces the role manages.',
    group: 'Members',
    order: 140,
  },
  {
    key: 'workspace-members:remove',
    label: 'Remove workers from workspaces',
    description: 'Take worker accounts out of workspaces the role manages.',
    group: 'Members',
    order: 150,
  },
];

export const isPlatformPermission = (
  value: string,
): value is PlatformPermission =>
  (PLATFORM_PERMISSIONS as readonly string[]).includes(value);
