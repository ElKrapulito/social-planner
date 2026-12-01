import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { filter, firstValueFrom } from 'rxjs';
import { Avatar, Badge, Button, Dialog, Field, FieldControl, Select, Spinner } from 'ui-lib';
import { ApiService } from '../core/api.service';
import { AuthService } from '../core/auth.service';
import { ToastService } from '../core/toast.service';
import { WorkspaceStore } from '../core/workspace.store';

interface NavItem {
  path: string;
  label: string;
  icon: string;
}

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
export class Shell implements OnInit {
  protected readonly auth = inject(AuthService);
  protected readonly store = inject(WorkspaceStore);
  protected readonly toasts = inject(ToastService);
  private readonly api = inject(ApiService);
  private readonly router = inject(Router);

  protected readonly navItems: NavItem[] = [
    { path: '/calendar', label: 'Calendar', icon: 'bi-calendar3' },
    { path: '/approvals', label: 'Approvals', icon: 'bi-check2-square' },
    { path: '/analytics', label: 'Metrics', icon: 'bi-graph-up-arrow' },
    { path: '/people', label: 'People', icon: 'bi-people' },
    { path: '/settings', label: 'Settings', icon: 'bi-gear' },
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
    if (this.store.workspaces().length === 0) {
      try {
        await this.store.load();
      } catch {
        this.toasts.show('Could not load your workspaces. Check the API connection.', 'error');
      }
    }
  }

  protected async selectWorkspace(id: string): Promise<void> {
    if (!id) {
      return;
    }
    try {
      await this.store.select(id);
      this.toasts.show(`Switched to ${this.store.current()?.workspace.name ?? 'workspace'}.`);
    } catch {
      this.toasts.show('Could not switch workspace.', 'error');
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
      this.toasts.show(`Workspace “${created.workspace.name}” created.`, 'success');
      await this.router.navigate(['/calendar']);
    } catch {
      this.workspaceError.set('Could not create the workspace. Try a different name.');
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

  protected roleLabel(): string {
    if (this.store.current()?.isSuperadmin) {
      return 'Super admin';
    }
    return this.store.current()?.group?.name ?? 'No group';
  }
}
