import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ConfigService } from '../config/config.service';
import { ImageResultLabelEntity } from '../image-result-label/image-result-label.entity';
import { ImageEntity } from '../image/image.entity';
import { ImageResultEntity } from '../inspection-result/image-result.entity';
import { InspectionResultEntity } from '../inspection-result/inspection-result.entity';
import {
    ComponentExportDataDto,
    DefectExportDataDto,
    ImageExportDataDto,
} from './dto/export-data.dto';
import * as ExcelJS from 'exceljs';
import * as archiver from 'archiver';
import * as fs from 'fs';
import * as path from 'path';

@Injectable()
export class ExportDataService {
    private readonly logger = new Logger(ExportDataService.name);

    constructor(
        @InjectRepository(InspectionResultEntity)
        private readonly inspectionResultRepository: Repository<InspectionResultEntity>,
        @InjectRepository(ImageEntity)
        private readonly imageRepository: Repository<ImageEntity>,
        @InjectRepository(ImageResultEntity)
        private readonly imageResultRepository: Repository<ImageResultEntity>,
        @InjectRepository(ImageResultLabelEntity)
        private readonly imageResultLabelRepository: Repository<ImageResultLabelEntity>,
        private readonly configService: ConfigService,
    ) {}

    /**
     * Export inspection results as JSON
     */
    async exportResultsJson(
        componentIds?: string[],
    ): Promise<ComponentExportDataDto[]> {
        this.logger.log('Exporting inspection results as JSON');
        const result = await this.aggregateComponentData(componentIds);
        return result;
    }

    /**
     * Export inspection results as CSV
     */
    async downloadResults(componentIds?: string[]): Promise<{ csv: string }> {
        this.logger.log(
            `Generating CSV for inspection results${componentIds ? ` (filtered: ${componentIds.length} components)` : ' (all components)'}`,
        );

        // Get aggregated component data
        const exportData = await this.aggregateComponentData(componentIds);

        if (exportData.length === 0) {
            throw new NotFoundException('No inspection results found');
        }

        // Get defect classes from configuration
        const defectClasses = this.getDefectClassesFromConfig();

        // Generate CSV
        const csv = this.generateCsv(exportData, defectClasses);

        this.logger.debug(
            `CSV generation completed: ${exportData.length} components, ${defectClasses.length} defect classes`,
        );

        return { csv };
    }

    /**
     * Get defect class names from configuration
     * Returns array of defect class names sorted by their numeric keys
     */
    private getDefectClassesFromConfig(): string[] {
        const labelsMapping = this.configService.bckLabelsMapping;

        if (!labelsMapping || typeof labelsMapping !== 'object') {
            this.logger.warn(
                'BCK_LABELS_MAPPING not configured, CSV will not include defect class columns',
            );
            return [];
        }

        // Extract defect class names and sort by numeric key
        const defectClasses = Object.entries(labelsMapping)
            .map(([key, value]) => ({
                key: parseInt(key, 10),
                name: value as string,
            }))
            .sort((a, b) => a.key - b.key)
            .map(item => item.name);

        return defectClasses;
    }

    /**
     * Get defect labels dynamically from BCK_LABELS_MAPPING
     * Returns array of label names sorted by their numeric keys
     */
    private getDefectLabels(): string[] {
        const labelsMapping = this.configService.bckLabelsMapping;

        if (!labelsMapping || typeof labelsMapping !== 'object') {
            this.logger.warn(
                'BCK_LABELS_MAPPING not configured, export will not include defect columns',
            );
            return [];
        }

        // Extract label names and sort by numeric key
        const labels = Object.entries(labelsMapping)
            .map(([key, value]) => ({
                key: parseInt(key, 10),
                name: value as string,
            }))
            .sort((a, b) => a.key - b.key)
            .map(item => item.name);

        return labels;
    }

