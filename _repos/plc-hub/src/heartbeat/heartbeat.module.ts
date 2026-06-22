import { Module } from '@nestjs/common';
import { HeartbeatService } from './heartbeat.service';

/**
 * Module for heartbeat generation
 */
@Module({
    providers: [HeartbeatService],
    exports: [HeartbeatService],
})
export class HeartbeatModule {}
