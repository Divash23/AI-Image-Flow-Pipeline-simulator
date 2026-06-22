import React, { useState, useEffect, useCallback } from 'react';
import { AlertTriangle, X } from 'lucide-react';
import { DataRetentionService } from '../../../services/dataRetentionService';
import { useSocket } from '../../../hooks/useSocket';
import './StorageBanner.css';
import { useTranslation } from 'react-i18next';

export const StorageBanner: React.FC = () => {
  const { t } = useTranslation();
  const [isVisible, setIsVisible] = useState(false);
  const [message, setMessage] = useState('');
  const [isDismissed, setIsDismissed] = useState(false);
  const { subscribe } = useSocket();

  const checkStorageStatus = useCallback(async () => {
    try {
      const response = await DataRetentionService.getConfig();
      const liSizeGb = response.currentSizeGb;
      const maxSizeGb = response.config.maxStorageSizeGb;
      const volumeUsedGb = response.volumeUsedGb;
      const nonLiUsedGb = Math.max(0, volumeUsedGb - liSizeGb);
      const volumeExceedsLimit = volumeUsedGb > maxSizeGb;
      const canReachLimitByClearingLi = nonLiUsedGb <= maxSizeGb;
      const liExceedsLimit = liSizeGb >= maxSizeGb;

      let msg: string | null = null;

      if (volumeExceedsLimit && !canReachLimitByClearingLi) {
        // Case A: non-LI data alone exceeds the limit — clearing LI images won't help
        msg = t('storage.warning.nonLiExceeds', {
          volumeUsedGb: volumeUsedGb.toFixed(1),
          maxSizeGb,
          nonLiUsedGb: nonLiUsedGb.toFixed(1),
        });
      } else if (volumeExceedsLimit && canReachLimitByClearingLi) {
        // Case B: LI images are contributing to the overflow
        msg = response.config.autoCleanup
          ? t('storage.warning.autoCleanup', {
              volumeUsedGb: volumeUsedGb.toFixed(1),
              maxSizeGb,
              liSizeGb: liSizeGb.toFixed(1),
            })
          : t('storage.warning.manualCleanup', {
              volumeUsedGb: volumeUsedGb.toFixed(1),
              maxSizeGb,
              liSizeGb: liSizeGb.toFixed(1),
            });
      } else if (liExceedsLimit) {
        // Existing case: LI images alone exceed the configured limit
        msg = response.config.autoCleanup
          ? t('storage.warning.limitAutoCleanup', {
              liSizeGb: liSizeGb.toFixed(1),
              volumeTotalGb: response.volumeTotalGb.toFixed(1),
            })
          : t('storage.warning.limitManualCleanup', {
              liSizeGb: liSizeGb.toFixed(1),
              maxSizeGb,
            });
      }

      if (msg) {
        setMessage(msg);
        setIsVisible(true);
        setIsDismissed(false);
      } else {
        setIsVisible(false);
      }
    } catch {
      // Silently ignore — banner is best-effort
    }
  }, [t]);

  useEffect(() => {
    checkStorageStatus();
  }, [checkStorageStatus]);

  useEffect(() => {
    const unsubscribe = subscribe([
      {
        event: 'storage:notification',
        handler: (data: { message: string }) => {
          setMessage(data.message);
          setIsVisible(true);
          setIsDismissed(false);
        },
      },
    ]);

    return () => {
      unsubscribe();
    };
  }, [subscribe]);

  if (!isVisible || isDismissed) {
    return null;
  }

  return (
    <div className="storage-banner">
      <AlertTriangle size={16} className="storage-banner-icon" />
      <span className="storage-banner-message">{message}</span>
      <button
        className="storage-banner-dismiss"
        onClick={() => setIsDismissed(true)}
        aria-label={t('storage.dismiss')}
      >
        <X size={14} />
      </button>
    </div>
  );
};
