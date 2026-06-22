import { useState, useEffect, useRef } from 'react';
import { ImageInterface } from '../types/imageResult.interface';
import {
  getComponentImageFile,
  getComponentImageResult,
} from '../queries/components.query';

export interface UseImageFetcherOptions {
  componentId?: string;
  captureId?: string;
  availableCaptureIds?: string[];
  onCaptureIdAutoSelected?: (captureId: string) => void;
  enabled?: boolean;
  refreshKey?: number;
}

export interface UseImageFetcherReturn {
  imageUrl: string | null;
  imageData: ImageInterface | null;
  setImageData: React.Dispatch<React.SetStateAction<ImageInterface | null>>;
  isLoading: boolean;
  isUploading: boolean;
  error: string | null;
}

/**
 * Hook for fetching image file and result data with abort controller support.
 * Validates captureId against available captures and auto-selects if needed.
 * When an image has status='uploading' (Azure), sets isUploading=true and skips
 * the file fetch — caller should subscribe to imageReadySubject and increment
 * refreshKey to trigger a retry once the upload is complete.
 */
export function useImageFetcher(
  options: UseImageFetcherOptions
): UseImageFetcherReturn {
  const {
    componentId,
    captureId,
    availableCaptureIds,
    onCaptureIdAutoSelected,
    enabled = true,
    refreshKey,
  } = options;

  const [isLoading, setIsLoading] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [imageData, setImageData] = useState<ImageInterface | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);
  const previousImageUrlRef = useRef<string | null>(null);

  // Use refs for values we need inside effect but don't want as dependencies
  // This matches the original CameraGrid behavior where availableCaptureIds
  // was computed inside the effect, not as a dependency
  const availableCaptureIdsRef = useRef(availableCaptureIds);
  const onCaptureIdAutoSelectedRef = useRef(onCaptureIdAutoSelected);

  // Keep refs updated
  availableCaptureIdsRef.current = availableCaptureIds;
  onCaptureIdAutoSelectedRef.current = onCaptureIdAutoSelected;

  useEffect(() => {
    if (!enabled) {
      return;
    }

    const fetchImage = async () => {
      // Cancel any existing request
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
      }

      if (!componentId) {
        setImageUrl(null);
        setImageData(null);
        setIsUploading(false);
        return;
      }

      // Create new AbortController for this request
      const abortController = new AbortController();
      abortControllerRef.current = abortController;

      setIsLoading(true);

      // Validate captureId against available captures (using ref to avoid dependency)
      let effectiveCaptureId = captureId;
      const currentAvailableCaptureIds = availableCaptureIdsRef.current;

      if (currentAvailableCaptureIds && currentAvailableCaptureIds.length > 0) {
        if (
          !captureId ||
          !currentAvailableCaptureIds.includes(captureId as string)
        ) {
          // Auto-select first available capture
          effectiveCaptureId = currentAvailableCaptureIds[0];
          onCaptureIdAutoSelectedRef.current?.(effectiveCaptureId);
          return; // Return early - callback triggers re-render with new captureId
        }
      } else if (currentAvailableCaptureIds !== undefined) {
        // No captures available yet — don't fetch with a stale captureId
        setError(null);
        setIsLoading(false);
        return;
      }

      if (!effectiveCaptureId) {
        setError('No capture ID available');
        setIsLoading(false);
        return;
      } else {
        setError(null);
      }

      try {
        // Fetch image metadata first
        const imageResult: ImageInterface = await getComponentImageResult(
          componentId,
          effectiveCaptureId,
          abortController.signal
        );

        if (abortController.signal.aborted) {
          return;
        }

        // If image is still uploading to Azure, show uploading state and wait
        // for an image:ready WS event (caller increments refreshKey to retry)
        if (imageResult.status === 'uploading') {
          setImageData(imageResult);
          setIsUploading(true);
          setIsLoading(false);
          return;
        }

        setIsUploading(false);

        // Fetch image file
        const imageFile: Blob = await getComponentImageFile(
          componentId,
          effectiveCaptureId,
          abortController.signal
        );

        if (abortController.signal.aborted) {
          return;
        }

        // Revoke previous blob URL to prevent memory leaks
        if (previousImageUrlRef.current) {
          URL.revokeObjectURL(previousImageUrlRef.current);
        }

        const newImageUrl = URL.createObjectURL(imageFile);
        previousImageUrlRef.current = newImageUrl;

        setImageData(imageResult);
        setImageUrl(newImageUrl);
      } catch (err) {
        // Don't show error if request was aborted
        if (abortController.signal.aborted) {
          console.log('Image fetch request was cancelled');
          return;
        }

        console.error('Error fetching image:', err);
        setError((err as Error).message || 'Failed to load image');
      } finally {
        // Only update loading state if this request wasn't aborted
        if (!abortController.signal.aborted) {
          setIsLoading(false);
        }
      }
    };

    fetchImage();

    // Cleanup function to cancel request when component unmounts or dependencies change
    return () => {
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
      }
    };
  }, [
    componentId,
    captureId,
    enabled,
    refreshKey,
    availableCaptureIds?.length,
  ]); // availableCaptureIds.length triggers auto-select when images first arrive

  // Cleanup blob URL on unmount
  useEffect(() => {
    return () => {
      if (previousImageUrlRef.current) {
        URL.revokeObjectURL(previousImageUrlRef.current);
      }
    };
  }, []);

  return {
    imageUrl,
    imageData,
    setImageData,
    isLoading,
    isUploading,
    error,
  };
}
