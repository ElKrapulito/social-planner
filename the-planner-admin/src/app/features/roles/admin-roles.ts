import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { firstValueFrom } from 'rxjs';
import { AdminApiService } from '../../core/admin-api.service';
import { AdminAuthService } from '../../core/admin-auth.service';
import { AdminToastService } from '../../core/admin-toast.service';
import type { AdminRole, PermissionCatalog, Tenant } from '../../core/models';
import { TuiModal } from '../../shared/tui-modal';
import { TuiSelect, type TuiSelectOption } from '../../shared/tui-select';

interface RoleDraft {
  permissions: string[];
  workspacePermissions: string[];
}

interface PermissionGroup<T> {
  name: string;
  permissions: T[];
}

@Component({
  selector: 'app-admin-roles',
  imports: [ReactiveFormsModule, TuiModal, TuiSelect],
  templateUrl: './admin-roles.html',
  styleUrl: './admin-roles.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AdminRoles {
  private readonly api = inject(AdminApiService);
  protected readonly auth = inject(AdminAuthService);
  private readonly toasts = inject(AdminToastService);

  protected readonly roles = signal<AdminRole[]>([]);
  protected readonly catalog = signal<PermissionCatalog>({ platform: [], workspace: [] });
  protected readonly tenants = signal<Tenant[]>([]);
  protected readonly loading = signal(true);
  protected readonly error = signal('');
  protected readonly drafts = signal<Record<string, RoleDraft>>({});
  protected readonly savingId = signal<string | null>(null);

  protected readonly createOpen = signal(false);
  protected readonly creating = signal(false);
  protected readonly formError = signal('');
  protected readonly newPermissions = signal<ReadonlySet<string>>(new Set());
  protected readonly newWorkspacePermissions = signal<ReadonlySet<string>>(new Set());

  protected readonly canManage = computed(() => this.auth.can('roles:manage'));
  protected readonly platformGroups = computed(() =>
    this.groupPermissions(this.catalog().platform, (permission) => permission.group),
  );
  protected readonly workspaceGroups = computed(() =>
    this.groupPermissions(this.catalog().workspace, (permission) => permission.group),
  );
  protected readonly tenantSelectOptions = computed<TuiSelectOption[]>(() =>
    this.tenants().map((tenant) => ({
      value: tenant.id,
      label: tenant.name,
      description: `${tenant.roleCount ?? 0} roles · ${tenant.workspaceCount ?? 0} workspaces`,
    })),
  );

  protected readonly createForm = new FormGroup({
    tenantId: new FormControl('', { nonNullable: true }),
    name: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.minLength(2)],
    }),
    description: new FormControl('', { nonNullable: true }),
  });

  constructor() {
    void this.load();
  }

  protected async load(): Promise<void> {
    this.loading.set(true);
    this.error.set('');
    try {
      const [roles, catalog, tenants] = await Promise.all([
        firstValueFrom(this.api.roles()),
        firstValueFrom(this.api.permissions()),
        firstValueFrom(this.api.tenants()).catch(() => []),
      ]);
      this.roles.set(roles);
      this.catalog.set(catalog);
      this.tenants.set(tenants);
      this.drafts.set(
        Object.fromEntries(
          roles.map((role) => [
            role.id,
            {
              permissions: [...role.permissions],
              workspacePermissions: [...role.workspacePermissions],
            },
          ]),
        ),
      );
    } catch (error) {
      this.error.set(this.describeError(error));
    } finally {
      this.loading.set(false);
    }
  }

  protected canEditRole(role: AdminRole): boolean {
    if (!this.canManage() || role.locked) {
      return false;
    }
    return (
      this.auth.isSuperadmin() ||
      (role.tenantId !== null && role.tenantId === this.auth.user()?.tenantId)
    );
  }

  protected canDeleteRole(role: AdminRole): boolean {
    return this.canEditRole(role) && !role.system;
  }

  protected tenantName(role: AdminRole): string {
    return role.tenantId
      ? (this.tenants().find((tenant) => tenant.id === role.tenantId)?.name ?? 'unknown tenant')
      : 'platform';
  }

  protected hasPlatformPermission(role: AdminRole, key: string): boolean {
    return (this.drafts()[role.id]?.permissions ?? role.permissions).includes(key);
  }

  protected hasWorkspacePermission(role: AdminRole, key: string): boolean {
    return (this.drafts()[role.id]?.workspacePermissions ?? role.workspacePermissions).includes(
      key,
    );
  }

  protected togglePlatformPermission(role: AdminRole, key: string, event: Event): void {
    this.toggleDraft(role, 'permissions', key, event);
  }

  protected toggleWorkspacePermission(role: AdminRole, key: string, event: Event): void {
    this.toggleDraft(role, 'workspacePermissions', key, event);
  }

  protected isDirty(role: AdminRole): boolean {
    const draft = this.drafts()[role.id];
    if (!draft) {
      return false;
    }
    return (
      !this.sameSet(draft.permissions, role.permissions) ||
      !this.sameSet(draft.workspacePermissions, role.workspacePermissions)
    );
  }

  protected async save(role: AdminRole): Promise<void> {
    const draft = this.drafts()[role.id];
    if (!draft || this.savingId()) {
      return;
    }
    this.savingId.set(role.id);
    try {
      const updated = await firstValueFrom(
        this.api.updateRole(role.id, {
          permissions: draft.permissions,
          workspacePermissions: draft.workspacePermissions,
        }),
      );
      this.roles.update((roles) =>
        roles.map((candidate) => (candidate.id === updated.id ? updated : candidate)),
      );
      this.drafts.update((drafts) => ({
        ...drafts,
        [updated.id]: {
          permissions: [...updated.permissions],
          workspacePermissions: [...updated.workspacePermissions],
        },
      }));
      this.toasts.show(`${updated.name} permissions saved.`, 'success');
    } catch (error) {
      this.toasts.show(this.describeError(error), 'error');
    } finally {
      this.savingId.set(null);
    }
  }

  protected async remove(role: AdminRole): Promise<void> {
    if (!window.confirm(`Delete the role “${role.name}”? Users must be moved first.`)) {
      return;
    }
    try {
      await firstValueFrom(this.api.deleteRole(role.id));
      this.toasts.show(`${role.name} deleted.`, 'success');
      await this.load();
    } catch (error) {
      this.toasts.show(this.describeError(error), 'error');
    }
  }

  protected openCreate(): void {
    this.formError.set('');
    this.newPermissions.set(new Set());
    this.newWorkspacePermissions.set(new Set());
    this.createForm.reset({
      tenantId: this.auth.user()?.tenantId ?? this.tenants()[0]?.id ?? '',
      name: '',
      description: '',
    });
    this.createOpen.set(true);
  }

  protected newHasPlatform(key: string): boolean {
    return this.newPermissions().has(key);
  }

  protected newHasWorkspace(key: string): boolean {
    return this.newWorkspacePermissions().has(key);
  }

  protected toggleNewPlatform(key: string, event: Event): void {
    this.newPermissions.update((current) =>
      this.toggleSet(current, key, (event.target as HTMLInputElement).checked),
    );
  }

  protected toggleNewWorkspace(key: string, event: Event): void {
    this.newWorkspacePermissions.update((current) =>
      this.toggleSet(current, key, (event.target as HTMLInputElement).checked),
    );
  }

  protected async create(): Promise<void> {
    this.createForm.markAllAsTouched();
    this.formError.set('');
    if (this.createForm.invalid || this.creating()) {
      this.formError.set('Give the role a name of at least 2 characters.');
      return;
    }
    const values = this.createForm.getRawValue();
    if (this.auth.isSuperadmin() && !values.tenantId) {
      this.formError.set('Choose the tenant that owns this role.');
      return;
    }
    this.creating.set(true);
    try {
      const role = await firstValueFrom(
        this.api.createRole({
          ...(this.auth.isSuperadmin() ? { tenantId: values.tenantId } : {}),
          name: values.name.trim(),
          description: values.description.trim(),
          permissions: [...this.newPermissions()],
          workspacePermissions: [...this.newWorkspacePermissions()],
        }),
      );
      this.toasts.show(`${role.name} role created.`, 'success');
      this.createOpen.set(false);
      await this.load();
    } catch (error) {
      this.formError.set(this.describeError(error));
    } finally {
      this.creating.set(false);
    }
  }

  private toggleDraft(role: AdminRole, field: keyof RoleDraft, key: string, event: Event): void {
    const checked = (event.target as HTMLInputElement).checked;
    this.drafts.update((drafts) => {
      const draft = drafts[role.id] ?? {
        permissions: [...role.permissions],
        workspacePermissions: [...role.workspacePermissions],
      };
      return {
        ...drafts,
        [role.id]: {
          ...draft,
          [field]: [...this.toggleSet(new Set(draft[field]), key, checked)],
        },
      };
    });
  }

  private toggleSet(current: ReadonlySet<string>, key: string, checked: boolean): Set<string> {
    const next = new Set(current);
    if (checked) {
      next.add(key);
    } else {
      next.delete(key);
    }
    return next;
  }

  private sameSet(left: string[], right: string[]): boolean {
    return left.length === right.length && left.every((value) => right.includes(value));
  }

  private groupPermissions<T>(
    permissions: T[],
    groupOf: (permission: T) => string,
  ): PermissionGroup<T>[] {
    const groups = new Map<string, T[]>();
    for (const permission of permissions) {
      const group = groupOf(permission);
      groups.set(group, [...(groups.get(group) ?? []), permission]);
    }
    return [...groups.entries()].map(([name, items]) => ({ name, permissions: items }));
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
