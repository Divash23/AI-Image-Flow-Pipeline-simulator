import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ComponentEntity } from './component.entity';
import { ComponentController } from './component.controller';
import { ComponentService } from './component.service';
import { ImageEntity } from '../image/image.entity';
import { InspectionResultEntity } from '../inspection-result/inspection-result.entity';
import { ImageResultLabelEntity } from '../image-result-label/image-result-label.entity';
import { RedisModule } from '../redis/redis.module';
import { WebsocketModule } from '../websocket/websocket.module';
import { ImageResultLabelModule } from '../image-result-label/image-result-label.module';
import { OeeModule } from '../oee/oee.module';
import { StatisticsModule } from '../statistics/statistics.module';
import { ZeroMqModule } from '../zeromq/zeromq.module';
import { ImageResultEntity } from '../inspection-result/image-result.entity';
import { ComponentParametersModule } from '../component-parameters/component-parameters.module';
import { FeatureFlagsModule } from '../feature-flags/feature-flags.module';
import { AzureStorageModule } from '../azure-storage/azure-storage.module';
import { SequenceModule } from '../sequence/sequence.module';
import { SettingsModule } from '../settings/settings.module';

@Module({
    imports: [
        TypeOrmModule.forFeature([
            ComponentEntity,
            ImageEntity,
            InspectionResultEntity,
            ImageResultEntity,
            ImageResultLabelEntity,
        ]),
        RedisModule,
        WebsocketModule,
        ZeroMqModule,
        ImageResultLabelModule,
        OeeModule,
        StatisticsModule,
        ComponentParametersModule,
        FeatureFlagsModule,
        AzureStorageModule,
        SequenceModule,
        SettingsModule,
    ],
    controllers: [ComponentController],
    providers: [ComponentService],
    exports: [ComponentService],
})
export class ComponentModule {}
