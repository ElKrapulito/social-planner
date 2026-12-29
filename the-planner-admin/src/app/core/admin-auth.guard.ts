import { inject } from '@angular/core';
import { Router, type CanActivateFn } from '@angular/router';
import { AdminAuthService } from './admin-auth.service';

export const adminGuard: CanActivateFn = () => {
  const auth = inject(AdminAuthService);
  const router = inject(Router);
  return auth.isAuthenticated() ? true : router.createUrlTree(['/login']);
};

export const adminLoginGuard: CanActivateFn = () => {
  const auth = inject(AdminAuthService);
  const router = inject(Router);
  return auth.isAuthenticated() ? router.createUrlTree(['/overview']) : true;
};

export const adminPermissionGuard =
  (permission: string): CanActivateFn =>
  () => {
    const auth = inject(AdminAuthService);
    const router = inject(Router);
    if (!auth.isAuthenticated()) {
      return router.createUrlTree(['/login']);
    }
    if (auth.can(permission)) {
      return true;
    }
    const fallback = auth.can('stats:view')
      ? '/overview'
      : auth.can('users:view')
        ? '/users'
        : auth.can('workspaces:view')
          ? '/workspaces'
          : auth.can('roles:view')
            ? '/roles'
            : '/login';
    return router.createUrlTree([fallback]);
  };
