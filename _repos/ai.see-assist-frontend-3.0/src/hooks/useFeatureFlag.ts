import { useFeatureFlagsStore } from '../store/featureFlagsStore';

export const useFeatureFlag = (path: string): boolean => {
  return useFeatureFlagsStore(state => state.isFeatureEnabled(path));
};