    /**
     * Generate Worksheet 1: Subject Summary
     * One row per component with aggregated defect counts and percentages
     */
    private generateWorksheet1(
        worksheet: ExcelJS.Worksheet,
        data: ComponentExportDataDto[],
        defectLabels: string[],
    ): void {
        // Set worksheet name
        worksheet.name = 'Subject Summary';

        // Row 1: Parent headers (fixed columns + defect labels)
        const parentHeaders = [
            'Component ID',
            'Threshold',
            'Achieved Count',
            'Expected Images',
        ];

        // Add defect label parent headers (each label spans 2 columns: Count and %)
        defectLabels.forEach(label => {
            parentHeaders.push(label);
            parentHeaders.push(''); // Empty cell for merged header
        });

        const parentRow = worksheet.addRow(parentHeaders);
        parentRow.font = { bold: true, size: 12, color: { argb: 'FFFFFFFF' } };
        parentRow.fill = {
            type: 'pattern',
            pattern: 'solid',
            fgColor: { argb: 'FF0090D4' },
        };
        parentRow.alignment = { vertical: 'middle', horizontal: 'center' };

        // Merge cells for each defect label parent header
        let colIndex = 5; // Start after fixed columns (A, B, C, D)
        defectLabels.forEach(() => {
            worksheet.mergeCells(1, colIndex, 1, colIndex + 1);
            colIndex += 2;
        });

        // Row 2: Sub-headers (Count and % under each defect label)
        const subHeaders = [
            'Component ID',
            'Threshold',
            'Achieved Count',
            'Expected Images',
        ];

        defectLabels.forEach(() => {
            subHeaders.push('Count');
            subHeaders.push('Percentage(%)');
        });

        const subRow = worksheet.addRow(subHeaders);
        subRow.font = { bold: true, size: 11 };
        subRow.fill = {
            type: 'pattern',
            pattern: 'solid',
            fgColor: { argb: 'FFCCE5F0' },
        };
        subRow.alignment = { vertical: 'middle', horizontal: 'center' };

        // Merge fixed column headers vertically (rows 1 and 2)
        worksheet.mergeCells('A1:A2');
        worksheet.mergeCells('B1:B2');
        worksheet.mergeCells('C1:C2');
        worksheet.mergeCells('D1:D2');

        // Add data rows
        data.forEach(component => {
            const row: any[] = [
                component.componentId,
                component.stats.threshold ?? 'N/A', // Threshold from first label, or N/A if not available
                component.stats.processedImages, // Achieved Count (actually processed)
                component.stats.expectedImages, // Expected Images (from recipe/config)
            ];

            // Add defect counts and percentages
            defectLabels.forEach(label => {
                const count = component.stats.defectsBreakdown[label] || 0;
                const percentage =
                    component.stats.processedImages > 0
                        ? (count / component.stats.processedImages) * 100
                        : 0;

                row.push(count);
                row.push(parseFloat(percentage.toFixed(2)));
            });

            worksheet.addRow(row);
        });

        // Apply borders to all cells
        worksheet.eachRow(row => {
            row.eachCell(cell => {
                cell.border = {
                    top: { style: 'thin' },
                    left: { style: 'thin' },
                    bottom: { style: 'thin' },
                    right: { style: 'thin' },
                };
            });
        });

        // Auto-fit columns
        worksheet.columns.forEach(column => {
            if (!column?.eachCell) return;
            let maxLength = 0;
            column.eachCell({ includeEmpty: true }, cell => {
                const columnLength = cell.value
                    ? cell.value.toString().length
                    : 10;
                if (columnLength > maxLength) {
                    maxLength = columnLength;
                }
            });
            column.width = maxLength < 10 ? 10 : maxLength + 2;
        });

        // Freeze header rows (rows 1 and 2)
        worksheet.views = [
            { state: 'frozen', xSplit: 0, ySplit: 2, topLeftCell: 'A3' },
        ];
    }

