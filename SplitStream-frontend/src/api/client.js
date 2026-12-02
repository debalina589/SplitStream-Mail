import axios from 'axios';

export const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || '/api/v1',
  withCredentials: true,
});

let csrfToken = null;
async function getCsrf() {
  if (!csrfToken) {
    const res = await api.get('/auth/csrf');
    csrfToken = res.data.data.token;
  }
  return csrfToken;
}

api.interceptors.request.use(async (config) => {
  const method = (config.method || 'get').toLowerCase();
  if (['post', 'put', 'patch', 'delete'].includes(method) && !config.url.startsWith('/auth/csrf')) {
    config.headers['X-CSRF-Token'] = await getCsrf();
  }
  return config;
});

api.interceptors.response.use(
  (r) => r,
  (error) => {
    const status = error.response?.status;
    if (status === 401 && !window.location.pathname.startsWith('/login')) {
      window.dispatchEvent(new CustomEvent('auth:expired'));
    }
    if (error.response?.data?.error?.code === 'CSRF_INVALID') csrfToken = null;
    return Promise.reject(error);
  },
);

