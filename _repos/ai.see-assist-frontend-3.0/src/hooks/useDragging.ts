import { useQuery } from '@tanstack/react-query';
import { IS_DRAGGING } from '../constants/constants';

export const useDragging = () => {
  return useQuery<boolean>({
    queryKey: [IS_DRAGGING],
    initialData: false,
  });
};