    /**
     * Generate Worksheet 2: Image Details
     * One row per image with defect counts
     */
    private generateWorksheet2(
        worksheet: ExcelJS.Worksheet,
        data: ComponentExportDataDto[],
        defectLabels: string[],
    ): void {
        // Set worksheet name
        worksheet.name = 'Image Details';

        // Row 1: Parent headers (fixed columns + defect labels)
        const parentHeaders = ['Component ID', 'Image Name'];

        // Add defect label parent headers (each label is one column in this worksheet)
        defectLabels.forEach(label => {
            parentHeaders.push(label);
        });

        const parentRow = worksheet.addRow(parentHeaders);
        parentRow.font = { bold: true, size: 12, color: { argb: 'FFFFFFFF' } };
        parentRow.fill = {
            type: 'pattern',
            pattern: 'solid',
            fgColor: { argb: 'FF0090D4' },
        };
        parentRow.alignment = { vertical: 'middle', horizontal: 'center' };

        // Row 2: Sub-headers (Count under each defect label)
        const subHeaders = ['Component ID', 'Image Name'];

        defectLabels.forEach(() => {
            subHeaders.push('Count');
        });

        const subRow = worksheet.addRow(subHeaders);
        subRow.font = { bold: true, size: 11 };
        subRow.fill = {
            type: 'pattern',
            pattern: 'solid',
            fgColor: { argb: 'FFCCE5F0' },
        };
        subRow.alignment = { vertical: 'middle', horizontal: 'center' };

        // Merge fixed column headers vertically (rows 1 and 2)
        worksheet.mergeCells('A1:A2');
        worksheet.mergeCells('B1:B2');

        // Merge defect label columns vertically (rows 1 and 2)
        let colIndex = 3; // Start after Component ID and Image Name
        defectLabels.forEach(() => {
            const colLetter = String.fromCharCode(64 + colIndex); // Convert to Excel column letter
            worksheet.mergeCells(`${colLetter}1:${colLetter}2`);
            colIndex++;
        });

        // Add data rows - one per image
        data.forEach(component => {
            component.images.forEach(image => {
                // Extract filename and remove extension
                const filename =
                    image.filePath?.split('/').pop() || image.captureId;
                const imageName = filename.replace(
                    /\.(png|jpeg|jpg|bmp|tiff|gif)$/i,
                    '',
                );

                const row: any[] = [component.componentId, imageName];

                // Count defects per label for this image
                const defectCounts: Record<string, number> = {};
                defectLabels.forEach(label => {
                    defectCounts[label] = 0;
                });

                // Count defects from image.defects array
                if (image.defects && image.defects.length > 0) {
                    image.defects.forEach(defect => {
                        if (defectCounts[defect.class] !== undefined) {
                            defectCounts[defect.class]++;
                        }
                    });
                }

                // Add counts in same order as headers
                defectLabels.forEach(label => {
                    row.push(defectCounts[label]);
                });

                worksheet.addRow(row);
            });
        });

        // Apply borders to all cells
        worksheet.eachRow(row => {
            row.eachCell(cell => {
                cell.border = {
                    top: { style: 'thin' },
                    left: { style: 'thin' },
                    bottom: { style: 'thin' },
                    right: { style: 'thin' },
                };
            });
        });

        // Auto-fit columns
        worksheet.columns.forEach(column => {
            if (!column?.eachCell) return;
            let maxLength = 0;
            column.eachCell({ includeEmpty: true }, cell => {
                const columnLength = cell.value
                    ? cell.value.toString().length
                    : 10;
                if (columnLength > maxLength) {
                    maxLength = columnLength;
                }
            });
            column.width = maxLength < 10 ? 10 : maxLength + 2;
        });

        // Freeze header rows (rows 1 and 2)
        worksheet.views = [
            { state: 'frozen', xSplit: 0, ySplit: 2, topLeftCell: 'A3' },
        ];
    }

    /**
     * Generate CSV content from export data
     * Uses semicolon as separator for better Excel compatibility
     */
    private generateCsv(
        data: ComponentExportDataDto[],
        defectClasses: string[],
    ): string {
        // Standard headers
        const standardHeaders = [
            'Timestamp',
            'Component ID',
            'Overall Result',
            'Total Images',
            'Images NOK',
            'Defects Total',
        ];

        // Dynamic headers for defect classes
        const dynamicHeaders = defectClasses.map(
            className => `Count [${className}]`,
        );

        // Combine all headers
        const headers = [...standardHeaders, ...dynamicHeaders];

        // Generate rows
        const rows = data.map(component => {
            // Standard values
            const standardValues = [
                this.escapeCsvValue(component.timestamp), // Already ISO 8601
                this.escapeCsvValue(component.componentId),
                this.escapeCsvValue(component.resultOverall),
                component.stats.totalImages.toString(),
                component.stats.imagesNok.toString(),
                component.stats.defectsTotal.toString(),
            ];

            // Dynamic values - get count for each defect class
            const dynamicValues = defectClasses.map(className => {
                const count = component.stats.defectsBreakdown[className] || 0;
                return count.toString();
            });

            // Combine all values
            const allValues = [...standardValues, ...dynamicValues];

            // Join with semicolon
            return allValues.join(';');
        });

        // Combine header and rows
        const csvContent = [headers.join(';'), ...rows].join('\n');

        return csvContent;
    }

