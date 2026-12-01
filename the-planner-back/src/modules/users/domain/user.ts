export type GlobalRole = 'superadmin' | 'user';

export interface UserProps {
  id: string;
  email: string;
  displayName: string;
  passwordHash: string;
  globalRole: GlobalRole;
  active: boolean;
  avatarUrl: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export class User {
  id: string;
  email: string;
  displayName: string;
  passwordHash: string;
  globalRole: GlobalRole;
  active: boolean;
  avatarUrl: string | null;
  createdAt: Date;
  updatedAt: Date;

  constructor(props: UserProps) {
    this.id = props.id;
    this.email = props.email;
    this.displayName = props.displayName;
    this.passwordHash = props.passwordHash;
    this.globalRole = props.globalRole;
    this.active = props.active;
    this.avatarUrl = props.avatarUrl;
    this.createdAt = props.createdAt;
    this.updatedAt = props.updatedAt;
  }

  get isSuperadmin(): boolean {
    return this.globalRole === 'superadmin' && this.active;
  }

  rename(displayName: string, at = new Date()): void {
    this.displayName = displayName.trim();
    this.updatedAt = at;
  }

  setAvatar(url: string | null, at = new Date()): void {
    this.avatarUrl = url;
    this.updatedAt = at;
  }

  setGlobalRole(role: GlobalRole, at = new Date()): void {
    this.globalRole = role;
    this.updatedAt = at;
  }

  setActive(active: boolean, at = new Date()): void {
    this.active = active;
    this.updatedAt = at;
  }

  setPasswordHash(hash: string, at = new Date()): void {
    this.passwordHash = hash;
    this.updatedAt = at;
  }

  toPublic() {
    return {
      id: this.id,
      email: this.email,
      displayName: this.displayName,
      globalRole: this.globalRole,
      active: this.active,
      avatarUrl: this.avatarUrl,
      createdAt: this.createdAt,
      updatedAt: this.updatedAt,
    };
  }
}
