import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { User, UserRole } from '../types/auth';
import { authService } from '../services/authService';
import { useComponentResultsStore } from './componentResultsStore';
const TOKEN_KEY = 'assist_auth_token';

interface AuthState {
  token: string | null;
  user: User | null;
  isLoading: boolean;
  error: string | null;

  // Actions
  login: (username: string, password: string) => Promise<void>;
  logout: () => void;
  setUser: (user: User) => void;
  checkAuth: () => Promise<boolean>;
  clearError: () => void;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      token: null,
      user: null,
      isLoading: false,
      error: null,

      login: async (username: string, password: string) => {
        set({ isLoading: true, error: null });
        try {
          const response = await authService.login(username, password);
          set({
            token: response.accessToken,
            user: response.user,
            isLoading: false,
          });
          // Trigger fresh data fetch after login
          useComponentResultsStore.getState().fetchComponentResults();
        } catch (error: unknown) {
          // Extract error message from various possible formats
          let message = 'Login failed';
          const err = error as {
            response?: { data?: { message?: string; error?: string } };
            message?: string;
          };
          if (err.response?.data?.message) {
            message = err.response.data.message;
          } else if (err.response?.data?.error) {
            message = err.response.data.error;
          } else if (err.message) {
            message = err.message;
          }
          set({ isLoading: false, error: message });
          throw error;
        }
      },

      logout: () => {
        set({ token: null, user: null, error: null });
      },

      setUser: (user: User) => {
        set({ user });
      },

      checkAuth: async () => {
        const { token } = get();
        if (!token) {
          return false;
        }

        try {
          const user = await authService.getCurrentUser();
          set({
            user: {
              id: user.id,
              username: user.username,
              role: user.role as UserRole,
            },
          });
          return true;
        } catch (error) {
          set({ token: null, user: null });
          return false;
        }
      },

      clearError: () => {
        set({ error: null });
      },
    }),
    {
      name: TOKEN_KEY,
      partialize: state => ({ token: state.token, user: state.user }),
    }
  )
);
