import { Module } from '@nestjs/common';
import { MongoDatabase } from '../../shared/infrastructure/database/mongo-database.service.js';
import { RolesModule } from '../roles/roles.module.js';
import { UsersService } from './application/users.service.js';
import { USER_REPOSITORY } from './domain/user.repository.port.js';
import { InMemoryUserRepository } from './infrastructure/persistence/user.memory.repository.js';
import { MongoUserRepository } from './infrastructure/persistence/user.mongo.repository.js';

@Module({
  imports: [RolesModule],
  providers: [
    UsersService,
    InMemoryUserRepository,
    MongoUserRepository,
    {
      provide: USER_REPOSITORY,
      useFactory: (
        database: MongoDatabase,
        memory: InMemoryUserRepository,
        mongo: MongoUserRepository,
      ) => (database.enabled ? mongo : memory),
      inject: [MongoDatabase, InMemoryUserRepository, MongoUserRepository],
    },
  ],
  exports: [UsersService, USER_REPOSITORY],
})
export class UsersModule {}
