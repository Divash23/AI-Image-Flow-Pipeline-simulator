import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ManualInspectionController } from './manual-inspection.controller';
import { ManualInspectionService } from './manual-inspection.service';
import { ZeroMqModule } from '../zeromq/zeromq.module';
import { ImageEntity } from '../image/image.entity';
import { ImageResultEntity } from '../inspection-result/image-result.entity';
import { InspectionResultEntity } from '../inspection-result/inspection-result.entity';
import { ConfigModule } from '../config/config.module';
import { ImageResultLabelEntity } from '../image-result-label/image-result-label.entity';
import { AzureStorageModule } from '../azure-storage/azure-storage.module';
import { SettingsModule } from '../settings/settings.module';

@Module({
    imports: [
        ZeroMqModule,
        ConfigModule,
        AzureStorageModule,
        SettingsModule,
        TypeOrmModule.forFeature([
            ImageEntity,
            ImageResultEntity,
            InspectionResultEntity,
            ImageResultLabelEntity,
        ]),
    ],
    controllers: [ManualInspectionController],
    providers: [ManualInspectionService],
})
export class ManualInspectionModule {}
