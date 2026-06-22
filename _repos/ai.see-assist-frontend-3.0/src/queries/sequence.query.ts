import { useQuery } from '@tanstack/react-query';
import { getOrchestratorSequences } from '../services/cameraService';

// Query key factory
export const sequenceKeys = {
  all: ['sequences'] as const,
  orchestrator: () => [...sequenceKeys.all, 'orchestrator'] as const,
};

// Query Hook for orchestrator sequences
export const useOrchestratorSequences = (enabled = true) => {
  return useQuery({
    queryKey: sequenceKeys.orchestrator(),
    queryFn: getOrchestratorSequences,
    enabled,
    refetchOnWindowFocus: false,
  });
};
