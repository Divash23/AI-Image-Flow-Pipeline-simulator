import {
    Controller,
    Get,
    Query,
    Param,
    Res,
    StreamableFile,
    Delete,
    NotFoundException,
} from '@nestjs/common';
import {
    ApiTags,
    ApiOperation,
    ApiQuery,
    ApiResponse,
    ApiParam,
} from '@nestjs/swagger';
import { ComponentService } from './component.service';
import { AzureStorageService } from '../azure-storage/azure-storage.service';
import { Response } from 'express';
import { createReadStream } from 'fs';
import * as path from 'path';
import * as mime from 'mime-types';
import { ComponentEntity } from './component.entity';
import { ImageResultEntity } from '../inspection-result/image-result.entity';
import { GetComponentsResponseDto } from './dto/get-components.response.dto';
import { GetFiltersResponseDto } from './dto/get-filters.response.dto';

@ApiTags('components')
@Controller('components')
export class ComponentController {
    constructor(
        private readonly componentService: ComponentService,
        private readonly azureStorageService: AzureStorageService,
    ) {}

    @Get()
    @ApiOperation({ summary: 'Get inspection results with component data' })
    @ApiQuery({
        name: 'limit',
        required: false,
        type: Number,
        description: 'Number of components to return',
        example: 10,
    })
    @ApiQuery({
        name: 'offset',
        required: false,
        type: Number,
        description: 'Number of components to skip',
        example: 0,
    })
    @ApiQuery({
        name: 'startDate',
        required: false,
        type: Date,
        description: 'Filter components created after this date',
        example: '2025-01-28T00:00:00.000Z',
    })
    @ApiQuery({
        name: 'endDate',
        required: false,
        type: Date,
        description: 'Filter components created before this date',
        example: '2025-01-28T23:59:59.999Z',
    })
    @ApiQuery({
        name: 'captureIds',
        required: false,
        type: [String],
        isArray: true,
        description: 'Filter components by image capture IDs',
        example: ['capture_123', 'capture_456'],
    })
    @ApiQuery({
        name: 'componentIds',
        required: false,
        type: [String],
        isArray: true,
        description: 'Filter components by component IDs',
        example: ['component-20260318214938', 'component-20260318214927'],
    })
    @ApiQuery({
        name: 'sort',
        required: false,
        type: String,
        description: 'Column to sort by',
        enum: [
            'updatedAt',
            'componentId',
            'aiDefectCount',
            'manualDefectCount',
            'status',
        ],
    })
    @ApiQuery({
        name: 'order',
        required: false,
        type: String,
        description: 'Sort direction',
        enum: ['asc', 'desc'],
    })
    @ApiResponse({
        status: 200,
        description: 'List of inspection results returned successfully',
        type: GetComponentsResponseDto,
    })
    async getComponentResults(
        @Query('limit') limit?: number,
        @Query('offset') offset?: number,
        @Query('startDate') startDate?: string,
        @Query('endDate') endDate?: string,
        @Query('captureIds') captureIds?: string | string[],
        @Query('componentIds') componentIds?: string | string[],
        @Query('defectTypes') defectTypes?: string | string[],
        @Query('sort') sort?: string,
        @Query('order') order?: string,
        @Query('aiDefect') aiDefect?: string,
        @Query('annotation') annotation?: string,
        @Query('aiVsHuman') aiVsHuman?: string,
    ): Promise<GetComponentsResponseDto> {
        return this.componentService.getComponentResults({
            limit: limit ? Number(limit) : undefined,
            offset: offset ? Number(offset) : undefined,
            startDate: startDate ? new Date(startDate) : undefined,
            endDate: endDate ? new Date(endDate) : undefined,
            captureIds: captureIds
                ? ([] as string[]).concat(captureIds)
                : undefined,
            componentIds: componentIds
                ? ([] as string[]).concat(componentIds)
                : undefined,
            defectTypes: defectTypes
                ? ([] as string[]).concat(defectTypes)
                : undefined,
            sort: sort || undefined,
            order: (order as 'asc' | 'desc') || undefined,
            aiDefect,
            annotation,
            aiVsHuman,
        });
    }

    @Get('filters')
    @ApiOperation({ summary: 'Get available filter options for components' })
    @ApiResponse({
        status: 200,
        description: 'Filter options returned successfully',
        type: GetFiltersResponseDto,
    })
    async getFilters(): Promise<GetFiltersResponseDto> {
        return this.componentService.getFilters();
    }

    @Get(':componentId')
    @ApiOperation({ summary: 'Get component by ID' })
    @ApiParam({
        name: 'componentId',
        required: true,
        type: String,
        description: 'Unique identifier of the component',
        example: 'comp_123',
    })
    @ApiResponse({
        status: 200,
        description: 'Component returned successfully',
        type: ComponentEntity,
    })
    @ApiResponse({
        status: 404,
        description: 'Component not found',
        schema: {
            type: 'object',
            properties: {
                statusCode: { type: 'number', example: 404 },
                message: { type: 'string', example: 'Component not found' },
                error: { type: 'string', example: 'Not Found' },
            },
        },
    })
    async getComponent(@Param('componentId') componentId: string) {
        return this.componentService.getComponent(componentId);
    }

