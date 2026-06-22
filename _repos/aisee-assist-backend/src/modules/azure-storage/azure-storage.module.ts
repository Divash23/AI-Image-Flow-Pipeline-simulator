import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AzureStorageConfigEntity } from './azure-storage-config.entity';
import { AzureStorageService } from './azure-storage.service';
import { AzureStorageController } from './azure-storage.controller';
import { RedisModule } from '../redis/redis.module';
import { WebsocketModule } from '../websocket/websocket.module';
import { ImageEntity } from '../image/image.entity';
import { AuthModule } from '../auth/auth.module';
import { FeatureFlagsModule } from '../feature-flags/feature-flags.module';

@Module({
    imports: [
        TypeOrmModule.forFeature([AzureStorageConfigEntity, ImageEntity]),
        RedisModule,
        WebsocketModule,
        AuthModule,
        FeatureFlagsModule,
    ],
    controllers: [AzureStorageController],
    providers: [AzureStorageService],
    exports: [AzureStorageService],
})
export class AzureStorageModule {}
