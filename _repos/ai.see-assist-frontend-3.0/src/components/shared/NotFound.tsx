import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import './NotFound.css';

const NotFound: React.FC = () => {
  const { t } = useTranslation();

  return (
    <div className="not-found-container">
      <div className="not-found-content">
        <h1>{t('notFound.title')}</h1>
        <h2>{t('notFound.subtitle')}</h2>
        <p>{t('notFound.message')}</p>
        <Link to="/" className="back-link">
          <ArrowLeft size={16} />
          {t('notFound.backToHome')}
        </Link>
      </div>
    </div>
  );
};

export default NotFound;
