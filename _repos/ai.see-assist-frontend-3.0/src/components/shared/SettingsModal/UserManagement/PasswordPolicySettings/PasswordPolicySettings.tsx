import React from 'react';
import { useTranslation } from 'react-i18next';
import { Lock } from 'lucide-react';
import './PasswordPolicySettings.css';

export interface PasswordPolicy {
  minLength: number;
  requireUppercase: boolean;
  requireLowercase: boolean;
  requireDigit: boolean;
  requireSpecialChar: boolean;
}

interface PasswordPolicySettingsProps {
  passwordPolicy: PasswordPolicy | undefined;
  onUpdatePolicy: (policy: Partial<PasswordPolicy>) => void;
  isPending: boolean;
}

export const PasswordPolicySettings: React.FC<PasswordPolicySettingsProps> = ({
  passwordPolicy,
  onUpdatePolicy,
  isPending,
}) => {
  const { t } = useTranslation();

  return (
    <div className="security-settings-section">
      <div className="section-header">
        <Lock size={20} />
        <h3>{t('auth.policy.passwordTitle', 'Password Policy')}</h3>
      </div>
      <div className="policy-settings-card">
        <div className="policy-setting-row">
          <label>
            {t('auth.policy.minLength', 'Minimum Length')}
            <span className="policy-setting-description">
              {t(
                'auth.policy.minLengthDesc',
                'Minimum number of characters required'
              )}
            </span>
          </label>
          <input
            type="number"
            min={6}
            max={128}
            value={passwordPolicy?.minLength ?? 8}
            onChange={e =>
              onUpdatePolicy({
                minLength: parseInt(e.target.value, 10),
              })
            }
            className="policy-number-input"
            disabled={isPending}
          />
        </div>

        <div className="policy-setting-row">
          <label>
            {t('auth.policy.requireUppercase', 'Require Uppercase')}
            <span className="policy-setting-description">
              {t(
                'auth.policy.requireUppercaseDesc',
                'Require at least one uppercase letter (A-Z)'
              )}
            </span>
          </label>
          <label className="switch">
            <input
              type="checkbox"
              checked={passwordPolicy?.requireUppercase ?? false}
              onChange={e =>
                onUpdatePolicy({
                  requireUppercase: e.target.checked,
                })
              }
              disabled={isPending}
            />
            <span className="slider"></span>
          </label>
        </div>

        <div className="policy-setting-row">
          <label>
            {t('auth.policy.requireLowercase', 'Require Lowercase')}
            <span className="policy-setting-description">
              {t(
                'auth.policy.requireLowercaseDesc',
                'Require at least one lowercase letter (a-z)'
              )}
            </span>
          </label>
          <label className="switch">
            <input
              type="checkbox"
              checked={passwordPolicy?.requireLowercase ?? false}
              onChange={e =>
                onUpdatePolicy({
                  requireLowercase: e.target.checked,
                })
              }
              disabled={isPending}
            />
            <span className="slider"></span>
          </label>
        </div>

        <div className="policy-setting-row">
          <label>
            {t('auth.policy.requireDigit', 'Require Digit')}
            <span className="policy-setting-description">
              {t(
                'auth.policy.requireDigitDesc',
                'Require at least one number (0-9)'
              )}
            </span>
          </label>
          <label className="switch">
            <input
              type="checkbox"
              checked={passwordPolicy?.requireDigit ?? false}
              onChange={e =>
                onUpdatePolicy({
                  requireDigit: e.target.checked,
                })
              }
              disabled={isPending}
            />
            <span className="slider"></span>
          </label>
        </div>

        <div className="policy-setting-row">
          <label>
            {t('auth.policy.requireSpecialChar', 'Require Special Character')}
            <span className="policy-setting-description">
              {t(
                'auth.policy.requireSpecialCharDesc',
                'Require at least one special character (!@#$%...)'
              )}
            </span>
          </label>
          <label className="switch">
            <input
              type="checkbox"
              checked={passwordPolicy?.requireSpecialChar ?? false}
              onChange={e =>
                onUpdatePolicy({
                  requireSpecialChar: e.target.checked,
                })
              }
              disabled={isPending}
            />
            <span className="slider"></span>
          </label>
        </div>
      </div>
    </div>
  );
};
