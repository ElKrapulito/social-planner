import { Injectable } from '@nestjs/common';
import { MongoDatabase } from '../../../../shared/infrastructure/database/mongo-database.service.js';
import type { UserRepositoryPort } from '../../domain/user.repository.port.js';
import type { User } from '../../domain/user.js';
import { fromUserDocument, toUserDocument, type UserDocument } from './user.mapper.js';
import { UserSchema } from './user.schema.js';

@Injectable()
export class MongoUserRepository implements UserRepositoryPort {
  constructor(private readonly database: MongoDatabase) {}

  private async model() {
    return this.database.getModel<UserDocument>('User', UserSchema);
  }

  async findById(id: string): Promise<User | null> {
    const model = await this.model();
    const doc = await model.findById(id).exec();
    return doc ? fromUserDocument(doc.toObject() as UserDocument) : null;
  }

  async findByEmail(email: string): Promise<User | null> {
    const model = await this.model();
    const doc = await model.findOne({ email: email.toLowerCase().trim() }).exec();
    return doc ? fromUserDocument(doc.toObject() as UserDocument) : null;
  }

  async findAll(search?: string): Promise<User[]> {
    const model = await this.model();
    const filter = search
      ? {
          $or: [
            { email: { $regex: search, $options: 'i' } },
            { displayName: { $regex: search, $options: 'i' } },
          ],
        }
      : {};
    const docs = await model.find(filter).sort({ createdAt: -1 }).exec();
    return docs.map((doc) => fromUserDocument(doc.toObject() as UserDocument));
  }

  async save(user: User): Promise<void> {
    const model = await this.model();
    const doc = toUserDocument(user);
    await model.replaceOne({ _id: doc._id }, doc, { upsert: true }).exec();
  }

  async count(): Promise<number> {
    const model = await this.model();
    return model.countDocuments().exec();
  }
}
