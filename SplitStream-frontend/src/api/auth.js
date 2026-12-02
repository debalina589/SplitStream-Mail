import { api } from './client';

export const getCsrf = () => api.get('/auth/csrf').then((r) => r.data.data);
export const login = (body) => api.post('/auth/login', body).then((r) => r.data.data);
export const register = (body) => api.post('/auth/register', body).then((r) => r.data.data);
export const logout = () => api.post('/auth/logout');
export const getMe = () => api.get('/auth/me').then((r) => r.data.data);

