import React, { useState, useEffect, useMemo } from 'react';
import './LatestImageHeader.css';
import clsx from 'clsx';
import {
  labelAsDefect,
  labelAsOk,
} from '../../../services/manualAnnotationService';
import {
  ImageInterface,
  ImageResultLabel,
  ImageResultResponse,
} from '../../../types/imageResult.interface';
import { useComponentResultsStore } from '../../../store/componentResultsStore';
import { getComponentImageResult } from '../../../queries/components.query';
import {
  startSequenceOrchestrator,
  getSelectedSequence,
} from '../../../services/cameraService';
import { useOrchestratorSequences } from '../../../queries/sequence.query';
import { useTranslation } from 'react-i18next';
import { useConfig } from '../../../hooks/useConfig';
import { CameraSelectionMatrix } from '../CameraSelectionMatrix/CameraSelectionMatrix';
import {
  groupImagesByCamera,
  createFlattenedImageSequence,
} from '../../../utils/imageNavigation';

// Camera Icon component
const CameraIcon: React.FC<{ color: string }> = ({ color }) => {
  return (
    <svg
      width="22"
      height="22"
      viewBox="0 0 22 22"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
    >
      <path
        d="M18 16.5H4C3.17157 16.5 2.5 15.8284 2.5 15V7C2.5 6.17157 3.17157 5.5 4 5.5H7L8.5 3.5H13.5L15 5.5H18C18.8284 5.5 19.5 6.17157 19.5 7V15C19.5 15.8284 18.8284 16.5 18 16.5Z"
        stroke={color}
        strokeWidth="1.5"
      />
      <circle cx="11" cy="11" r="3" stroke={color} strokeWidth="1.5" />
    </svg>
  );
};

interface LatestHeaderProp {
  onCaptureIdChange?: (captureId: string) => void;
  onAiDefectFilterChange?: (filter: boolean) => void;
}

const checkImageDefectStatus = (
  imageResult: Pick<
    ImageResultResponse,
    'manualImageResult' | 'predictedImageResult'
  > | null
): boolean => {
  if (!imageResult) {
    return false;
  }

  // First check manual result if exists
  if (imageResult.manualImageResult) {
    // Check if there's any label that's not "Ok"
    return imageResult.manualImageResult.imageResultLabels.some(
      label => label.label !== 'Ok'
    );
  }

  // Then check predicted result
  if (imageResult.predictedImageResult) {
    // Also check imageResultLabels as backup
    return !!imageResult.predictedImageResult.imageResultLabels.length;
  }

  return false;
};

