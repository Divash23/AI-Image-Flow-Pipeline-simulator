import {
    Injectable,
    Logger,
    NotFoundException,
    BadRequestException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ManualInspectionDto } from './dto/manual-inspection.dto';
import { ManualAnnotationsDto } from './dto/manual-annotations.dto';
import { ImageEntity } from '../image/image.entity';
import { ImageResultEntity } from '../inspection-result/image-result.entity';
import { InspectionResultEntity } from '../inspection-result/inspection-result.entity';
import { ConfigService } from '../config/config.service';
import { AzureStorageService } from '../azure-storage/azure-storage.service';
import * as sharp from 'sharp';
import { Readable } from 'stream';
import { ImageResultLabelEntity } from '../image-result-label/image-result-label.entity';
import { ZeroMqImsService } from '../zeromq/zeromq-ims/zeromq-ims.service';
import { ZeroMqService } from '../zeromq/zeromq.service';
import { v4 as uuidv4 } from 'uuid';
import { QueryDeepPartialEntity } from 'typeorm/query-builder/QueryPartialEntity';
import { SettingsService } from '../settings/settings.service';
import * as fs from 'fs/promises';

@Injectable()
export class ManualInspectionService {
    private readonly logger = new Logger(ManualInspectionService.name);

    constructor(
        private readonly zeroMqImsService: ZeroMqImsService,
        private readonly zeroMqService: ZeroMqService,
        private readonly configService: ConfigService,
        private readonly azureStorageService: AzureStorageService,
        private readonly settingsService: SettingsService,
        @InjectRepository(ImageEntity)
        private readonly imageRepository: Repository<ImageEntity>,
        @InjectRepository(ImageResultEntity)
        private readonly imageResultRepository: Repository<ImageResultEntity>,
        @InjectRepository(InspectionResultEntity)
        private readonly inspectionResultRepository: Repository<InspectionResultEntity>,
        @InjectRepository(ImageResultLabelEntity)
        private readonly imageResultLabelRepository: Repository<ImageResultLabelEntity>,
    ) {}

    private async getImageDimensions(
        image: ImageEntity,
    ): Promise<{ width: number; height: number }> {
        let sharpInput: string | Buffer;

        if (image.storageLocation === 'azure' && image.azureBlobPath) {
            const { stream } = await this.azureStorageService.downloadBlob(
                image.azureBlobPath,
            );
            sharpInput = await new Promise<Buffer>((resolve, reject) => {
                const chunks: Buffer[] = [];
                (stream as Readable).on('data', chunk => chunks.push(chunk));
                (stream as Readable).on('end', () =>
                    resolve(Buffer.concat(chunks)),
                );
                (stream as Readable).on('error', reject);
            });
        } else if (image.filepath) {
            sharpInput = image.filepath;
        } else {
            throw new Error(
                `Image ID ${image.id} has no filepath or azureBlobPath`,
            );
        }

        const metadata = await sharp(sharpInput).metadata();
        if (!metadata.width || !metadata.height) {
            throw new Error(
                `Failed to extract image dimensions for image ID ${image.id}`,
            );
        }
        return { width: metadata.width, height: metadata.height };
    }

    private async getImageBuffer(image: ImageEntity): Promise<Buffer> {
        if (image.storageLocation === 'azure' && image.azureBlobPath) {
            const { stream } = await this.azureStorageService.downloadBlob(
                image.azureBlobPath,
            );
            return await new Promise<Buffer>((resolve, reject) => {
                const chunks: Buffer[] = [];
                (stream as Readable).on('data', chunk => chunks.push(chunk));
                (stream as Readable).on('end', () =>
                    resolve(Buffer.concat(chunks)),
                );
                (stream as Readable).on('error', reject);
            });
        } else if (image.filepath) {
            return await fs.readFile(image.filepath);
        } else {
            throw new Error(
                `Image ID ${image.id} has no filepath or azureBlobPath`,
            );
        }
    }

