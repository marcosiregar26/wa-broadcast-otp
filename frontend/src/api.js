import axios from 'axios';
import { io } from 'socket.io-client';

export const BACKEND_URL = import.meta.env.VITE_BACKEND_URL || 'http://localhost:4000';
export const ADMIN_TOKEN_KEY = 'wa_admin_token';

export const api = axios.create({
  baseURL: `${BACKEND_URL}/api`,
  timeout: 30000,
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem(ADMIN_TOKEN_KEY);
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (res) => res,
  (err) => {
    if (err?.response?.status === 401 && !err?.config?.url?.includes('/auth/login')) {
      localStorage.removeItem(ADMIN_TOKEN_KEY);
      window.dispatchEvent(new Event('wa:unauthorized'));
    }
    return Promise.reject(err);
  }
);

export const socket = io(BACKEND_URL, {
  autoConnect: true,
  reconnectionDelay: 1000,
  reconnectionDelayMax: 5000,
});

// Auth & API Key
export const postAdminLogin = (payload) => api.post('/auth/login', payload);
export const getAdminMe = () => api.get('/auth/me');
export const getAdminProfile = () => api.get('/auth/profile');
export const putAdminProfile = (payload) => api.put('/auth/profile', payload);
export const getApiKey = () => api.get('/auth/api-key');
export const postRotateApiKey = () => api.post('/auth/api-key/rotate');

// Kontak Personal (Database)
export const getContacts = () => api.get('/contacts');
export const postContacts = (contacts) => api.post('/contacts', { contacts });
export const putContact = (oldPhone, payload) => api.put(`/contacts/${oldPhone}`, payload);
export const deleteContact = (phone) => api.delete(`/contacts/${phone}`);
export const deleteAllContacts = () => api.delete('/contacts');

// WhatsApp & Broadcast
export const getStatus = () => api.get('/status');
export const getSavedSessions = () => api.get('/sessions');
export const postSwitchSession = (clientId) => api.post('/sessions/switch', { clientId });
export const postNewSession = () => api.post('/sessions/new');
export const getGroups = () => api.get('/groups');
export const getBroadcastHistory = () => api.get('/broadcasts');
export const postBroadcast = (payload) => api.post('/broadcast', payload);
export const postBroadcastContacts = (payload) => api.post('/broadcast/contacts', payload);
export const postPairingCode = (phone) => api.post('/pairing-code', { phone });
export const postRestart = () => api.post('/restart');

// Templates & Schedules
export const getTemplates = () => api.get('/templates');
export const postTemplate = (payload) => api.post('/templates', payload);
export const deleteTemplate = (id) => api.delete(`/templates/${id}`);
export const getSchedules = () => api.get('/schedules');
export const postSchedule = (payload) => api.post('/schedules', payload);
export const deleteSchedule = (id) => api.delete(`/schedules/${id}`);

// OTP
export const getOtpHistory = () => api.get('/otp/history');
export const postSendOtp = (payload) => api.post('/otp/send', payload);
export const postVerifyOtp = (payload) => api.post('/otp/verify', payload);
