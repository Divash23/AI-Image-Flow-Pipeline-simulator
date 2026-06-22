import { Module } from '@nestjs/common';
import { StorageModule } from './modules/storage/storage.module';
import { RedisModule } from './modules/redis/redis.module';
import { TenantClientModule } from './modules/tenant-client/tenant-client.module';
import { ConfigHubCoreModule } from './modules/config-hub-core/config-hub-core.module';

@Module({
    imports: [StorageModule, RedisModule, TenantClientModule, ConfigHubCoreModule],
})
export class AppModule {}
