import { Injectable, Logger, OnApplicationShutdown } from '@nestjs/common';
import mongoose, { type Connection, type Model, type Schema } from 'mongoose';

/**
 * Owns the process-wide MongoDB connection.
 *
 * When MONGODB_URI is absent the application runs with the in-memory
 * repository adapters, which keeps local development and tests zero-setup.
 * With a URI present every repository is backed by MongoDB.
 */
@Injectable()
export class MongoDatabase implements OnApplicationShutdown {
  private readonly logger = new Logger(MongoDatabase.name);
  private readonly uri = process.env.MONGODB_URI;
  private connectionPromise?: Promise<Connection>;
  private connection?: Connection;

  readonly enabled = Boolean(this.uri);

  async getConnection(): Promise<Connection> {
    if (!this.uri) {
      throw new Error('MongoDB is not configured. Set MONGODB_URI to use the Mongo adapter.');
    }

    this.connectionPromise ??= mongoose
      .createConnection(this.uri, { serverSelectionTimeoutMS: 10_000 })
      .asPromise()
      .then((connection) => {
        this.connection = connection;
        this.logger.log(`Connected to MongoDB database "${connection.name}".`);
        return connection;
      });

    return this.connectionPromise;
  }

  /** Lazily registers a model on the dedicated connection. */
  async getModel<T>(name: string, schema: Schema<T>): Promise<Model<T>> {
    const connection = await this.getConnection();
    return (connection.models[name] as Model<T> | undefined) ?? connection.model<T>(name, schema);
  }

  async onApplicationShutdown(): Promise<void> {
    await this.connection?.close();
  }
}
