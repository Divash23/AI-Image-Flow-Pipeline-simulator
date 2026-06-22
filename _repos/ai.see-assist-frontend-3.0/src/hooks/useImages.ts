import { useQuery } from '@tanstack/react-query';
import { ICanvasData } from '../types/canvas.interface';
import { IMAGES_KEY } from '../constants/constants';

export const useImages = () => {
  return useQuery<ICanvasData[][]>({
    queryKey: [IMAGES_KEY],
    initialData: [],
  });
};
