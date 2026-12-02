import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '../../store/AuthContext';
import { listJobs } from '../../api/jobs';
import PageHeader from '../../components/layout/PageHeader';
import Card from '../../components/common/Card';
import Badge from '../../components/common/Badge';
import EmptyState from '../../components/common/EmptyState';
import Spinner from '../../components/common/Spinner';
import ErrorState from '../../components/common/ErrorState';
import Button from '../../components/common/Button';
import { formatDate } from '../../utils/formatters';

export default function DashboardPage() {
  const { user } = useAuth();

  const {
    data,
    isLoading,
    isError,
    error,
    refetch,
  } = useQuery({
    queryKey: ['recentJobs'],
    queryFn: () => listJobs({ page: 1, pageSize: 5 }),
  });

  const recentJobs = data?.data || [];

  return (
    <div className="space-y-4">
      <PageHeader
        title={`Hello, ${user?.name || user?.email || 'User'}`}
        subtitle="What would you like to check today?"
      />

      {/* Quick-start cards (3 in a grid) */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <Link to="/check/text" className="group block focus:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded-xl">
          <Card className="hover:border-primary transition-all p-3.5 sm:p-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-blue-50 dark:bg-blue-950/60 border border-blue-100 dark:border-blue-900 flex items-center justify-center text-lg text-primary shrink-0 group-hover:scale-105 transition-transform" aria-hidden="true">
                ✎
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between">
                  <h2 className="font-semibold text-sm text-gray-900 dark:text-gray-100 group-hover:text-primary transition-colors">
                    Paste text
                  </h2>
                  <span className="text-xs font-semibold text-primary group-hover:translate-x-0.5 transition-transform">
                    &rarr;
                  </span>
                </div>
                <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5 truncate">
                  Type or paste a subject and body
                </p>
              </div>
            </div>
          </Card>
        </Link>

        <Link to="/check/eml" className="group block focus:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded-xl">
          <Card className="hover:border-primary transition-all p-3.5 sm:p-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-100 dark:border-indigo-900 flex items-center justify-center text-lg text-indigo-600 dark:text-indigo-400 shrink-0 group-hover:scale-105 transition-transform" aria-hidden="true">
                📎
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between">
                  <h2 className="font-semibold text-sm text-gray-900 dark:text-gray-100 group-hover:text-primary transition-colors">
                    Upload .eml
                  </h2>
                  <span className="text-xs font-semibold text-primary group-hover:translate-x-0.5 transition-transform">
                    &rarr;
                  </span>
                </div>
                <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5 truncate">
                  Check a saved email file
                </p>
              </div>
            </div>
          </Card>
        </Link>

        <Link to="/check/bulk" className="group block focus:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded-xl">
          <Card className="hover:border-primary transition-all p-3.5 sm:p-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-purple-50 dark:bg-purple-950/60 border border-purple-100 dark:border-purple-900 flex items-center justify-center text-lg text-purple-600 dark:text-purple-400 shrink-0 group-hover:scale-105 transition-transform" aria-hidden="true">
                ▦
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between">
                  <h2 className="font-semibold text-sm text-gray-900 dark:text-gray-100 group-hover:text-primary transition-colors">
                    Bulk CSV
                  </h2>
                  <span className="text-xs font-semibold text-primary group-hover:translate-x-0.5 transition-transform">
                    &rarr;
                  </span>
                </div>
                <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5 truncate">
                  Check many emails at once
                </p>
              </div>
            </div>
          </Card>
        </Link>
      </div>

      {/* Recent checks */}
      <Card
        title="Recent checks"
        subtitle="Latest checks performed on your account"
        actions={
          recentJobs.length > 0 && (
            <Link to="/history" className="text-xs text-primary hover:underline font-semibold">
              See all history &rarr;
            </Link>
          )
        }
      >
        {isLoading ? (
          <div className="py-8 flex justify-center">
            <Spinner label="Loading recent checks" />
          </div>
        ) : isError ? (
          <ErrorState
            message={error?.message || 'Could not load recent checks.'}
            onRetry={() => refetch()}
          />
        ) : recentJobs.length === 0 ? (
          <EmptyState
            title="No checks yet"
            message="Check your first email to see results and explanations here."
            action={
              <Link to="/check/text">
                <Button>Check your first email</Button>
              </Link>
            }
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead>
                <tr className="border-b border-gray-100 dark:border-gray-800 text-gray-400 text-xs">
                  <th className="py-2 px-2 font-medium">Subject / Preview</th>
                  <th className="py-2 px-2 font-medium">Source</th>
                  <th className="py-2 px-2 font-medium">Result</th>
                  <th className="py-2 px-2 font-medium">Date</th>
                  <th className="py-2 px-2 font-medium text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                {recentJobs.map((job) => {
                  const label = job.result?.label;
                  return (
                    <tr
                      key={job.id}
                      className="hover:bg-gray-50/70 dark:hover:bg-gray-800/40 transition-colors"
                    >
                      <td className="py-2 px-2 font-medium text-gray-900 dark:text-gray-100 max-w-xs truncate">
                        {job.subject || job.preview || '(No subject)'}
                      </td>
                      <td className="py-2 px-2 text-xs capitalize text-gray-500">
                        <span className="px-1.5 py-0.5 rounded bg-gray-100 dark:bg-gray-800 font-medium">
                          {job.source || 'text'}
                        </span>
                      </td>
                      <td className="py-2 px-2">
                        {label === 'spam' && <Badge tone="spam">Spam</Badge>}
                        {label === 'not_spam' && <Badge tone="notspam">Not Spam</Badge>}
                        {!label && <Badge tone="neutral">{job.status}</Badge>}
                      </td>
                      <td className="py-2 px-2 text-xs text-gray-400">
                        {formatDate(job.created || job.createdAt)}
                      </td>
                      <td className="py-2 px-2 text-right">
                        <Link
                          to={`/jobs/${job.id}`}
                          className="text-xs font-semibold text-primary hover:underline"
                        >
                          View &rarr;
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
