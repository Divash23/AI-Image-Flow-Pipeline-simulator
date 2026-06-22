import { useState, useEffect, useCallback, useMemo } from 'react';
import { UpdateManualLabel } from '../types/updateInspection.interface';
import { ImageResultLabel } from '../types/imageResult.interface';

export interface ManualImageResult {
  image?: { captureId?: string };
  imageResultLabels?: ImageResultLabel[];
}

export interface UseHumanDefectsOptions {
  captureId?: string;
  componentId?: string;
  manualImageResults?: ManualImageResult[];
}

export interface UseHumanDefectsReturn {
  humanDefects: UpdateManualLabel[];
  setHumanDefects: React.Dispatch<React.SetStateAction<UpdateManualLabel[]>>;
  addDefect: (defect: UpdateManualLabel) => void;
  removeDefect: (defectId: number) => void;
}

/**
 * Hook for managing human defect state derived from manual image results.
 * Used by CameraGrid and ImageDetailModal to manage human classification markers.
 */
export function useHumanDefects(
  options: UseHumanDefectsOptions
): UseHumanDefectsReturn {
  const { captureId, componentId, manualImageResults } = options;

  const [humanDefects, setHumanDefects] = useState<UpdateManualLabel[]>([]);

  // Create a stable cache key for detecting label changes
  const labelsCacheKey = useMemo(() => {
    if (!manualImageResults) {
      return '';
    }
    return manualImageResults
      .flatMap(result => result.imageResultLabels?.map(label => label.id))
      .filter(Boolean)
      .join(',');
  }, [manualImageResults]);

  // Load existing defects when captureId or manualImageResults change
  useEffect(() => {
    if (!captureId || !manualImageResults) {
      setHumanDefects([]);
      return;
    }

    const manualResult = manualImageResults.find(
      result => result.image?.captureId === captureId
    );

    if (manualResult?.imageResultLabels?.length && componentId) {
      const validLabels = manualResult.imageResultLabels.filter(
        // Filter to only human-created defects (not cloned AI labels)
        // Cloned labels have originalLabelId set and are drawn as polygons
        label => label.xy && label.originalLabelId == null
      );
      const existingDefects: UpdateManualLabel[] = validLabels.map(label => ({
        id: label.id,
        componentId,
        captureId,
        defectPoint: {
          x: label.xy[1],
          y: label.xy[2],
          defectClass: label.label,
        },
        comments: label.comment || '',
      }));
      setHumanDefects(existingDefects);
    } else {
      setHumanDefects([]);
    }
  }, [captureId, componentId, labelsCacheKey]);

  const addDefect = useCallback((defect: UpdateManualLabel) => {
    setHumanDefects(prev => [...prev, defect]);
  }, []);

  const removeDefect = useCallback((defectId: number) => {
    setHumanDefects(prev => prev.filter(d => d.id !== defectId));
  }, []);

  return {
    humanDefects,
    setHumanDefects,
    addDefect,
    removeDefect,
  };
}
