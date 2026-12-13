import axios from 'axios';

const devApiUrl = import.meta.env.DEV && import.meta.env.VITE_API_URL;
const baseURL = devApiUrl ? devApiUrl.replace(/\/$/, '') : '/api';

export const TOKEN_KEY = 'staybook_token';
export const UNAUTHORIZED_EVENT = 'staybook:unauthorized';

const api = axios.create({
  baseURL,
  headers: { 'Content-Type': 'application/json' },
  timeout: 15000,
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem(TOKEN_KEY);
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error.response?.status;
    const url = error.config?.url || '';
    const isAuthCall =
      url.includes('/auth/login') || url.includes('/auth/register');

    if (status === 401 && !isAuthCall) {
      localStorage.removeItem(TOKEN_KEY);
      window.dispatchEvent(new CustomEvent(UNAUTHORIZED_EVENT));
    }

    return Promise.reject(error);
  }
);

export default api;
