import { Controller, Get, Logger, NotFoundException } from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { StatisticsService } from './statistics.service';
import { StatisticsResponseDto } from './dto/statistics.dto';
import { FeatureFlagsService } from '../feature-flags/feature-flags.service';

@ApiTags('statistics')
@Controller('statistics')
export class StatisticsController {
    private readonly logger = new Logger(StatisticsController.name);

    constructor(
        private readonly statisticsService: StatisticsService,
        private readonly featureFlagsService: FeatureFlagsService,
    ) {}

    @Get()
    @ApiOperation({ summary: 'Get production statistics and metrics' })
    @ApiResponse({
        status: 200,
        description: 'Returns production statistics and metrics data',
        type: StatisticsResponseDto,
    })
    @ApiResponse({
        status: 404,
        description: 'Statistics UI feature is not enabled',
    })
    async getStatistics(): Promise<StatisticsResponseDto> {
        if (!this.featureFlagsService.isAnalyticsUIEnabled()) {
            throw new NotFoundException('Statistics UI feature is not enabled');
        }
        this.logger.log('GET /statistics endpoint called');
        return this.statisticsService.getStatistics();
    }
}
