import { api } from './client';

export const uploadCsvBatch = (file, onProgress) => {
  const form = new FormData();
  form.append('file', file);
  return api
    .post('/batches/csv', form, {
      onUploadProgress: (e) => onProgress?.(Math.round((e.loaded * 100) / (e.total || 1))),
    })
    .then((r) => r.data.data);
};
export const getBatch = (id) => api.get(`/batches/${id}`).then((r) => r.data.data);
export const listBatches = (params) => api.get('/batches', { params }).then((r) => r.data);
export const getBatchJobs = (batchId, params) =>
  api.get(`/batches/${batchId}/jobs`, { params }).then((r) => r.data);

