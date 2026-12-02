import { api } from './client';

export const getWorkers = (params) =>
  api.get('/admin/workers', { params }).then((r) => r.data.data);

export const updateScaling = (body) =>
  api.put('/admin/workers/scaling', body).then((r) => r.data.data);

export const getEvents = (params) =>
  api.get('/admin/workers/events', { params }).then((r) => r.data.data);
