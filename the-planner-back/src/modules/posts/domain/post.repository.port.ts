import type { Post } from './post.js';
import type { PostStatus } from './post.types.js';

export interface PostFilters {
  status?: PostStatus;
  from?: Date;
  to?: Date;
}

export const POST_REPOSITORY = Symbol('POST_REPOSITORY');

export interface PostRepositoryPort {
  findById(id: string): Promise<Post | null>;
  findByWorkspace(workspaceId: string, filters?: PostFilters): Promise<Post[]>;
  findDueForPublishing(now: Date): Promise<Post[]>;
  findAll(limit?: number): Promise<Post[]>;
  save(post: Post): Promise<void>;
  count(): Promise<number>;
  countByWorkspace(workspaceId: string): Promise<number>;
}
