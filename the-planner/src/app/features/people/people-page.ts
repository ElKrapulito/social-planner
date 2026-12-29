import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  signal,
} from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { firstValueFrom } from 'rxjs';
import { Alert, Avatar, Badge, Button, Dialog, Field, FieldControl, Select, Spinner } from 'ui-lib';
import { ApiService } from '../../core/api.service';
import { AuthService } from '../../core/auth.service';
import {
  groupDescriptionLabel,
  groupDisplayName as translateGroupDisplayName,
  groupNameLabel as translateGroupName,
} from '../../core/group-labels';
import type { MemberView, Permission, PermissionGroup, WorkspaceManager } from '../../core/models';
import { PERMISSION_GROUPS, PERMISSION_OPTIONS, permissionLabel } from '../../core/permissions';
import { ToastService } from '../../core/toast.service';
import { WorkspaceStore } from '../../core/workspace.store';
import { TenantPeoplePanel } from './tenant-people-panel';
import { isTenantPeopleMode } from './tenant-people-access';

@Component({
  selector: 'app-people-page',
  imports: [
    ReactiveFormsModule,
    Alert,
    Avatar,
    Badge,
    Button,
    Dialog,
    Field,
    FieldControl,
    Select,
    Spinner,
    TenantPeoplePanel,
  ],
  templateUrl: './people-page.html',
  styleUrl: './people-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PeoplePage {
  private readonly api = inject(ApiService);
  private readonly auth = inject(AuthService);
  protected readonly store = inject(WorkspaceStore);
  private readonly toasts = inject(ToastService);

  protected readonly members = signal<MemberView[]>([]);
  protected readonly managers = signal<WorkspaceManager[]>([]);
  protected readonly groups = signal<PermissionGroup[]>([]);
  protected readonly groupOptions = computed(() =>
    this.groups().map((group) => ({ value: group.id, label: this.groupDisplayName(group) })),
  );
  protected readonly loading = signal(false);
  protected readonly error = signal('');
  protected readonly adding = signal(false);
  protected readonly addError = signal('');
  protected readonly busyMember = signal<string | null>(null);

  protected readonly groupDialogOpen = signal(false);
  protected readonly editingGroup = signal<PermissionGroup | null>(null);
  protected readonly savingGroup = signal(false);
  protected readonly groupError = signal('');
  protected readonly groupPermissions = signal<Permission[]>([]);

  protected readonly accessDialogOpen = signal(false);
  protected readonly accessMember = signal<MemberView | null>(null);

  protected readonly canManageMembers = computed(() => this.store.has('members:manage'));
  protected readonly canManageRoles = computed(() => this.store.has('roles:manage'));
  protected readonly tenantMode = computed(() => isTenantPeopleMode(this.auth.user()));
  protected readonly permissionGroups = PERMISSION_GROUPS;

  protected readonly addForm = new FormGroup({
    email: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.email],
    }),
    groupId: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
  });

  protected readonly groupForm = new FormGroup({
    name: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.minLength(2)],
    }),
    description: new FormControl('', { nonNullable: true }),
  });

  constructor() {
    effect(() => {
      const id = this.store.currentId();
      this.tenantMode();
      if (id) {
        void this.load(id);
      }
    });
  }

  protected async load(workspaceId = this.store.currentId()): Promise<void> {
    if (!workspaceId) {
      return;
    }
    this.loading.set(true);
    this.error.set('');
    try {
      const [members, managers, groups] = await Promise.all([
        this.tenantMode()
          ? Promise.resolve<MemberView[]>([])
          : firstValueFrom(this.api.listMembers(workspaceId)),
        this.tenantMode()
          ? Promise.resolve<WorkspaceManager[]>([])
          : firstValueFrom(this.api.listManagers(workspaceId)),
        firstValueFrom(this.api.listGroups(workspaceId)),
      ]);
      this.members.set(members);
      this.managers.set(managers);
      this.groups.set(groups);
      const currentGroup = this.addForm.controls.groupId.value;
      if (!currentGroup || !groups.some((group) => group.id === currentGroup)) {
        const preferred = groups.find((group) => group.name === 'Creators') ?? groups[0];
        this.addForm.controls.groupId.setValue(preferred?.id ?? '');
      }
    } catch (error) {
      this.error.set(this.describeError(error));
    } finally {
      this.loading.set(false);
    }
  }

  protected async addMember(): Promise<void> {
    const workspaceId = this.store.currentId();
    this.addForm.markAllAsTouched();
    this.addError.set('');
    if (!workspaceId || this.addForm.invalid || this.adding()) {
      return;
    }
    this.adding.set(true);
    try {
      const { email, groupId } = this.addForm.getRawValue();
      const member = await firstValueFrom(this.api.addMember(workspaceId, { email, groupId }));
      this.members.update((members) => [...members, member]);
      this.addForm.controls.email.reset('');
      this.toasts.show(
        $localize`:@@people.joined:${member.user.displayName} joined the workspace.`,
        'success',
      );
    } catch (error) {
      this.addError.set(this.describeError(error));
    } finally {
      this.adding.set(false);
    }
  }

  protected async changeMemberGroup(member: MemberView, groupId: string): Promise<void> {
    const workspaceId = this.store.currentId();
    if (!workspaceId || groupId === member.groupId) {
      return;
    }
    this.busyMember.set(member.user.id);
    try {
      await firstValueFrom(this.api.setMemberGroup(workspaceId, member.user.id, groupId));
      await this.load(workspaceId);
      this.toasts.show(
        $localize`:@@people.movedGroup:${member.user.displayName} moved to the new group.`,
        'success',
      );
    } catch (error) {
      this.toasts.show(this.describeError(error), 'error');
      await this.load(workspaceId);
    } finally {
      this.busyMember.set(null);
    }
  }

  protected async removeMember(member: MemberView): Promise<void> {
    const workspaceId = this.store.currentId();
    if (
      !workspaceId ||
      !window.confirm(
        $localize`:@@people.removeConfirm:Remove ${member.user.displayName} from this workspace?`,
      )
    ) {
      return;
    }
    this.busyMember.set(member.user.id);
    try {
      await firstValueFrom(this.api.removeMember(workspaceId, member.user.id));
      this.members.update((members) => members.filter((entry) => entry.user.id !== member.user.id));
      this.toasts.show(
        $localize`:@@people.removed:${member.user.displayName} was removed.`,
        'success',
      );
    } catch (error) {
      this.toasts.show(this.describeError(error), 'error');
    } finally {
      this.busyMember.set(null);
    }
  }

  protected openAccess(member: MemberView): void {
    this.accessMember.set(member);
    this.accessDialogOpen.set(true);
  }

  protected accessHeading(): string {
    const member = this.accessMember();
    return member
      ? $localize`:@@people.accessTitle:Access for ${member.user.displayName}`
      : $localize`:@@people.accessTitleFallback:Workspace access`;
  }

  protected accessActionLabel(displayName: string): string {
    return $localize`:@@people.accessAction:Access for ${displayName}`;
  }

  protected effectiveLabel(member: MemberView): string {
    return $localize`:@@people.effectiveCount:${member.effectivePermissions.length} effective`;
  }

  protected roleGrantLabel(member: MemberView): string {
    return $localize`:@@people.roleGrantCount:+${member.roleGrantedPermissions.length} via role`;
  }

  protected platformRoleLabel(role: string): string {
    switch (role) {
      case 'superadmin':
        return $localize`:@@people.platformRoleSuperadmin:Super admin`;
      case 'manager':
        return $localize`:@@people.platformRoleManager:Manager`;
      case 'worker':
        return $localize`:@@people.platformRoleWorker:Worker`;
      default:
        return role;
    }
  }

  protected openCreateGroup(): void {
    this.editingGroup.set(null);
    this.groupForm.reset({ name: '', description: '' });
    this.groupPermissions.set(['posts:view', 'analytics:view']);
    this.groupError.set('');
    this.groupDialogOpen.set(true);
  }

  protected openEditGroup(group: PermissionGroup): void {
    this.editingGroup.set(group);
    this.groupForm.reset({ name: group.name, description: group.description });
    this.groupPermissions.set([...group.permissions]);
    this.groupError.set('');
    this.groupDialogOpen.set(true);
  }

  protected togglePermission(permission: Permission): void {
    this.groupPermissions.update((permissions) =>
      permissions.includes(permission)
        ? permissions.filter((entry) => entry !== permission)
        : [...permissions, permission],
    );
  }

  protected isLocked(group: PermissionGroup): boolean {
    return group.system && group.name === 'Managers';
  }

  protected optionsFor(groupName: string) {
    return PERMISSION_OPTIONS.filter((option) => option.group === groupName);
  }

  protected previewPermissions(group: PermissionGroup): Permission[] {
    return group.permissions.slice(0, 7);
  }

  protected label(permission: Permission): string {
    return permissionLabel(permission);
  }

  protected permissionGroupLabel(displayName: string): string {
    return $localize`:@@people.permissionGroupFor:Permission group for ${displayName}`;
  }

  protected groupNameLabel(name: string | null): string {
    return translateGroupName(name);
  }

  protected groupDisplayName(group: PermissionGroup): string {
    return translateGroupDisplayName(group);
  }

  protected groupDescription(group: PermissionGroup): string {
    return groupDescriptionLabel(group);
  }

  protected groupDialogHeading(): string {
    return this.editingGroup()
      ? $localize`:@@people.editGroupTitle:Edit permission group`
      : $localize`:@@people.newGroupTitle:New permission group`;
  }

  protected groupSaveLabel(): string {
    return this.editingGroup()
      ? $localize`:@@people.saveGroup:Save group`
      : $localize`:@@people.createGroup:Create group`;
  }

  protected addEmailError(): string {
    return this.addForm.controls.email.invalid && this.addForm.controls.email.touched
      ? $localize`:@@people.emailError:Enter a valid email.`
      : '';
  }

  protected groupNameError(): string {
    return this.groupForm.controls.name.invalid && this.groupForm.controls.name.touched
      ? $localize`:@@people.groupNameError:Give the group a name.`
      : '';
  }

  protected async saveGroup(): Promise<void> {
    const workspaceId = this.store.currentId();
    this.groupForm.markAllAsTouched();
    this.groupError.set('');
    if (!workspaceId || this.groupForm.invalid || this.savingGroup()) {
      return;
    }
    this.savingGroup.set(true);
    try {
      const { name, description } = this.groupForm.getRawValue();
      const editing = this.editingGroup();
      if (editing) {
        await firstValueFrom(
          this.api.updateGroup(workspaceId, editing.id, {
            name,
            description,
            permissions: this.groupPermissions(),
          }),
        );
        this.toasts.show($localize`:@@people.groupUpdated:Permission group updated.`, 'success');
      } else {
        await firstValueFrom(
          this.api.createGroup(workspaceId, {
            name,
            description,
            permissions: this.groupPermissions(),
          }),
        );
        this.toasts.show($localize`:@@people.groupCreated:Permission group created.`, 'success');
      }
      this.groupDialogOpen.set(false);
      await this.load(workspaceId);
      await this.store.loadWorkspaceData();
    } catch (error) {
      this.groupError.set(this.describeError(error));
    } finally {
      this.savingGroup.set(false);
    }
  }

  protected async deleteGroup(group: PermissionGroup): Promise<void> {
    const workspaceId = this.store.currentId();
    if (
      !workspaceId ||
      !window.confirm(
        $localize`:@@people.deleteGroupConfirm:Delete the “${group.name}” permission group?`,
      )
    ) {
      return;
    }
    try {
      await firstValueFrom(this.api.deleteGroup(workspaceId, group.id));
      this.groups.update((groups) => groups.filter((entry) => entry.id !== group.id));
      this.toasts.show($localize`:@@people.groupDeleted:Permission group deleted.`, 'success');
      await this.load(workspaceId);
    } catch (error) {
      this.toasts.show(this.describeError(error), 'error');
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
    return $localize`:@@people.actionError:That action could not be completed.`;
  }
}
