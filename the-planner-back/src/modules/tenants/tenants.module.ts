import { Module } from '@nestjs/common';
import { MongoDatabase } from '../../shared/infrastructure/database/mongo-database.service.js';
import { TenantsService } from './application/tenants.service.js';
import { TENANT_REPOSITORY } from './domain/tenant.repository.port.js';
import { InMemoryTenantRepository } from './infrastructure/persistence/tenant.memory.repository.js';
import { MongoTenantRepository } from './infrastructure/persistence/tenant.mongo.repository.js';

@Module({
  providers: [
    TenantsService,
    InMemoryTenantRepository,
    MongoTenantRepository,
    {
      provide: TENANT_REPOSITORY,
      useFactory: (
        database: MongoDatabase,
        memory: InMemoryTenantRepository,
        mongo: MongoTenantRepository,
      ) => (database.enabled ? mongo : memory),
      inject: [MongoDatabase, InMemoryTenantRepository, MongoTenantRepository],
    },
  ],
  exports: [TenantsService, TENANT_REPOSITORY],
})
export class TenantsModule {}
