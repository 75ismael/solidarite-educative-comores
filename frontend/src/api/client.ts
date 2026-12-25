import axios from 'axios';
import { notifyError, parseApiError } from '../utils/errorBus';
import {
  clearAuthSession,
  getAccessToken,
  getRefreshToken,
  updateTokens,
} from '../utils/authStorage';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || '/api';

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 30000,
  headers: {
    'Content-Type': 'application/json',
  },
});

apiClient.interceptors.request.use((config) => {
  const token = getAccessToken();
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

apiClient.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;
    if (error.response?.status === 401 && originalRequest && !originalRequest._retry) {
      originalRequest._retry = true;
      const refreshToken = getRefreshToken();
      if (refreshToken) {
        try {
          const res = await axios.post(`${API_BASE_URL}/auth/refresh/`, {
            refresh: refreshToken,
          });
          const newAccess = res.data.access;
          updateTokens(newAccess, res.data.refresh, res.data.session_expires_at);
          originalRequest.headers.Authorization = `Bearer ${newAccess}`;
          return apiClient(originalRequest);
        } catch {
          clearAuthSession();
          window.location.href = '/login';
        }
      }
    }

    // Détection automatique du mode maintenance (HTTP 503)
    if (error.response?.status === 503) {
      if (window.location.pathname !== '/maintenance') {
        window.location.href = '/maintenance';
      }
      return Promise.reject(error);
    }

    // Remonter proprement les pannes serveur (>=500) ou réseau inattendues
    const status = error.response?.status;
    const isCanceled = axios.isCancel?.(error) || error.code === 'ERR_CANCELED';
    const isSilent = Boolean(originalRequest?.headers?.['X-Silent-Error']);
    if (!isCanceled && !isSilent && (!error.response || (status && status >= 500))) {
      notifyError(error, 'Une erreur technique temporaire est survenue.');
    }

    return Promise.reject(error);
  }
);

export const extractResults = <T>(data: any): T[] => {
  if (Array.isArray(data)) return data;
  if (data && Array.isArray(data.results)) return data.results;
  return [];
};

export const formatApiError = (err: any, fallbackMessage: string): string => {
  const parsed = parseApiError(err, fallbackMessage);
  return parsed.referenceId
    ? `${parsed.message} (Réf. ${parsed.referenceId})`
    : parsed.message;
};
