import { Injectable } from '@nestjs/common';
import type { PostFilters, PostRepositoryPort } from '../../domain/post.repository.port.js';
import type { Post } from '../../domain/post.js';
import { fromPostDocument, toPostDocument, type PostDocument } from './post.mapper.js';

@Injectable()
export class InMemoryPostRepository implements PostRepositoryPort {
  private readonly posts = new Map<string, PostDocument>();

  async findById(id: string): Promise<Post | null> {
    const doc = this.posts.get(id);
    return doc ? fromPostDocument(doc) : null;
  }

  async findByWorkspace(workspaceId: string, filters?: PostFilters): Promise<Post[]> {
    return [...this.posts.values()]
      .filter((doc) => doc.workspaceId === workspaceId)
      .filter((doc) => !filters?.status || doc.status === filters.status)
      .filter(
        (doc) =>
          (!filters?.from || (doc.scheduledAt && doc.scheduledAt >= filters.from)) &&
          (!filters?.to || (doc.scheduledAt && doc.scheduledAt <= filters.to)),
      )
      .sort((a, b) => {
        const aTime = a.scheduledAt?.getTime() ?? Number.MAX_SAFE_INTEGER;
        const bTime = b.scheduledAt?.getTime() ?? Number.MAX_SAFE_INTEGER;
        return aTime - bTime || b.createdAt.getTime() - a.createdAt.getTime();
      })
      .map(fromPostDocument);
  }

  async findDueForPublishing(now: Date): Promise<Post[]> {
    return [...this.posts.values()]
      .filter(
        (doc) =>
          doc.status === 'scheduled' &&
          doc.scheduledAt !== null &&
          doc.scheduledAt.getTime() <= now.getTime(),
      )
      .sort((a, b) => (a.scheduledAt?.getTime() ?? 0) - (b.scheduledAt?.getTime() ?? 0))
      .map(fromPostDocument);
  }

  async findAll(limit = 500): Promise<Post[]> {
    return [...this.posts.values()]
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
      .slice(0, limit)
      .map(fromPostDocument);
  }

  async save(post: Post): Promise<void> {
    this.posts.set(post.id, toPostDocument(post));
  }

  async count(): Promise<number> {
    return this.posts.size;
  }

  async countByWorkspace(workspaceId: string): Promise<number> {
    return [...this.posts.values()].filter((doc) => doc.workspaceId === workspaceId).length;
  }
}
