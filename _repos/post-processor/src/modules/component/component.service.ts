import {
  Injectable,
  Logger,
  OnModuleInit,
  OnModuleDestroy,
} from '@nestjs/common';
import {
  ImageBuffer,
  LabelsInterface,
  MetaDataDto,
} from './component.interfaces';
import { ZeroMqService } from '../zeromq/zeromq.service';
import { ConfigService } from '../config/config.service';
import { RedisService } from '../redis/redis.service';
import { RecipeService } from '../recipe/recipe.service';
import { ProcessingResultDto } from './dto/processing-result.dto';
import { LabelRules, EvaluationProfile } from '../recipe/types/recipe.types';
import { ThresholdOverrideService } from '../threshold-override/threshold-override.service';
import * as zmq from 'zeromq';

@Injectable()
export class ComponentService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(ComponentService.name);
  private outputSocket?: zmq.Socket;
  private readonly RedisChannelEnum = {
    PROCESSING_RESULT: 'processing_result',
  };

  constructor(
    private readonly zeroMqService: ZeroMqService,
    private readonly configService: ConfigService,
    private readonly redisService: RedisService,
    private readonly recipeService: RecipeService,
    private readonly thresholdOverrideService: ThresholdOverrideService,
  ) {}

  onModuleInit() {
    if (this.configService.zeromq.output) {
      try {
        this.outputSocket = this.zeroMqService.createSocket('req');
        this.zeroMqService.connectSocket(
          this.outputSocket,
          this.configService.zeromq.output,
        );
        this.logger.log(
          `Component output socket connected to ${this.configService.zeromq.output}`,
        );
      } catch (error) {
        this.logger.error(
          `Failed to initialize output socket: ${(error as Error).message}`,
        );
      }
    }
  }

  onModuleDestroy() {
    // Clean up resources
    if (this.outputSocket) {
      this.zeroMqService.closeSocket(this.outputSocket);
    }
  }

  async processData(data: [ImageBuffer, MetaDataDto]): Promise<{
    processed: boolean;
    data: [Buffer, MetaDataDto];
    stale?: boolean;
  }> {
    this.logger.debug(`Processing data: ${JSON.stringify(data[1])}`);

    const metaData = data[1];

    // Check for stale trigger - if triggerUid is present, validate against active trigger
    const triggerUid =
      (metaData as any).triggerUid || (metaData as any).sequenceUid;
    if (triggerUid) {
      const activeTrigger = this.recipeService.getActiveTrigger();
      if (activeTrigger && activeTrigger.triggerUid !== triggerUid) {
        this.logger.warn(
          `Discarding stale image: triggerUid=${triggerUid} does not match active=${activeTrigger.triggerUid}`,
        );
        return { processed: false, data, stale: true };
      }
    } else {
      // Manual upload (no triggerUid) - clear active trigger to avoid using PLC recipe state
      if (this.recipeService.getActiveTrigger()) {
        this.logger.log(
          'Manual upload detected (no triggerUid) - clearing active trigger state',
        );
        this.recipeService.clearActiveTrigger();
      }
    }

    if (metaData?.inspectionJson?.labels) {
      const labels = (metaData.inspectionJson.labels as LabelsInterface) || {};
      const { componentId, captureId } = metaData;

      // Get evaluation profile from recipe service (PLC automatic flow),
      // or fall back to frontend-activated recipe from Redis (manual upload)
      let evaluationProfile = this.recipeService.getActiveEvaluationProfile();
      if (!evaluationProfile && !triggerUid) {
        evaluationProfile = await this.loadManualRecipeProfile();
      }
      let labelRules: LabelRules | null = null;
      let captureIdThreshold: number | null = null;

      if (evaluationProfile?.labelRules) {
        labelRules = evaluationProfile.labelRules;
        this.logger.debug(
          `Using evaluation profile ${evaluationProfile.id} for captureId "${captureId}"`,
        );
      } else {
        // Check for capture ID-specific threshold
        const thresholdMapping: Record<string, number> =
          this.configService.processing.captureIdConfidenceThresholdMapping ||
          {};

        if (Object.hasOwn(thresholdMapping, captureId)) {
          captureIdThreshold = thresholdMapping[captureId];
          this.logger.debug(
            `Capture ID threshold for "${captureId}": ${captureIdThreshold}`,
          );
        }
      }

      // Per-label filtering with priority-based threshold resolution
      const thresholdMetadata: Record<
        string,
        { threshold: number; source: string }
      > = {};

      for (const [key, label] of Object.entries(labels)) {
        const classIndex = label.av?.['1'];
        if (classIndex === undefined) {
          throw new Error(
            `Label '${key}' is missing av['1'] — cannot resolve defect class`,
          );
        }
        const defectClass =
          this.configService.labelsMapping[String(classIndex)];

        const { threshold, source, shouldDrop } =
          this.thresholdOverrideService.resolveThreshold(
            defectClass,
            captureId,
            captureIdThreshold,
            labelRules,
          );

        thresholdMetadata[key] = { threshold, source };

        if (shouldDrop) {
          this.logger.debug(
            `Dropping label '${key}' (${defectClass}) from component ${componentId} — marked inactive by admin override`,
          );
          delete labels[key];
          continue;
        }

        if (label.confidence < threshold) {
          this.logger.debug(
            `Removing label '${key}' (${defectClass}) from component ${componentId} — confidence ${label.confidence} < ${threshold} (source: ${source})`,
          );
          delete labels[key];
        }
      }

      // Attach threshold metadata for backend storage
      metaData.inspectionJson.thresholdMetadata = thresholdMetadata;

      // Map the data to ProcessingResultDto and publish to Redis
      try {
        const labelKeys = Object.keys(labels);
        const processingResult = this.createProcessingResult(
          metaData,
          labelKeys,
          labels,
          labelRules,
        );
        // Publish to Redis
        await this.publishProcessingResult(processingResult);
      } catch (error) {
        this.logger.error(
          `Error creating or publishing processing result: ${(error as Error).message}`,
        );
      }
    }

    // Forward the processed data to the output ZeroMQ socket if configured
    if (this.outputSocket && this.configService.zeromq.output) {
      try {
        this.logger.debug(
          `Forwarding data to: ${this.configService.zeromq.output}`,
        );

        // Enrich metadata with recipe information from active trigger
        const enrichedMetadata = { ...metaData };
        const activeTrigger = this.recipeService.getActiveTrigger();

        if (activeTrigger) {
          enrichedMetadata.recipeId = activeTrigger.recipeId;

          // Load full recipe to get name and sequenceName
          const recipe = this.recipeService.loadRecipe(activeTrigger.recipeId);
          if (recipe) {
            enrichedMetadata.recipeName = recipe.name;
            enrichedMetadata.sequenceName = recipe.sequenceName;
            this.logger.debug(
              `Enriched metadata with recipe: ${recipe.name} (${recipe.id}, sequence: ${recipe.sequenceName})`,
            );
          }
        } else {
          this.logger.debug(
            'No active trigger - metadata sent without recipe info (manual upload)',
          );
        }

        await this.zeroMqService.sendMessage(this.outputSocket, [
          'data',
          data[0],
          JSON.stringify(enrichedMetadata),
        ]);
        this.logger.debug('Data forwarded successfully');
      } catch (error) {
        this.logger.error(`Error forwarding data: ${(error as Error).message}`);
      }
    }

    return { processed: true, data };
  }

  /**
   * Creates a standardized ProcessingResultDto from the processed data
   * Uses evaluation profile labelRules for NOK detection if available
   */
  private createProcessingResult(
    metaData: MetaDataDto,
    labelKeys: string[],
    labels: Record<string, any>,
    labelRules: LabelRules | null = null,
  ): ProcessingResultDto {
    // Initialize result object
    let maxConfidence = 0;
    let result: 'OK' | 'NOK' | 'NONE' = 'NONE';
    let defectDetected = false;

    // Calculate confidence from labels
    if (labelKeys.length > 0) {
      // Find the highest confidence value among all labels
      labelKeys.forEach((key) => {
        const label = labels[key];
        if (label.confidence > maxConfidence) {
          maxConfidence = label.confidence;
        }

        // Check for defect labels using evaluation profile labelRules
        if (labelRules) {
          const avValue = label.av?.['1'];
          if (avValue === undefined) {
            throw new Error(
              `Label '${key}' is missing av['1'] — cannot resolve defect class`,
            );
          }
          const labelName = this.configService.labelsMapping[String(avValue)];
          const isNokLabel = labelRules.nokLabels.includes(labelName);

          if (isNokLabel) {
            // Get threshold for this label (or use default)
            const threshold =
              labelRules.labelThresholds?.[labelName] ??
              labelRules.defaultThreshold;

            // This is a defect label - check if confidence exceeds threshold
            if (label.confidence >= threshold) {
              this.logger.debug(
                `Defect detected: label=${labelName}, confidence=${label.confidence} >= threshold=${threshold}`,
              );
              defectDetected = true;
            }
          }
        }
      });

      // Determine result based on defect detection or fallback to confidence
      if (labelRules) {
        // Evaluation profile mode: NOK if any defect label exceeds its threshold
        result = defectDetected ? 'NOK' : 'OK';
      } else {
        // Legacy mode: OK if max confidence exceeds global threshold
        if (
          maxConfidence >= this.configService.processing.confidenceThreshold
        ) {
          result = 'OK';
        } else {
          result = 'NOK';
        }
      }
    }

    return {
      processingOutput: {
        confidence: maxConfidence,
        confidenceThreshold:
          labelRules?.defaultThreshold ??
          this.configService.processing.confidenceThreshold,
        result: result,
      },
      metaData: metaData,
    };
  }

  private async loadManualRecipeProfile(): Promise<EvaluationProfile | null> {
    const raw = await this.redisService.get('recipe:active');
    if (!raw) return null;
    try {
      const data = JSON.parse(raw);
      if (data.evaluationProfile) {
        this.logger.debug(
          `Using frontend-activated recipe "${data.recipeId}" for manual upload`,
        );
        return data.evaluationProfile as EvaluationProfile;
      }
      return null;
    } catch {
      this.logger.warn('Failed to parse active recipe from Redis');
      return null;
    }
  }

  async publishProcessingResult(result: ProcessingResultDto): Promise<void> {
    try {
      const resultMessage = JSON.stringify(result);
      await this.redisService.publish(
        this.RedisChannelEnum.PROCESSING_RESULT,
        resultMessage,
      );
      this.logger.log(
        `Published processing result for component ${result.metaData?.componentId || 'unknown'}`,
      );
    } catch (error) {
      // This catch block is a safety net, as the RedisService already handles errors internally
      this.logger.error(`Failed to publish processing result: ${error}`);
    }
  }
}
