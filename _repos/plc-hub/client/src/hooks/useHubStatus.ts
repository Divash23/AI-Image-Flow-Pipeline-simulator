import { useQuery } from '@tanstack/react-query';
import { fetchHubStatus } from '../api/hub';

export function useHubStatus() {
    return useQuery({
        queryKey: ['hub-status'],
        queryFn: fetchHubStatus,
        refetchInterval: 1000,
    });
}
