import React from 'react';
import { Navigate } from 'react-router-dom';
import { useAuthStore } from '../../store/authStore';
import { useFeatureFlagsStore } from '../../store/featureFlagsStore';
import { useTranslation } from 'react-i18next';

interface ProtectedRouteProps {
  children: React.ReactNode;
  adminOnly?: boolean;
}

const ProtectedRoute: React.FC<ProtectedRouteProps> = ({
  children,
  adminOnly = false,
}) => {
  const { t } = useTranslation();
  const { user, token, isLoading } = useAuthStore();
  const { isFeatureEnabled, isLoading: flagsLoading } = useFeatureFlagsStore();

  // If auth is disabled, render children directly
  if (!isFeatureEnabled('assist.authentication')) {
    // eslint-disable-next-line react/jsx-no-useless-fragment
    return <>{children}</>;
  }

  // Show loading state while checking auth
  if (isLoading || flagsLoading) {
    return <div className="auth-loading">{t('auth.loading')}</div>;
  }

  // Not authenticated — redirect to login
  if (!token) {
    return <Navigate to="/login" replace />;
  }

  // Admin-only route but user is not admin
  if (adminOnly && user?.role !== 'admin') {
    return <Navigate to="/" replace />;
  }

  // eslint-disable-next-line react/jsx-no-useless-fragment
  return <>{children}</>;
};

export default ProtectedRoute;