    /**
     * Escape CSV value if it contains special characters
     * Uses semicolon as separator, so we need to escape semicolons and newlines
     */
    private escapeCsvValue(value: string): string {
        if (value === null || value === undefined) {
            return '';
        }

        const stringValue = String(value);

        // If value contains semicolon, newline, or double quote, wrap in quotes and escape quotes
        if (
            stringValue.includes(';') ||
            stringValue.includes('\n') ||
            stringValue.includes('\r') ||
            stringValue.includes('"')
        ) {
            // Escape double quotes by doubling them
            return `"${stringValue.replace(/"/g, '""')}"`;
        }

        return stringValue;
    }

    /**
     * Generate CSV for Data Export tab — matches Excel structure exactly
     * Section 1: Subject Summary (one row per component)
     * Section 2: Image Details (one row per image)
     */
    private generateDataExportCsv(
        data: ComponentExportDataDto[],
        defectLabels: string[],
    ): string {
        const e = (v: string) => this.escapeCsvValueComma(v);
        const lines: string[] = [];

        // ── Section 1: Subject Summary ──────────────────────────────────────
        lines.push('[Subject Summary]');

        const summaryHeaders = [
            'Component ID',
            'Threshold',
            'Achieved Count',
            'Expected Images',
        ];
        defectLabels.forEach(label => {
            summaryHeaders.push(`${label} Count`);
            summaryHeaders.push(`${label} Percentage(%)`);
        });
        lines.push(summaryHeaders.map(h => e(h)).join(','));

        data.forEach(component => {
            const row: string[] = [
                e(component.componentId),
                e(String(component.stats.threshold ?? 'N/A')),
                component.stats.processedImages.toString(),
                component.stats.expectedImages.toString(),
            ];
            defectLabels.forEach(label => {
                const count = component.stats.defectsBreakdown[label] || 0;
                const percentage =
                    component.stats.processedImages > 0
                        ? parseFloat(
                              (
                                  (count / component.stats.processedImages) *
                                  100
                              ).toFixed(2),
                          )
                        : 0;
                row.push(count.toString());
                row.push(percentage.toString());
            });
            lines.push(row.join(','));
        });

        // ── Section 2: Image Details ─────────────────────────────────────────
        lines.push('');
        lines.push('[Image Details]');

        const imageHeaders = ['Component ID', 'Image Name'];
        defectLabels.forEach(label => imageHeaders.push(`${label} Count`));
        lines.push(imageHeaders.map(h => e(h)).join(','));

        data.forEach(component => {
            component.images.forEach(image => {
                const filename =
                    image.filePath?.split('/').pop() || image.captureId;
                const imageName = filename.replace(
                    /\.(png|jpeg|jpg|bmp|tiff|gif)$/i,
                    '',
                );

                const row: string[] = [e(component.componentId), e(imageName)];

                const defectCounts: Record<string, number> = {};
                defectLabels.forEach(label => {
                    defectCounts[label] = 0;
                });
                if (image.defects && image.defects.length > 0) {
                    image.defects.forEach(defect => {
                        if (defectCounts[defect.class] !== undefined) {
                            defectCounts[defect.class]++;
                        }
                    });
                }

                defectLabels.forEach(label => {
                    row.push(defectCounts[label].toString());
                });

                lines.push(row.join(','));
            });
        });

        // UTF-8 BOM + CRLF for Excel/Google Sheets compatibility
        return '\uFEFF' + lines.join('\r\n');
    }

    /**
     * Escape CSV value using comma as separator
     */
    private escapeCsvValueComma(value: string): string {
        if (value === null || value === undefined) {
            return '';
        }
        const stringValue = String(value);
        if (
            stringValue.includes(',') ||
            stringValue.includes('\n') ||
            stringValue.includes('\r') ||
            stringValue.includes('"')
        ) {
            return `"${stringValue.replace(/"/g, '""')}"`;
        }
        return stringValue;
    }