    private async findOrCreateImageResult(
        image: ImageEntity,
    ): Promise<ImageResultEntity> {
        let imageResult = await this.imageResultRepository.findOne({
            where: {
                image: { id: image.id },
                type: 'manual',
            },
            relations: ['image'],
        });

        if (!imageResult) {
            const inspectionResult =
                await this.inspectionResultRepository.findOneOrFail({
                    where: { componentId: image.componentId },
                });
            await this.imageResultRepository.insert({
                imageId: image.id,
                type: 'manual',
                inspectionResultId: inspectionResult.id,
                resultJson: {
                    labels: {},
                    version: 2,
                },
                resultCode: 0,
                captureDate: new Date(),
            });
            imageResult = await this.imageResultRepository.findOneOrFail({
                where: {
                    image: { id: image.id },
                    type: 'manual',
                },
                relations: ['image'],
            });
        }

        return imageResult;
    }

    /**
     * Triggers a camera capture by sending a TRIGGER message to the camera's ZeroMQ endpoint
     * @param cameraIndex Index of the camera to trigger
     * @returns A success message
     */
    async triggerCameraCapture(
        cameraIndex: number,
    ): Promise<{ success: boolean; message: string }> {
        this.logger.log(
            `Received trigger request for camera index: ${cameraIndex}`,
        );

        // Check if the camera exists in configuration
        if (this.configService.cameras.length === 0) {
            this.logger.warn('No cameras configured. Cannot trigger camera.');
            throw new BadRequestException('No cameras configured');
        }

        if (
            cameraIndex < 0 ||
            cameraIndex >= this.configService.cameras.length
        ) {
            throw new NotFoundException(
                `Camera with index ${cameraIndex} not found in configuration`,
            );
        }

        const cameraAddress = this.configService.cameras[cameraIndex];
        this.logger.debug(`Found camera address: ${cameraAddress}`);

        try {
            // Create a socket and connect to the camera's ZeroMQ endpoint
            const socket = this.zeroMqService.createSocket('req');
            this.zeroMqService.connectSocket(socket, cameraAddress);

            // Send the TRIGGER message
            await this.zeroMqService.sendMessage(
                socket,
                JSON.stringify({
                    // to make sure that all cameras are triggered for the same component id
                    componentId: Date.now().toString(),
                }),
            );

            // Close the socket
            this.zeroMqService.closeSocket(socket);

            this.logger.log(
                `Successfully triggered capture for camera index: ${cameraIndex}`,
            );

            return {
                success: true,
                message: `Successfully triggered capture for camera index: ${cameraIndex}`,
            };
        } catch (error) {
            this.logger.error(
                `Failed to trigger camera capture: ${(error as Error).message}`,
                (error as Error).stack,
            );
            throw new BadRequestException(
                `Failed to trigger camera capture: ${(error as Error).message}`,
            );
        }
    }

    /**
     * Triggers capture for all configured cameras
     * @returns A success message with details about triggered cameras
     */
    async triggerAllCameras(): Promise<{
        success: boolean;
        message: string;
        results: Array<{ index: number; success: boolean; error?: string }>;
    }> {
        this.logger.log('Triggering all cameras');

        const results: Array<{
            index: number;
            success: boolean;
            error?: string;
        }> = [];
        const cameras = this.configService.cameras;

        if (cameras.length === 0) {
            this.logger.warn(
                'No cameras configured. Cannot trigger any cameras.',
            );
            return {
                success: false,
                message: 'No cameras configured',
                results: [],
            };
        }

        // Trigger each camera
        for (let i = 0; i < cameras.length; i++) {
            try {
                await this.triggerSingleCamera(i);
                results.push({ index: i, success: true });
            } catch (error) {
                this.logger.error(
                    `Failed to trigger camera ${i}: ${(error as Error).message}`,
                );
                results.push({
                    index: i,
                    success: false,
                    error: (error as Error).message,
                });
            }
        }

        const successCount = results.filter(r => r.success).length;

        return {
            success: successCount > 0,
            message: `Triggered ${successCount} out of ${cameras.length} cameras`,
            results,
        };
    }

