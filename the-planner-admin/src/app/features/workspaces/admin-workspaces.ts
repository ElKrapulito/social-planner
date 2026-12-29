import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { firstValueFrom } from 'rxjs';
import { AdminApiService } from '../../core/admin-api.service';
import { AdminAuthService } from '../../core/admin-auth.service';
import { AdminToastService } from '../../core/admin-toast.service';
import { readPlannerUrl } from '../../core/app-links';
import type { AdminWorkspaceDetail, AdminWorkspaceRow, User } from '../../core/models';
import { formatDate, shortId } from '../../core/format';
import { TuiModal } from '../../shared/tui-modal';

@Component({
  selector: 'app-admin-workspaces',
  imports: [ReactiveFormsModule, TuiModal],
  templateUrl: './admin-workspaces.html',
  styleUrl: './admin-workspaces.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AdminWorkspaces {
  private readonly api = inject(AdminApiService);
  private readonly auth = inject(AdminAuthService);
  private readonly toasts = inject(AdminToastService);

  protected readonly workspaces = signal<AdminWorkspaceRow[]>([]);
  protected readonly loading = signal(true);
  protected readonly error = signal('');

  protected readonly createOpen = signal(false);
  protected readonly creating = signal(false);
  protected readonly formError = signal('');

  protected readonly detailOpen = signal(false);
  protected readonly detail = signal<AdminWorkspaceDetail | null>(null);
  protected readonly detailLoading = signal(false);
  protected readonly detailError = signal('');

  protected readonly managersOpen = signal(false);
  protected readonly managersSaving = signal(false);
  protected readonly managersError = signal('');
  protected readonly managerCandidates = signal<User[]>([]);
  protected readonly selectedManagerIds = signal<ReadonlySet<string>>(new Set());

  protected readonly formatDate = formatDate;
  protected readonly shortId = shortId;
  protected readonly plannerUrl = readPlannerUrl();
  protected readonly isSuperadmin = this.auth.isSuperadmin;
  protected readonly canCreate = computed(() => this.auth.can('workspaces:create'));
  protected readonly canAssignManagers = computed(() =>
    this.auth.can('workspaces:assign-managers'),
  );
  protected readonly totalMembers = computed(() =>
    this.workspaces().reduce((total, workspace) => total + workspace.memberCount, 0),
  );
  protected readonly totalPosts = computed(() =>
    this.workspaces().reduce((total, workspace) => total + workspace.postCount, 0),
  );

  protected readonly createForm = new FormGroup({
    name: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.minLength(2)],
    }),
    description: new FormControl('', { nonNullable: true }),
    ownerEmail: new FormControl('', { nonNullable: true }),
  });

  constructor() {
    void this.load();
  }

  protected async load(): Promise<void> {
    this.loading.set(true);
    this.error.set('');
    try {
      this.workspaces.set(await firstValueFrom(this.api.workspaces()));
    } catch (error) {
      this.error.set(this.describeError(error));
    } finally {
      this.loading.set(false);
    }
  }

  protected openCreate(): void {
    this.formError.set('');
    this.createForm.reset({ name: '', description: '', ownerEmail: '' });
    this.createOpen.set(true);
  }

  protected async create(): Promise<void> {
    this.createForm.markAllAsTouched();
    this.formError.set('');
    if (this.createForm.invalid || this.creating()) {
      return;
    }
    this.creating.set(true);
    try {
      const { name, description, ownerEmail } = this.createForm.getRawValue();
      const created = await firstValueFrom(
        this.api.createWorkspace({
          name,
          description,
          ...(this.auth.isSuperadmin() && ownerEmail.trim()
            ? { ownerEmail: ownerEmail.trim() }
            : {}),
        }),
      );
      this.toasts.show(`Workspace “${created.name}” created.`, 'success');
      this.createOpen.set(false);
      await this.load();
    } catch (error) {
      this.formError.set(this.describeError(error));
    } finally {
      this.creating.set(false);
    }
  }

  protected plannerWorkspaceLink(workspaceId: string): string {
    return `${this.plannerUrl}/calendar?workspace=${encodeURIComponent(workspaceId)}`;
  }

  protected async inspect(workspace: AdminWorkspaceRow): Promise<void> {
    this.detail.set(null);
    this.detailError.set('');
    this.detailLoading.set(true);
    this.detailOpen.set(true);
    try {
      this.detail.set(await firstValueFrom(this.api.workspace(workspace.id)));
    } catch (error) {
      this.detailError.set(this.describeError(error));
    } finally {
      this.detailLoading.set(false);
    }
  }

  protected async openManagers(): Promise<void> {
    const detail = this.detail();
    if (!detail) {
      return;
    }
    this.managersError.set('');
    this.selectedManagerIds.set(new Set(detail.managerIds));
    this.managersOpen.set(true);
    try {
      const users = await firstValueFrom(this.api.users());
      this.managerCandidates.set(users.filter((user) => user.globalRole === 'manager'));
    } catch (error) {
      this.managersError.set(this.describeError(error));
    }
  }

  protected isManagerSelected(id: string): boolean {
    return this.selectedManagerIds().has(id);
  }

  protected toggleManager(id: string, event: Event): void {
    const checked = (event.target as HTMLInputElement).checked;
    this.selectedManagerIds.update((current) => {
      const next = new Set(current);
      if (checked) {
        next.add(id);
      } else {
        next.delete(id);
      }
      return next;
    });
  }

  protected async saveManagers(): Promise<void> {
    const detail = this.detail();
    if (!detail || this.managersSaving()) {
      return;
    }
    this.managersSaving.set(true);
    this.managersError.set('');
    try {
      await firstValueFrom(
        this.api.updateWorkspaceManagers(detail.workspace.id, [...this.selectedManagerIds()]),
      );
      this.toasts.show('Workspace managers updated.', 'success');
      this.managersOpen.set(false);
      this.detail.set(await firstValueFrom(this.api.workspace(detail.workspace.id)));
      await this.load();
    } catch (error) {
      this.managersError.set(this.describeError(error));
    } finally {
      this.managersSaving.set(false);
    }
  }

  private describeError(error: unknown): string {
    if (error instanceof HttpErrorResponse) {
      const message = (error.error as { message?: string | string[] } | null)?.message;
      if (Array.isArray(message)) {
        return message.join(' ');
      }
      if (typeof message === 'string') {
        return message;
      }
    }
    return 'The action could not be completed.';
  }
}
