import { useState, useEffect, useCallback, useMemo } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import PageHeader from '../../components/layout/PageHeader';
import Spinner from '../../components/common/Spinner';
import EmptyState from '../../components/common/EmptyState';
import ErrorState from '../../components/common/ErrorState';
import Button from '../../components/common/Button';
import { getReviewQueue, getReviewStats, decide } from '../../api/review';
import { useAuth } from '../../store/AuthContext';
import clsx from 'clsx';

const LANG_LABELS = { en: 'English', bn: 'Bengali', hi: 'Hindi' };

function StatTile({ label, value, tone }) {
  const tones = {
    blue: 'bg-blue-50 dark:bg-blue-950/30 text-blue-700 dark:text-blue-300',
    green: 'bg-green-50 dark:bg-green-950/30 text-green-700 dark:text-green-300',
    red: 'bg-red-50 dark:bg-red-950/30 text-red-700 dark:text-red-400',
    gray: 'bg-gray-50 dark:bg-gray-800 text-gray-700 dark:text-gray-300',
  };
  return (
    <div className={clsx('rounded-xl p-4 border border-gray-200 dark:border-gray-800', tones[tone] || tones.gray)}>
      <div className="text-2xl font-bold">{value ?? '—'}</div>
      <div className="text-xs mt-1 font-medium">{label}</div>
    </div>
  );
}

function LabelBadge({ label }) {
  if (label === 'spam')
    return <span className="px-2 py-0.5 text-xs rounded-full bg-red-100 dark:bg-red-900/40 text-red-700 dark:text-red-300 font-semibold">Spam</span>;
  if (label === 'not_spam')
    return <span className="px-2 py-0.5 text-xs rounded-full bg-green-100 dark:bg-green-900/40 text-green-700 dark:text-green-300 font-semibold">Not spam</span>;
  return <span className="px-2 py-0.5 text-xs rounded-full bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-400">{label}</span>;
}

function ShortcutsHelp() {
  const [open, setOpen] = useState(false);
  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="text-xs text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 underline cursor-pointer"
        aria-expanded={open}
      >
        Keyboard shortcuts
      </button>
      {open && (
        <div className="absolute right-0 top-6 z-20 bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 shadow-lg p-4 text-xs space-y-1 w-48">
          <p><kbd className="font-mono bg-gray-100 dark:bg-gray-800 px-1 rounded">A</kbd> Approve</p>
          <p><kbd className="font-mono bg-gray-100 dark:bg-gray-800 px-1 rounded">R</kbd> Reject</p>
          <p><kbd className="font-mono bg-gray-100 dark:bg-gray-800 px-1 rounded">S</kbd> Skip</p>
          <p><kbd className="font-mono bg-gray-100 dark:bg-gray-800 px-1 rounded">J</kbd> Next</p>
          <p><kbd className="font-mono bg-gray-100 dark:bg-gray-800 px-1 rounded">K</kbd> Previous</p>
        </div>
      )}
    </div>
  );
}

