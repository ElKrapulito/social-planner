import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { filter } from 'rxjs';
import { AdminAuthService } from '../core/admin-auth.service';
import { AdminToastService } from '../core/admin-toast.service';
import { formatDate } from '../core/format';

interface AdminNavItem {
  path: string;
  label: string;
  index: string;
}

@Component({
  selector: 'app-admin-shell',
  imports: [RouterLink, RouterLinkActive, RouterOutlet],
  templateUrl: './admin-shell.html',
  styleUrl: './admin-shell.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AdminShell {
  protected readonly auth = inject(AdminAuthService);
  protected readonly toasts = inject(AdminToastService);
  private readonly router = inject(Router);

  protected readonly navItems: AdminNavItem[] = [
    { path: '/overview', label: 'Overview', index: '01' },
    { path: '/users', label: 'Users', index: '02' },
    { path: '/workspaces', label: 'Workspaces', index: '03' },
  ];

  protected readonly currentPath = signal(this.router.url);
  protected readonly currentLabel = computed(
    () =>
      this.navItems.find((item) => this.currentPath().startsWith(item.path))?.label ??
      'Overview',
  );
  protected readonly today = formatDate(new Date());
  protected readonly mobileOpen = signal(false);

  constructor() {
    this.router.events
      .pipe(filter((event) => event instanceof NavigationEnd))
      .subscribe((event) => {
        const navigation = event as NavigationEnd;
        this.currentPath.set(navigation.urlAfterRedirects);
        this.mobileOpen.set(false);
      });
  }

  protected async logout(): Promise<void> {
    await this.auth.logout();
  }
}
