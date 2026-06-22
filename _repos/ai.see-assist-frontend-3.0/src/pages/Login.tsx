import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { AlertCircle, Loader, User, Lock, Eye, EyeOff } from 'lucide-react';
import { useAuthStore } from '../store/authStore';
import { useFeatureFlagsStore } from '../store/featureFlagsStore';
import './Login.css';

const Login: React.FC = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { login, isLoading, error, clearError, token } = useAuthStore();
  const { isFeatureEnabled } = useFeatureFlagsStore();

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  // If auth is disabled or already logged in, redirect to home
  useEffect(() => {
    if (!isFeatureEnabled('assist.authentication') || token) {
      navigate('/', { replace: true });
    }
  }, [isFeatureEnabled, token, navigate]);

  // Clear error when user starts typing
  const handleUsernameChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (error) {
      clearError();
    }
    setUsername(e.target.value);
  };

  const handlePasswordChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (error) {
      clearError();
    }
    setPassword(e.target.value);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    clearError();

    try {
      await login(username, password);
      navigate('/', { replace: true });
    } catch {
      // Error is handled by store
    }
  };

  return (
    <div className="login-container">
      <div className="login-card">
        <div className="login-header">
          <div className="login-icon-container">
            <Lock size={24} className="login-icon" />
          </div>
          <h1>{t('auth.login.title')}</h1>
          <p>{t('auth.login.subtitle')}</p>
        </div>

        <form onSubmit={handleSubmit} className="login-form" noValidate>
          {error && (
            <div className="login-error" role="alert">
              <AlertCircle size={18} />
              <span>{t('auth.login.error', error)}</span>
            </div>
          )}

          <div className="form-group">
            <label htmlFor="username">
              {t('auth.login.username', 'USERNAME')}
            </label>
            <div className="input-wrapper">
              <User size={18} className="input-icon" />
              <input
                id="username"
                type="text"
                value={username}
                onChange={handleUsernameChange}
                placeholder={t(
                  'auth.login.usernamePlaceholder',
                  'Enter your username'
                )}
                required
                autoFocus
                disabled={isLoading}
                autoComplete="username"
                aria-describedby={error ? 'login-error' : undefined}
              />
            </div>
          </div>

          <div className="form-group">
            <label htmlFor="password">
              {t('auth.login.password', 'PASSWORD')}
            </label>
            <div className="input-wrapper password-input-wrapper">
              <Lock size={18} className="input-icon" />
              <input
                id="password"
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={handlePasswordChange}
                placeholder={t(
                  'auth.login.passwordPlaceholder',
                  'Enter your password'
                )}
                required
                disabled={isLoading}
                autoComplete="current-password"
                aria-describedby={error ? 'login-error' : undefined}
              />
              <button
                type="button"
                className="password-toggle"
                onClick={() => setShowPassword(!showPassword)}
                disabled={isLoading}
                aria-label={
                  showPassword
                    ? t('auth.accessibility.hidePassword')
                    : t('auth.accessibility.showPassword')
                }
                tabIndex={0}
              >
                {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
          </div>

          <button
            type="submit"
            className="login-button"
            disabled={isLoading || !username || !password}
          >
            {isLoading ? (
              <>
                <Loader size={18} className="button-loader" />
                <span>{t('auth.login.loggingIn', 'Logging in...')}</span>
              </>
            ) : (
              t('auth.login.submit', 'Sign In')
            )}
          </button>
        </form>
      </div>
    </div>
  );
};

export default Login;
