import React from 'react';
import { createRoot } from 'react-dom/client';

import App from './App';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
// Import i18n configuration
import './i18n/config';
import { LanguageProvider } from './i18n/LanguageProvider';
import { ThemeProvider } from './providers/ThemeProvider';
import { setDefectColorsQueryClient } from './utils/defectColors';

const domNode = document.getElementById('root');
// @ts-ignore
const root = createRoot(domNode);

export const queryClient = new QueryClient();
setDefectColorsQueryClient(queryClient);

root.render(
  <React.StrictMode>
    <QueryClientProvider client={queryClient}>
      <LanguageProvider>
        <ThemeProvider>
          <App />
        </ThemeProvider>
      </LanguageProvider>
    </QueryClientProvider>
  </React.StrictMode>
);
