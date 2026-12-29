import axios from 'axios';
import router from '../router';
import { getApiBaseUrl } from './serverConfig';

export * from './serverConfig';

const api = axios.create({
  baseURL: getApiBaseUrl(),
});

if (typeof window !== 'undefined') {
  window.addEventListener('server-url-changed', (e: any) => {
    if (e?.detail?.url) {
      api.defaults.baseURL = e.detail.url;
      console.log('🔄 API baseURL dynamically switched to:', e.detail.url);
    }
  });
}

api.interceptors.request.use((config) => {
  const token = sessionStorage.getItem('token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => {
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('api-success'));
    }
    return response;
  },
  (error) => {
    const errorMsg = String(error.response?.data?.message || '').toLowerCase();
    const isPasswordError = errorMsg.includes('mot de passe') || errorMsg.includes('password');
    if (
      error.response?.status === 401 &&
      !isPasswordError &&
      !error.config?.url?.includes('/auth/login') &&
      !error.config?.url?.includes('/auth/logout')
    ) {
      sessionStorage.removeItem('token');
      sessionStorage.removeItem('user');
      sessionStorage.removeItem('loginAt');
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      localStorage.removeItem('loginAt');
      window.dispatchEvent(new CustomEvent('auth:logout'));
      router.push('/login');
    }
    if (!error.response || error.code === 'ERR_NETWORK' || error.message === 'Network Error') {
      window.dispatchEvent(new CustomEvent('api-network-error'));
    }
    return Promise.reject(error);
  }
);

export const authApi = {
  login: (credentials: { cin: string; phone: string }) => api.post('/auth/login', credentials).then(res => res.data),
  logout: () => api.post('/auth/logout').then(res => res.data),
  getProfile: () => api.get('/users/profile').then(res => res.data),
  verifyPassword: (password: string) => api.post('/auth/verify-password', { password }).then(res => res.data),
};

export const userApi = {
  getAll: () => api.get('/users').then(res => res.data),
  create: (data: any) => api.post('/users', data).then(res => res.data),
  update: (id: string, data: any) => api.patch(`/users/${id}`, data).then(res => res.data),
  delete: (id: string) => api.delete(`/users/${id}`).then(res => res.data),
  profile: () => api.get('/users/profile').then(res => res.data),
  updateProfile: (data: any) => api.patch('/users/me', data).then(res => res.data),
  changePassword: (data: any) => api.post('/users/change-password', data).then(res => res.data),
  revealPassword: (id: string, password: string) => api.post(`/users/${id}/reveal-password`, { password }).then(res => res.data),
};

export const logApi = {
  getAll: (params?: any) => api.get('/logs', { params }).then(res => res.data),
};

export const dashboardApi = {
  getStats: (params?: any) => api.get('/dashboard', { params }).then(res => res.data),
  getAlerts: () => api.get('/dashboard/alerts').then(res => res.data),
  getAppVersion: () => api.get('/version').then(res => res.data),
  getExchangeRates: async () => {
    try {
      const res = await api.get('/dashboard/exchange-rates');
      if (res?.data && res.data.rates) {
        return res.data;
      }
    } catch { }

    // Fallback 1: open.er-api.com
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 3500);
      const res = await fetch('https://open.er-api.com/v6/latest/TND', { signal: controller.signal });
      clearTimeout(timeoutId);
      const data = await res.json();
      if (data?.rates) return data;
    } catch { }

    // Fallback 2: exchangerate-api v4
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 3500);
      const res = await fetch('https://api.exchangerate-api.com/v4/latest/TND', { signal: controller.signal });
      clearTimeout(timeoutId);
      const data = await res.json();
      if (data?.rates) return data;
    } catch { }

    return null;
  },
  dismissAlert: (key: string, password?: string, alertData?: { code?: string; type?: string; message?: string; metadata?: any }) =>
    api.post('/dashboard/alerts/dismiss', { key, ...(password ? { password } : {}), ...alertData }).then(res => res.data),
  bulkDismissAlert: (alerts: Array<{ key: string; code?: string; type?: string; message?: string; metadata?: any }>, password?: string) =>
    api.post('/dashboard/alerts/bulk-dismiss', { alerts, ...(password ? { password } : {}) }).then(res => res.data),
  getRemovedAlerts: (code?: string) =>
    api.get('/dashboard/alerts/removed', { params: { code } }).then(res => res.data),
  getDismissedKeys: () =>
    api.get('/dashboard/alerts/dismissed-keys').then(res => res.data),
  restoreAlert: (id: string) =>
    api.patch(`/dashboard/alerts/restore/${id}`).then(res => res.data),
  permanentDeleteAlert: (id: string, password?: string) =>
    api.delete(`/dashboard/alerts/permanent/${id}`, { data: { password }, params: { password } }).then(res => res.data),
  bulkRestoreAlerts: (ids: string[]) =>
    api.post('/dashboard/alerts/bulk-restore', { ids }).then(res => res.data),
  bulkPermanentDeleteAlerts: (ids: string[], password?: string) =>
    api.post('/dashboard/alerts/bulk-permanent-delete', { ids, password }).then(res => res.data),
};

