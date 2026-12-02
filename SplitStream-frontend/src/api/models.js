import { api } from './client';

export const listModels = () =>
  api.get('/admin/models').then((r) => r.data.data);

export const retrain = (body) =>
  api.post('/admin/models/retrain', body).then((r) => r.data.data);

export const deployModel = (version) =>
  api.post(`/admin/models/${version}/deploy`).then((r) => r.data.data);

export const rollbackModel = (version) =>
  api.post(`/admin/models/${version}/rollback`).then((r) => r.data.data);

export const compareModels = (a, b) =>
  api.get('/admin/models/compare', { params: { a, b } }).then((r) => r.data.data);