    /**
     * Helper method to trigger a single camera without throwing exceptions
     * Used by triggerAllCameras to avoid one failure stopping all triggers
     */
    private async triggerSingleCamera(cameraIndex: number): Promise<void> {
        if (
            cameraIndex < 0 ||
            cameraIndex >= this.configService.cameras.length
        ) {
            throw new Error(
                `Camera with index ${cameraIndex} not found in configuration`,
            );
        }

        const cameraAddress = this.configService.cameras[cameraIndex];

        const socket = this.zeroMqService.createSocket('req');
        this.zeroMqService.connectSocket(socket, cameraAddress);

        await this.zeroMqService.sendMessage(
            socket,
            JSON.stringify({
                // to make sure that all cameras are triggered for the same component id
                componentId: Date.now().toString(),
            }),
        );
        this.zeroMqService.closeSocket(socket);

        this.logger.log(`Successfully triggered camera ${cameraIndex}`);
    }

    // a label with no specific position that belongs to the entire image
    async createDefaultDefectLabel(
        componentId: string,
        captureId: string,
    ): Promise<void> {
        const image = await this.imageRepository.findOne({
            where: { componentId, captureId },
        });

        if (!image) {
            throw new NotFoundException(
                `Image not found with component ID ${componentId} and capture ID ${captureId}`,
            );
        }

        const imageResult = await this.findOrCreateImageResult(image);

        // Delete existing OK label if it exists
        await this.imageResultLabelRepository.delete({
            imageResult: { id: imageResult.id },
            label: this.configService.defaultLabels.ok,
        });

        await this.imageResultRepository.update(
            { id: imageResult.id },
            {
                resultJson: {
                    labels: {
                        defect: {
                            z: [],
                            av: {
                                '1': this.configService.defaultLabels.defect,
                            },
                            xy: [], // a general label with no specific position
                            flg: 0,
                            vid: '1',
                            confidence: 1,
                            defectClass: 999,
                        },
                    },
                    version: 2,
                },
            },
        );

        // Create defect label
        await this.imageResultLabelRepository.insert({
            imageResultId: imageResult.id,
            label: this.configService.defaultLabels.defect,
            xy: [],
            confidence: 1,
        });
    }

    // a label with no specific position that belongs to the entire image
    async createDefaultOkLabel(
        componentId: string,
        captureId: string,
    ): Promise<void> {
        const image = await this.imageRepository.findOne({
            where: { componentId, captureId },
        });

        if (!image) {
            throw new NotFoundException(
                `Image not found with component ID ${componentId} and capture ID ${captureId}`,
            );
        }
        const imageResult = await this.findOrCreateImageResult(image);

        // Delete all manual existing labels
        await this.imageResultLabelRepository.delete({
            imageResult: { id: imageResult.id },
        });

        await this.imageResultRepository.update(
            { id: imageResult.id },
            {
                resultJson: {
                    labels: {
                        ok: {
                            z: [],
                            av: { '1': this.configService.defaultLabels.ok },
                            xy: [], // a general label with no specific position
                            flg: 0,
                            vid: '1',
                            confidence: 1,
                            defectClass: 1000,
                        },
                    },
                    version: 2,
                },
            },
        );

        // Create OK label covering entire image
        await this.imageResultLabelRepository.insert({
            imageResultId: imageResult.id,
            label: this.configService.defaultLabels.ok,
            xy: [], // a general label with no specific position
            confidence: 1,
        });
    }

