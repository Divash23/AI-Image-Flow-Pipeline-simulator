import React, { createContext, useContext, useState, useEffect } from 'react';
import i18n from './config';
import { useConfigStore } from '../store/configStore';

interface LanguageContextType {
  currentLanguage: string;
  changeLanguage: (lang: string) => void;
  availableLanguages: { code: string; name: string }[];
}

const LanguageContext = createContext<LanguageContextType>({
  currentLanguage: 'en',
  changeLanguage: () => {},
  availableLanguages: [
    { code: 'en', name: 'English' },
    { code: 'de', name: 'Deutsch' },
  ],
});

export const useLanguage = () => useContext(LanguageContext);

export const LanguageProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const { getConfigValue, fetchConfig } = useConfigStore();
  const [currentLanguage, setCurrentLanguage] = useState('en');

  const availableLanguages = [
    { code: 'en', name: 'English' },
    { code: 'de', name: 'Deutsch' },
  ];

  useEffect(() => {
    // Force fetch the config to ensure we have the latest values
    const loadConfig = async () => {
      await fetchConfig();

      // Check if multi-language feature is enabled
      const isMultiLanguageEnabled =
        getConfigValue('VITE_FEATURE_MULTI_LANGUAGE') === 'true';

      // If multi-language is disabled, always use English regardless of localStorage
      if (!isMultiLanguageEnabled) {
        setCurrentLanguage('en');
        i18n.changeLanguage('en');
        console.log('Multi-language disabled, forcing English');
        return;
      }

      // First check if there's a stored language preference in localStorage
      const storedLang = localStorage.getItem('i18nextLng');
      if (storedLang && ['en', 'de'].includes(storedLang)) {
        setCurrentLanguage(storedLang);
        i18n.changeLanguage(storedLang);
        console.log('Language set from localStorage to:', storedLang);
        return; // Exit early if we found a valid language in localStorage
      }

      // If no localStorage preference, check config
      const configLang = getConfigValue('VITE_DEFAULT_LANGUAGE') as string;
      console.log('Config language from store:', configLang);

      if (configLang && ['en', 'de'].includes(configLang)) {
        setCurrentLanguage(configLang);
        i18n.changeLanguage(configLang);
        // Also save to localStorage for future visits
        localStorage.setItem('i18nextLng', configLang);
        console.log('Language set from config to:', configLang);
      }
    };

    loadConfig();
  }, [fetchConfig, getConfigValue]);

  const changeLanguage = (lang: string) => {
    i18n.changeLanguage(lang);
    setCurrentLanguage(lang);
    localStorage.setItem('i18nextLng', lang);
    console.log('Language manually changed to:', lang);
  };

  return (
    <LanguageContext.Provider
      value={{
        currentLanguage,
        changeLanguage,
        availableLanguages,
      }}
    >
      {children}
    </LanguageContext.Provider>
  );
};
