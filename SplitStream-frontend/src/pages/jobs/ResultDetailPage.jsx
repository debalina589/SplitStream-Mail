import { useState } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { useJobPolling } from '../../hooks/useJobPolling';
import { deleteJob } from '../../api/jobs';
import PageHeader from '../../components/layout/PageHeader';
import Card from '../../components/common/Card';
import Button from '../../components/common/Button';
import Spinner from '../../components/common/Spinner';
import ConfirmDialog from '../../components/common/ConfirmDialog';
import { useToast } from '../../components/common/Toast';
import JobStatusPill from '../../components/jobs/JobStatusPill';
import AttemptsIndicator from '../../components/jobs/AttemptsIndicator';
import PredictionBadge from '../../components/results/PredictionBadge';
import ConfidenceBar from '../../components/results/ConfidenceBar';
import DisclaimerBanner from '../../components/results/DisclaimerBanner';
import FeatureContributionChart from '../../components/results/FeatureContributionChart';
import LinkIndicatorsCard from '../../components/results/LinkIndicatorsCard';
import ReportIncorrectModal from '../../components/results/ReportIncorrectModal';
import { formatDate } from '../../utils/formatters';

export default function ResultDetailPage() {
  const { jobId } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const { data: job, isLoading, error, refetch } = useJobPolling(jobId);

  const [isReportOpen, setIsReportOpen] = useState(false);
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [showOriginal, setShowOriginal] = useState(false);

  if (isLoading) {
    return (
      <div className="py-20 flex flex-col items-center justify-center space-y-4">
        <Spinner size="lg" label="Loading check result" />
        <p className="text-xs text-gray-400">Loading check result…</p>
      </div>
    );
  }

  if (error || !job) {
    const is404 = error?.response?.status === 404;
    return (
      <Card className="max-w-xl mx-auto my-12 text-center p-8">
        <div className="text-3xl mb-3" aria-hidden="true">
          🔍
        </div>
        <h2 className="text-lg font-bold text-gray-900 dark:text-gray-100">
          {is404 ? "We couldn't find that check" : 'Error loading check'}
        </h2>
        <p className="text-xs text-gray-500 mt-2">
          {is404
            ? "It may have been deleted, or it doesn't belong to your account."
            : error?.message || 'Something went wrong while retrieving this check.'}
        </p>
        <div className="mt-6 flex justify-center gap-3">
          <Link to="/">
            <Button variant="secondary">Go to Dashboard</Button>
          </Link>
          <Button onClick={() => refetch()}>Retry</Button>
        </div>
      </Card>
    );
  }

  const isCompleted = job.status === 'completed';
  const isFailed = job.status === 'failed';
  const isPending = !isCompleted && !isFailed;
  const isNotSpam = job.result?.label === 'not_spam';

  const handleDelete = async () => {
    setIsDeleting(true);
    try {
      await deleteJob(jobId);
      queryClient.invalidateQueries({ queryKey: ['recentJobs'] });
      toast('Check deleted from history.', 'info');
      navigate('/');
    } catch {
      toast('Failed to delete check.', 'error');
    } finally {
      setIsDeleting(false);
      setIsDeleteOpen(false);
    }
  };

  return (
    <div className="max-w-4xl space-y-6">
      <PageHeader
        title={job.subject || '(No subject)'}
        subtitle={`Submitted ${formatDate(job.createdAt || job.created)} · Source: ${
          job.source || 'text'
        }`}
        actions={
          <div className="flex items-center gap-2">
            <Link to="/check/text">
              <Button variant="secondary" className="text-xs">
                Check another email
              </Button>
            </Link>
            <Button
              variant="secondary"
              onClick={() => setIsDeleteOpen(true)}
              className="text-xs text-red-600 hover:text-red-700 hover:bg-red-50"
            >
              Delete
            </Button>
          </div>
        }
      />

      {/* Live in-progress status card with aria-live="polite" */}
      {isPending && (
        <Card className="border-blue-200 dark:border-blue-900 bg-blue-50/50 dark:bg-blue-950/20">
          <div
            className="flex items-center justify-between gap-4 py-2"
            aria-live="polite"
            aria-atomic="true"
          >
            <div className="flex items-center gap-3">
              <JobStatusPill
                status={job.status}
                attempts={job.attempts || 1}
                maxAttempts={job.maxAttempts || 3}
              />
              <span className="text-xs text-gray-600 dark:text-gray-300">
                {job.status === 'queued'
                  ? 'Waiting for an available background worker...'
                  : job.status === 'retrying'
                    ? 'Interrupted — trying check again...'
                    : 'A worker is currently analyzing this email...'}
              </span>
            </div>
            {job.status === 'retrying' && (
              <AttemptsIndicator
                attempts={job.attempts || 2}
                max={job.maxAttempts || 3}
              />
            )}
          </div>
        </Card>
      )}

      {/* Failed state card */}
      {isFailed && (
        <Card className="border-red-200 dark:border-red-900 bg-red-50/50 dark:bg-red-950/20">
          <div className="space-y-3">
            <div className="flex items-center gap-3">
              <JobStatusPill
                status="failed"
                attempts={job.attempts || 3}
                maxAttempts={job.maxAttempts || 3}
              />
              <span className="text-xs font-semibold text-red-800 dark:text-red-200">
                Check could not be completed
              </span>
            </div>
            <p className="text-xs text-red-700 dark:text-red-300">
              The worker encountered an error and exhausted all {job.maxAttempts || 3} retry attempts.
            </p>
            <div className="pt-1">
              <Link to="/check/text">
                <Button variant="secondary" className="text-xs">
                  Try checking again
                </Button>
              </Link>
            </div>
          </div>
        </Card>
      )}

      {/* Completed State: Prediction Card */}
      {isCompleted && job.result && (
        <Card
          title="Prediction Result"
          actions={
            <Button
              variant="secondary"
              onClick={() => setIsReportOpen(true)}
              className="text-xs"
            >
              {job.feedback ? 'View feedback status' : 'This result is wrong'}
            </Button>
          }
        >
          <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-4 border-b border-gray-100 dark:border-gray-800">
              <div>
                <span className="block text-[11px] font-semibold uppercase tracking-wider text-gray-400 mb-1">
                  Classification
                </span>
                <PredictionBadge
                  label={job.result.label}
                  confidence={job.result.probability}
                />
              </div>

              {/* Meta chips */}
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="px-2.5 py-1 rounded-md bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-300 font-medium">
                  Model: {job.classifier || 'Logistic Regression'}
                </span>
                <span className="px-2.5 py-1 rounded-md bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-300 font-medium">
                  Version: {job.modelVersion || 'v1'}
                </span>
                <span className="px-2.5 py-1 rounded-md bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-300 uppercase font-mono">
                  {job.language || 'en'}
                </span>
                {job.processingMs && (
                  <span className="text-gray-400 text-[11px]">
                    {job.processingMs} ms
                  </span>
                )}
              </div>
            </div>

            {/* Confidence bar */}
            <ConfidenceBar
              probability={job.result.probability}
              label={job.result.label}
            />

            {/* Mandatory Disclaimer D1 for Not Spam */}
            {isNotSpam && <DisclaimerBanner variant="D1" />}

            {job.feedback && (
              <div className="p-3 bg-amber-50 dark:bg-amber-950/40 rounded-lg border border-amber-200 dark:border-amber-900 text-xs flex items-center justify-between">
                <span>
                  Report submitted: suggested{' '}
                  <strong className="uppercase">{job.feedback.correctLabel}</strong>
                </span>
                <span className="capitalize font-semibold text-amber-700 dark:text-amber-300">
                  Status: {job.feedback.status || 'pending'}
                </span>
              </div>
            )}
          </div>
        </Card>
      )}

      {/* Explanation / Feature Contribution */}
      {isCompleted && job.result?.explanation && (
        <Card title="Model Influence Explanation">
          <FeatureContributionChart
            features={job.result.explanation.features || []}
          />
        </Card>
      )}

      {/* Link Indicators Card */}
      {isCompleted && job.result && (
        <LinkIndicatorsCard
          links={job.result.links || []}
          linkSummary={job.result.linkSummary}
        />
      )}

      {/* Collapsible Original Email Content */}
      <Card>
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-gray-900 dark:text-gray-100">
            Original Email Content
          </h2>
          <button
            type="button"
            onClick={() => setShowOriginal(!showOriginal)}
            className="text-xs font-semibold text-primary hover:underline cursor-pointer"
          >
            {showOriginal ? 'Hide original content' : 'View original content'}
          </button>
        </div>

        {showOriginal && (
          <div className="mt-4 pt-4 border-t border-gray-100 dark:border-gray-800 space-y-3">
            {job.subject && (
              <div className="text-xs">
                <span className="font-semibold text-gray-500">Subject: </span>
                <span className="font-medium text-gray-900 dark:text-gray-100">
                  {job.subject}
                </span>
              </div>
            )}
            <div>
              <span className="block text-xs font-semibold text-gray-500 mb-1">Body:</span>
              {/* Plain text only, escaped and safe */}
              <div className="bg-gray-50 dark:bg-gray-800/60 p-4 rounded-lg text-xs email-text border border-gray-200 dark:border-gray-700 text-gray-800 dark:text-gray-200 max-h-96 overflow-y-auto">
                {job.body || '(No body text recorded)'}
              </div>
            </div>
          </div>
        )}
      </Card>

      {/* Report Incorrect Modal */}
      <ReportIncorrectModal
        open={isReportOpen}
        onClose={() => setIsReportOpen(false)}
        jobId={jobId}
        currentLabel={job.result?.label || 'spam'}
        existingFeedback={job.feedback}
        onSuccess={(_res) => {
          queryClient.invalidateQueries({ queryKey: ['job', jobId] });
        }}
      />

      {/* Confirm Delete Dialog */}
      <ConfirmDialog
        open={isDeleteOpen}
        title="Delete Check Record"
        message="Are you sure you want to delete this check? This will permanently remove the record from your private history."
        confirmLabel="Delete"
        danger
        loading={isDeleting}
        onConfirm={handleDelete}
        onCancel={() => setIsDeleteOpen(false)}
      />
    </div>
  );
}
