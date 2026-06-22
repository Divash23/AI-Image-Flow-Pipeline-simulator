import { Module } from '@nestjs/common';
import { SignalsConfigService } from './signals-config.service';

/**
 * Module for signal configuration management
 */
@Module({
    providers: [SignalsConfigService],
    exports: [SignalsConfigService],
})
export class SignalsConfigModule {}
