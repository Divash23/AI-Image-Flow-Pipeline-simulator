import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { ConfigHubCoreService } from './config-hub-core.service';

@Injectable()
export class TokenRefreshService implements OnModuleInit, OnModuleDestroy {
    private readonly logger = new Logger(TokenRefreshService.name);
    private interval: ReturnType<typeof setInterval> | null = null;

    constructor(private readonly coreService: ConfigHubCoreService) {}

    onModuleInit() {
        const intervalMs = parseInt(process.env.TOKEN_REFRESH_INTERVAL_MS ?? '1800000', 10);
        this.logger.log(`Token refresh interval: ${intervalMs}ms`);
        this.interval = setInterval(() => {
            this.coreService
                .refreshToken()
                .catch(err => this.logger.error(`Token refresh failed: ${err}`));
        }, intervalMs);
    }

    onModuleDestroy() {
        if (this.interval) {
            clearInterval(this.interval);
            this.interval = null;
        }
    }
}