export const carApi = {
  getAll: (params?: any) => api.get('/cars', { params }).then(res => res.data),
  getOne: (id: string) => api.get(`/cars/${id}`).then(res => res.data),
  getAvailableSearch: (startDate: string, endDate: string) => api.get('/cars/available-search', { params: { startDate, endDate } }).then(res => res.data),
  create: (data: any) => api.post('/cars', data).then(res => res.data),
  update: (id: string, data: any) => api.patch(`/cars/${id}`, data).then(res => res.data),
  updateStatus: (id: string, isAvailable: boolean) => api.patch(`/cars/${id}/status`, { isAvailable }).then(res => res.data),
  delete: (id: string, password: string) => api.delete(`/cars/${id}`, { data: { password } }).then(res => res.data),
  addDocument: (id: string, data: any) => api.post(`/cars/${id}/documents`, data).then(res => res.data),
  removeDocument: (id: string, documentId: string, password: string) => api.delete(`/cars/${id}/documents/${documentId}`, { params: { password } }).then(res => res.data),
};

export const contratApi = {
  getAll: (params?: any) => api.get('/contrats', { params }).then(res => res.data),
  getDeleted: () => api.get('/contrats/deleted').then(res => res.data),
  getOne: (id: string) => api.get(`/contrats/${id}`).then(res => res.data),
  create: (data: any) => api.post('/contrats', data).then(res => res.data),
  getPdf: (id: string) => api.get(`/contrats/${id}/pdf`, { responseType: 'blob' }).then(res => res.data),
  close: (id: string, data: any) => api.patch(`/contrats/${id}/close`, data).then(res => res.data),
  update: (id: string, data: any) => api.patch(`/contrats/${id}`, data).then(res => res.data),
  remove: (id: string, password?: string) => api.delete(`/contrats/${id}`, { data: { password } }).then(res => res.data),
  restore: (id: string) => api.patch(`/contrats/${id}/restore`).then(res => res.data),
  permanentDelete: (id: string, password?: string) => api.delete(`/contrats/${id}/permanent`, { data: { password } }).then(res => res.data),
};

export const reservationApi = {
  getAll: (params?: any) => api.get('/reservations', { params }).then(res => res.data),
  getOne: (id: string) => api.get(`/reservations/${id}`).then(res => res.data),
  create: (data: any) => api.post('/reservations', data).then(res => res.data),
  update: (id: string, data: any) => api.patch(`/reservations/${id}`, data).then(res => res.data),
  confirm: (id: string, force = false) => api.patch(`/reservations/${id}/confirm`, null, { params: { force } }).then(res => res.data),
  updateStatus: (id: string, status: string, contratId?: string) => api.patch(`/reservations/${id}/status`, { status, contratId }).then(res => res.data),
  delete: (id: string) => api.delete(`/reservations/${id}`).then(res => res.data),

  forceDelete: (id: string, password: string) => api.delete(`/reservations/${id}/force`, { data: { password } }).then(res => res.data),
};

export const clientApi = {
  getAll: (params?: any) => api.get('/clients', { params }).then(res => res.data),
  getOne: (id: string) => api.get(`/clients/${id}`).then(res => res.data),
  create: (data: any) => api.post('/clients', data).then(res => res.data),
  update: (id: string, data: any) => api.patch(`/clients/${id}`, data).then(res => res.data),
  delete: (id: string, password: string) => api.delete(`/clients/${id}`, { data: { password } }).then(res => res.data),
  getPdf: (id: string) => api.get(`/clients/${id}/pdf`, { responseType: 'blob' }).then(res => res.data),
};

export const depenseApi = {
  getAll: (carId?: string) => api.get('/depenses', { params: { carId } }).then(res => res.data),
  create: (data: any) => api.post('/depenses', data).then(res => res.data),
  bulkCreate: (data: any[]) => api.post('/depenses/bulk', data).then(res => res.data),
  update: (id: string, data: any) => api.patch(`/depenses/${id}`, data).then(res => res.data),
  delete: (id: string) => api.delete(`/depenses/${id}`).then(res => res.data),
};

export const visiteApi = {
  getAll: (params?: any) => api.get('/visites', { params }).then(res => res.data),
  create: (data: any) => api.post('/visites', data).then(res => res.data),
  update: (id: string, data: any) => api.patch(`/visites/${id}`, data).then(res => res.data),
  delete: (id: string) => api.delete(`/visites/${id}`).then(res => res.data),
};

export const vidangeApi = {
  getAll: (params?: any) => api.get('/vidanges', { params }).then(res => res.data),
  create: (data: any) => api.post('/vidanges', data).then(res => res.data),
  delete: (id: string) => api.delete(`/vidanges/${id}`).then(res => res.data),
};

