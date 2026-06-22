import { useState, useCallback, useRef, MutableRefObject } from 'react';

export interface UseCanvasZoomPanOptions {
  minZoom?: number;
  maxZoom?: number;
  initialZoom?: number;
  dragThresholdPx?: number;
  imageSizeRef?: MutableRefObject<{ offsetX: number; offsetY: number } | null>;
}

export interface UseCanvasZoomPanReturn {
  zoom: number;
  pan: { x: number; y: number };
  isDragging: boolean;
  handleWheel: (event: React.WheelEvent<HTMLCanvasElement>) => void;
  handleMouseDown: (event: React.MouseEvent<HTMLCanvasElement>) => void;
  handleMouseMove: (event: React.MouseEvent<HTMLCanvasElement>) => void;
  handleMouseUp: () => void;
  handleMouseLeave: () => void;
  resetZoomPan: () => void;
  mouseDownPosRef: MutableRefObject<{ x: number; y: number } | null>;
  handleTouchStart: (event: React.TouchEvent<HTMLCanvasElement>) => void;
  handleTouchMove: (event: React.TouchEvent<HTMLCanvasElement>) => void;
  handleTouchEnd: () => void;
  DRAG_THRESHOLD_SQUARED: number;
}

/**
 * Hook for managing canvas zoom and pan interactions.
 * Used by CameraGrid for zoom/pan functionality on the inspection canvas.
 */
export function useCanvasZoomPan(
  options: UseCanvasZoomPanOptions = {}
): UseCanvasZoomPanReturn {
  const {
    minZoom = 0.5,
    maxZoom = 5,
    initialZoom = 1,
    dragThresholdPx = 5,
    imageSizeRef,
  } = options;
  const DRAG_THRESHOLD_SQUARED = dragThresholdPx * dragThresholdPx;

  const [zoom, setZoom] = useState(initialZoom);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const [lastDragPos, setLastDragPos] = useState<{
    x: number;
    y: number;
  } | null>(null);
  const mouseDownPosRef = useRef<{ x: number; y: number } | null>(null);
  const [touchStartDistance, setTouchStartDistance] = useState<number | null>(
    null
  );
  const [touchStartZoom, setTouchStartZoom] = useState<number>(initialZoom);

  const getTouchDistance = (touches: React.TouchList): number => {
    if (touches.length < 2) {
      return 0;
    }
    const touch1 = touches[0];
    const touch2 = touches[1];
    return Math.hypot(
      touch2.clientX - touch1.clientX,
      touch2.clientY - touch1.clientY
    );
  };

  const resetZoomPan = useCallback(() => {
    setZoom(initialZoom);
    setPan({ x: 0, y: 0 });
  }, [initialZoom]);

  const handleWheel = useCallback(
    (event: React.WheelEvent<HTMLCanvasElement>) => {
      event.preventDefault();
      const { offsetX, offsetY } = event.nativeEvent;
      const imgOffsetX = imageSizeRef?.current?.offsetX ?? 0;
      const imgOffsetY = imageSizeRef?.current?.offsetY ?? 0;

      setZoom(prevZoom => {
        setPan(prevPan => {
          let newZoom = prevZoom - event.deltaY * 0.001;
          newZoom = Math.max(minZoom, Math.min(maxZoom, newZoom));
          return {
            x:
              offsetX -
              imgOffsetX -
              ((offsetX - prevPan.x - imgOffsetX) * newZoom) / prevZoom,
            y:
              offsetY -
              imgOffsetY -
              ((offsetY - prevPan.y - imgOffsetY) * newZoom) / prevZoom,
          };
        });
        const newZoom = prevZoom - event.deltaY * 0.001;
        return Math.max(minZoom, Math.min(maxZoom, newZoom));
      });
    },
    [minZoom, maxZoom, imageSizeRef]
  );

  const handleMouseDown = useCallback(
    (event: React.MouseEvent<HTMLCanvasElement>) => {
      setIsDragging(true);
      const startPos = { x: event.clientX, y: event.clientY };
      setLastDragPos(startPos);
      mouseDownPosRef.current = startPos;
    },
    []
  );

  const handleMouseMove = useCallback(
    (event: React.MouseEvent<HTMLCanvasElement>) => {
      if (!isDragging || !lastDragPos) {
        return;
      }
      const dx = event.clientX - lastDragPos.x;
      const dy = event.clientY - lastDragPos.y;
      setPan(prev => ({ x: prev.x + dx, y: prev.y + dy }));
      setLastDragPos({ x: event.clientX, y: event.clientY });
    },
    [isDragging, lastDragPos]
  );

  const handleMouseUp = useCallback(() => {
    setIsDragging(false);
    setLastDragPos(null);
    // Delay clearing mouseDownPosRef to allow click detection
    setTimeout(() => {
      mouseDownPosRef.current = null;
    }, 0);
  }, []);

  const handleMouseLeave = useCallback(() => {
    setIsDragging(false);
    setLastDragPos(null);
    mouseDownPosRef.current = null;
  }, []);

  const handleTouchStart = useCallback(
    (event: React.TouchEvent<HTMLCanvasElement>) => {
      if (event.touches.length === 2) {
        const distance = getTouchDistance(event.touches);
        setTouchStartDistance(distance);
        setTouchStartZoom(zoom);
        event.preventDefault();
      }
    },
    [zoom]
  );

  const handleTouchMove = useCallback(
    (event: React.TouchEvent<HTMLCanvasElement>) => {
      if (event.touches.length === 2 && touchStartDistance !== null) {
        const currentDistance = getTouchDistance(event.touches);
        const scale = currentDistance / touchStartDistance;
        const newZoom = Math.max(
          minZoom,
          Math.min(maxZoom, touchStartZoom * scale)
        );
        setZoom(newZoom);
        event.preventDefault();
      }
    },
    [touchStartDistance, touchStartZoom, minZoom, maxZoom]
  );

  const handleTouchEnd = useCallback(() => {
    setTouchStartDistance(null);
  }, []);

  return {
    zoom,
    pan,
    isDragging,
    handleWheel,
    handleMouseDown,
    handleMouseMove,
    handleMouseUp,
    handleMouseLeave,
    resetZoomPan,
    mouseDownPosRef,
    handleTouchStart,
    handleTouchMove,
    handleTouchEnd,
    DRAG_THRESHOLD_SQUARED,
  };
}
