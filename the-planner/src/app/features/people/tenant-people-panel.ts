import { HttpErrorResponse } from '@angular/common/http';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  signal,
} from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { firstValueFrom } from 'rxjs';
import {
  Alert,
  Avatar,
  Badge,
  Button,
  Checkbox,
  Dialog,
  Field,
  FieldControl,
  Select,
  Spinner,
} from 'ui-lib';
import { ApiService } from '../../core/api.service';
import { AuthService } from '../../core/auth.service';
import { groupNameLabel } from '../../core/group-labels';
import type {
  CreateTenantUserInput,
  TenantDirectoryGroup,
  TenantDirectoryUser,
  TenantDirectoryWorkspace,
  TenantPeopleDirectory,
  TenantWorkspaceAssignment,
  UpdateTenantUserInput,
} from '../../core/models';
import { ToastService } from '../../core/toast.service';
import {
  canAssignTenantUserWorkspaces,
  canEditTenantUser,
  isPrivilegedTenantUser,
  isTenantPeopleMode,
  matchesTenantUserSearch,
} from './tenant-people-access';

type WorkspaceSelections = Record<string, string>;

@Component({
  selector: 'app-tenant-people-panel',
  imports: [
    ReactiveFormsModule,
    Alert,
    Avatar,
    Badge,
    Button,
    Checkbox,
    Dialog,
    Field,
    FieldControl,
    Select,
    Spinner,
  ],
  templateUrl: './tenant-people-panel.html',
  styleUrl: './tenant-people-panel.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TenantPeoplePanel {
  private readonly api = inject(ApiService);
  private readonly auth = inject(AuthService);
  private readonly toasts = inject(ToastService);

  protected readonly directory = signal<TenantPeopleDirectory | null>(null);
  protected readonly loading = signal(false);
  protected readonly error = signal('');
  protected readonly search = signal('');

  protected readonly tenantFallbackName = $localize`:@@tenantPeople.fallbackName:Tenant people`;
  protected readonly createHeading = $localize`:@@tenantPeople.createTitle:New user`;
  protected readonly editHeading = $localize`:@@tenantPeople.editTitle:Edit user`;

  protected readonly tenant = computed(() => this.directory()?.tenant ?? null);
  protected readonly users = computed(() => this.directory()?.users ?? []);
  protected readonly roles = computed(() => this.directory()?.roles ?? []);
  protected readonly workspaces = computed(() => this.directory()?.workspaces ?? []);
  protected readonly roleOptions = computed(() =>
    this.roles().map((role) => ({ value: role.id, label: role.name })),
  );
  protected readonly filteredUsers = computed(() => {
    const query = this.search();
    return this.users().filter((user) => matchesTenantUserSearch(user, query));
  });

  protected readonly currentUserId = computed(() => this.auth.user()?.id ?? null);
  protected readonly canCreateUser = computed(() => this.auth.can('users:create'));
  protected readonly canDeactivateUser = computed(() => this.auth.can('users:deactivate'));

  protected readonly createDialogOpen = signal(false);
  protected readonly creating = signal(false);
  protected readonly createError = signal('');

  protected readonly editDialogOpen = signal(false);
  protected readonly editTarget = signal<TenantDirectoryUser | null>(null);
  protected readonly savingEdit = signal(false);
  protected readonly editError = signal('');

  protected readonly workspaceDialogOpen = signal(false);
  protected readonly workspaceTarget = signal<TenantDirectoryUser | null>(null);
  protected readonly workspaceSelections = signal<WorkspaceSelections>({});
  protected readonly savingWorkspaces = signal(false);
  protected readonly workspaceError = signal('');

  protected readonly createForm = new FormGroup({
    email: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.email],
    }),
    displayName: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.minLength(2), Validators.maxLength(80)],
    }),
    password: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.minLength(8), Validators.maxLength(128)],
    }),
    roleId: new FormControl('', { nonNullable: true }),
  });

  protected readonly editForm = new FormGroup({
    displayName: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.minLength(2), Validators.maxLength(80)],
    }),
    roleId: new FormControl('', { nonNullable: true }),
    password: new FormControl('', {
      nonNullable: true,
      validators: [Validators.minLength(8), Validators.maxLength(128)],
    }),
    active: new FormControl(true, { nonNullable: true }),
  });

  constructor() {
    effect(() => {
      const user = this.auth.user();
      if (isTenantPeopleMode(user)) {
        void this.load();
      } else {
        this.directory.set(null);
      }
    });
  }

  protected async load(): Promise<void> {
    this.loading.set(true);
    this.error.set('');
    try {
      this.directory.set(await firstValueFrom(this.api.getTenantPeople()));
    } catch (error) {
      this.error.set(
        this.describeError(
          error,
          $localize`:@@tenantPeople.loadError:Could not load the tenant directory.`,
        ),
      );
    } finally {
      this.loading.set(false);
    }
  }

  protected tenantName(): string {
    return this.tenant()?.name ?? this.tenantFallbackName;
  }

  protected onSearch(event: Event): void {
    this.search.set((event.target as HTMLInputElement).value);
  }

  protected workspaceName(workspaceId: string): string {
    return (
      this.workspaces().find((workspace) => workspace.id === workspaceId)?.name ??
      $localize`:@@tenantPeople.unknownWorkspace:Workspace`
    );
  }

  protected membershipLabel(groupName: string | null): string {
    return groupNameLabel(groupName);
  }

  protected isPrivileged(user: TenantDirectoryUser): boolean {
    return isPrivilegedTenantUser(user);
  }

  protected canEdit(user: TenantDirectoryUser): boolean {
    return canEditTenantUser(
      this.currentUserId(),
      this.auth.permissions(),
      user,
      this.tenant()?.id ?? null,
    );
  }

  protected canAssignWorkspaces(user: TenantDirectoryUser): boolean {
    return canAssignTenantUserWorkspaces(
      this.currentUserId(),
      this.auth.permissions(),
      user,
      this.tenant()?.id ?? null,
    );
  }

  protected editActionLabel(displayName: string): string {
    return $localize`:@@tenantPeople.editAction:Edit ${displayName}`;
  }

  protected workspacesActionLabel(displayName: string): string {
    return $localize`:@@tenantPeople.workspacesAction:Workspace access for ${displayName}`;
  }

  /* Create */

  protected openCreate(): void {
    const preferredRole = this.roles().find((role) => role.key === 'worker') ?? this.roles()[0];
    this.createForm.reset({
      email: '',
      displayName: '',
      password: '',
      roleId: preferredRole?.id ?? '',
    });
    this.createError.set('');
    this.createDialogOpen.set(true);
  }

  protected createEmailError(): string {
    const control = this.createForm.controls.email;
    return control.invalid && control.touched
      ? $localize`:@@people.emailError:Enter a valid email.`
      : '';
  }

  protected createNameError(): string {
    const control = this.createForm.controls.displayName;
    return control.invalid && control.touched
      ? $localize`:@@tenantPeople.displayNameError:Give the user a display name.`
      : '';
  }

  protected createPasswordError(): string {
    const control = this.createForm.controls.password;
    return control.invalid && control.touched
      ? $localize`:@@tenantPeople.passwordError:Use at least 8 characters.`
      : '';
  }

  protected async submitCreate(): Promise<void> {
    this.createForm.markAllAsTouched();
    this.createError.set('');
    if (this.createForm.invalid || this.creating()) {
      return;
    }

    this.creating.set(true);
    try {
      const value = this.createForm.getRawValue();
      const input: CreateTenantUserInput = {
        email: value.email.trim(),
        displayName: value.displayName.trim(),
        password: value.password,
      };
      if (value.roleId) {
        input.roleId = value.roleId;
      }
      const created = await firstValueFrom(this.api.createTenantUser(input));
      this.createDialogOpen.set(false);
      await this.load();
      this.toasts.show(
        $localize`:@@tenantPeople.created:${created.displayName} was created.`,
        'success',
      );
    } catch (error) {
      this.createError.set(
        this.describeError(
          error,
          $localize`:@@tenantPeople.createError:Could not create the user.`,
        ),
      );
    } finally {
      this.creating.set(false);
    }
  }

  /* Edit */

  protected openEdit(user: TenantDirectoryUser): void {
    if (!this.canEdit(user)) {
      return;
    }
    this.editTarget.set(user);
    this.editForm.reset({
      displayName: user.displayName,
      roleId: user.roleId ?? '',
      password: '',
      active: user.active,
    });
    this.editError.set('');
    this.editDialogOpen.set(true);
  }

  protected editNameError(): string {
    const control = this.editForm.controls.displayName;
    return control.invalid && control.touched
      ? $localize`:@@tenantPeople.displayNameError:Give the user a display name.`
      : '';
  }

  protected editPasswordError(): string {
    const control = this.editForm.controls.password;
    return control.invalid && control.touched
      ? $localize`:@@tenantPeople.passwordError:Use at least 8 characters.`
      : '';
  }

  protected async submitEdit(): Promise<void> {
    const target = this.editTarget();
    this.editForm.markAllAsTouched();
    this.editError.set('');
    if (!target || this.editForm.invalid || this.savingEdit()) {
      return;
    }

    this.savingEdit.set(true);
    try {
      const value = this.editForm.getRawValue();
      const input: UpdateTenantUserInput = { displayName: value.displayName.trim() };
      if (value.roleId) {
        input.roleId = value.roleId;
      }
      if (value.password) {
        input.password = value.password;
      }
      if (this.canDeactivateUser()) {
        input.active = value.active;
      }
      await firstValueFrom(this.api.updateTenantUser(target.id, input));
      this.editDialogOpen.set(false);
      await this.load();
      this.toasts.show(
        $localize`:@@tenantPeople.updated:${target.displayName} was updated.`,
        'success',
      );
    } catch (error) {
      this.editError.set(
        this.describeError(
          error,
          $localize`:@@tenantPeople.updateError:Could not update the user.`,
        ),
      );
    } finally {
      this.savingEdit.set(false);
    }
  }

  /* Workspace access */

  protected openWorkspaces(user: TenantDirectoryUser): void {
    if (!this.canAssignWorkspaces(user)) {
      return;
    }
    const selections: WorkspaceSelections = {};
    for (const workspace of this.workspaces()) {
      if (workspace.ownerId === user.id) {
        const managersGroup = this.managersGroup(workspace);
        selections[workspace.id] = managersGroup?.id ?? '';
        continue;
      }
      const membership = user.workspaceMemberships.find(
        (entry) => entry.workspaceId === workspace.id,
      );
      if (membership) {
        selections[workspace.id] = membership.groupId;
      }
    }
    this.workspaceTarget.set(user);
    this.workspaceSelections.set(selections);
    this.workspaceError.set('');
    this.workspaceDialogOpen.set(true);
  }

  protected workspaceHeading(): string {
    const target = this.workspaceTarget();
    return target
      ? $localize`:@@tenantPeople.workspaceTitle:Workspace access for ${target.displayName}`
      : $localize`:@@tenantPeople.workspaceTitleFallback:Workspace access`;
  }

  protected workspaceSelection(workspaceId: string): string | null {
    return this.workspaceSelections()[workspaceId] ?? null;
  }

  protected isOwnerWorkspace(workspace: TenantDirectoryWorkspace): boolean {
    return workspace.ownerId === this.workspaceTarget()?.id;
  }

  protected workspaceGroupOptions(workspace: TenantDirectoryWorkspace) {
    return workspace.groups.map((group) => ({
      value: group.id,
      label: groupNameLabel(group.name),
    }));
  }

  protected workspaceGroupLabel(workspaceName: string): string {
    return $localize`:@@tenantPeople.workspaceGroupLabel:Permission group for ${workspaceName}`;
  }

  protected toggleWorkspace(workspace: TenantDirectoryWorkspace, checked: boolean): void {
    this.workspaceSelections.update((current) => {
      const next = { ...current };
      if (!checked) {
        delete next[workspace.id];
        return next;
      }
      const preferred = this.isOwnerWorkspace(workspace)
        ? this.managersGroup(workspace)
        : this.defaultGroup(workspace);
      next[workspace.id] = preferred?.id ?? '';
      return next;
    });
  }

  protected setWorkspaceGroup(workspaceId: string, groupId: string): void {
    this.workspaceSelections.update((current) => ({ ...current, [workspaceId]: groupId }));
  }

  protected async submitWorkspaces(): Promise<void> {
    const target = this.workspaceTarget();
    const directory = this.directory();
    this.workspaceError.set('');
    if (!target || !directory || this.savingWorkspaces()) {
      return;
    }

    const assignments: TenantWorkspaceAssignment[] = [];
    for (const [workspaceId, selectedGroupId] of Object.entries(this.workspaceSelections())) {
      const workspace = directory.workspaces.find((entry) => entry.id === workspaceId);
      if (!workspace) {
        continue;
      }
      const groupId =
        workspace.ownerId === target.id
          ? (this.managersGroup(workspace)?.id ?? '')
          : selectedGroupId;
      if (!groupId || !workspace.groups.some((group) => group.id === groupId)) {
        this.workspaceError.set(
          $localize`:@@tenantPeople.workspaceValidation:Choose a permission group for every selected workspace.`,
        );
        return;
      }
      assignments.push({ workspaceId, groupId });
    }

    this.savingWorkspaces.set(true);
    try {
      await firstValueFrom(
        this.api.setTenantUserWorkspaces(target.id, { workspaceAssignments: assignments }),
      );
      this.workspaceDialogOpen.set(false);
      await this.load();
      this.toasts.show(
        $localize`:@@tenantPeople.workspacesUpdated:Workspace access updated.`,
        'success',
      );
    } catch (error) {
      this.workspaceError.set(
        this.describeError(
          error,
          $localize`:@@tenantPeople.workspacesError:Could not update workspace access.`,
        ),
      );
    } finally {
      this.savingWorkspaces.set(false);
    }
  }

  private managersGroup(workspace: TenantDirectoryWorkspace): TenantDirectoryGroup | null {
    return (
      workspace.groups.find((group) => group.name.toLowerCase() === 'managers') ??
      workspace.groups.find((group) => group.system) ??
      workspace.groups[0] ??
      null
    );
  }

  private defaultGroup(workspace: TenantDirectoryWorkspace): TenantDirectoryGroup | null {
    return (
      workspace.groups.find((group) => group.name.toLowerCase() === 'viewers') ??
      workspace.groups.find((group) => group.system) ??
      workspace.groups[0] ??
      null
    );
  }

  private describeError(error: unknown, fallback: string): string {
    if (error instanceof HttpErrorResponse) {
      const message = (error.error as { message?: string | string[] } | null)?.message;
      if (Array.isArray(message)) {
        return message.join(' ');
      }
      if (typeof message === 'string') {
        return message;
      }
    }
    return fallback;
  }
}