    /**
     * Extract camera identifier from image filename or captureId
     */
    private extractCameraFromImage(image: ImageEntity): string {
        // Try filename pattern: *cam* or *camera*
        const camMatch = image.filename.match(/(?:cam|camera)[\s_-]?(\d+)/i);
        if (camMatch) {
            return `Cam${camMatch[1]}`;
        }

        // Try captureId pattern
        const captureMatch = image.captureId.match(
            /(?:cam|camera)[\s_-]?(\d+)/i,
        );
        if (captureMatch) {
            return `Cam${captureMatch[1]}`;
        }

        return 'Unknown';
    }

    /**
     * Calculate image index per camera for a group of images
     */
    private calculateImageIndices(images: ImageEntity[]): Map<string, number> {
        const cameraGroups = new Map<string, ImageEntity[]>();

        // Group by camera
        images.forEach(img => {
            const camera = this.extractCameraFromImage(img);
            if (!cameraGroups.has(camera)) {
                cameraGroups.set(camera, []);
            }
            cameraGroups.get(camera)!.push(img);
        });

        // Sort each group by captureDate and assign indices
        const indices = new Map<string, number>();
        cameraGroups.forEach((group, _camera) => {
            group.sort(
                (a, b) => a.captureDate.getTime() - b.captureDate.getTime(),
            );
            group.forEach((img, idx) => {
                const key = `${img.componentId}_${img.captureId}`;
                indices.set(key, idx + 1);
            });
        });

        return indices;
    }

    /**
     * Aggregate component data for XLSX export with date filtering
     */
    async aggregateComponentDataForXlsx(
        componentIds?: string[],
        dateFrom?: Date,
        dateTo?: Date,
    ): Promise<ComponentExportDataDto[]> {
        this.logger.log(
            `Aggregating XLSX export data for ${componentIds ? componentIds.length : 'all'} components`,
        );

        // Build query for inspection results
        const queryBuilder =
            this.inspectionResultRepository.createQueryBuilder('ir');

        if (componentIds && componentIds.length > 0) {
            queryBuilder.where('ir.componentId IN (:...componentIds)', {
                componentIds,
            });
        }

        // Add date range filters
        if (dateFrom) {
            queryBuilder.andWhere('ir.createdAt >= :dateFrom', { dateFrom });
        }
        if (dateTo) {
            queryBuilder.andWhere('ir.createdAt <= :dateTo', { dateTo });
        }

        const inspectionResults = await queryBuilder.getMany();

        if (inspectionResults.length === 0) {
            return [];
        }

        const componentIdsList = inspectionResults.map(ir => ir.componentId);

        // Get all images for these components
        const images = await this.imageRepository.find({
            where: componentIdsList.map(id => ({ componentId: id })),
            order: { captureDate: 'ASC' },
        });

        // Get all image results with labels
        const imageResults = await this.imageResultRepository.find({
            where: inspectionResults.map(ir => ({
                inspectionResultId: ir.id,
            })),
            relations: ['imageResultLabels'],
        });

        // Create maps for quick lookup
        const imagesByComponentId = new Map<string, ImageEntity[]>();
        images.forEach(img => {
            if (!imagesByComponentId.has(img.componentId)) {
                imagesByComponentId.set(img.componentId, []);
            }
            imagesByComponentId.get(img.componentId)!.push(img);
        });

        const imageResultsByImageId = new Map<number, ImageResultEntity>();
        imageResults.forEach(ir => {
            imageResultsByImageId.set(ir.imageId, ir);
        });

        // Calculate image indices per camera
        const imageIndices = this.calculateImageIndices(images);

        // Aggregate data per component
        const exportData: ComponentExportDataDto[] = [];

        for (const inspectionResult of inspectionResults) {
            const componentImages =
                imagesByComponentId.get(inspectionResult.componentId) || [];

            // Calculate statistics
            const imageResultsForComponent = componentImages
                .map(img => imageResultsByImageId.get(img.id))
                .filter(ir => ir !== undefined) as ImageResultEntity[];

            const imagesNok = imageResultsForComponent.filter(
                ir => Number(ir.resultCode) === 1,
            ).length;

            // Count defects by class and extract first threshold
            const defectsBreakdown: Record<string, number> = {};
            let defectsTotal = 0;
            let threshold: number | undefined = undefined;

            imageResultsForComponent.forEach(ir => {
                const imageLabels = ir.imageResultLabels || [];
                imageLabels.forEach(label => {
                    defectsTotal++;
                    defectsBreakdown[label.label] =
                        (defectsBreakdown[label.label] || 0) + 1;

                    // Extract first threshold found
                    if (
                        threshold === undefined &&
                        label.thresholdUsed !== null &&
                        label.thresholdUsed !== undefined
                    ) {
                        threshold = label.thresholdUsed;
                    }
                });
            });

            const componentHasNokImages = imageResultsForComponent.some(
                ir => Number(ir.resultCode) === 1,
            );
            // Build images array
            const imagesData: ImageExportDataDto[] = componentImages.map(
                img => {
                    const imageResult = imageResultsByImageId.get(img.id);

                    const imageLabels = imageResult?.imageResultLabels || [];

                    const key = `${img.componentId}_${img.captureId}`;
                    const imageIdx = imageIndices.get(key) || 1;

                    const defects: DefectExportDataDto[] = imageLabels.map(
                        label => ({
                            class: label.label,
                            confidence: label.confidence,
                            xy: label.xy,
                        }),
                    );
                    const resultCode = imageResult?.resultCode ?? 0;

                    return {
                        sourceCamera: this.extractCameraFromImage(img),
                        imageIdxPerCamera: imageIdx,
                        result: Number(resultCode) === 1 ? 'NOK' : 'OK',
                        filePath: img.filepath,
                        captureId: img.captureId,
                        defects: defects.length > 0 ? defects : undefined,
                    };
                },
            );

            const exportItem = {
                componentId: inspectionResult.componentId,
                resultOverall: componentHasNokImages ? 'NOK' : 'OK',
                timestamp: inspectionResult.createdAt.toISOString(),
                stats: {
                    totalImages: componentImages.length,
                    imagesNok,
                    defectsTotal,
                    defectsBreakdown,
                    processedImages: inspectionResult.processedImages,
                    expectedImages: inspectionResult.totalImages,
                    threshold,
                },
                images: imagesData,
            };
            exportData.push(exportItem as ComponentExportDataDto);
        }

        return exportData;
    }

