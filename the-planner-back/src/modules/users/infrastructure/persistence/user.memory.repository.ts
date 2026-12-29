import { Injectable } from '@nestjs/common';
import type { UserRepositoryPort } from '../../domain/user.repository.port.js';
import type { User } from '../../domain/user.js';
import { fromUserDocument, toUserDocument, type UserDocument } from './user.mapper.js';

@Injectable()
export class InMemoryUserRepository implements UserRepositoryPort {
  private readonly users = new Map<string, UserDocument>();

  async findById(id: string): Promise<User | null> {
    const doc = this.users.get(id);
    return doc ? fromUserDocument(doc) : null;
  }

  async findByEmail(email: string): Promise<User | null> {
    const normalized = email.toLowerCase().trim();
    for (const doc of this.users.values()) {
      if (doc.email === normalized) {
        return fromUserDocument(doc);
      }
    }
    return null;
  }

  async findAll(search?: string): Promise<User[]> {
    const term = search?.toLowerCase().trim();
    return [...this.users.values()]
      .filter(
        (doc) =>
          !term ||
          doc.email.includes(term) ||
          doc.displayName.toLowerCase().includes(term),
      )
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
      .map(fromUserDocument);
  }

  async save(user: User): Promise<void> {
    this.users.set(user.id, toUserDocument(user));
  }

  async count(): Promise<number> {
    return this.users.size;
  }
}
