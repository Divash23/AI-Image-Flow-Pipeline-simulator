import { ComponentResultData } from '../types/componentResult.interface';
import { ImageResult, ImageResultLabel } from '../types/imageResult.interface';

export type NavFilterMode = 'none' | 'defect' | 'aiOnly' | 'manual';

export interface CameraImage {
  cameraIndex: number | null;
  captureId: string;
  sequentialIndex: number; // 1-based sequential index within camera
  hasAIDefect: boolean;
  hasManualAnnotation: boolean;
  hasManualDefect: boolean; // manual NOK label only (excludes OK)
}

/**
 * Groups images by camera and creates sequential indices
 * Maps raw capture IDs to sequential positions (1, 2, 3, ...)
 * Must reflect true chronological capture sequence
 */
export function groupImagesByCamera(
  component: ComponentResultData | null
): Map<number | null, CameraImage[]> {
  const cameraMap = new Map<number | null, CameraImage[]>();

  if (!component?.predictedImageResults) {
    return cameraMap;
  }

  // Create a map of captureId to manual result for quick lookup
  const manualResultsMap = new Map<string, ImageResult>();
  if (component.manualImageResults) {
    component.manualImageResults.forEach((result: ImageResult) => {
      if (result.image?.captureId) {
        manualResultsMap.set(result.image.captureId, result);
      }
    });
  }

  // Extract all images with their capture IDs, timestamps, and defect status
  const images = component.predictedImageResults
    .map(result => {
      const captureId = result.image?.captureId || '';
      const manualResult = manualResultsMap.get(captureId);

      // Check defect status: always use predicted (AI) result only
      const hasDefect = (result.imageResultLabels?.length || 0) > 0;

      // Check if image has any manual annotation (OK or NOK)
      const hasManual =
        !!manualResult && (manualResult.imageResultLabels?.length || 0) > 0;

      // Check if image has a manual defect annotation (NOK only, excludes OK)
      const hasManualDefect =
        !!manualResult &&
        manualResult.imageResultLabels?.some(
          (label: ImageResultLabel) => label.label !== 'Ok'
        );

      return {
        captureId,
        hasAIDefect: hasDefect,
        hasManualAnnotation: hasManual,
        hasManualDefect: !!hasManualDefect,
        timestamp: result.captureDate || result.createdAt,
        image: result.image,
      };
    })
    .filter(img => img.captureId);

  // Group by camera index (extracted from captureId pattern)
  const imagesByCamera = new Map<number | null, typeof images>();

  images.forEach(img => {
    // Extract camera index from captureId
    // Patterns: "1:13", "cam1_001", "1_001", "cam1", etc.
    let cameraIndex: number | null = null; // null = unknown/unmatched

    // Try pattern "X:Y" where X is camera number (e.g., "1:13")
    let match = img.captureId.match(/^(\d+):/);
    if (match) {
      cameraIndex = parseInt(match[1], 10);
    } else {
      // Try pattern "camX" or "CamX" (case insensitive)
      match = img.captureId.match(/cam(\d+)/i);
      if (match) {
        cameraIndex = parseInt(match[1], 10);
      } else {
        // Try pattern "X_Y" where X is camera number
        match = img.captureId.match(/^(\d+)[_]/);
        if (match) {
          cameraIndex = parseInt(match[1], 10);
        }
      }
    }

    if (!imagesByCamera.has(cameraIndex)) {
      imagesByCamera.set(cameraIndex, []);
    }
    imagesByCamera.get(cameraIndex)!.push(img);
  });

  // Sort images within each camera by timestamp (chronological order)
  imagesByCamera.forEach((images, cameraIndex) => {
    images.sort((a, b) => {
      // First try timestamp
      if (a.timestamp && b.timestamp) {
        return (
          new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime()
        );
      }
      // Fallback to captureId string comparison
      return a.captureId.localeCompare(b.captureId);
    });

    // Create sequential indices starting at 1
    const cameraImages: CameraImage[] = images.map((img, index) => ({
      cameraIndex,
      captureId: img.captureId,
      sequentialIndex: index + 1, // Always starts at 1
      hasAIDefect: img.hasAIDefect,
      hasManualAnnotation: img.hasManualAnnotation,
      hasManualDefect: img.hasManualDefect,
    }));

    cameraMap.set(cameraIndex, cameraImages);
  });

  return cameraMap;
}

