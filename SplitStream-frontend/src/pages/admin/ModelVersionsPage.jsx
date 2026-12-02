import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  Legend,
  ReferenceLine,
  ResponsiveContainer,
} from 'recharts';
import PageHeader from '../../components/layout/PageHeader';
import Button from '../../components/common/Button';
import ConfirmDialog from '../../components/common/ConfirmDialog';
import Spinner from '../../components/common/Spinner';
import ErrorState from '../../components/common/ErrorState';
import {
  listModels,
  retrain,
  deployModel,
  rollbackModel,
  compareModels,
} from '../../api/models';
import clsx from 'clsx';

const F1_TARGET = 0.9;
const LANGS = ['en', 'bn', 'hi'];
const LANG_LABELS = { en: 'English', bn: 'Bengali', hi: 'Hindi' };
const MIN_N = 200;

function StatusBadge({ status }) {
  const cfg = {
    active: 'bg-green-100 dark:bg-green-900/40 text-green-700 dark:text-green-300',
    candidate: 'bg-blue-100 dark:bg-blue-900/40 text-blue-700 dark:text-blue-300',
    previous: 'bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-400',
    training: 'bg-amber-100 dark:bg-amber-900/40 text-amber-700 dark:text-amber-300',
  };
  return (
    <span className={clsx('px-2 py-0.5 rounded-full text-xs font-semibold capitalize', cfg[status] || cfg.previous)}>
      {status}
    </span>
  );
}

function MetricRow({ label, value, n, target }) {
  const below = value !== undefined && value < target;
  const smallSample = n !== undefined && n < MIN_N;
  return (
    <div className="flex items-center justify-between py-1 text-sm border-b border-gray-100 dark:border-gray-800 last:border-0">
      <span className="text-gray-600 dark:text-gray-400">{label}</span>
      <div className="flex items-center gap-2">
        {smallSample && (
          <span className="text-[11px] text-amber-500" title="Small sample — treat with caution">⚠ n={n}</span>
        )}
        <span className={clsx('font-mono font-semibold', below ? 'text-amber-600 dark:text-amber-400' : 'text-gray-900 dark:text-gray-100')}>
          {value !== undefined ? value.toFixed(3) : '—'}
          {below && ' ↓'}
        </span>
      </div>
    </div>
  );
}

function MetricsTable({ metrics }) {
  if (!metrics) return <p className="text-sm text-gray-400">No metrics available.</p>;
  return (
    <div className="space-y-4">
      {LANGS.map((lang) => {
        const m = metrics[lang];
        if (!m) return null;
        return (
          <div key={lang}>
            <p className="text-xs font-semibold uppercase text-gray-500 mb-1">{LANG_LABELS[lang]} (n={m.n})</p>
            {m.n < MIN_N && (
              <p className="text-xs text-amber-600 dark:text-amber-400 mb-1">Small sample — treat with caution.</p>
            )}
            <MetricRow label="Precision" value={m.precision} n={m.n} target={F1_TARGET} />
            <MetricRow label="Recall" value={m.recall} n={m.n} target={F1_TARGET} />
            <MetricRow label="F1 (measured)" value={m.f1} n={m.n} target={F1_TARGET} />
            <MetricRow label="Accuracy" value={m.accuracy} n={m.n} target={F1_TARGET} />
            <MetricRow label="False-positive rate" value={m.fpr} n={m.n} target={1} />
          </div>
        );
      })}
    </div>
  );
}

