import { Global, Module } from '@nestjs/common';
import { LoggerService } from './logger.service';

/**
 * Global logger module
 */
@Global()
@Module({
    providers: [LoggerService],
    exports: [LoggerService],
})
export class LoggerModule {}
