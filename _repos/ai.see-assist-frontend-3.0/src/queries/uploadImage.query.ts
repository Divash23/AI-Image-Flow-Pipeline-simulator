import { useMutation, useQueryClient } from '@tanstack/react-query';
import { getApiClient } from '../api/apiClient';

const getApi = getApiClient;

// Query keys
export const uploadImageKeys = {
  all: ['uploadImage'] as const,
};

// API calls
export const uploadImage = async (file: File): Promise<unknown> => {
  const api = await getApi();
  const formData = new FormData();
  formData.append('file', file);

  const response = await api.post('/image/upload', formData, {
    headers: {
      'Content-Type': 'multipart/form-data',
    },
  });

  return response.data;
};

// Hooks
export const useUploadImage = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: uploadImage,
    onSuccess: () => {
      // Invalidate relevant queries to refresh data
      queryClient.invalidateQueries({ queryKey: ['components'] });
    },
  });
};
