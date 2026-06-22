import { forwardRef, Module } from '@nestjs/common';
import { StatisticsController } from './statistics.controller';
import { StatisticsService } from './statistics.service';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ComponentEntity } from '../component/component.entity';
import { InspectionResultEntity } from '../inspection-result/inspection-result.entity';
import { ImageResultLabelEntity } from '../image-result-label/image-result-label.entity';
import { OeeModule } from '../oee/oee.module';
import { ConfigModule } from '../config/config.module';
import { FeatureFlagsModule } from '../feature-flags/feature-flags.module';

@Module({
    imports: [
        TypeOrmModule.forFeature([
            ComponentEntity,
            InspectionResultEntity,
            ImageResultLabelEntity,
        ]),
        forwardRef(() => OeeModule),
        ConfigModule,
        FeatureFlagsModule,
    ],
    controllers: [StatisticsController],
    providers: [StatisticsService],
    exports: [StatisticsService],
})
export class StatisticsModule {}
