import { api } from './client';

export const getProfile = () => api.get('/account/profile').then((r) => r.data.data);
export const updateProfile = (data) => api.put('/account/profile', data).then((r) => r.data.data);
export const updatePassword = (data) =>
  api.put('/account/password', data).then((r) => r.data.data);

