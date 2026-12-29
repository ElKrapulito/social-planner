import type { HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, throwError } from 'rxjs';
import { AdminAuthService } from './admin-auth.service';
import { ADMIN_TOKEN_KEY } from './constants';

export const adminAuthInterceptor: HttpInterceptorFn = (request, next) => {
  const token = localStorage.getItem(ADMIN_TOKEN_KEY);
  const authenticated = token
    ? request.clone({ setHeaders: { Authorization: `Bearer ${token}` } })
    : request;

  return next(authenticated).pipe(
    catchError((error: { status?: number }) => {
      if (error.status === 401 && !request.url.endsWith('/auth/login')) {
        inject(AdminAuthService).clear();
        void inject(Router).navigate(['/login']);
      }
      return throwError(() => error);
    }),
  );
};
