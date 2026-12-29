import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { firstValueFrom, tap } from 'rxjs';
import { ApiService } from './api.service';
import { TOKEN_KEY } from './constants';
import type { AuthResult, User } from './models';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);

  readonly token = signal<string | null>(localStorage.getItem(TOKEN_KEY));
  readonly user = signal<User | null>(null);
  readonly permissions = computed<string[]>(() => this.user()?.permissions ?? []);
  readonly isAuthenticated = computed(() => Boolean(this.token()));
  readonly isSuperadmin = computed(() => this.user()?.globalRole === 'superadmin');

  can(permission: string): boolean {
    return this.isSuperadmin() || this.permissions().includes(permission);
  }

  async restore(): Promise<void> {
    const token = this.token();
    if (!token) {
      return;
    }
    try {
      const result = await firstValueFrom(this.http.get<{ user: User }>('/api/auth/me'));
      this.user.set(result.user);
    } catch {
      this.clearSession();
    }
  }

  login(email: string, password: string) {
    return this.http.post<AuthResult>('/api/auth/login', { email, password }).pipe(
      tap((result) => {
        localStorage.setItem(TOKEN_KEY, result.accessToken);
        this.token.set(result.accessToken);
        this.user.set(result.user);
      }),
    );
  }

  async logout(): Promise<void> {
    this.clearSession();
    await this.router.navigate(['/login']);
  }

  clearSession(): void {
    localStorage.removeItem(TOKEN_KEY);
    this.token.set(null);
    this.user.set(null);
  }
}
