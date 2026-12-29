import { Injectable, computed, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { ApiService } from './api.service';
import { WORKSPACE_KEY } from './constants';
import type {
  MetricsOverview,
  Permission,
  PermissionGroup,
  SocialAccount,
  WorkspaceContext,
} from './models';

@Injectable({ providedIn: 'root' })
export class WorkspaceStore {
  private readonly api = inject(ApiService);

  readonly workspaces = signal<WorkspaceContext[]>([]);
  readonly currentId = signal<string | null>(localStorage.getItem(WORKSPACE_KEY));
  readonly groups = signal<PermissionGroup[]>([]);
  readonly accounts = signal<SocialAccount[]>([]);
  readonly metrics = signal<MetricsOverview | null>(null);
  readonly loading = signal(false);
  readonly loaded = signal(false);

  private loadPromise: Promise<void> | null = null;

  readonly current = computed(() => {
    const id = this.currentId();
    return this.workspaces().find((entry) => entry.workspace.id === id) ?? null;
  });

  readonly permissions = computed<Permission[]>(() => this.current()?.permissions ?? []);

  has(permission: Permission): boolean {
    return this.current()?.isSuperadmin === true || this.permissions().includes(permission);
  }

  async load(options: { silent?: boolean } = {}): Promise<void> {
    if (!this.loadPromise) {
      this.loadPromise = this.fetchWorkspaces(options.silent === true).finally(() => {
        this.loadPromise = null;
      });
    }
    return this.loadPromise;
  }

  /** Loads the workspace list once, sharing any request already in flight. */
  async ensureLoaded(): Promise<void> {
    if (this.loaded()) {
      return;
    }
    await this.load();
  }

  private async fetchWorkspaces(silent: boolean): Promise<void> {
    if (!silent) {
      this.loading.set(true);
    }
    try {
      const workspaces = await firstValueFrom(this.api.listWorkspaces());
      this.workspaces.set(workspaces);
      const stored = this.currentId();
      const exists = workspaces.some((entry) => entry.workspace.id === stored);
      const preferred =
        workspaces.find((entry) => entry.group?.name === 'Managers')?.workspace.id ??
        workspaces.find((entry) => entry.isManager)?.workspace.id ??
        workspaces[0]?.workspace.id ??
        null;
      const id = exists ? stored : preferred;
      this.currentId.set(id);
      if (id) {
        localStorage.setItem(WORKSPACE_KEY, id);
      }
      await this.loadWorkspaceData();
      this.loaded.set(true);
    } finally {
      if (!silent) {
        this.loading.set(false);
      }
    }
  }

  async select(workspaceId: string): Promise<void> {
    this.currentId.set(workspaceId);
    localStorage.setItem(WORKSPACE_KEY, workspaceId);
    await this.loadWorkspaceData();
  }

  async refreshWorkspaces(): Promise<void> {
    const workspaces = await firstValueFrom(this.api.listWorkspaces());
    this.workspaces.set(workspaces);
  }

  async loadWorkspaceData(): Promise<void> {
    const id = this.currentId();
    if (!id) {
      this.groups.set([]);
      this.accounts.set([]);
      this.metrics.set(null);
      return;
    }

    const [groups, accounts, metrics] = await Promise.all([
      firstValueFrom(this.api.listGroups(id)).catch(() => []),
      firstValueFrom(this.api.listAccounts(id)).catch(() => []),
      firstValueFrom(this.api.metricsOverview(id)).catch(() => null),
    ]);
    this.groups.set(groups);
    this.accounts.set(accounts);
    this.metrics.set(metrics);
  }
}
