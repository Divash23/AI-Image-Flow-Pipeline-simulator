import { useQuery } from '@tanstack/react-query';
import { MAIN_SIZE } from '../constants/constants';

export const useMainSize = () => {
  return useQuery<number>({
    queryKey: [MAIN_SIZE],
    initialData: 49.5,
  });
};
