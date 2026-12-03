import { Module } from '@nestjs/common';
import { MongoDatabase } from '../../shared/infrastructure/database/mongo-database.service.js';
import { RolesService } from './application/roles.service.js';
import { PERMISSION_REPOSITORY } from './domain/permission.repository.port.js';
import { ROLE_REPOSITORY } from './domain/role.repository.port.js';
import { InMemoryPermissionRepository } from './infrastructure/persistence/permission.memory.repository.js';
import { MongoPermissionRepository } from './infrastructure/persistence/permission.mongo.repository.js';
import { InMemoryRoleRepository } from './infrastructure/persistence/role.memory.repository.js';
import { MongoRoleRepository } from './infrastructure/persistence/role.mongo.repository.js';

@Module({
  providers: [
    RolesService,
    InMemoryRoleRepository,
    MongoRoleRepository,
    InMemoryPermissionRepository,
    MongoPermissionRepository,
    {
      provide: ROLE_REPOSITORY,
      useFactory: (
        database: MongoDatabase,
        memory: InMemoryRoleRepository,
        mongo: MongoRoleRepository,
      ) => (database.enabled ? mongo : memory),
      inject: [MongoDatabase, InMemoryRoleRepository, MongoRoleRepository],
    },
    {
      provide: PERMISSION_REPOSITORY,
      useFactory: (
        database: MongoDatabase,
        memory: InMemoryPermissionRepository,
        mongo: MongoPermissionRepository,
      ) => (database.enabled ? mongo : memory),
      inject: [
        MongoDatabase,
        InMemoryPermissionRepository,
        MongoPermissionRepository,
      ],
    },
  ],
  exports: [RolesService, ROLE_REPOSITORY, PERMISSION_REPOSITORY],
})
export class RolesModule {}
