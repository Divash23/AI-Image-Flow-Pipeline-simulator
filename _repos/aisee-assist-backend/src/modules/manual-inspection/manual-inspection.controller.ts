import {
    Body,
    Controller,
    Delete,
    HttpCode,
    Logger,
    Param,
    ParseIntPipe,
    Patch,
    Post,
} from '@nestjs/common';
import { ApiOperation, ApiParam, ApiResponse, ApiTags } from '@nestjs/swagger';
import { ManualInspectionService } from './manual-inspection.service';
import {
    ManualInspectionDto,
    ManualInspectionResponseDto,
} from './dto/manual-inspection.dto';
import { ConfigService } from '../config/config.service';
import { ReclassifyLabelDto } from './dto/override-label.dto';
import { ImageResultLabelEntity } from '../image-result-label/image-result-label.entity';

@ApiTags('manual-inspection')
@Controller('manual-inspection')
export class ManualInspectionController {
    private readonly logger = new Logger(ManualInspectionController.name);

    constructor(
        private readonly manualInspectionService: ManualInspectionService,
        private readonly configService: ConfigService,
    ) {}

    @Post()
    @ApiOperation({ summary: 'Submit manual inspection results' })
    @ApiResponse({
        status: 200,
        description: 'Manual inspection sent to IMS',
        type: ManualInspectionResponseDto,
    })
    async submitManualInspection(
        @Body() data: ManualInspectionDto,
    ): Promise<ManualInspectionResponseDto> {
        this.logger.log('Received manual inspection');
        return this.manualInspectionService.processManualInspection(data);
    }

    @Delete('image-result/label/:id')
    @ApiOperation({ summary: 'Delete an image result label by ID' })
    @ApiParam({
        name: 'id',
        description: 'ID of the image result label to delete',
        type: Number,
        example: 6,
    })
    @ApiResponse({
        status: 200,
        description: 'Image result label deleted successfully',
    })
    @ApiResponse({
        status: 404,
        description: 'Image result label not found',
    })
    @ApiResponse({
        status: 403,
        description: 'Label does not belong to a manual image result',
    })
    async deleteImageResultLabel(
        @Param('id', ParseIntPipe) id: number,
    ): Promise<void> {
        this.logger.log(`Deleting image result label with ID: ${id}`);
        await this.manualInspectionService.deleteImageResultLabel(id);
    }

    @Post(':componentId/:captureId/image-result/label/defect')
    @ApiOperation({
        summary: 'Create a defect label covering the entire image',
    })
    @ApiParam({
        name: 'componentId',
        description: 'ID of the component',
        type: String,
    })
    @ApiParam({
        name: 'captureId',
        description: 'ID of the capture',
        type: String,
    })
    @ApiResponse({
        status: 200,
        description: 'Defect label created successfully',
    })
    async createDefectLabel(
        @Param('componentId') componentId: string,
        @Param('captureId') captureId: string,
    ): Promise<void> {
        this.logger.log(
            `Creating defect label for component ID: ${componentId}, capture ID: ${captureId}`,
        );
        await this.manualInspectionService.createDefaultDefectLabel(
            componentId,
            captureId,
        );
    }

    @Post(':componentId/:captureId/image-result/label/ok')
    @ApiOperation({ summary: 'Create an OK label covering the entire image' })
    @ApiParam({
        name: 'componentId',
        description: 'ID of the component',
        type: String,
    })
    @ApiParam({
        name: 'captureId',
        description: 'ID of the capture',
        type: String,
    })
    @ApiResponse({
        status: 200,
        description: 'OK label created successfully',
    })
    async createOkLabel(
        @Param('componentId') componentId: string,
        @Param('captureId') captureId: string,
    ): Promise<void> {
        this.logger.log(
            `Creating OK label for component ID: ${componentId}, capture ID: ${captureId}`,
        );
        await this.manualInspectionService.createDefaultOkLabel(
            componentId,
            captureId,
        );
    }

