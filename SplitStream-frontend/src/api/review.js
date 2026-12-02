import { api } from './client';

export const getReviewQueue = (params) =>
  api.get('/review/queue', { params }).then((r) => r.data);

export const getReviewStats = () =>
  api.get('/review/stats').then((r) => r.data.data);

export const decide = (id, body) =>
  api.post(`/review/${id}/decision`, body).then((r) => r.data.data);
