import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import {
  FormControl,
  FormGroup,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { firstValueFrom } from 'rxjs';
import { AdminApiService } from '../../core/admin-api.service';
import { AdminAuthService } from '../../core/admin-auth.service';
import { AdminToastService } from '../../core/admin-toast.service';
import type { AdminUserRow, GlobalRole, User } from '../../core/models';
import { formatDate, shortId } from '../../core/format';
import { TuiModal } from '../../shared/tui-modal';

@Component({
  selector: 'app-admin-users',
  imports: [ReactiveFormsModule, TuiModal],
  templateUrl: './admin-users.html',
  styleUrl: './admin-users.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AdminUsers {
  private readonly api = inject(AdminApiService);
  private readonly auth = inject(AdminAuthService);
  private readonly toasts = inject(AdminToastService);

  protected readonly users = signal<AdminUserRow[]>([]);
  protected readonly loading = signal(true);
  protected readonly error = signal('');
  protected readonly appliedSearch = signal('');

  protected readonly dialogOpen = signal(false);
  protected readonly editingUser = signal<AdminUserRow | null>(null);
  protected readonly saving = signal(false);
  protected readonly formError = signal('');

  protected readonly formatDate = formatDate;
  protected readonly shortId = shortId;
  protected readonly isEditing = computed(() => this.editingUser() !== null);
  protected readonly dialogHeading = computed(() =>
    this.editingUser() ? `Edit user // ${this.editingUser()?.email}` : 'Create user',
  );
  protected readonly superadminCount = computed(
    () => this.users().filter((user) => user.globalRole === 'superadmin').length,
  );

  protected readonly searchForm = new FormGroup({
    search: new FormControl('', { nonNullable: true }),
  });

  protected readonly userForm = new FormGroup({
    email: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.email],
    }),
    displayName: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.minLength(2)],
    }),
    password: new FormControl('', { nonNullable: true }),
    globalRole: new FormControl<GlobalRole>('user', { nonNullable: true }),
    active: new FormControl(true, { nonNullable: true }),
  });

  constructor() {
    void this.load();
  }

  protected async load(search = this.appliedSearch()): Promise<void> {
    this.loading.set(true);
    this.error.set('');
    this.appliedSearch.set(search);
    try {
      this.users.set(await firstValueFrom(this.api.users(search || undefined)));
    } catch (error) {
      this.error.set(this.describeError(error));
    } finally {
      this.loading.set(false);
    }
  }

  protected applySearch(): void {
    void this.load(this.searchForm.controls.search.value.trim());
  }

  protected clearSearch(): void {
    this.searchForm.controls.search.setValue('');
    void this.load('');
  }

  protected openCreate(): void {
    this.editingUser.set(null);
    this.formError.set('');
    this.userForm.reset({
      email: '',
      displayName: '',
      password: '',
      globalRole: 'user',
      active: true,
    });
    this.dialogOpen.set(true);
  }

  protected openEdit(user: AdminUserRow): void {
    this.editingUser.set(user);
    this.formError.set('');
    this.userForm.reset({
      email: user.email,
      displayName: user.displayName,
      password: '',
      globalRole: user.globalRole,
      active: user.active,
    });
    this.dialogOpen.set(true);
  }

  protected async save(): Promise<void> {
    this.userForm.markAllAsTouched();
    this.formError.set('');
    const values = this.userForm.getRawValue();
    const editing = this.editingUser();

    if (!editing && this.userForm.controls.email.invalid) {
      this.formError.set('A valid email is required.');
      return;
    }
    if (!values.displayName.trim() || values.displayName.trim().length < 2) {
      this.formError.set('Display name must be at least 2 characters.');
      return;
    }
    if (!editing && values.password.length < 8) {
      this.formError.set('Password must be at least 8 characters.');
      return;
    }
    if (editing && values.password && values.password.length < 8) {
      this.formError.set('A new password must be at least 8 characters.');
      return;
    }
    if (this.saving()) {
      return;
    }

    this.saving.set(true);
    try {
      if (editing) {
        const updated: User = await firstValueFrom(
          this.api.updateUser(editing.id, {
            displayName: values.displayName.trim(),
            globalRole: values.globalRole,
            active: values.active,
            ...(values.password ? { password: values.password } : {}),
          }),
        );
        this.toasts.show(`${updated.displayName} updated.`, 'success');
      } else {
        const created = await firstValueFrom(
          this.api.createUser({
            email: values.email,
            displayName: values.displayName.trim(),
            password: values.password,
            globalRole: values.globalRole,
          }),
        );
        this.toasts.show(`${created.displayName} created.`, 'success');
      }
      this.dialogOpen.set(false);
      await this.load();
    } catch (error) {
      this.formError.set(this.describeError(error));
    } finally {
      this.saving.set(false);
    }
  }

  protected isSelf(user: AdminUserRow): boolean {
    return this.auth.user()?.id === user.id;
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