    async processManualInspection(
        data: ManualInspectionDto,
    ): Promise<{ id: number } & ManualInspectionDto> {
        this.logger.log(
            `Processing manual inspection for component ${data.componentId}`,
        );

        try {
            // Verify defect class mapping exists
            const defectClass = data.defectPoint.defectClass;
            const hasMapping = Object.values(
                this.configService.bckLabelsMapping ?? {},
            ).includes(defectClass);

            if (!hasMapping) {
                throw new BadRequestException(
                    `No mapping found for defect class: ${defectClass}`,
                );
            }

            // Find the image
            const image = await this.imageRepository.findOne({
                where: {
                    componentId: data.componentId,
                    captureId: data.captureId,
                },
            });

            if (!image) {
                throw new NotFoundException(
                    `Image not found for component ${data.componentId} and capture id ${data.captureId}`,
                );
            }

            // Get image dimensions using the helper method
            const { width, height } = await this.getImageDimensions(image);

            // Get or create image result using the helper method
            const existingImageResult =
                await this.findOrCreateImageResult(image);

            // Delete existing No Defect label if it exists
            await this.imageResultLabelRepository.delete({
                imageResult: { id: existingImageResult.id },
                label: this.configService.defaultLabels.ok,
            });

            const existingResultJson = existingImageResult?.resultJson || {
                labels: {},
                version: 2,
                customData: {
                    isLastCapture: true,
                    component_confidence: 1,
                    component_faultClasses: [defectClass],
                    component_inspection_result: 'NOK',
                    component_processedSuccessfully: true,
                },
            };

            // Create 25x25px label centered on the defect point
            const newLabelEntry: {
                defectClass: string;
                defectClassNumber: number;
                xy: number[];
            } = { defectClass: '', defectClassNumber: 0, xy: [] };

            // Find the numeric mapping for the defect class
            const defectClassNumber = Object.entries(
                this.configService.bckLabelsMapping ?? {},
            ).find(([_, value]) => value === defectClass)?.[0];

            if (defectClassNumber) {
                // Calculate label coordinates (5px in each direction from center)
                const x = Math.max(0, data.defectPoint.x - 5);
                const y = Math.max(0, data.defectPoint.y - 5);
                const labelWidth = Math.min(25, width - x);
                const labelHeight = Math.min(25, height - y);

                const labelId = uuidv4();
                (existingResultJson.labels as Record<string, unknown>)[
                    labelId
                ] = {
                    z: [],
                    av: { '1': defectClass },
                    xy: [2, x, y, labelWidth, labelHeight],
                    flg: 0,
                    vid: '1',
                    confidence: 1,
                    defectClass: parseInt(defectClassNumber),
                };
                newLabelEntry.defectClass = defectClass;
                newLabelEntry.defectClassNumber = parseInt(defectClassNumber);
                newLabelEntry.xy = [2, x, y, labelWidth, labelHeight];
            }

            // Update existing image result
            await this.imageResultRepository.update(
                { id: existingImageResult.id },
                {
                    resultJson: existingResultJson as QueryDeepPartialEntity<
                        Record<string, unknown>
                    >,
                    captureDate: new Date(),
                    resultCode: 2, // NOK
                },
            );

            // Create new label
            const imageResultLabel = new ImageResultLabelEntity();
            imageResultLabel.imageResultId = existingImageResult.id;
            imageResultLabel.xy = newLabelEntry.xy;
            imageResultLabel.label = newLabelEntry.defectClass;
            imageResultLabel.confidence = 1.0;
            imageResultLabel.comment = data.comments || undefined;

            // Insert new label
            const insertResult = await this.imageResultLabelRepository.insert(
                imageResultLabel as QueryDeepPartialEntity<ImageResultLabelEntity>,
            );

            const labelId = insertResult.identifiers[0].id;

            // Sync all labels (AI predictions + manual) to IMS
            await this.syncAllLabelsToIms(image.id);
            this.logger.log(
                `Manual inspection sent to IMS for component ${data.componentId}`,
            );

            return { ...data, id: labelId };
        } catch (error) {
            this.logger.error('Error processing manual inspection:', error);
            throw error;
        }
    }

