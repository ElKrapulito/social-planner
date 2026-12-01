import type { Membership } from '../../domain/workspace.js';
import { Workspace } from '../../domain/workspace.js';

export interface WorkspaceDocument {
  _id: string;
  name: string;
  slug: string;
  description: string;
  ownerId: string;
  memberships: Membership[];
  createdAt: Date;
  updatedAt: Date;
}

export const toWorkspaceDocument = (workspace: Workspace): WorkspaceDocument => ({
  _id: workspace.id,
  name: workspace.name,
  slug: workspace.slug,
  description: workspace.description,
  ownerId: workspace.ownerId,
  memberships: workspace.memberships.map((membership) => ({
    userId: membership.userId,
    groupId: membership.groupId,
    addedAt: membership.addedAt,
    addedBy: membership.addedBy,
  })),
  createdAt: workspace.createdAt,
  updatedAt: workspace.updatedAt,
});

export const fromWorkspaceDocument = (doc: WorkspaceDocument): Workspace =>
  new Workspace({
    id: String(doc._id),
    name: doc.name,
    slug: doc.slug,
    description: doc.description,
    ownerId: doc.ownerId,
    memberships: doc.memberships ?? [],
    createdAt: new Date(doc.createdAt),
    updatedAt: new Date(doc.updatedAt),
  });
