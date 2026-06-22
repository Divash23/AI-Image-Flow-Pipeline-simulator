import React, { createContext, useContext } from 'react';
import { useIdleTimeout } from '../hooks/useIdleTimeout';

interface IdleTimeoutContextValue {
  resetOnApiActivity: () => void;
}

const IdleTimeoutContext = createContext<IdleTimeoutContextValue | null>(null);

export const useIdleTimeoutContext = () => {
  const context = useContext(IdleTimeoutContext);
  if (!context) {
    throw new Error(
      'useIdleTimeoutContext must be used within IdleTimeoutProvider'
    );
  }
  return context;
};

export const IdleTimeoutProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const { resetOnApiActivity } = useIdleTimeout();

  return (
    <IdleTimeoutContext.Provider value={{ resetOnApiActivity }}>
      {children}
    </IdleTimeoutContext.Provider>
  );
};