    async deleteManualImageResult(id: number): Promise<void> {
        this.logger.log(`Deleting manual image result with ID: ${id}`);

        // Find the manual image result
        const imageResult = await this.imageResultRepository.findOne({
            where: { id, type: 'manual' },
            relations: ['imageResultLabels'],
        });

        if (!imageResult) {
            throw new NotFoundException(
                `Manual image result with ID ${id} not found`,
            );
        }

        // Start a transaction to ensure data consistency
        await this.imageResultRepository.manager.transaction(async manager => {
            // Delete associated labels first
            if (imageResult.imageResultLabels?.length > 0) {
                await manager.remove(imageResult.imageResultLabels);
            }

            // Delete the image result
            await manager.remove(imageResult);
        });

        this.logger.log(
            `Successfully deleted manual image result with ID: ${id}`,
        );
    }

    async deleteImageResultLabel(id: number): Promise<void> {
        const label = await this.imageResultLabelRepository.findOne({
            where: { id },
            relations: [
                'imageResult',
                'imageResult.image',
                'imageResult.image.component',
            ],
        });

        if (!label) {
            throw new NotFoundException('Image result label not found');
        }

        // Verify that the label belongs to a manual image result
        if (label.imageResult.type !== 'manual') {
            throw new BadRequestException(
                'Label does not belong to a manual image result',
            );
        }

        await this.imageResultLabelRepository.delete(label.id);
        this.logger.log(`Deleted image result label with ID: ${id}`);

        // Sync all labels (AI predictions + remaining manual) to IMS
        await this.syncAllLabelsToIms(label.imageResult.image.id);
    }

    /**
     * Dismisses an AI-detected label by creating a clone in the manual result with label 'Ok'.
     * The original AI label remains unchanged.
     */
    async dismissLabel(labelId: number): Promise<ImageResultLabelEntity> {
        const originalLabel = await this.imageResultLabelRepository.findOne({
            where: { id: labelId },
            relations: ['imageResult', 'imageResult.image'],
        });

        if (!originalLabel) {
            throw new NotFoundException(`Label with ID ${labelId} not found`);
        }

        if (originalLabel.imageResult.type !== 'predicted') {
            throw new BadRequestException('Can only dismiss predicted labels');
        }

        // Check if already dismissed (clone exists)
        const existingClone = await this.imageResultLabelRepository.findOne({
            where: { originalLabelId: labelId },
        });

        if (existingClone) {
            throw new BadRequestException(
                'Label has already been dismissed or reclassified',
            );
        }

        // Get or create manual image result
        const manualImageResult = await this.findOrCreateImageResult(
            originalLabel.imageResult.image,
        );

        // Create clone with 'Ok' label
        const clonedLabel = new ImageResultLabelEntity();
        clonedLabel.imageResultId = manualImageResult.id;
        clonedLabel.xy = originalLabel.xy;
        clonedLabel.label = this.configService.defaultLabels.ok;
        clonedLabel.confidence = 1;
        clonedLabel.originalLabelId = originalLabel.id;

        const insertResult = await this.imageResultLabelRepository.insert(
            clonedLabel as QueryDeepPartialEntity<ImageResultLabelEntity>,
        );
        const newLabelId = insertResult.identifiers[0].id;

        // Fetch the created label
        const savedLabel = await this.imageResultLabelRepository.findOneOrFail({
            where: { id: newLabelId },
        });

        // Sync to IMS
        await this.syncAllLabelsToIms(originalLabel.imageResult.image.id);

        this.logger.log(
            `Label ${labelId} dismissed: created clone ${newLabelId} with label 'Ok'`,
        );

        return savedLabel;
    }

