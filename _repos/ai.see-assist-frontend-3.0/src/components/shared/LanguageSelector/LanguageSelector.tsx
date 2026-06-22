import React from 'react';
import { useTranslation } from 'react-i18next';
import { useLanguage } from '../../../i18n/LanguageProvider';
import './LanguageSelector.css';

interface LanguageSelectorProps {
  className?: string;
}

const LanguageSelector: React.FC<LanguageSelectorProps> = ({
  className = '',
}) => {
  const { t } = useTranslation();
  const { currentLanguage, changeLanguage, availableLanguages } = useLanguage();

  return (
    <div className={`language-selector ${className}`}>
      {availableLanguages.map(language => (
        <button
          key={language.code}
          className={`language-button ${currentLanguage === language.code ? 'active' : ''}`}
          onClick={() => changeLanguage(language.code)}
          aria-label={t('auth.accessibility.switchToLanguage', {
            language: language.name,
          })}
        >
          {language.code.toUpperCase()}
        </button>
      ))}
    </div>
  );
};

export default LanguageSelector;
