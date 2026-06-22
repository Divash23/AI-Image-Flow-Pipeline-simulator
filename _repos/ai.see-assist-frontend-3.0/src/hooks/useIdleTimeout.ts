import { useEffect, useRef, useCallback } from 'react';
import { useAuthStore } from '../store/authStore';
import { useComponentResultsStore } from '../store/componentResultsStore';
import { authService } from '../services/authService';
import { useAuthSettings } from '../queries/authSettings.query';
import { useFeatureFlagsStore } from '../store/featureFlagsStore';

/**
 * Hook that monitors user activity and triggers logout on inactivity.
 * Activity events: mouse movement, keyboard input, touch, scroll, and clicks.
 */
export const useIdleTimeout = () => {
  const { token, logout } = useAuthStore();
  const { isFeatureEnabled } = useFeatureFlagsStore();
  const { data: authSettings } = useAuthSettings();
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastActivityRef = useRef<number>(Date.now());

  const timeoutMinutes = authSettings?.sessionTimeoutMinutes ?? 0;
  const isAuthEnabled = isFeatureEnabled('assist.authentication');

  const handleLogout = useCallback(async () => {
    try {
      await authService.logout();
    } catch {
      // Best effort — redirect regardless
    }
    useComponentResultsStore.getState().reset();
    logout();
    // ProtectedRoute handles redirect to /login when token is null
  }, [logout]);

  const resetTimer = useCallback(() => {
    lastActivityRef.current = Date.now();

    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
    }

    // Only set timer if timeout is enabled and user is authenticated
    if (timeoutMinutes > 0 && token && isAuthEnabled) {
      const timeoutMs = timeoutMinutes * 60 * 1000;
      timeoutRef.current = setTimeout(() => {
        handleLogout();
      }, timeoutMs);
    }
  }, [timeoutMinutes, token, isAuthEnabled, handleLogout]);

  useEffect(() => {
    // Don't track if auth disabled, not logged in, or timeout disabled
    if (!isAuthEnabled || !token || timeoutMinutes <= 0) {
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
        timeoutRef.current = null;
      }
      return;
    }

    // Activity events to monitor
    const activityEvents = [
      'mousedown',
      'mousemove',
      'keydown',
      'touchstart',
      'scroll',
      'wheel',
      'click',
    ];

    // Throttled reset to avoid excessive timer resets
    let throttleTimeout: ReturnType<typeof setTimeout> | null = null;
    const throttledReset = () => {
      if (throttleTimeout) {
        return;
      }
      throttleTimeout = setTimeout(() => {
        throttleTimeout = null;
        resetTimer();
      }, 1000); // Throttle to 1 reset per second max
    };

    // Add event listeners
    activityEvents.forEach(event => {
      document.addEventListener(event, throttledReset, { passive: true });
    });

    // Initial timer start
    resetTimer();

    // Cleanup
    return () => {
      activityEvents.forEach(event => {
        document.removeEventListener(event, throttledReset);
      });
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
      }
      if (throttleTimeout) {
        clearTimeout(throttleTimeout);
      }
    };
  }, [isAuthEnabled, token, timeoutMinutes, resetTimer]);

  // Also reset on API activity - this function can be called by apiClient
  const resetOnApiActivity = useCallback(() => {
    if (timeoutMinutes > 0 && token && isAuthEnabled) {
      resetTimer();
    }
  }, [timeoutMinutes, token, isAuthEnabled, resetTimer]);

  return { resetOnApiActivity };
};
