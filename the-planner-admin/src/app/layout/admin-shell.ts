import {
  ChangeDetectionStrategy,
  Component,
  OnDestroy,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { filter } from 'rxjs';
import { AccessRefresh } from '../core/access-refresh';
import { AdminAuthService } from '../core/admin-auth.service';
import { AdminToastService } from '../core/admin-toast.service';
import { formatDate } from '../core/format';

interface AdminNavItem {
  path: string;
  label: string;
  index: string;
  permission: string;
}

@Component({
  selector: 'app-admin-shell',
  imports: [RouterLink, RouterLinkActive, RouterOutlet],
  templateUrl: './admin-shell.html',
  styleUrl: './admin-shell.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AdminShell implements OnInit, OnDestroy {
  protected readonly auth = inject(AdminAuthService);
  protected readonly toasts = inject(AdminToastService);
  private readonly router = inject(Router);
  private readonly accessRefresh = new AccessRefresh();

  protected readonly allNavItems: AdminNavItem[] = [
    { path: '/overview', label: 'Overview', index: '01', permission: 'stats:view' },
    { path: '/users', label: 'Users', index: '02', permission: 'users:view' },
    { path: '/workspaces', label: 'Workspaces', index: '03', permission: 'workspaces:view' },
    { path: '/roles', label: 'Roles & permissions', index: '04', permission: 'roles:view' },
  ];

  protected readonly navItems = computed(() =>
    this.allNavItems.filter((item) => this.auth.can(item.permission)),
  );

  protected readonly currentPath = signal(this.router.url);
  protected readonly currentLabel = computed(
    () =>
      this.navItems().find((item) => this.currentPath().startsWith(item.path))?.label ?? 'Overview',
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

  ngOnInit(): void {
    this.accessRefresh.start(() => this.auth.restore());
  }

  ngOnDestroy(): void {
    this.accessRefresh.stop();
  }

  protected async logout(): Promise<void> {
    await this.auth.logout();
  }
}