    @Get(':componentId/next')
    @ApiOperation({
        summary: 'Get next newer component before specified componentId',
    })
    @ApiParam({
        name: 'componentId',
        required: true,
        type: String,
        description: 'Unique identifier of the reference component',
        example: 'comp_123',
    })
    @ApiResponse({
        status: 200,
        description: 'Next component returned successfully',
        type: ComponentEntity,
    })
    @ApiResponse({
        status: 404,
        description: 'No next component found',
        schema: {
            type: 'object',
            properties: {
                statusCode: { type: 'number', example: 404 },
                message: { type: 'string', example: 'No next component found' },
                error: { type: 'string', example: 'Not Found' },
            },
        },
    })
    async getNextComponent(
        @Param('componentId') componentId: string,
        @Query('captureIds') captureIds?: string | string[],
        @Query('defectTypes') defectTypes?: string | string[],
    ) {
        return this.componentService.getNextComponent(
            componentId,
            captureIds ? ([] as string[]).concat(captureIds) : undefined,
            defectTypes ? ([] as string[]).concat(defectTypes) : undefined,
        );
    }

    @Get(':componentId/:captureId/file')
    @ApiOperation({ summary: 'Get component image file by capture ID' })
    @ApiParam({
        name: 'componentId',
        required: true,
        type: String,
        description: 'Unique identifier of the component',
        example: 'comp_123',
    })
    @ApiParam({
        name: 'captureId',
        required: true,
        type: String,
        description: 'Unique identifier of the capture',
        example: 'capture_123',
    })
    @ApiResponse({
        status: 200,
        description: 'Image file streamed successfully',
        content: {
            'image/png': {
                schema: {
                    type: 'string',
                    format: 'binary',
                },
            },
            'image/jpeg': {
                schema: {
                    type: 'string',
                    format: 'binary',
                },
            },
        },
    })
    @ApiResponse({
        status: 404,
        description:
            'Image not found or file does not exist at the specified path',
        schema: {
            type: 'object',
            properties: {
                statusCode: { type: 'number', example: 404 },
                message: { type: 'string', example: 'Image not found' },
                error: { type: 'string', example: 'Not Found' },
            },
        },
    })
    async getComponentImageFile(
        @Param('componentId') componentId: string,
        @Param('captureId') captureId: string,
        @Res({ passthrough: true }) response: Response,
    ): Promise<StreamableFile> {
        const image = await this.componentService.getImageFile(
            componentId,
            captureId,
        );

        // Azure-stored image — proxy the blob from Azure Blob Storage
        if (image.storageLocation === 'azure') {
            if (!image.azureBlobPath) {
                throw new NotFoundException(
                    `Azure blob path not set for image (componentId=${componentId}, captureId=${captureId})`,
                );
            }
            const { stream, contentType } =
                await this.azureStorageService.downloadBlob(
                    image.azureBlobPath,
                );
            const ext = path.extname(image.azureBlobPath) || '';
            response.set({
                'Content-Type': contentType,
                'Content-Disposition': `inline; filename="${componentId}_${captureId}${ext}"`,
            });
            return new StreamableFile(stream);
        }

        // Local-stored image — serve from disk
        if (!image.filepath) {
            throw new NotFoundException(
                `Image file not available (storage: ${image.storageLocation}, status: ${image.status})`,
            );
        }

        const contentType =
            mime.lookup(image.filepath) || 'application/octet-stream';
        const fileStream = createReadStream(image.filepath);

        response.set({
            'Content-Type': contentType,
            'Content-Disposition': `inline; filename="${componentId}_${captureId}${path.extname(image.filepath)}"`,
        });

        return new StreamableFile(fileStream);
    }

    @Get(':componentId/:captureId')
    @ApiOperation({ summary: 'Get component image result by capture ID' })
    @ApiParam({
        name: 'componentId',
        required: true,
        type: String,
        description: 'Unique identifier of the component',
        example: 'comp_123',
    })
    @ApiParam({
        name: 'captureId',
        required: true,
        type: String,
        description: 'Unique identifier of the capture',
        example: 'capture_123',
    })
    @ApiResponse({
        status: 200,
        description: 'Image results returned successfully',
        type: ImageResultEntity,
    })
    @ApiResponse({
        status: 404,
        description: 'Image result not found',
        schema: {
            type: 'object',
            properties: {
                statusCode: { type: 'number', example: 404 },
                message: { type: 'string', example: 'Image result not found' },
                error: { type: 'string', example: 'Not Found' },
            },
        },
    })
    async getComponentImageResult(
        @Param('componentId') componentId: string,
        @Param('captureId') captureId: string,
    ) {
        return this.componentService.getImageResult(componentId, captureId);
    }

    @Delete('clear-history')
    @ApiOperation({ summary: 'Clear all history by truncating all tables' })
    @ApiResponse({ status: 200, description: 'History cleared successfully' })
    async clearHistory(): Promise<{ message: string }> {
        await this.componentService.clearAllHistory();
        return { message: 'History cleared successfully' };
    }
}
