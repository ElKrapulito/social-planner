import type { Permission } from './models';

export interface PermissionOption {
  permission: Permission;
  label: string;
  group: string;
}

export const PERMISSION_OPTIONS: PermissionOption[] = [
  {
    permission: 'posts:view',
    label: $localize`:@@permission.viewPosts:View posts`,
    group: $localize`:@@permissionGroup.posts:Posts`,
  },
  {
    permission: 'posts:create',
    label: $localize`:@@permission.createPosts:Create posts`,
    group: $localize`:@@permissionGroup.posts:Posts`,
  },
  {
    permission: 'posts:edit',
    label: $localize`:@@permission.editPosts:Edit posts`,
    group: $localize`:@@permissionGroup.posts:Posts`,
  },
  {
    permission: 'posts:submit',
    label: $localize`:@@permission.submitPosts:Submit for approval`,
    group: $localize`:@@permissionGroup.posts:Posts`,
  },
  {
    permission: 'posts:approve',
    label: $localize`:@@permission.approvePosts:Approve / request changes`,
    group: $localize`:@@permissionGroup.posts:Posts`,
  },
  {
    permission: 'posts:publish',
    label: $localize`:@@permission.publishPosts:Schedule / publish`,
    group: $localize`:@@permissionGroup.posts:Posts`,
  },
  {
    permission: 'media:upload',
    label: $localize`:@@permission.uploadMedia:Upload media`,
    group: $localize`:@@permissionGroup.content:Content`,
  },
  {
    permission: 'feedback:create',
    label: $localize`:@@permission.giveFeedback:Give feedback`,
    group: $localize`:@@permissionGroup.content:Content`,
  },
  {
    permission: 'feedback:resolve',
    label: $localize`:@@permission.resolveFeedback:Resolve feedback`,
    group: $localize`:@@permissionGroup.content:Content`,
  },
  {
    permission: 'members:manage',
    label: $localize`:@@permission.manageMembers:Manage members`,
    group: $localize`:@@permissionGroup.workspace:Workspace`,
  },
  {
    permission: 'roles:manage',
    label: $localize`:@@permission.manageGroups:Manage permission groups`,
    group: $localize`:@@permissionGroup.workspace:Workspace`,
  },
  {
    permission: 'social:manage',
    label: $localize`:@@permission.linkAccounts:Link social accounts`,
    group: $localize`:@@permissionGroup.workspace:Workspace`,
  },
  {
    permission: 'workspace:manage',
    label: $localize`:@@permission.manageWorkspace:Manage workspace`,
    group: $localize`:@@permissionGroup.workspace:Workspace`,
  },
  {
    permission: 'analytics:view',
    label: $localize`:@@permission.viewAnalytics:View analytics`,
    group: $localize`:@@permissionGroup.analytics:Analytics`,
  },
];

export const PERMISSION_GROUPS = [...new Set(PERMISSION_OPTIONS.map((option) => option.group))];

export const permissionLabel = (permission: Permission): string =>
  PERMISSION_OPTIONS.find((option) => option.permission === permission)?.label ?? permission;
