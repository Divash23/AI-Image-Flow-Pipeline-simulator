import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { toast } from 'react-toastify';
import { useSocket } from './useSocket';
import { useAuthStore } from '../store/authStore';
import { useComponentResultsStore } from '../store/componentResultsStore';
import {
  AuthSettingsChangedEventDto,
  AuthForceLogoutEventDto,
  AuthRoleChangedEventDto,
} from '../types/auth-events';

export function useAuthSocketEvents() {
  const { isConnected, subscribe } = useSocket();
  const { user, token, logout, setUser } = useAuthStore();
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  useEffect(() => {
    // Wait for socket to be connected AND user to be authenticated
    if (!isConnected || !token) {
      return;
    }

    // Subscribe to settings changes
    const unsubSettings = subscribe<AuthSettingsChangedEventDto>([
      {
        event: 'auth:settings-changed',
        handler: data => {
          console.log('[AuthSocket] Settings changed:', data);
          queryClient.setQueryData(['auth', 'settings'], data);
        },
      },
    ]);

    // Subscribe to force logout
    const unsubForceLogout = subscribe<AuthForceLogoutEventDto>([
      {
        event: 'auth:force-logout',
        handler: data => {
          console.log('[AuthSocket] Force logout:', data.reason);
          useComponentResultsStore.getState().reset();
          logout();
          // ProtectedRoute handles redirect to /login when token is null
        },
      },
    ]);

    // Subscribe to role changes
    const unsubRoleChanged = subscribe<AuthRoleChangedEventDto>([
      {
        event: 'auth:role-changed',
        handler: data => {
          console.log('[AuthSocket] Role changed:', data.newRole);

          if (!user) {
            return;
          }

          const previousRole = user.role;
          setUser({ ...user, role: data.newRole });

          if (previousRole === 'admin' && data.newRole === 'user') {
            toast.info('Your role has been changed. Redirecting to home page.');
            // Use window.location for full refresh to reset all access controls
            // ProtectedRoute handles redirect to /login when token is null
          } else if (previousRole === 'user' && data.newRole === 'admin') {
            toast.success('You have been granted admin privileges.');
            // Refresh to load admin UI elements
            window.location.reload();
          }
        },
      },
    ]);

    // Combined cleanup
    const unsubscribe = () => {
      unsubSettings();
      unsubForceLogout();
      unsubRoleChanged();
    };

    return unsubscribe;
  }, [
    isConnected,
    token,
    subscribe,
    queryClient,
    logout,
    user,
    setUser,
    navigate,
  ]);
}
