import React, {
  useState,
  useEffect,
  useRef,
  useCallback,
  useMemo,
} from 'react';
import { useTranslation } from 'react-i18next';
import { Box, CircularProgress, Typography } from '@mui/material';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import ArrowForwardIcon from '@mui/icons-material/ArrowForward';
import FullscreenExitRoundedIcon from '@mui/icons-material/FullscreenExitRounded';
import { ComponentResultData } from '../../../types/componentResult.interface';
import './CameraGrid.css';
import {
  drawLabelsOnCanvas,
  LabelTextHitbox,
} from '../../../utils/drowLabelsOnCanvas.function';
import { drawHumanDefects } from '../../../utils/drawHumanDefects';
import { calculateCanvasDimensions } from '../../../utils/calculateCanvasDimensions';
import AnnotationBox from '../AnnotationBox/AnnotationBox';
import { UpdateManualLabel } from '../../../types/updateInspection.interface';
import {
  useComponentResultsStore,
  imageReadySubject,
} from '../../../store/componentResultsStore';
import {
  ImageInterface,
  ImageResultLabel,
} from '../../../types/imageResult.interface';
import { useConfig } from '../../../hooks/useConfig';
import { useHumanDefects } from '../../../hooks/useHumanDefects';
import { useAiLabelOverrides } from '../../../hooks/useAiLabelOverrides';
import { usePopupPosition } from '../../../hooks/usePopupPosition';
import { useCanvasZoomPan } from '../../../hooks/useCanvasZoomPan';
import { useImageFetcher } from '../../../hooks/useImageFetcher';
import { getDefectTextColor } from '../../../utils/defectColors';
import { findClickedLabel } from '../../../utils/findClickedLabel';
import { PolygonActionPopup } from '../PolygonActionPopup';
import { DefectClassSelector } from '../DefectClassSelector';
// CanvasControls removed — controls moved to BottomControlBar and LeftSidebar
import { UndoCorrectionPopup } from '../UndoCorrectionPopup';
import { ImageDetailModal } from '../ImageDetailModal/ImageDetailModal';
import {
  groupImagesByCamera,
  createFlattenedImageSequence,
  getNextImage,
  getPreviousImage,
} from '../../../utils/imageNavigation';

interface Props {
  selectedCaptureId?: string;
  showHumanOverlay?: boolean;
  showAISegmentation?: boolean;
  aiDefectFilter?: boolean;
  onCaptureIdChange?: (captureId: string) => void;
  onToggleAISegmentation?: () => void;
  onToggleHumanOverlay?: () => void;
  isFullscreen?: boolean;
  onToggleFullscreen?: () => void;
}

