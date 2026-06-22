import React, { useMemo } from 'react';
import ArrowDropDownIcon from '@mui/icons-material/ArrowDropDown';
import { useComponentResultsStore } from '../../store/componentResultsStore';
import {
  groupImagesByCamera,
  getCameraImages,
} from '../../utils/imageNavigation';
import './RightSidebar.css';

interface RightSidebarProps {
  selectedCaptureId: string | undefined;
  onCaptureIdChange: (captureId: string) => void;
  aiDefectFilter: boolean;
}

const RightSidebar: React.FC<RightSidebarProps> = ({
  selectedCaptureId,
  onCaptureIdChange,
  aiDefectFilter,
}) => {
  const { currentComponentResult } = useComponentResultsStore();

  const cameraData = useMemo(() => {
    const cameraMap = groupImagesByCamera(currentComponentResult);
    const cameraIndices = Array.from(cameraMap.keys()).sort((a, b) => {
      if (a === null) return 1;
      if (b === null) return -1;
      return a - b;
    });

    return cameraIndices.map(cameraIndex => {
      let cameraImages = getCameraImages(cameraMap, cameraIndex);

      // Apply AI defect filter if enabled
      if (aiDefectFilter) {
        cameraImages = cameraImages.filter(img => img.hasAIDefect);
      }

      // Check if this camera has any defects (AI detection OR manual annotation NOK)
      const hasDefect = cameraImages.some(
        img => img.hasAIDefect || img.hasManualDefect
      );

      // Check if this camera is currently selected
      const isSelected = cameraImages.some(
        img => img.captureId === selectedCaptureId
      );

      // Get first image of this camera for selection
      const firstImage = cameraImages[0];

      return {
        cameraIndex,
        cameraImages,
        hasDefect,
        isSelected,
        firstCaptureId: firstImage?.captureId,
        imageCount: cameraImages.length,
      };
    });
  }, [currentComponentResult, selectedCaptureId, aiDefectFilter]);

  const handleCameraClick = (captureId: string | undefined) => {
    if (captureId) {
      onCaptureIdChange(captureId);
    }
  };

  return (
    <div className="right-sidebar" data-component-name="RightSidebar">
      <div className="camera-grid">
        {cameraData.map(camera => (
          <button
            key={`camera-${camera.cameraIndex}`}
            className={`camera-button ${camera.isSelected ? 'selected' : ''} ${
              camera.hasDefect ? 'has-defect' : 'no-defect'
            } ${camera.imageCount === 0 ? 'disabled' : ''}`}
            onClick={() => handleCameraClick(camera.firstCaptureId)}
            disabled={camera.imageCount === 0}
            title={`Camera ${camera.cameraIndex === null ? 'Unknown' : camera.cameraIndex} (${camera.imageCount} images)`}
          >
            <span className="camera-label">
              Cam {camera.cameraIndex === null ? 'Unknown' : camera.cameraIndex}
            </span>
            <span className="dropdown-arrow">
              <ArrowDropDownIcon style={{ fontSize: 14 }} />
            </span>
          </button>
        ))}
      </div>

      {/* Capture & Sequence controls moved to BottomControlBar */}
    </div>
  );
};

export default RightSidebar;
