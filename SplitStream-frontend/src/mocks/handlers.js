import { http, HttpResponse, delay } from 'msw';
import { sampleJobs } from './data.js';
import {
  sampleFeedbackItems,
  sampleModels,
  sampleWorkers,
} from './phase3-data.js';

const base = '/api/v1';
let me = null;
const jobs = {};
const batches = {};

// Seed sample jobs
sampleJobs.forEach((j) => {
  jobs[j.id] = j;
});

// Review queue store
const reviewItems = sampleFeedbackItems.map((f) => ({ ...f }));

// Model store (mutable for deploy/retrain)
const models = sampleModels.map((m) => ({ ...m }));
let deployState = 'idle'; // idle | draining | switching | done
let deployStateModel = null;
let deployStateStart = 0;

// Workers store
const workers = sampleWorkers.map((w) => ({ ...w }));
let scalingConfig = { min: 1, max: 4, scaleUpQueueThreshold: 10, cooldownSeconds: 30 };
const workerEvents = [
  { id: 'e1', type: 'scale_up', message: 'Scaled up: queue depth exceeded threshold', timestamp: new Date(Date.now() - 10 * 60_000).toISOString() },
  { id: 'e2', type: 'job_retried', message: 'Job j17 retried (attempt 2/3)', timestamp: new Date(Date.now() - 8 * 60_000).toISOString() },
  { id: 'e3', type: 'scale_down', message: 'Scaled down: queue depth below threshold after cooldown', timestamp: new Date(Date.now() - 5 * 60_000).toISOString() },
];