function DetailPanel({ item, onDecide, isPending, myId }) {
  const [finalLabel, setFinalLabel] = useState(item.userSuggestion || item.modelPrediction?.label);
  const [note, setNote] = useState('');

  const isSelf = item.submittedBy === myId;
  const isDecided = item.status !== 'pending';

  return (
    <div className="space-y-5">
      {/* Privacy notice */}
      <div className="p-3 bg-blue-50 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-800 rounded-lg text-xs text-blue-700 dark:text-blue-300">
        🔒 Review only — never log, copy, or share the email content below. Decisions are audited.
      </div>

      {/* Self-review block */}
      {isSelf && (
        <div role="alert" className="p-3 bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-700 rounded-lg text-sm text-amber-800 dark:text-amber-300">
          You cannot review your own report. Skip this item.
        </div>
      )}

      {/* Already decided */}
      {isDecided && (
        <div className="p-3 bg-gray-50 dark:bg-gray-800/50 border border-gray-200 dark:border-gray-700 rounded-lg text-sm text-gray-600 dark:text-gray-400">
          Decision: <strong className="capitalize">{item.status}</strong>
          {item.finalLabel && <> · Final label: <LabelBadge label={item.finalLabel} /></>}
        </div>
      )}

      {/* Email text — escaped, with lang attribute */}
      <div>
        <div className="text-xs font-semibold text-gray-500 uppercase mb-2">Email content</div>
        <div
          lang={item.language}
          className="p-4 bg-gray-50 dark:bg-gray-800/50 rounded-lg border border-gray-200 dark:border-gray-700 text-sm space-y-2"
        >
          <p className="font-semibold text-gray-800 dark:text-gray-200">{item.subject}</p>
          <p className="text-gray-600 dark:text-gray-400 whitespace-pre-wrap">{item.body}</p>
        </div>
      </div>

      {/* Predictions */}
      <div className="grid grid-cols-2 gap-4 text-sm">
        <div className="p-3 rounded-lg border border-gray-200 dark:border-gray-700 space-y-1">
          <p className="text-xs text-gray-500 font-medium">Model prediction</p>
          <LabelBadge label={item.modelPrediction?.label} />
          <p className="text-xs text-gray-400">{Math.round((item.modelPrediction?.probability ?? 0) * 100)}% confidence</p>
        </div>
        <div className="p-3 rounded-lg border border-gray-200 dark:border-gray-700 space-y-1">
          <p className="text-xs text-gray-500 font-medium">User suggestion</p>
          <LabelBadge label={item.userSuggestion} />
          {item.comment && <p className="text-xs text-gray-400 italic">"{item.comment}"</p>}
        </div>
      </div>

      {/* Top features */}
      {item.topFeatures?.length > 0 && (
        <div>
          <p className="text-xs font-semibold text-gray-500 uppercase mb-2">Top influential features</p>
          <div className="space-y-1">
            {item.topFeatures.map((f) => (
              <div key={f.term} className="flex items-center gap-2 text-xs">
                <span className="font-mono w-24 truncate text-gray-700 dark:text-gray-300">{f.term}</span>
                <div className="flex-1 bg-gray-200 dark:bg-gray-700 rounded-full h-1.5 overflow-hidden">
                  <div
                    className={clsx('h-1.5 rounded-full', f.contribution > 0 ? 'bg-red-400' : 'bg-green-400')}
                    style={{ width: `${Math.min(100, Math.abs(f.contribution) * 40)}%` }}
                  />
                </div>
                <span className={f.contribution > 0 ? 'text-red-500' : 'text-green-500'}>
                  {f.contribution > 0 ? '+' : ''}{f.contribution.toFixed(2)}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Final label radios */}
      {!isDecided && !isSelf && (
        <div className="space-y-3">
          <p className="text-xs font-semibold text-gray-500 uppercase">Final label</p>
          <div className="flex gap-3">
            {['spam', 'not_spam'].map((l) => (
              <label key={l} htmlFor={`radio-${item.id}-${l}`} className="flex items-center gap-2 text-sm cursor-pointer">
                <input
                  id={`radio-${item.id}-${l}`}
                  type="radio"
                  name={`finalLabel-${item.id}`}
                  value={l}
                  checked={finalLabel === l}
                  onChange={() => setFinalLabel(l)}
                  className="text-primary focus:ring-primary"
                />
                <LabelBadge label={l} />
              </label>
            ))}
          </div>

          {/* Reviewer note */}
          <div>
            <label className="block text-xs font-medium text-gray-500 mb-1" htmlFor={`note-${item.id}`}>
              Reviewer note (optional)
            </label>
            <textarea
              id={`note-${item.id}`}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              rows={2}
              placeholder="Add context for the training log…"
              className="w-full text-sm border border-gray-300 dark:border-gray-700 rounded-md px-3 py-2 bg-white dark:bg-gray-900 focus:outline-none focus:ring-2 focus:ring-primary resize-none"
            />
          </div>

          {/* Action buttons */}
          <div className="flex gap-2 flex-wrap">
            <Button
              variant="primary"
              disabled={isPending}
              loading={isPending}
              onClick={() => onDecide(item.id, { decision: 'approved', finalLabel, note })}
            >
              ✓ Approve
            </Button>
            <Button
              variant="danger"
              disabled={isPending}
              onClick={() => onDecide(item.id, { decision: 'rejected', finalLabel, note })}
            >
              ✕ Reject
            </Button>
            <Button
              variant="secondary"
              disabled={isPending}
              onClick={() => onDecide(item.id, { decision: 'skipped', finalLabel: null, note: '' })}
            >
              Skip
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

export default function FeedbackReviewPage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  const [filters, setFilters] = useState({ status: 'pending', language: '', label: '' });
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [toast, setToast] = useState(null);
  const [mobileDetail, setMobileDetail] = useState(false);

  const { data: queueData, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['review', 'queue', filters],
    queryFn: () => getReviewQueue(filters),
  });

  const { data: statsData } = useQuery({
    queryKey: ['review', 'stats'],
    queryFn: getReviewStats,
    refetchInterval: 10000,
  });

  const items = useMemo(() => queueData?.data || [], [queueData]);
  const stats = statsData;

  const decideMutation = useMutation({
    mutationFn: ({ id, body }) => decide(id, body),
    onSuccess: (_, { body }) => {
      const labels = { approved: 'Approved ✓', rejected: 'Rejected ✕', skipped: 'Skipped →' };
      setToast(labels[body.decision] || 'Done');
      setTimeout(() => setToast(null), 2500);
      queryClient.invalidateQueries({ queryKey: ['review'] });
      setSelectedIndex((i) => Math.min(i, items.length - 2));
    },
    onError: (err) => {
      if (err?.response?.status === 409) {
        setToast('Already reviewed by someone else — refreshing…');
        setTimeout(() => { setToast(null); refetch(); }, 2500);
      }
    },
  });

  const handleDecide = useCallback((id, body) => {
    decideMutation.mutate({ id, body });
  }, [decideMutation]);

  // Keyboard shortcuts
  useEffect(() => {
    const onKey = (e) => {
      const tag = document.activeElement?.tagName;
      if (tag === 'TEXTAREA' || tag === 'INPUT') return;
      const item = items[selectedIndex];
      if (!item || item.status !== 'pending') return;
      if (e.key === 'a' || e.key === 'A') {
        handleDecide(item.id, { decision: 'approved', finalLabel: item.userSuggestion || item.modelPrediction?.label, note: '' });
      } else if (e.key === 'r' || e.key === 'R') {
        handleDecide(item.id, { decision: 'rejected', finalLabel: item.modelPrediction?.label, note: '' });
      } else if (e.key === 's' || e.key === 'S') {
        handleDecide(item.id, { decision: 'skipped', finalLabel: null, note: '' });
      } else if (e.key === 'j' || e.key === 'J') {
        setSelectedIndex((i) => Math.min(i + 1, items.length - 1));
      } else if (e.key === 'k' || e.key === 'K') {
        setSelectedIndex((i) => Math.max(i - 1, 0));
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [items, selectedIndex, handleDecide]);

  const selectedItem = items[selectedIndex];

  // Imbalance hint
  const byLang = stats?.approvedByLanguage || {};
  const langValues = Object.values(byLang).filter((v) => v > 0);
  const showImbalanceHint = langValues.length > 1 && Math.max(...langValues) > Math.min(...langValues) * 2;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <PageHeader
          title="Feedback Review"
          description="Review user-reported incorrect predictions and curate retraining candidates."
        />
        <ShortcutsHelp />
      </div>

      {/* Toast */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-6 right-6 z-50 px-4 py-3 rounded-xl bg-gray-900 dark:bg-white text-white dark:text-gray-900 text-sm font-medium shadow-xl"
        >
          {toast}
        </div>
      )}

      {/* Stats */}
      {stats && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <StatTile label="Pending" value={stats.pending} tone="blue" />
          <StatTile label="Approved" value={stats.approved} tone="green" />
          <StatTile label="Rejected" value={stats.rejected} tone="red" />
          <div className="col-span-2 sm:col-span-1 rounded-xl p-4 border border-gray-200 dark:border-gray-800 bg-gray-50 dark:bg-gray-800">
            <div className="text-xs font-semibold text-gray-500 mb-2 uppercase">Approved by language</div>
            <div className="space-y-0.5 text-xs">
              {Object.entries(byLang).map(([lang, count]) => (
                <div key={lang} className="flex justify-between">
                  <span className="text-gray-600 dark:text-gray-400">{LANG_LABELS[lang] || lang}</span>
                  <span className="font-semibold">{count}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Imbalance hint */}
      {showImbalanceHint && (
        <div className="p-3 bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-700 rounded-lg text-sm text-amber-700 dark:text-amber-300">
          ℹ️ Approved corrections are unevenly distributed across languages — consider prioritising under-represented languages.
        </div>
      )}

      {/* Filters */}
      <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 p-4 shadow-sm flex flex-wrap gap-3 items-end">
        <div>
          <label htmlFor="filter-review-status" className="block text-xs font-medium text-gray-500 mb-1">Status</label>
          <select
            id="filter-review-status"
            value={filters.status}
            onChange={(e) => { setFilters((f) => ({ ...f, status: e.target.value })); setSelectedIndex(0); }}
            className="text-sm border border-gray-300 dark:border-gray-700 rounded-md px-3 py-1.5 bg-white dark:bg-gray-900 focus:outline-none focus:ring-2 focus:ring-primary"
          >
            <option value="pending">Pending</option>
            <option value="approved">Approved</option>
            <option value="rejected">Rejected</option>
            <option value="all">All</option>
          </select>
        </div>
        <div>
          <label htmlFor="filter-review-language" className="block text-xs font-medium text-gray-500 mb-1">Language</label>
          <select
            id="filter-review-language"
            value={filters.language}
            onChange={(e) => { setFilters((f) => ({ ...f, language: e.target.value })); setSelectedIndex(0); }}
            className="text-sm border border-gray-300 dark:border-gray-700 rounded-md px-3 py-1.5 bg-white dark:bg-gray-900 focus:outline-none focus:ring-2 focus:ring-primary"
          >
            <option value="">Any language</option>
            <option value="en">English</option>
            <option value="bn">Bengali</option>
            <option value="hi">Hindi</option>
          </select>
        </div>
        <div>
          <label htmlFor="filter-review-label" className="block text-xs font-medium text-gray-500 mb-1">Predicted label</label>
          <select
            id="filter-review-label"
            value={filters.label}
            onChange={(e) => { setFilters((f) => ({ ...f, label: e.target.value })); setSelectedIndex(0); }}
            className="text-sm border border-gray-300 dark:border-gray-700 rounded-md px-3 py-1.5 bg-white dark:bg-gray-900 focus:outline-none focus:ring-2 focus:ring-primary"
          >
            <option value="">Any result</option>
            <option value="spam">Spam</option>
            <option value="not_spam">Not spam</option>
          </select>
        </div>
      </div>

      {/* Master-detail layout */}
      {isLoading ? (
        <div className="py-16 flex justify-center"><Spinner label="Loading review queue…" /></div>
      ) : isError ? (
        <ErrorState message={error?.message || 'Could not load review queue.'} onRetry={refetch} />
      ) : items.length === 0 ? (
        <EmptyState
          title="No items to review"
          message={filters.status === 'pending' ? 'The queue is empty — check back later.' : 'No items match the current filters.'}
        />
      ) : (
        <div className="flex gap-4 h-[calc(100vh-22rem)] min-h-96">
          {/* Item list (left) */}
          <div className={clsx('flex flex-col border border-gray-200 dark:border-gray-800 rounded-xl bg-white dark:bg-gray-900 shadow-sm overflow-hidden', mobileDetail ? 'hidden md:flex' : 'flex', 'md:w-72 w-full')}>
            <div className="px-3 py-2 border-b border-gray-100 dark:border-gray-800 text-xs text-gray-500 font-semibold">
              {items.length} item{items.length !== 1 ? 's' : ''}
            </div>
            <div className="flex-1 overflow-y-auto divide-y divide-gray-100 dark:divide-gray-800">
              {items.map((item, i) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => { setSelectedIndex(i); setMobileDetail(true); }}
                  className={clsx(
                    'w-full text-left px-3 py-3 hover:bg-gray-50 dark:hover:bg-gray-800/50 transition-colors cursor-pointer',
                    i === selectedIndex ? 'bg-blue-50/60 dark:bg-blue-950/20 border-l-2 border-primary' : '',
                  )}
                >
                  <div className="flex items-center justify-between gap-1 mb-1">
                    <span className="text-[11px] uppercase font-mono text-gray-400">{item.language}</span>
                    <LabelBadge label={item.modelPrediction?.label} />
                  </div>
                  <p className="text-sm font-medium text-gray-800 dark:text-gray-200 truncate">{item.subject}</p>
                  <p className="text-xs text-gray-500 truncate mt-0.5">{item.comment}</p>
                </button>
              ))}
            </div>
          </div>

          {/* Detail panel (right) */}
          <div className={clsx('flex-1 border border-gray-200 dark:border-gray-800 rounded-xl bg-white dark:bg-gray-900 shadow-sm overflow-y-auto p-5', mobileDetail ? 'flex flex-col' : 'hidden md:block')}>
            {mobileDetail && (
              <button
                type="button"
                onClick={() => setMobileDetail(false)}
                className="md:hidden mb-3 text-sm text-primary font-semibold cursor-pointer"
              >
                ← Back to list
              </button>
            )}
            {selectedItem ? (
              <DetailPanel
                key={selectedItem.id}
                item={selectedItem}
                onDecide={handleDecide}
                isPending={decideMutation.isPending}
                myId={user?.id}
              />
            ) : (
              <div className="text-sm text-gray-500 text-center py-8">Select an item to review</div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
