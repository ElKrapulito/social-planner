import { Routes } from '@angular/router';
import { adminGuard, adminLoginGuard } from './core/admin-auth.guard';
import { AdminShell } from './layout/admin-shell';

export const routes: Routes = [
  {
    path: 'login',
    canActivate: [adminLoginGuard],
    title: 'Admin sign in · The Planner',
    loadComponent: () =>
      import('./features/login/admin-login').then((module) => module.AdminLogin),
  },
  {
    path: '',
    canActivate: [adminGuard],
    component: AdminShell,
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'overview' },
      {
        path: 'overview',
        title: 'Overview · The Planner Admin',
        loadComponent: () =>
          import('./features/overview/admin-overview').then((module) => module.AdminOverview),
      },
      {
        path: 'users',
        title: 'Users · The Planner Admin',
        loadComponent: () =>
          import('./features/users/admin-users').then((module) => module.AdminUsers),
      },
      {
        path: 'workspaces',
        title: 'Workspaces · The Planner Admin',
        loadComponent: () =>
          import('./features/workspaces/admin-workspaces').then(
            (module) => module.AdminWorkspaces,
          ),
      },
    ],
  },
  { path: '**', redirectTo: '' },
];