    /**
     * Reclassifies an AI-detected label by creating a clone in the manual result with the new label.
     * The original AI label remains unchanged.
     */
    async reclassifyLabel(
        labelId: number,
        newLabel: string,
    ): Promise<ImageResultLabelEntity> {
        const originalLabel = await this.imageResultLabelRepository.findOne({
            where: { id: labelId },
            relations: ['imageResult', 'imageResult.image'],
        });

        if (!originalLabel) {
            throw new NotFoundException(`Label with ID ${labelId} not found`);
        }

        if (originalLabel.imageResult.type !== 'predicted') {
            throw new BadRequestException(
                'Can only reclassify predicted labels',
            );
        }

        // Check if already reclassified (clone exists)
        const existingClone = await this.imageResultLabelRepository.findOne({
            where: { originalLabelId: labelId },
        });

        if (existingClone) {
            throw new BadRequestException(
                'Label has already been dismissed or reclassified',
            );
        }

        // Verify new label is valid
        const hasMapping = Object.values(
            this.configService.bckLabelsMapping ?? {},
        ).includes(newLabel);

        if (!hasMapping && newLabel !== this.configService.defaultLabels.ok) {
            throw new BadRequestException(`Invalid defect class: ${newLabel}`);
        }

        // Get or create manual image result
        const manualImageResult = await this.findOrCreateImageResult(
            originalLabel.imageResult.image,
        );

        // Create clone with new label
        const clonedLabel = new ImageResultLabelEntity();
        clonedLabel.imageResultId = manualImageResult.id;
        clonedLabel.xy = originalLabel.xy;
        clonedLabel.label = newLabel;
        clonedLabel.confidence = 1;
        clonedLabel.originalLabelId = originalLabel.id;

        const insertResult = await this.imageResultLabelRepository.insert(
            clonedLabel as QueryDeepPartialEntity<ImageResultLabelEntity>,
        );
        const newLabelId = insertResult.identifiers[0].id;

        // Fetch the created label
        const savedLabel = await this.imageResultLabelRepository.findOneOrFail({
            where: { id: newLabelId },
        });

        // Sync to IMS
        await this.syncAllLabelsToIms(originalLabel.imageResult.image.id);

        this.logger.log(
            `Label ${labelId} reclassified: created clone ${newLabelId} with label '${newLabel}'`,
        );

        return savedLabel;
    }

    /**
     * Updates an existing cloned label's classification.
     * Used for re-reclassifying or dismissing an already-corrected label.
     */
    async updateCloneLabel(
        labelId: number,
        newLabel: string,
        comment?: string,
    ): Promise<ImageResultLabelEntity> {
        const label = await this.imageResultLabelRepository.findOne({
            where: { id: labelId },
            relations: ['imageResult', 'imageResult.image'],
        });

        if (!label) {
            throw new NotFoundException(`Label with ID ${labelId} not found`);
        }

        if (!label.originalLabelId) {
            throw new BadRequestException(
                'Can only update cloned labels (labels with originalLabelId)',
            );
        }

        if (label.imageResult.type !== 'manual') {
            throw new BadRequestException(
                'Label does not belong to a manual image result',
            );
        }

        // Verify new label is valid
        const hasMapping = Object.values(
            this.configService.bckLabelsMapping ?? {},
        ).includes(newLabel);

        if (!hasMapping && newLabel !== this.configService.defaultLabels.ok) {
            throw new BadRequestException(`Invalid defect class: ${newLabel}`);
        }

        // Update the label
        label.label = newLabel;
        if (comment !== undefined) label.comment = comment;
        await this.imageResultLabelRepository.save(label);

        // Sync to IMS
        await this.syncAllLabelsToIms(label.imageResult.image.id);

        this.logger.log(`Clone label ${labelId} updated to '${newLabel}'`);

        return label;
    }

