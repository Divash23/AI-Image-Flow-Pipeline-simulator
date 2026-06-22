import React, { useState } from 'react';
import { Spinner } from '../shared/Spinner/Spinner';
import CameraGrid from '../shared/CameraGrid/CameraGrid';
import './LatestImageView.css';
import LatestImageHeader from '../shared/LatestImageHeader/LatestImageHeader';
import InspectionResultView from '../shared/InspectionResultView/InspectionResultView';
import EmptyBoxIcon from '../../assets/icons/EmptyBoxIcon';
import { useComponentResultsStore } from '../../store/componentResultsStore';
import { useTranslation } from 'react-i18next';

const LatestImageView: React.FC = () => {
  const { currentComponentResult, isLoading } = useComponentResultsStore();
  const [selectedCaptureId, setSelectedCaptureId] = useState<
    string | undefined
  >(undefined);
  const [showHumanOverlay, setShowHumanOverlay] = useState<boolean>(true);
  const [showAISegmentation, setShowAISegmentation] = useState<boolean>(true);
  const [aiDefectFilter, setAiDefectFilter] = useState<boolean>(false);
  const { t } = useTranslation();

  if (!currentComponentResult) {
    return (
      <div className="main-wrapper" data-component-name="LatestImageView">
        <LatestImageHeader onCaptureIdChange={setSelectedCaptureId} />
        <div className="empty-main-wrapper">
          <div className="inner-content">
            {isLoading ? (
              <Spinner />
            ) : (
              <>
                <EmptyBoxIcon />
                <p className="empty-main-text">
                  <strong>{t('emptyState.noDataStrong')}</strong>{' '}
                  {t('emptyState.latestImages')}
                </p>
              </>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="main-wrapper" data-component-name="LatestImageView">
      <LatestImageHeader
        onCaptureIdChange={setSelectedCaptureId}
        onAiDefectFilterChange={setAiDefectFilter}
      />
      <CameraGrid
        selectedCaptureId={selectedCaptureId}
        showHumanOverlay={showHumanOverlay}
        showAISegmentation={showAISegmentation}
        aiDefectFilter={aiDefectFilter}
        onCaptureIdChange={setSelectedCaptureId}
      />
      <InspectionResultView
        showHumanOverlay={showHumanOverlay}
        setShowHumanOverlay={setShowHumanOverlay}
        showAISegmentation={showAISegmentation}
        setShowAISegmentation={setShowAISegmentation}
      />
    </div>
  );
};

export default LatestImageView;
