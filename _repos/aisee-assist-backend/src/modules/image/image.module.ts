import { Module } from '@nestjs/common';
import { ImageController } from './image.controller';
import { ImageService } from './image.service';
import { ConfigModule } from '../config/config.module';
import { ZeroMqModule } from '../zeromq/zeromq.module';

@Module({
    imports: [ConfigModule, ZeroMqModule],
    controllers: [ImageController],
    providers: [ImageService],
})
export class ImageModule {}
