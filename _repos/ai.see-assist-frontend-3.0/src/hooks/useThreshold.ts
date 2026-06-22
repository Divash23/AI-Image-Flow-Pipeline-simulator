import { useQuery } from '@tanstack/react-query';
import { THRESHOLD_KEY } from '../constants/constants';
import { useConfigStore } from '../store/configStore';

export const useThreshold = () => {
  const { getConfigValue } = useConfigStore();
  const defaultThreshold = Number(getConfigValue('VITE_THRESHOLD')) || 0.5;

  return useQuery<number>({
    queryKey: [THRESHOLD_KEY],
    queryFn: () =>
      Promise.resolve(
        Number(useConfigStore.getState().getConfigValue('VITE_THRESHOLD')) || 1
      ),
    initialData: defaultThreshold,
    placeholderData: defaultThreshold,
    staleTime: Infinity,
  });
};
