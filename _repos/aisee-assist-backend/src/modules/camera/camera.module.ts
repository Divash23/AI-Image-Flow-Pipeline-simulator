import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CameraController } from './camera.controller';
import { CameraService } from './camera.service';
import { CameraDiscoveryService } from './camera-discovery.service';
import { RedisModule } from '../redis/redis.module';
import { ConfigModule } from '../config/config.module';
import { ComponentEntity } from '../component/component.entity';
import { SequenceModule } from '../sequence/sequence.module';
import { ComponentParametersModule } from '../component-parameters/component-parameters.module';

@Module({
    imports: [
        RedisModule,
        ConfigModule,
        TypeOrmModule.forFeature([ComponentEntity]),
        SequenceModule,
        ComponentParametersModule,
    ],
    controllers: [CameraController],
    providers: [CameraService, CameraDiscoveryService],
    exports: [CameraDiscoveryService],
})
export class CameraModule {}