    /**
     * Syncs manual labels for an image to IMS.
     *
     * This method sends only manual labels (type: 1) to the tenant.
     * AI predictions are NOT included because:
     * - They are synced separately during initial inference (with modelUuid/modelEpoch)
     * - The uploader's skipAutomaticLabels=true (default) would filter them anyway
     * - Automatic labels require modelUuid/modelEpoch which manual inspection doesn't have
     *
     * When all manual labels are deleted, this sends an empty labels array to clear
     * the manual labels on the tenant.
     *
     * Upload mode logic:
     * - "instant" mode: Send labels only (Result Router already sent image to Image Saver)
     * - "deferred" mode: Send image buffer + labels (Result Router skipped Image Saver)
     *
     * @param imageId - The ID of the image to sync labels for
     */
    private async syncAllLabelsToIms(imageId: number): Promise<void> {
        // 1. Fetch the image entity
        const image = await this.imageRepository.findOne({
            where: { id: imageId },
        });

        if (!image) {
            this.logger.warn(`Image ${imageId} not found for IMS sync`);
            return;
        }

        // 2. Fetch MANUAL image result with labels
        const manualResult = await this.imageResultRepository.findOne({
            where: { imageId: imageId, type: 'manual' },
            relations: ['imageResultLabels'],
        });

        // 3. Get image dimensions
        const { width, height } = await this.getImageDimensions(image);

        // 4. Build manual labels array (type: 1 = manual)
        const manualLabels: Array<{
            defectClass: string;
            type: 1;
            labelData: { xy: number[]; av: { '1': string }; z: [] };
        }> = [];

        if (manualResult?.imageResultLabels) {
            for (const manualLabel of manualResult.imageResultLabels) {
                manualLabels.push({
                    type: 1,
                    defectClass: manualLabel.label,
                    labelData: {
                        xy: manualLabel.xy,
                        av: { '1': manualLabel.label },
                        z: [],
                    },
                });
            }
        }

        // 5. If no manual labels, send an "Ok" label with empty xy to signal "no defects"
        if (manualLabels.length === 0) {
            manualLabels.push({
                type: 1,
                defectClass: this.configService.defaultLabels.ok,
                labelData: {
                    xy: [],
                    av: { '1': this.configService.defaultLabels.ok },
                    z: [],
                },
            });
        }

        // 6. Build defect list for manualInspectionResult (excludes 'Ok' labels)
        const defectLabels = manualLabels.filter(
            l => l.defectClass !== this.configService.defaultLabels.ok,
        );

        // 7. Build payload
        const manualAnnotations: ManualAnnotationsDto = {
            filename: image.filename,
            componentId: image.componentId,
            captureId: image.captureId,
            manualInspectionResult: defectLabels.map(l => l.defectClass),
            inspection_result: defectLabels.length > 0 ? 'NOK' : 'OK',
            isPin: false,
            labels: manualLabels,
            originalWidth: width,
            originalHeight: height,
            width,
            height,
        };

        // 8. Check upload mode and send accordingly
        const uploadMode = this.settingsService.getUploadMode();

        if (uploadMode === 'deferred') {
            if (image.uploaded) {
                this.logger.log(
                    `Image already uploaded for ${image.componentId}/${image.captureId} — sending labels only`,
                );
                await this.zeroMqImsService.sendToIms(manualAnnotations);
            } else {
                this.logger.log(
                    `Manual annotation in deferred mode - triggering cloud upload for ${image.componentId}/${image.captureId}`,
                );
                const imageBuffer = await this.getImageBuffer(image);
                await this.zeroMqImsService.sendImageAndLabelsToIms(
                    imageBuffer,
                    manualAnnotations,
                );
                await this.imageRepository.update(
                    {
                        componentId: image.componentId,
                        captureId: image.captureId,
                    },
                    { uploaded: true },
                );
            }
        } else {
            // In instant mode, images are already uploaded to cloud automatically
            // Only sync manual labels
            await this.zeroMqImsService.sendToIms(manualAnnotations);
        }
    }
}
