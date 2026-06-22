import React, { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'react-toastify';
import {
  useCameraIds,
  useAllCameraSettings,
} from '../../../queries/camera.query';
import { useOrchestratorSequences } from '../../../queries/sequence.query';
import {
  getSelectedSequence,
  setSelectedSequence,
} from '../../../services/cameraService';
import { useSequenceSelectorStore } from '../../../store/sequenceSelectorStore';
import './SequenceControl.css';

interface SequenceControlProps {
  onSequenceSet?: (sequenceName: string) => void;
}

const SequenceControl: React.FC<SequenceControlProps> = ({ onSequenceSet }) => {
  const { t } = useTranslation();

  const [showSequenceSelector, setShowSequenceSelector] = useState(false);
  const { setIsSequenceSelectorOpen } = useSequenceSelectorStore();

  const [selectedSequence, setSelectedSequenceState] = useState<string>('');

  // Query hooks
  const { data: cameraIds = [] } = useCameraIds();

  const cameraSettingsQueries = useAllCameraSettings(
    cameraIds,
    showSequenceSelector
  );

  const { data: orchestratorSequences = [], isLoading: isLoadingSequences } =
    useOrchestratorSequences(showSequenceSelector);

  // Sync selector open state
  useEffect(() => {
    setIsSequenceSelectorOpen(showSequenceSelector);
  }, [showSequenceSelector, setIsSequenceSelectorOpen]);

  // Load selected sequence from backend on mount
  useEffect(() => {
    const loadSavedSequence = async () => {
      try {
        const saved = await getSelectedSequence();
        if (saved && orchestratorSequences.includes(saved)) {
          // If saved sequence exists and is still available, use it
          setSelectedSequenceState(saved);
        } else if (orchestratorSequences.length > 0) {
          // Otherwise, default to first available sequence
          setSelectedSequenceState(orchestratorSequences[0]);
        }
      } catch (error) {
        console.error('Failed to load saved sequence:', error);
        // Fallback to first sequence if loading fails
        if (orchestratorSequences.length > 0) {
          setSelectedSequenceState(orchestratorSequences[0]);
        }
      }
    };

    if (orchestratorSequences.length > 0) {
      loadSavedSequence();
    }
  }, [orchestratorSequences]);

  const handleSetSequence = async () => {
    setShowSequenceSelector(false);
    setIsSequenceSelectorOpen(false);

    if (!selectedSequence) {
      toast.error(
        t('statusbar.pleaseSelectSequence', 'Please select a sequence first')
      );
      return;
    }

    try {
      // Save selection to Redis
      await setSelectedSequence(selectedSequence);
      onSequenceSet?.(selectedSequence);
      toast.success(t('statusbar.sequenceSet', { sequence: selectedSequence }));
    } catch (error) {
      console.error('Failed to save sequence selection:', error);
      toast.error(t('statusbar.sequenceSaveError'));
    }
  };

  const handleSequenceButtonClick = () => {
    const newState = !showSequenceSelector;
    setShowSequenceSelector(newState);
    setIsSequenceSelectorOpen(newState);
  };

  return (
    <div className="sequence-control-wrapper">
      {/* Sequence Selector Button */}
      <button
        className="sequence-selector-button"
        onClick={handleSequenceButtonClick}
        title={t('statusbar.specifySequence')}
      >
        {t('statusbar.specifySequence')}
      </button>

      {showSequenceSelector && (
        <div className="sequence-selector-dropdown">
          <div className="sequence-selector-header">
            <span>{t('statusbar.selectSequence') || 'Lumina Sequences'}</span>
            <a
              href={`http://${window.location.hostname}:8000`}
              target="_blank"
              rel="noopener noreferrer"
              className="sequence-lumina-btn"
            >
              {t('statusbar.openLumina', 'Open Lumina')}
            </a>
          </div>

          {isLoadingSequences ? (
            <div className="sequence-loading">
              {t('common.loading') || 'Loading sequences...'}
            </div>
          ) : orchestratorSequences.length > 0 ? (
            <div className="sequence-list">
              {orchestratorSequences.map(sequenceName => (
                <label
                  key={sequenceName}
                  className="sequence-item-radio"
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    padding: '8px 12px',
                    cursor: 'pointer',
                    borderRadius: '4px',
                    transition: 'background-color 0.2s',
                  }}
                  onMouseEnter={e =>
                    (e.currentTarget.style.backgroundColor = '#f5f5f5')
                  }
                  onMouseLeave={e =>
                    (e.currentTarget.style.backgroundColor = 'transparent')
                  }
                >
                  <input
                    type="radio"
                    name="sequence-selection"
                    value={sequenceName}
                    checked={selectedSequence === sequenceName}
                    onChange={() => {
                      // Only update local state, don't save to Redis yet
                      setSelectedSequenceState(sequenceName);
                    }}
                    style={{
                      marginRight: '8px',
                      cursor: 'pointer',
                    }}
                  />
                  <span style={{ flex: 1 }}>{sequenceName}</span>
                </label>
              ))}
            </div>
          ) : (
            <div className="sequence-no-sequences">
              {t('statusbar.noSequences') || 'No sequences found'}
            </div>
          )}
          {cameraIds.length === 0 ? (
            <div className="sequence-no-sequences">
              {t('statusbar.noCamerasFound') || 'No cameras found'}
            </div>
          ) : cameraSettingsQueries.isLoading ? (
            <div className="sequence-loading">
              {t('common.loading') || 'Loading sequences...'}
            </div>
          ) : cameraSettingsQueries.data &&
            cameraSettingsQueries.data.length > 0 ? (
            <div className="sequence-info" style={{ display: 'none' }}>
              {/* Hidden camera info - kept for backwards compatibility */}
            </div>
          ) : (
            <div className="sequence-no-sequences">
              {t('statusbar.noCamerasFound') || 'No cameras found'}
            </div>
          )}

          <div className="sequence-selector-actions">
            <button
              className="sequence-start-btn"
              onClick={handleSetSequence}
              disabled={orchestratorSequences.length === 0 || !selectedSequence}
            >
              {t('statusbar.setSequence')}
            </button>
            <button
              className="sequence-cancel-btn"
              onClick={() => {
                setShowSequenceSelector(false);
                setIsSequenceSelectorOpen(false);
              }}
            >
              {t('common.buttons.cancel') || 'Cancel'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default SequenceControl;
