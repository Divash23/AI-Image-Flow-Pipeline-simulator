import React, {
  useState,
  useCallback,
  useEffect,
  useRef,
  useMemo,
} from 'react';
import { toast } from 'react-toastify';
import { useTranslation } from 'react-i18next';
import ChevronLeftIcon from '@mui/icons-material/ChevronLeft';
import ChevronRightIcon from '@mui/icons-material/ChevronRight';
import FilterAltOffIcon from '@mui/icons-material/FilterAltOff';
import BoltIcon from '@mui/icons-material/Bolt';
import DrawIcon from '@mui/icons-material/Draw';
import VisibilityIcon from '@mui/icons-material/Visibility';
import EditIcon from '@mui/icons-material/Edit';
import FullscreenRoundedIcon from '@mui/icons-material/FullscreenRounded';
import FullscreenExitRoundedIcon from '@mui/icons-material/FullscreenExitRounded';
import PlayArrowRoundedIcon from '@mui/icons-material/PlayArrowRounded';
import StopRoundedIcon from '@mui/icons-material/StopRounded';
import { useComponentResultsStore } from '../../store/componentResultsStore';
import { useConfigStore } from '../../store/configStore';
import {
  labelAsDefect,
  labelAsOk,
} from '../../services/manualAnnotationService';
import {
  startSequenceOrchestrator,
  stopSequenceOrchestrator,
  getSelectedSequence,
} from '../../services/cameraService';
import { useConfigHubStatus } from '../../queries/configHub.query';
import { useOrchestratorSequences } from '../../queries/sequence.query';
import {
  groupImagesByCamera,
  createFlattenedImageSequence,
  getNextImage,
  getPreviousImage,
  NavFilterMode,
} from '../../utils/imageNavigation';
import {
  ImageInterface,
  ImageResultLabel,
} from '../../types/imageResult.interface';
import SequenceControl from '../shared/SequenceControl/SequenceControl';
import { useSequenceProgress } from '../../hooks/useSequenceProgress';
import { useFeatureFlagsStore } from '../../store/featureFlagsStore';
import './BottomControlBar.css';

interface BottomControlBarProps {
  selectedCaptureId: string | undefined;
  onCaptureIdChange: (captureId: string) => void;
  navFilterMode: NavFilterMode;
  onToggleNavFilterMode: (mode: NavFilterMode) => void;
  isFullscreen: boolean;
  onToggleFullscreen: () => void;
  showAISegmentation: boolean;
  showHumanOverlay: boolean;
  onToggleAISegmentation: () => void;
  onToggleHumanOverlay: () => void;
}

