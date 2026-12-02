import { useQuery } from '@tanstack/react-query';
import { getJob } from '../api/jobs';

const DONE = ['completed', 'failed'];

export function useJobPolling(jobId) {
  return useQuery({
    queryKey: ['job', jobId],
    queryFn: () => getJob(jobId),
    refetchInterval: (query) => {
      const job = query.state.data;
      if (job && DONE.includes(job.status)) return false;
      const age = Date.now() - (query.state.dataUpdatedAt || Date.now());
      return age > 30000 ? 5000 : Number(import.meta.env.VITE_POLL_INTERVAL_MS) || 1500;
    },
  });
}

