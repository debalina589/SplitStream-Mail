import React from 'react';
import { useParams, Link } from 'react-router-dom';
import PageHeader from '../../components/layout/PageHeader';
import { useBatchPolling } from '../../hooks/useBatchPolling';

export default function BatchDetailPage() {
  const { batchId } = useParams();
  const { data: batch, isLoading } = useBatchPolling(batchId);

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Batch #${batchId}`}
        description="Monitor the progress and results of your bulk email check."
        actions={
          <Link
            to="/check/bulk"
            className="px-3 py-1.5 border border-gray-300 dark:border-gray-700 text-xs font-medium rounded-md hover:bg-gray-100 dark:hover:bg-gray-800"
          >
            New Batch
          </Link>
        }
      />

      <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 p-6 shadow-sm">
        {isLoading ? (
          <div className="text-sm text-gray-500 py-6 text-center">Loading batch details…</div>
        ) : (
          <div className="space-y-4">
            <div className="text-sm">
              Status: <span className="font-semibold">{batch?.status || 'Processing'}</span>
            </div>
            <div className="text-xs text-gray-500">
              Total items: {batch?.total || 0} · Completed: {batch?.completed || 0}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

