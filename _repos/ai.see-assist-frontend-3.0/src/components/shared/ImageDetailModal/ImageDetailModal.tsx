import React, { useRef, useState, useEffect, useCallback } from 'react';
import {
  Box,
  Modal,
  Typography,
  Chip,
  IconButton,
  CircularProgress,
  Grid,
  Paper,
} from '@mui/material';
import { useTranslation } from 'react-i18next';
import CloseIcon from '@mui/icons-material/Close';
import VisibilityIcon from '@mui/icons-material/Visibility';
import VisibilityOffIcon from '@mui/icons-material/VisibilityOff';
import AnnotationBox from '../AnnotationBox/AnnotationBox';
import './ImageDetailModal.css';
import {
  drawLabelsOnCanvas,
  LabelTextHitbox,
} from '../../../utils/drowLabelsOnCanvas.function';
import { drawHumanDefects } from '../../../utils/drawHumanDefects';
import { UpdateManualLabel } from '../../../types/updateInspection.interface';
import { defectTextColorMap } from '../../../constants/constants';
import {
  ImageInterface,
  ImageResultLabel,
} from '../../../types/imageResult.interface';
import { useAiLabelOverrides } from '../../../hooks/useAiLabelOverrides';
import { usePopupPosition } from '../../../hooks/usePopupPosition';
import { useHumanDefects } from '../../../hooks/useHumanDefects';
import { findClickedLabel } from '../../../utils/findClickedLabel';
import { PolygonActionPopup } from '../PolygonActionPopup';
import { DefectClassSelector } from '../DefectClassSelector';
import { UndoCorrectionPopup } from '../UndoCorrectionPopup';
import { ImageMetadataGrid } from '../ImageMetadataGrid';

interface Props {
  open: boolean;
  onClose: () => void;
  image?: ImageInterface;
  imageUrl: string | null;
  isLoading: boolean;
  position: { row: number; col: number } | null;
  onLabelUpdated?: (updatedImage: ImageInterface) => void;
}

