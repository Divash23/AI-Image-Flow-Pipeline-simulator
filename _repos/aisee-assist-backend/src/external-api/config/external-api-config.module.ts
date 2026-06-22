import { Module } from '@nestjs/common';
import { ExternalApiConfigService } from './external-api-config.service';

@Module({
    providers: [ExternalApiConfigService],
    exports: [ExternalApiConfigService],
})
export class ExternalApiConfigModule {}
