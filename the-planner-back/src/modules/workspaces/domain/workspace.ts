import { conflict, notFound } from '../../../shared/domain/errors.js';
import { newId } from '../../../shared/domain/id.js';

export interface Membership {
  userId: string;
  groupId: string;
  addedAt: Date;
  addedBy: string;
}

export interface WorkspaceProps {
  id: string;
  tenantId: string | null;
  name: string;
  slug: string;
  description: string;
  ownerId: string;
  memberships: Membership[];
  managerIds: string[];
  createdAt: Date;
  updatedAt: Date;
}

export const slugify = (value: string): string =>
  value
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^\w\s-]/g, '')
    .trim()
    .replace(/[\s_]+/g, '-')
    .replace(/-+/g, '-')
    .slice(0, 48) || 'workspace';

export class Workspace {
  id: string;
  tenantId: string | null;
  name: string;
  slug: string;
  description: string;
  ownerId: string;
  memberships: Membership[];
  managerIds: string[];
  createdAt: Date;
  updatedAt: Date;

  constructor(props: WorkspaceProps) {
    this.id = props.id;
    this.tenantId = props.tenantId ?? null;
    this.name = props.name;
    this.slug = props.slug;
    this.description = props.description;
    this.ownerId = props.ownerId;
    this.memberships = props.memberships.map((membership) => ({
      ...membership,
      addedAt: new Date(membership.addedAt),
    }));
    this.managerIds = [...new Set(props.managerIds ?? [])];
    this.createdAt = props.createdAt;
    this.updatedAt = props.updatedAt;
  }

  membershipFor(userId: string): Membership | null {
    return (
      this.memberships.find((membership) => membership.userId === userId) ??
      null
    );
  }

  isOwner(userId: string): boolean {
    return this.ownerId === userId;
  }

  isManager(userId: string): boolean {
    return this.isOwner(userId) || this.managerIds.includes(userId);
  }

  addManager(userId: string, at = new Date()): void {
    if (this.isOwner(userId) || this.managerIds.includes(userId)) {
      return;
    }
    this.managerIds.push(userId);
    this.updatedAt = at;
  }

  removeManager(userId: string, at = new Date()): void {
    if (this.isOwner(userId)) {
      throw conflict('The workspace owner is always a manager.');
    }
    const before = this.managerIds.length;
    this.managerIds = this.managerIds.filter(
      (managerId) => managerId !== userId,
    );
    if (this.managerIds.length === before) {
      throw notFound('Workspace manager');
    }
    this.updatedAt = at;
  }

  addMember(
    userId: string,
    groupId: string,
    addedBy: string,
    at = new Date(),
  ): Membership {
    if (this.membershipFor(userId)) {
      throw conflict('That person is already a member of this workspace.');
    }
    const membership = { userId, groupId, addedAt: at, addedBy };
    this.memberships.push(membership);
    this.updatedAt = at;
    return membership;
  }

  setMemberGroup(userId: string, groupId: string, at = new Date()): void {
    const membership = this.membershipFor(userId);
    if (!membership) {
      throw notFound('Member');
    }
    membership.groupId = groupId;
    this.updatedAt = at;
  }

  removeMember(userId: string, at = new Date()): void {
    if (userId === this.ownerId) {
      throw conflict('The workspace owner cannot be removed.');
    }
    const before = this.memberships.length;
    this.memberships = this.memberships.filter(
      (membership) => membership.userId !== userId,
    );
    if (this.memberships.length === before) {
      throw notFound('Member');
    }
    this.updatedAt = at;
  }

  rename(name: string, at = new Date()): void {
    this.name = name.trim();
    this.updatedAt = at;
  }

  setDescription(description: string, at = new Date()): void {
    this.description = description.trim();
    this.updatedAt = at;
  }

  static create(input: {
    name: string;
    description?: string;
    ownerId: string;
    ownerGroupId: string;
    tenantId?: string | null;
  }): Workspace {
    const now = new Date();
    const slug = `${slugify(input.name)}-${newId().slice(0, 6)}`;
    return new Workspace({
      id: newId(),
      tenantId: input.tenantId ?? null,
      name: input.name.trim(),
      slug,
      description: input.description?.trim() ?? '',
      ownerId: input.ownerId,
      memberships: [
        {
          userId: input.ownerId,
          groupId: input.ownerGroupId,
          addedAt: now,
          addedBy: input.ownerId,
        },
      ],
      managerIds: [],
      createdAt: now,
      updatedAt: now,
    });
  }
}
