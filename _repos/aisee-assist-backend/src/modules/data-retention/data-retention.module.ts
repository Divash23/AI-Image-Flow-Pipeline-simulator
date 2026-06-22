import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ScheduleModule } from '@nestjs/schedule';
import { DataRetentionConfig } from './data-retention.entity';
import { DataRetentionService } from './data-retention.service';
import { DataRetentionController } from './data-retention.controller';
import { DataRetentionCleanupService } from './data-retention-cleanup.service';
import { ImageEntity } from '../image/image.entity';
import { ComponentEntity } from '../component/component.entity';
import { RedisModule } from '../redis/redis.module';
import { WebsocketModule } from '../websocket/websocket.module';

@Module({
    imports: [
        TypeOrmModule.forFeature([
            DataRetentionConfig,
            ImageEntity,
            ComponentEntity,
        ]),
        ScheduleModule.forRoot(),
        RedisModule,
        WebsocketModule,
    ],
    providers: [DataRetentionService, DataRetentionCleanupService],
    controllers: [DataRetentionController],
    exports: [DataRetentionService],
})
export class DataRetentionModule {}