    /**
     * Aggregate component data for export
     */
    async aggregateComponentData(
        componentIds?: string[],
    ): Promise<ComponentExportDataDto[]> {
        this.logger.log(
            `Aggregating export data for ${componentIds ? componentIds.length : 'all'} components`,
        );

        // Build query for inspection results
        const queryBuilder =
            this.inspectionResultRepository.createQueryBuilder('ir');

        if (componentIds && componentIds.length > 0) {
            queryBuilder.where('ir.componentId IN (:...componentIds)', {
                componentIds,
            });
        }

        const inspectionResults = await queryBuilder.getMany();

        if (inspectionResults.length === 0) {
            return [];
        }

        const componentIdsList = inspectionResults.map(ir => ir.componentId);

        // Get all images for these components
        const images = await this.imageRepository.find({
            where: componentIdsList.map(id => ({ componentId: id })),
            order: { captureDate: 'ASC' },
        });

        // Get all image results with labels
        const imageResults = await this.imageResultRepository.find({
            where: inspectionResults.map(ir => ({
                inspectionResultId: ir.id,
            })),
            relations: ['imageResultLabels'],
        });

        // Create maps for quick lookup
        const imagesByComponentId = new Map<string, ImageEntity[]>();
        images.forEach(img => {
            if (!imagesByComponentId.has(img.componentId)) {
                imagesByComponentId.set(img.componentId, []);
            }
            imagesByComponentId.get(img.componentId)!.push(img);
        });

        const imageResultsByImageId = new Map<number, ImageResultEntity>();
        imageResults.forEach(ir => {
            imageResultsByImageId.set(ir.imageId, ir);
        });

        // Calculate image indices per camera
        const imageIndices = this.calculateImageIndices(images);

        // Aggregate data per component
        const exportData: ComponentExportDataDto[] = [];

        for (const inspectionResult of inspectionResults) {
            const componentImages =
                imagesByComponentId.get(inspectionResult.componentId) || [];

            // Calculate statistics
            const imageResultsForComponent = componentImages
                .map(img => imageResultsByImageId.get(img.id))
                .filter(ir => ir !== undefined) as ImageResultEntity[];

            const imagesNok = imageResultsForComponent.filter(
                ir => Number(ir.resultCode) === 1,
            ).length;

            // Count defects by class and extract first threshold
            const defectsBreakdown: Record<string, number> = {};
            let defectsTotal = 0;
            let threshold: number | undefined = undefined;

            imageResultsForComponent.forEach(ir => {
                const imageLabels = ir.imageResultLabels || [];
                imageLabels.forEach(label => {
                    defectsTotal++;
                    defectsBreakdown[label.label] =
                        (defectsBreakdown[label.label] || 0) + 1;

                    // Extract first threshold found
                    if (
                        threshold === undefined &&
                        label.thresholdUsed !== null &&
                        label.thresholdUsed !== undefined
                    ) {
                        threshold = label.thresholdUsed;
                    }
                });
            });

            const componentHasNokImages = imageResultsForComponent.some(
                ir => Number(ir.resultCode) === 1,
            );
            // Build images array
            const imagesData: ImageExportDataDto[] = componentImages.map(
                img => {
                    const imageResult = imageResultsByImageId.get(img.id);

                    const imageLabels = imageResult?.imageResultLabels || [];

                    const key = `${img.componentId}_${img.captureId}`;
                    const imageIdx = imageIndices.get(key) || 1;

                    const defects: DefectExportDataDto[] = imageLabels.map(
                        label => ({
                            class: label.label,
                            confidence: label.confidence,
                            xy: label.xy, // Already an array (JSON column)
                        }),
                    );
                    const resultCode = imageResult?.resultCode ?? 0;

                    return {
                        sourceCamera: this.extractCameraFromImage(img),
                        imageIdxPerCamera: imageIdx,
                        result: Number(resultCode) === 1 ? 'NOK' : 'OK',
                        filePath: img.filepath,
                        captureId: img.captureId,
                        defects: defects.length > 0 ? defects : undefined,
                    };
                },
            );

            const exportItem = {
                componentId: inspectionResult.componentId,
                resultOverall: componentHasNokImages ? 'NOK' : 'OK',
                timestamp: inspectionResult.createdAt.toISOString(),
                stats: {
                    totalImages: componentImages.length,
                    imagesNok,
                    defectsTotal,
                    defectsBreakdown,
                    threshold,
                },
                images: imagesData,
            };
            exportData.push(exportItem as ComponentExportDataDto);
        }

        return exportData;
    }

