import React from 'react';
import { Globe } from 'lucide-react';
import { SettingsMenuItem } from '../types';
import { useLanguage } from '../../../../i18n/LanguageProvider';
import { useTranslation } from 'react-i18next';
import './LanguageSettings.css';

interface LanguageSettingsProps {
  onSettingChange: (id: string, value: string | number | boolean) => void;
  isPresetMode?: boolean;
  settings?: Record<string, string>;
}

interface LanguageOptionProps {
  code: string;
  name: string;
  nativeName: string;
  description: string;
  flag: string;
  isActive: boolean;
  onClick: () => void;
}

const LanguageOption: React.FC<LanguageOptionProps> = ({
  name,
  nativeName,
  description,
  flag,
  isActive,
  onClick,
}) => {
  return (
    <div
      className={`language-card ${isActive ? 'active' : ''}`}
      onClick={onClick}
      role="button"
      aria-pressed={isActive}
    >
      <div className="language-flag">{flag}</div>
      <div className="language-name">{name}</div>
      <div className="language-native">{nativeName}</div>
      <div className="language-description">{description}</div>
    </div>
  );
};

const LanguageSettings: React.FC<LanguageSettingsProps> = () => {
  const { t } = useTranslation();
  const { currentLanguage, changeLanguage } = useLanguage();

  const languageDetails = [
    {
      code: 'en',
      name: 'English',
      nativeName: 'English',
      description: t('settings.modal.language.englishDescription'),
      flag: '🇬🇧',
    },
    {
      code: 'de',
      name: 'German',
      nativeName: 'Deutsch',
      description: t('settings.modal.language.germanDescription'),
      flag: '🇩🇪',
    },
  ];

  const handleLanguageChange = (languageCode: string) => {
    changeLanguage(languageCode);
  };

  const activeLanguage = languageDetails.find(
    lang => lang.code === currentLanguage
  );

  return (
    <div className="language-settings">
      <div className="settings-section">
        <h3>{t('settings.modal.language.title')}</h3>
        <p>{t('settings.modal.language.subtitle')}</p>

        <div className="current-language">
          <p>
            {t('settings.modal.language.currentLanguage')}:{' '}
            <strong>{activeLanguage?.name || 'English'}</strong>
          </p>
        </div>

        <div className="language-options">
          {languageDetails.map(lang => (
            <LanguageOption
              key={lang.code}
              code={lang.code}
              name={lang.name}
              nativeName={lang.nativeName}
              description={lang.description}
              flag={lang.flag}
              isActive={currentLanguage === lang.code}
              onClick={() => handleLanguageChange(lang.code)}
            />
          ))}
        </div>

        <div className="language-info">
          <p>
            <strong>{t('settings.modal.language.note')}:</strong>{' '}
            {t('settings.modal.language.noteText')}
          </p>
        </div>
      </div>
    </div>
  );
};

export const languageMenuItem: SettingsMenuItem = {
  id: 'language',
  title: 'Language',
  icon: Globe,
  description: 'Configure application language settings',
  content: {
    sections: [],
  },
};

export default LanguageSettings;
