import React, { useEffect, useState, useMemo, useCallback } from 'react';
// CAMERA SETTINGS REMOVED - Commented out Camera and Save icons (only used for camera)
import {
  X,
  LogOut,
  Sun,
  Moon,
  BarChart2,
  // Settings,
  // Lock
} from 'lucide-react';
import { useNavigate, useLocation } from 'react-router-dom';
// import { Camera, Save } from 'lucide-react';
import { useTranslation } from 'react-i18next';
// CAMERA SETTINGS REMOVED - Commented out unused MUI imports
// import {
//   FormControl,
//   InputLabel,
//   MenuItem,
//   Select,
//   SelectChangeEvent,
//   CircularProgress,
//   Button,
//   Snackbar,
//   Alert,
// } from '@mui/material';
// import { useQuery, useMutation } from '@tanstack/react-query';
import { SettingsMenuItem } from './types';
import {
  NetworkSettings,
  networkMenuItem as baseNetworkMenuItem,
} from './NetworkSettings/NetworkSettings';
import {
  StorageSettings,
  storageMenuItem as baseStorageMenuItem,
} from './StorageSettings/StorageSettings';
import {
  RuleEngineSettings,
  ruleEngineMenuItem as baseRuleEngineMenuItem,
} from './RuleEngineSettings/RuleEngineSettings';
import LanguageSettings, {
  languageMenuItem as baseLanguageMenuItem,
} from './LanguageSettings/LanguageSettings';
import UserManagement, {
  userManagementMenuItem,
} from './UserManagement/UserManagement';
import {
  RecipeSettings,
  recipeMenuItem as baseRecipeMenuItem,
} from './RecipeSettings/RecipeSettings';
import {
  EvaluationProfileSettings,
  evaluationProfileMenuItem as baseEvaluationProfileMenuItem,
} from './EvaluationProfileSettings/EvaluationProfileSettings';
import {
  InspectionSensitivity,
  inspectionSensitivityMenuItem as baseInspectionSensitivityMenuItem,
} from './InspectionSensitivity/InspectionSensitivity';
import {
  PlcDiagnosticsSettings,
  plcDiagnosticsMenuItem,
} from './PlcDiagnosticsSettings/PlcDiagnosticsSettings';
import {
  DataExportSettings,
  dataExportMenuItem,
} from './DataExportSettings/DataExportSettings';
import {
  TenantConfigSettings,
  tenantConfigMenuItem,
} from './TenantConfig/TenantConfigSettings';
import { ComponentParametersSettings } from './ComponentParametersSettings/ComponentParametersSettings';
import './SettingsModal.css';
import { useTheme } from '../../../providers/ThemeProvider';
import { useNetworkStatus } from '../../../hooks/useNetworkStatus';
import { useDefaultConfig } from '../../../queries/config.query';
import { useAuthStore } from '../../../store/authStore';
import { useFeatureFlagsStore } from '../../../store/featureFlagsStore';
import { useConfigStore } from '../../../store/configStore';
import { authService } from '../../../services/authService';
// CAMERA SETTINGS REMOVED - Commented out camera service imports
// import {
//   CameraSettings,
//   getCameraIds,
//   getCameraSettingsById,
//   updateCameraSettingsById,
// } from '../../../services/cameraService';

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialTab?: string;
}

// CAMERA SETTINGS REMOVED - Commented out TeslaToggleProps interface
// interface TeslaToggleProps {
//   value: boolean;
//   onChange: (value: boolean) => void;
//   disabled?: boolean;
// }

const aiseeInsightsMenuItem: SettingsMenuItem = {
  id: 'productionInsights',
  title: 'AI.SEE Insights',
  icon: BarChart2,
  description: 'View AI.SEE analytics and statistics',
  content: { sections: [] },
};

