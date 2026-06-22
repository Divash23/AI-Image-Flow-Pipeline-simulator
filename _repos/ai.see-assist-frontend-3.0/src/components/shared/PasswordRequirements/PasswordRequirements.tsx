import React from 'react';
import { useTranslation } from 'react-i18next';
import { Check, X } from 'lucide-react';
import { PasswordValidationResult } from '../../../hooks/usePasswordValidation';
import './PasswordRequirements.css';

interface PasswordRequirementsProps {
  validation: PasswordValidationResult;
  showOnlyUnmet?: boolean;
}

export const PasswordRequirements: React.FC<PasswordRequirementsProps> = ({
  validation,
  showOnlyUnmet = false,
}) => {
  const { t } = useTranslation();
  const { checks } = validation;

  const requirements = [
    checks.minLength,
    checks.uppercase,
    checks.lowercase,
    checks.digit,
    checks.specialChar,
  ].filter((check): check is NonNullable<typeof check> => check !== null);

  if (requirements.length === 0) {
    return null;
  }

  const displayRequirements = showOnlyUnmet
    ? requirements.filter(r => !r.met)
    : requirements;

  if (displayRequirements.length === 0) {
    return null;
  }

  return (
    <div className="password-requirements">
      <span className="password-requirements-title">
        {t('auth.policy.passwordTitle')}:
      </span>
      <ul className="password-requirements-list">
        {displayRequirements.map((req, index) => (
          <li
            key={index}
            className={`password-requirement ${req.met ? 'met' : 'unmet'}`}
          >
            {req.met ? (
              <Check size={14} className="requirement-icon met" />
            ) : (
              <X size={14} className="requirement-icon unmet" />
            )}
            <span>{req.message}</span>
          </li>
        ))}
      </ul>
    </div>
  );
};
