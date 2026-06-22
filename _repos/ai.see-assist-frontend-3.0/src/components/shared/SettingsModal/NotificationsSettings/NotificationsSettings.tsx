import React from 'react';
import { Bell } from 'lucide-react';
import { SettingsMenuItem } from '../types';
import './NotificationsSettings.css';
import { useTranslation } from 'react-i18next';

interface NotificationsSettingsProps {
  onSettingChange: (id: string, value: string | number | boolean) => void;
  isPresetMode: boolean;
  settings: {
    soundEnabled: boolean;
    visualEnabled: boolean;
    notificationDuration: number;
  };
}

export const NotificationsSettings: React.FC<NotificationsSettingsProps> = ({
  onSettingChange,
  isPresetMode,
  settings,
}) => {
  const { t } = useTranslation();

  return (
    <div className="notifications-settings">
      <div className="settings-section">
        <h3>{t('settings.notificationSettings.alertSettings')}</h3>
        <div className="setting-item">
          <div className="setting-item-content">
            <div className="setting-item-title">
              {t('settings.notificationSettings.soundAlerts')}
            </div>
            <div className="setting-item-description">
              {t('settings.notificationSettings.soundAlertsDescription')}
            </div>
          </div>
          <label className={`switch ${isPresetMode ? 'disabled' : ''}`}>
            <input
              type="checkbox"
              checked={settings.soundEnabled}
              onChange={e => onSettingChange('soundEnabled', e.target.checked)}
              disabled={isPresetMode}
            />
            <span className="slider"></span>
          </label>
        </div>
        <div className="setting-item">
          <div className="setting-item-content">
            <div className="setting-item-title">
              {t('settings.notificationSettings.visualAlerts')}
            </div>
            <div className="setting-item-description">
              {t('settings.notificationSettings.visualAlertsDescription')}
            </div>
          </div>
          <label className={`switch ${isPresetMode ? 'disabled' : ''}`}>
            <input
              type="checkbox"
              checked={settings.visualEnabled}
              onChange={e => onSettingChange('visualEnabled', e.target.checked)}
              disabled={isPresetMode}
            />
            <span className="slider"></span>
          </label>
        </div>
        <div className="setting-item">
          <div className="setting-item-content">
            <div className="setting-item-title">
              {t('settings.notificationSettings.notificationDuration')}
            </div>
            <div className="setting-item-description">
              {t(
                'settings.notificationSettings.notificationDurationDescription'
              )}
            </div>
          </div>
          <input
            type="number"
            value={settings.notificationDuration}
            onChange={e =>
              onSettingChange('notificationDuration', parseInt(e.target.value))
            }
            min={1}
            max={30}
            className={`number-control ${isPresetMode ? 'disabled' : ''}`}
            disabled={isPresetMode}
          />
        </div>
      </div>
    </div>
  );
};

export const notificationsMenuItem: SettingsMenuItem = {
  id: 'notifications',
  title: 'Notifications',
  icon: Bell,
  description: 'Configure notification preferences',
  content: {
    sections: [
      {
        title: 'Alert Settings',
        items: [
          {
            title: 'Sound Alerts',
            description: 'Enable sound notifications for important events',
            type: 'toggle',
            value: true,
          },
          {
            title: 'Visual Alerts',
            description: 'Show visual notifications on screen',
            type: 'toggle',
            value: true,
          },
          {
            title: 'Notification Duration',
            description: 'How long notifications remain visible (seconds)',
            type: 'number',
            value: 5,
            min: 1,
            max: 30,
          },
        ],
      },
    ],
  },
};
