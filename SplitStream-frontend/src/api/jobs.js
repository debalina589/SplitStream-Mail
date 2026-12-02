import { api } from './client';

export const createTextJob = (payload) => api.post('/jobs', payload).then((r) => r.data.data);
export const uploadEml = (file, onProgress) => {
  const form = new FormData();
  form.append('file', file);
  return api
    .post('/jobs/eml', form, {
      onUploadProgress: (e) => onProgress?.(Math.round((e.loaded * 100) / (e.total || 1))),
    })
    .then((r) => r.data.data);
};
export const getJob = (id) => api.get(`/jobs/${id}`).then((r) => r.data.data);
export const listJobs = (params) => api.get('/jobs', { params }).then((r) => r.data);
export const deleteJob = (id) => api.delete(`/jobs/${id}`);

