import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import { useEffect, useState } from 'react';
import Home from './pages/Home';
import Analytics from './pages/Analytics';
import Login from './pages/Login';
import './index.css';
import { useConfigStore } from './store/configStore';
import { useAuthStore } from './store/authStore';
import { useFeatureFlagsStore } from './store/featureFlagsStore';
import { ToastContainer } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';
import { useTranslation } from 'react-i18next';
import AnalyticsGuard from './components/shared/AnalyticsGuard';
import ProtectedRoute from './components/shared/ProtectedRoute';
import NotFound from './components/shared/NotFound';
import { IdleTimeoutProvider } from './providers/IdleTimeoutProvider';
import { AuthSocketProvider } from './providers/AuthSocketProvider';
import { StoreSocketProvider } from './providers/StoreSocketProvider';
import BackendErrorPage, {
  BackendErrorType,
} from './components/shared/BackendErrorPage/BackendErrorPage';
import { getHealthCheck } from './queries/health.query';
import axios from 'axios';

/**
 * Detects the type of backend error from an axios error
 */
const detectErrorType = (error: unknown): BackendErrorType => {
  if (axios.isAxiosError(error)) {
    // Network error (no response received)
    if (error.code === 'ERR_NETWORK' || !error.response) {
      return 'network';
    }

    // Check HTTP status codes
    if (error.response) {
      switch (error.response.status) {
        case 503:
          return 'service_unavailable';
        case 500:
          return 'internal_server_error';
        case 502:
          return 'bad_gateway';
        case 504:
          return 'timeout';
        default:
          return 'unknown';
      }
    }
  }

  return 'unknown';
};

function App() {
  const { fetchConfig, isLoading } = useConfigStore();
  const { checkAuth } = useAuthStore();
  const { fetchFeatureFlags, isFeatureEnabled } = useFeatureFlagsStore();
  const [configLoaded, setConfigLoaded] = useState(false);
  const [backendError, setBackendError] = useState(false);
  const [errorType, setErrorType] = useState<BackendErrorType>('none');
  const { t } = useTranslation();

  /**
   * Retry handler - checks backend health and reloads page on success
   */
  const handleRetry = async (): Promise<boolean> => {
    try {
      await getHealthCheck();
      return true; // Health check passed
    } catch (error) {
      console.error('Retry health check failed:', error);
      return false; // Health check failed
    }
  };

  useEffect(() => {
    const initializeApp = async () => {
      try {
        await fetchConfig();

        // Check backend health before proceeding
        try {
          await getHealthCheck();
        } catch (error) {
          // Detect error type from axios error
          const detectedErrorType = detectErrorType(error);
          setErrorType(detectedErrorType);
          setBackendError(true);
          return; // Stop initialization if backend is down
        }

        await fetchFeatureFlags();

        // If auth is enabled, verify token is still valid
        if (isFeatureEnabled('assist.authentication')) {
          await checkAuth();
        }

        setConfigLoaded(true);
      } catch (error) {
        console.error('Error during app initialization:', error);
        setErrorType('unknown');
        setBackendError(true);
      }
    };

    initializeApp();
  }, []);

  // Show backend error page if backend is unavailable
  if (backendError) {
    return <BackendErrorPage errorType={errorType} onRetry={handleRetry} />;
  }

  // Show loading state while configuration is being fetched
  if (isLoading || !configLoaded) {
    return <div className="app-loading">{t('common.loading')}</div>;
  }

  return (
    <IdleTimeoutProvider>
      <Router>
        <AuthSocketProvider>
          <StoreSocketProvider>
            <ToastContainer
              position="top-right"
              autoClose={3000}
              hideProgressBar={false}
              newestOnTop
              closeOnClick
              rtl={false}
              pauseOnFocusLoss
              draggable
              pauseOnHover
            />
            <Routes>
              <Route path="/login" element={<Login />} />
              <Route
                path="/"
                element={
                  <ProtectedRoute>
                    <Home />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/analytics"
                element={
                  <ProtectedRoute>
                    <AnalyticsGuard>
                      <Analytics />
                    </AnalyticsGuard>
                  </ProtectedRoute>
                }
              />
              {/* Catch all route for 404 */}
              <Route path="*" element={<NotFound />} />
            </Routes>
          </StoreSocketProvider>
        </AuthSocketProvider>
      </Router>
    </IdleTimeoutProvider>
  );
}

export default App;
