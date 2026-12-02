import { useQuery } from '@tanstack/react-query';
import { getHealth } from '../api/config';

export function useHealth() {
  const query = useQuery({
    queryKey: ['health'],
    queryFn: getHealth,
    refetchInterval: 30000,
  });

  const health = query.data;
  const isQueueDown = health ? health.queue !== 'ok' : false;
  const isDegraded = health && (isQueueDown || health?.api !== 'ok');

  return {
    ...query,
    health,
    isQueueDown,
    isDegraded,
  };
}

