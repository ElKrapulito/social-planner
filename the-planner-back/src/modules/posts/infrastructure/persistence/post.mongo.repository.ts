import { Injectable } from '@nestjs/common';
import { MongoDatabase } from '../../../../shared/infrastructure/database/mongo-database.service.js';
import type { PostFilters, PostRepositoryPort } from '../../domain/post.repository.port.js';
import type { Post } from '../../domain/post.js';
import { fromPostDocument, toPostDocument, type PostDocument } from './post.mapper.js';
import { PostSchema } from './post.schema.js';

@Injectable()
export class MongoPostRepository implements PostRepositoryPort {
  constructor(private readonly database: MongoDatabase) {}

  private async model() {
    return this.database.getModel<PostDocument>('Post', PostSchema);
  }

  private filter(workspaceId: string, filters?: PostFilters) {
    const filter: Record<string, unknown> = { workspaceId };
    if (filters?.status) {
      filter.status = filters.status;
    }
    if (filters?.from || filters?.to) {
      filter.scheduledAt = {
        ...(filters.from ? { $gte: filters.from } : {}),
        ...(filters.to ? { $lte: filters.to } : {}),
      };
    }
    return filter;
  }

  async findById(id: string): Promise<Post | null> {
    const doc = await (await this.model()).findById(id).exec();
    return doc ? fromPostDocument(doc.toObject() as PostDocument) : null;
  }

  async findByWorkspace(workspaceId: string, filters?: PostFilters): Promise<Post[]> {
    const docs = await (await this.model())
      .find(this.filter(workspaceId, filters))
      .sort({ scheduledAt: 1, createdAt: -1 })
      .exec();
    return docs.map((doc) => fromPostDocument(doc.toObject() as PostDocument));
  }

  async findDueForPublishing(now: Date): Promise<Post[]> {
    const docs = await (await this.model())
      .find({ status: 'scheduled', scheduledAt: { $lte: now } })
      .sort({ scheduledAt: 1 })
      .exec();
    return docs.map((doc) => fromPostDocument(doc.toObject() as PostDocument));
  }

  async findAll(limit = 500): Promise<Post[]> {
    const docs = await (await this.model())
      .find()
      .sort({ createdAt: -1 })
      .limit(limit)
      .exec();
    return docs.map((doc) => fromPostDocument(doc.toObject() as PostDocument));
  }

  async save(post: Post): Promise<void> {
    const doc = toPostDocument(post);
    await (await this.model()).replaceOne({ _id: doc._id }, doc, { upsert: true }).exec();
  }

  async count(): Promise<number> {
    return (await this.model()).countDocuments().exec();
  }

  async countByWorkspace(workspaceId: string): Promise<number> {
    return (await this.model()).countDocuments({ workspaceId }).exec();
  }
}