const BottomControlBar: React.FC<BottomControlBarProps> = ({
  selectedCaptureId,
  onCaptureIdChange,
  navFilterMode,
  onToggleNavFilterMode,
  isFullscreen,
  onToggleFullscreen,
  showAISegmentation,
  showHumanOverlay,
  onToggleAISegmentation,
  onToggleHumanOverlay,
}) => {
  const { t } = useTranslation();
  const { currentComponentResult, updateComponentResult } =
    useComponentResultsStore();
  const { getConfigValue } = useConfigStore();
  const { isFeatureEnabled } = useFeatureFlagsStore();
  const { data: orchestratorSequences = [] } = useOrchestratorSequences();
  const sequenceProgress = useSequenceProgress();
  const { data: configHubStatus } = useConfigHubStatus();
  const labelsAvailable = !!configHubStatus?.redisLabelsKeyPresent;
  const showLumina = isFeatureEnabled('assist.customSequences');

  const [isCapturing, setIsCapturing] = useState(false);
  const [selectedSequenceName, setSelectedSequenceName] = useState<string>('');

  const showCaptureButton = getConfigValue('VITE_CAPTURE_BUTTON') === 'true';

  // Show toast when sequence completes
  const wasRunningRef = useRef(false);
  useEffect(() => {
    if (
      wasRunningRef.current &&
      !sequenceProgress.isRunning &&
      sequenceProgress.progress === 100
    ) {
      toast.success(t('bottomBar.sequenceCompleted'));
    }
    wasRunningRef.current = sequenceProgress.isRunning;
  }, [sequenceProgress.isRunning, sequenceProgress.progress, t]);

  // Load selected sequence name from Redis
  useEffect(() => {
    const loadSequence = async () => {
      try {
        const saved = await getSelectedSequence();
        if (saved) {
          setSelectedSequenceName(saved);
        } else if (orchestratorSequences.length > 0) {
          setSelectedSequenceName(orchestratorSequences[0]);
        }
      } catch {
        if (orchestratorSequences.length > 0) {
          setSelectedSequenceName(orchestratorSequences[0]);
        }
      }
    };
    loadSequence();
  }, [orchestratorSequences]);

  // Create image sequence for navigation
  const cameraMap = groupImagesByCamera(currentComponentResult);
  const imageSequence = createFlattenedImageSequence(cameraMap, navFilterMode);

  // Get current image position info
  const currentImageIndex = imageSequence.findIndex(
    img => img.captureId === selectedCaptureId
  );

  // When filter changes and current image is not in the filtered sequence,
  // auto-navigate to the first image in the filtered sequence
  useEffect(() => {
    if (imageSequence.length > 0 && currentImageIndex === -1) {
      onCaptureIdChange(imageSequence[0].captureId);
    }
  }, [navFilterMode]);

  // Derive current image status directly from the Zustand store (reactive to manual annotations)
  const currentCameraImage = useMemo(
    () =>
      imageSequence.find(img => img.captureId === selectedCaptureId) ?? null,
    [imageSequence, selectedCaptureId]
  );

  // Effective defect status: manual result takes priority over AI
  const hasDefects = currentCameraImage
    ? currentCameraImage.hasManualAnnotation
      ? currentCameraImage.hasManualDefect
      : currentCameraImage.hasAIDefect
    : false;

  // Navigation handlers
  const handlePreviousImage = useCallback(() => {
    if (!selectedCaptureId || imageSequence.length === 0) {
      return;
    }
    const prevImage = getPreviousImage(imageSequence, selectedCaptureId);
    if (prevImage) {
      onCaptureIdChange(prevImage.captureId);
    }
  }, [selectedCaptureId, imageSequence, onCaptureIdChange]);

  const handleNextImage = useCallback(() => {
    if (!selectedCaptureId || imageSequence.length === 0) {
      return;
    }
    const nextImage = getNextImage(imageSequence, selectedCaptureId);
    if (nextImage) {
      onCaptureIdChange(nextImage.captureId);
    }
  }, [selectedCaptureId, imageSequence, onCaptureIdChange]);

  // Start Sequence handler — button becomes Stop Sequence while running
  const handleStartSequence = useCallback(async () => {
    if (isCapturing) {
      return;
    }
    setIsCapturing(true);
    try {
      let sequenceName = await getSelectedSequence();
      if (!sequenceName) {
        sequenceName =
          orchestratorSequences.length > 0
            ? orchestratorSequences[0]
            : 'comprehensive-defect-detection';
      }
      setSelectedSequenceName(sequenceName);
      await startSequenceOrchestrator(sequenceName);
      toast.success(`Sequence started: ${sequenceName}`);
    } catch (error) {
      toast.error(
        `Failed to start sequence: ${error instanceof Error ? error.message : 'Unknown error'}`
      );
    } finally {
      setIsCapturing(false);
    }
  }, [orchestratorSequences, isCapturing]);

  // Stop Sequence handler — interrupts running sequence
  const handleStopSequence = useCallback(async () => {
    if (!sequenceProgress.isRunning) {
      return;
    }
    try {
      await stopSequenceOrchestrator();
      toast.success('Sequence stopped');
    } catch (error) {
      toast.error(
        `Failed to stop sequence: ${error instanceof Error ? error.message : 'Unknown error'}`
      );
    }
    setIsCapturing(false);
  }, [sequenceProgress.isRunning]);

  // OK/NOK handlers
  const markAsOk = async () => {
    if (!currentComponentResult || !selectedCaptureId) {
      return;
    }
    try {
      await labelAsOk(currentComponentResult.componentId, selectedCaptureId);

      const updatedComponentResult = { ...currentComponentResult };
      const existingManualResult =
        updatedComponentResult.manualImageResults?.find(
          result => result.image?.captureId === selectedCaptureId
        );

      if (existingManualResult) {
        existingManualResult.imageResultLabels = [
          { id: Date.now(), label: 'Ok' } as ImageResultLabel,
        ];
      } else {
        // Create a new manual result entry so status box reflects the OK decision
        const newEntry = {
          id: Date.now(),
          resultCode: 0,
          inspectionResultId: +updatedComponentResult.id,
          captureDate: new Date().toISOString(),
          image: { captureId: selectedCaptureId } as ImageInterface,
          imageResultLabels: [
            { id: Date.now(), label: 'Ok' } as ImageResultLabel,
          ],
          createdAt: new Date().toISOString(),
        };
        if (updatedComponentResult.manualImageResults) {
          updatedComponentResult.manualImageResults.push(newEntry);
        } else {
          updatedComponentResult.manualImageResults = [newEntry];
        }
      }

      updateComponentResult(updatedComponentResult);
    } catch (error) {
      // Failed to label as OK
    }
  };

  const markAsNok = async () => {
    if (!currentComponentResult || !selectedCaptureId) {
      return;
    }
    try {
      await labelAsDefect(
        currentComponentResult.componentId,
        selectedCaptureId
      );

      const updatedComponentResult = { ...currentComponentResult };

      if (updatedComponentResult.manualImageResults) {
        const existingManualResult =
          updatedComponentResult.manualImageResults.find(
            result => result.image?.captureId === selectedCaptureId
          );

        if (existingManualResult) {
          existingManualResult.imageResultLabels = [
            {
              id: Date.now(),
              label: 'Defect',
            } as ImageResultLabel,
          ];
        } else {
          updatedComponentResult.manualImageResults.push({
            id: Date.now(),
            resultCode: 999,
            inspectionResultId: +updatedComponentResult.id,
            captureDate: new Date().toISOString(),
            image: {
              captureId: selectedCaptureId,
            } as ImageInterface,
            imageResultLabels: [
              {
                id: Date.now(),
                label: 'Defect',
              } as ImageResultLabel,
            ],
            createdAt: new Date().toISOString(),
          });
        }
      } else {
        updatedComponentResult.manualImageResults = [
          {
            id: Date.now(),
            resultCode: 999,
            inspectionResultId: +updatedComponentResult.id,
            captureDate: new Date().toISOString(),
            image: {
              captureId: selectedCaptureId,
            } as ImageInterface,
            imageResultLabels: [
              {
                id: Date.now(),
                label: 'Defect',
              } as ImageResultLabel,
            ],
            createdAt: new Date().toISOString(),
          },
        ];
      }

      updateComponentResult(updatedComponentResult);
    } catch (error) {
      // Failed to label as defect
    }
  };

  const hasData = currentComponentResult && selectedCaptureId;

  return (
    <div className="bottom-control-bar" data-component-name="BottomControlBar">
      {/* Left section: Nav filters → Set Sequence → Start Sequence → Overlays → Fullscreen */}
      <div className="control-bar-left">
        {/* Filter chips (first) */}
        <div className="filter-chips-group">
          <button
            className={`filter-chip ${navFilterMode === 'defect' ? 'active' : ''}`}
            onClick={() => onToggleNavFilterMode('defect')}
            title={t('bottomBar.filterDefectNavTitle')}
            aria-label={t('bottomBar.filterDefectNavAria')}
            aria-pressed={navFilterMode === 'defect'}
          >
            <FilterAltOffIcon style={{ fontSize: 13 }} />
            {t('bottomBar.defectNav')}
          </button>
          <button
            className={`filter-chip ${navFilterMode === 'aiOnly' ? 'active' : ''}`}
            onClick={() => onToggleNavFilterMode('aiOnly')}
            title={t('bottomBar.filterAiOnlyTitle')}
            aria-label={t('bottomBar.filterAiOnlyAria')}
            aria-pressed={navFilterMode === 'aiOnly'}
          >
            <BoltIcon style={{ fontSize: 13 }} />
            {t('bottomBar.aiOnly')}
          </button>
          <button
            className={`filter-chip ${navFilterMode === 'manual' ? 'active' : ''}`}
            onClick={() => onToggleNavFilterMode('manual')}
            title={t('bottomBar.filterManualTitle')}
            aria-label={t('bottomBar.filterManualAria')}
            aria-pressed={navFilterMode === 'manual'}
          >
            <DrawIcon style={{ fontSize: 13 }} />
            {t('bottomBar.manual')}
          </button>
        </div>

        <span className="bar-divider" />

        {/* Set Sequence + active label */}
        {showLumina && (
          <>
            <div className="sequence-group">
              <SequenceControl onSequenceSet={setSelectedSequenceName} />
              {selectedSequenceName && (
                <span
                  className="sequence-active-label"
                  title={selectedSequenceName}
                >
                  <span className="seq-dot" />
                  <span className="sequence-active-label-text">
                    {selectedSequenceName}
                  </span>
                </span>
              )}
            </div>
            <span className="bar-divider" />
          </>
        )}

        {/* Overlay toggles with labels: Show AI, Show Manual */}
        <button
          className={`overlay-btn overlay-btn-labeled ${showAISegmentation ? 'active' : ''}`}
          onClick={onToggleAISegmentation}
          title={t('bottomBar.aiOverlayTitle')}
          aria-label={t('bottomBar.toggleAiOverlay')}
          aria-pressed={showAISegmentation}
        >
          <VisibilityIcon style={{ fontSize: 14 }} />
          <span className="overlay-btn-label">{t('bottomBar.showAi')}</span>
        </button>
        <button
          className={`overlay-btn overlay-btn-labeled ${showHumanOverlay ? 'active' : ''}`}
          onClick={onToggleHumanOverlay}
          title={t('bottomBar.manualOverlayTitle')}
          aria-label={t('bottomBar.toggleManualOverlay')}
          aria-pressed={showHumanOverlay}
        >
          <EditIcon style={{ fontSize: 14 }} />
          <span className="overlay-btn-label">{t('bottomBar.showManual')}</span>
        </button>

        <span className="bar-divider" />

        {/* Fullscreen */}
        <button
          className="fullscreen-btn"
          onClick={onToggleFullscreen}
          title={
            isFullscreen
              ? t('bottomBar.exitFullscreen')
              : t('bottomBar.fullscreen')
          }
          aria-label={
            isFullscreen
              ? t('bottomBar.exitFullscreen')
              : t('bottomBar.enterFullscreen')
          }
        >
          {isFullscreen ? (
            <FullscreenExitRoundedIcon style={{ fontSize: 18 }} />
          ) : (
            <FullscreenRoundedIcon style={{ fontSize: 18 }} />
          )}
        </button>
      </div>

      {/* Center: Navigation pill + Image Status Box + Start Sequence */}
      <div className="control-bar-center">
        <div
          className="nav-pill"
          role="navigation"
          aria-label={t('bottomBar.imageNavigation')}
        >
          <button
            className="nav-button"
            onClick={handlePreviousImage}
            disabled={!hasData || currentImageIndex <= 0}
            title={t('bottomBar.previousImageTitle')}
            aria-label={t('header.previousImage')}
          >
            <ChevronLeftIcon />
          </button>

          <div className="nav-info" aria-live="polite">
            <span className="image-count">
              {currentImageIndex >= 0
                ? t('bottomBar.imageCount', {
                    current: currentImageIndex + 1,
                    total: imageSequence.length,
                  })
                : t('bottomBar.noImageCount')}
            </span>
          </div>

          <button
            className="nav-button"
            onClick={handleNextImage}
            disabled={!hasData || currentImageIndex >= imageSequence.length - 1}
            title={t('bottomBar.nextImageTitle')}
            aria-label={t('header.nextImage')}
          >
            <ChevronRightIcon />
          </button>
        </div>

        {/* Start / Stop sequence button */}
        {showCaptureButton && (
          <button
            className={`start-sequence-btn ${sequenceProgress.isRunning || isCapturing ? 'stop-state' : ''}`}
            onClick={
              sequenceProgress.isRunning || isCapturing
                ? handleStopSequence
                : handleStartSequence
            }
            disabled={!sequenceProgress.isRunning && !labelsAvailable}
            title={
              !sequenceProgress.isRunning && !labelsAvailable
                ? t('bottomBar.labelsUnavailable')
                : sequenceProgress.isRunning
                  ? t('bottomBar.stopSequence')
                  : t('bottomBar.startImageCaptureSequence')
            }
            aria-label={
              sequenceProgress.isRunning || isCapturing
                ? t('bottomBar.stopSequence')
                : t('bottomBar.startSequence')
            }
            style={{ position: 'relative', overflow: 'hidden' }}
          >
            {/* Progress bar background */}
            {(sequenceProgress.isRunning || isCapturing) && (
              <div
                style={{
                  position: 'absolute',
                  left: 0,
                  top: 0,
                  height: '100%',
                  width: `${sequenceProgress.progress}%`,
                  background: 'rgba(76, 175, 80, 0.3)',
                  transition: 'width 0.3s ease',
                  zIndex: 0,
                }}
              />
            )}
            {/* Button content */}
            <span
              style={{
                position: 'relative',
                zIndex: 1,
                display: 'flex',
                alignItems: 'center',
                gap: '4px',
              }}
            >
              {sequenceProgress.isRunning || isCapturing ? (
                <>
                  <StopRoundedIcon style={{ fontSize: 14 }} />
                  {t('bottomBar.stopSequenceWithProgress', {
                    current: sequenceProgress.currentStep,
                    total: sequenceProgress.totalSteps,
                  })}
                </>
              ) : (
                <>
                  <PlayArrowRoundedIcon style={{ fontSize: 14 }} />
                  {t('bottomBar.startSequence')}
                </>
              )}
            </span>
          </button>
        )}
      </div>

      {/* Right: OK/NOK decision buttons */}
      <div className="control-bar-right">
        <div
          className="decision-group"
          role="group"
          aria-label={t('bottomBar.decisionControls')}
        >
          <button
            className={`control-button ok-button ${!hasDefects && hasData ? 'active' : ''}`}
            onClick={markAsOk}
            disabled={!hasData}
            title={t('bottomBar.markOkTitle')}
            aria-label={t('bottomBar.markOkAria')}
            aria-pressed={!hasDefects && hasData ? true : false}
          >
            OK
          </button>
          <button
            className={`control-button nok-button ${hasDefects && hasData ? 'active' : ''}`}
            onClick={markAsNok}
            disabled={!hasData}
            title={t('bottomBar.markNokTitle')}
            aria-label={t('bottomBar.markNokAria')}
            aria-pressed={hasDefects && hasData ? true : false}
          >
            NOK
          </button>
        </div>
      </div>
    </div>
  );
};

export default BottomControlBar;
