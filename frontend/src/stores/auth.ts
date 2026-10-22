import { defineStore } from 'pinia';
import { ref, computed } from 'vue';
import { authApi, presenceApi } from '../api';
import router from '../router';

const THREE_HOURS_MS = 3 * 60 * 60 * 1000; // 3 hours in ms

// On startup, immediately purge any legacy localStorage auth tokens to ensure
// closing the app or logging out forces the user back to the login screen on reopen.
if (typeof window !== 'undefined') {
  try {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    localStorage.removeItem('loginAt');
  } catch (_) {}
}

const getStored = (key: string) => {
  if (typeof window === 'undefined') return '';
  return sessionStorage.getItem(key) || '';
};

const setStored = (key: string, val: string) => {
  sessionStorage.setItem(key, val);
  // Guarantee localStorage never keeps the auth tokens
  try {
    localStorage.removeItem(key);
  } catch (_) {}
};

const removeStored = (key: string) => {
  sessionStorage.removeItem(key);
  try {
    localStorage.removeItem(key);
  } catch (_) {}
};

let autoLogoutTimer: any = null;
let periodicCheckInterval: any = null;

export const useAuthStore = defineStore('auth', () => {
  const initialUser = getStored('user');
  const user = ref(initialUser ? JSON.parse(initialUser) : null);
  const token = ref(getStored('token'));

  const isAuthenticated = computed(() => !!token.value);
  const isAdmin = computed(() => user.value?.role === 'admin' || user.value?.role === 'super_admin');
  const isSuperAdmin = computed(() => user.value?.role === 'super_admin');

  const clearState = () => {
    token.value = '';
    user.value = null;
    removeStored('token');
    removeStored('user');
    removeStored('loginAt');
    if (autoLogoutTimer) {
      clearTimeout(autoLogoutTimer);
      autoLogoutTimer = null;
    }
  };

  if (typeof window !== 'undefined') {
    window.addEventListener('auth:logout', clearState);
  }

  function scheduleAutoLogout(delayMs: number) {
    if (autoLogoutTimer) {
      clearTimeout(autoLogoutTimer);
      autoLogoutTimer = null;
    }
    const safeDelay = Math.max(0, delayMs);
    autoLogoutTimer = setTimeout(() => {
      forceLogout('3h');
    }, safeDelay);
  }

  function checkSessionExpiration(): boolean {
    if (!token.value) return false;
    const loginAtStr = sessionStorage.getItem('loginAt');
    if (!loginAtStr) {
      // If logged in but loginAt is missing, set it now and schedule 3h
      sessionStorage.setItem('loginAt', String(Date.now()));
      scheduleAutoLogout(THREE_HOURS_MS);
      return false;
    }
    const loginAt = parseInt(loginAtStr, 10);
    if (isNaN(loginAt) || Date.now() - loginAt >= THREE_HOURS_MS) {
      forceLogout('3h');
      return true;
    }
    return false;
  }

  async function forceLogout(reason: string = '3h') {
    if (autoLogoutTimer) {
      clearTimeout(autoLogoutTimer);
      autoLogoutTimer = null;
    }
    try {
      await presenceApi.logout().catch(() => {});
    } catch (_) {}
    try {
      await authApi.logout().catch(() => {});
    } catch (_) {}

    token.value = '';
    user.value = null;
    removeStored('token');
    removeStored('user');
    removeStored('loginAt');

    router.push({ name: 'login', query: { expired: reason } });
  }

  // Restore timer on store init (e.g. reload within the 3h window)
  if (token.value) {
    const storedLoginAt = sessionStorage.getItem('loginAt');
    if (storedLoginAt) {
      const elapsed = Date.now() - parseInt(storedLoginAt, 10);
      if (elapsed >= THREE_HOURS_MS) {
        forceLogout('3h');
      } else {
        scheduleAutoLogout(THREE_HOURS_MS - elapsed);
      }
    } else {
      sessionStorage.setItem('loginAt', String(Date.now()));
      scheduleAutoLogout(THREE_HOURS_MS);
    }
  }

  // Periodic interval & focus check to catch throttled timers or sleep wakeups
  if (typeof window !== 'undefined' && !periodicCheckInterval) {
    periodicCheckInterval = setInterval(() => {
      checkSessionExpiration();
    }, 30000);

    window.addEventListener('focus', () => {
      checkSessionExpiration();
    });
  }

  async function login(credentials: { cin: string; phone: string }) {
    try {
      const data = await authApi.login(credentials);
      token.value = data.access_token;
      user.value = data.user;
      
      const now = Date.now();
      setStored('token', data.access_token);
      setStored('user', JSON.stringify(data.user));
      setStored('loginAt', String(now));
      
      scheduleAutoLogout(THREE_HOURS_MS);
      return true;
    } catch (error) {
      console.error('Login failed:', error);
      throw error;
    }
  }

  async function logout() {
    if (autoLogoutTimer) {
      clearTimeout(autoLogoutTimer);
      autoLogoutTimer = null;
    }
    try {
      await presenceApi.logout();
    } catch (error) {
      console.error('Presence logout failed:', error);
    }
    try {
      await authApi.logout();
    } catch (error) {
      console.error('Logout API call failed:', error);
    }
    token.value = '';
    user.value = null;
    removeStored('token');
    removeStored('user');
    removeStored('loginAt');
    router.push('/login');
  }

  async function fetchProfile() {
    if (!token.value) return false;
    try {
      await authApi.getProfile();
      return true;
    } catch (error: any) {
      if (error?.response?.status === 401) {
        token.value = '';
        user.value = null;
        removeStored('token');
        removeStored('user');
        removeStored('loginAt');
      }
      return false;
    }
  }

  return {
    user,
    token,
    isAuthenticated,
    isAdmin,
    isSuperAdmin,
    login,
    logout,
    fetchProfile,
    checkSessionExpiration,
    forceLogout,
  };
});
