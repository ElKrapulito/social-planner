import { Routes } from '@angular/router';
import { adminGuard, adminLoginGuard, adminPermissionGuard } from './core/admin-auth.guard';
import { AdminShell } from './layout/admin-shell';

export const routes: Routes = [
  {
    path: 'login',
    canActivate: [adminLoginGuard],
    title: 'Admin sign in · The Planner',
    loadComponent: () => import('./features/login/admin-login').then((module) => module.AdminLogin),
  },
  {
    path: '',
    canActivate: [adminGuard],
    component: AdminShell,
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'overview' },
      {
        path: 'overview',
        canActivate: [adminPermissionGuard('stats:view')],
        title: 'Overview · The Planner Admin',
        loadComponent: () =>
          import('./features/overview/admin-overview').then((module) => module.AdminOverview),
      },
      {
        path: 'users',
        canActivate: [adminPermissionGuard('users:view')],
        title: 'Users · The Planner Admin',
        loadComponent: () =>
          import('./features/users/admin-users').then((module) => module.AdminUsers),
      },
      {
        path: 'workspaces',
        canActivate: [adminPermissionGuard('workspaces:view')],
        title: 'Workspaces · The Planner Admin',
        loadComponent: () =>
          import('./features/workspaces/admin-workspaces').then((module) => module.AdminWorkspaces),
      },
      {
        path: 'roles',
        canActivate: [adminPermissionGuard('roles:view')],
        title: 'Roles & permissions · The Planner Admin',
        loadComponent: () =>
          import('./features/roles/admin-roles').then((module) => module.AdminRoles),
      },
    ],
  },
  { path: '**', redirectTo: '' },
];