    /**
     * Export inspection results as CSV with date/component filters
     */
    async exportFilteredCsv(
        componentIds?: string[],
        dateFrom?: Date,
        dateTo?: Date,
    ): Promise<{ csv: string }> {
        this.logger.log('Generating filtered CSV export');

        const exportData = await this.aggregateComponentDataForXlsx(
            componentIds,
            dateFrom,
            dateTo,
        );

        if (exportData.length === 0) {
            throw new NotFoundException('No inspection results found');
        }

        const defectLabels = this.getDefectLabels();
        const csv = this.generateDataExportCsv(exportData, defectLabels);

        return { csv };
    }

    /**
     * Export inspection results as CSV with images in a ZIP file
     */
    async exportCsvWithImages(
        componentIds?: string[],
        dateFrom?: Date,
        dateTo?: Date,
    ): Promise<Buffer> {
        this.logger.log('Generating CSV export with images (ZIP)');

        const { csv } = await this.exportFilteredCsv(
            componentIds,
            dateFrom,
            dateTo,
        );

        const exportData = await this.aggregateComponentDataForXlsx(
            componentIds,
            dateFrom,
            dateTo,
        );

        // Collect all image file paths
        const imagePaths: string[] = [];
        exportData.forEach(component => {
            component.images.forEach(image => {
                if (image.filePath && fs.existsSync(image.filePath)) {
                    imagePaths.push(image.filePath);
                } else {
                    this.logger.warn(`Image file not found: ${image.filePath}`);
                }
            });
        });

        return new Promise<Buffer>((resolve, reject) => {
            const archive = archiver('zip', { zlib: { level: 9 } });
            const chunks: Buffer[] = [];

            archive.on('data', (chunk: Buffer) => chunks.push(chunk));
            archive.on('end', () => resolve(Buffer.concat(chunks)));
            archive.on('error', err => {
                this.logger.error(`ZIP creation failed: ${err.message}`);
                reject(err);
            });

            archive.append(Buffer.from(csv, 'utf-8'), {
                name: 'inspection-results.csv',
            });

            imagePaths.forEach(imagePath => {
                try {
                    const fileName = path.basename(imagePath);
                    const componentId = path.basename(path.dirname(imagePath));
                    archive.file(imagePath, {
                        name: `images/${componentId}/${fileName}`,
                    });
                } catch (error) {
                    this.logger.warn(
                        `Failed to add image to ZIP: ${imagePath}`,
                        error,
                    );
                }
            });

            archive.finalize();
        });
    }

