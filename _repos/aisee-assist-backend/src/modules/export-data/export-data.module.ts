import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ImageEntity } from '../image/image.entity';
import { ImageResultEntity } from '../inspection-result/image-result.entity';
import { ImageResultLabelEntity } from '../image-result-label/image-result-label.entity';
import { InspectionResultEntity } from '../inspection-result/inspection-result.entity';
import { ExportDataController } from './export-data.controller';
import { ExportDataService } from './export-data.service';

@Module({
    imports: [
        TypeOrmModule.forFeature([
            InspectionResultEntity,
            ImageEntity,
            ImageResultEntity,
            ImageResultLabelEntity,
        ]),
    ],
    controllers: [ExportDataController],
    providers: [ExportDataService],
    exports: [ExportDataService],
})
export class ExportDataModule {}
