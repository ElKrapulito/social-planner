import { Injectable, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { firstValueFrom, map, tap } from 'rxjs';
import { AdminApiService } from './admin-api.service';
import { ADMIN_TOKEN_KEY } from './constants';
import type { User } from './models';

@Injectable({ providedIn: 'root' })
export class AdminAuthService {
  private readonly api = inject(AdminApiService);
  private readonly router = inject(Router);

  readonly token = signal<string | null>(localStorage.getItem(ADMIN_TOKEN_KEY));
  readonly user = signal<User | null>(null);
  readonly isAuthenticated = computed(() => Boolean(this.token()));

  async restore(): Promise<void> {
    if (!this.token()) {
      return;
    }
    try {
      const result = await firstValueFrom(this.api.me());
      if (result.user.globalRole !== 'superadmin') {
        this.clear();
        return;
      }
      this.user.set(result.user);
    } catch {
      this.clear();
    }
  }

  login(email: string, password: string) {
    return this.api.login(email, password).pipe(
      tap((result) => {
        if (result.user.globalRole !== 'superadmin') {
          throw new Error('This account does not have super admin access.');
        }
        localStorage.setItem(ADMIN_TOKEN_KEY, result.accessToken);
        this.token.set(result.accessToken);
        this.user.set(result.user);
      }),
      map((result) => result.user),
    );
  }

  async logout(): Promise<void> {
    this.clear();
    await this.router.navigate(['/login']);
  }

  clear(): void {
    localStorage.removeItem(ADMIN_TOKEN_KEY);
    this.token.set(null);
    this.user.set(null);
  }
}
