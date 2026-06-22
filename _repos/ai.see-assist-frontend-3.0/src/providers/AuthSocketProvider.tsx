import { useAuthSocketEvents } from '../hooks/useAuthSocketEvents';

interface AuthSocketProviderProps {
  children: React.ReactNode;
}

export function AuthSocketProvider({ children }: AuthSocketProviderProps) {
  useAuthSocketEvents();
  // eslint-disable-next-line react/jsx-no-useless-fragment
  return <>{children}</>;
}
