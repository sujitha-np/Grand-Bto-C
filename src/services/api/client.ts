import axios from 'axios';
import { BASE_URL } from '../../constants/api';
import { authEvents } from './authEvents';
import { getAuthToken } from '../../utils/authStorage';

const apiClient = axios.create({
  baseURL: `${BASE_URL}/api`,
  timeout: 20000,
});

apiClient.interceptors.request.use(async config => {
  try {
    const token = await getAuthToken();
    if (token) {
      if (config.headers && typeof config.headers.set === 'function') {
        config.headers.set('Authorization', `bearer ${token}`);
        config.headers.set('bearer', `${token}`);
        config.headers.set('token', `${token}`);
      } else if (config.headers) {
        config.headers['Authorization'] = `bearer ${token}`;
        config.headers['bearer'] = `${token}`;
        config.headers['token'] = `${token}`;
      }
    }
  } catch {
    // Ignore storage errors
  }
  return config;
});

apiClient.interceptors.response.use(
  response => response,
  async error => {
    if (error.response && error.response.status === 401) {
      const url = error.config?.url || '';
      const isAuthEndpoint =
        url.includes('/login') ||
        url.includes('/register') ||
        url.includes('/send-otp') ||
        url.includes('/verify-otp') ||
        url.includes('/forgot-password') ||
        url.includes('/reset-password');

      const token = await getAuthToken();
      if (token && !isAuthEndpoint) {
        authEvents.emitUnauthorized();
      }
    }
    return Promise.reject(error);
  }
);

export default apiClient;
