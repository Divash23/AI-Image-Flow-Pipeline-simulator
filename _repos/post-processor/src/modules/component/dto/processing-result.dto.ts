import { MetaDataDto } from '../component.interfaces';

/**
 * Represents the result of a processing operation
 * Contains both the processing output and the updated metadata
 */
export interface ProcessingResultDto {
  /**
   * Processing output with inspection results
   */
  processingOutput: {
    /** Confidence score of the inspection result. Should be the highest confidence of all available labels. */
    confidence: number;
    /** Optional threshold for confidence validation */
    confidenceThreshold?: number;
    /** Result of the inspection: OK, NOK, or NONE. None if an error occured when processing results. */
    result: 'OK' | 'NOK' | 'NONE';
  };

  /**
   * Updated metadata with inspection information
   */
  metaData: MetaDataDto;
}

/**
 * Processing status options
 */
export enum ProcessingStatus {
  SUCCESS = 'success',
  FAILURE = 'failure',
  LOW_CONFIDENCE = 'low_confidence',
  ERROR = 'error',
  PENDING = 'pending',
}
