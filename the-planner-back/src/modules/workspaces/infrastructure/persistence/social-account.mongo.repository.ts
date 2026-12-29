import { Injectable } from '@nestjs/common';
import { MongoDatabase } from '../../../../shared/infrastructure/database/mongo-database.service.js';
import type { SocialAccountRepositoryPort } from '../../domain/social-account.repository.port.js';
import type { SocialAccount } from '../../domain/social-account.js';
import {
  fromSocialAccountDocument,
  toSocialAccountDocument,
  type SocialAccountDocument,
} from './social-account.mapper.js';
import { SocialAccountSchema } from './social-account.schema.js';

@Injectable()
export class MongoSocialAccountRepository implements SocialAccountRepositoryPort {
  constructor(private readonly database: MongoDatabase) {}

  private async model() {
    return this.database.getModel<SocialAccountDocument>('SocialAccount', SocialAccountSchema);
  }

  async findById(id: string): Promise<SocialAccount | null> {
    const doc = await (await this.model()).findById(id).exec();
    return doc ? fromSocialAccountDocument(doc.toObject() as SocialAccountDocument) : null;
  }

  async findByWorkspace(workspaceId: string): Promise<SocialAccount[]> {
    const docs = await (await this.model())
      .find({ workspaceId })
      .sort({ platform: 1, handle: 1 })
      .exec();
    return docs.map((doc) => fromSocialAccountDocument(doc.toObject() as SocialAccountDocument));
  }

  async save(account: SocialAccount): Promise<void> {
    const doc = toSocialAccountDocument(account);
    await (await this.model()).replaceOne({ _id: doc._id }, doc, { upsert: true }).exec();
  }

  async delete(id: string): Promise<void> {
    await (await this.model()).deleteOne({ _id: id }).exec();
  }

  async countByWorkspace(workspaceId: string): Promise<number> {
    return (await this.model()).countDocuments({ workspaceId }).exec();
  }
}
