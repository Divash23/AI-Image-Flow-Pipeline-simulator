import { Module } from '@nestjs/common';
import { ConfigHubCoreService } from './config-hub-core.service';
import { ConfigHubController } from './config-hub.controller';
import { TokenRefreshService } from './token-refresh.service';

@Module({
    providers: [ConfigHubCoreService, TokenRefreshService],
    controllers: [ConfigHubController],
    exports: [ConfigHubCoreService],
})
export class ConfigHubCoreModule {}