export const ImageDetailModal: React.FC<Props> = ({
  open,
  onClose,
  image,
  imageUrl,
  isLoading,
  position,
  onLabelUpdated,
}) => {
  const { t } = useTranslation();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [_isImageLoaded, setImageLoaded] = useState(false);
  const [isHumanMarkersVisible, setIsHumanMarkersVisible] = useState(true);
  const [isAIMarkersVisible, setIsAIMarkersVisible] = useState(true);
  const aiClickImageCoordsRef = useRef<{ x: number; y: number } | null>(null);
  const [imageSize, setImageSize] = useState<{
    width: number;
    height: number;
    scale: number;
  } | null>(null);
  const [hoveredDefect, setHoveredDefect] = useState<UpdateManualLabel | null>(
    null
  );
  const [labelPositionOverrides, setLabelPositionOverrides] = useState<
    Record<number, { x: number; y: number }>
  >({});
  const [labelTextHitboxes, setLabelTextHitboxes] = useState<LabelTextHitbox[]>(
    []
  );
  const dragStateRef = useRef<{
    labelId: number;
    offsetX: number;
    offsetY: number;
    hasMoved: boolean;
  } | null>(null);
  const suppressNextClickRef = useRef(false);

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

  // Store update handler for label clone success (dismiss or reclassify)
  const handleLabelCloneSuccess = useCallback(
    (clonedLabel: ImageResultLabel) => {
      if (!image) {
        return;
      }

      const updatedImage = structuredClone(image);

      // Ensure manualImageResult exists
      if (!updatedImage.manualImageResult) {
        updatedImage.manualImageResult = {
          id: Date.now(),
          imageResultLabels: [],
          // Partial cast needed since only essential fields are provided
        } as Partial<
          typeof updatedImage.manualImageResult
        > as typeof updatedImage.manualImageResult;
      }

      if (!updatedImage.manualImageResult.imageResultLabels) {
        updatedImage.manualImageResult.imageResultLabels = [];
      }

      // Add the cloned label
      updatedImage.manualImageResult.imageResultLabels.push(clonedLabel);

      onLabelUpdated?.(updatedImage);
    },
    [image, onLabelUpdated]
  );

  // Store update handler for undo success
  const handleLabelUndoSuccess = useCallback(
    (deletedLabelId: number, _originalLabelId: number) => {
      if (!image) {
        return;
      }

      const updatedImage = structuredClone(image);

      if (updatedImage.manualImageResult?.imageResultLabels) {
        updatedImage.manualImageResult.imageResultLabels =
          updatedImage.manualImageResult.imageResultLabels.filter(
            label => label.id !== deletedLabelId
          );
      }

      onLabelUpdated?.(updatedImage);
    },
    [image, onLabelUpdated]
  );

  // Store update handler for clone label update success
  const handleLabelUpdateSuccess = useCallback(
    (updatedLabel: ImageResultLabel) => {
      if (!image) {
        return;
      }

      const updatedImage = structuredClone(image);

      if (updatedImage.manualImageResult?.imageResultLabels) {
        const labelIndex =
          updatedImage.manualImageResult.imageResultLabels.findIndex(
            label => label.id === updatedLabel.id
          );
        if (labelIndex >= 0) {
          updatedImage.manualImageResult.imageResultLabels[labelIndex] =
            updatedLabel;
        }
      }

      onLabelUpdated?.(updatedImage);
    },
    [image, onLabelUpdated]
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
    // eslint-disable-next-line no-console
    onError: message => console.error(message),
  });

  // Human defects state management (from custom hook)
  const { humanDefects, setHumanDefects } = useHumanDefects({
    captureId: image?.captureId,
    componentId: image?.componentId,
    manualImageResults: image?.manualImageResult
      ? [image.manualImageResult]
      : undefined,
  });

  useEffect(() => {
    if (!imageUrl || !open) {
      return;
    }

    const canvas = canvasRef.current;
    const img = new Image();

    if (canvas) {
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        return;
      }

      img.onload = () => {
        const container = canvas.parentElement;
        if (!container) {
          return;
        }

        const containerWidth = container.clientWidth;
        const aspectRatio = img.height / img.width;
        const displayHeight = containerWidth * aspectRatio;
        const scale = containerWidth / img.width;

        // Full resolution: buffer at device pixel ratio, draw image at natural size (scale-to-fit only)
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const bufferWidth = Math.round(containerWidth * dpr);
        const bufferHeight = Math.round(displayHeight * dpr);
        canvas.width = bufferWidth;
        canvas.height = bufferHeight;
        canvas.style.width = `${containerWidth}px`;
        canvas.style.height = `${displayHeight}px`;

        const newImageSize = {
          width: img.width,
          height: img.height,
          scale,
        };
        setImageSize(newImageSize);

        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.save();
        ctx.scale(dpr, dpr);
        ctx.scale(scale, scale);
        ctx.drawImage(img, 0, 0, img.width, img.height);

        const nextHitboxes: LabelTextHitbox[] = [];

        if (
          image?.predictedImageResult?.imageResultLabels &&
          isAIMarkersVisible
        ) {
          const manualLabels =
            image?.manualImageResult?.imageResultLabels || [];
          const filteredPredictedLabels = filterClonedLabels(
            image.predictedImageResult.imageResultLabels,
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

        if (humanDefects.length > 0 && isHumanMarkersVisible) {
          drawHumanDefects(ctx, humanDefects, {
            getDefectTextColor: (defectType: string) =>
              defectTextColorMap[defectType] || '#FF4081',
            hoveredDefect,
          });
        }

        ctx.restore();
        setLabelTextHitboxes(nextHitboxes);

        setImageLoaded(true);
      };

      img.onerror = error => {
        // eslint-disable-next-line no-console
        console.error('Image failed to load:', error);
      };

      img.src = imageUrl;
    }
  }, [
    imageUrl,
    open,
    image,
    isAIMarkersVisible,
    isHumanMarkersVisible,
    humanDefects,
    filterClonedLabels,
    getClonedLabels,
    selectedAiLabel,
    selectedClonedLabel,
    hoveredDefect,
    labelPositionOverrides,
  ]);

  useEffect(() => {
    if (open) {
      setHoveredDefect(null);
    }
  }, [open]);

  useEffect(() => {
    if (!open) {
      dragStateRef.current = null;
      suppressNextClickRef.current = false;
      setLabelPositionOverrides({});
      setLabelTextHitboxes([]);
    }
  }, [open, image?.id, image?.captureId]);

  // Note: Click-outside detection is handled by usePopupPosition hook

  const handleCanvasClick = (event: React.MouseEvent<HTMLCanvasElement>) => {
    if (suppressNextClickRef.current) {
      suppressNextClickRef.current = false;
      return;
    }

    const canvas = canvasRef.current;
    if (!canvas || !imageSize) {
      return;
    }

    const rect = canvas.getBoundingClientRect();
    const x = (event.clientX - rect.left) / imageSize.scale;
    const y = (event.clientY - rect.top) / imageSize.scale;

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
    const aiLabels = image?.predictedImageResult?.imageResultLabels || [];
    const manualLabels = image?.manualImageResult?.imageResultLabels || [];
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

    // Check if clicking on existing human defect
    const clickedDefect = humanDefects.find(defect => {
      const defectX = defect.defectPoint.x;
      const defectY = defect.defectPoint.y;
      const distance = Math.sqrt(
        Math.pow(x - defectX, 2) + Math.pow(y - defectY, 2)
      );
      return distance < 10; // 10px radius for click detection
    });

    if (clickedDefect) {
      setClickPosition({ x: event.clientX, y: event.clientY });
      setAnnotationPosition({
        x: clickedDefect.defectPoint.x,
        y: clickedDefect.defectPoint.y,
      });
      setShowAnnotationBox(true);
      return;
    }

    setClickPosition({ x: event.clientX, y: event.clientY });
    setAnnotationPosition({ x, y });
    setShowAnnotationBox(true);
  };

  const handleAnnotationSuccess = (newDefect: UpdateManualLabel) => {
    setHumanDefects(prevDefects => [...prevDefects, newDefect]);
    closeAnnotationBox();
  };

  const handleDeleteSuccess = (deletedDefectId: number) => {
    setHumanDefects(prevDefects =>
      prevDefects.filter(defect => defect.id !== deletedDefectId)
    );
  };

  const toggleHumanMarkers = () => {
    setIsHumanMarkersVisible(!isHumanMarkersVisible);
  };

  const toggleAIMarkers = () => {
    setIsAIMarkersVisible(!isAIMarkersVisible);
  };

  const handleCloseModal = () => {
    setImageLoaded(false);
    closeAnnotationBox();
    setImageSize(null);
    setLabelPositionOverrides({});
    setLabelTextHitboxes([]);
    dragStateRef.current = null;
    suppressNextClickRef.current = false;
    onClose();
  };

  const handleCanvasMouseDown = (
    event: React.MouseEvent<HTMLCanvasElement>
  ) => {
    if (event.button !== 0) {
      return;
    }

    const canvas = canvasRef.current;
    if (!canvas || !imageSize || !isAIMarkersVisible) {
      return;
    }

    const rect = canvas.getBoundingClientRect();
    const x = (event.clientX - rect.left) / imageSize.scale;
    const y = (event.clientY - rect.top) / imageSize.scale;
    const startDragForLabelId = (
      labelId: number,
      pointerX: number,
      pointerY: number
    ) => {
      const hitbox = labelTextHitboxes.find(item => item.labelId === labelId);
      if (!hitbox) {
        return false;
      }

      // Close contextual popups while dragging label text.
      closeAnnotationBox();
      setShowPolygonPopup(false);
      setShowClassSelector(false);
      setShowUndoPopup(false);

      dragStateRef.current = {
        labelId: hitbox.labelId,
        offsetX: pointerX - hitbox.x,
        offsetY: pointerY - hitbox.y,
        hasMoved: false,
      };
      suppressNextClickRef.current = true;
      canvas.style.cursor = 'grabbing';
      event.preventDefault();
      return true;
    };

    for (let i = labelTextHitboxes.length - 1; i >= 0; i--) {
      const hitbox = labelTextHitboxes[i];
      const padding = 6;
      const insideX =
        x >= hitbox.x - padding && x <= hitbox.x + hitbox.width + padding;
      const insideY =
        y >= hitbox.y - padding && y <= hitbox.y + hitbox.height + padding;
      if (insideX && insideY) {
        startDragForLabelId(hitbox.labelId, x, y);
        return;
      }
    }

    // Fallback: allow starting a label drag by clicking the bbox/polygon itself.
    const aiLabels = image?.predictedImageResult?.imageResultLabels || [];
    const manualLabels = image?.manualImageResult?.imageResultLabels || [];
    const clickedAiLabel = findClickedLabel(
      x,
      y,
      filterClonedLabels(aiLabels, manualLabels)
    );
    if (clickedAiLabel && startDragForLabelId(clickedAiLabel.id, x, y)) {
      return;
    }

    const clickedClonedLabel = findClickedLabel(
      x,
      y,
      getClonedLabels(manualLabels)
    );
    if (clickedClonedLabel) {
      startDragForLabelId(clickedClonedLabel.id, x, y);
    }
  };

  const stopLabelDragging = useCallback(() => {
    const dragState = dragStateRef.current;
    dragStateRef.current = null;
    if (dragState?.hasMoved) {
      suppressNextClickRef.current = true;
    }
  }, []);

  const handleCanvasMouseUp = () => {
    stopLabelDragging();
  };

  const handleCanvasMouseMove = (
    event: React.MouseEvent<HTMLCanvasElement>
  ) => {
    const canvas = canvasRef.current;
    if (!canvas || !imageSize) {
      return;
    }

    const rect = canvas.getBoundingClientRect();
    const scale = imageSize.scale;
    const mouseX = (event.clientX - rect.left) / scale;
    const mouseY = (event.clientY - rect.top) / scale;
    const dragState = dragStateRef.current;

    if (dragState) {
      event.preventDefault();
      const draggingHitbox = labelTextHitboxes.find(
        hitbox => hitbox.labelId === dragState.labelId
      );
      if (!draggingHitbox) {
        stopLabelDragging();
        return;
      }

      const minX = 0;
      const minY = 0;
      const maxX = imageSize.width - draggingHitbox.width;
      const maxY = imageSize.height - draggingHitbox.height;

      const nextX = Math.min(
        Math.max(mouseX - dragState.offsetX, minX),
        Math.max(minX, maxX)
      );
      const nextY = Math.min(
        Math.max(mouseY - dragState.offsetY, minY),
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

      canvas.style.cursor = 'grabbing';
      return;
    }

    const hoveringLabel = labelTextHitboxes.some(hitbox => {
      const insideX = mouseX >= hitbox.x && mouseX <= hitbox.x + hitbox.width;
      const insideY = mouseY >= hitbox.y && mouseY <= hitbox.y + hitbox.height;
      return insideX && insideY;
    });

    if (hoveringLabel && isAIMarkersVisible) {
      if (hoveredDefect) {
        setHoveredDefect(null);
      }
      canvas.style.cursor = 'grab';
      return;
    }

    const hovered = humanDefects.find(defect => {
      const distance = Math.sqrt(
        Math.pow(defect.defectPoint.x - mouseX, 2) +
          Math.pow(defect.defectPoint.y - mouseY, 2)
      );
      return distance <= 30;
    });

    if (hovered !== hoveredDefect) {
      setHoveredDefect(hovered || null);
      canvas.style.cursor = hovered ? 'pointer' : 'default';
    }
  };

  const handleCanvasMouseLeave = () => {
    stopLabelDragging();
    setHoveredDefect(null);
    if (canvasRef.current) {
      canvasRef.current.style.cursor = 'default';
    }
  };

  const handleCanvasDragStart = (event: React.DragEvent<HTMLCanvasElement>) => {
    event.preventDefault();
  };

  const getDefectChipStyle = (defectType: string) => ({
    backgroundColor: `${defectTextColorMap[defectType] || '#FF4081'}33`,
    margin: '0 4px',
    height: '32px',
    borderRadius: '16px',
    fontWeight: 500,
    color: `${defectTextColorMap[defectType] || '#FF4081'}`,
  });

  return (
    <Modal
      open={open}
      onClose={handleCloseModal}
      aria-labelledby="image-detail-modal"
      className="image-detail-modal"
    >
      <Box className="modal-content">
        <Box sx={{ position: 'relative' }}>
          <IconButton
            onClick={handleCloseModal}
            sx={{
              position: 'absolute',
              right: 16,
              top: 16,
              zIndex: 10,
              backgroundColor: 'rgba(0, 0, 0, 0.4)',
              backdropFilter: 'blur(4px)',
              '&:hover': {
                backgroundColor: 'rgba(0, 0, 0, 0.6)',
              },
              color: 'white',
            }}
          >
            <CloseIcon />
          </IconButton>

          <div
            className="canvas-container"
            style={{
              borderRadius: '16px',
              overflow: 'hidden',
              backgroundColor: '#000',
              position: 'relative',
            }}
          >
            {isLoading ? (
              <Box
                sx={{
                  display: 'flex',
                  justifyContent: 'center',
                  alignItems: 'center',
                  height: '100%',
                  width: '100%',
                  position: 'absolute',
                  top: 0,
                  left: 0,
                  backgroundColor: 'rgba(0, 0, 0, 0.7)',
                  zIndex: 1,
                }}
              >
                <CircularProgress />
              </Box>
            ) : (
              <canvas
                ref={canvasRef}
                onClick={handleCanvasClick}
                onDragStart={handleCanvasDragStart}
                onMouseDown={handleCanvasMouseDown}
                onMouseMove={handleCanvasMouseMove}
                onMouseUp={handleCanvasMouseUp}
                onMouseLeave={handleCanvasMouseLeave}
                draggable={false}
                style={{
                  display: 'block',
                  width: '100%',
                  height: 'auto',
                  userSelect: 'none',
                }}
              />
            )}

            {clickPosition && (
              <div
                className="click-marker"
                style={{
                  position: 'fixed',
                  left: `${clickPosition.x}px`,
                  top: `${clickPosition.y}px`,
                  transform: 'translate(-50%, -50%)',
                  width: '10px',
                  height: '10px',
                  backgroundColor: 'red',
                  borderRadius: '50%',
                  pointerEvents: 'none',
                  zIndex: 1000,
                }}
              />
            )}

            {showAnnotationBox && clickPosition && (
              <div
                style={{
                  position: 'fixed',
                  left: `${clickPosition.x + 20}px`,
                  top: `${clickPosition.y}px`,
                  transform: 'translate(0, -50%)',
                  zIndex: 1000,
                }}
              >
                <AnnotationBox
                  current={image}
                  addPin={() => {}}
                  onClose={() => setShowAnnotationBox(false)}
                  pinPosition={annotationPosition}
                  onAnnotationSuccess={handleAnnotationSuccess}
                  humanDefects={humanDefects}
                  onDeleteSuccess={handleDeleteSuccess}
                />
              </div>
            )}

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
                    setClickPosition(clickPosition);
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
          </div>
        </Box>

        <Box className="defect-info" sx={{ mt: 2, px: 3, pb: 3 }}>
          <ImageMetadataGrid
            componentId={image?.componentId}
            captureDate={image?.captureDate}
            imageSize={
              imageSize
                ? { width: imageSize.width, height: imageSize.height }
                : null
            }
            position={position}
          />
          <Grid container spacing={2} sx={{ mt: 3 }}>
            <Grid item xs={12} sm={6}>
              <Paper
                elevation={0}
                sx={{
                  p: 2,
                  height: '100%',
                  background: 'rgba(255, 255, 255, 0.05)',
                  borderRadius: '12px',
                  backdropFilter: 'blur(10px)',
                }}
              >
                <Box
                  sx={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    mb: 2,
                  }}
                >
                  <Box sx={{ display: 'flex', alignItems: 'center' }}>
                    <IconButton
                      size="small"
                      onClick={toggleHumanMarkers}
                      sx={{ mr: 1 }}
                    >
                      {isHumanMarkersVisible ? (
                        <VisibilityIcon fontSize="small" />
                      ) : (
                        <VisibilityOffIcon fontSize="small" />
                      )}
                    </IconButton>
                    <Typography
                      variant="subtitle2"
                      color="text.secondary"
                      sx={{ fontWeight: 500 }}
                    >
                      {t('imageDetailModal.humanClassification')}
                    </Typography>
                  </Box>
                </Box>
                <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
                  {Array.from(
                    new Set([
                      // Human-created point defects
                      ...humanDefects.map(
                        defect => defect.defectPoint.defectClass
                      ),
                      // Cloned/reclassified AI labels
                      ...getClonedLabels(
                        image?.manualImageResult?.imageResultLabels || []
                      ).map(label => label.label),
                    ])
                  ).map((defectType, index) => (
                    <Chip
                      key={index}
                      label={defectType}
                      sx={{
                        ...getDefectChipStyle(defectType),
                        height: '28px',
                        '& .MuiChip-label': {
                          px: 1.5,
                        },
                      }}
                    />
                  ))}
                </Box>
              </Paper>
            </Grid>

            <Grid item xs={12} sm={6}>
              <Paper
                elevation={0}
                sx={{
                  p: 2,
                  height: '100%',
                  background: 'rgba(255, 255, 255, 0.05)',
                  borderRadius: '12px',
                  backdropFilter: 'blur(10px)',
                }}
              >
                <Box
                  sx={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    mb: 2,
                  }}
                >
                  <Box sx={{ display: 'flex', alignItems: 'center' }}>
                    <IconButton
                      size="small"
                      onClick={toggleAIMarkers}
                      sx={{ mr: 1 }}
                    >
                      {isAIMarkersVisible ? (
                        <VisibilityIcon fontSize="small" />
                      ) : (
                        <VisibilityOffIcon fontSize="small" />
                      )}
                    </IconButton>
                    <Typography
                      variant="subtitle2"
                      color="text.secondary"
                      sx={{ fontWeight: 500 }}
                    >
                      {t('imageDetailModal.aiClassification')}
                    </Typography>
                  </Box>
                </Box>
                <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
                  {image?.predictedImageResult?.imageResultLabels?.map(
                    (label, index) => (
                      <Chip
                        key={index}
                        label={label.label}
                        sx={{
                          ...getDefectChipStyle(label.label),
                          height: '28px',
                          '& .MuiChip-label': {
                            px: 1.5,
                          },
                        }}
                      />
                    )
                  )}
                  {(!image?.predictedImageResult?.imageResultLabels ||
                    image.predictedImageResult.imageResultLabels.length ===
                      0) && (
                    <Chip
                      label="No Defect"
                      sx={{
                        height: '28px',
                        backgroundColor: 'var(--status-ok-bg)',
                        color: 'var(--status-ok)',
                        border: '1px solid var(--status-ok-border)',
                        '& .MuiChip-label': {
                          px: 1.5,
                        },
                      }}
                    />
                  )}
                </Box>
              </Paper>
            </Grid>
          </Grid>
        </Box>
      </Box>
    </Modal>
  );
};

export default ImageDetailModal;
