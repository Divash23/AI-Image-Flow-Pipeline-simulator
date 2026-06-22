import { Module } from '@nestjs/common';
import { ConfigModule } from '../config/config.module';
import { FeatureFlagsService } from './feature-flags.service';
import { FeatureFlagsController } from './feature-flags.controller';

@Module({
    imports: [ConfigModule],
    providers: [FeatureFlagsService],
    controllers: [FeatureFlagsController],
    exports: [FeatureFlagsService],
})
export class FeatureFlagsModule {}
