import { api } from './client';

export const getConfig = () => api.get('/config').then((r) => r.data.data);
export const getHealth = () => api.get('/health').then((r) => r.data);
