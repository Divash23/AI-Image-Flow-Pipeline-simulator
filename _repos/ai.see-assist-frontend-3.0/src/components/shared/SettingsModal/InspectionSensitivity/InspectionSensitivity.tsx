import React, { useState, useCallback, useRef, useEffect } from 'react';
import { Gauge, RotateCcw, Check, Loader2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { toast } from 'react-toastify';
import { Subject } from 'rxjs';
import { groupBy, mergeMap, debounceTime } from 'rxjs/operators';
import { SettingsMenuItem } from '../types';
import { Spinner } from '../../Spinner/Spinner';
import {
  useThresholdConfig,
  useUpdateThreshold,
  useResetThreshold,
} from '../../../../queries/settings.query';
import { ThresholdDefectClass } from '../../../../services/settingsService';
import { AxiosError } from 'axios';
import './InspectionSensitivity.css';

// Defect class colors for visual identification
const DEFECT_CLASS_COLORS: Record<string, string> = {
  Scratch: '#ef4444', // red
  Dent: '#f97316', // orange
  Stain: '#eab308', // yellow
  Crack: '#8b5cf6', // purple
  Chip: '#3b82f6', // blue
  Discoloration: '#ec4899', // pink
};

// Debounce delay for auto-save (ms)
const DEBOUNCE_DELAY = 500;

interface LocalThresholdState {
  threshold: number;
  active: boolean;
  lastActiveValue: number; // Stores the value before deactivation
  isSaving: boolean;
  saveStatus: 'idle' | 'saving' | 'saved' | 'error';
}

export const InspectionSensitivity: React.FC = () => {
  const { t } = useTranslation();

  // Query for threshold config
  const { data: thresholdConfig, isLoading, refetch } = useThresholdConfig();

  // Mutations
  const { mutateAsync: updateThreshold } = useUpdateThreshold();
  const { mutateAsync: resetThreshold } = useResetThreshold();

  // Local state for each defect class
  const [localStates, setLocalStates] = useState<
    Record<string, LocalThresholdState>
  >({});

  // rxjs Subject for debounced saves (per defect class)
  const saveSubject = useRef(
    new Subject<{ defectClass: string; threshold: number; active: boolean }>()
  );

  // Initialize local state from server data
  useEffect(() => {
    if (thresholdConfig?.defectClasses) {
      const newStates: Record<string, LocalThresholdState> = {};
      thresholdConfig.defectClasses.forEach(dc => {
        // Only initialize if we don't have local state for this class yet
        // or if we're not currently saving
        if (
          !localStates[dc.defectClass] ||
          !localStates[dc.defectClass].isSaving
        ) {
          newStates[dc.defectClass] = {
            threshold: dc.threshold,
            active: dc.active,
            lastActiveValue: dc.threshold > 0 ? dc.threshold : 0.5,
            isSaving: false,
            saveStatus: 'idle',
          };
        } else {
          // Keep current local state if we're in the middle of saving
          newStates[dc.defectClass] = localStates[dc.defectClass];
        }
      });
      setLocalStates(newStates);
    }
  }, [thresholdConfig]);

  // Handle API errors
  const handleApiError = useCallback(
    (error: unknown, defectClass: string) => {
      const axiosError = error as AxiosError<{ message?: string }>;

      if (axiosError.response?.status === 409) {
        toast.error(
          t(
            'settings.threshold.inspectionInProgress',
            'Cannot update thresholds while inspection is in progress'
          )
        );
      } else {
        toast.error(
          t(
            'settings.threshold.updateError',
            'Failed to update threshold for {{class}}',
            {
              class: defectClass,
            }
          )
        );
      }

      // Revert to server state on error
      refetch();
    },
    [t, refetch]
  );

  // rxjs subscription: debounce saves per defect class
  useEffect(() => {
    const sub = saveSubject.current
      .pipe(
        groupBy(e => e.defectClass),
        mergeMap(group$ => group$.pipe(debounceTime(DEBOUNCE_DELAY)))
      )
      .subscribe(async ({ defectClass, threshold, active }) => {
        setLocalStates(prev => ({
          ...prev,
          [defectClass]: {
            ...prev[defectClass],
            isSaving: true,
            saveStatus: 'saving',
          },
        }));

        try {
          await updateThreshold({
            defectClass,
            data: { threshold, active },
          });

          setLocalStates(prev => ({
            ...prev,
            [defectClass]: {
              ...prev[defectClass],
              isSaving: false,
              saveStatus: 'saved',
            },
          }));

          toast.success(
            t('settings.threshold.saveSuccess', '{{class}} threshold saved', {
              class: defectClass,
            }),
            { autoClose: 2000 }
          );

          setTimeout(() => {
            setLocalStates(prev => ({
              ...prev,
              [defectClass]: {
                ...prev[defectClass],
                saveStatus: 'idle',
              },
            }));
          }, 2000);
        } catch (error) {
          setLocalStates(prev => ({
            ...prev,
            [defectClass]: {
              ...prev[defectClass],
              isSaving: false,
              saveStatus: 'error',
            },
          }));
          handleApiError(error, defectClass);
        }
      });

    return () => sub.unsubscribe();
  }, [updateThreshold, handleApiError, t]);

  // Emit save event (debounced by rxjs)
  const saveThreshold = useCallback(
    (defectClass: string, threshold: number, active: boolean) => {
      saveSubject.current.next({ defectClass, threshold, active });
    },
    []
  );

  // Handle slider change
  const handleSliderChange = useCallback(
    (defectClass: string, value: number) => {
      setLocalStates(prev => {
        const current = prev[defectClass];
        const newThreshold = value / 100;

        // Case A: Slider dragged to 0% - automatically switch to Inactive
        if (value === 0) {
          saveThreshold(defectClass, newThreshold, false);
          return {
            ...prev,
            [defectClass]: {
              ...current,
              threshold: newThreshold,
              active: false,
              // Keep lastActiveValue for restoration
            },
          };
        }

        // Normal slider change
        saveThreshold(defectClass, newThreshold, current.active);
        return {
          ...prev,
          [defectClass]: {
            ...current,
            threshold: newThreshold,
            lastActiveValue: newThreshold,
          },
        };
      });
    },
    [saveThreshold]
  );

  // Handle toggle change
  const handleToggleChange = useCallback(
    (defectClass: string, active: boolean) => {
      setLocalStates(prev => {
        const current = prev[defectClass];

        if (!active) {
          // Case B: Toggle switched to Inactive - snap slider to 0, remember value
          saveThreshold(defectClass, 0, false);
          return {
            ...prev,
            [defectClass]: {
              ...current,
              threshold: 0,
              active: false,
              lastActiveValue:
                current.threshold > 0
                  ? current.threshold
                  : current.lastActiveValue,
            },
          };
        } else {
          // Case C: Toggle switched back to Active - restore previous value
          const restoredValue =
            current.lastActiveValue > 0 ? current.lastActiveValue : 0.5;
          saveThreshold(defectClass, restoredValue, true);
          return {
            ...prev,
            [defectClass]: {
              ...current,
              threshold: restoredValue,
              active: true,
            },
          };
        }
      });
    },
    [saveThreshold]
  );

  // Handle removing the admin override
  const handleReset = useCallback(
    async (defectClass: string) => {
      const serverData = thresholdConfig?.defectClasses.find(
        dc => dc.defectClass === defectClass
      );

      if (!serverData) {
        return;
      }

      setLocalStates(prev => ({
        ...prev,
        [defectClass]: {
          ...prev[defectClass],
          isSaving: true,
          saveStatus: 'saving',
        },
      }));

      try {
        await resetThreshold(defectClass);

        // Update local state — override removed, class goes back to inactive
        setLocalStates(prev => ({
          ...prev,
          [defectClass]: {
            threshold: 0,
            active: false,
            lastActiveValue: prev[defectClass]?.lastActiveValue || 0.5,
            isSaving: false,
            saveStatus: 'saved',
          },
        }));

        toast.success(
          t('settings.threshold.resetSuccess', '{{class}} override removed', {
            class: defectClass,
          })
        );

        // Reset status after a short delay
        setTimeout(() => {
          setLocalStates(prev => ({
            ...prev,
            [defectClass]: {
              ...prev[defectClass],
              saveStatus: 'idle',
            },
          }));
        }, 2000);
      } catch (error) {
        setLocalStates(prev => ({
          ...prev,
          [defectClass]: {
            ...prev[defectClass],
            isSaving: false,
            saveStatus: 'error',
          },
        }));
        handleApiError(error, defectClass);
      }
    },
    [thresholdConfig, resetThreshold, t, handleApiError]
  );

  // Check if reset should be disabled (no override to remove)
  const isResetDisabled = useCallback(
    (defectClass: string) => {
      const serverData = thresholdConfig?.defectClasses.find(
        dc => dc.defectClass === defectClass
      );

      if (!serverData) {
        return true;
      }

      // Disabled when there's no override to remove
      return !serverData.isOverridden;
    },
    [thresholdConfig]
  );

  // Render save status indicator
  const renderSaveStatus = (status: LocalThresholdState['saveStatus']) => {
    switch (status) {
      case 'saving':
        return (
          <span className="save-status saving">
            <Loader2 size={18} className="spin" />
          </span>
        );
      case 'saved':
        return (
          <span className="save-status saved">
            <Check size={18} />
          </span>
        );
      default:
        return null;
    }
  };

  // Loading state
  if (isLoading) {
    return (
      <div className="settings-sections">
        <div className="settings-loading">
          <Spinner />
          <span>
            {t(
              'settings.threshold.loading',
              'Loading threshold configuration...'
            )}
          </span>
        </div>
      </div>
    );
  }

  // No data state
  if (!thresholdConfig?.defectClasses?.length) {
    return (
      <div className="settings-sections">
        <div className="threshold-empty">
          {t('settings.threshold.noClasses', 'No defect classes configured')}
        </div>
      </div>
    );
  }

  return (
    <div className="settings-sections threshold-settings">
      <div className="threshold-header">
        <h3>{t('settings.threshold.title', 'Defect Detection Sensitivity')}</h3>
        <p className="threshold-description">
          {t(
            'settings.threshold.description',
            'Adjust the detection threshold for each defect class. Lower values mean more sensitive detection (more defects detected), higher values mean stricter detection (fewer false positives).'
          )}
        </p>
      </div>

      <div className="threshold-list">
        {thresholdConfig.defectClasses.map((dc: ThresholdDefectClass) => {
          const localState = localStates[dc.defectClass];
          if (!localState) {
            return null;
          }

          const displayValue = Math.round(localState.threshold * 100);
          const color = DEFECT_CLASS_COLORS[dc.defectClass] || '#6b7280';

          return (
            <div
              key={dc.defectClass}
              className={`threshold-row ${!localState.active ? 'inactive' : ''}`}
            >
              {/* Toggle */}
              <label className="threshold-toggle">
                <input
                  type="checkbox"
                  checked={localState.active}
                  onChange={e =>
                    handleToggleChange(dc.defectClass, e.target.checked)
                  }
                  disabled={localState.isSaving}
                />
                <span className="toggle-slider"></span>
              </label>

              {/* Color dot and class name */}
              <div className="threshold-class">
                <span
                  className="class-dot"
                  style={{ backgroundColor: color }}
                ></span>
                <span className="class-name">{dc.defectClass}</span>
              </div>

              {/* Slider */}
              <div className="threshold-slider-container">
                <input
                  type="range"
                  min="0"
                  max="100"
                  value={displayValue}
                  onChange={e =>
                    handleSliderChange(
                      dc.defectClass,
                      parseInt(e.target.value, 10)
                    )
                  }
                  disabled={!localState.active || localState.isSaving}
                  className="threshold-slider"
                  style={
                    {
                      '--slider-color': localState.active ? color : '#6b7280',
                      '--slider-percent': `${displayValue}%`,
                    } as React.CSSProperties
                  }
                />
              </div>

              {/* Value display */}
              <div className="threshold-value">
                <span className="value-current">{displayValue}%</span>
              </div>

              {/* Save status */}
              {renderSaveStatus(localState.saveStatus)}

              {/* Reset button */}
              <button
                className="threshold-reset"
                onClick={() => handleReset(dc.defectClass)}
                disabled={
                  isResetDisabled(dc.defectClass) || localState.isSaving
                }
                title={t(
                  'settings.threshold.removeOverride',
                  'Remove override'
                )}
              >
                <RotateCcw size={16} />
              </button>
            </div>
          );
        })}
      </div>

      <div className="threshold-footer">
        <p className="threshold-note">
          {t(
            'settings.threshold.note',
            'Changes are saved automatically. Inactive defect classes will be excluded from detection results.'
          )}
        </p>
      </div>
    </div>
  );
};

export const inspectionSensitivityMenuItem: SettingsMenuItem = {
  id: 'inspectionSensitivity',
  title: 'Inspection Sensitivity',
  icon: Gauge,
  description: 'Configure defect detection thresholds',
  content: {
    sections: [],
  },
};

export default InspectionSensitivity;
