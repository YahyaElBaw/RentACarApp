<template>
  <header class="h-16 border-b border-slate-200 dark:border-slate-800 bg-white/90 dark:bg-slate-900/90 backdrop-blur-md px-4 sm:px-6 flex items-center justify-between z-20 transition-colors">
    <!-- Brand Title -->
    <div class="flex items-center gap-3">
      <div class="w-10 h-10 rounded-xl bg-gradient-to-tr from-indigo-600 to-violet-500 flex items-center justify-center shadow-lg shadow-indigo-500/20">
        <Navigation class="w-5 h-5 text-white animate-spin-slow" />
      </div>
      <div>
        <h1 class="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
          AutoTrack <span class="text-xs px-2 py-0.5 rounded font-mono font-medium bg-indigo-100 text-indigo-700 dark:bg-indigo-900/40 dark:text-indigo-300">LIVE</span>
        </h1>
        <p class="text-xs text-slate-500 dark:text-slate-400 hidden sm:block">Fleet GPS Real-Time Telemetry</p>
      </div>
    </div>

    <!-- Center: Connection Indicator -->
    <div class="flex items-center gap-2 px-3 py-1.5 rounded-full border bg-slate-50 dark:bg-slate-800/60 border-slate-200 dark:border-slate-700">
      <div :class="['w-2.5 h-2.5 rounded-full transition-all duration-300', connectionIndicatorClass]" />
      <span class="text-xs font-semibold uppercase tracking-wider text-slate-700 dark:text-slate-300">
        {{ connectionLabel }}
      </span>
    </div>

    <!-- Right: Sync, User, Theme & Logout -->
    <div class="flex items-center gap-3">
      <!-- Sync Cars from RentCarApp -->
      <button
        @click="handleSyncCars"
        :disabled="syncing"
        class="flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-lg border border-indigo-200 dark:border-indigo-800/60 bg-indigo-50/60 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300 hover:bg-indigo-100 dark:hover:bg-indigo-900/60 transition disabled:opacity-50 cursor-pointer shadow-xs"
        title="Synchroniser la liste des véhicules depuis RentCarApp"
      >
        <RefreshCw :class="['w-3.5 h-3.5', syncing ? 'animate-spin' : '']" />
        <span class="hidden sm:inline">{{ syncing ? 'Sync...' : 'Sync Flotte' }}</span>
      </button>

      <!-- User info -->
      <div class="hidden md:flex flex-col items-end">
        <span class="text-xs font-semibold text-slate-800 dark:text-slate-200">{{ authStore.user?.fullName }}</span>
        <span class="text-[10px] font-mono uppercase px-1.5 py-0.2 rounded bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-400">
          {{ authStore.userRole }}
        </span>
      </div>

      <!-- Dark / Light Mode Toggle -->
      <button
        @click="toggleTheme"
        class="p-2 rounded-lg text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
        title="Toggle Theme"
      >
        <Sun v-if="isDark" class="w-5 h-5 text-amber-400" />
        <Moon v-else class="w-5 h-5 text-slate-600" />
      </button>

      <!-- Logout -->
      <button
        @click="handleLogout"
        class="flex items-center gap-1.5 text-xs font-medium px-3 py-1.5 rounded-lg border border-red-200 dark:border-red-900/40 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 transition"
      >
        <LogOut class="w-4 h-4" />
        <span class="hidden sm:inline">Logout</span>
      </button>
    </div>
  </header>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue';
import { useRouter } from 'vue-router';
import { useAuthStore } from '../stores/auth';
import { useSocketStore } from '../stores/socket';
import { useCarsStore } from '../stores/cars';
import { apiClient } from '../api/client';
import { Navigation, Sun, Moon, LogOut, RefreshCw } from 'lucide-vue-next';

const router = useRouter();
const authStore = useAuthStore();
const socketStore = useSocketStore();
const carsStore = useCarsStore();

const isDark = ref(false);
const syncing = ref(false);

async function handleSyncCars() {
  syncing.value = true;
  try {
    await apiClient.post('/cars/sync');
    await carsStore.fetchCars();
  } catch (err) {
    console.warn('Sync failed, falling back to fetchCars', err);
    await carsStore.fetchCars();
  } finally {
    syncing.value = false;
  }
}

onMounted(() => {
  isDark.value = document.documentElement.classList.contains('dark') ||
    window.matchMedia('(prefers-color-scheme: dark)').matches;
  if (isDark.value) {
    document.documentElement.classList.add('dark');
  }
});

function toggleTheme() {
  isDark.value = !isDark.value;
  if (isDark.value) {
    document.documentElement.classList.add('dark');
    localStorage.setItem('theme', 'dark');
  } else {
    document.documentElement.classList.remove('dark');
    localStorage.setItem('theme', 'light');
  }
}

const connectionLabel = computed(() => {
  if (socketStore.status === 'connected') return 'LIVE STREAM';
  if (socketStore.status === 'connecting') return 'CONNECTING...';
  return 'OFFLINE';
});

const connectionIndicatorClass = computed(() => {
  if (socketStore.status === 'connected') return 'bg-emerald-500 animate-pulse';
  if (socketStore.status === 'connecting') return 'bg-amber-500 animate-ping';
  return 'bg-red-500';
});

function handleLogout() {
  socketStore.disconnect();
  authStore.logout();
  router.push('/login');
}
</script>