    @Post('camera/all/trigger')
    @ApiOperation({ summary: 'Trigger capture for all cameras' })
    @ApiResponse({
        status: 200,
        description: 'Camera captures triggered',
        schema: {
            type: 'object',
            properties: {
                success: { type: 'boolean' },
                message: { type: 'string' },
                results: {
                    type: 'array',
                    items: {
                        type: 'object',
                        properties: {
                            index: { type: 'number' },
                            success: { type: 'boolean' },
                            error: { type: 'string' },
                        },
                    },
                },
            },
        },
    })
    @ApiResponse({
        status: 400,
        description: 'No cameras configured',
    })
    async triggerAllCameras(): Promise<{
        success: boolean;
        message: string;
        results: Array<{ index: number; success: boolean; error?: string }>;
    }> {
        this.logger.log('Triggering all cameras');
        return this.manualInspectionService.triggerAllCameras();
    }

    @Post('camera/:index/trigger')
    @ApiOperation({ summary: 'Trigger a manual camera capture' })
    @ApiParam({
        name: 'index',
        description: 'Index of the camera to trigger (0-based)',
        type: Number,
        example: 0,
    })
    @ApiResponse({
        status: 200,
        description: 'Camera capture triggered successfully',
        schema: {
            type: 'object',
            properties: {
                success: { type: 'boolean' },
                message: { type: 'string' },
            },
        },
    })
    @ApiResponse({
        status: 404,
        description: 'Camera not found',
    })
    async triggerCameraCapture(
        @Param('index', ParseIntPipe) index: number,
    ): Promise<{ success: boolean; message: string }> {
        this.logger.log(`Received trigger request for camera index: ${index}`);
        return this.manualInspectionService.triggerCameraCapture(index);
    }

    @Post('ai-label/:labelId/dismiss')
    @HttpCode(200)
    @ApiOperation({ summary: 'Dismiss an AI-detected label as false positive' })
    @ApiParam({
        name: 'labelId',
        description: 'ID of the AI label to dismiss',
        type: Number,
        example: 42,
    })
    @ApiResponse({
        status: 200,
        description: 'Label dismissed successfully',
        type: ImageResultLabelEntity,
    })
    @ApiResponse({
        status: 404,
        description: 'Label not found',
    })
    @ApiResponse({
        status: 400,
        description: 'Can only dismiss predicted labels',
    })
    async dismissLabel(
        @Param('labelId', ParseIntPipe) labelId: number,
    ): Promise<ImageResultLabelEntity> {
        this.logger.log(`Dismissing AI label with ID: ${labelId}`);
        return this.manualInspectionService.dismissLabel(labelId);
    }

    @Post('ai-label/:labelId/reclassify')
    @HttpCode(200)
    @ApiOperation({
        summary: 'Reclassify an AI-detected label to a different defect class',
    })
    @ApiParam({
        name: 'labelId',
        description: 'ID of the AI label to reclassify',
        type: Number,
        example: 42,
    })
    @ApiResponse({
        status: 200,
        description: 'Label reclassified successfully',
        type: ImageResultLabelEntity,
    })
    @ApiResponse({
        status: 404,
        description: 'Label not found',
    })
    @ApiResponse({
        status: 400,
        description: 'Can only reclassify predicted labels',
    })
    async reclassifyLabel(
        @Param('labelId', ParseIntPipe) labelId: number,
        @Body() body: ReclassifyLabelDto,
    ): Promise<ImageResultLabelEntity> {
        this.logger.log(
            `Reclassifying AI label ${labelId} to: ${body.newLabel}`,
        );
        return this.manualInspectionService.reclassifyLabel(
            labelId,
            body.newLabel,
        );
    }

    @Patch('clone-label/:labelId')
    @HttpCode(200)
    @ApiOperation({
        summary:
            'Update an existing cloned label classification (for re-reclassification)',
    })
    @ApiParam({
        name: 'labelId',
        description: 'ID of the cloned label to update',
        type: Number,
        example: 42,
    })
    @ApiResponse({
        status: 200,
        description: 'Clone label updated successfully',
        type: ImageResultLabelEntity,
    })
    @ApiResponse({
        status: 404,
        description: 'Label not found',
    })
    @ApiResponse({
        status: 400,
        description: 'Can only update cloned labels',
    })
    async updateCloneLabel(
        @Param('labelId', ParseIntPipe) labelId: number,
        @Body() body: ReclassifyLabelDto,
    ): Promise<ImageResultLabelEntity> {
        this.logger.log(`Updating clone label ${labelId} to: ${body.newLabel}`);
        return this.manualInspectionService.updateCloneLabel(
            labelId,
            body.newLabel,
            body.comment,
        );
    }
}
