import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { firstValueFrom } from 'rxjs';
import { AdminApiService } from '../../core/admin-api.service';
import { AdminToastService } from '../../core/admin-toast.service';
import type { AdminWorkspaceDetail, AdminWorkspaceRow } from '../../core/models';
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

  protected readonly formatDate = formatDate;
  protected readonly shortId = shortId;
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
    ownerEmail: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.email],
    }),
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
        this.api.createWorkspace({ name, description, ownerEmail }),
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
