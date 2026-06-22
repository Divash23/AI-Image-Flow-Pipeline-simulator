import { Body, Controller, Get, HttpException, HttpStatus, Post, Put } from '@nestjs/common';
import { ConfigHubCoreService } from './config-hub-core.service';
import { SetSourceDto } from './dto/set-source.dto';

@Controller()
export class ConfigHubController {
    constructor(private readonly coreService: ConfigHubCoreService) {}

    @Get('health')
    health() {
        return { ok: true, uptime: process.uptime(), timestamp: Date.now() };
    }

    @Get('api/v1/status')
    getStatus() {
        return this.coreService.getStatus();
    }

    @Get('api/v1/source')
    getSource() {
        return this.coreService.getSource();
    }

    @Put('api/v1/source')
    async setSource(@Body() dto: SetSourceDto) {
        return this.coreService.setSource(dto);
    }

    @Post('api/v1/refetch')
    async refetch() {
        try {
            return await this.coreService.refetch();
        } catch (err) {
            const msg = String(err);
            const isNotConfigured = msg.includes('not configured');
            throw new HttpException(
                {
                    message: isNotConfigured
                        ? 'Tenant credentials not configured. Save credentials first.'
                        : 'Refetch failed',
                    error: msg,
                },
                isNotConfigured ? HttpStatus.PRECONDITION_FAILED : HttpStatus.BAD_GATEWAY,
            );
        }
    }

    @Get('api/v1/projects')
    async getProjects() {
        try {
            return await this.coreService.getProjects();
        } catch (err) {
            const msg = String(err);
            const isNotConfigured = msg.includes('not configured');
            throw new HttpException(
                {
                    message: isNotConfigured
                        ? 'Tenant credentials not configured. Save credentials first.'
                        : 'Failed to fetch projects',
                    error: msg,
                },
                isNotConfigured ? HttpStatus.PRECONDITION_FAILED : HttpStatus.BAD_GATEWAY,
            );
        }
    }

    @Get('api/v1/redis-payload')
    getRedisPayload() {
        return this.coreService.getRedisPayload();
    }

    @Put('api/v1/labels')
    async setLabels(@Body() labels: Record<string, string>) {
        return this.coreService.setLabels(labels);
    }

    @Get('api/v1/hidden-labels')
    getHiddenLabels() {
        return this.coreService.getHiddenLabels();
    }

    @Put('api/v1/hidden-labels')
    setHiddenLabels(@Body() hiddenLabels: string[]) {
        return this.coreService.setHiddenLabels(hiddenLabels);
    }

    @Get('api/v1/models')
    async getModels() {
        try {
            return await this.coreService.getModels();
        } catch (err) {
            const msg = String(err);
            const isNotConfigured = msg.includes('not configured');
            throw new HttpException(
                {
                    message: isNotConfigured
                        ? 'Tenant credentials not configured. Save credentials first.'
                        : 'Failed to fetch models',
                    error: msg,
                },
                isNotConfigured ? HttpStatus.PRECONDITION_FAILED : HttpStatus.BAD_GATEWAY,
            );
        }
    }
}
