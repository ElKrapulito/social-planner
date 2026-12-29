import {
  ChangeDetectionStrategy,
  Component,
  OnDestroy,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { filter, firstValueFrom } from 'rxjs';
import { Avatar, Badge, Button, Dialog, Field, FieldControl, Select, Spinner } from 'ui-lib';
import { AccessRefresh } from '../core/access-refresh';
import { ApiService } from '../core/api.service';
import { readAdminUrl } from '../core/app-links';
import { AuthService } from '../core/auth.service';
import { groupNameLabel } from '../core/group-labels';
import { SUPPORTED_LOCALES, readLocale, setLocale, type AppLocale } from '../core/locale';
import { ToastService } from '../core/toast.service';
import { WorkspaceStore } from '../core/workspace.store';

interface NavItem {
  path: string;
  label: string;
  icon: string;
}

const NAV_COLLAPSED_KEY = 'the-planner.nav-collapsed';

const readNavCollapsed = (): boolean => {
  if (typeof localStorage === 'undefined') {
    return false;
  }
  return localStorage.getItem(NAV_COLLAPSED_KEY) === '1';
};

@Component({
  selector: 'app-shell',
  imports: [
    ReactiveFormsModule,
    RouterLink,
    RouterLinkActive,
    RouterOutlet,
    Avatar,
    Badge,
    Button,
    Dialog,
    Field,
    FieldControl,
    Select,
    Spinner,
  ],
  templateUrl: './shell.html',
  styleUrl: './shell.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Shell implements OnInit, OnDestroy {
  protected readonly auth = inject(AuthService);
  protected readonly store = inject(WorkspaceStore);
  protected readonly toasts = inject(ToastService);
  private readonly api = inject(ApiService);
  private readonly router = inject(Router);
  private readonly accessRefresh = new AccessRefresh();

  protected readonly navItems: NavItem[] = [
    { path: '/calendar', label: $localize`:@@nav.calendar:Calendar`, icon: 'bi-calendar3' },
    { path: '/board', label: $localize`:@@nav.board:Board`, icon: 'bi-kanban' },
    { path: '/approvals', label: $localize`:@@nav.approvals:Approvals`, icon: 'bi-check2-square' },
    { path: '/analytics', label: $localize`:@@nav.metrics:Metrics`, icon: 'bi-graph-up-arrow' },
    { path: '/people', label: $localize`:@@nav.people:People`, icon: 'bi-people' },
    { path: '/settings', label: $localize`:@@nav.settings:Settings`, icon: 'bi-gear' },
  ];

  protected readonly workspaceOptions = computed(() =>
    this.store.workspaces().map((entry) => ({
      value: entry.workspace.id,
      label: entry.workspace.name,
    })),
  );

  protected readonly workspaceOpen = signal(false);
  protected readonly creating = signal(false);
  protected readonly workspaceError = signal('');
  protected readonly mobileNavOpen = signal(false);
  protected readonly navCollapsed = signal(readNavCollapsed());
  protected readonly languages = SUPPORTED_LOCALES;
  protected readonly locale = readLocale();

  protected readonly collapseNavLabel = $localize`:@@shell.collapseNav:Collapse sidebar`;
  protected readonly expandNavLabel = $localize`:@@shell.expandNav:Expand sidebar`;
  protected readonly signOutLabel = $localize`:@@shell.signOut:Sign out`;
  protected readonly adminUrl = readAdminUrl();
  protected readonly adminConsoleLabel = $localize`:@@shell.adminConsole:Admin console`;

  protected readonly workspaceForm = new FormGroup({
    name: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.minLength(2)],
    }),
    description: new FormControl('', { nonNullable: true }),
  });

  constructor() {
    this.router.events
      .pipe(filter((event) => event instanceof NavigationEnd))
      .subscribe(() => this.mobileNavOpen.set(false));
  }

  async ngOnInit(): Promise<void> {
    this.accessRefresh.start(() => this.refreshAccess());
    try {
      await this.store.ensureLoaded();
    } catch {
      this.toasts.show(
        $localize`:@@shell.workspacesError:Could not load your workspaces. Check the API connection.`,
        'error',
      );
    }
  }

  ngOnDestroy(): void {
    this.accessRefresh.stop();
  }

  /**
   * Silent background refresh: updates the current user and the workspace
   * list/permissions/groups/accounts/metrics. WorkspaceStore.load() dedupes
   * in-flight calls, and its global loading state stays off so the current
   * view remains visible.
   */
  private async refreshAccess(): Promise<void> {
    try {
      await Promise.all([this.auth.restore(), this.store.load({ silent: true })]);
    } catch {
      // Keep the current view; a foreground action will surface errors.
    }
  }

  protected async selectWorkspace(id: string): Promise<void> {
    if (!id) {
      return;
    }
    try {
      await this.store.select(id);
      const name =
        this.store.current()?.workspace.name ?? $localize`:@@shell.workspaceFallback:workspace`;
      this.toasts.show($localize`:@@shell.workspaceSwitched:Switched to ${name}.`);
    } catch {
      this.toasts.show(
        $localize`:@@shell.switchWorkspaceError:Could not switch workspace.`,
        'error',
      );
    }
  }

  protected async createWorkspace(): Promise<void> {
    this.workspaceForm.markAllAsTouched();
    if (this.workspaceForm.invalid || this.creating()) {
      return;
    }
    this.creating.set(true);
    this.workspaceError.set('');
    try {
      const { name, description } = this.workspaceForm.getRawValue();
      const created = await firstValueFrom(this.api.createWorkspace({ name, description }));
      const workspaces = await firstValueFrom(this.api.listWorkspaces());
      this.store.workspaces.set(workspaces);
      await this.store.select(created.workspace.id);
      this.workspaceOpen.set(false);
      this.workspaceForm.reset({ name: '', description: '' });
      this.toasts.show(
        $localize`:@@shell.workspaceCreated:Workspace “${created.workspace.name}” created.`,
        'success',
      );
      await this.router.navigate(['/calendar']);
    } catch {
      this.workspaceError.set(
        $localize`:@@shell.workspaceCreateError:Could not create the workspace. Try a different name.`,
      );
    } finally {
      this.creating.set(false);
    }
  }

  protected openWorkspaceDialog(): void {
    this.workspaceError.set('');
    this.workspaceForm.reset({ name: '', description: '' });
    this.workspaceOpen.set(true);
  }

  protected async logout(): Promise<void> {
    await this.auth.logout();
  }

  protected changeLocale(locale: string): void {
    setLocale(locale as AppLocale);
  }

  protected toggleNav(): void {
    const collapsed = !this.navCollapsed();
    this.navCollapsed.set(collapsed);
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(NAV_COLLAPSED_KEY, collapsed ? '1' : '0');
    }
  }

  protected roleLabel(): string {
    const current = this.store.current();
    if (current?.isSuperadmin) {
      return $localize`:@@shell.superAdmin:Super admin`;
    }
    if (current?.isManager) {
      return groupNameLabel('Managers');
    }
    return groupNameLabel(current?.group?.name);
  }

  protected workspaceNameError(): string {
    return this.workspaceForm.controls.name.invalid && this.workspaceForm.controls.name.touched
      ? $localize`:@@shell.workspaceNameError:Give the workspace a name.`
      : '';
  }
}
