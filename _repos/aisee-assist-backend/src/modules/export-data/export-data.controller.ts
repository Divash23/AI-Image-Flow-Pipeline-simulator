import { Controller, Get, Query, Res } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiQuery, ApiResponse } from '@nestjs/swagger';
import { Response } from 'express';
import { ExportDataService } from './export-data.service';
import { ComponentExportDataDto } from './dto/export-data.dto';
import { ExportXlsxDto } from './dto/export-xlsx.dto';

@ApiTags('exports')
@Controller('exports')
export class ExportDataController {
    constructor(private readonly exportDataService: ExportDataService) {}

    /**
     * Generate dynamic filename based on filters
     */
    private generateFilename(
        dateFrom?: Date,
        dateTo?: Date,
        componentIds?: string[],
        extension: 'xlsx' | 'zip' | 'csv' = 'xlsx',
    ): string {
        const parts: string[] = ['inspection-results'];

        // Add date range if present
        if (dateFrom || dateTo) {
            const fromStr = dateFrom
                ? dateFrom.toISOString().split('T')[0]
                : 'start';
            const toStr = dateTo ? dateTo.toISOString().split('T')[0] : 'end';
            parts.push(`${fromStr}_to_${toStr}`);
        }

        // Add component IDs if present (max 3, then "multiple")
        if (componentIds && componentIds.length > 0) {
            if (componentIds.length <= 3) {
                parts.push(componentIds.join('-'));
            } else {
                parts.push(`${componentIds.length}-components`);
            }
        }

        return `${parts.join('_')}.${extension}`;
    }

    @Get('json')
    @ApiOperation({ summary: 'Export inspection results as JSON' })
    @ApiResponse({
        status: 200,
        description: 'JSON export returned successfully',
        type: [ComponentExportDataDto],
    })
    @ApiQuery({
        name: 'componentIds',
        required: false,
        type: [String],
        isArray: true,
        description: 'Filter by component IDs',
    })
    async exportResultsJson(
        @Query('componentIds') componentIds?: string | string[],
    ): Promise<ComponentExportDataDto[]> {
        const ids = componentIds
            ? ([] as string[]).concat(componentIds)
            : undefined;
        return this.exportDataService.exportResultsJson(ids);
    }

    @Get('csv')
    @ApiOperation({ summary: 'Download inspection results as CSV' })
    @ApiQuery({
        name: 'componentIds',
        required: false,
        type: [String],
        isArray: true,
        description: 'Filter by component IDs',
    })
    @ApiResponse({
        status: 200,
        description: 'CSV file returned successfully',
        content: {
            'text/csv': {
                schema: {
                    type: 'string',
                    format: 'binary',
                },
            },
        },
    })
    async downloadResults(
        @Res() response: Response,
        @Query('componentIds') componentIds?: string | string[],
    ) {
        const ids = componentIds
            ? ([] as string[]).concat(componentIds)
            : undefined;
        const { csv } = await this.exportDataService.downloadResults(ids);

        response.setHeader('Content-Type', 'text/csv; charset=utf-8');
        response.setHeader(
            'Content-Disposition',
            'attachment; filename="inspection-results.csv"',
        );
        return response.send(csv);
    }

    @Get('xlsx')
    @ApiOperation({
        summary: 'Download inspection results as XLSX or ZIP (with images)',
    })
    @ApiQuery({
        name: 'dateFrom',
        required: false,
        type: String,
        description: 'Start date for filtering (ISO 8601 format)',
        example: '2024-01-01T00:00:00.000Z',
    })
    @ApiQuery({
        name: 'dateTo',
        required: false,
        type: String,
        description: 'End date for filtering (ISO 8601 format)',
        example: '2024-12-31T23:59:59.999Z',
    })
    @ApiQuery({
        name: 'componentIds',
        required: false,
        type: [String],
        isArray: true,
        description: 'Filter by component IDs',
    })
    @ApiQuery({
        name: 'includeImages',
        required: false,
        type: Boolean,
        description: 'Include images in ZIP file',
        example: false,
    })
    @ApiQuery({
        name: 'format',
        required: false,
        type: String,
        description: 'File format: xlsx (default) or csv',
        example: 'xlsx',
    })
    @ApiResponse({
        status: 200,
        description:
            'XLSX file or ZIP file (with images) returned successfully',
        content: {
            'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet':
                {
                    schema: {
                        type: 'string',
                        format: 'binary',
                    },
                },
            'application/zip': {
                schema: {
                    type: 'string',
                    format: 'binary',
                },
            },
        },
    })
    async exportXlsx(
        @Res() response: Response,
        @Query('dateFrom') dateFrom?: string,
        @Query('dateTo') dateTo?: string,
        @Query('componentIds') componentIds?: string | string[],
        @Query('includeImages') includeImages?: string | boolean,
        @Query('format') format?: string,
    ) {
        // Parse filters
        const filters: ExportXlsxDto = {
            dateFrom,
            dateTo,
            componentIds: componentIds
                ? ([] as string[]).concat(componentIds)
                : undefined,
            includeImages:
                includeImages === 'true' || includeImages === true
                    ? true
                    : false,
            format: format === 'csv' ? 'csv' : 'xlsx',
        };

        // Parse dates
        const dateFromParsed = filters.dateFrom
            ? new Date(filters.dateFrom)
            : undefined;
        const dateToParsed = filters.dateTo
            ? new Date(filters.dateTo)
            : undefined;

        let buffer: Buffer;
        let contentType: string;
        let filename: string;

        if (filters.format === 'csv') {
            if (filters.includeImages) {
                // CSV + images in ZIP
                buffer = await this.exportDataService.exportCsvWithImages(
                    filters.componentIds,
                    dateFromParsed,
                    dateToParsed,
                );
                contentType = 'application/zip';
                filename = this.generateFilename(
                    dateFromParsed,
                    dateToParsed,
                    filters.componentIds,
                    'zip',
                );
            } else {
                // CSV only
                const { csv } = await this.exportDataService.exportFilteredCsv(
                    filters.componentIds,
                    dateFromParsed,
                    dateToParsed,
                );
                response.setHeader('Content-Type', 'text/csv; charset=utf-8');
                response.setHeader(
                    'Content-Disposition',
                    `attachment; filename="${this.generateFilename(dateFromParsed, dateToParsed, filters.componentIds, 'csv')}"`,
                );
                return response.send(csv);
            }
        } else if (filters.includeImages) {
            // XLSX + images in ZIP
            buffer = await this.exportDataService.exportXlsxWithImages(
                filters.componentIds,
                dateFromParsed,
                dateToParsed,
            );
            contentType = 'application/zip';
            filename = this.generateFilename(
                dateFromParsed,
                dateToParsed,
                filters.componentIds,
                'zip',
            );
        } else {
            // XLSX only
            buffer = await this.exportDataService.exportXlsx(
                filters.componentIds,
                dateFromParsed,
                dateToParsed,
            );
            contentType =
                'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
            filename = this.generateFilename(
                dateFromParsed,
                dateToParsed,
                filters.componentIds,
                'xlsx',
            );
        }

        response.setHeader('Content-Type', contentType);
        response.setHeader(
            'Content-Disposition',
            `attachment; filename="${filename}"`,
        );
        return response.send(buffer);
    }
}
