import React, { useState, useEffect, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { Clock, Check, AlertCircle } from 'lucide-react';
import './SessionTimeoutSettings.css';

// Preset timeout values in minutes
const PRESET_TIMEOUTS = [0, 5, 10, 15, 30, 60, 120, 480];
const MAX_TIMEOUT_MINUTES = 480; // 8 hours

type TimeUnit = 'min' | 'hr';

export interface AuthSettings {
  sessionTimeoutMinutes: number;
}

interface SessionTimeoutSettingsProps {
  authSettings: AuthSettings | undefined;
  onUpdateTimeout: (minutes: number) => void;
  isPending: boolean;
}

export const SessionTimeoutSettings: React.FC<SessionTimeoutSettingsProps> = ({
  authSettings,
  onUpdateTimeout,
  isPending,
}) => {
  const { t } = useTranslation();

  // Custom timeout state
  const [isCustomTimeout, setIsCustomTimeout] = useState(false);
  const [customTimeoutValue, setCustomTimeoutValue] = useState<string>('');
  const [timeUnit, setTimeUnit] = useState<TimeUnit>('min');
  const [validationError, setValidationError] = useState<string | null>(null);
  const [showSavedIndicator, setShowSavedIndicator] = useState(false);

  // Check if current timeout is a preset or custom value
  const currentTimeout = authSettings?.sessionTimeoutMinutes ?? 0;
  const isCurrentValueCustom =
    !PRESET_TIMEOUTS.includes(currentTimeout) && currentTimeout > 0;

  // Convert minutes to display value based on unit
  const getDisplayValue = (minutes: number, unit: TimeUnit): string => {
    if (unit === 'hr') {
      return (minutes / 60).toString();
    }
    return minutes.toString();
  };

  // Convert display value to minutes
  const toMinutes = (value: number, unit: TimeUnit): number => {
    if (unit === 'hr') {
      return Math.round(value * 60);
    }
    return value;
  };

  // Get max value based on unit
  const getMaxValue = (unit: TimeUnit): number => {
    if (unit === 'hr') {
      return 8; // 8 hours max
    }
    return MAX_TIMEOUT_MINUTES;
  };

  // Validate custom timeout value
  const validateCustomTimeout = useCallback(
    (value: string, unit: TimeUnit): string | null => {
      if (value === '') {
        return null; // Empty is ok, will use current value
      }

      const numValue = parseFloat(value);

      // Check if it's a valid number
      if (isNaN(numValue)) {
        return t(
          'auth.settings.validationInvalidNumber',
          'Please enter a valid number'
        );
      }

      // Check if negative
      if (numValue < 0) {
        return t(
          'auth.settings.validationNegative',
          'Value cannot be negative'
        );
      }

      // Convert to minutes for range check
      const minutes = toMinutes(numValue, unit);

      // Check max limit
      if (minutes > MAX_TIMEOUT_MINUTES) {
        if (unit === 'hr') {
          return t('auth.settings.validationMaxHours', 'Maximum is 8 hours');
        }
        return t(
          'auth.settings.validationMaxMinutes',
          'Maximum is 480 minutes'
        );
      }

      return null; // Valid
    },
    [t]
  );

  // Show saved indicator temporarily
  const showSaved = useCallback(() => {
    setShowSavedIndicator(true);
    setTimeout(() => {
      setShowSavedIndicator(false);
    }, 2000);
  }, []);

  // Clear saved indicator when value changes
  useEffect(() => {
    setShowSavedIndicator(false);
  }, [customTimeoutValue]);

  const handleTimeoutChange = (minutes: number) => {
    onUpdateTimeout(minutes);
  };

  const handleTimeoutSelectChange = (value: string) => {
    if (value === 'custom') {
      setIsCustomTimeout(true);
      setValidationError(null);
      setShowSavedIndicator(false);
      // Determine best unit for current value
      if (currentTimeout > 0 && currentTimeout % 60 === 0) {
        setTimeUnit('hr');
        setCustomTimeoutValue((currentTimeout / 60).toString());
      } else {
        setTimeUnit('min');
        setCustomTimeoutValue(
          currentTimeout > 0 ? currentTimeout.toString() : ''
        );
      }
    } else {
      setIsCustomTimeout(false);
      setCustomTimeoutValue('');
      setValidationError(null);
      handleTimeoutChange(parseInt(value, 10));
    }
  };

  const handleCustomTimeoutChange = (value: string) => {
    setCustomTimeoutValue(value);
    // Real-time validation
    const error = validateCustomTimeout(value, timeUnit);
    setValidationError(error);
  };

  const handleUnitChange = (unit: TimeUnit) => {
    if (unit === timeUnit) {
      return;
    }

    // Convert current value to new unit
    const currentValue = parseFloat(customTimeoutValue);
    let newValue = '';
    if (!isNaN(currentValue) && currentValue > 0) {
      if (unit === 'hr') {
        // Converting from minutes to hours
        newValue = (currentValue / 60).toFixed(1).replace(/\.0$/, '');
      } else {
        // Converting from hours to minutes
        newValue = Math.round(currentValue * 60).toString();
      }
      setCustomTimeoutValue(newValue);
    }
    setTimeUnit(unit);
    // Re-validate with new unit
    setValidationError(
      validateCustomTimeout(newValue || customTimeoutValue, unit)
    );
  };

  const handleCustomTimeoutSubmit = () => {
    // Skip if empty - keep current value
    if (customTimeoutValue === '') {
      return;
    }

    // Validate before submitting
    const error = validateCustomTimeout(customTimeoutValue, timeUnit);
    if (error) {
      setValidationError(error);
      return;
    }

    const value = parseFloat(customTimeoutValue);
    if (!isNaN(value) && value >= 0) {
      const minutes = toMinutes(value, timeUnit);
      if (minutes >= 0 && minutes <= MAX_TIMEOUT_MINUTES) {
        handleTimeoutChange(minutes);
        showSaved();
      }
    }
  };

  const handleCustomTimeoutKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      handleCustomTimeoutSubmit();
    }
  };

  // Get the dropdown value - show 'custom' if in custom mode or if current value is not a preset
  const getDropdownValue = (): string => {
    if (isCustomTimeout || isCurrentValueCustom) {
      return 'custom';
    }
    return currentTimeout.toString();
  };

  // Format current timeout for display
  const formatCurrentTimeout = (minutes: number): string => {
    if (minutes >= 60 && minutes % 60 === 0) {
      const hours = minutes / 60;
      return hours === 1
        ? t('auth.settings.currentTimeoutHour', 'Current: 1 hour')
        : t('auth.settings.currentTimeoutHours', 'Current: {{count}} hours', {
            count: hours,
          });
    }
    return t(
      'auth.settings.currentTimeoutMinutes',
      'Current: {{count}} minutes',
      {
        count: minutes,
      }
    );
  };

  return (
    <div className="security-settings-section">
      <div className="section-header">
        <Clock size={20} />
        <h3>{t('auth.settings.securityTitle', 'Security Settings')}</h3>
      </div>
      <div className="timeout-setting-card">
        <div className="timeout-setting-header">
          <div className="timeout-setting-info">
            <span className="timeout-setting-label">
              {t('auth.settings.sessionTimeout', 'Session Timeout')}
            </span>
            <span className="timeout-setting-description">
              {t(
                'auth.settings.sessionTimeoutDescription',
                'Automatically log out users after inactivity'
              )}
            </span>
          </div>
        </div>

        <div className="timeout-options">
          <select
            value={getDropdownValue()}
            onChange={e => handleTimeoutSelectChange(e.target.value)}
            className="timeout-select"
            disabled={isPending}
          >
            <option value="0">
              {t('auth.settings.timeoutDisabled', 'Disabled')}
            </option>
            <option value="5">
              {t('auth.settings.timeoutMinutes', '{{count}} minutes', {
                count: 5,
              })}
            </option>
            <option value="10">
              {t('auth.settings.timeoutMinutes', '{{count}} minutes', {
                count: 10,
              })}
            </option>
            <option value="15">
              {t('auth.settings.timeoutMinutes', '{{count}} minutes', {
                count: 15,
              })}
            </option>
            <option value="30">
              {t('auth.settings.timeoutMinutes', '{{count}} minutes', {
                count: 30,
              })}
            </option>
            <option value="60">
              {t('auth.settings.timeoutHour', '1 hour')}
            </option>
            <option value="120">
              {t('auth.settings.timeoutHours', '{{count}} hours', {
                count: 2,
              })}
            </option>
            <option value="480">
              {t('auth.settings.timeoutHours', '{{count}} hours', {
                count: 8,
              })}
            </option>
            <option value="custom">
              {t('auth.settings.timeoutCustom', 'Custom')}
            </option>
          </select>
        </div>

        {/* Custom Duration Panel */}
        {(isCustomTimeout || isCurrentValueCustom) && (
          <div className="custom-duration-panel">
            <div className="custom-duration-header">
              <span className="custom-duration-title">
                {t('auth.settings.customDuration', 'Custom Duration')}
              </span>
              {showSavedIndicator && (
                <span className="saved-indicator">
                  <Check size={14} />
                  {t('auth.settings.saved', 'Saved')}
                </span>
              )}
            </div>
            <div className="custom-duration-content">
              <div
                className={`custom-duration-input-group ${validationError ? 'has-error' : ''} ${showSavedIndicator ? 'has-success' : ''}`}
              >
                <input
                  type="number"
                  min={0}
                  max={getMaxValue(timeUnit)}
                  step={timeUnit === 'hr' ? '0.5' : '1'}
                  value={
                    customTimeoutValue ||
                    (isCurrentValueCustom
                      ? getDisplayValue(currentTimeout, timeUnit)
                      : '')
                  }
                  onChange={e => handleCustomTimeoutChange(e.target.value)}
                  onBlur={handleCustomTimeoutSubmit}
                  onKeyDown={handleCustomTimeoutKeyDown}
                  placeholder="0"
                  className="custom-duration-input"
                  disabled={isPending}
                />
                <div className="unit-toggle">
                  <button
                    type="button"
                    className={`unit-toggle-btn ${timeUnit === 'min' ? 'active' : ''}`}
                    onClick={() => handleUnitChange('min')}
                    disabled={isPending}
                  >
                    {t('auth.settings.unitMinutes', 'min')}
                  </button>
                  <button
                    type="button"
                    className={`unit-toggle-btn ${timeUnit === 'hr' ? 'active' : ''}`}
                    onClick={() => handleUnitChange('hr')}
                    disabled={isPending}
                  >
                    {t('auth.settings.unitHours', 'hr')}
                  </button>
                </div>
              </div>

              {/* Validation Error */}
              {validationError && (
                <div className="validation-error">
                  <AlertCircle size={14} />
                  <span>{validationError}</span>
                </div>
              )}

              <div className="custom-duration-footer">
                <span className="custom-duration-range">
                  {timeUnit === 'hr'
                    ? t('auth.settings.rangeHours', 'Max: 8 hours')
                    : t('auth.settings.rangeMinutes', 'Max: 480 minutes')}
                </span>
                {currentTimeout > 0 && (
                  <span className="custom-duration-current">
                    {formatCurrentTimeout(currentTimeout)}
                  </span>
                )}
              </div>

              {/* Help text */}
              <div className="custom-duration-help">
                {t(
                  'auth.settings.customDurationHelp',
                  'Press Enter or click outside to save'
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