/**
 * Creates a flattened sequence of all images across all cameras
 * for linear navigation (Cam1 Img1 → Cam1 Img2 → ... → Cam2 Img1 → ...)
 * Cameras in numeric order, images in sorted order
 */
export function createFlattenedImageSequence(
  cameraMap: Map<number | null, CameraImage[]>,
  navFilterMode: NavFilterMode = 'none'
): CameraImage[] {
  const sequence: CameraImage[] = [];

  // Get sorted camera indices: numbered cameras first (numeric order), unknown (null) last
  const cameraIndices = Array.from(cameraMap.keys()).sort((a, b) => {
    if (a === null) return 1;
    if (b === null) return -1;
    return a - b;
  });

  cameraIndices.forEach(cameraIndex => {
    const images = cameraMap.get(cameraIndex) || [];
    images.forEach(img => {
      switch (navFilterMode) {
        case 'defect':
          if (img.hasAIDefect || img.hasManualDefect) {
            sequence.push(img);
          }
          break;
        case 'aiOnly':
          if (img.hasAIDefect && !img.hasManualAnnotation) {
            sequence.push(img);
          }
          break;
        case 'manual':
          if (img.hasManualAnnotation) {
            sequence.push(img);
          }
          break;
        case 'none':
        default:
          sequence.push(img);
          break;
      }
    });
  });

  return sequence;
}

/**
 * Finds the current image position in the flattened sequence
 */
export function findCurrentImagePosition(
  sequence: CameraImage[],
  currentCaptureId: string
): number {
  return sequence.findIndex(img => img.captureId === currentCaptureId);
}

/**
 * Gets the next image in the sequence (wraps around to first)
 */
export function getNextImage(
  sequence: CameraImage[],
  currentCaptureId: string
): CameraImage | null {
  if (sequence.length === 0) {
    return null;
  }
  const currentIndex = findCurrentImagePosition(sequence, currentCaptureId);
  if (currentIndex === -1) {
    return sequence[0] || null;
  }
  const nextIndex = (currentIndex + 1) % sequence.length;
  return sequence[nextIndex] || null;
}

/**
 * Gets the previous image in the sequence (wraps around to last)
 */
export function getPreviousImage(
  sequence: CameraImage[],
  currentCaptureId: string
): CameraImage | null {
  if (sequence.length === 0) {
    return null;
  }
  const currentIndex = findCurrentImagePosition(sequence, currentCaptureId);
  if (currentIndex === -1) {
    return sequence[sequence.length - 1] || null;
  }
  const prevIndex = currentIndex === 0 ? sequence.length - 1 : currentIndex - 1;
  return sequence[prevIndex] || null;
}

/**
 * Gets images for a specific camera with sequential numbering
 */
export function getCameraImages(
  cameraMap: Map<number | null, CameraImage[]>,
  cameraIndex: number | null
): CameraImage[] {
  return cameraMap.get(cameraIndex) || [];
}

/**
 * Gets the total number of camera slots to display.
 * Returns the highest camera index so that all slots from 1..max are rendered,
 * even if some cameras have no images.
 */
export function getCameraCount(
  cameraMap: Map<number | null, CameraImage[]>
): number {
  if (cameraMap.size === 0) {
    return 0;
  }
  const numberedKeys = Array.from(cameraMap.keys()).filter(
    (k): k is number => k !== null
  );
  return numberedKeys.length === 0 ? 0 : Math.max(...numberedKeys);
}
