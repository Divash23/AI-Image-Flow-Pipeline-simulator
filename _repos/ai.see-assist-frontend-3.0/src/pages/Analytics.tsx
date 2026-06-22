import React from 'react';
import './Analytics.css';
import { Header } from '../components/header/Header';
import { useConfigStore } from '../store/configStore';
import { useTranslation } from 'react-i18next';

const Analytics: React.FC = () => {
  const { getConfigValue } = useConfigStore();
  const { t } = useTranslation();

  const grafanaBaseUrl =
    (getConfigValue('GRAFANA_URL') as string | undefined) ||
    `http://${window.location.hostname}:3000`;

  const dashboardUrl = `${grafanaBaseUrl}/d/aisee-analytics?orgId=1&refresh=30s&kiosk`;

  return (
    <div className="analytics-wrapper">
      <div className="hmi-header">
        <Header />
      </div>
      <div className="analytics-iframe-container">
        <iframe
          src={dashboardUrl}
          className="analytics-iframe"
          title={t('analytics.title', 'Analytics')}
          frameBorder="0"
          allowFullScreen
        />
      </div>
    </div>
  );
};

export default Analytics;
