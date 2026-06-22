import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { InspectionResultController } from './inspection-result.controller';
import { InspectionResultService } from './inspection-result.service';
import { WebsocketModule } from '../websocket/websocket.module';
import { InspectionResultEntity } from './inspection-result.entity';
import { ImageResultEntity } from './image-result.entity';
import { ImageEntity } from '../image/image.entity';

@Module({
    imports: [
        TypeOrmModule.forFeature([
            InspectionResultEntity,
            ImageResultEntity,
            ImageEntity,
        ]),
        WebsocketModule,
    ],
    controllers: [InspectionResultController],
    providers: [InspectionResultService],
    exports: [InspectionResultService, TypeOrmModule],
})
export class InspectionResultModule {}
