import { Module } from '@nestjs/common';
import { ZeromqModule } from '../zeromq/zeromq.module';
import { AdaptersModule } from '../adapters/adapters.module';
import { HealthController } from './health.controller';
import { HealthService } from './health.service';

/**
 * Health check module
 */
@Module({
    imports: [ZeromqModule, AdaptersModule.forRoot()],
    controllers: [HealthController],
    providers: [HealthService],
    exports: [HealthService],
})
export class HealthModule {}