const SettingsModal: React.FC<SettingsModalProps> = ({
  isOpen,
  onClose,
  initialTab,
}) => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const location = useLocation();
  const isOnAnalyticsPage = location.pathname === '/analytics';
  const { data: config } = useDefaultConfig();
  const { user, logout } = useAuthStore();
  const { isFeatureEnabled } = useFeatureFlagsStore();
  const { theme, toggleTheme } = useTheme();
  const { getConfigValue } = useConfigStore();

  const contractStatus = useMemo(() => {
    const contractType = getConfigValue('VITE_SERVICE_CONTRACT') as string;
    const expiryDate = getConfigValue(
      'VITE_SERVICE_CONTRACT_EXPIRY_DATE'
    ) as string;
    if (expiryDate) {
      const expiry = new Date(expiryDate);
      if (expiry < new Date()) {
        return 'expired';
      }
    }
    return contractType || 'gold';
  }, [getConfigValue]);

  const handleLogout = useCallback(async () => {
    try {
      await authService.logout();
    } catch {
      // Best effort — redirect regardless
    }
    logout();
    onClose();
    // ProtectedRoute handles redirect to /login when token is null
  }, [logout, onClose]);
  // CAMERA SETTINGS REMOVED - Changed default from 'camera' to 'network'
  const [selectedMenuItem, setSelectedMenuItem] = useState(
    initialTab || 'network'
  );
  // CAMERA SETTINGS REMOVED - Commented out camera state and queries
  // const [cameraSettings, setCameraSettings] = useState<
  //   CameraSettings | undefined
  // >(undefined);
  // const [selectedCamera, setSelectedCamera] = useState('0');
  // const [availableCameraIds, setAvailableCameraIds] = useState<string[]>([]);
  // const { data: cameraIdsData, isLoading: isLoadingCameraIds } = useQuery({
  //   queryKey: ['cameraIds'],
  //   queryFn: getCameraIds,
  //   enabled: isOpen && selectedMenuItem === 'camera',
  // });
  // const { isLoading: isLoadingCameraSettings, refetch: refetchCameraSettings } =
  //   useQuery({
  //     queryKey: ['cameraSettings', selectedCamera],
  //     queryFn: async () => {
  //       const data = await getCameraSettingsById(selectedCamera);
  //       setCameraSettings(data);
  //       return data;
  //     },
  //     enabled: isOpen && selectedMenuItem === 'camera' && selectedCamera !== '',
  //   });
  // useEffect(() => {
  //   if (
  //     cameraIdsData &&
  //     Array.isArray(cameraIdsData) &&
  //     cameraIdsData.length > 0
  //   ) {
  //     setAvailableCameraIds(cameraIdsData);
  //     if (!cameraIdsData.includes(selectedCamera)) {
  //       setSelectedCamera(cameraIdsData[0]);
  //     }
  //   }
  // }, [cameraIdsData, selectedCamera]);

  const [networkSettings, setNetworkSettings] = useState({
    autoReconnect: true,
    connectionType: 'Ethernet',
  });

  const [storageSettings, setStorageSettings] = useState({
    retentionDays: 30,
    autoCleanup: true,
    storageLimit: 100,
    compressImages: true,
  });

  // CAMERA SETTINGS REMOVED - Commented out save success/error state (only used for camera)
  // const [saveSuccess, setSaveSuccess] = useState(false);
  // const [saveError, setSaveError] = useState<string | null>(null);

  const handleSettingChange = (
    id: string,
    value: string | number | boolean
  ) => {
    // CAMERA SETTINGS REMOVED - Commented out camera settings handling
    // if (cameraSettings && id in cameraSettings) {
    //   setCameraSettings(prev => {
    //     if (!prev) {
    //       return prev;
    //     }
    //     const newSettings = { ...prev, [id]: value };
    //     console.log(`Changing setting ${id} to:`, value);
    //     console.log('Updated camera settings:', newSettings);
    //     return newSettings;
    //   });
    // }
    // Handle network settings
    if (id in networkSettings) {
      setNetworkSettings(prev => ({
        ...prev,
        [id]: value,
      }));
    }
    // Handle storage settings
    else if (id in storageSettings) {
      setStorageSettings(prev => ({
        ...prev,
        [id]: value,
      }));
    }
  };

  // CAMERA SETTINGS REMOVED - Commented out TeslaToggle component (only used for camera)
  // const TeslaToggle: React.FC<TeslaToggleProps> = ({
  //   value,
  //   onChange,
  //   disabled = false,
  // }) => {
  //   console.log('TeslaToggle value:', value);
  //   return (
  //     <div className={`tesla-toggle ${disabled ? 'disabled' : ''}`}>
  //       <div className="tesla-toggle-options">
  //         <button
  //           className={`tesla-option ${!value ? 'active' : ''}`}
  //           data-value="preset"
  //           onClick={() => {
  //             if (!disabled) {
  //               console.log('TeslaToggle clicked preset mode (false)');
  //               onChange(false);
  //             }
  //           }}
  //           disabled={disabled}
  //         >
  //           <Camera size={20} />
  //           {t('settings.modal.camera.mode.presetMode')}
  //         </button>
  //         <button
  //           className={`tesla-option ${value ? 'active' : ''}`}
  //           data-value="manual"
  //           onClick={() => {
  //             if (!disabled) {
  //               console.log('TeslaToggle clicked manual mode (true)');
  //               onChange(true);
  //             }
  //           }}
  //           disabled={disabled}
  //         >
  //           <Settings size={20} />
  //           {t('settings.modal.camera.mode.manualMode')}
  //         </button>
  //         <div className="tesla-selector"></div>
  //       </div>
  //     </div>
  //   );
  // };

  // Create menu items array (language is added conditionally in useMemo below)
  const baseMenuItems: SettingsMenuItem[] = [
    // CAMERA SETTINGS REMOVED - Commented out camera menu item
    // {
    //   id: 'camera',
    //   title: t('settings.modal.camera.title'),
    //   icon: Camera,
    //   description: t('settings.modal.camera.description'),
    //   content: {
    //     sections: [
    //       // ... all camera sections commented out
    //     ],
    //   },
    // },
    // Rule engine menu item is added conditionally later
    {
      ...baseNetworkMenuItem,
      title: t('settings.modal.network.title'),
      description: t('settings.modal.network.description'),
    },
    {
      ...baseStorageMenuItem,
      title: t('settings.modal.storage.title'),
      description: t('settings.modal.storage.description'),
    },
  ];

  // Create the final menu items array, conditionally including the rule engine, language, and users items
  const settingsMenuItems = useMemo(() => {
    const items: SettingsMenuItem[] = [];

    // Only include rule engine menu item if not disabled in config
    if (config?.VITE_DISABLE_RULE_ENGINE !== 'true') {
      items.push({
        ...baseRuleEngineMenuItem,
        title: t('settings.modal.ruleEngine.title'),
        description: t('settings.modal.ruleEngine.description'),
      });
    }

    // Add base menu items (network, storage)
    items.push(...baseMenuItems);

    // Add language settings only if multi-language feature is enabled
    // When auth is enabled, only admins can access language settings
    // When auth is disabled, language settings are available to all users
    const isMultiLanguageEnabled =
      config?.VITE_FEATURE_MULTI_LANGUAGE === 'true';
    const isAuthEnabled = isFeatureEnabled('assist.authentication');
    const canAccessLanguageSettings =
      isMultiLanguageEnabled && (!isAuthEnabled || user?.role === 'admin');

    if (canAccessLanguageSettings) {
      items.push({
        ...baseLanguageMenuItem,
        title: t('settings.modal.language.title'),
        description: t('settings.modal.language.description'),
      });
    }

    // Add users tab for admins when auth is enabled
    if (isAuthEnabled && user?.role === 'admin') {
      items.push({
        ...userManagementMenuItem,
        title: t('auth.users.title', 'Users'),
        description: t('auth.users.description', 'Manage user accounts'),
      });
    }

    // Add recipes tab - visible to all when auth disabled, or admins when auth enabled
    const canAccessRecipes = !isAuthEnabled || user?.role === 'admin';
    if (canAccessRecipes) {
      items.push({
        ...baseRecipeMenuItem,
        title: t('settings.recipe.title', 'Recipes'),
        description: t(
          'settings.recipe.description',
          'Manage inspection recipes'
        ),
      });
      items.push({
        ...baseEvaluationProfileMenuItem,
        title: t('settings.evalProfile.title', 'Evaluation Profiles'),
        description: t(
          'settings.evalProfile.description',
          'Manage AI evaluation rules'
        ),
      });
    }

    // Add inspection sensitivity tab - only for admins when dynamicThresholds is enabled
    const canAccessInspectionSensitivity =
      isFeatureEnabled('assist.dynamicThresholds') &&
      (!isAuthEnabled || user?.role === 'admin');
    if (canAccessInspectionSensitivity) {
      items.push({
        ...baseInspectionSensitivityMenuItem,
        title: t('settings.threshold.title', 'Inspection Sensitivity'),
        description: t(
          'settings.threshold.description',
          'Configure defect detection thresholds'
        ),
      });
    }

    // AI.SEE Insights — only when analytics UI is enabled and not already on analytics page
    if (isFeatureEnabled('assist.analytics.ui') && !isOnAnalyticsPage) {
      items.push({
        ...aiseeInsightsMenuItem,
        title: t('statusbar.aiseeInsights', 'AI.SEE Insights'),
        description: t(
          'statusbar.aiseeInsightsDescription',
          'View AI.SEE analytics and statistics'
        ),
      });
    }

    // Add PLC Diagnostics tab - only for admins when plcDiagnostics is enabled
    const canAccessPlcDiagnostics =
      isFeatureEnabled('assist.plcDiagnostics') &&
      (!isAuthEnabled || user?.role === 'admin');
    if (canAccessPlcDiagnostics) {
      items.push({
        ...plcDiagnosticsMenuItem,
        title: t('settings.modal.plcDiagnostics.title', 'PLC Diagnostics'),
        description: t(
          'settings.modal.plcDiagnostics.description',
          'PLC Diagnostics & I/O Control Panel'
        ),
      });
    }

    // Add Component Parameters tab - admin only when feature is enabled
    if (
      isFeatureEnabled('assist.componentParameters') &&
      (!isAuthEnabled || user?.role === 'admin')
    ) {
      items.push({
        id: 'componentParameters',
        title: t('settings.componentParameters.title', 'Component Parameters'),
        description: t(
          'settings.componentParameters.description',
          'Configure operator input fields for component labeling'
        ),
        icon: plcDiagnosticsMenuItem.icon,
        content: { sections: [] },
      });
    }

    // Add Data Export tab - visible to all when auth disabled, or admins when auth enabled
    const canAccessDataExport = !isAuthEnabled || user?.role === 'admin';
    if (canAccessDataExport) {
      items.push({
        ...dataExportMenuItem,
        title: t('settings.dataExport.title', 'Data Export'),
        description: t(
          'settings.dataExport.description',
          'Export inspection results to Excel'
        ),
      });
    }

    // Add Tenant Config tab - admin-only when auth is enabled
    const canAccessTenantConfig = !isAuthEnabled || user?.role === 'admin';
    if (canAccessTenantConfig) {
      items.push({
        ...tenantConfigMenuItem,
        title: t('settings.tenantConfig.title', 'Tenant Config'),
        description: t(
          'settings.tenantConfig.description',
          'Configure tenant credentials and AI model selection'
        ),
      });
    }

    return items;
  }, [config, isFeatureEnabled, user, t, baseMenuItems, isOnAnalyticsPage]);

  // CAMERA SETTINGS REMOVED - Changed fallback from 'camera' to 'network'
  // If rule engine is disabled and it was the selected menu item, change to network
  useEffect(() => {
    if (
      config?.VITE_DISABLE_RULE_ENGINE === 'true' &&
      selectedMenuItem === 'ruleEngine'
    ) {
      setSelectedMenuItem('network');
    }
  }, [config, selectedMenuItem]);

  // If language settings become unavailable and it was selected, change to network
  useEffect(() => {
    const isMultiLanguageEnabled =
      config?.VITE_FEATURE_MULTI_LANGUAGE === 'true';
    const isAuthEnabled = isFeatureEnabled('assist.authentication');
    const canAccessLanguageSettings =
      isMultiLanguageEnabled && (!isAuthEnabled || user?.role === 'admin');

    if (!canAccessLanguageSettings && selectedMenuItem === 'language') {
      setSelectedMenuItem('network');
    }
  }, [config, isFeatureEnabled, user, selectedMenuItem]);

  // const renderSettingControl = (
  //   item: SettingsMenuItem['content']['sections'][0]['items'][0]
  // ) => {
  //   if (selectedMenuItem === 'network') {
  //     return (
  //       <NetworkSettings
  //         onSettingChange={handleSettingChange}
  //         isPresetMode={false}
  //         settings={networkSettings}
  //         networkStatus={networkStatus}
  //       />
  //     );
  //   }

  //   if (selectedMenuItem === 'storage') {
  //     return (
  //       <StorageSettings
  //         onSettingChange={handleSettingChange}
  //         isPresetMode={false}
  //       />
  //     );
  //   }

  //   if (selectedMenuItem === 'ruleEngine') {
  //     // Don't render rule engine settings if disabled in config
  //     if (config?.VITE_DISABLE_RULE_ENGINE === 'true') {
  //       return null;
  //     }
  //     return (
  //       <RuleEngineSettings
  //         onSettingChange={handleSettingChange}
  //         isPresetMode={false}
  //       />
  //     );
  //   }

  //   if (selectedMenuItem === 'language') {
  //     return (
  //       <LanguageSettings
  //         onSettingChange={handleSettingChange}
  //         isPresetMode={false}
  //       />
  //     );
  //   }

  //   // CAMERA SETTINGS REMOVED - Commented out camera preset check
  //   // const isDisabled =
  //   //   item.id && cameraSettings?.preset && item.id !== 'preset';
  //   const isDisabled = false;

  //   switch (item.type) {
  //     case 'toggle':
  //       return (
  //         <label className={`switch ${isDisabled ? 'disabled' : ''}`}>
  //           <input
  //             type="checkbox"
  //             checked={
  //               // CAMERA SETTINGS REMOVED - Removed camera settings check
  //               Boolean(item.value)
  //             }
  //             onChange={e => {
  //               if (item.id) {
  //                 console.log(
  //                   `Toggle changing ${item.id} to:`,
  //                   e.target.checked
  //                 );
  //                 handleSettingChange(item.id, e.target.checked);
  //               }
  //             }}
  //             disabled={!!isDisabled}
  //           />
  //           <span className="slider"></span>
  //         </label>
  //       );
  //     case 'number':
  //       return (
  //         <div
  //           className={`number-input-container ${isDisabled ? 'disabled' : ''}`}
  //         >
  //           <input
  //             type="number"
  //             value={
  //               // CAMERA SETTINGS REMOVED - Removed camera settings check
  //               Number(item.value)
  //             }
  //             min={item.min}
  //             max={item.max}
  //             step={item.step || 1}
  //             onChange={e =>
  //               item.id &&
  //               handleSettingChange(item.id, parseFloat(e.target.value))
  //             }
  //             disabled={
  //               // CAMERA SETTINGS REMOVED - Removed camera-specific disabled logic
  //               isDisabled
  //             }
  //             className="number-input"
  //           />
  //         </div>
  //       );
  //     case 'select':
  //       return (
  //         <select
  //           value={
  //             // CAMERA SETTINGS REMOVED - Removed camera settings check
  //             String(item.value)
  //           }
  //           onChange={e =>
  //             item.id && handleSettingChange(item.id, e.target.value)
  //           }
  //           className={`select-control ${isDisabled ? 'disabled' : ''}`}
  //           disabled={!!isDisabled}
  //         >
  //           {item.options?.map(option => (
  //             <option key={option} value={option}>
  //               {option}
  //             </option>
  //           ))}
  //         </select>
  //       );
  //     case 'custom':
  //       return item.render ? item.render() : null;
  //     default:
  //       return null;
  //   }
  // };

  // CAMERA SETTINGS REMOVED - Commented out renderSettingSection (only used for camera)
  // const renderSettingSection = (
  //   section: SettingsMenuItem['content']['sections'][0]
  // ) => {
  //   const isPresetMode =
  //     cameraSettings?.preset && selectedMenuItem === 'camera';
  //   const sectionDisabled =
  //     isPresetMode && section.title !== t('settings.modal.camera.mode.title');
  //   return (
  //     <div
  //       key={section.title}
  //       className={`setting-section ${sectionDisabled ? 'preset-disabled' : ''}`}
  //     >
  //       <div className="section-header">
  //         <h3>{section.title}</h3>
  //         {sectionDisabled && (
  //           <div className="preset-lock">
  //             <Lock size={14} />
  //           </div>
  //         )}
  //       </div>
  //       <div className="setting-items">
  //         {section.items.map(item => (
  //           <div key={item.title} className="setting-item">
  //             <div className="setting-item-text">
  //               <span className="setting-item-title">{item.title}</span>
  //               <span className="setting-item-description">
  //                 {item.description}
  //               </span>
  //             </div>
  //             <div className="setting-item-control">
  //               {renderSettingControl(item)}
  //             </div>
  //           </div>
  //         ))}
  //       </div>
  //     </div>
  //   );
  // };

  const { data: networkStatus, isPending: _isNetworkLoading } =
    useNetworkStatus({
      enabled: isOpen,
      refetchInterval: 5000,
    });

  if (!isOpen) {
    return null;
  }

  const handleOverlayClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (e.target === e.currentTarget) {
      onClose();
    }
  };

  const selectedItem = settingsMenuItems.find(
    item => item.id === selectedMenuItem
  );

  // CAMERA SETTINGS REMOVED - Commented out camera change handler
  // const handleCameraChange = (event: SelectChangeEvent) => {
  //   const newCameraId = event.target.value;
  //   setSelectedCamera(newCameraId);
  // };

  // CAMERA SETTINGS REMOVED - Commented out loading overlay
  // const loadingOverlay = isLoadingCameraSettings && (
  //   <div style={{...}}>
  //     <CircularProgress size={40} />
  //     <div>Loading camera settings...</div>
  //   </div>
  // );

  // CAMERA SETTINGS REMOVED - Commented out save mutation
  // const { mutate: saveCameraSettings, isPending: isSavingSettings } =
  //   useMutation({...});
  // const handleSaveSettings = () => {
  //   if (cameraSettings && selectedCamera) {
  //     saveCameraSettings();
  //   }
  // };

  // CAMERA SETTINGS REMOVED - Commented out snackbar handler (only used for camera)
  // const handleCloseSnackbar = () => {
  //   setSaveSuccess(false);
  //   setSaveError(null);
  // };

  return (
    <div className="settings-modal-overlay" onClick={handleOverlayClick}>
      <div className="settings-modal">
        <button className="close-button" onClick={onClose}>
          <X size={24} />
        </button>

        <div className="settings-content">
          <div className="settings-menu">
            <h2>{t('settings.title')}</h2>
            <div className="menu-items">
              {settingsMenuItems.map((menuItem, _index) => (
                <div
                  key={menuItem.id}
                  className={`menu-item ${selectedMenuItem === menuItem.id ? 'active' : ''}`}
                  onClick={() => setSelectedMenuItem(menuItem.id)}
                >
                  <div className="menu-item-icon">
                    <menuItem.icon size={24} />
                  </div>
                  <div className="menu-item-text">
                    <span className="menu-item-title">{menuItem.title}</span>
                    {/* <span className="menu-item-description">
                      {menuItem.description}
                    </span> */}
                  </div>
                </div>
              ))}
            </div>
            <div
              className={`settings-service-contract ${
                contractStatus === 'gold' ? 'gold' : 'expired'
              }`}
            >
              <span className="contract-label">
                {t('statusbar.serviceContract')}
              </span>
              <span className="contract-value">
                {contractStatus === 'gold'
                  ? t('statusbar.gold')
                  : t('statusbar.expired')}
              </span>
            </div>
            <div className="theme-toggle-section">
              <span className="theme-toggle-label">
                {t('settings.theme.label')}
              </span>
              <button
                className="theme-toggle-button"
                onClick={toggleTheme}
                title={
                  theme === 'light'
                    ? t('settings.theme.switchDark')
                    : t('settings.theme.switchLight')
                }
              >
                {theme === 'light' ? <Moon size={18} /> : <Sun size={18} />}
                <span>
                  {theme === 'light'
                    ? t('settings.theme.dark')
                    : t('settings.theme.light')}
                </span>
              </button>
            </div>
            {isFeatureEnabled('assist.authentication') && user && (
              <button
                onClick={handleLogout}
                className="logout-button"
                title={t('auth.logout.button', 'Log out')}
              >
                <LogOut size={20} />
                <span>{t('auth.logout.button', 'Logout')}</span>
              </button>
            )}
          </div>

          <div className="settings-detail">
            {selectedItem && (
              <>
                <h2>
                  {selectedMenuItem === 'network'
                    ? t('settings.network.connectivityTitle')
                    : selectedItem.title}
                </h2>
                {/* CAMERA SETTINGS REMOVED - Commented out camera save button */}
                {/* {selectedMenuItem === 'camera' && (
                  <div className="settings-actions">
                    <Button
                      variant="contained"
                      color="primary"
                      startIcon={<Save />}
                      onClick={handleSaveSettings}
                      disabled={isSavingSettings || !cameraSettings}
                    >
                      {isSavingSettings ? 'Saving...' : 'Save Settings'}
                    </Button>
                  </div>
                )} */}
                {selectedMenuItem === 'network' ? (
                  <NetworkSettings
                    onSettingChange={handleSettingChange}
                    isPresetMode={false}
                    settings={networkSettings}
                    networkStatus={networkStatus}
                  />
                ) : selectedMenuItem === 'storage' ? (
                  <StorageSettings
                    onSettingChange={handleSettingChange}
                    isPresetMode={false}
                  />
                ) : selectedMenuItem === 'ruleEngine' &&
                  config?.VITE_DISABLE_RULE_ENGINE !== 'true' ? (
                  <RuleEngineSettings
                    onSettingChange={handleSettingChange}
                    isPresetMode={false}
                  />
                ) : selectedMenuItem === 'language' &&
                  config?.VITE_FEATURE_MULTI_LANGUAGE === 'true' &&
                  (!isFeatureEnabled('assist.authentication') ||
                    user?.role === 'admin') ? (
                  <LanguageSettings
                    onSettingChange={handleSettingChange}
                    isPresetMode={false}
                  />
                ) : selectedMenuItem === 'users' ? (
                  <UserManagement />
                ) : selectedMenuItem === 'recipes' ? (
                  <RecipeSettings
                    onSettingChange={handleSettingChange}
                    isPresetMode={false}
                  />
                ) : selectedMenuItem === 'evaluationProfiles' ? (
                  <EvaluationProfileSettings
                    onSettingChange={handleSettingChange}
                    isPresetMode={false}
                  />
                ) : selectedMenuItem === 'inspectionSensitivity' &&
                  isFeatureEnabled('assist.dynamicThresholds') ? (
                  <InspectionSensitivity />
                ) : selectedMenuItem === 'productionInsights' ? (
                  <div className="settings-production-insights-panel">
                    <p className="settings-production-insights-description">
                      {t(
                        'statusbar.aiseeInsightsDescription',
                        'View AI.SEE analytics and statistics.'
                      )}
                    </p>
                    <button
                      type="button"
                      className="settings-open-insights-btn"
                      onClick={() => {
                        onClose();
                        navigate('/analytics');
                      }}
                    >
                      {t('statusbar.openAiseeInsights', 'Open AI.SEE Insights')}
                    </button>
                  </div>
                ) : selectedMenuItem === 'plcDiagnostics' &&
                  isFeatureEnabled('assist.plcDiagnostics') ? (
                  <PlcDiagnosticsSettings
                    onSettingChange={handleSettingChange}
                    isPresetMode={false}
                  />
                ) : selectedMenuItem === 'dataExport' ? (
                  <DataExportSettings
                    onSettingChange={handleSettingChange}
                    isPresetMode={false}
                  />
                ) : selectedMenuItem === 'componentParameters' &&
                  isFeatureEnabled('assist.componentParameters') ? (
                  <ComponentParametersSettings
                    onSettingChange={handleSettingChange}
                    isPresetMode={false}
                  />
                ) : selectedMenuItem === 'tenantConfig' ? (
                  <TenantConfigSettings
                    onSettingChange={handleSettingChange}
                    isPresetMode={false}
                  />
                ) : (
                  // CAMERA SETTINGS REMOVED - This fallback was for camera, now removed
                  <div>{t('settings.noSettingsAvailable')}</div>
                )}
              </>
            )}
          </div>
        </div>

        {/* CAMERA SETTINGS REMOVED - Commented out camera save notifications */}
        {/* <Snackbar
          open={saveSuccess}
          autoHideDuration={6000}
          onClose={handleCloseSnackbar}
        >
          <Alert onClose={handleCloseSnackbar} severity="success">
            Camera settings saved successfully!
          </Alert>
        </Snackbar>
        <Snackbar
          open={!!saveError}
          autoHideDuration={6000}
          onClose={handleCloseSnackbar}
        >
          <Alert onClose={handleCloseSnackbar} severity="error">
            Failed to save settings: {saveError}
          </Alert>
        </Snackbar> */}
      </div>
    </div>
  );
};

export default SettingsModal;
