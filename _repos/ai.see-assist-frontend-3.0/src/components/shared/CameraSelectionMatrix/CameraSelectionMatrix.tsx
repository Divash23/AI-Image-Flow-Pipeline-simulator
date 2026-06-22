import React from 'react';
import { useTranslation } from 'react-i18next';
import { FormControl, InputLabel, Select, MenuItem } from '@mui/material';
import {
  groupImagesByCamera,
  getCameraImages,
} from '../../../utils/imageNavigation';
import { ComponentResultData } from '../../../types/componentResult.interface';
import './CameraSelectionMatrix.css';

interface CameraSelectionMatrixProps {
  component: ComponentResultData | null;
  selectedCaptureId: string | undefined;
  onCaptureIdChange: (captureId: string) => void;
}

export const CameraSelectionMatrix: React.FC<CameraSelectionMatrixProps> = ({
  component,
  selectedCaptureId,
  onCaptureIdChange,
}) => {
  const { t } = useTranslation();

  const cameraMap = groupImagesByCamera(component);

  // Only show dropdowns for cameras that actually have images, sorted numerically
  const cameraIndices = Array.from(cameraMap.keys()).sort((a, b) => {
    if (a === null) return 1;
    if (b === null) return -1;
    return a - b;
  });

  return (
    <div className="camera-selection-matrix">
      {cameraIndices.map(cameraIndex => {
        const cameraImages = getCameraImages(cameraMap, cameraIndex);

        // Find the currently selected image for this camera
        const selectedImage = cameraImages.find(
          img => img.captureId === selectedCaptureId
        );

        // Determine the color class for the selected image
        const selectedImageColorClass = selectedImage
          ? selectedImage.hasAIDefect
            ? 'select--defect'
            : 'select--ok'
          : '';

        return (
          <FormControl
            key={`camera-${cameraIndex}`}
            size="small"
            className={`camera-dropdown ${selectedImageColorClass}`}
          >
            <InputLabel id={`camera-${cameraIndex}-label`}>
              Cam {cameraIndex === null ? 'Unknown' : cameraIndex}
            </InputLabel>
            <Select
              labelId={`camera-${cameraIndex}-label`}
              id={`camera-${cameraIndex}-select`}
              value={selectedImage?.captureId || ''}
              label={`Cam ${cameraIndex === null ? 'Unknown' : cameraIndex}`}
              onChange={e => {
                const newCaptureId = e.target.value;
                onCaptureIdChange(newCaptureId);
              }}
              disabled={cameraImages.length === 0}
            >
              {cameraImages.length === 0 ? (
                <MenuItem value="" disabled>
                  {t('header.noImages')}
                </MenuItem>
              ) : (
                cameraImages.map(img => (
                  <MenuItem
                    key={img.captureId}
                    value={img.captureId}
                    className={
                      img.hasAIDefect ? 'image-item--defect' : 'image-item--ok'
                    }
                  >
                    {t('header.image')} {img.sequentialIndex}
                  </MenuItem>
                ))
              )}
            </Select>
          </FormControl>
        );
      })}
    </div>
  );
};