function CompareChart({ modelA, modelB }) {
  if (!modelA?.metrics || !modelB?.metrics) return null;
  const rows = LANGS.map((lang) => ({
    language: LANG_LABELS[lang],
    [modelA.version]: modelA.metrics[lang]?.f1,
    [modelB.version]: modelB.metrics[lang]?.f1,
  }));

  // Data table for screen readers
  return (
    <div className="space-y-4">
      <ResponsiveContainer width="100%" height={260}>
        <BarChart data={rows} margin={{ top: 10, right: 20, left: 0, bottom: 0 }}>
          <XAxis dataKey="language" tick={{ fontSize: 12 }} />
          <YAxis domain={[0, 1]} tick={{ fontSize: 12 }} />
          <Tooltip formatter={(v) => v?.toFixed(3)} />
          <Legend />
          <ReferenceLine y={F1_TARGET} strokeDasharray="4 4" stroke="#f59e0b" label={{ value: 'Target 0.90', position: 'right', fontSize: 11, fill: '#f59e0b' }} />
          <Bar dataKey={modelA.version} fill="#3b82f6" />
          <Bar dataKey={modelB.version} fill="#8b5cf6" />
        </BarChart>
      </ResponsiveContainer>

      {/* Accessible table alternative */}
      <details className="text-xs">
        <summary className="cursor-pointer text-gray-500 hover:text-gray-700 dark:hover:text-gray-300">Show data table</summary>
        <table className="mt-2 w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-gray-200 dark:border-gray-700 text-gray-500">
              <th className="py-1 pr-3">Language</th>
              <th className="py-1 pr-3">{modelA.version} F1</th>
              <th className="py-1 pr-3">{modelB.version} F1</th>
              <th className="py-1">Δ</th>
            </tr>
          </thead>
          <tbody>
            {LANGS.map((lang) => {
              const a = modelA.metrics[lang]?.f1;
              const b = modelB.metrics[lang]?.f1;
              const delta = a !== undefined && b !== undefined ? (b - a).toFixed(3) : '—';
              return (
                <tr key={lang} className="border-b border-gray-100 dark:border-gray-800">
                  <td className="py-1 pr-3">{LANG_LABELS[lang]}</td>
                  <td className="py-1 pr-3 font-mono">{a?.toFixed(3) ?? '—'}</td>
                  <td className="py-1 pr-3 font-mono">{b?.toFixed(3) ?? '—'}</td>
                  <td className={clsx('py-1 font-mono', delta > 0 ? 'text-green-600' : delta < 0 ? 'text-red-500' : 'text-gray-400')}>{delta}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </details>
    </div>
  );
}

export default function ModelVersionsPage() {
  const queryClient = useQueryClient();
  const [showRetrain, setShowRetrain] = useState(false);
  const [showDeploy, setShowDeploy] = useState(null); // version
  const [showRollback, setShowRollback] = useState(null);
  const [compareA, setCompareA] = useState('');
  const [compareB, setCompareB] = useState('');
  const [drawerVersion, setDrawerVersion] = useState(null);
  const [compareOpen, setCompareOpen] = useState(false);
  const [toast, setToast] = useState(null);

  const showToast = (msg) => { setToast(msg); setTimeout(() => setToast(null), 3000); };

  const { data: modelsData, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['admin', 'models'],
    queryFn: listModels,
    refetchInterval: (query) => {
      const ms = query.state.data || [];
      const deploying = ms.some((m) => m.deployState && m.deployState !== 'idle');
      return deploying ? 2000 : false;
    },
  });

  const { data: compareData } = useQuery({
    queryKey: ['admin', 'models', 'compare', compareA, compareB],
    queryFn: () => compareModels(compareA, compareB),
    enabled: !!(compareA && compareB && compareOpen),
  });

  const models = modelsData || [];
  const activeModel = models.find((m) => m.status === 'active');
  const previousModel = models.find((m) => m.status === 'previous');
  const isDeploying = models.some((m) => m.deployState && m.deployState !== 'idle');
  const deployingModel = models.find((m) => m.deployState && m.deployState !== 'idle');

  const retrainMutation = useMutation({
    mutationFn: (body) => retrain(body),
    onSuccess: () => { showToast('Retraining started — a new candidate will appear shortly.'); queryClient.invalidateQueries({ queryKey: ['admin', 'models'] }); setShowRetrain(false); },
  });

  const deployMutation = useMutation({
    mutationFn: (version) => deployModel(version),
    onSuccess: () => { showToast('Deploying…'); queryClient.invalidateQueries({ queryKey: ['admin', 'models'] }); setShowDeploy(null); },
    onError: (err) => { showToast(err?.response?.data?.error?.message || 'Deploy failed.'); setShowDeploy(null); },
  });

  const rollbackMutation = useMutation({
    mutationFn: (version) => rollbackModel(version),
    onSuccess: () => { showToast(`Rolled back to ${showRollback}.`); queryClient.invalidateQueries({ queryKey: ['admin', 'models'] }); setShowRollback(null); },
  });

  const drawerModel = models.find((m) => m.version === drawerVersion);

  if (isLoading) return <div className="py-16 flex justify-center"><Spinner label="Loading models…" /></div>;
  if (isError) return <ErrorState message={error?.message || 'Could not load models.'} onRetry={refetch} />;

  return (
    <div className="space-y-4">
      {/* Toast */}
      {toast && (
        <div role="status" aria-live="polite" className="fixed bottom-6 right-6 z-50 px-4 py-3 rounded-xl bg-gray-900 dark:bg-white text-white dark:text-gray-900 text-sm font-medium shadow-xl">
          {toast}
        </div>
      )}

      <div className="flex items-start justify-between gap-4 flex-wrap">
        <PageHeader
          title="Model Versions"
          description="Inspect, compare, and promote spam classification models."
        />
        <Button onClick={() => setShowRetrain(true)} disabled={isDeploying}>
          Retrain from approved feedback
        </Button>
      </div>

      {/* Deploying progress panel */}
      {isDeploying && deployingModel && (
        <div role="status" className="p-4 rounded-xl border border-blue-200 dark:border-blue-800 bg-blue-50 dark:bg-blue-950/30 text-sm space-y-2">
          <p className="font-semibold text-blue-700 dark:text-blue-300">
            Deploying {deployingModel.version}…
          </p>
          <div className="flex items-center gap-4 text-xs text-blue-600 dark:text-blue-400">
            {['draining', 'switching', 'done'].map((phase) => (
              <span key={phase} className={clsx('capitalize', deployingModel.deployState === phase ? 'font-bold underline' : 'opacity-50')}>
                {phase}
              </span>
            ))}
          </div>
          <p className="text-xs text-blue-500">All other model actions are disabled during deployment.</p>
        </div>
      )}

      {/* Active model card */}
      {activeModel && (
        <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 p-5 shadow-sm space-y-4">
          <div className="flex items-center justify-between flex-wrap gap-3">
            <div>
              <h2 className="font-semibold text-gray-800 dark:text-gray-200">Active model</h2>
              <p className="text-sm text-gray-500">
                {activeModel.version} · {activeModel.classifier?.replace('_', ' ')} ·
                Deployed {activeModel.deployedAt ? new Date(activeModel.deployedAt).toLocaleDateString() : '—'}
              </p>
            </div>
            <div className="flex gap-2">
              <Button variant="secondary" onClick={() => setDrawerVersion(activeModel.version)}>
                Evaluation details
              </Button>
              {previousModel && (
                <Button
                  variant="secondary"
                  disabled={isDeploying}
                  onClick={() => setShowRollback(previousModel.version)}
                >
                  Roll back to {previousModel.version}
                </Button>
              )}
            </div>
          </div>
          <MetricsTable metrics={activeModel.metrics} />
        </div>
      )}

      {/* Versions table */}
      <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 shadow-sm overflow-hidden">
        <div className="px-5 py-3 border-b border-gray-100 dark:border-gray-800 flex items-center justify-between">
          <h2 className="font-semibold text-sm text-gray-700 dark:text-gray-300">All versions</h2>
          <Button variant="secondary" size="sm" onClick={() => setCompareOpen((o) => !o)}>
            {compareOpen ? 'Hide compare' : 'Compare versions'}
          </Button>
        </div>

        {/* Compare picker */}
        {compareOpen && (
          <div className="px-5 py-4 border-b border-gray-100 dark:border-gray-800 space-y-4">
            <div className="flex gap-3 flex-wrap items-end">
              <div>
                <label htmlFor="compare-version-a" className="block text-xs text-gray-500 mb-1">Version A</label>
                <select
                  id="compare-version-a"
                  value={compareA}
                  onChange={(e) => setCompareA(e.target.value)}
                  className="text-sm border border-gray-300 dark:border-gray-700 rounded-md px-3 py-1.5 bg-white dark:bg-gray-900 focus:outline-none focus:ring-2 focus:ring-primary"
                >
                  <option value="">Select…</option>
                  {models.map((m) => <option key={m.version} value={m.version}>{m.version}</option>)}
                </select>
              </div>
              <div>
                <label htmlFor="compare-version-b" className="block text-xs text-gray-500 mb-1">Version B</label>
                <select
                  id="compare-version-b"
                  value={compareB}
                  onChange={(e) => setCompareB(e.target.value)}
                  className="text-sm border border-gray-300 dark:border-gray-700 rounded-md px-3 py-1.5 bg-white dark:bg-gray-900 focus:outline-none focus:ring-2 focus:ring-primary"
                >
                  <option value="">Select…</option>
                  {models.map((m) => <option key={m.version} value={m.version}>{m.version}</option>)}
                </select>
              </div>
            </div>
            {compareData && (
              <div>
                <p className="text-xs font-semibold text-gray-500 uppercase mb-2">F1 by language — project target 0.90 (not a guarantee)</p>
                <CompareChart modelA={compareData.a} modelB={compareData.b} />
              </div>
            )}
          </div>
        )}

        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-gray-50 dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700">
              <tr className="text-xs text-gray-500 uppercase tracking-wider">
                <th className="px-4 py-3 font-semibold">Version</th>
                <th className="px-4 py-3 font-semibold">Classifier</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="px-4 py-3 font-semibold">Trained at</th>
                <th className="px-4 py-3 font-semibold">F1 (en/bn/hi)</th>
                <th className="px-4 py-3 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
              {models.map((model) => {
                const f1 = LANGS.map((l) => model.metrics?.[l]?.f1?.toFixed(2) ?? '—').join(' / ');
                const anyBelowTarget = LANGS.some((l) => model.metrics?.[l]?.f1 < F1_TARGET);
                const canDeploy = model.status === 'candidate' && model.evaluationPassed && !isDeploying;
                return (
                  <tr key={model.version} className="hover:bg-gray-50/70 dark:hover:bg-gray-800/40 transition-colors">
                    <td className="px-4 py-3 font-mono text-xs font-semibold text-gray-800 dark:text-gray-200">{model.version}</td>
                    <td className="px-4 py-3 text-xs capitalize text-gray-600 dark:text-gray-400">{model.classifier?.replace('_', ' ')}</td>
                    <td className="px-4 py-3"><StatusBadge status={model.status} /></td>
                    <td className="px-4 py-3 text-xs text-gray-400">{model.trainedAt ? new Date(model.trainedAt).toLocaleDateString() : '—'}</td>
                    <td className={clsx('px-4 py-3 font-mono text-xs', anyBelowTarget ? 'text-amber-600 dark:text-amber-400' : 'text-gray-700 dark:text-gray-300')}>
                      {f1}
                      {anyBelowTarget && ' ↓'}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="flex items-center justify-end gap-2 flex-wrap">
                        <button
                          type="button"
                          onClick={() => setDrawerVersion(model.version)}
                          className="text-xs text-primary hover:underline cursor-pointer"
                        >
                          Details
                        </button>
                        <button
                          type="button"
                          onClick={() => { setCompareA(activeModel?.version || ''); setCompareB(model.version); setCompareOpen(true); }}
                          className="text-xs text-gray-500 hover:text-gray-700 dark:hover:text-gray-300 hover:underline cursor-pointer"
                        >
                          Compare
                        </button>
                        {model.status === 'candidate' && (
                          canDeploy ? (
                            <button
                              type="button"
                              onClick={() => setShowDeploy(model.version)}
                              className="text-xs font-semibold text-green-600 dark:text-green-400 hover:underline cursor-pointer"
                            >
                              Deploy
                            </button>
                          ) : (
                            <span className="text-xs text-gray-400" title="Evaluation not passed or deployment in progress">
                              {model.evaluationPassed === false ? 'Eval failed' : 'Deploy unavailable'}
                            </span>
                          )
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Evaluation drawer */}
      {drawerVersion && drawerModel && (
        <div className="fixed inset-0 z-50 flex justify-end" aria-modal="true" role="dialog" aria-label="Evaluation details">
          <div className="fixed inset-0 bg-black/40" aria-hidden="true" onClick={() => setDrawerVersion(null)} />
          <div className="relative bg-white dark:bg-gray-900 w-full max-w-md border-l border-gray-200 dark:border-gray-800 overflow-y-auto p-6 space-y-5 shadow-xl">
            <div className="flex items-center justify-between">
              <h2 className="font-bold text-gray-900 dark:text-gray-100">
                {drawerModel.version} — Measured evaluation
              </h2>
              <button type="button" onClick={() => setDrawerVersion(null)} className="text-gray-400 hover:text-gray-700 dark:hover:text-gray-300 cursor-pointer" aria-label="Close">✕</button>
            </div>
            <p className="text-xs text-gray-500">Classifier: {drawerModel.classifier?.replace('_', ' ')} · Trained: {drawerModel.trainedAt ? new Date(drawerModel.trainedAt).toLocaleDateString() : '—'}</p>
            <p className="text-xs text-amber-600 dark:text-amber-400">Project target F1 ≥ {F1_TARGET} is a goal, not a guarantee. Metrics below target are shown in amber.</p>
            <MetricsTable metrics={drawerModel.metrics} />
          </div>
        </div>
      )}

      {/* Retrain confirm */}
      <ConfirmDialog
        open={showRetrain}
        title="Retrain model?"
        description={`This will queue a new training run using all approved feedback corrections. The resulting candidate model will NOT be used until you explicitly deploy it.`}
        confirmLabel="Start retraining"
        onConfirm={() => retrainMutation.mutate({ useApprovedFeedback: true })}
        onCancel={() => setShowRetrain(false)}
      />

      {/* Deploy confirm */}
      <ConfirmDialog
        open={!!showDeploy}
        title={`Deploy ${showDeploy}?`}
        description={`This will make ${showDeploy} the active model. The current active model becomes the rollback target. The deployment takes a few seconds while workers drain.`}
        confirmLabel="Deploy"
        onConfirm={() => deployMutation.mutate(showDeploy)}
        onCancel={() => setShowDeploy(null)}
      />

      {/* Rollback confirm */}
      <ConfirmDialog
        open={!!showRollback}
        title={`Roll back to ${showRollback}?`}
        description={`The active model will be replaced by ${showRollback}. The current model will remain available but will not be used.`}
        confirmLabel="Roll back"
        destructive
        onConfirm={() => rollbackMutation.mutate(showRollback)}
        onCancel={() => setShowRollback(null)}
      />
    </div>
  );
}
