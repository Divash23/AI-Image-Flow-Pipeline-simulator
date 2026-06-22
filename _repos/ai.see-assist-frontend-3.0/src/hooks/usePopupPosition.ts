import { useState, useEffect, useCallback, RefObject } from 'react';

export interface Coordinates {
  x: number;
  y: number;
}

export interface UsePopupPositionOptions {
  canvasRef: RefObject<HTMLCanvasElement>;
  annotationBoxSelector?: string;
}

export interface UsePopupPositionReturn {
  clickPosition: Coordinates | null;
  setClickPosition: (pos: Coordinates | null) => void;
  annotationPosition: Coordinates | null;
  setAnnotationPosition: (pos: Coordinates | null) => void;
  showAnnotationBox: boolean;
  setShowAnnotationBox: (show: boolean) => void;
  closeAnnotationBox: () => void;
}

/**
 * Hook for managing popup/annotation box positioning with click-outside detection.
 */
export function usePopupPosition(
  options: UsePopupPositionOptions
): UsePopupPositionReturn {
  const { canvasRef, annotationBoxSelector = '.ab-wrapper' } = options;

  const [clickPosition, setClickPosition] = useState<Coordinates | null>(null);
  const [annotationPosition, setAnnotationPosition] =
    useState<Coordinates | null>(null);
  const [showAnnotationBox, setShowAnnotationBox] = useState(false);

  const closeAnnotationBox = useCallback(() => {
    setShowAnnotationBox(false);
    setClickPosition(null);
    setAnnotationPosition(null);
  }, []);

  // Click outside detection
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (!showAnnotationBox) {
        return;
      }

      const target = event.target as Node;
      const canvas = canvasRef.current;
      const annotationBox = document.querySelector(annotationBoxSelector);

      const isClickOutsideCanvas = canvas && !canvas.contains(target);
      const isClickOutsideAnnotationBox =
        annotationBox && !annotationBox.contains(target);

      if (isClickOutsideCanvas && isClickOutsideAnnotationBox) {
        closeAnnotationBox();
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [showAnnotationBox, canvasRef, annotationBoxSelector, closeAnnotationBox]);

  return {
    clickPosition,
    setClickPosition,
    annotationPosition,
    setAnnotationPosition,
    showAnnotationBox,
    setShowAnnotationBox,
    closeAnnotationBox,
  };
}
