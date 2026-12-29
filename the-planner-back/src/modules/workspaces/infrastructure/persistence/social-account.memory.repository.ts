import { Injectable } from '@nestjs/common';
import type { SocialAccountRepositoryPort } from '../../domain/social-account.repository.port.js';
import type { SocialAccount } from '../../domain/social-account.js';
import {
  fromSocialAccountDocument,
  toSocialAccountDocument,
  type SocialAccountDocument,
} from './social-account.mapper.js';

@Injectable()
export class InMemorySocialAccountRepository implements SocialAccountRepositoryPort {
  private readonly accounts = new Map<string, SocialAccountDocument>();

  async findById(id: string): Promise<SocialAccount | null> {
    const doc = this.accounts.get(id);
    return doc ? fromSocialAccountDocument(doc) : null;
  }

  async findByWorkspace(workspaceId: string): Promise<SocialAccount[]> {
    return [...this.accounts.values()]
      .filter((doc) => doc.workspaceId === workspaceId)
      .sort((a, b) => a.platform.localeCompare(b.platform) || a.handle.localeCompare(b.handle))
      .map(fromSocialAccountDocument);
  }

  async save(account: SocialAccount): Promise<void> {
    this.accounts.set(account.id, toSocialAccountDocument(account));
  }

  async delete(id: string): Promise<void> {
    this.accounts.delete(id);
  }

  async countByWorkspace(workspaceId: string): Promise<number> {
    return [...this.accounts.values()].filter((doc) => doc.workspaceId === workspaceId).length;
  }
}
