import { Routes } from '@angular/router';
import { authGuard, loginGuard } from './core/auth.guard';
import { Shell } from './layout/shell';

export const routes: Routes = [
  {
    path: 'login',
    canActivate: [loginGuard],
    title: $localize`:@@route.login:Sign in · The Planner`,
    loadComponent: () => import('./features/auth/login-page').then((module) => module.LoginPage),
  },
  {
    path: '',
    canActivate: [authGuard],
    component: Shell,
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'calendar' },
      {
        path: 'calendar',
        title: $localize`:@@route.calendar:Calendar · The Planner`,
        loadComponent: () =>
          import('./features/calendar/calendar-page').then((module) => module.CalendarPage),
      },
      {
        path: 'board',
        title: $localize`:@@route.board:Board · The Planner`,
        loadComponent: () =>
          import('./features/board/board-page').then((module) => module.BoardPage),
      },
      {
        path: 'approvals',
        title: $localize`:@@route.approvals:Approvals · The Planner`,
        loadComponent: () =>
          import('./features/approvals/approvals-page').then((module) => module.ApprovalsPage),
      },
      {
        path: 'analytics',
        title: $localize`:@@route.metrics:Metrics · The Planner`,
        loadComponent: () =>
          import('./features/analytics/analytics-page').then((module) => module.AnalyticsPage),
      },
      {
        path: 'people',
        title: $localize`:@@route.people:People · The Planner`,
        loadComponent: () =>
          import('./features/people/people-page').then((module) => module.PeoplePage),
      },
      {
        path: 'settings',
        title: $localize`:@@route.settings:Settings · The Planner`,
        loadComponent: () =>
          import('./features/settings/settings-page').then((module) => module.SettingsPage),
      },
    ],
  },
  { path: '**', redirectTo: '' },
];
