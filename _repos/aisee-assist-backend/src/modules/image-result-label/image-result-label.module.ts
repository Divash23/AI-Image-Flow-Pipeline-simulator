import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ImageResultLabelEntity } from './image-result-label.entity';

@Module({
    imports: [TypeOrmModule.forFeature([ImageResultLabelEntity])],
})
export class ImageResultLabelModule {}