export const CameraGrid: React.FC<Props> = ({
  selectedCaptureId: selectedCaptureIdProp,
  showHumanOverlay = true,
  showAISegmentation = true,
  onCaptureIdChange,
  isFullscreen: isFullscreenProp = false,
  onToggleFullscreen,
}) => {
  const { t } = useTranslation();
  const {
    currentComponentResult: componentResult,
    updateComponentResult,
    updateLastUserInteraction,
  } = useComponentResultsStore();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  // Popup position state (from custom hook)
  const {
    clickPosition,
    setClickPosition,
    annotationPosition,
    setAnnotationPosition,
    showAnnotationBox,
    setShowAnnotationBox,
    closeAnnotationBox,
  } = usePopupPosition({ canvasRef });
  const [imageSize, setImageSize] = useState<{
    width: number;
    height: number;
    scale: number;
    offsetX: number;
    offsetY: number;
  } | null>(null);
  // Internal state to track selected capture ID
  const [selectedCaptureId, setSelectedCaptureId] = useState<
    string | undefined
  >(selectedCaptureIdProp);
  const [labelPositionOverrides, setLabelPositionOverrides] = useState<
    Record<number, { x: number; y: number }>
  >({});
  const [labelTextHitboxes, setLabelTextHitboxes] = useState<LabelTextHitbox[]>(
    []
  );
  const [isLabelHovering, setIsLabelHovering] = useState(false);
  const labelDragStateRef = useRef<{
    labelId: number;
    offsetX: number;
    offsetY: number;
    hasMoved: boolean;
  } | null>(null);
  const suppressNextClickRef = useRef(false);
  // Fullscreen state — controlled by parent via props
  const isFullscreen = isFullscreenProp;
  // Detail modal state
  const [detailModalOpen, setDetailModalOpen] = useState(false);
  // Zoom indicator visibility state
  const [_showZoomIndicator, setShowZoomIndicator] = useState(false);
  const zoomIndicatorTimerRef = useRef<NodeJS.Timeout | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);
  const aiClickImageCoordsRef = useRef<{ x: number; y: number } | null>(null);

  // Compute available capture IDs from predicted results
  const availableCaptureIds = useMemo(
    () =>
      componentResult?.predictedImageResults?.map(
        result => result.image!.captureId
      ) ?? [],
    [componentResult?.predictedImageResults]
  );

  // Handle auto-selection: update both internal state and notify parent
  const handleCaptureIdAutoSelected = useCallback(
    (captureId: string) => {
      setSelectedCaptureId(captureId);
      onCaptureIdChange?.(captureId);
    },
    [onCaptureIdChange]
  );

  // Image fetching hook
  const { imageUrl, imageData, setImageData, isLoading, isUploading, error } =
    useImageFetcher({
      componentId: componentResult?.componentId,
      captureId: selectedCaptureId,
      availableCaptureIds,
      onCaptureIdAutoSelected: handleCaptureIdAutoSelected,
      refreshKey,
    });

  // When image:ready WS event fires for the current capture, trigger a re-fetch
  useEffect(() => {
    const sub = imageReadySubject.subscribe(event => {
      if (
        event.componentId === componentResult?.componentId &&
        event.captureId === selectedCaptureId
      ) {
        setRefreshKey(k => k + 1);
      }
    });
    return () => sub.unsubscribe();
  }, [componentResult?.componentId, selectedCaptureId]);

  // Store update handlers for AI label mutations
  const handleLabelCloneSuccess = useCallback(
    (clonedLabel: ImageResultLabel) => {
      if (!componentResult || !imageData) {
        return;
      }

      const updatedComponentResult = structuredClone(componentResult);
      const captureId = imageData.captureId;

      // Ensure manualImageResults exists
      if (!updatedComponentResult.manualImageResults) {
        updatedComponentResult.manualImageResults = [];
      }

      // Find or create manual result for this capture
      let manualResult = updatedComponentResult.manualImageResults.find(
        result => result.image?.captureId === captureId
      );

      if (!manualResult) {
        // Create a new manual result if it doesn't exist
        manualResult = {
          id: Date.now(),
          image: { captureId } as ImageInterface,
          imageResultLabels: [],
          // cast to manualImageResults entry because provided data is enough, other fields are redundant
        } as Partial<
          ComponentResultData['manualImageResults'][number]
        > as ComponentResultData['manualImageResults'][number];
        updatedComponentResult.manualImageResults.push(manualResult);
      }

      if (!manualResult.imageResultLabels) {
        manualResult.imageResultLabels = [];
      }

      // Add the cloned label
      manualResult.imageResultLabels.push(clonedLabel);

      updateComponentResult(updatedComponentResult);

      // Also update local imageData state for immediate canvas re-render
      setImageData(prevImageData => {
        if (!prevImageData) {
          return prevImageData;
        }
        const updatedImageData = structuredClone(prevImageData);
        if (!updatedImageData.manualImageResult) {
          updatedImageData.manualImageResult = {
            id: Date.now(),
            imageResultLabels: [],
          } as typeof updatedImageData.manualImageResult;
        }
        if (!updatedImageData.manualImageResult.imageResultLabels) {
          updatedImageData.manualImageResult.imageResultLabels = [];
        }
        updatedImageData.manualImageResult.imageResultLabels.push(clonedLabel);
        return updatedImageData;
      });
    },
    [componentResult, imageData, updateComponentResult]
  );

  const handleLabelUndoSuccess = useCallback(
    (deletedLabelId: number, _originalLabelId: number) => {
      if (!componentResult || !imageData) {
        return;
      }

      const updatedComponentResult = structuredClone(componentResult);
      const captureId = imageData.captureId;

      if (updatedComponentResult.manualImageResults) {
        const manualResultIndex =
          updatedComponentResult.manualImageResults.findIndex(
            result => result.image?.captureId === captureId
          );

        if (manualResultIndex >= 0) {
          const manualResult =
            updatedComponentResult.manualImageResults[manualResultIndex];

          if (manualResult.imageResultLabels) {
            manualResult.imageResultLabels =
              manualResult.imageResultLabels.filter(
                label => label.id !== deletedLabelId
              );

            if (manualResult.imageResultLabels.length === 0) {
              updatedComponentResult.manualImageResults.splice(
                manualResultIndex,
                1
              );
            }
          }
        }
      }

      updateComponentResult(updatedComponentResult);

      // Also update local imageData state for immediate canvas re-render
      setImageData(prevImageData => {
        if (!prevImageData?.manualImageResult?.imageResultLabels) {
          return prevImageData;
        }
        const updatedImageData = structuredClone(prevImageData);
        updatedImageData.manualImageResult.imageResultLabels =
          updatedImageData.manualImageResult.imageResultLabels.filter(
            label => label.id !== deletedLabelId
          );
        return updatedImageData;
      });
    },
    [componentResult, imageData, updateComponentResult]
  );

  const handleLabelUpdateSuccess = useCallback(
    (updatedLabel: ImageResultLabel) => {
      if (!componentResult || !imageData) {
        return;
      }

      const updatedComponentResult = structuredClone(componentResult);
      const captureId = imageData.captureId;

      if (updatedComponentResult.manualImageResults) {
        const manualResult = updatedComponentResult.manualImageResults.find(
          result => result.image?.captureId === captureId
        );

        if (manualResult?.imageResultLabels) {
          const labelIndex = manualResult.imageResultLabels.findIndex(
            label => label.id === updatedLabel.id
          );
          if (labelIndex >= 0) {
            manualResult.imageResultLabels[labelIndex] = updatedLabel;
          }
        }
      }

      updateComponentResult(updatedComponentResult);

      // Also update local imageData state for immediate canvas re-render
      setImageData(prevImageData => {
        if (!prevImageData?.manualImageResult?.imageResultLabels) {
          return prevImageData;
        }
        const updatedImageData = structuredClone(prevImageData);
        const labelIndex =
          updatedImageData.manualImageResult.imageResultLabels.findIndex(
            label => label.id === updatedLabel.id
          );
        if (labelIndex >= 0) {
          updatedImageData.manualImageResult.imageResultLabels[labelIndex] =
            updatedLabel;
        }
        return updatedImageData;
      });
    },
    [componentResult, imageData, updateComponentResult]
  );

  // AI label interaction state (from custom hook)
  const {
    selectedAiLabel,
    setSelectedAiLabel,
    selectedClonedLabel,
    setSelectedClonedLabel,
    showPolygonPopup,
    setShowPolygonPopup,
    showClassSelector,
    setShowClassSelector,
    showUndoPopup,
    setShowUndoPopup,
    filterClonedLabels,
    getClonedLabels,
    handleDismissLabel,
    handleReclassifyClick,
    handleClassSelect,
    handleClosePopups,
    handleResetToAi,
    handleDismissClonedLabel,
    handleReclassifyClonedClick,
  } = useAiLabelOverrides({
    onDismissSuccess: handleLabelCloneSuccess,
    onReclassifySuccess: handleLabelCloneSuccess,
    onUndoSuccess: handleLabelUndoSuccess,
    onUpdateCloneSuccess: handleLabelUpdateSuccess,
    onError: message => console.error(message),
  });

  const {
    zoom,
    pan,
    isDragging,
    mouseDownPosRef,
    handleWheel: baseHandleWheel,
    handleMouseDown,
    handleMouseMove,
    handleMouseUp,
    handleMouseLeave,
    resetZoomPan,
    handleTouchStart,
    handleTouchMove,
    handleTouchEnd,
    DRAG_THRESHOLD_SQUARED,
  } = useCanvasZoomPan({
    minZoom: 0.5,
    maxZoom: 5,
    initialZoom: 1,
  });

  // Attach non-passive wheel listener to prevent page zoom when scrolling on canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) {
      return;
    }

    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      event.stopPropagation();
      // Track canvas interaction for auto-jump cooldown
      updateLastUserInteraction();
      if (!imageSize) {
        return;
      }
      // Manually create the offset values since native events don't have offsetX/offsetY reliably
      const rect = canvas.getBoundingClientRect();
      const offsetX = event.clientX - rect.left;
      const offsetY = event.clientY - rect.top;
      // Create a minimal event-like object for the hook
      const syntheticEvent = {
        preventDefault: () => {},
        nativeEvent: { offsetX, offsetY },
        deltaY: event.deltaY,
      } as React.WheelEvent<HTMLCanvasElement>;
      baseHandleWheel(syntheticEvent);
    };

    canvas.addEventListener('wheel', onWheel, { passive: false });
    return () => canvas.removeEventListener('wheel', onWheel);
  }, [baseHandleWheel, imageSize, updateLastUserInteraction]);

  // Image navigation for fullscreen mode
  const cameraMap = groupImagesByCamera(componentResult);
  const imageSequence = createFlattenedImageSequence(cameraMap, 'none');

  const { getDefectBackgroundColor } = useConfig();

  // Human defects state management (from custom hook)
  const { humanDefects, setHumanDefects } = useHumanDefects({
    captureId: selectedCaptureId,
    componentId: componentResult?.componentId,
    manualImageResults: componentResult?.manualImageResults,
  });

  // Navigation handlers for bottom pagination
  const handlePreviousImage = useCallback(() => {
    if (!selectedCaptureId || imageSequence.length === 0) {
      return;
    }
    const prevImage = getPreviousImage(imageSequence, selectedCaptureId);
    if (prevImage && onCaptureIdChange) {
      onCaptureIdChange(prevImage.captureId);
    }
  }, [selectedCaptureId, imageSequence, onCaptureIdChange]);

  const handleNextImage = useCallback(() => {
    if (!selectedCaptureId || imageSequence.length === 0) {
      return;
    }
    const nextImage = getNextImage(imageSequence, selectedCaptureId);
    if (nextImage && onCaptureIdChange) {
      onCaptureIdChange(nextImage.captureId);
    }
  }, [selectedCaptureId, imageSequence, onCaptureIdChange]);

  // Get current image position info
  const currentImageIndex = imageSequence.findIndex(
    img => img.captureId === selectedCaptureId
  );
  const currentImageInfo =
    currentImageIndex >= 0 ? imageSequence[currentImageIndex] : null;

  // Get images for current camera to show per-camera count
  const currentCameraImages = useMemo(() => {
    if (!currentImageInfo) {
      return [];
    }
    return cameraMap.get(currentImageInfo.cameraIndex) || [];
  }, [cameraMap, currentImageInfo]);

  useEffect(() => {
    if (selectedCaptureIdProp !== undefined) {
      setSelectedCaptureId(selectedCaptureIdProp);
    }
  }, [selectedCaptureIdProp]);

  useEffect(() => {
    labelDragStateRef.current = null;
    suppressNextClickRef.current = false;
    setIsLabelHovering(false);
    setLabelTextHitboxes([]);
    setLabelPositionOverrides({});
  }, [selectedCaptureId, imageUrl]);

  // Memoize the drawCanvas function to prevent unnecessary recreations
  const drawCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas || !imageUrl) {
      return;
    }

    const ctx = canvas.getContext('2d');
    if (!ctx) {
      return;
    }

    const img = new Image();
    img.onload = () => {
      // Use the canvas parent (inner Box with overflow:hidden) for accurate dimensions
      const container = canvas.parentElement;
      if (!container) {
        return;
      }

      const {
        width: displayWidth,
        height: displayHeight,
        scale,
        offsetX,
        offsetY,
      } = calculateCanvasDimensions(img, container, isFullscreen);

      // Full resolution: buffer at device pixel ratio so scale-to-fit stays sharp (no compression)
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const bufferWidth = Math.round(displayWidth * dpr);
      const bufferHeight = Math.round(displayHeight * dpr);
      canvas.width = bufferWidth;
      canvas.height = bufferHeight;
      canvas.style.width = `${displayWidth}px`;
      canvas.style.height = `${displayHeight}px`;

      setImageSize({
        width: img.width,
        height: img.height,
        scale,
        offsetX,
        offsetY,
      });

      ctx.clearRect(0, 0, canvas.width, canvas.height);

      // Fill canvas with background to show image boundaries
      ctx.fillStyle = '#666666';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.translate(pan.x + offsetX, pan.y + offsetY);
      ctx.scale(zoom * scale, zoom * scale);

      // Draw image at natural size (scale-to-fit only, no downscale)
      ctx.drawImage(img, 0, 0, img.width, img.height);

      const nextHitboxes: LabelTextHitbox[] = [];

      if (
        imageData?.predictedImageResult?.imageResultLabels &&
        showAISegmentation
      ) {
        const manualLabels =
          imageData?.manualImageResult?.imageResultLabels || [];
        const filteredPredictedLabels = filterClonedLabels(
          imageData.predictedImageResult.imageResultLabels,
          manualLabels
        );
        const predictedHitboxes = drawLabelsOnCanvas(
          ctx,
          filteredPredictedLabels,
          true,
          {
            highlightedLabelId: selectedAiLabel?.id,
            labelPositionOverrides,
          }
        );
        nextHitboxes.push(...predictedHitboxes);

        // Draw cloned labels (manual corrections) with different highlighting
        const clonedLabels = getClonedLabels(manualLabels);
        if (clonedLabels.length > 0) {
          const clonedHitboxes = drawLabelsOnCanvas(ctx, clonedLabels, true, {
            highlightedLabelId: selectedClonedLabel?.id,
            labelPositionOverrides,
          });
          nextHitboxes.push(...clonedHitboxes);
        }
      }
      if (humanDefects.length > 0 && showHumanOverlay) {
        drawHumanDefects(ctx, humanDefects, {
          getDefectBackgroundColor: (defectType: string) =>
            defectType === 'Defect'
              ? getDefectBackgroundColor(defectType)
              : getDefectTextColor(defectType),
        });
      }
      ctx.restore();
      setLabelTextHitboxes(nextHitboxes);
    };
    img.src = imageUrl;
  }, [
    imageUrl,
    isFullscreen,
    imageData,
    humanDefects,
    showHumanOverlay,
    showAISegmentation,
    pan,
    zoom,
    filterClonedLabels,
    getClonedLabels,
    selectedAiLabel,
    selectedClonedLabel,
    labelPositionOverrides,
  ]);

  useEffect(() => {
    if (imageUrl && imageData) {
      drawCanvas();
    }
  }, [imageUrl, imageData, humanDefects]);

  // Combine the canvas redraw useEffect for better performance
  useEffect(() => {
    if (canvasRef.current && imageUrl) {
      drawCanvas();
    }
  }, [drawCanvas]);

  // ResizeObserver — redraw canvas whenever the container size changes
  // (handles fullscreen exit, sidebar collapse, history drawer expand, etc.)
  useEffect(() => {
    const container = containerRef.current;
    if (!container) {
      return;
    }

    const observer = new ResizeObserver(() => {
      if (canvasRef.current && imageUrl) {
        drawCanvas();
      }
    });
    observer.observe(container);
    return () => observer.disconnect();
  }, [drawCanvas, imageUrl]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && isFullscreen) {
        resetZoomPan();
        onToggleFullscreen?.();
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isFullscreen]);

  // Memoize click position calculations
  const getClickCoordinates = useCallback(
    (event: React.MouseEvent<HTMLCanvasElement>) => {
      const canvas = canvasRef.current;
      if (!canvas || !imageSize) {
        return null;
      }

      const rect = canvas.getBoundingClientRect();
      const mouseX = event.clientX - rect.left;
      const mouseY = event.clientY - rect.top;
      const x = (mouseX - pan.x - imageSize.offsetX) / zoom / imageSize.scale;
      const y = (mouseY - pan.y - imageSize.offsetY) / zoom / imageSize.scale;
      return { x, y };
    },
    [imageSize, pan, zoom]
  );

  // Check if coordinates are within image boundaries
  const isWithinImageBounds = useCallback(
    (x: number, y: number): boolean => {
      if (!imageSize) {
        return false;
      }
      return x >= 0 && x <= imageSize.width && y >= 0 && y <= imageSize.height;
    },
    [imageSize]
  );

  // Memoize defect detection
  const findClickedDefect = useCallback(
    (x: number, y: number) => {
      return humanDefects.find(defect => {
        const defectX = defect.defectPoint.x;
        const defectY = defect.defectPoint.y;
        const distance = Math.sqrt(
          Math.pow(x - defectX, 2) + Math.pow(y - defectY, 2)
        );
        return distance < CLICK_DETECTION_RADIUS;
      });
    },
    [humanDefects]
  );

  const stopLabelDrag = useCallback(() => {
    const dragState = labelDragStateRef.current;
    labelDragStateRef.current = null;
    if (dragState?.hasMoved) {
      suppressNextClickRef.current = true;
    }
  }, []);

  const startLabelDrag = useCallback(
    (
      labelId: number,
      pointerX: number,
      pointerY: number,
      event: React.MouseEvent<HTMLCanvasElement>
    ) => {
      const hitbox = labelTextHitboxes.find(item => item.labelId === labelId);
      if (!hitbox) {
        return false;
      }

      closeAnnotationBox();
      setShowPolygonPopup(false);
      setShowClassSelector(false);
      setShowUndoPopup(false);

      labelDragStateRef.current = {
        labelId: hitbox.labelId,
        offsetX: pointerX - hitbox.x,
        offsetY: pointerY - hitbox.y,
        hasMoved: false,
      };
      setIsLabelHovering(true);
      event.preventDefault();
      return true;
    },
    [labelTextHitboxes, closeAnnotationBox]
  );

  const handleCanvasMouseDownCombined = useCallback(
    (event: React.MouseEvent<HTMLCanvasElement>) => {
      // Track canvas interaction for auto-jump cooldown
      updateLastUserInteraction();

      if (event.button !== 0 || !showAISegmentation) {
        handleMouseDown(event);
        return;
      }

      const coordinates = getClickCoordinates(event);
      if (!coordinates) {
        return;
      }

      const { x, y } = coordinates;
      for (let i = labelTextHitboxes.length - 1; i >= 0; i--) {
        const hitbox = labelTextHitboxes[i];
        const padding = 6;
        const insideX =
          x >= hitbox.x - padding && x <= hitbox.x + hitbox.width + padding;
        const insideY =
          y >= hitbox.y - padding && y <= hitbox.y + hitbox.height + padding;
        if (insideX && insideY) {
          startLabelDrag(hitbox.labelId, x, y, event);
          return;
        }
      }

      // Fallback: start drag when clicking AI shape itself.
      const aiLabels = imageData?.predictedImageResult?.imageResultLabels || [];
      const manualLabels =
        imageData?.manualImageResult?.imageResultLabels || [];
      const clickedAiLabel = findClickedLabel(
        x,
        y,
        filterClonedLabels(aiLabels, manualLabels)
      );
      if (clickedAiLabel && startLabelDrag(clickedAiLabel.id, x, y, event)) {
        return;
      }

      const clickedClonedLabel = findClickedLabel(
        x,
        y,
        getClonedLabels(manualLabels)
      );
      if (
        clickedClonedLabel &&
        startLabelDrag(clickedClonedLabel.id, x, y, event)
      ) {
        return;
      }

      handleMouseDown(event);
    },
    [
      updateLastUserInteraction,
      showAISegmentation,
      getClickCoordinates,
      labelTextHitboxes,
      imageData,
      filterClonedLabels,
      getClonedLabels,
      startLabelDrag,
      handleMouseDown,
    ]
  );

  const handleCanvasMouseMoveCombined = useCallback(
    (event: React.MouseEvent<HTMLCanvasElement>) => {
      const coordinates = getClickCoordinates(event);
      const dragState = labelDragStateRef.current;
      if (!coordinates) {
        return;
      }

      const { x, y } = coordinates;
      if (dragState) {
        event.preventDefault();
        const draggingHitbox = labelTextHitboxes.find(
          hitbox => hitbox.labelId === dragState.labelId
        );
        if (!draggingHitbox || !imageSize) {
          stopLabelDrag();
          return;
        }

        const minX = 0;
        const minY = 0;
        const maxX = imageSize.width - draggingHitbox.width;
        const maxY = imageSize.height - draggingHitbox.height;
        const nextX = Math.min(
          Math.max(x - dragState.offsetX, minX),
          Math.max(minX, maxX)
        );
        const nextY = Math.min(
          Math.max(y - dragState.offsetY, minY),
          Math.max(minY, maxY)
        );

        const currentPosition = labelPositionOverrides[dragState.labelId];
        if (
          !currentPosition ||
          Math.abs(currentPosition.x - nextX) > 0.2 ||
          Math.abs(currentPosition.y - nextY) > 0.2
        ) {
          dragState.hasMoved = true;
          setLabelPositionOverrides(prev => ({
            ...prev,
            [dragState.labelId]: { x: nextX, y: nextY },
          }));
        }
        return;
      }

      handleMouseMove(event);
      const isHoveringLabel =
        showAISegmentation &&
        labelTextHitboxes.some(hitbox => {
          const padding = 4;
          const insideX =
            x >= hitbox.x - padding && x <= hitbox.x + hitbox.width + padding;
          const insideY =
            y >= hitbox.y - padding && y <= hitbox.y + hitbox.height + padding;
          return insideX && insideY;
        });
      if (isHoveringLabel !== isLabelHovering) {
        setIsLabelHovering(isHoveringLabel);
      }
    },
    [
      getClickCoordinates,
      labelTextHitboxes,
      imageSize,
      labelPositionOverrides,
      handleMouseMove,
      showAISegmentation,
      isLabelHovering,
      stopLabelDrag,
    ]
  );

  const handleCanvasMouseUpCombined = useCallback(
    (_event: React.MouseEvent<HTMLCanvasElement>) => {
      if (labelDragStateRef.current) {
        stopLabelDrag();
        return;
      }
      handleMouseUp();
    },
    [handleMouseUp, stopLabelDrag]
  );

  const handleCanvasMouseLeaveCombined = useCallback(
    (_event: React.MouseEvent<HTMLCanvasElement>) => {
      stopLabelDrag();
      setIsLabelHovering(false);
      handleMouseLeave();
    },
    [handleMouseLeave, stopLabelDrag]
  );

  const handleCanvasClick = useCallback(
    (event: React.MouseEvent<HTMLCanvasElement>) => {
      if (suppressNextClickRef.current) {
        suppressNextClickRef.current = false;
        return;
      }

      const wasDrag = mouseDownPosRef.current
        ? (() => {
            const dx = event.clientX - mouseDownPosRef.current!.x;
            const dy = event.clientY - mouseDownPosRef.current!.y;
            const dragDistanceSquared = dx * dx + dy * dy;
            return dragDistanceSquared > DRAG_THRESHOLD_SQUARED;
          })()
        : false;

      mouseDownPosRef.current = null;
      if (wasDrag) {
        return;
      }

      const coordinates = getClickCoordinates(event);
      if (!coordinates) {
        return;
      }

      const { x, y } = coordinates;

      // Close any open popups first
      if (
        showAnnotationBox ||
        showPolygonPopup ||
        showClassSelector ||
        showUndoPopup
      ) {
        closeAnnotationBox();
        setShowPolygonPopup(false);
        setShowClassSelector(false);
        setShowUndoPopup(false);
        setSelectedAiLabel(null);
        setSelectedClonedLabel(null);
        return;
      }

      // Check for AI label click first (polygons take priority)
      const aiLabels = imageData?.predictedImageResult?.imageResultLabels || [];
      const manualLabels =
        imageData?.manualImageResult?.imageResultLabels || [];
      const clickedAiLabel = findClickedLabel(
        x,
        y,
        filterClonedLabels(aiLabels, manualLabels)
      );

      if (clickedAiLabel) {
        setSelectedAiLabel(clickedAiLabel);
        setClickPosition({ x: event.clientX, y: event.clientY });
        aiClickImageCoordsRef.current = { x, y };
        setShowPolygonPopup(true);
        return;
      }

      // Check for cloned label click (show undo option)
      const clonedLabels = getClonedLabels(manualLabels);
      const clickedClonedLabel = findClickedLabel(x, y, clonedLabels);

      if (clickedClonedLabel) {
        setSelectedClonedLabel(clickedClonedLabel);
        setClickPosition({ x: event.clientX, y: event.clientY });
        setShowUndoPopup(true);
        return;
      }

      // Check for existing human defect click
      const clickedDefect = findClickedDefect(x, y);
      if (clickedDefect) {
        openAnnotationBoxForDefect(event, clickedDefect);
        return;
      }

      // Open annotation box for new defect only if within image bounds
      if (isWithinImageBounds(x, y)) {
        openAnnotationBoxForNewDefect(event, x, y);
      }
    },
    [
      getClickCoordinates,
      findClickedDefect,
      showAnnotationBox,
      showPolygonPopup,
      showClassSelector,
      showUndoPopup,
      imageData,
      filterClonedLabels,
      getClonedLabels,
      closeAnnotationBox,
      setClickPosition,
      setAnnotationPosition,
      setSelectedAiLabel,
      setSelectedClonedLabel,
      setShowAnnotationBox,
      setShowPolygonPopup,
      setShowClassSelector,
      setShowUndoPopup,
    ]
  );

  const handleAnnotationSuccess = (newDefect: UpdateManualLabel) => {
    setHumanDefects(prevDefects => {
      const updatedDefects = [...prevDefects, newDefect];
      return updatedDefects;
    });
    setShowAnnotationBox(false);
    setClickPosition(null);
    setAnnotationPosition(null);
    // Canvas redraws reactively via useEffect when humanDefects changes

    // Update component in store to propagate changes
    // Use spread instead of structuredClone to preserve predictedImageResults reference,
    // preventing availableCaptureIds from changing and triggering an image reload.
    if (componentResult && imageData) {
      const captureId = imageData.captureId;

      const existingManual = componentResult.manualImageResults ?? [];
      const manualResult = existingManual.find(
        result => result.image?.captureId === captureId
      );

      let updatedManualResults;
      if (!manualResult) {
        const newManualResult = {
          id: Date.now(),
          image: { captureId } as ImageInterface,
          imageResultLabels: [
            {
              id: newDefect.id!,
              xy: [0, newDefect.defectPoint.x, newDefect.defectPoint.y, 25, 25],
              label: newDefect.defectPoint.defectClass,
            } as ImageResultLabel,
          ],
        } as Partial<
          ComponentResultData['manualImageResults'][number]
        > as ComponentResultData['manualImageResults'][number];
        updatedManualResults = [...existingManual, newManualResult];
      } else {
        const updatedLabels = [
          ...(manualResult.imageResultLabels ?? []).filter(
            l => l.label !== 'Ok'
          ),
          {
            id: newDefect.id!,
            xy: [0, newDefect.defectPoint.x, newDefect.defectPoint.y, 25, 25],
            label: newDefect.defectPoint.defectClass,
          } as ImageResultLabel,
        ];
        updatedManualResults = existingManual.map(r =>
          r.image?.captureId === captureId
            ? { ...r, imageResultLabels: updatedLabels }
            : r
        );
      }

      updateComponentResult({
        ...componentResult,
        manualImageResults: updatedManualResults,
      });
    }
  };

  const handleDeleteSuccess = (deletedDefectId: number) => {
    setHumanDefects(prevDefects =>
      prevDefects.filter(defect => defect.id !== deletedDefectId)
    );

    // Update component in store to propagate changes
    if (componentResult && imageData) {
      const captureId = imageData.captureId;
      const existingManual = componentResult.manualImageResults ?? [];

      const updatedManualResults = existingManual
        .map(result => {
          if (result.image?.captureId !== captureId) return result;
          const updatedLabels = (result.imageResultLabels ?? []).filter(
            label => label.id !== deletedDefectId
          );
          return updatedLabels.length > 0
            ? { ...result, imageResultLabels: updatedLabels }
            : null;
        })
        .filter(Boolean) as ComponentResultData['manualImageResults'];

      updateComponentResult({
        ...componentResult,
        manualImageResults: updatedManualResults,
      });
    }
  };

  const toggleFullscreen = () => {
    resetZoomPan();
    onToggleFullscreen?.();
  };

  // Keyboard shortcuts for canvas controls
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      // Ignore if user is typing in an input field
      if (
        event.target instanceof HTMLInputElement ||
        event.target instanceof HTMLTextAreaElement
      ) {
        return;
      }

      switch (event.key) {
        case 'ArrowLeft':
          // Previous image (Left arrow)
          event.preventDefault();
          handlePreviousImage();
          break;

        case 'ArrowRight':
          // Next image (Right arrow)
          event.preventDefault();
          handleNextImage();
          break;

        case 'r':
        case 'R':
          // Reset zoom/pan (R key)
          if (!event.ctrlKey && !event.metaKey) {
            event.preventDefault();
            resetZoomPan();
          }
          break;

        case 'f':
        case 'F':
          // Toggle fullscreen (F key) - only if not caught by browser
          if (!event.ctrlKey && !event.metaKey) {
            event.preventDefault();
            toggleFullscreen();
          }
          break;

        default:
          break;
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [handlePreviousImage, handleNextImage, resetZoomPan]);

  // Show zoom indicator when zoom changes, hide after delay
  useEffect(() => {
    if (zoom !== 1) {
      setShowZoomIndicator(true);

      // Clear existing timer
      if (zoomIndicatorTimerRef.current) {
        clearTimeout(zoomIndicatorTimerRef.current);
      }

      // Hide indicator after 1.5 seconds of inactivity
      zoomIndicatorTimerRef.current = setTimeout(() => {
        setShowZoomIndicator(false);
      }, 1500);
    } else {
      // Hide immediately if zoom is back to 100%
      setShowZoomIndicator(false);
      if (zoomIndicatorTimerRef.current) {
        clearTimeout(zoomIndicatorTimerRef.current);
      }
    }

    return () => {
      if (zoomIndicatorTimerRef.current) {
        clearTimeout(zoomIndicatorTimerRef.current);
      }
    };
  }, [zoom]);

  // Detail modal handlers
  const handleCloseDetailModal = useCallback(() => {
    setDetailModalOpen(false);
  }, []);

  const handleModalLabelUpdated = useCallback(
    (updatedImage: ImageInterface) => {
      // Update local imageData state for immediate feedback
      setImageData(updatedImage);

      // Also update the store to propagate changes
      if (componentResult && selectedCaptureId) {
        const updatedComponentResult = structuredClone(componentResult);

        // Ensure manualImageResults exists
        if (!updatedComponentResult.manualImageResults) {
          updatedComponentResult.manualImageResults = [];
        }

        // Find or create manual result for this capture
        let manualResult = updatedComponentResult.manualImageResults.find(
          result => result.image?.captureId === selectedCaptureId
        );

        if (!manualResult && updatedImage.manualImageResult) {
          // Create a new manual result entry
          manualResult = {
            id: Date.now(),
            image: { captureId: selectedCaptureId } as ImageInterface,
            imageResultLabels:
              updatedImage.manualImageResult.imageResultLabels || [],
          } as Partial<
            ComponentResultData['manualImageResults'][number]
          > as ComponentResultData['manualImageResults'][number];
          updatedComponentResult.manualImageResults.push(manualResult);
        } else if (manualResult && updatedImage.manualImageResult) {
          // Update existing manual result
          manualResult.imageResultLabels =
            updatedImage.manualImageResult.imageResultLabels;
        }

        updateComponentResult(updatedComponentResult);
      }
    },
    [componentResult, selectedCaptureId, updateComponentResult, setImageData]
  );

  const CLICK_DETECTION_RADIUS = 10;

  const openAnnotationBoxForDefect = useCallback(
    (event: React.MouseEvent, defect: UpdateManualLabel) => {
      setClickPosition({ x: event.clientX, y: event.clientY });
      setAnnotationPosition({
        x: defect.defectPoint.x,
        y: defect.defectPoint.y,
      });
      setShowAnnotationBox(true);
    },
    []
  );

  const openAnnotationBoxForNewDefect = useCallback(
    (event: React.MouseEvent, x: number, y: number) => {
      setClickPosition({ x: event.clientX, y: event.clientY });
      setAnnotationPosition({ x, y });
      setShowAnnotationBox(true);
    },
    []
  );

  // Clamp popup position within the image view container
  const getClampedPopupPosition = useCallback(
    (rawPosition: { x: number; y: number }) => {
      const container = containerRef.current;
      if (!container) {
        return { left: rawPosition.x + 20, top: rawPosition.y };
      }
      const rect = container.getBoundingClientRect();
      const popupWidth = 300;
      const popupHeight = 350;

      let left = rawPosition.x + 20;
      let top = rawPosition.y - popupHeight / 2;

      // Flip to left side if overflowing right
      if (left + popupWidth > rect.right) {
        left = rawPosition.x - popupWidth - 20;
      }
      if (left < rect.left) {
        left = rect.left + 8;
      }
      if (top + popupHeight > rect.bottom) {
        top = rect.bottom - popupHeight - 8;
      }
      if (top < rect.top) {
        top = rect.top + 8;
      }
      return { left, top };
    },
    []
  );

  useEffect(() => {
    resetZoomPan();
  }, [imageUrl, resetZoomPan]);

  // Fullscreen navigation handlers
  const handleFullscreenPrevious = useCallback(() => {
    if (!selectedCaptureId || imageSequence.length === 0) {
      return;
    }
    const prevImage = getPreviousImage(imageSequence, selectedCaptureId);
    if (prevImage && onCaptureIdChange) {
      onCaptureIdChange(prevImage.captureId);
    }
  }, [selectedCaptureId, imageSequence, onCaptureIdChange]);

  const handleFullscreenNext = useCallback(() => {
    if (!selectedCaptureId || imageSequence.length === 0) {
      return;
    }
    const nextImage = getNextImage(imageSequence, selectedCaptureId);
    if (nextImage && onCaptureIdChange) {
      onCaptureIdChange(nextImage.captureId);
    }
  }, [selectedCaptureId, imageSequence, onCaptureIdChange]);

  // Keyboard navigation in fullscreen
  useEffect(() => {
    if (!isFullscreen) {
      return;
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        resetZoomPan();
        onToggleFullscreen?.();
      } else if (event.key === 'ArrowLeft') {
        handleFullscreenPrevious();
      } else if (event.key === 'ArrowRight') {
        handleFullscreenNext();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    isFullscreen,
    handleFullscreenPrevious,
    handleFullscreenNext,
    resetZoomPan,
  ]);

  return (
    <Box
      ref={containerRef}
      sx={{
        width: '100%',
        height: '100%',
        position: 'relative',
        bgcolor: isFullscreen ? 'black' : 'transparent',
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'center',
        transition: 'background-color 0.3s ease',
      }}
      className={isFullscreen ? 'fullscreen-container' : ''}
    >
      {!componentResult ? (
        <Box
          sx={{
            display: 'flex',
            justifyContent: 'center',
            alignItems: 'center',
            height: '100%',
            color: 'text.secondary',
          }}
        >
          {t('cameraGrid.noComponentSelected')}
        </Box>
      ) : isUploading ||
        (!imageUrl &&
          !error &&
          availableCaptureIds.length === 0 &&
          !componentResult.inspectionCompleted) ? (
        <Box
          sx={{
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'center',
            alignItems: 'center',
            height: '100%',
            gap: 1,
          }}
        >
          <CircularProgress size={24} />
          <Typography variant="body2" sx={{ color: 'var(--text-primary)' }}>
            {isUploading
              ? t('cameraGrid.uploadingCloud')
              : t('cameraGrid.waitingForImages')}
          </Typography>
        </Box>
      ) : error ? (
        <Box sx={{ p: 2, color: 'error.main' }}>{error}</Box>
      ) : (
        <Box
          sx={{
            width: '100%',
            height: '100%',
            overflow: 'hidden',
            position: 'relative',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'center',
            alignItems: 'center',
          }}
        >
          <canvas
            ref={canvasRef}
            onClick={handleCanvasClick}
            onMouseDown={handleCanvasMouseDownCombined}
            onMouseMove={handleCanvasMouseMoveCombined}
            onMouseUp={handleCanvasMouseUpCombined}
            onMouseLeave={handleCanvasMouseLeaveCombined}
            onTouchStart={handleTouchStart}
            onTouchMove={handleTouchMove}
            onTouchEnd={handleTouchEnd}
            onDragStart={event => event.preventDefault()}
            draggable={false}
            style={{
              maxWidth: isFullscreen ? '100vw' : '100%',
              maxHeight: isFullscreen ? '100vh' : '100%',
              borderRadius: isFullscreen ? '0' : '8px',
              objectFit: 'contain',
              cursor:
                labelDragStateRef.current || isDragging
                  ? 'grabbing'
                  : isLabelHovering
                    ? 'grab'
                    : 'default',
              touchAction: 'none',
              userSelect: 'none',
            }}
            data-component-name="CameraGrid"
          />

          {/* Loading overlay — darkens previous image while new one loads */}
          {isLoading && (
            <Box
              sx={{
                position: 'absolute',
                top: 0,
                left: 0,
                width: '100%',
                height: '100%',
                backgroundColor: 'rgba(0, 0, 0, 0.5)',
                display: 'flex',
                justifyContent: 'center',
                alignItems: 'center',
                borderRadius: isFullscreen ? '0' : '8px',
                zIndex: 10,
              }}
            >
              <CircularProgress />
            </Box>
          )}

          {/* Exit Fullscreen button — top-left corner */}
          {isFullscreen && (
            <button
              className="fullscreen-exit-btn"
              onClick={toggleFullscreen}
              title={t('cameraGrid.exitFullscreenEsc')}
              aria-label={t('bottomBar.exitFullscreen')}
            >
              <FullscreenExitRoundedIcon style={{ fontSize: 20 }} />
            </button>
          )}

          {/* Image Navigation Controls - Bottom of Image */}
          {!isFullscreen && imageSequence.length > 0 && (
            <div className="image-navigation-controls-bottom">
              <button
                className="nav-arrow-button"
                onClick={handlePreviousImage}
                disabled={imageSequence.length === 0}
                aria-label={t('header.previousImage')}
              >
                <ArrowBackIcon />
              </button>
              <div className="image-position-info">
                {currentImageInfo && (
                  <>
                    <div className="image-position-line1">
                      {currentImageInfo.sequentialIndex} /{' '}
                      {currentCameraImages.length}
                    </div>
                    <div className="image-position-line2">
                      CAM{' '}
                      {currentImageInfo.cameraIndex === null
                        ? 'UNKNOWN'
                        : currentImageInfo.cameraIndex}
                    </div>
                  </>
                )}
              </div>
              <button
                className="nav-arrow-button"
                onClick={handleNextImage}
                disabled={imageSequence.length === 0}
                aria-label={t('header.nextImage')}
              >
                <ArrowForwardIcon />
              </button>
            </div>
          )}

          {clickPosition &&
            showAnnotationBox &&
            (() => {
              const pos = getClampedPopupPosition(clickPosition);
              return (
                <div
                  style={{
                    position: 'fixed',
                    left: `${pos.left}px`,
                    top: `${pos.top}px`,
                    zIndex: 1000,
                  }}
                >
                  <AnnotationBox
                    current={imageData as ImageInterface}
                    addPin={() => {}}
                    onClose={() => setShowAnnotationBox(false)}
                    pinPosition={annotationPosition}
                    onAnnotationSuccess={handleAnnotationSuccess}
                    humanDefects={humanDefects}
                    onDeleteSuccess={handleDeleteSuccess}
                  />
                </div>
              );
            })()}

          {/* AI Label Action Popup */}
          {showPolygonPopup && selectedAiLabel && clickPosition && (
            <PolygonActionPopup
              label={selectedAiLabel}
              position={clickPosition}
              onDismiss={handleDismissLabel}
              onReclassify={handleReclassifyClick}
              onClose={handleClosePopups}
              onAddAnotherDefect={() => {
                setShowPolygonPopup(false);
                setSelectedAiLabel(null);
                const coords = aiClickImageCoordsRef.current;
                if (coords) {
                  setAnnotationPosition(coords);
                  setShowAnnotationBox(true);
                }
              }}
            />
          )}

          {/* Defect Class Selector */}
          {showClassSelector &&
            (selectedAiLabel || selectedClonedLabel) &&
            clickPosition && (
              <DefectClassSelector
                position={clickPosition}
                excludeClass={
                  (selectedAiLabel || selectedClonedLabel)?.label ?? ''
                }
                onSelect={handleClassSelect}
                onClose={handleClosePopups}
              />
            )}

          {/* Undo Correction Popup */}
          {showUndoPopup && selectedClonedLabel && clickPosition && (
            <UndoCorrectionPopup
              label={selectedClonedLabel}
              position={clickPosition}
              onReset={handleResetToAi}
              onDismiss={handleDismissClonedLabel}
              onReclassify={handleReclassifyClonedClick}
              onClose={handleClosePopups}
            />
          )}

          {/* CanvasControls removed — fullscreen toggle moved to BottomControlBar,
              overlay toggles available in LeftSidebar */}

          {/* Fullscreen Navigation Controls - Below Image */}
          {isFullscreen && imageSequence.length > 0 && (
            <div className="image-navigation-controls-bottom fullscreen-nav">
              <button
                className="nav-arrow-button"
                onClick={handleFullscreenPrevious}
                disabled={imageSequence.length === 0}
                aria-label={t('header.previousImage')}
              >
                <ArrowBackIcon />
              </button>
              <div className="image-position-info">
                {currentImageInfo && (
                  <>
                    <div className="image-position-line1">
                      {currentImageInfo.sequentialIndex} /{' '}
                      {currentCameraImages.length}
                    </div>
                    <div className="image-position-line2">
                      CAM{' '}
                      {currentImageInfo.cameraIndex === null
                        ? 'UNKNOWN'
                        : currentImageInfo.cameraIndex}
                    </div>
                  </>
                )}
              </div>
              <button
                className="nav-arrow-button"
                onClick={handleFullscreenNext}
                disabled={imageSequence.length === 0}
                aria-label={t('header.nextImage')}
              >
                <ArrowForwardIcon />
              </button>
            </div>
          )}
        </Box>
      )}

      {/* Image Detail Modal */}
      <ImageDetailModal
        open={detailModalOpen}
        onClose={handleCloseDetailModal}
        image={imageData ?? undefined}
        imageUrl={imageUrl}
        isLoading={isLoading}
        position={null}
        onLabelUpdated={handleModalLabelUpdated}
      />
    </Box>
  );
};

export default CameraGrid;
