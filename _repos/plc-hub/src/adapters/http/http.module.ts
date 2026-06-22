import { Module } from '@nestjs/common';
import { SignalsConfigModule } from '../../signals-config/signals-config.module';
import { HttpAdapterService } from './http-adapter.service';
import { HttpController } from './http.controller';

/**
 * HTTP Protocol Module
 * Provides HTTP REST API adapter for PLC Hub signals
 */
@Module({
    imports: [SignalsConfigModule],
    providers: [HttpAdapterService],
    controllers: [HttpController],
    exports: [HttpAdapterService],
})
export class HttpModule {}
