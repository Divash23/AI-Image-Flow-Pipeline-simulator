import { Controller, Get } from '@nestjs/common';
import { Public } from '../auth/decorators/public.decorator';
import {
    ApiOperation,
    ApiProperty,
    ApiResponse,
    ApiTags,
} from '@nestjs/swagger';
import { HealthService } from './health.service';

export class HealthCheckResponse {
    @ApiProperty({
        description: 'Service status',
        example: 'ok',
        enum: ['ok', 'error'],
    })
    status!: string;

    @ApiProperty({
        description: 'Current server timestamp',
        example: '2025-01-17T13:04:41+02:00',
    })
    timestamp!: string;

    @ApiProperty({
        description: 'Service uptime in seconds',
        example: 3600,
    })
    uptime!: number;

    @ApiProperty({
        description: 'Service version',
        example: '1.0.0',
    })
    version!: string;
}

export class EngineStatusResponse {
    @ApiProperty({ example: 'ready' })
    status!: string;

    @ApiProperty({
        example: '8ba3d4db-1424-4231-8f07-2d2314e45fec',
        required: false,
    })
    process_id?: string;
}

@ApiTags('Health')
@Controller('health')
@Public()
export class HealthController {
    constructor(private readonly healthService: HealthService) {}

    @Get()
    @ApiOperation({ summary: 'Get service health status' })
    @ApiResponse({
        status: 200,
        description: 'Service is healthy',
        type: HealthCheckResponse,
    })
    @ApiResponse({
        status: 503,
        description: 'Service is unhealthy',
    })
    async check(): Promise<HealthCheckResponse> {
        return {
            status: 'ok',
            timestamp: new Date().toISOString(),
            uptime: process.uptime(),
            version: process.env.npm_package_version || '1.0.0',
        };
    }

    @Get('ping')
    @ApiOperation({ summary: 'Simple ping endpoint' })
    @ApiResponse({
        status: 200,
        description: 'Returns pong',
        schema: {
            type: 'string',
            example: 'pong',
        },
    })
    ping(): string {
        return 'pong';
    }

    @Get('engine')
    @ApiOperation({ summary: 'Get engine inference status' })
    @ApiResponse({
        status: 200,
        description: 'Engine status from inference/get-status endpoint',
        type: EngineStatusResponse,
    })
    async engineStatus(): Promise<EngineStatusResponse> {
        return this.healthService.getEngineStatus();
    }
}
