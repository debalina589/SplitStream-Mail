import { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from 'recharts';
import PageHeader from '../../components/layout/PageHeader';
import Button from '../../components/common/Button';
import FormField from '../../components/common/FormField';
import Spinner from '../../components/common/Spinner';
import ErrorState from '../../components/common/ErrorState';
import { getWorkers, updateScaling, getEvents } from '../../api/workers';
import { useConfig } from '../../hooks/useConfig';
import clsx from 'clsx';

const MAX_CHART_POINTS = 360;

const EVENT_TYPES = ['', 'scale_up', 'scale_down', 'worker_failed', 'job_retried', 'job_failed'];
const EVENT_LABELS = {
  scale_up: 'Scale up',
  scale_down: 'Scale down',
  worker_failed: 'Worker failed',
  job_retried: 'Job retried',
  job_failed: 'Job failed',
};
const EVENT_COLORS = {
  scale_up: 'text-green-600 dark:text-green-400',
  scale_down: 'text-blue-600 dark:text-blue-400',
  worker_failed: 'text-red-600 dark:text-red-400',
  job_retried: 'text-amber-600 dark:text-amber-400',
  job_failed: 'text-red-500 dark:text-red-400',
};

function Tile({ label, value, sub, tone, tooltip }) {
  const tones = {
    blue: 'bg-blue-50 dark:bg-blue-950/30 text-blue-700 dark:text-blue-300',
    amber: 'bg-amber-50 dark:bg-amber-950/30 text-amber-700 dark:text-amber-300',
    red: 'bg-red-50 dark:bg-red-950/30 text-red-700 dark:text-red-400',
    green: 'bg-green-50 dark:bg-green-950/30 text-green-700 dark:text-green-300',
    gray: 'bg-gray-50 dark:bg-gray-800 text-gray-700 dark:text-gray-300',
  };
  return (
    <div className={clsx('rounded-xl p-4 border border-gray-200 dark:border-gray-800', tones[tone] || tones.gray)} title={tooltip}>
      <div className="text-2xl font-bold">{value ?? '—'}</div>
      <div className="text-xs font-medium mt-0.5">{label}</div>
      {sub && <div className="text-[11px] opacity-70 mt-0.5">{sub}</div>}
    </div>
  );
}

function WorkerStatusBadge({ status }) {
  const cfg = {
    busy: 'bg-blue-100 dark:bg-blue-900/40 text-blue-700 dark:text-blue-300',
    idle: 'bg-green-100 dark:bg-green-900/40 text-green-700 dark:text-green-300',
    stopping: 'bg-amber-100 dark:bg-amber-900/40 text-amber-700 dark:text-amber-300',
    failed: 'bg-red-100 dark:bg-red-900/40 text-red-700 dark:text-red-400',
  };
  return (
    <span className={clsx('px-2 py-0.5 rounded-full text-xs font-semibold capitalize', cfg[status] || cfg.idle)}>
      {status}
    </span>
  );
}

function buildScalingSchema(hardCap) {
  return z
    .object({
      min: z.number({ invalid_type_error: 'Required' }).int().min(1, 'At least 1'),
      max: z.number({ invalid_type_error: 'Required' }).int().min(1, 'At least 1'),
      scaleUpQueueThreshold: z
        .number({ invalid_type_error: 'Required' })
        .int()
        .min(1, 'At least 1'),
      cooldownSeconds: z
        .number({ invalid_type_error: 'Required' })
        .int()
        .min(10, 'At least 10 seconds'),
    })
    .refine((v) => v.min <= v.max, {
      path: ['max'],
      message: 'Max must be at least min.',
    })
    .refine((v) => v.max <= hardCap, {
      path: ['max'],
      message: `Maximum allowed is ${hardCap}.`,
    });
}

export default function WorkersScalingPage() {
  const queryClient = useQueryClient();
  const { data: config } = useConfig();
  const hardCap = config?.maxWorkers ?? 8;

  const [paused, setPaused] = useState(false);
  const [simulate, setSimulate] = useState(false);
  const [eventFilter, setEventFilter] = useState('');
  const [toast, setToast] = useState(null);
  const [chartData, setChartData] = useState(() => {
    try {
      const saved = sessionStorage.getItem('workers_chart');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const showToast = (msg) => { setToast(msg); setTimeout(() => setToast(null), 3000); };

  const { data, dataUpdatedAt, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['admin', 'workers', simulate],
    queryFn: () => getWorkers(simulate ? { simulate: 'failure' } : {}),
    refetchInterval: paused ? false : 5000,
    enabled: !paused || undefined,
  });

  useEffect(() => {
    const unsubscribe = queryClient.getQueryCache().subscribe((event) => {
      if (
        event?.type === 'updated' &&
        event.query.queryKey[0] === 'admin' &&
        event.query.queryKey[1] === 'workers' &&
        event.action.type === 'success'
      ) {
        const d = event.action.data;
        const point = {
          time: new Date().toLocaleTimeString(),
          queue: d?.queue?.waiting ?? 0,
          workers: d?.workers?.filter((w) => w.status !== 'stopping').length ?? 0,
        };
        setChartData((prev) => {
          const next = [...prev, point].slice(-MAX_CHART_POINTS);
          try { sessionStorage.setItem('workers_chart', JSON.stringify(next)); } catch { /* ignore */ }
          return next;
        });
      }
    });
    return unsubscribe;
  }, [queryClient]);

  // Pause polling when tab hidden
  useEffect(() => {
    const onVis = () => { if (document.visibilityState === 'hidden') setPaused(true); };
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, []);

  const { data: events } = useQuery({
    queryKey: ['admin', 'workers', 'events', eventFilter],
    queryFn: () => getEvents({ limit: 50, type: eventFilter || undefined }),
    refetchInterval: paused ? false : 5000,
  });

  const scalingSchema = buildScalingSchema(hardCap);

  const { register, handleSubmit, reset, formState: { errors, isDirty } } = useForm({
    resolver: zodResolver(scalingSchema),
    defaultValues: data?.scaling || { min: 1, max: 4, scaleUpQueueThreshold: 10, cooldownSeconds: 30 },
  });

  // Reset form when data loads
  useEffect(() => {
    if (data?.scaling) reset(data.scaling);
  }, [data?.scaling, reset]);

  const scalingMutation = useMutation({
    mutationFn: updateScaling,
    onSuccess: (returned) => {
      showToast('Scaling configuration saved.');
      reset(returned);
      queryClient.invalidateQueries({ queryKey: ['admin', 'workers'] });
    },
    onError: () => showToast('Failed to save configuration.'),
  });

  const workersList = data?.workers || [];
  const queue = data?.queue || {};
  const perf = data?.performance || {};
  const activeModel = workersList[0]?.modelVersion;
  const hasVersionMismatch = workersList.some((w) => w.modelVersion !== activeModel);

  if (isLoading) return <div className="py-16 flex justify-center"><Spinner label="Loading workers…" /></div>;
  if (isError) return <ErrorState message={error?.message || 'Could not load workers.'} onRetry={refetch} />;

  const queueDown = !data;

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
          title="Workers & Scaling"
          description="Monitor queue depth and scale background workers."
        />
        <div className="flex items-center gap-3">
          {dataUpdatedAt > 0 && (
            <span className="text-xs text-gray-400">Updated {new Date(dataUpdatedAt).toLocaleTimeString()}</span>
          )}
          <Button variant="secondary" onClick={() => setPaused((p) => !p)}>
            {paused ? '▶ Resume' : '⏸ Pause'}
          </Button>
          <Button variant="secondary" onClick={() => setSimulate((s) => !s)}>
            {simulate ? 'Stop simulation' : '⚡ Simulate failure'}
          </Button>
        </div>
      </div>

      {/* Queue unavailable banner */}
      {queueDown && (
        <div role="alert" className="p-4 rounded-xl bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-800 text-sm text-red-700 dark:text-red-400 font-semibold">
          ❌ Queue unavailable. New checks are paused.
        </div>
      )}

      {/* Simulation active notice */}
      {simulate && (
        <div role="status" className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-700 text-sm text-amber-700 dark:text-amber-300">
          ⚡ Failure simulation active — worker w1 is marked failing; jobs are retried on other workers.
        </div>
      )}

      {/* Queue tiles */}
      <div>
        <h2 className="text-xs font-semibold uppercase text-gray-500 mb-3">Queue</h2>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <Tile label="Waiting" value={queue.waiting ?? 0} tone="blue" tooltip="Jobs waiting in the queue to be picked up" />
          <Tile label="In flight" value={queue.inFlight ?? 0} tone="amber" tooltip="Jobs currently being processed by workers" />
          <Tile label="Retrying" value={queue.retrying ?? 0} tone="amber" tooltip="Jobs queued for retry after a transient failure" />
          <Tile label="Dead-lettered" value={queue.deadLettered ?? 0} tone="red" tooltip="Jobs that exceeded max retries and are in the dead-letter queue" />
        </div>
      </div>

      {/* Performance tiles */}
      <div>
        <h2 className="text-xs font-semibold uppercase text-gray-500 mb-3">Performance</h2>
        <p className="text-xs text-gray-400 mb-2">Note: workers share CPU and RAM on one laptop — throughput is limited by the host machine.</p>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          <Tile label="Throughput / min" value={perf.throughputPerMinute ?? '—'} tone="green" />
          <Tile label="Median latency" value={perf.medianLatencyMs ? `${perf.medianLatencyMs} ms` : '—'} tone="gray" />
          <Tile label="p95 latency" value={perf.p95LatencyMs ? `${perf.p95LatencyMs} ms` : '—'} tone="gray" />
        </div>
      </div>

      {/* Chart */}
      <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 p-5 shadow-sm">
        <h2 className="text-sm font-semibold text-gray-700 dark:text-gray-300 mb-3">Queue depth & worker count (last 30 min)</h2>
        {chartData.length < 2 ? (
          <p className="text-sm text-gray-400 py-4">Collecting data — updates every 5 seconds…</p>
        ) : (
          <ResponsiveContainer width="100%" height={200}>
            <LineChart data={chartData}>
              <XAxis dataKey="time" tick={{ fontSize: 10 }} interval="preserveStartEnd" />
              <YAxis tick={{ fontSize: 10 }} />
              <Tooltip />
              <Legend />
              <Line type="monotone" dataKey="queue" stroke="#3b82f6" dot={false} name="Queue depth" />
              <Line type="monotone" dataKey="workers" stroke="#10b981" dot={false} name="Worker count" />
            </LineChart>
          </ResponsiveContainer>
        )}
      </div>

      {/* Workers table */}
      <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 shadow-sm overflow-hidden">
        <div className="px-5 py-3 border-b border-gray-100 dark:border-gray-800">
          <h2 className="text-sm font-semibold text-gray-700 dark:text-gray-300">Workers</h2>
          {hasVersionMismatch && (
            <p className="text-xs text-amber-600 dark:text-amber-400 mt-1">⚠ Version mismatch — some workers use a different model version.</p>
          )}
        </div>
        {workersList.length === 0 ? (
          <div className="p-6 text-sm text-center text-gray-500">No workers running.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-gray-50 dark:bg-gray-800 text-xs text-gray-500 uppercase tracking-wider">
                <tr>
                  <th className="px-4 py-3 font-semibold">ID</th>
                  <th className="px-4 py-3 font-semibold">Host</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3 font-semibold">Model</th>
                  <th className="px-4 py-3 font-semibold">Jobs</th>
                  <th className="px-4 py-3 font-semibold">CPU %</th>
                  <th className="px-4 py-3 font-semibold">RAM MB</th>
                  <th className="px-4 py-3 font-semibold">Started</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                {workersList.map((w) => {
                  const versionMismatch = w.modelVersion !== activeModel;
                  return (
                    <tr key={w.id} className="hover:bg-gray-50/70 dark:hover:bg-gray-800/40 transition-colors">
                      <td className="px-4 py-3 font-mono text-xs">{w.id}</td>
                      <td className="px-4 py-3 text-xs text-gray-600 dark:text-gray-400">{w.host}</td>
                      <td className="px-4 py-3"><WorkerStatusBadge status={w.status} /></td>
                      <td className={clsx('px-4 py-3 font-mono text-xs', versionMismatch ? 'text-amber-600 dark:text-amber-400 font-semibold' : 'text-gray-600 dark:text-gray-400')}>
                        {w.modelVersion}
                        {versionMismatch && ' ⚠'}
                      </td>
                      <td className="px-4 py-3 text-xs">{w.currentJobs}</td>
                      <td className="px-4 py-3 text-xs">{w.cpuPct}%</td>
                      <td className="px-4 py-3 text-xs">{w.ramMB}</td>
                      <td className="px-4 py-3 text-xs text-gray-400">{w.startedAt ? new Date(w.startedAt).toLocaleTimeString() : '—'}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Scaling configuration */}
      <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 p-5 shadow-sm">
        <h2 className="text-sm font-semibold text-gray-700 dark:text-gray-300 mb-4">Scaling configuration</h2>
        <form onSubmit={handleSubmit((d) => scalingMutation.mutate(d))} className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          <FormField label="Min workers" error={errors.min?.message}>
            <input
              type="number"
              {...register('min', { valueAsNumber: true })}
              className="w-full text-sm border border-gray-300 dark:border-gray-700 rounded-md px-3 py-2 bg-white dark:bg-gray-900 focus:outline-none focus:ring-2 focus:ring-primary"
            />
          </FormField>
          <FormField label={`Max workers (cap: ${hardCap})`} error={errors.max?.message}>
            <input
              type="number"
              {...register('max', { valueAsNumber: true })}
              className="w-full text-sm border border-gray-300 dark:border-gray-700 rounded-md px-3 py-2 bg-white dark:bg-gray-900 focus:outline-none focus:ring-2 focus:ring-primary"
            />
          </FormField>
          <FormField label="Scale-up queue threshold" error={errors.scaleUpQueueThreshold?.message}>
            <input
              type="number"
              {...register('scaleUpQueueThreshold', { valueAsNumber: true })}
              className="w-full text-sm border border-gray-300 dark:border-gray-700 rounded-md px-3 py-2 bg-white dark:bg-gray-900 focus:outline-none focus:ring-2 focus:ring-primary"
            />
          </FormField>
          <FormField label="Cooldown (seconds)" error={errors.cooldownSeconds?.message}>
            <input
              type="number"
              {...register('cooldownSeconds', { valueAsNumber: true })}
              className="w-full text-sm border border-gray-300 dark:border-gray-700 rounded-md px-3 py-2 bg-white dark:bg-gray-900 focus:outline-none focus:ring-2 focus:ring-primary"
            />
          </FormField>
          <div className="col-span-2 sm:col-span-4 flex gap-3 items-center">
            <Button type="submit" disabled={!isDirty || scalingMutation.isPending} loading={scalingMutation.isPending}>
              Save configuration
            </Button>
            {!isDirty && <span className="text-xs text-gray-400">No changes</span>}
          </div>
        </form>
      </div>

      {/* Events log */}
      <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 shadow-sm overflow-hidden">
        <div className="px-5 py-3 border-b border-gray-100 dark:border-gray-800 flex items-center justify-between flex-wrap gap-2">
          <h2 className="text-sm font-semibold text-gray-700 dark:text-gray-300">Events log</h2>
          <select
            value={eventFilter}
            onChange={(e) => setEventFilter(e.target.value)}
            className="text-xs border border-gray-300 dark:border-gray-700 rounded-md px-2 py-1.5 bg-white dark:bg-gray-900 focus:outline-none focus:ring-2 focus:ring-primary"
          >
            {EVENT_TYPES.map((t) => (
              <option key={t} value={t}>{t ? EVENT_LABELS[t] || t : 'All events'}</option>
            ))}
          </select>
        </div>
        {!events?.length ? (
          <div className="p-6 text-sm text-center text-gray-500">No events recorded.</div>
        ) : (
          <div className="divide-y divide-gray-100 dark:divide-gray-800 max-h-72 overflow-y-auto">
            {events.map((e) => (
              <div key={e.id} className="px-5 py-3 flex items-start gap-3">
                <span className={clsx('text-xs font-semibold mt-0.5 shrink-0', EVENT_COLORS[e.type] || 'text-gray-500')}>
                  {EVENT_LABELS[e.type] || e.type}
                </span>
                <div className="flex-1 min-w-0">
                  <p className="text-sm text-gray-700 dark:text-gray-300">{e.message}</p>
                  <p className="text-xs text-gray-400 mt-0.5">{e.timestamp ? new Date(e.timestamp).toLocaleString() : ''}</p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
