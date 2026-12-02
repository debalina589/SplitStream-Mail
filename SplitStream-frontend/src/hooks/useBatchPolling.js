import { useQuery } from '@tanstack/react-query';
import { getBatch } from '../api/batches';

const DONE = ['completed', 'failed'];

export function useBatchPolling(batchId) {
  return useQuery({
    queryKey: ['batch', batchId],
    queryFn: () => getBatch(batchId),
    refetchInterval: (query) => {
      const batch = query.state.data;
      if (batch && DONE.includes(batch.status)) return false;
      return Number(import.meta.env.VITE_POLL_INTERVAL_MS) || 1500;
    },
  });
}

