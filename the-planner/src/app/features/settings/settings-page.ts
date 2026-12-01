import { ChangeDetectionStrategy, Component, effect, inject, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { firstValueFrom } from 'rxjs';
import { Alert, Badge, Button, Field, FieldControl, Select } from 'ui-lib';
import { ApiService } from '../../core/api.service';
import { groupNameLabel } from '../../core/group-labels';
import type { SocialAccount, SocialPlatform } from '../../core/models';
import { ToastService } from '../../core/toast.service';
import { WorkspaceStore } from '../../core/workspace.store';
import { PLATFORM_LABELS, formatDateTime } from '../posts/post-utils';

@Component({
  selector: 'app-settings-page',
  imports: [ReactiveFormsModule, Alert, Badge, Button, Field, FieldControl, Select],
  templateUrl: './settings-page.html',
  styleUrl: './settings-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SettingsPage {
  private readonly api = inject(ApiService);
  protected readonly store = inject(WorkspaceStore);
  private readonly toasts = inject(ToastService);

  protected readonly savingWorkspace = signal(false);
  protected readonly workspaceError = signal('');
  protected readonly savingAccount = signal(false);
  protected readonly accountError = signal('');
  protected readonly disconnecting = signal<string | null>(null);
  protected readonly platformLabels = PLATFORM_LABELS;
  protected readonly platformOptions = [
    { value: 'instagram', label: 'Instagram', icon: 'bi-instagram' },
    { value: 'tiktok', label: 'TikTok', icon: 'bi-tiktok' },
  ];
  protected readonly superAdminLabel = $localize`:@@settings.superAdmin:Super admin`;
  protected readonly formatDateTime = formatDateTime;
  protected readonly groupNameLabel = groupNameLabel;

  protected readonly workspaceForm = new FormGroup({
    name: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.minLength(2)],
    }),
    description: new FormControl('', { nonNullable: true }),
  });

  protected readonly accountForm = new FormGroup({
    platform: new FormControl<SocialPlatform>('instagram', { nonNullable: true }),
    handle: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    displayName: new FormControl('', { nonNullable: true }),
    externalAccountId: new FormControl('', { nonNullable: true }),
    accessToken: new FormControl('', { nonNullable: true }),
  });

  constructor() {
    effect(() => {
      const current = this.store.current();
      if (current) {
        this.workspaceForm.reset({
          name: current.workspace.name,
          description: current.workspace.description,
        });
      }
    });

    effect(() => {
      const id = this.store.currentId();
      if (id) {
        void this.store.loadWorkspaceData();
      }
    });
  }

  protected get canManageWorkspace(): boolean {
    return this.store.has('workspace:manage');
  }

  protected get canManageSocial(): boolean {
    return this.store.has('social:manage');
  }

  protected async saveWorkspace(): Promise<void> {
    const workspaceId = this.store.currentId();
    this.workspaceForm.markAllAsTouched();
    this.workspaceError.set('');
    if (!workspaceId || this.workspaceForm.invalid || this.savingWorkspace()) {
      return;
    }
    this.savingWorkspace.set(true);
    try {
      const { name, description } = this.workspaceForm.getRawValue();
      await firstValueFrom(this.api.updateWorkspace(workspaceId, { name, description }));
      await this.store.refreshWorkspaces();
      this.toasts.show($localize`:@@settings.saved:Workspace settings saved.`, 'success');
    } catch (error) {
      this.workspaceError.set(this.describeError(error));
    } finally {
      this.savingWorkspace.set(false);
    }
  }

  protected async connectAccount(): Promise<void> {
    const workspaceId = this.store.currentId();
    this.accountForm.markAllAsTouched();
    this.accountError.set('');
    if (!workspaceId || this.accountForm.invalid || this.savingAccount()) {
      return;
    }
    this.savingAccount.set(true);
    try {
      const values = this.accountForm.getRawValue();
      await firstValueFrom(
        this.api.connectAccount(workspaceId, {
          platform: values.platform,
          handle: values.handle,
          displayName: values.displayName || undefined,
          externalAccountId: values.externalAccountId || undefined,
          accessToken: values.accessToken || undefined,
        }),
      );
      await this.store.loadWorkspaceData();
      this.accountForm.reset({
        platform: 'instagram',
        handle: '',
        displayName: '',
        externalAccountId: '',
        accessToken: '',
      });
      this.toasts.show($localize`:@@settings.accountLinked:Social account linked.`, 'success');
    } catch (error) {
      this.accountError.set(this.describeError(error));
    } finally {
      this.savingAccount.set(false);
    }
  }

  protected async disconnectAccount(account: SocialAccount): Promise<void> {
    const workspaceId = this.store.currentId();
    if (
      !workspaceId ||
      !window.confirm(
        $localize`:@@settings.disconnectConfirm:Disconnect @${account.handle} from this workspace?`,
      )
    ) {
      return;
    }
    this.disconnecting.set(account.id);
    try {
      await firstValueFrom(this.api.disconnectAccount(workspaceId, account.id));
      await this.store.loadWorkspaceData();
      this.toasts.show(
        $localize`:@@settings.accountDisconnected:@${account.handle} disconnected.`,
        'success',
      );
    } catch (error) {
      this.toasts.show(this.describeError(error), 'error');
    } finally {
      this.disconnecting.set(null);
    }
  }

  protected statusTone(account: SocialAccount) {
    return account.status === 'connected'
      ? ('accent' as const)
      : account.status === 'error'
        ? ('natural2' as const)
        : ('surface' as const);
  }

  protected accountStatusLabel(account: SocialAccount): string {
    switch (account.status) {
      case 'connected':
        return $localize`:@@settings.connected:connected`;
      case 'error':
        return $localize`:@@settings.error:error`;
      default:
        return $localize`:@@settings.disconnected:disconnected`;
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
    return $localize`:@@settings.actionError:That action could not be completed.`;
  }
}
