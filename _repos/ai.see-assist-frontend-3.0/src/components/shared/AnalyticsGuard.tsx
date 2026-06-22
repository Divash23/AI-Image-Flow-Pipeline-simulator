import React from 'react';
import { useFeatureFlagsStore } from '../../store/featureFlagsStore';
import NotFound from './NotFound';

interface AnalyticsGuardProps {
  children: React.ReactNode;
}

const AnalyticsGuard: React.FC<AnalyticsGuardProps> = ({ children }) => {
  const { isFeatureEnabled, isLoading, flags } = useFeatureFlagsStore();

  // Still loading — don't block yet
  if (isLoading || flags === null) {
    return null;
  }

  if (!isFeatureEnabled('assist.analytics.ui')) {
    return <NotFound />;
  }

  return <div className="analytics-content">{children}</div>;
};

export default AnalyticsGuard;
