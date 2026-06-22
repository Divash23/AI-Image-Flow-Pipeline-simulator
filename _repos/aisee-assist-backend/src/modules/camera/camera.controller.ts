import {
    Body,
    Controller,
    Get,
    Logger,
    Param,
    Post,
    InternalServerErrorException,
} from '@nestjs/common';
import { CameraService } from './camera.service';
import { CameraDiscoveryService } from './camera-discovery.service';
import { ApiOperation, ApiResponse, ApiTags, ApiParam } from '@nestjs/swagger';

@ApiTags('camera-settings')
@Controller('camera-settings')
export class CameraController {
    private readonly logger = new Logger(CameraController.name);

    constructor(
        private readonly cameraService: CameraService,
        private readonly cameraDiscoveryService: CameraDiscoveryService,
    ) {}

    @Post('sequence/trigger')
    @ApiOperation({
        summary: 'Trigger camera orchestrator sequence',
        description: 'Triggers a capture sequence via Redis.',
    })
    @ApiResponse({
        status: 200,
        description: 'Sequence triggered successfully',
    })
    async triggerSequence(
        @Body()
        body?: {
            sequenceName?: string;
        },
    ): Promise<{ result: string; sequenceName: string }> {
        try {
            const sequenceName =
                body?.sequenceName || 'comprehensive-defect-detection';
            await this.cameraService.triggerSequence(sequenceName);
            return {
                result: 'Sequence triggered',
                sequenceName: sequenceName,
            };
        } catch (error) {
            this.logger.error('Failed to trigger sequence:', error);
            throw new InternalServerErrorException(
                `Failed to trigger sequence: ${(error as Error).message}`,
            );
        }
    }

    @Get('ids')
    @ApiOperation({ summary: 'Get all available camera IDs from Lumina' })
    @ApiResponse({
        status: 200,
        description: 'Camera IDs retrieved successfully',
    })
    async getCameraIds() {
        try {
            const cameras = this.cameraDiscoveryService.getDiscoveredCameras();
            const ids = cameras.map(c => c.cameraId);
            return { ids };
        } catch (error) {
            this.logger.error('Failed to get camera IDs:', error);
            throw new InternalServerErrorException(
                `Failed to retrieve camera IDs: ${(error as Error).message}`,
            );
        }
    }

    @Get('sequences')
    @ApiOperation({ summary: 'Get all available orchestrator sequences' })
    @ApiResponse({
        status: 200,
        description: 'Sequences retrieved successfully',
    })
    async getSequences() {
        try {
            const sequences = await this.cameraService.getSequences();
            return { sequences };
        } catch (error) {
            this.logger.error('Failed to get sequences:', error);
            throw new InternalServerErrorException(
                `Failed to retrieve sequences: ${(error as Error).message}`,
            );
        }
    }

    @Get('sequence/selected')
    @ApiOperation({
        summary: 'Get the currently selected sequence',
        description: 'Retrieves the selected sequence from Redis.',
    })
    @ApiResponse({
        status: 200,
        description: 'Selected sequence retrieved successfully',
    })
    async getSelectedSequence(): Promise<{ sequenceName: string | null }> {
        try {
            const sequenceName = await this.cameraService.getSelectedSequence();
            return { sequenceName };
        } catch (error) {
            this.logger.error('Failed to get selected sequence:', error);
            throw new InternalServerErrorException(
                `Failed to get selected sequence: ${(error as Error).message}`,
            );
        }
    }

    @Post('sequence/selected')
    @ApiOperation({
        summary: 'Save the selected sequence',
        description: 'Stores the selected sequence in Redis for persistence.',
    })
    @ApiResponse({
        status: 200,
        description: 'Sequence selection saved successfully',
    })
    async setSelectedSequence(
        @Body() body: { sequenceName: string },
    ): Promise<{ result: string }> {
        try {
            await this.cameraService.setSelectedSequence(body.sequenceName);
            return { result: 'Sequence selection saved' };
        } catch (error) {
            this.logger.error('Failed to save selected sequence:', error);
            throw new InternalServerErrorException(
                `Failed to save selected sequence: ${(error as Error).message}`,
            );
        }
    }

    @Get(':id/settings')
    @ApiOperation({ summary: 'Get settings for a specific camera' })
    @ApiParam({
        name: 'id',
        required: true,
        description: 'Camera ID',
    })
    @ApiResponse({
        status: 200,
        description: 'Camera settings retrieved successfully',
    })
    async getCameraSettingsById(@Param('id') id: string) {
        try {
            return await this.cameraService.getCameraSettingsById(id);
        } catch (error) {
            this.logger.error(
                `Failed to get settings for camera ${id}:`,
                error,
            );
            throw new InternalServerErrorException(
                `Failed to get camera settings: ${(error as Error).message}`,
            );
        }
    }
}
