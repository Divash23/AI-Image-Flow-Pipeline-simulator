import React from 'react';
import { Spinner } from '../shared/Spinner/Spinner';
import CameraGrid from '../shared/CameraGrid/CameraGrid';
import { useComponentResultsStore } from '../../store/componentResultsStore';
import EmptyBoxIcon from '../../assets/icons/EmptyBoxIcon';
import './MainImageView.css';
import { useTranslation } from 'react-i18next';

interface MainImageViewProps {
  selectedCaptureId: string | undefined;
  showHumanOverlay: boolean;
  showAISegmentation: boolean;
  aiDefectFilter: boolean;
  onCaptureIdChange: (captureId: string) => void;
  onToggleAISegmentation?: () => void;
  onToggleHumanOverlay?: () => void;
  isFullscreen?: boolean;
  onToggleFullscreen?: () => void;
}

const MainImageView: React.FC<MainImageViewProps> = ({
  selectedCaptureId,
  showHumanOverlay,
  showAISegmentation,
  aiDefectFilter,
  onCaptureIdChange,
  onToggleAISegmentation,
  onToggleHumanOverlay,
  isFullscreen,
  onToggleFullscreen,
}) => {
  const { currentComponentResult, isLoading } = useComponentResultsStore();
  const { t } = useTranslation();

  if (!currentComponentResult) {
    return (
      <div
        className="main-image-view empty"
        data-component-name="MainImageView"
      >
        <div className="empty-state">
          {isLoading ? (
            <Spinner />
          ) : (
            <>
              <EmptyBoxIcon />
              <p className="empty-text">
                <strong>{t('emptyState.noDataStrong')}</strong>{' '}
                {t('emptyState.mainImages')}
              </p>
            </>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="main-image-view" data-component-name="MainImageView">
      <CameraGrid
        selectedCaptureId={selectedCaptureId}
        showHumanOverlay={showHumanOverlay}
        showAISegmentation={showAISegmentation}
        aiDefectFilter={aiDefectFilter}
        onCaptureIdChange={onCaptureIdChange}
        onToggleAISegmentation={onToggleAISegmentation}
        onToggleHumanOverlay={onToggleHumanOverlay}
        isFullscreen={isFullscreen}
        onToggleFullscreen={onToggleFullscreen}
      />
    </div>
  );
};

export default MainImageView;
