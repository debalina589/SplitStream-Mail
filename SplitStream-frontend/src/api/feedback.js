import { api } from './client';

export const submitFeedback = (jobId, payload) =>
  api.post(`/jobs/${jobId}/feedback`, payload).then((r) => r.data.data);

