import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import ThumbnailGridHeader from '../shared/ThumbnailGridHeader/ThumbnailGridHeader';
import { ComponentParametersBar } from '../shared/ComponentParametersBar/ComponentParametersBar';
import AnimatedAiSeeLogo from '../AnimatedAiSeeLogo/AnimatedAiSeeLogo';
import AirbusLogo from '../../assets/icons/AirbusLogo';
import { useTheme } from '../../providers/ThemeProvider';
import './Header.css';

interface HeaderProps {}

const CUSTOMER_LOGO_PATH = '/customerLogos/logo.png';
const DARK_LOGO_PATH = '/customerLogos/logo-dark.png';

export const Header: React.FC<HeaderProps> = () => {
  const { t } = useTranslation();
  const { theme } = useTheme();
  const lightLogoPath = CUSTOMER_LOGO_PATH;
  const darkLogoPath = DARK_LOGO_PATH;
  const preferredLogoPath = theme === 'dark' ? darkLogoPath : lightLogoPath;
  const [logoPath, setLogoPath] = useState(preferredLogoPath);
  const [useFallbackLogo, setUseFallbackLogo] = useState(false);

  useEffect(() => {
    setLogoPath(preferredLogoPath);
    setUseFallbackLogo(false);
  }, [preferredLogoPath]);

  const handleLogoError = () => {
    if (theme === 'dark' && logoPath === darkLogoPath) {
      setLogoPath(lightLogoPath);
      return;
    }

    setUseFallbackLogo(true);
  };

  return (
    <div className="header-wrapper">
      <div className="header-left">
        <Link
          to="/"
          className="logos"
          aria-label={t('header.goHome', 'Go to home')}
        >
          <div className="customer-logo">
            {useFallbackLogo ? (
              <AirbusLogo />
            ) : (
              <img
                src={logoPath}
                alt={t('header.customerLogo')}
                onError={handleLogoError}
              />
            )}
          </div>
          <div className="aisee-logo animate-slide-in stagger-1">
            <AnimatedAiSeeLogo width={120} height={26} />
          </div>
        </Link>
        <ComponentParametersBar />
      </div>
      <ThumbnailGridHeader />
    </div>
  );
};
