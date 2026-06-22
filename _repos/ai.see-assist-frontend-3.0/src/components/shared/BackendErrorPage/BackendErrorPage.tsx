import React, { useEffect } from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import './BackendErrorPage.css';

export type BackendErrorType =
  | 'network'
  | 'service_unavailable'
  | 'internal_server_error'
  | 'bad_gateway'
  | 'websocket'
  | 'timeout'
  | 'unknown'
  | 'none';

interface BackendErrorPageProps {
  errorType: BackendErrorType;
  onRetry: () => Promise<boolean>;
}

const RETRY_INTERVAL = 5000; // 5 seconds

const BackendErrorPage: React.FC<BackendErrorPageProps> = ({
  errorType,
  onRetry,
}) => {
  const { t } = useTranslation();

  useEffect(() => {
    const attemptReconnect = async () => {
      console.log('Attempting to reconnect...');
      try {
        const success = await onRetry();
        if (success) {
          console.log('Reconnection successful, reloading...');
          window.location.reload();
        } else {
          console.log('Reconnection failed, will retry...');
        }
      } catch (error) {
        console.error('Reconnection attempt failed:', error);
      }
    };

    // Start retrying immediately
    attemptReconnect();

    // Set up interval for auto-retry
    const intervalId = setInterval(attemptReconnect, RETRY_INTERVAL);

    // Cleanup interval on unmount
    return () => clearInterval(intervalId);
  }, [onRetry]);

  return (
    <div className="backend-error-container">
      <div className="backend-error-content">
        <AlertTriangle className="backend-error-icon" size={64} />
        <h1>{t(`backendError.${errorType}.title`)}</h1>
        <p>{t(`backendError.${errorType}.description`)}</p>
        <div className="backend-error-technical">
          <code>{t(`backendError.${errorType}.technicalDetail`)}</code>
        </div>

        <div className="backend-error-reconnecting">
          <RefreshCw className="spinning" size={20} />
          <span>{t('backendError.reconnecting')}</span>
        </div>

        <p className="backend-error-guidance">{t('backendError.guidance')}</p>
      </div>
    </div>
  );
};

export default BackendErrorPage;