export const uploadApi = {
  upload: (file: File) => {
    const formData = new FormData()
    formData.append('file', file)
    return api.post('/upload', formData).then(res => res.data)
  }
}

export const carLogoApi = {
  getAll: () => api.get('/car-logos').then(res => res.data as { logos: Record<string, string> }),
  upload: (brand: string, file: File) => {
    const formData = new FormData()
    formData.append('brand', brand)
    formData.append('file', file)
    return api.post('/car-logos', formData).then(res => res.data as { brand: string; url: string; publicId: string })
  }
}

export const settingApi = {
  get: () => api.get('/settings').then(res => res.data),
  update: (data: any) => api.patch('/settings', data).then(res => res.data),
};

export const agenceApi = {
  getAll: () => api.get('/agences').then(res => res.data),
  getOne: (id: string) => api.get(`/agences/${id}`).then(res => res.data),
  create: (data: any) => api.post('/agences', data).then(res => res.data),
  update: (id: string, data: any) => api.patch(`/agences/${id}`, data).then(res => res.data),
  delete: (id: string, password?: string) => api.delete(`/agences/${id}`, { data: { password } }).then(res => res.data),
};

export const lotContratApi = {
  getAll: (params?: { agenceId?: string; status?: string }) =>
    api.get('/lot-contrats', { params }).then(res => res.data),
  getActive: (agenceId?: string) =>
    api.get('/lot-contrats/active', { params: { agenceId } }).then(res => res.data),
  getOne: (id: string) =>
    api.get(`/lot-contrats/${id}`).then(res => res.data),
  create: (data: any) =>
    api.post('/lot-contrats', data).then(res => res.data),
  update: (id: string, data: any) =>
    api.patch(`/lot-contrats/${id}`, data).then(res => res.data),
  close: (id: string) =>
    api.patch(`/lot-contrats/${id}/close`).then(res => res.data),
  reopen: (id: string, closeOther = false) =>
    api.patch(`/lot-contrats/${id}/reopen`, { closeOther }).then(res => res.data),
  delete: (id: string) =>
    api.delete(`/lot-contrats/${id}`).then(res => res.data),
  attachContrat: (lotId: string, payload: string | string[]) => {
    const body = Array.isArray(payload) ? { contratIds: payload } : { contratId: payload };
    return api.post(`/lot-contrats/${lotId}/attach-contrat`, body).then(res => res.data);
  },
  detachContrat: (lotId: string, contratId: string) =>
    api.post(`/lot-contrats/${lotId}/detach-contrat`, { contratId }).then(res => res.data),
  getNextNumber: (agenceId?: string) =>
    api.get('/lot-contrats/next-number', { params: { agenceId } }).then(res => res.data),
  recalculateCurrentNumber: (lotId: string) =>
    api.post(`/lot-contrats/${lotId}/recalculate-current-number`).then(res => res.data),

  deduplicate: (lotId: string) =>
    api.post(`/lot-contrats/${lotId}/deduplicate`).then(res => res.data),
  cleanupOutOfRange: () =>
    api.post('/lot-contrats/cleanup-out-of-range').then(res => res.data),
};

export const presenceApi = {
  online: () => api.get('/presence/online').then(res => res.data),
  heartbeat: (data?: any) => api.post('/presence/heartbeat', data || {}).then(res => res.data),
  logout: () => api.post('/presence/logout').then(res => res.data),
};

export const transferApi = {
  getAll: (params?: { type?: string; status?: string }) =>
    api.get('/transfers', { params }).then(res => res.data),
  getOne: (id: string) =>
    api.get(`/transfers/${id}`).then(res => res.data),
  getNextCode: () =>
    api.get('/transfers/next-code').then(res => res.data as { code: string }),
  create: (data: any) =>
    api.post('/transfers', data).then(res => res.data),
  update: (id: string, data: any) =>
    api.patch(`/transfers/${id}`, data).then(res => res.data),
  delete: (id: string) =>
    api.delete(`/transfers/${id}`).then(res => res.data),
};

export const databaseApi = {
  getStatus: () => api.get('/database/status').then(res => res.data),
  resolveUri: (uri: string) => api.post('/database/resolve', { uri }).then(res => res.data),
  addDatabase: (data: { name: string; uri: string; autoClone?: boolean }) => api.post('/database/add', data).then(res => res.data),
  syncDatabase: (id: string) => api.post(`/database/sync/${id}`).then(res => res.data),
  failoverDatabase: (id: string) => api.post(`/database/failover/${id}`).then(res => res.data),
  deleteDatabase: (id: string) => api.delete(`/database/${id}`).then(res => res.data),
  updateSettings: (data: { autoFailover?: boolean; realtimeSync?: boolean; maxLatencyMs?: number }) => api.patch('/database/settings', data).then(res => res.data),
};

export const getImageUrl = (path: string) => {
  if (!path) return '';
  if (path.startsWith('http')) return path;
  const baseUrl = getApiBaseUrl();
  return `${baseUrl}${path.startsWith('/') ? '' : '/'}${path}`;
};

export default api;
