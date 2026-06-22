import {
    Controller,
    Get,
    Param,
    HttpStatus,
    HttpException,
} from '@nestjs/common';
import { ApiTags, ApiResponse, ApiParam } from '@nestjs/swagger';
import { ExternalApiService } from '../services/external-api.service';
import { InspectionResultDto } from '../dto/inspection-result.dto';

@ApiTags('External API')
@Controller('')
export class ExternalApiController {
    constructor(private readonly externalApiService: ExternalApiService) {}

    @Get('system/health')
    @ApiResponse({
        status: 200,
        description: 'System status retrieved successfully',
    })
    @ApiResponse({ status: 503, description: 'System not available' })
    async getSystemHealth() {
        const health = await this.externalApiService.getSystemHealth();
        if (health.status === 99) {
            throw new HttpException(
                'System not available',
                HttpStatus.SERVICE_UNAVAILABLE,
            );
        }
        return health;
    }

    @Get('result/:componentId')
    @ApiParam({ name: 'componentId', description: 'ID of the component' })
    @ApiResponse({
        status: 200,
        description: 'Inspection result available',
        type: InspectionResultDto,
    })
    @ApiResponse({ status: 202, description: 'Inspection not completed' })
    @ApiResponse({ status: 404, description: 'Component not found' })
    async getInspectionResult(
        @Param('componentId') componentId: string,
    ): Promise<InspectionResultDto> {
        const result = await this.externalApiService.getInspectionResult(
            componentId,
            true, // Enable waiting for completion
        );

        if (!result) {
            throw new HttpException(
                'Component not found',
                HttpStatus.NOT_FOUND,
            );
        }

        // After timeout, if inspection is still not completed, return 202
        if (!result.inspectionCompleted) {
            throw new HttpException(
                'Inspection in progress',
                HttpStatus.ACCEPTED,
            );
        }

        return {
            componentId: result.componentId,
            resultCode: result.resultCode,
            timestamp: result.createdAt.getTime(),
        };
    }

    @Get('inspection/current')
    @ApiResponse({
        status: 200,
        description:
            'Latest inspection result available (in-progress or completed)',
    })
    @ApiResponse({
        status: 202,
        description: 'Inspection not completed within timeout',
    })
    @ApiResponse({ status: 404, description: 'No inspections found' })
    async getCurrentInspection() {
        const result = await this.externalApiService.getLatestInspection(
            true, // Wait for completion
            10000, // 10 seconds timeout
        );

        if (!result) {
            throw new HttpException(
                'No inspections found',
                HttpStatus.NOT_FOUND,
            );
        }

        // After timeout, if inspection is still not completed, return 202
        if (!result.inspectionCompleted) {
            throw new HttpException(
                'Inspection in progress',
                HttpStatus.ACCEPTED,
            );
        }

        return result;
    }
}
