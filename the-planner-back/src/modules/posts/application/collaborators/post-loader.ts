import { notFound } from '../../../../shared/domain/errors.js';
import type { Post } from '../../domain/post.js';
import {
  POST_REPOSITORY,
  type PostRepositoryPort,
} from '../../domain/post.repository.port.js';
import { Inject, Injectable } from '@nestjs/common';

/** Loads a post inside a workspace or fails with the domain 404. */
@Injectable()
export class PostLoader {
  constructor(
    @Inject(POST_REPOSITORY)
    private readonly posts: PostRepositoryPort,
  ) {}

  async load(workspaceId: string, postId: string): Promise<Post> {
    const post = await this.posts.findById(postId);
    if (!post || post.workspaceId !== workspaceId) {
      throw notFound('Post');
    }
    return post;
  }
}
