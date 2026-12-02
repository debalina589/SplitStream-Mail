import { useState } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import { useQuery, useQueryClient, useMutation } from '@tanstack/react-query';
import { keepPreviousData } from '@tanstack/react-query';
import PageHeader from '../../components/layout/PageHeader';
import JobTable from '../../components/jobs/JobTable';
import Pagination from '../../components/common/Pagination';
import EmptyState from '../../components/common/EmptyState';
import ErrorState from '../../components/common/ErrorState';
import ConfirmDialog from '../../components/common/ConfirmDialog';
import Button from '../../components/common/Button';
import Spinner from '../../components/common/Spinner';
import { listJobs, deleteJob } from '../../api/jobs';
import { useDebounce } from '../../hooks/useDebounce';

const IN_PROGRESS = ['queued', 'processing', 'retrying'];

export default function HistoryPage() {
  const [params, setParams] = useSearchParams();
  const queryClient = useQueryClient();

  const filters = {
    q: params.get('q') || '',
    label: params.get('label') || '',
    status: params.get('status') || '',
    source: params.get('source') || '',
    language: params.get('language') || '',
    sort: params.get('sort') || 'newest',
    page: Number(params.get('page') || 1),
    pageSize: Number(params.get('pageSize') || 20),
  };

  const update = (patch) =>
    setParams((p) => {
      const n = new URLSearchParams(p);
      Object.entries({ ...patch, page: patch.page ?? 1 }).forEach(([k, v]) =>
        v ? n.set(k, String(v)) : n.delete(k),
      );
      return n;
    });

  const debouncedQ = useDebounce(filters.q, 400);

  // Build query params
  const queryFilters = { ...filters, q: debouncedQ };

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['jobs', queryFilters],
    queryFn: () => listJobs(queryFilters),
    placeholderData: keepPreviousData,
    refetchInterval: (query) => {
      const jobs = query.state.data?.data || [];
      if (jobs.some((j) => IN_PROGRESS.includes(j.status))) return 3000;
      return false;
    },
  });

  const jobs = data?.data || [];
  const meta = data?.meta || { page: 1, pageSize: 20, total: 0, totalPages: 1 };
  const hasFilters = !!(filters.q || filters.label || filters.status || filters.source || filters.language);

  // Selection state
  const [selectedIds, setSelectedIds] = useState([]);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [deleteResult, setDeleteResult] = useState(null);

  const toggleSelect = (id) =>
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );

  const toggleSelectAll = (checked) =>
    setSelectedIds(checked ? jobs.map((j) => j.id) : []);

  const deleteMutation = useMutation({
    mutationFn: async (ids) => {
      const results = await Promise.allSettled(ids.map((id) => deleteJob(id)));
      const succeeded = results.filter((r) => r.status === 'fulfilled').length;
      const failed = results.filter((r) => r.status === 'rejected').length;
      return { succeeded, failed };
    },
    onSuccess: (result) => {
      setDeleteResult(result);
      setSelectedIds([]);
      queryClient.invalidateQueries({ queryKey: ['jobs'] });
    },
  });

  const handleBulkDelete = () => {
    deleteMutation.mutate(selectedIds);
    setShowDeleteConfirm(false);
  };

  const handleSingleDelete = (id) => {
    deleteMutation.mutate([id]);
  };

  const resetFilters = () => setParams(new URLSearchParams());

  return (
    <div className="space-y-4">
      <PageHeader
        title="Check History"
        description="Browse, filter, and manage your past spam check records."
        actions={
          selectedIds.length > 0 && (
            <Button
              variant="danger"
              onClick={() => setShowDeleteConfirm(true)}
              disabled={deleteMutation.isPending}
            >
              Delete selected ({selectedIds.length})
            </Button>
          )
        }
      />

      {/* Delete result notification */}
      {deleteResult && (
        <div
          role="alert"
          className="p-3 rounded-lg text-sm bg-green-50 dark:bg-green-950/30 text-green-700 dark:text-green-400 border border-green-200 dark:border-green-800"
        >
          Deleted {deleteResult.succeeded} record{deleteResult.succeeded !== 1 ? 's' : ''}.
          {deleteResult.failed > 0 && ` ${deleteResult.failed} failed.`}
        </div>
      )}

      {/* Filter bar */}
      <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 p-4 shadow-sm">
        <div className="flex flex-wrap gap-3 items-end">
          {/* Search */}
          <div className="flex-1 min-w-48">
            <label htmlFor="history-search" className="block text-xs font-medium text-gray-500 mb-1">Search</label>
            <input
              id="history-search"
              type="search"
              value={filters.q}
              onChange={(e) => update({ q: e.target.value })}
              placeholder="Subject or body…"
              className="w-full text-sm border border-gray-300 dark:border-gray-700 rounded-md px-3 py-1.5 bg-white dark:bg-gray-900 focus:outline-none focus:ring-2 focus:ring-primary"
            />
          </div>

          {/* Result */}
          <div>
            <label htmlFor="history-label" className="block text-xs font-medium text-gray-500 mb-1">Result</label>
            <select
              id="history-label"
              value={filters.label}
              onChange={(e) => update({ label: e.target.value })}
              className="text-sm border border-gray-300 dark:border-gray-700 rounded-md px-3 py-1.5 bg-white dark:bg-gray-900 focus:outline-none focus:ring-2 focus:ring-primary"
            >
              <option value="">Any</option>
              <option value="spam">Spam</option>
              <option value="not_spam">Not spam</option>
            </select>
          </div>

          {/* Status */}
          <div>
            <label htmlFor="history-status" className="block text-xs font-medium text-gray-500 mb-1">Status</label>
            <select
              id="history-status"
              value={filters.status}
              onChange={(e) => update({ status: e.target.value })}
              className="text-sm border border-gray-300 dark:border-gray-700 rounded-md px-3 py-1.5 bg-white dark:bg-gray-900 focus:outline-none focus:ring-2 focus:ring-primary"
            >
              <option value="">Any</option>
              <option value="completed">Completed</option>
              <option value="queued">Queued</option>
              <option value="processing">Processing</option>
              <option value="retrying">Retrying</option>
              <option value="failed">Failed</option>
            </select>
          </div>

          {/* Source */}
          <div>
            <label htmlFor="history-source" className="block text-xs font-medium text-gray-500 mb-1">Source</label>
            <select
              id="history-source"
              value={filters.source}
              onChange={(e) => update({ source: e.target.value })}
              className="text-sm border border-gray-300 dark:border-gray-700 rounded-md px-3 py-1.5 bg-white dark:bg-gray-900 focus:outline-none focus:ring-2 focus:ring-primary"
            >
              <option value="">Any</option>
              <option value="text">Text</option>
              <option value="eml">EML</option>
              <option value="csv">CSV</option>
            </select>
          </div>

          {/* Language */}
          <div>
            <label htmlFor="history-language" className="block text-xs font-medium text-gray-500 mb-1">Language</label>
            <select
              id="history-language"
              value={filters.language}
              onChange={(e) => update({ language: e.target.value })}
              className="text-sm border border-gray-300 dark:border-gray-700 rounded-md px-3 py-1.5 bg-white dark:bg-gray-900 focus:outline-none focus:ring-2 focus:ring-primary"
            >
              <option value="">Any</option>
              <option value="en">English</option>
              <option value="bn">Bengali</option>
              <option value="hi">Hindi</option>
            </select>
          </div>

          {/* Reset */}
          {hasFilters && (
            <button
              type="button"
              onClick={resetFilters}
              className="text-sm text-gray-500 hover:text-gray-700 dark:hover:text-gray-300 underline cursor-pointer"
            >
              Reset filters
            </button>
          )}
        </div>
      </div>

      {/* Content */}
      <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 shadow-sm overflow-hidden">
        {isLoading ? (
          <div className="py-16 flex justify-center">
            <Spinner label="Loading history…" />
          </div>
        ) : isError ? (
          <div className="p-6">
            <ErrorState message={error?.message || 'Could not load history.'} onRetry={refetch} />
          </div>
        ) : jobs.length === 0 && !hasFilters ? (
          <div className="p-6">
            <EmptyState
              title="No checks yet"
              message="Check your first email to see results here."
              action={
                <Link to="/check/text">
                  <Button>Check your first email</Button>
                </Link>
              }
            />
          </div>
        ) : jobs.length === 0 && hasFilters ? (
          <div className="p-6">
            <EmptyState
              title="No results match your filters"
              message="Try adjusting or clearing your filters."
              action={
                <Button variant="secondary" onClick={resetFilters}>
                  Reset filters
                </Button>
              }
            />
          </div>
        ) : (
          <div className="p-4">
            <JobTable
              jobs={jobs}
              selectable
              selectedIds={selectedIds}
              onSelect={toggleSelect}
              onSelectAll={toggleSelectAll}
              onDelete={handleSingleDelete}
            />
          </div>
        )}

        {/* Pagination */}
        {!isLoading && !isError && meta.total > 0 && (
          <div className="border-t border-gray-100 dark:border-gray-800 p-4">
            <Pagination
              page={meta.page}
              totalPages={meta.totalPages}
              onChange={(p) => update({ page: p })}
              pageSize={meta.pageSize}
              onPageSizeChange={(ps) => update({ pageSize: ps, page: 1 })}
            />
          </div>
        )}
      </div>

      {/* Bulk delete confirm dialog */}
      <ConfirmDialog
        open={showDeleteConfirm}
        title={`Delete ${selectedIds.length} record${selectedIds.length !== 1 ? 's' : ''}?`}
        message="These check records will be permanently removed from your history. Your actual emails are not affected."
        confirmLabel="Delete records"
        danger
        onConfirm={handleBulkDelete}
        onCancel={() => setShowDeleteConfirm(false)}
      />
    </div>
  );
}
