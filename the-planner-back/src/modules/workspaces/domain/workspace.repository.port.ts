import type { Workspace } from './workspace.js';

export const WORKSPACE_REPOSITORY = Symbol('WORKSPACE_REPOSITORY');

export interface WorkspaceRepositoryPort {
  findById(id: string): Promise<Workspace | null>;
  findAll(): Promise<Workspace[]>;
  findForUser(userId: string): Promise<Workspace[]>;
  save(workspace: Workspace): Promise<void>;
  count(): Promise<number>;
}