export const handlers = [
  /* ── Auth ── */
  http.get(`${base}/auth/csrf`, () =>
    HttpResponse.json({ data: { token: 'mock-csrf-token' } }),
  ),

  http.get(`${base}/auth/me`, () =>
    me
      ? HttpResponse.json({ data: me })
      : HttpResponse.json({ error: { code: 'UNAUTHENTICATED' } }, { status: 401 }),
  ),

  http.post(`${base}/auth/login`, async ({ request }) => {
    const { email, password } = await request.json();
    if (password === 'wrong') {
      return HttpResponse.json(
        { error: { code: 'INVALID_CREDENTIALS', message: 'Email or password is incorrect.' } },
        { status: 401 },
      );
    }
    // Role assignment by email prefix
    let role = 'user';
    if (email?.startsWith('admin')) role = 'admin';
    else if (email?.startsWith('reviewer')) role = 'reviewer';

    me = {
      id: 'u1',
      name: email?.split('@')[0] || 'Demo User',
      email,
      role,
    };
    return HttpResponse.json({ data: me }, { status: 200 });
  }),

  http.post(`${base}/auth/register`, async ({ request }) => {
    const { email, name } = await request.json();
    if (email === 'taken@example.com') {
      return HttpResponse.json(
        { error: { code: 'EMAIL_TAKEN', message: 'An account with this email already exists.' } },
        { status: 409 },
      );
    }
    me = {
      id: 'u1',
      name: name || 'Demo User',
      email,
      role: 'user',
    };
    return HttpResponse.json({ data: me }, { status: 201 });
  }),

  http.post(`${base}/auth/logout`, () => {
    me = null;
    return new HttpResponse(null, { status: 204 });
  }),

  /* ── Jobs ── */
  http.post(`${base}/jobs`, async ({ request }) => {
    const body = await request.json();
    if (body.body?.includes('__queue_down__')) {
      return HttpResponse.json(
        { error: { code: 'QUEUE_UNAVAILABLE', message: 'Broker down; job not accepted' } },
        { status: 503 },
      );
    }
    const id = String(Date.now());
    jobs[id] = {
      id,
      source: 'text',
      subject: body.subject || '',
      body: body.body || '',
      classifier: body.classifier || 'logistic_regression',
      modelVersion: 'v1',
      created: Date.now(),
      createdAt: new Date().toISOString(),
      attempts: 1,
      maxAttempts: 3,
      feedback: null,
    };
    return HttpResponse.json({ data: { id, status: 'queued' } }, { status: 202 });
  }),

  http.get(`${base}/jobs/:id`, async ({ params }) => {
    await delay(150);
    const j = jobs[params.id];
    if (!j) return HttpResponse.json({ error: { code: 'NOT_FOUND' } }, { status: 404 });

    const age = Date.now() - j.created;

    if (j.body?.includes('__fail__')) {
      return HttpResponse.json({ data: { ...j, status: 'failed', attempts: 3, maxAttempts: 3, result: null } });
    }

    if (j.body?.includes('__retry__') && age < 4000) {
      return HttpResponse.json({ data: { ...j, status: 'retrying', attempts: 2, maxAttempts: 3, result: null } });
    }

    const status = age < 1500 ? 'queued' : age < 3000 ? 'processing' : 'completed';
    const isSpam = /prize|win|free|click|urgent|reward|lottery|लटारी|লটারি/i.test(`${j.subject} ${j.body}`);
    const hasLinks = /http|www|\.com|\.org|\.net/i.test(j.body);
    const links = hasLinks
      ? [
          { url: 'http://192.168.0.5/login', indicators: ['ip_host', 'http_insecure'], severity: 'high' },
          { url: 'http://rewards.free-gifts.biz/claim', indicators: ['suspicious_tld'], severity: 'medium' },
        ]
      : [];

    const isBengali = /[\u0980-\u09FF]/.test(j.body);
    const isHindi = /[\u0900-\u097F]/.test(j.body);
    const language = isBengali ? 'bn' : isHindi ? 'hi' : 'en';

    const explanation = isSpam
      ? {
          method: 'lr_coefficient',
          features: [
            { term: isBengali ? 'লটারি' : isHindi ? 'लॉटरी' : 'prize', contribution: 2.15 },
            { term: isBengali ? 'টাকা' : isHindi ? 'नकद' : 'cash', contribution: 1.62 },
            { term: isBengali ? 'জরুরি' : isHindi ? 'तुरंत' : 'urgent', contribution: 1.18 },
            { term: isBengali ? 'ব্যাংক' : isHindi ? 'बैंक' : 'claim', contribution: 0.95 },
            { term: isBengali ? 'পুরস্কার' : isHindi ? 'इनाम' : 'winner', contribution: 0.88 },
            { term: 'account', contribution: -0.42 },
            { term: 'meeting', contribution: -0.85 },
          ],
        }
      : {
          method: 'lr_coefficient',
          features: [
            { term: 'meeting', contribution: -1.82 },
            { term: 'project', contribution: -1.35 },
            { term: 'schedule', contribution: -1.04 },
            { term: 'team', contribution: -0.76 },
            { term: 'update', contribution: -0.55 },
            { term: 'urgent', contribution: 0.65 },
          ],
        };

    // If job came from seeded data with a result already, return it directly
    if (j.status === 'completed' && j.result) {
      return HttpResponse.json({ data: j });
    }
    if (j.status === 'failed') {
      return HttpResponse.json({ data: j });
    }

    return HttpResponse.json({
      data: {
        ...j,
        status,
        language,
        processingMs: 385,
        result:
          status !== 'completed'
            ? null
            : {
                label: isSpam ? 'spam' : 'not_spam',
                probability: isSpam ? 0.94 : 0.12,
                explanation,
                links,
                linkSummary: links.length > 0 ? 'warning' : 'no_links',
              },
      },
    });
  }),

  http.post(`${base}/jobs/:id/feedback`, async ({ params, request }) => {
    const j = jobs[params.id];
    if (j?.feedback) {
      return HttpResponse.json(
        { error: { code: 'FEEDBACK_EXISTS', message: 'You already reported this result.' } },
        { status: 409 },
      );
    }
    const body = await request.json();
    const feedbackRecord = { submitted: true, correctLabel: body.correctLabel, comment: body.comment, status: 'pending' };
    if (j) j.feedback = feedbackRecord;
    return HttpResponse.json({ data: { id: `fb_${Date.now()}`, status: 'pending' } }, { status: 201 });
  }),

  http.delete(`${base}/jobs/:id`, ({ params }) => {
    delete jobs[params.id];
    return new HttpResponse(null, { status: 204 });
  }),

  http.get(`${base}/jobs`, ({ request }) => {
    const u = new URL(request.url);
    const q = (u.searchParams.get('q') || '').toLowerCase();
    const label = u.searchParams.get('label');
    const status = u.searchParams.get('status');
    const source = u.searchParams.get('source');
    const language = u.searchParams.get('language');
    const page = +u.searchParams.get('page') || 1;
    const pageSize = +u.searchParams.get('pageSize') || 20;

    let list = Object.values(jobs).sort((a, b) => b.created - a.created);
    if (q) list = list.filter((j) => (`${j.subject} ${j.body}`).toLowerCase().includes(q));
    if (label) list = list.filter((j) => j.result?.label === label);
    if (status) {
      const statuses = status.split(',');
      list = list.filter((j) => statuses.includes(j.status));
    }
    if (source) list = list.filter((j) => j.source === source);
    if (language) list = list.filter((j) => j.language === language);

    const total = list.length;
    const totalPages = Math.max(1, Math.ceil(total / pageSize));
    return HttpResponse.json({
      data: list.slice((page - 1) * pageSize, page * pageSize),
      meta: { page, pageSize, total, totalPages },
    });
  }),

  /* ── EML upload ── */
  http.post(`${base}/jobs/eml`, async ({ request }) => {
    const form = await request.formData();
    const file = form.get('file');
    if (!file) return HttpResponse.json({ error: { code: 'BAD_REQUEST' } }, { status: 400 });
    if (file.name === 'bad.eml') {
      return HttpResponse.json(
        { error: { code: 'UNSUPPORTED_FILE', message: 'File format not supported or corrupted.' } },
        { status: 400 },
      );
    }
    const text = await file.text();
    const subjectMatch = text.match(/^Subject:\s*(.+)$/im);
    const subject = subjectMatch ? subjectMatch[1].trim() : file.name;
    const id = String(Date.now());
    jobs[id] = {
      id, source: 'eml', subject, body: text, language: 'en',
      classifier: 'logistic_regression', modelVersion: 'v1',
      created: Date.now(), createdAt: new Date().toISOString(),
      status: 'queued', attempts: 1, maxAttempts: 3, feedback: null,
    };
    return HttpResponse.json({ data: { id, status: 'queued' } }, { status: 202 });
  }),

  /* ── Batches ── */
  http.post(`${base}/batches`, async ({ request }) => {
    const form = await request.formData();
    const file = form.get('file');
    if (!file) return HttpResponse.json({ error: { code: 'BAD_REQUEST' } }, { status: 400 });
    const text = await file.text();
    const lines = text.trim().split('\n');
    const header = lines[0]?.toLowerCase() || '';
    if (!header.includes('body')) {
      return HttpResponse.json({
        error: {
          code: 'CSV_INVALID',
          message: 'Missing required columns.',
          details: { rows: [{ row: 1, problem: 'Missing required column: body' }] },
        },
      }, { status: 422 });
    }
    const rows = Math.max(0, lines.length - 1);
    const id = `b${Date.now()}`;
    batches[id] = { id, fileName: file.name, source: 'csv', total: rows, created: Date.now() };
    return HttpResponse.json({ data: { id, total: rows, status: 'processing' } }, { status: 202 });
  }),

  http.get(`${base}/batches/:id`, ({ params }) => {
    const b = batches[params.id];
    if (!b) return HttpResponse.json({ error: { code: 'NOT_FOUND' } }, { status: 404 });
    const done = Math.min(b.total, Math.floor((Date.now() - b.created) / 300));
    const failed = done > 5 ? 1 : 0;
    const completed = done - failed;
    const queued = b.total - done;
    const isComplete = done >= b.total;
    return HttpResponse.json({
      data: {
        ...b,
        completed,
        failed,
        queued,
        processing: isComplete ? 0 : Math.min(3, queued),
        retrying: 0,
        status: isComplete ? 'completed_with_errors' : 'processing',
        summary: { spam: Math.floor(completed * 0.3), not_spam: completed - Math.floor(completed * 0.3) },
      },
    });
  }),

  http.get(`${base}/batches/:id/jobs`, ({ params, request }) => {
    const b = batches[params.id];
    if (!b) return HttpResponse.json({ error: { code: 'NOT_FOUND' } }, { status: 404 });
    const u = new URL(request.url);
    const page = +u.searchParams.get('page') || 1;
    const pageSize = +u.searchParams.get('pageSize') || 25;
    const done = Math.min(b.total, Math.floor((Date.now() - b.created) / 300));
    const batchJobs = Array.from({ length: b.total }, (_, i) => {
      const idx = i + 1;
      const isComplete = idx <= done;
      const isFailed = idx === 6 && done > 5;
      return {
        id: `${params.id}_r${idx}`,
        batchId: params.id,
        source: 'csv',
        subject: `Row ${idx} subject`,
        body: `Row ${idx} body`,
        language: 'en',
        status: isFailed ? 'failed' : isComplete ? 'completed' : 'queued',
        result: isComplete && !isFailed
          ? { label: idx % 3 === 0 ? 'spam' : 'not_spam', probability: idx % 3 === 0 ? 0.91 : 0.08 }
          : null,
        created: b.created,
        createdAt: new Date(b.created).toISOString(),
      };
    });
    const total = batchJobs.length;
    return HttpResponse.json({
      data: batchJobs.slice((page - 1) * pageSize, page * pageSize),
      meta: { page, pageSize, total, totalPages: Math.max(1, Math.ceil(total / pageSize)) },
    });
  }),

  http.get(`${base}/batches/template`, () => {
    const csv = 'subject,body,from\nExample subject,Example body text,sender@example.com\n';
    return new HttpResponse(csv, {
      headers: { 'Content-Type': 'text/csv', 'Content-Disposition': 'attachment; filename="template.csv"' },
    });
  }),

  /* ── Account / Settings ── */
  http.get(`${base}/account/profile`, () => {
    if (!me) return HttpResponse.json({ error: { code: 'UNAUTHENTICATED' } }, { status: 401 });
    return HttpResponse.json({ data: me });
  }),

  http.put(`${base}/account/profile`, async ({ request }) => {
    const body = await request.json();
    if (me) me = { ...me, name: body.name ?? me.name };
    return HttpResponse.json({ data: me });
  }),

  http.put(`${base}/account/password`, async ({ request }) => {
    const body = await request.json();
    if (body.currentPassword === 'wrong') {
      return HttpResponse.json({ error: { code: 'INVALID_CREDENTIALS', message: 'Current password is incorrect.' } }, { status: 401 });
    }
    return HttpResponse.json({ data: { message: 'Password updated.' } });
  }),

  http.get(`${base}/account/export`, () => {
    const csv = 'id,subject,result,date\nj1,Sample subject,not_spam,2024-01-01\n';
    return new HttpResponse(csv, {
      headers: { 'Content-Type': 'text/csv', 'Content-Disposition': 'attachment; filename="my-data.csv"' },
    });
  }),

  http.delete(`${base}/account/history`, () => new HttpResponse(null, { status: 204 })),

  http.delete(`${base}/account`, async ({ request }) => {
    const body = await request.json();
    if (!body.password) {
      return HttpResponse.json({ error: { code: 'INVALID_CREDENTIALS' } }, { status: 401 });
    }
    me = null;
    return new HttpResponse(null, { status: 204 });
  }),

  /* ── Config & Health ── */
  http.get(`${base}/config`, () =>
    HttpResponse.json({
      data: { maxEmlMB: 5, maxCsvMB: 10, maxCsvRows: 5000, maxBodyChars: 50000, maxWorkers: 8 },
    }),
  ),

  http.get(`${base}/health`, () =>
    HttpResponse.json({ api: 'ok', db: 'ok', queue: 'ok' }),
  ),

  /* ── Review Queue (S12) ── */
  http.get(`${base}/review/queue`, ({ request }) => {
    const u = new URL(request.url);
    const status = u.searchParams.get('status') || 'pending';
    const language = u.searchParams.get('language');
    const label = u.searchParams.get('label');
    const page = +u.searchParams.get('page') || 1;
    const pageSize = +u.searchParams.get('pageSize') || 20;

    let items = [...reviewItems];
    if (status !== 'all') items = items.filter((i) => i.status === status);
    if (language) items = items.filter((i) => i.language === language);
    if (label) items = items.filter((i) => i.modelPrediction?.label === label);

    const total = items.length;
    return HttpResponse.json({
      data: items.slice((page - 1) * pageSize, page * pageSize),
      meta: { page, pageSize, total, totalPages: Math.max(1, Math.ceil(total / pageSize)) },
    });
  }),

  http.get(`${base}/review/stats`, () => {
    const pending = reviewItems.filter((i) => i.status === 'pending').length;
    const approved = reviewItems.filter((i) => i.status === 'approved').length;
    const rejected = reviewItems.filter((i) => i.status === 'rejected').length;
    const byLang = { en: 0, bn: 0, hi: 0 };
    reviewItems.filter((i) => i.status === 'approved').forEach((i) => {
      if (byLang[i.language] !== undefined) byLang[i.language]++;
    });
    return HttpResponse.json({ data: { pending, approved, rejected, approvedByLanguage: byLang } });
  }),

  http.post(`${base}/review/:id/decision`, async ({ params, request }) => {
    // Simulate conflict for one specific item
    if (params.id === 'fb25') {
      return HttpResponse.json(
        { error: { code: 'CONFLICT', message: 'Already reviewed by someone else.' } },
        { status: 409 },
      );
    }
    const body = await request.json();
    const item = reviewItems.find((i) => i.id === params.id);
    if (!item) return HttpResponse.json({ error: { code: 'NOT_FOUND' } }, { status: 404 });
    item.status = body.decision; // 'approved' | 'rejected'
    item.reviewerNote = body.note || '';
    item.finalLabel = body.finalLabel;
    return HttpResponse.json({ data: { id: params.id, status: item.status } });
  }),

  /* ── Admin: Models (S13) ── */
  http.get(`${base}/admin/models`, () => {
    // If a deploy is in progress, simulate state progression
    if (deployState !== 'idle' && deployStateModel) {
      const elapsed = Date.now() - deployStateStart;
      if (elapsed > 6000) {
        deployState = 'idle';
        const m = models.find((m) => m.version === deployStateModel);
        if (m) {
          models.forEach((mo) => { if (mo.status === 'active') mo.status = 'previous'; });
          m.status = 'active';
          m.deployedAt = new Date().toISOString();
        }
        deployStateModel = null;
      } else if (elapsed > 3000) {
        deployState = 'switching';
      } else {
        deployState = 'draining';
      }
    }
    return HttpResponse.json({ data: models.map((m) => ({ ...m, deployState: m.version === deployStateModel ? deployState : 'idle' })) });
  }),

  http.post(`${base}/admin/models/retrain`, async ({ request }) => {
    const body = await request.json();
    const newVersion = `v${Date.now()}`;
    const candidate = {
      version: newVersion,
      classifier: 'logistic_regression',
      status: 'candidate',
      trainedAt: new Date().toISOString(),
      deployedAt: null,
      deployState: 'idle',
      evaluationPassed: true,
      approvedFeedbackUsed: body.useApprovedFeedback
        ? reviewItems.filter((i) => i.status === 'approved').length
        : 0,
      metrics: {
        en: { precision: 0.95, recall: 0.93, f1: 0.94, accuracy: 0.94, fpr: 0.05, n: 1250 },
        bn: { precision: 0.90, recall: 0.88, f1: 0.89, accuracy: 0.89, fpr: 0.10, n: 360 },
        hi: { precision: 0.87, recall: 0.85, f1: 0.86, accuracy: 0.86, fpr: 0.13, n: 490 },
      },
    };
    models.push(candidate);
    return HttpResponse.json({ data: candidate }, { status: 201 });
  }),

  http.post(`${base}/admin/models/:version/deploy`, ({ params }) => {
    const m = models.find((m) => m.version === params.version);
    if (!m) return HttpResponse.json({ error: { code: 'NOT_FOUND' } }, { status: 404 });
    if (!m.evaluationPassed) {
      return HttpResponse.json({ error: { code: 'EVALUATION_NOT_PASSED', message: 'This candidate did not pass evaluation.' } }, { status: 422 });
    }
    deployState = 'draining';
    deployStateModel = params.version;
    deployStateStart = Date.now();
    return HttpResponse.json({ data: { version: params.version, deployState: 'draining' } }, { status: 202 });
  }),

  http.post(`${base}/admin/models/:version/rollback`, ({ params }) => {
    const m = models.find((m) => m.version === params.version);
    if (!m) return HttpResponse.json({ error: { code: 'NOT_FOUND' } }, { status: 404 });
    models.forEach((mo) => { if (mo.status === 'active') mo.status = 'previous'; });
    m.status = 'active';
    m.deployedAt = new Date().toISOString();
    return HttpResponse.json({ data: m });
  }),

  http.get(`${base}/admin/models/compare`, ({ request }) => {
    const u = new URL(request.url);
    const a = u.searchParams.get('a');
    const b = u.searchParams.get('b');
    const mA = models.find((m) => m.version === a);
    const mB = models.find((m) => m.version === b);
    if (!mA || !mB) return HttpResponse.json({ error: { code: 'NOT_FOUND' } }, { status: 404 });
    return HttpResponse.json({ data: { a: mA, b: mB } });
  }),

  /* ── Admin: Workers (S14) ── */
  http.get(`${base}/admin/workers`, ({ request }) => {
    const u = new URL(request.url);
    const simulate = u.searchParams.get('simulate');

    // Simulate dynamic worker/queue state
    const queueWaiting = Math.max(0, Math.floor(Math.random() * 15));
    const queueInFlight = workers.filter((w) => w.status === 'busy').length * 2;
    const queueRetrying = Math.floor(Math.random() * 2);

    if (simulate === 'failure') {
      workers[0] = { ...workers[0], status: 'stopping', cpuPct: 100 };
      if (!workerEvents.find((e) => e.type === 'worker_failed' && e.id === 'e_sim')) {
        workerEvents.unshift({ id: 'e_sim', type: 'worker_failed', message: 'Worker w1 failed — jobs requeued', timestamp: new Date().toISOString() });
        workerEvents.unshift({ id: 'e_sim2', type: 'job_retried', message: 'Job retried on w2 (attempt 2/3)', timestamp: new Date().toISOString() });
      }
    }

    return HttpResponse.json({
      data: {
        workers: workers.map((w) => ({ ...w })),
        queue: { waiting: queueWaiting, inFlight: queueInFlight, retrying: queueRetrying, deadLettered: 0 },
        performance: { throughputPerMinute: 12, medianLatencyMs: 320, p95LatencyMs: 780 },
        scaling: scalingConfig,
      },
    });
  }),

  http.put(`${base}/admin/workers/scaling`, async ({ request }) => {
    const body = await request.json();
    scalingConfig = { ...scalingConfig, ...body };
    return HttpResponse.json({ data: scalingConfig });
  }),

  http.get(`${base}/admin/workers/events`, ({ request }) => {
    const u = new URL(request.url);
    const type = u.searchParams.get('type');
    const limit = +u.searchParams.get('limit') || 50;
    let events = [...workerEvents];
    if (type) events = events.filter((e) => e.type === type);
    return HttpResponse.json({ data: events.slice(0, limit) });
  }),
];