    /**
     * Export inspection results as XLSX
     */
    async exportXlsx(
        componentIds?: string[],
        dateFrom?: Date,
        dateTo?: Date,
    ): Promise<Buffer> {
        this.logger.log('Generating XLSX export');

        // Get aggregated data with filters
        const exportData = await this.aggregateComponentDataForXlsx(
            componentIds,
            dateFrom,
            dateTo,
        );

        if (exportData.length === 0) {
            throw new NotFoundException('No inspection results found');
        }

        // Get defect labels from configuration
        const defectLabels = this.getDefectLabels();

        // Create workbook
        const workbook = new ExcelJS.Workbook();
        workbook.creator = 'AI.SEE Line Inspector';
        workbook.created = new Date();

        // Generate Worksheet 1: Subject Summary
        const worksheet1 = workbook.addWorksheet('Subject Summary');
        this.generateWorksheet1(worksheet1, exportData, defectLabels);

        // Generate Worksheet 2: Image Details
        const worksheet2 = workbook.addWorksheet('Image Details');
        this.generateWorksheet2(worksheet2, exportData, defectLabels);

        // Write to buffer
        const buffer = await workbook.xlsx.writeBuffer();

        this.logger.debug(
            `XLSX export completed: ${exportData.length} components, ${defectLabels.length} defect labels`,
        );

        return Buffer.from(buffer);
    }

    /**
     * Export inspection results as XLSX with images in a ZIP file
     */
    async exportXlsxWithImages(
        componentIds?: string[],
        dateFrom?: Date,
        dateTo?: Date,
    ): Promise<Buffer> {
        this.logger.log('Generating XLSX export with images (ZIP)');

        // Generate XLSX file
        const xlsxBuffer = await this.exportXlsx(
            componentIds,
            dateFrom,
            dateTo,
        );

        // Get aggregated data to collect image paths
        const exportData = await this.aggregateComponentDataForXlsx(
            componentIds,
            dateFrom,
            dateTo,
        );

        // Collect all image file paths
        const imagePaths: string[] = [];
        exportData.forEach(component => {
            component.images.forEach(image => {
                if (image.filePath && fs.existsSync(image.filePath)) {
                    imagePaths.push(image.filePath);
                } else {
                    this.logger.warn(`Image file not found: ${image.filePath}`);
                }
            });
        });

        this.logger.debug(
            `Creating ZIP with ${imagePaths.length} images out of ${exportData.reduce((sum, c) => sum + c.images.length, 0)} total`,
        );

        // Create ZIP file
        return new Promise<Buffer>((resolve, reject) => {
            const archive = archiver('zip', {
                zlib: { level: 9 }, // Maximum compression
            });

            const chunks: Buffer[] = [];

            archive.on('data', (chunk: Buffer) => {
                chunks.push(chunk);
            });

            archive.on('end', () => {
                const buffer = Buffer.concat(chunks);
                this.logger.debug(`ZIP file created: ${buffer.length} bytes`);
                resolve(buffer);
            });

            archive.on('error', err => {
                this.logger.error(`ZIP creation failed: ${err.message}`);
                reject(err);
            });

            // Add XLSX file to ZIP
            archive.append(xlsxBuffer, {
                name: 'inspection-results.xlsx',
            });

            // Add images to ZIP
            imagePaths.forEach(imagePath => {
                try {
                    const fileName = path.basename(imagePath);
                    const componentId = path.basename(path.dirname(imagePath));
                    const zipPath = `images/${componentId}/${fileName}`;

                    archive.file(imagePath, { name: zipPath });
                } catch (error) {
                    this.logger.warn(
                        `Failed to add image to ZIP: ${imagePath}`,
                        error,
                    );
                }
            });

            // Finalize the archive
            archive.finalize();
        });
    }
}