const LatestImageHeader: React.FC<LatestHeaderProp> = ({
  onCaptureIdChange,
  onAiDefectFilterChange,
}) => {
  const { currentComponentResult: current, updateComponentResult } =
    useComponentResultsStore();
  const [isCapturing, setIsCapturing] = useState(false);
  const [showSpinner, setShowSpinner] = useState(false);
  const { t } = useTranslation();
  const { getConfigValue } = useConfig();

  // Get the show capture button config parameter - enable by default if no value found
  const showCaptureButton = getConfigValue('VITE_CAPTURE_BUTTON') !== 'false';
  const showCameraSelector = getConfigValue('VITE_CAMERA_SELECTOR') !== 'false';

  const [selectedCaptureId, setSelectedCaptureId] = useState<
    string | undefined
  >(undefined);
  const [localHasDefects, setLocalHasDefects] = useState<boolean | undefined>(
    undefined
  );
  const [captureResults, setCaptureResults] = useState<
    Record<
      string,
      Pick<ImageResultResponse, 'manualImageResult' | 'predictedImageResult'>
    >
  >({});
  const [aiDefectFilter, setAiDefectFilter] = useState(false);
  const [_isLoading, setIsLoading] = useState<Record<string, boolean>>({});

  // Fetch orchestrator sequences for the capture button
  const { data: orchestratorSequences = [] } = useOrchestratorSequences();

  // Memoize capture IDs to prevent unnecessary recalculations
  const captureIds = useMemo(() => {
    if (!current?.predictedImageResults) {
      return [];
    }

    return [
      ...new Set(
        current.predictedImageResults.map(result => result.image!.captureId)
      ),
    ].sort();
  }, [current?.predictedImageResults]);

  // Group images by camera and create navigation sequence
  const cameraMap = useMemo(() => groupImagesByCamera(current), [current]);
  const imageSequence = useMemo(
    () =>
      createFlattenedImageSequence(
        cameraMap,
        aiDefectFilter ? 'defect' : 'none'
      ),
    [cameraMap, aiDefectFilter]
  );

  // Set initial selected capture ID or update when in live mode with new component
  useEffect(() => {
    if (imageSequence.length > 0) {
      // If no capture is selected yet, or current selection is not in filtered sequence
      if (
        !selectedCaptureId ||
        !imageSequence.find(img => img.captureId === selectedCaptureId)
      ) {
        const initialImage = imageSequence[0];
        if (initialImage) {
          setSelectedCaptureId(initialImage.captureId);
          onCaptureIdChange?.(initialImage.captureId);
        }
      }
    } else if (captureIds.length > 0) {
      // Fallback to first capture ID if no sequence available
      if (!selectedCaptureId || !captureIds.includes(selectedCaptureId)) {
        const initialCaptureId = captureIds[0];
        setSelectedCaptureId(initialCaptureId);
        onCaptureIdChange?.(initialCaptureId);
      }
    } else {
      setSelectedCaptureId(undefined);
    }
  }, [imageSequence, captureIds, selectedCaptureId, onCaptureIdChange]);

  // Reset captureResults when component changes
  useEffect(() => {
    // When the component ID changes, reset all capture results
    if (current?.componentId) {
      setCaptureResults({});
    }
  }, [current]);

  // Fetch all capture results when component or capture IDs change
  useEffect(() => {
    const fetchAllCaptureResults = () => {
      if (!current?.componentId || captureIds.length === 0) {
        return;
      }

      // Initialize loading states
      setIsLoading(prevState => {
        const newState = { ...prevState };
        captureIds.forEach(id => {
          if (!captureResults[id]) {
            newState[id] = true;
          }
        });
        return newState;
      });

      const newResults: Record<
        string,
        Pick<ImageResultResponse, 'manualImageResult' | 'predictedImageResult'>
      > = {};

      captureIds.forEach(captureId => {
        try {
          newResults[captureId] = {
            predictedImageResult: current.predictedImageResults.find(
              result => result.image!.captureId === captureId
            ),
            manualImageResult: current.manualImageResults.find(
              result => result.image!.captureId === captureId
            ),
          } as Pick<
            ImageResultResponse,
            'manualImageResult' | 'predictedImageResult'
          >;
        } catch (error) {
          console.error(
            `Failed to process image result for capture ${captureId}:`,
            error
          );
        } finally {
          setIsLoading(prevState => ({
            ...prevState,
            [captureId]: false,
          }));
        }
      });

      // Update state once with all new results
      if (Object.keys(newResults).length > 0) {
        setCaptureResults(prev => ({ ...prev, ...newResults }));
      }
    };

    fetchAllCaptureResults();
  }, [captureIds, current]);

  // Update localHasDefects when selected capture changes
  useEffect(() => {
    if (selectedCaptureId && captureResults[selectedCaptureId]) {
      setLocalHasDefects(
        checkImageDefectStatus(captureResults[selectedCaptureId])
      );
    }
  }, [selectedCaptureId, captureResults]);

  const hasDefects = localHasDefects !== undefined ? localHasDefects : false;

  const refreshCurrentCapture = async () => {
    if (!current?.componentId || !selectedCaptureId) {
      return;
    }

    try {
      setIsLoading(prevState => ({ ...prevState, [selectedCaptureId]: true }));
      const result = await getComponentImageResult(
        current.componentId,
        selectedCaptureId
      );
      setCaptureResults(prev => ({ ...prev, [selectedCaptureId]: result }));
      setLocalHasDefects(checkImageDefectStatus(result));
    } catch (error) {
      console.error('Failed to refresh image result:', error);
    } finally {
      setIsLoading(prevState => ({ ...prevState, [selectedCaptureId]: false }));
    }
  };

  useEffect(() => {
    if (selectedCaptureId) {
      refreshCurrentCapture();
    }
  }, [selectedCaptureId]);

  const handleTrigger = async () => {
    setIsCapturing(true);
    setShowSpinner(true);

    try {
      // Load saved selection from Redis
      let sequenceName = await getSelectedSequence();

      // If no saved selection, use first available or default
      if (!sequenceName) {
        sequenceName =
          orchestratorSequences.length > 0
            ? orchestratorSequences[0]
            : 'comprehensive-defect-detection';
      }

      await startSequenceOrchestrator(sequenceName);
    } catch (error) {
      console.error('Error triggering sequence:', error);
    }

    // Keep spinner visible for 1 second after trigger completes
    setTimeout(() => {
      setShowSpinner(false);
      setIsCapturing(false);
    }, 1000);
  };

  const markAsOk = async () => {
    if (!current || !selectedCaptureId) {
      return;
    }
    try {
      await labelAsOk(current.componentId, selectedCaptureId);
      setLocalHasDefects(false);
      refreshCurrentCapture();

      const updatedComponentResult = { ...current };
      const existingManualResult =
        updatedComponentResult.manualImageResults.find(
          result => result.image?.captureId === selectedCaptureId
        );
      if (existingManualResult) {
        existingManualResult.imageResultLabels = [
          {
            id: Date.now(),
            label: 'Ok',
          } as ImageResultLabel,
        ];
        updateComponentResult(updatedComponentResult);
      }
    } catch (error) {
      console.error('Failed to label as OK:', error);
    }
  };

  const markAsNok = async () => {
    if (!current || !selectedCaptureId) {
      return;
    }
    try {
      await labelAsDefect(current.componentId, selectedCaptureId);
      setLocalHasDefects(true);

      // Update the local component result to reflect the change
      if (current) {
        const updatedComponentResult = { ...current };

        // Check if there's already a manual result for this capture
        if (updatedComponentResult.manualImageResults) {
          const existingManualResult =
            updatedComponentResult.manualImageResults.find(
              result => result.image?.captureId === selectedCaptureId
            );

          if (existingManualResult) {
            // Update existing result
            existingManualResult.imageResultLabels = [
              {
                id: Date.now(),
                label: 'Defect',
              } as ImageResultLabel,
            ];
          } else {
            // Create new manual result if none exists
            updatedComponentResult.manualImageResults.push({
              id: Date.now(),
              resultCode: 999, // general defect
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
          // Initialize manual results array if it doesn't exist
          updatedComponentResult.manualImageResults = [
            {
              id: Date.now(),
              resultCode: 999, // general defect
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
      }
    } catch (error) {
      console.error('Failed to label as defect:', error);
    }
  };

  return (
    <div className="viewer-header-wrapper">
      {/* Action Buttons Row */}
      <div className="result-buttons-wrapper">
        {current && selectedCaptureId && (
          <>
            <button
              className={clsx('default-button', {
                'active-green': !hasDefects,
              })}
              onClick={markAsOk}
              data-component-name="LatestImageHeader"
              style={{ fontWeight: 'bold' }}
            >
              OK
            </button>
            <button
              className={clsx('default-button', { 'active-red': hasDefects })}
              onClick={markAsNok}
              data-component-name="LatestImageHeader"
              style={{ fontWeight: 'bold' }}
            >
              NOK
            </button>
          </>
        )}

        {/* AI-Defect Filter Button */}
        <button
          className={clsx('default-button', 'ai-defect-filter-button', {
            'active-blue': aiDefectFilter,
          })}
          onClick={() => {
            const newFilter = !aiDefectFilter;
            setAiDefectFilter(newFilter);
            onAiDefectFilterChange?.(newFilter);
          }}
          disabled={imageSequence.length === 0}
          title={
            aiDefectFilter ? t('header.allDefects') : t('header.aiDefects')
          }
        >
          {t('header.aiDefects')}
        </button>

        {/* Camera controls */}
        <div className="camera-controls">
          {showCaptureButton && (
            <button
              className={clsx(
                'camera-control-button',
                'camera-control-button-capture',
                {
                  capturing: isCapturing,
                  'show-spinner': showSpinner,
                  'single-button': true,
                }
              )}
              onClick={handleTrigger}
              aria-label={t('header.capture')}
              data-component-name="LatestImageHeader"
            >
              <div className="icon-container">
                {showSpinner ? (
                  <div className="spinner" />
                ) : (
                  <CameraIcon color={isCapturing ? '#ffffff' : '#0090d4'} />
                )}
              </div>
              <span
                className="capture-label"
                data-component-name="LatestImageHeader"
              >
                {t('header.capture')}
              </span>
              <div className="camera-flash"></div>
            </button>
          )}
        </div>
      </div>

      {/* Camera Selection Matrix */}
      {showCameraSelector && current && (
        <CameraSelectionMatrix
          component={current}
          selectedCaptureId={selectedCaptureId}
          onCaptureIdChange={captureId => {
            setSelectedCaptureId(captureId);
            onCaptureIdChange?.(captureId);
          }}
        />
      )}
    </div>
  );
};

export default LatestImageHeader;
