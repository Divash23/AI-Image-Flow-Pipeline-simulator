import { Module } from '@nestjs/common';
import { ModelController } from './model.controller';
import { ModelService } from './model.service';
import { ConfigModule } from '../config/config.module';
import { DockerModule } from '../docker/docker.module';

@Module({
    imports: [ConfigModule, DockerModule],
    controllers: [ModelController],
    providers: [ModelService],
})
export class ModelModule {}
