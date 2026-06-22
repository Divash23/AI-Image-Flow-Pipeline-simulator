import { Controller, Get } from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { FeatureFlagsService } from './feature-flags.service';
import { FeatureFlagsDto } from './dto/feature-flags.dto';
import { Public } from '../auth/decorators/public.decorator';

@ApiTags('Config')
@Controller('api/config')
@Public()
export class FeatureFlagsController {
    constructor(private readonly featureFlagsService: FeatureFlagsService) {}

    @Get('features')
    @ApiOperation({
        summary: 'Get feature flags configuration',
        description:
            'Returns the current feature flags configuration for Assist HMI',
    })
    @ApiResponse({
        status: 200,
        description: 'Feature flags retrieved successfully',
        schema: {
            type: 'object',
            properties: {
                assist: {
                    type: 'object',
                    properties: {
                        authentication: { type: 'boolean' },
                        analytics: {
                            type: 'object',
                            properties: {
                                collect: { type: 'boolean' },
                                ui: { type: 'boolean' },
                            },
                        },
                        customSequences: { type: 'boolean' },
                        customRecipes: { type: 'boolean' },
                        dynamicThresholds: { type: 'boolean' },
                        plcDiagnostics: { type: 'boolean' },
                    },
                },
            },
        },
    })
    async getFeatures(): Promise<FeatureFlagsDto> {
        return this.featureFlagsService.getFeatureFlags();
    }
}
