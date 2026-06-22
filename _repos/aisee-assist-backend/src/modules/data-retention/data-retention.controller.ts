import { Body, Controller, Get, Patch, Post } from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { DataRetentionService } from './data-retention.service';
import { DataRetentionConfigResponse } from './dto/data-retention.dto';
import { DataRetentionCleanupService } from './data-retention-cleanup.service';

@ApiTags('Data Retention')
@Controller('data-retention')
export class DataRetentionController {
    constructor(
        private readonly dataRetentionService: DataRetentionService,
        private readonly cleanupService: DataRetentionCleanupService,
    ) {}

    @Get('config')
    @ApiOperation({
        summary: 'Get current data retention configuration and usage',
    })
    @ApiResponse({
        status: 200,
        description:
            'Returns the current data retention configuration and current storage usage',
        type: DataRetentionConfigResponse,
    })
    async getConfig(): Promise<DataRetentionConfigResponse> {
        return this.dataRetentionService.getConfig();
    }

    @Patch('config')
    @ApiOperation({ summary: 'Update data retention configuration' })
    @ApiResponse({
        status: 200,
        description:
            'Returns the updated data retention configuration and current storage usage',
        type: DataRetentionConfigResponse,
    })
    async updateConfig(
        @Body('retentionDays') retentionDays?: number,
        @Body('maxStorageSizeGb') maxStorageSizeGb?: number,
        @Body('autoCleanup') autoCleanup?: boolean,
    ): Promise<DataRetentionConfigResponse> {
        return this.dataRetentionService.updateConfig(
            retentionDays,
            maxStorageSizeGb,
            autoCleanup,
        );
    }

    @Post('cleanup')
    @ApiOperation({ summary: 'Manually trigger cleanup of old images' })
    @ApiResponse({
        status: 200,
        description: 'Cleanup process started',
    })
    async triggerCleanup(): Promise<{ message: string }> {
        this.cleanupService.runCleanupManually();
        return { message: 'Cleanup process started' };
    }
}
