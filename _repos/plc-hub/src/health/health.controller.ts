import { Controller, Get, HttpCode, HttpStatus } from '@nestjs/common';
import { HealthService, HealthStatus } from './health.service';

/**
 * Health check endpoints
 */
@Controller('health')
export class HealthController {
    constructor(private healthService: HealthService) {}

    /**
     * GET /health - Overall health status
     */
    @Get()
    getHealth(): HealthStatus {
        return this.healthService.getHealth();
    }

    /**
     * GET /health/ready - Readiness probe for Kubernetes
     */
    @Get('ready')
    @HttpCode(HttpStatus.OK)
    getReady(): { ready: boolean } {
        const ready = this.healthService.isReady();
        return { ready };
    }

    /**
     * GET /health/live - Liveness probe for Kubernetes
     */
    @Get('live')
    @HttpCode(HttpStatus.OK)
    getLive(): { alive: boolean } {
        return { alive: this.healthService.isAlive() };
    }
}
