import { Link } from 'react-router-dom';
import PredictionBadge from '../results/PredictionBadge';
import JobStatusPill from './JobStatusPill';
import { formatDate } from '../../utils/formatters';

export default function JobTable({
  jobs = [],
  selectable = false,
  selectedIds = [],
  onSelect,
  onSelectAll,
  onDelete,
  showBatchLink = false,
}) {
  const allSelected = jobs.length > 0 && jobs.every((j) => selectedIds.includes(j.id));
  const someSelected = jobs.some((j) => selectedIds.includes(j.id)) && !allSelected;

  return (
    <div>
      {/* Desktop Table View (>= 640px) */}
      <div className="hidden sm:block overflow-x-auto">
        <table className="w-full text-sm text-left">
          <thead>
            <tr className="border-b border-gray-200 dark:border-gray-800 text-gray-400 text-xs uppercase tracking-wider">
              {selectable && (
                <th className="py-3 px-3 w-8">
                  <input
                    type="checkbox"
                    checked={allSelected}
                    ref={(el) => {
                      if (el) el.indeterminate = someSelected;
                    }}
                    onChange={(e) => onSelectAll?.(e.target.checked)}
                    aria-label="Select all jobs"
                    className="h-4 w-4 rounded border-gray-300 text-primary focus:ring-primary cursor-pointer"
                  />
                </th>
              )}
              <th className="py-3 px-3 font-semibold">Subject / Preview</th>
              <th className="py-3 px-3 font-semibold">Source</th>
              <th className="py-3 px-3 font-semibold">Lang</th>
              <th className="py-3 px-3 font-semibold">Result</th>
              <th className="py-3 px-3 font-semibold">Date</th>
              <th className="py-3 px-3 font-semibold text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
            {jobs.map((job) => {
              const isSelected = selectedIds.includes(job.id);
              const isCompleted = job.status === 'completed';

              return (
                <tr
                  key={job.id}
                  className={`hover:bg-gray-50/70 dark:hover:bg-gray-800/40 transition-colors ${
                    isSelected ? 'bg-blue-50/40 dark:bg-blue-950/20' : ''
                  }`}
                >
                  {selectable && (
                    <td className="py-3 px-3">
                      <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={() => onSelect?.(job.id)}
                        aria-label={`Select check ${job.subject || job.id}`}
                        className="h-4 w-4 rounded border-gray-300 text-primary focus:ring-primary cursor-pointer"
                      />
                    </td>
                  )}
                  <td className="py-3 px-3 max-w-xs sm:max-w-sm font-medium text-gray-900 dark:text-gray-100 truncate">
                    <Link
                      to={`/jobs/${job.id}`}
                      className="hover:text-primary transition-colors hover:underline"
                    >
                      {job.subject || job.preview || (job.body ? job.body.slice(0, 40) + '…' : '(No subject)')}
                    </Link>
                    {showBatchLink && job.batchId && (
                      <span className="block text-[11px] text-gray-400">
                        Batch:{' '}
                        <Link to={`/batches/${job.batchId}`} className="text-primary hover:underline">
                          #{job.batchId}
                        </Link>
                      </span>
                    )}
                  </td>
                  <td className="py-3 px-3 text-xs capitalize text-gray-500">
                    <span className="px-2 py-0.5 rounded bg-gray-100 dark:bg-gray-800">
                      {job.source || 'text'}
                    </span>
                  </td>
                  <td className="py-3 px-3 text-xs uppercase font-mono text-gray-400">
                    {job.language || 'en'}
                  </td>
                  <td className="py-3 px-3">
                    {isCompleted && job.result ? (
                      <PredictionBadge label={job.result.label} />
                    ) : (
                      <JobStatusPill
                        status={job.status}
                        attempts={job.attempts || 1}
                        maxAttempts={job.maxAttempts || 3}
                      />
                    )}
                  </td>
                  <td className="py-3 px-3 text-xs text-gray-400">
                    {formatDate(job.createdAt || job.created)}
                  </td>
                  <td className="py-3 px-3 text-right">
                    <div className="flex items-center justify-end gap-2">
                      <Link
                        to={`/jobs/${job.id}`}
                        className="text-xs font-semibold text-primary hover:underline"
                      >
                        View
                      </Link>
                      {onDelete && (
                        <button
                          type="button"
                          onClick={() => onDelete(job.id)}
                          className="text-xs text-red-500 hover:text-red-700 hover:underline cursor-pointer"
                        >
                          Delete
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Mobile Card View (< 640px) */}
      <div className="sm:hidden space-y-3">
        {jobs.map((job) => {
          const isSelected = selectedIds.includes(job.id);
          const isCompleted = job.status === 'completed';

          return (
            <div
              key={job.id}
              className={`p-4 rounded-xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 shadow-xs space-y-3 ${
                isSelected ? 'ring-2 ring-primary' : ''
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-2">
                  {selectable && (
                    <input
                      type="checkbox"
                      checked={isSelected}
                      onChange={() => onSelect?.(job.id)}
                      className="h-4 w-4 rounded border-gray-300 text-primary focus:ring-primary"
                    />
                  )}
                  <span className="text-xs px-2 py-0.5 rounded bg-gray-100 dark:bg-gray-800 text-gray-500 capitalize">
                    {job.source || 'text'}
                  </span>
                  <span className="text-xs font-mono uppercase text-gray-400">
                    {job.language || 'en'}
                  </span>
                </div>
                <span className="text-[11px] text-gray-400">
                  {formatDate(job.createdAt || job.created)}
                </span>
              </div>

              <Link
                to={`/jobs/${job.id}`}
                className="block font-medium text-sm text-gray-900 dark:text-gray-100 hover:text-primary transition-colors"
              >
                {job.subject || job.preview || '(No subject)'}
              </Link>

              <div className="flex items-center justify-between pt-2 border-t border-gray-100 dark:border-gray-800">
                <div>
                  {isCompleted && job.result ? (
                    <PredictionBadge label={job.result.label} />
                  ) : (
                    <JobStatusPill
                      status={job.status}
                      attempts={job.attempts || 1}
                      maxAttempts={job.maxAttempts || 3}
                    />
                  )}
                </div>
                <div className="flex items-center gap-3">
                  <Link
                    to={`/jobs/${job.id}`}
                    className="text-xs font-semibold text-primary hover:underline"
                  >
                    View &rarr;
                  </Link>
                  {onDelete && (
                    <button
                      type="button"
                      onClick={() => onDelete(job.id)}
                      className="text-xs text-red-500 hover:text-red-700 cursor-pointer"
                    >
                      Delete
                    </button>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

