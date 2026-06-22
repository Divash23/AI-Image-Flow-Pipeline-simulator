import {
    Controller,
    Get,
    Post,
    Body,
    UseInterceptors,
    NotFoundException,
} from '@nestjs/common';
import {
    ApiTags,
    ApiOperation,
    ApiResponse,
    ApiBearerAuth,
} from '@nestjs/swagger';
import { PlcDiagnosticsService } from './plc-diagnostics.service';
import { PlcConfigurationDto, ForceSignalDto } from './dto/plc-config.dto';
import { Roles } from '../auth/decorators/roles.decorator';
import { AuthInterceptor } from '../auth/interceptors/auth.interceptor';
import { FeatureFlagsService } from '../feature-flags/feature-flags.service';

@ApiTags('PLC Diagnostics')
@Controller('api/hub')
export class PlcDiagnosticsController {
    constructor(
        private readonly plcDiagnosticsService: PlcDiagnosticsService,
        private readonly featureFlagsService: FeatureFlagsService,
    ) {}

    @Get('configuration')
    @UseInterceptors(AuthInterceptor)
    @Roles('admin')
    @ApiBearerAuth()
    @ApiOperation({
        summary: 'Get PLC Diagnostics configuration',
        description:
            'Returns the active signal configuration from customer_signals.json',
    })
    @ApiResponse({
        status: 200,
        description: 'PLC configuration retrieved successfully',
        type: PlcConfigurationDto,
    })
    @ApiResponse({ status: 401, description: 'Unauthorized' })
    @ApiResponse({ status: 403, description: 'Forbidden - Admin only' })
    @ApiResponse({ status: 404, description: 'Configuration not found' })
    async getConfiguration(): Promise<PlcConfigurationDto> {
        if (!this.featureFlagsService.isPlcDiagnosticsEnabled()) {
            throw new NotFoundException(
                'PLC Diagnostics feature is not enabled',
            );
        }
        return this.plcDiagnosticsService.getConfiguration();
    }

    @Get('force-mode')
    @UseInterceptors(AuthInterceptor)
    @Roles('admin')
    @ApiBearerAuth()
    @ApiOperation({
        summary: 'Get force mode status',
        description: 'Returns whether force mode is currently enabled',
    })
    @ApiResponse({
        status: 200,
        description: 'Force mode status',
        schema: {
            type: 'object',
            properties: {
                enabled: { type: 'boolean' },
            },
        },
    })
    async getForceModeStatus(): Promise<{ enabled: boolean }> {
        if (!this.featureFlagsService.isPlcDiagnosticsEnabled()) {
            throw new NotFoundException(
                'PLC Diagnostics feature is not enabled',
            );
        }
        return { enabled: this.plcDiagnosticsService.isForceModeEnabled() };
    }

    @Post('force-mode')
    @UseInterceptors(AuthInterceptor)
    @Roles('admin')
    @ApiBearerAuth()
    @ApiOperation({
        summary: 'Enable/disable force mode',
        description: 'Toggles force mode for signal injection',
    })
    @ApiResponse({
        status: 200,
        description: 'Force mode status updated',
        schema: {
            type: 'object',
            properties: {
                enabled: { type: 'boolean' },
            },
        },
    })
    async setForceMode(
        @Body() body: { enabled: boolean },
    ): Promise<{ enabled: boolean }> {
        if (!this.featureFlagsService.isPlcDiagnosticsEnabled()) {
            throw new NotFoundException(
                'PLC Diagnostics feature is not enabled',
            );
        }
        await this.plcDiagnosticsService.setForceMode(body.enabled);
        return { enabled: this.plcDiagnosticsService.isForceModeEnabled() };
    }

    @Post('force-signal')
    @UseInterceptors(AuthInterceptor)
    @Roles('admin')
    @ApiBearerAuth()
    @ApiOperation({
        summary: 'Force a signal value',
        description: 'Sets a signal value when force mode is enabled',
    })
    @ApiResponse({
        status: 200,
        description: 'Signal forced successfully',
    })
    @ApiResponse({
        status: 400,
        description: 'Force mode not enabled or invalid request',
    })
    async forceSignal(@Body() dto: ForceSignalDto): Promise<void> {
        if (!this.featureFlagsService.isPlcDiagnosticsEnabled()) {
            throw new NotFoundException(
                'PLC Diagnostics feature is not enabled',
            );
        }
        await this.plcDiagnosticsService.forceSignal(dto);
    }

    @Get('signal-states')
    @UseInterceptors(AuthInterceptor)
    @Roles('admin')
    @ApiBearerAuth()
    @ApiOperation({
        summary: 'Get current signal states',
        description: 'Returns the current state of all signals',
    })
    @ApiResponse({
        status: 200,
        description: 'Signal states retrieved successfully',
        schema: {
            type: 'object',
            additionalProperties: true,
        },
    })
    async getSignalStates(): Promise<
        Record<string, boolean | number | string>
    > {
        if (!this.featureFlagsService.isPlcDiagnosticsEnabled()) {
            throw new NotFoundException(
                'PLC Diagnostics feature is not enabled',
            );
        }
        const states = this.plcDiagnosticsService.getSignalStates();
        return Object.fromEntries(states);
    }
}
