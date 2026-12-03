import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { toSignal, takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  FormsModule,
  FormControl,
  FormGroup,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { firstValueFrom } from 'rxjs';
import { AdminApiService } from '../../core/admin-api.service';
import { AdminAuthService } from '../../core/admin-auth.service';
import { AdminToastService } from '../../core/admin-toast.service';
import type {
  AdminRole,
  AdminUserRow,
  AdminWorkspaceRow,
  Tenant,
  User,
  WorkspaceAssignment,
} from '../../core/models';
import { formatShortDate, shortId } from '../../core/format';
import { TuiModal } from '../../shared/tui-modal';
import { TuiSelect, type TuiSelectOption } from '../../shared/tui-select';

interface WorkspaceAccessPreview {
  effectiveCount: number;
  groupCount: number;
  roleCount: number;
  roleTotal: number;
  baselineIgnored: boolean;
}

@Component({
  selector: 'app-admin-users',
  imports: [FormsModule, ReactiveFormsModule, TuiModal, TuiSelect],
  templateUrl: './admin-users.html',
  styleUrl: './admin-users.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AdminUsers {
  private readonly api = inject(AdminApiService);
  protected readonly auth = inject(AdminAuthService);
  private readonly toasts = inject(AdminToastService);

  protected readonly users = signal<AdminUserRow[]>([]);
  protected readonly workspaces = signal<AdminWorkspaceRow[]>([]);
  protected readonly roles = signal<AdminRole[]>([]);
  protected readonly tenants = signal<Tenant[]>([]);
  protected readonly loading = signal(true);
  protected readonly error = signal('');
  protected readonly appliedSearch = signal('');

  protected readonly dialogOpen = signal(false);
  protected readonly editingUser = signal<AdminUserRow | null>(null);
  protected readonly saving = signal(false);
  protected readonly formError = signal('');

  protected readonly selectedWorkspaceIds = signal<ReadonlySet<string>>(new Set());
  protected readonly selectedWorkspaceGroups = signal<ReadonlyMap<string, string>>(new Map());
  protected readonly selectedManagedWorkspaceIds = signal<ReadonlySet<string>>(new Set());

  protected readonly formatShortDate = formatShortDate;
  protected readonly shortId = shortId;
  protected readonly isEditing = computed(() => this.editingUser() !== null);
  protected readonly dialogHeading = computed(() =>
    this.editingUser() ? `Edit user // ${this.editingUser()?.email}` : 'Create user',
  );
  protected readonly superadminCount = computed(
    () => this.users().filter((user) => user.globalRole === 'superadmin').length,
  );
  protected readonly managerCount = computed(
    () => this.users().filter((user) => user.globalRole === 'manager').length,
  );
  protected readonly workerCount = computed(
    () =>
      this.users().filter(
        (user) => user.globalRole !== 'superadmin' && user.globalRole !== 'manager',
      ).length,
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
    roleId: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    tenantId: new FormControl('', { nonNullable: true }),
    tenantName: new FormControl('', { nonNullable: true }),
    active: new FormControl(true, { nonNullable: true }),
  });

  protected readonly roleIdValue = toSignal(this.userForm.controls.roleId.valueChanges, {
    initialValue: '',
  });
  protected readonly tenantIdValue = toSignal(this.userForm.controls.tenantId.valueChanges, {
    initialValue: '',
  });
  protected readonly roleOptions = computed(() =>
    this.auth.isSuperadmin()
      ? this.roles()
      : this.roles().filter((role) => !role.system || role.key === 'worker'),
  );
  protected readonly selectedRole = computed(
    () => this.roles().find((role) => role.id === this.roleIdValue()) ?? null,
  );
  protected readonly roleSelectOptions = computed<TuiSelectOption[]>(() =>
    this.roleOptions().map((role) => ({
      value: role.id,
      label: `${role.name}${role.system ? ' (system)' : ''}`,
      description:
        role.description ||
        (role.tenantId ? this.tenants().find((tenant) => tenant.id === role.tenantId)?.name : ''),
    })),
  );
  protected readonly tenantSelectOptions = computed<TuiSelectOption[]>(() => [
    {
      value: '',
      label: 'No tenant',
      description: 'Platform-level account with no tenant scope.',
    },
    ...this.tenants().map((tenant) => ({
      value: tenant.id,
      label: tenant.name,
      description: `${tenant.userCount ?? 0} users · ${tenant.workspaceCount ?? 0} workspaces`,
    })),
  ]);
  protected readonly workspaceGroupOptionsById = computed<ReadonlyMap<string, TuiSelectOption[]>>(
    () => {
      const options = new Map<string, TuiSelectOption[]>();
      for (const workspace of this.workspaces()) {
        options.set(
          workspace.id,
          (workspace.groups ?? []).map((group) => ({
            value: group.id,
            label: `${group.name}${group.system ? ' (system)' : ''}`,
            description:
              group.permissions.length > 0
                ? `${group.permissions.length} workspace permissions`
                : 'No workspace permissions',
          })),
        );
      }
      return options;
    },
  );
  protected readonly workspaceAccessById = computed<ReadonlyMap<string, WorkspaceAccessPreview>>(
    () => {
      const role = this.selectedRole();
      const tenantId = this.tenantIdValue();
      const selectedGroups = this.selectedWorkspaceGroups();
      const previews = new Map<string, WorkspaceAccessPreview>();
      for (const workspace of this.workspaces()) {
        const groupId = selectedGroups.get(workspace.id);
        const group = (workspace.groups ?? []).find((candidate) => candidate.id === groupId);
        const groupPermissions = group?.permissions ?? [];
        const rolePermissions =
          role && workspace.tenantId !== null && workspace.tenantId === tenantId
            ? role.workspacePermissions
            : [];
        const roleTotal = role?.workspacePermissions.length ?? 0;
        previews.set(workspace.id, {
          effectiveCount: new Set([...groupPermissions, ...rolePermissions]).size,
          groupCount: groupPermissions.length,
          roleCount: rolePermissions.length,
          roleTotal,
          baselineIgnored:
            roleTotal > 0 && (workspace.tenantId === null || workspace.tenantId !== tenantId),
        });
      }
      return previews;
    },
  );
  protected readonly needsWorkspaceAssignments = computed(() => {
    const role = this.selectedRole();
    return Boolean(role && role.key !== 'manager' && role.key !== 'superadmin');
  });
  protected readonly canCreate = computed(() => this.auth.can('users:create'));
  protected readonly canAssignWorkspaces = computed(() =>
    this.auth.can('workspace-members:assign'),
  );
  protected readonly canDeactivate = computed(() => this.auth.can('users:deactivate'));
  protected readonly showTenantPicker = computed(() => {
    const role = this.selectedRole();
    return (
      this.auth.isSuperadmin() &&
      Boolean(role && !role.tenantId && role.key !== 'manager' && role.key !== 'superadmin')
    );
  });
  protected readonly showTenantName = computed(
    () => this.auth.isSuperadmin() && this.selectedRole()?.key === 'manager',
  );
  protected readonly showManagedWorkspaces = computed(
    () => this.auth.isSuperadmin() && this.selectedRole()?.key === 'manager',
  );

  constructor() {
    this.userForm.controls.roleId.valueChanges
      .pipe(takeUntilDestroyed())
      .subscribe(() => this.onRoleChange());
    void this.load();
  }

  protected async load(search = this.appliedSearch()): Promise<void> {
    this.loading.set(true);
    this.error.set('');
    this.appliedSearch.set(search);
    try {
      const [users, workspaces, roles, tenants] = await Promise.all([
        firstValueFrom(this.api.users(search || undefined)),
        firstValueFrom(this.api.workspaces()).catch(() => []),
        firstValueFrom(this.api.roles()).catch(() => []),
        firstValueFrom(this.api.tenants()).catch(() => []),
      ]);
      this.users.set(users);
      this.workspaces.set(workspaces);
      this.roles.set(roles);
      this.tenants.set(tenants);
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
    this.userForm.controls.active.enable({ emitEvent: false });
    const worker =
      this.roleOptions().find((role) => role.key === 'worker') ?? this.roleOptions()[0];
    this.userForm.reset({
      email: '',
      displayName: '',
      password: '',
      roleId: worker?.id ?? '',
      tenantId: this.auth.user()?.tenantId ?? '',
      tenantName: '',
      active: true,
    });
    this.selectedWorkspaceIds.set(new Set());
    this.selectedWorkspaceGroups.set(new Map());
    this.selectedManagedWorkspaceIds.set(new Set());
    this.dialogOpen.set(true);
  }

  protected openEdit(user: AdminUserRow): void {
    this.editingUser.set(user);
    this.formError.set('');
    const roleId =
      user.roleId ??
      this.roles().find(
        (role) =>
          role.key === user.globalRole && (role.tenantId ?? null) === (user.tenantId ?? null),
      )?.id ??
      this.roles().find((role) => role.key === user.globalRole && role.tenantId === null)?.id ??
      '';
    this.userForm.reset({
      email: user.email,
      displayName: user.displayName,
      password: '',
      roleId,
      tenantId: user.tenantId ?? '',
      tenantName: '',
      active: user.active,
    });
    if (this.canDeactivate()) {
      this.userForm.controls.active.enable({ emitEvent: false });
    } else {
      this.userForm.controls.active.disable({ emitEvent: false });
    }
    const memberships = user.workspaceMemberships ?? [];
    const selectedWorkspaceIds = new Set(
      memberships.length > 0
        ? memberships.map((membership) => membership.workspaceId)
        : (user.workspaceIds ?? []),
    );
    const selectedGroups = new Map<string, string>();
    for (const workspaceId of selectedWorkspaceIds) {
      const workspace = this.workspaces().find((candidate) => candidate.id === workspaceId);
      const membershipGroupId = memberships.find(
        (membership) => membership.workspaceId === workspaceId,
      )?.groupId;
      const savedGroup =
        workspace?.groups?.find((group) => group.id === membershipGroupId) ??
        (workspace ? this.defaultWorkspaceGroup(workspace) : undefined);
      if (savedGroup) {
        selectedGroups.set(workspaceId, savedGroup.id);
      } else if (membershipGroupId) {
        selectedGroups.set(workspaceId, membershipGroupId);
      }
    }
    this.selectedWorkspaceIds.set(selectedWorkspaceIds);
    this.selectedWorkspaceGroups.set(selectedGroups);
    this.selectedManagedWorkspaceIds.set(new Set(user.managedWorkspaceIds ?? []));
    this.dialogOpen.set(true);
  }

  protected onRoleChange(): void {
    const role = this.roles().find(
      (candidate) => candidate.id === this.userForm.controls.roleId.value,
    );
    if (role?.tenantId) {
      this.userForm.controls.tenantId.setValue(role.tenantId);
    } else if (!this.auth.isSuperadmin()) {
      this.userForm.controls.tenantId.setValue(this.auth.user()?.tenantId ?? '');
    }
  }

  protected async save(): Promise<void> {
    this.userForm.markAllAsTouched();
    this.formError.set('');
    const values = this.userForm.getRawValue();
    const editing = this.editingUser();
    const role = this.selectedRole();

    if (!editing && this.userForm.controls.email.invalid) {
      this.formError.set('A valid email is required.');
      return;
    }
    if (!values.displayName.trim() || values.displayName.trim().length < 2) {
      this.formError.set('Display name must be at least 2 characters.');
      return;
    }
    if (!role) {
      this.formError.set('Choose a role for this user.');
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

    let tenantId = values.tenantId;
    let assignments: { workspaceAssignments?: WorkspaceAssignment[] } = {};
    if (this.needsWorkspaceAssignments() && this.canAssignWorkspaces()) {
      const selectedWorkspaces = this.workspaces().filter((workspace) =>
        this.selectedWorkspaceIds().has(workspace.id),
      );
      if (selectedWorkspaces.length !== this.selectedWorkspaceIds().size) {
        this.formError.set('Some selected workspaces are unavailable. Reload and try again.');
        return;
      }

      const workspaceAssignments: WorkspaceAssignment[] = [];
      const missingGroups: string[] = [];
      for (const workspace of selectedWorkspaces) {
        const groupId = this.selectedWorkspaceGroups().get(workspace.id) ?? '';
        const hasGroup = (workspace.groups ?? []).some((group) => group.id === groupId);
        if (!groupId || !hasGroup) {
          missingGroups.push(workspace.name);
          continue;
        }
        workspaceAssignments.push({ workspaceId: workspace.id, groupId });
      }
      if (missingGroups.length > 0) {
        this.formError.set(`Choose a permission group for ${missingGroups.join(', ')}.`);
        return;
      }

      const workspaceTenantIds = new Set(
        selectedWorkspaces
          .map((workspace) => workspace.tenantId)
          .filter((workspaceTenantId): workspaceTenantId is string => workspaceTenantId !== null),
      );
      if (workspaceTenantIds.size > 1) {
        this.formError.set(
          'The selected workspaces belong to different tenants. Assign workspaces from one tenant at a time.',
        );
        return;
      }
      const workspaceTenantId = workspaceTenantIds.values().next().value ?? null;
      if (workspaceTenantId) {
        if (!tenantId) {
          if (this.auth.isSuperadmin()) {
            tenantId = workspaceTenantId;
            this.userForm.controls.tenantId.setValue(workspaceTenantId);
          }
        } else if (tenantId !== workspaceTenantId) {
          this.formError.set(
            'The selected workspace belongs to a different tenant than the one chosen for this user.',
          );
          return;
        }
      }

      assignments = { workspaceAssignments };
    }
    const managedAssignments = this.showManagedWorkspaces()
      ? { managedWorkspaceIds: [...this.selectedManagedWorkspaceIds()] }
      : {};
    const tenantFields = {
      tenantId: tenantId || null,
      ...(values.tenantName.trim() ? { tenantName: values.tenantName.trim() } : {}),
    };

    this.saving.set(true);
    try {
      if (editing) {
        const updated: User = await firstValueFrom(
          this.api.updateUser(editing.id, {
            displayName: values.displayName.trim(),
            roleId: values.roleId,
            ...(values.active !== editing.active ? { active: values.active } : {}),
            ...tenantFields,
            ...assignments,
            ...managedAssignments,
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
            roleId: values.roleId,
            ...tenantFields,
            ...assignments,
            ...managedAssignments,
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

  protected canEdit(user: AdminUserRow): boolean {
    if (!this.auth.can('users:update')) {
      return false;
    }
    return (
      this.auth.isSuperadmin() ||
      (user.globalRole !== 'manager' && user.globalRole !== 'superadmin')
    );
  }

  protected isWorkspaceSelected(workspaceId: string): boolean {
    return this.selectedWorkspaceIds().has(workspaceId);
  }

  protected isManagedWorkspaceSelected(workspaceId: string): boolean {
    return this.selectedManagedWorkspaceIds().has(workspaceId);
  }

  protected workspaceGroupOptions(workspaceId: string): readonly TuiSelectOption[] {
    return this.workspaceGroupOptionsById().get(workspaceId) ?? [];
  }

  protected selectedWorkspaceGroupId(workspaceId: string): string {
    return this.selectedWorkspaceGroups().get(workspaceId) ?? '';
  }

  protected setWorkspaceGroup(workspaceId: string, groupId: string): void {
    this.selectedWorkspaceGroups.update((current) => {
      const next = new Map(current);
      if (groupId) {
        next.set(workspaceId, groupId);
      } else {
        next.delete(workspaceId);
      }
      return next;
    });
  }

  protected toggleWorkspace(workspaceId: string, event: Event): void {
    const checked = (event.target as HTMLInputElement).checked;
    this.formError.set('');
    this.selectedWorkspaceIds.update((current) => {
      const next = new Set(current);
      if (checked) {
        next.add(workspaceId);
      } else {
        next.delete(workspaceId);
      }
      return next;
    });

    const workspace = this.workspaces().find((candidate) => candidate.id === workspaceId);
    if (!checked) {
      this.selectedWorkspaceGroups.update((current) => {
        const next = new Map(current);
        next.delete(workspaceId);
        return next;
      });
      return;
    }
    if (!workspace) {
      return;
    }

    this.selectedWorkspaceGroups.update((current) => {
      const next = new Map(current);
      if (!next.get(workspaceId)) {
        const defaultGroup = this.defaultWorkspaceGroup(workspace);
        if (defaultGroup) {
          next.set(workspaceId, defaultGroup.id);
        }
      }
      return next;
    });
    this.syncWorkspaceTenant();
  }

  protected toggleManagedWorkspace(workspaceId: string, event: Event): void {
    const checked = (event.target as HTMLInputElement).checked;
    this.selectedManagedWorkspaceIds.update((current) => {
      const next = new Set(current);
      if (checked) {
        next.add(workspaceId);
      } else {
        next.delete(workspaceId);
      }
      return next;
    });
  }

  private defaultWorkspaceGroup(workspace: AdminWorkspaceRow) {
    const groups = workspace.groups ?? [];
    const viewers = groups.find((group) => group.name.toLowerCase() === 'viewers');
    if (viewers) {
      return viewers;
    }
    const nonManager = groups.find((group) => group.name.toLowerCase() !== 'managers');
    return nonManager ?? groups[0];
  }

  private syncWorkspaceTenant(): void {
    const selectedWorkspaces = this.workspaces().filter((workspace) =>
      this.selectedWorkspaceIds().has(workspace.id),
    );
    const tenantIds = new Set(
      selectedWorkspaces
        .map((workspace) => workspace.tenantId)
        .filter((tenantId): tenantId is string => tenantId !== null),
    );
    if (tenantIds.size > 1) {
      this.formError.set(
        'The selected workspaces belong to different tenants. Assign workspaces from one tenant at a time.',
      );
      return;
    }
    if (!this.auth.isSuperadmin()) {
      return;
    }
    const workspaceTenantId = tenantIds.values().next().value ?? null;
    if (!workspaceTenantId) {
      return;
    }
    const tenantControl = this.userForm.controls.tenantId;
    if (!tenantControl.value) {
      tenantControl.setValue(workspaceTenantId);
    } else if (tenantControl.value !== workspaceTenantId) {
      this.formError.set(
        'The selected workspace belongs to a different tenant than the one chosen for this user.',
      );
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
