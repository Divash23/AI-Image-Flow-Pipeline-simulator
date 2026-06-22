import {
    Body,
    Controller,
    Delete,
    Get,
    Logger,
    Param,
    Put,
    UseInterceptors,
} from '@nestjs/common';
import {
    ApiBearerAuth,
    ApiOperation,
    ApiParam,
    ApiResponse,
    ApiTags,
} from '@nestjs/swagger';
import { AuthInterceptor } from '../auth/interceptors/auth.interceptor';
import { Roles } from '../auth/decorators/roles.decorator';
import { ThresholdConfigService } from './threshold-config.service';
import {
    ThresholdConfigResponseDto,
    ThresholdDefectClassDto,
    UpdateThresholdDto,
} from './dto/threshold-config.dto';

@ApiTags('Threshold Config')
@Controller('threshold-config')
export class ThresholdConfigController {
    private readonly logger = new Logger(ThresholdConfigController.name);

    constructor(
        private readonly thresholdConfigService: ThresholdConfigService,
    ) {}

    @Get()
    @ApiOperation({
        summary: 'Get all defect class threshold configurations',
        description:
            'Returns all defect classes with their current thresholds, active state, and whether an admin override exists',
    })
    @ApiResponse({
        status: 200,
        description: 'Threshold configurations retrieved successfully',
        type: ThresholdConfigResponseDto,
    })
    async getAllThresholdConfigs(): Promise<ThresholdConfigResponseDto> {
        this.logger.debug('getAllThresholdConfigs');
        return this.thresholdConfigService.getAllThresholdConfigs();
    }

    @Put(':defectClass')
    @UseInterceptors(AuthInterceptor)
    @Roles('admin')
    @ApiBearerAuth()
    @ApiOperation({
        summary: 'Update threshold for a defect class (admin only)',
        description:
            'Sets an admin override for the specified defect class threshold and active state. Publishes change via Redis pub/sub for live updates.',
    })
    @ApiParam({
        name: 'defectClass',
        description:
            'Name of the defect class (as defined in BCK_LABELS_MAPPING)',
        example: 'Scratch',
    })
    @ApiResponse({
        status: 200,
        description: 'Threshold updated successfully',
        type: ThresholdDefectClassDto,
    })
    @ApiResponse({
        status: 404,
        description: 'Unknown defect class',
    })
    @ApiResponse({
        status: 409,
        description: 'Cannot update while inspection is in progress',
    })
    async updateThreshold(
        @Param('defectClass') defectClass: string,
        @Body() dto: UpdateThresholdDto,
    ): Promise<ThresholdDefectClassDto> {
        this.logger.log(
            `updateThreshold: ${defectClass} -> threshold=${dto.threshold}, active=${dto.active}`,
        );
        return this.thresholdConfigService.updateThreshold(defectClass, dto);
    }

    @Delete(':defectClass')
    @UseInterceptors(AuthInterceptor)
    @Roles('admin')
    @ApiBearerAuth()
    @ApiOperation({
        summary: 'Remove admin override for a defect class (admin only)',
        description:
            'Removes the admin override for the specified defect class. The class returns to inactive state with no threshold.',
    })
    @ApiParam({
        name: 'defectClass',
        description:
            'Name of the defect class (as defined in BCK_LABELS_MAPPING)',
        example: 'Scratch',
    })
    @ApiResponse({
        status: 200,
        description: 'Admin override removed successfully',
        type: ThresholdDefectClassDto,
    })
    @ApiResponse({
        status: 404,
        description: 'Unknown defect class',
    })
    @ApiResponse({
        status: 409,
        description: 'Cannot reset while inspection is in progress',
    })
    async resetThreshold(
        @Param('defectClass') defectClass: string,
    ): Promise<ThresholdDefectClassDto> {
        this.logger.log(`resetThreshold: ${defectClass}`);
        return this.thresholdConfigService.resetThreshold(defectClass);
    }
}
