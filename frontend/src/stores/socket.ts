import { defineStore } from 'pinia';
import { ref } from 'vue';
import { io, Socket } from 'socket.io-client';
import { useAuthStore } from './auth';
import { useDataCacheStore } from './dataCache';
import { presenceApi } from '../api';
import { getApiBaseUrl } from '../api/serverConfig';

export interface ActiveUser {
  socketId: string;
  userId: string;
  name: string;
  role: string;
  device?: 'phone' | 'pc' | string;
  devices?: string[];
  connectedAt: string;
}

export const useSocketStore = defineStore('socket', () => {
  const socket = ref<Socket | null>(null);
  const isConnected = ref(false);
  const onlineCount = ref(0);
  const onlineUsers = ref<ActiveUser[]>([]);
  const listeners = new Map<string, Set<Function>>();
  let presenceTimer: ReturnType<typeof setInterval> | null = null;
  let windowListenersAttached = false;

  if (typeof window !== 'undefined' && !(window as any).__socketUrlListenerAttached) {
    (window as any).__socketUrlListenerAttached = true;
    window.addEventListener('server-url-changed', () => {
      if (socket.value) {
        console.log('🔄 Reconnecting Socket.IO to new server URL...');
        socket.value.disconnect();
        socket.value = null;
        isConnected.value = false;
        connect();
      }
    });
  }

  function connect() {
    if (socket.value && socket.value.connected) return;

    const authStore = useAuthStore();
    const backendUrl = getApiBaseUrl();

    socket.value = io(backendUrl, {
      transports: ['websocket', 'polling'],
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 2000,
      reconnectionDelayMax: 8000,
    });

    socket.value.on('connect', () => {
      console.log('⚡ Socket.IO connected:', socket.value?.id);
      isConnected.value = true;
      identify();
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('app:live-sync'));
      }
    });

    socket.value.on('disconnect', () => {
      console.log('⚡ Socket.IO disconnected');
      isConnected.value = false;
    });

    socket.value.on('users:online', () => {
      // Socket pushes are just a trigger; REST presence (DB) is the single source of truth
      void refreshOnline();
    });

    // Global listener dispatcher for both WebSockets AND local window events (Vercel-proof)
    const handleEventDispatch = (eventName: string, payload: any) => {
      const cacheStore = useDataCacheStore();
      if (eventName === 'car:change') {
        cacheStore.invalidateCars();
        cacheStore.invalidateDashboard();
      }
      else if (eventName === 'reservation:change') {
        cacheStore.invalidateReservations();
        cacheStore.invalidateCars();
        cacheStore.invalidateDashboard();
      }
      else if (eventName === 'depense:change') {
        cacheStore.invalidateDepenses();
        cacheStore.invalidateDashboard();
      }
      else if (eventName === 'contract:change') {
        cacheStore.invalidateContrats();
        cacheStore.invalidateCars();
        cacheStore.invalidateReservations();
        cacheStore.invalidateDashboard();
      }
      else if (eventName === 'client:change') {
        cacheStore.invalidateClients();
      }

      const callbacks = listeners.get(eventName);
      if (callbacks) {
        callbacks.forEach((cb) => cb(payload));
      }
    };

    const events = ['contract:change', 'car:change', 'reservation:change', 'depense:change', 'client:change', 'dashboard:refresh', 'user:login', 'gps:speed-alert', 'gps:position-update'];
    events.forEach((eventName) => {
      socket.value?.on(eventName, (payload: any) => handleEventDispatch(eventName, payload));
    });
    if (typeof window !== 'undefined' && !windowListenersAttached) {
      windowListenersAttached = true;
      events.forEach((eventName) => {
        window.addEventListener(eventName, (e: any) => handleEventDispatch(eventName, e.detail));
      });
    }
  }

  function notifyDataChange(eventName: string, payload: any = {}) {
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent(eventName, { detail: payload }));
    }
    if (socket.value && socket.value.connected) {
      socket.value.emit('data:change', { eventName, payload });
    }
  }

  function identify() {
    const authStore = useAuthStore();
    if (socket.value && authStore.user) {
      socket.value.emit('user:identify', {
        userId: authStore.user.id || authStore.user._id,
        name: `${authStore.user.firstName || ''} ${authStore.user.lastName || ''}`.trim() || authStore.user.cin,
        role: authStore.user.role || 'user',
      });
    }
  }

  function disconnect() {
    if (socket.value) {
      socket.value.emit('user:logout');
      socket.value.disconnect();
      socket.value = null;
      isConnected.value = false;
    }
  }

  function onEvent(event: string, callback: Function) {
    if (!listeners.has(event)) {
      listeners.set(event, new Set());
    }
    listeners.get(event)!.add(callback);

    // Return cleanup function
    return () => {
      listeners.get(event)?.delete(callback);
    };
  }

  async function sendHeartbeat() {
    try {
      await presenceApi.heartbeat({ device: 'pc' });
    } catch (err) {
      // ignore polling failures
    }
  }

  async function refreshOnline() {
    try {
      const data = await presenceApi.online();
      onlineCount.value = data.count || 0;
      onlineUsers.value = (data.users || []).map((u: any) => ({
        socketId: u.socketId || '',
        userId: u.userId,
        name: u.name || '',
        role: u.role || 'user',
        device: u.device || 'pc',
        devices: Array.isArray(u.devices) && u.devices.length ? u.devices : [u.device || 'pc'],
        connectedAt: u.lastSeen,
      }));
    } catch (err) {
      // ignore polling failures
    }
  }

  function startPresence() {
    stopPresence();
    sendHeartbeat();
    refreshOnline();
    presenceTimer = setInterval(() => {
      sendHeartbeat();
      refreshOnline();
    }, 30_000);
  }

  function stopPresence() {
    if (presenceTimer) {
      clearInterval(presenceTimer);
      presenceTimer = null;
    }
  }

  return {
    socket,
    isConnected,
    onlineCount,
    onlineUsers,
    connect,
    identify,
    disconnect,
    notifyDataChange,
    onEvent,
    startPresence,
    stopPresence,
  };
});
