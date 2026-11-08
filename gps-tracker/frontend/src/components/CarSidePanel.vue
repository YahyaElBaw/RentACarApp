<template>
  <aside
    v-if="car"
    class="w-full sm:w-96 bg-white dark:bg-slate-900 border-l border-slate-200 dark:border-slate-800 shadow-2xl flex flex-col z-30 transition-all duration-300 h-full overflow-y-auto"
  >
    <!-- Header -->
    <div class="p-5 border-b border-slate-200 dark:border-slate-800 flex items-start justify-between bg-slate-50/50 dark:bg-slate-800/40 gap-3">
      <div class="flex-1 min-w-0">
        <div class="flex items-center gap-2 mb-1">
          <span class="px-2.5 py-0.5 rounded font-mono text-xs font-bold bg-slate-900 text-white dark:bg-white dark:text-slate-900 tracking-wider shadow-sm">
            {{ car.plate }}
          </span>
          <StatusBadge :status="car.status" />
        </div>
        <h2 class="text-lg font-bold text-slate-900 dark:text-white truncate">
          {{ car.brand }} {{ car.model }}
        </h2>
        <div class="flex items-center gap-2 mt-1">
          <span class="text-xs text-slate-500 dark:text-slate-400">
            Year {{ car.year || 2024 }}
          </span>
          <span class="text-slate-300 dark:text-slate-700">•</span>
          <div class="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-[11px] font-semibold bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 shadow-xs">
            <span 
              class="w-2.5 h-2.5 rounded-full border border-slate-400/50 shadow-xs flex-shrink-0"
              :style="{ backgroundColor: carColorStyle.body }"
            />
            <span>{{ carColorStyle.label }}</span>
          </div>
        </div>
      </div>

      <!-- Vehicle Model Preview in Car Color -->
      <div 
        class="p-2 rounded-xl bg-slate-900/90 border border-slate-700/60 shadow-inner flex items-center justify-center flex-shrink-0"
        :title="`Couleur réelle: ${carColorStyle.label}`"
      >
        <div v-html="topDownCarSvg" />
      </div>

      <button
        @click="$emit('close')"
        class="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-200/50 dark:hover:bg-slate-700/50 transition flex-shrink-0"
      >
        <X class="w-5 h-5" />
      </button>
    </div>

    <!-- Body -->
    <div class="p-5 space-y-5 flex-1">
      <!-- Follow vehicle toggle button -->
      <button
        @click="carsStore.toggleFollow()"
        :class="[
          'w-full py-2.5 px-4 rounded-xl text-xs font-semibold flex items-center justify-center gap-2 transition shadow-sm',
          carsStore.followSelectedCar
            ? 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-emerald-500/20'
            : 'bg-indigo-600 hover:bg-indigo-700 text-white shadow-indigo-500/20'
        ]"
      >
        <LocateFixed class="w-4 h-4" :class="{ 'animate-pulse': carsStore.followSelectedCar }" />
        <span>{{ carsStore.followSelectedCar ? '🟢 Suivi actif (Cliquer pour fermer & vue globale)' : '🎯 Suivre ce véhicule sur la carte' }}</span>
      </button>

      <!-- Speed & Ignition Grid -->
      <div class="grid grid-cols-2 gap-3">
        <!-- Speedometer -->
        <div class="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40">
          <div class="flex items-center gap-2 text-slate-500 dark:text-slate-400 text-xs mb-1">
            <Gauge class="w-4 h-4 text-indigo-500" />
            <span>Speed</span>
          </div>
          <div class="text-2xl font-black text-slate-900 dark:text-white font-mono">
            {{ currentSpeed }} <span class="text-xs font-normal text-slate-500">km/h</span>
          </div>
          <div class="w-full bg-slate-200 dark:bg-slate-700 h-1.5 rounded-full mt-2 overflow-hidden">
            <div
              class="h-full bg-indigo-500 transition-all duration-500 rounded-full"
              :style="{ width: `${Math.min(100, (currentSpeed / 130) * 100)}%` }"
            />
          </div>
        </div>

        <!-- Ignition Status -->
        <div class="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40">
          <div class="flex items-center gap-2 text-slate-500 dark:text-slate-400 text-xs mb-1">
            <KeyRound class="w-4 h-4 text-amber-500" />
            <span>Ignition</span>
          </div>
          <div class="flex items-center gap-2 mt-2">
            <span
              :class="[
                'w-3 h-3 rounded-full',
                isIgnitionOn ? 'bg-emerald-500 shadow-lg shadow-emerald-500/50 animate-pulse' : 'bg-red-500'
              ]"
            />
            <span class="text-sm font-bold uppercase tracking-wider text-slate-900 dark:text-white">
              {{ isIgnitionOn ? 'Engine ON' : 'Engine OFF' }}
            </span>
          </div>
        </div>
      </div>

      <!-- Telemetry Details List -->
      <div class="border border-slate-200 dark:border-slate-800 rounded-xl divide-y divide-slate-100 dark:divide-slate-800/60 text-xs">
        <!-- Heading / Compass -->
        <div class="p-3 flex items-center justify-between">
          <div class="flex items-center gap-2 text-slate-500 dark:text-slate-400">
            <Compass class="w-4 h-4 text-indigo-400" />
            <span>Heading</span>
          </div>
          <div class="flex items-center gap-2 font-mono font-medium text-slate-800 dark:text-slate-200">
            <Navigation
              class="w-3.5 h-3.5 text-indigo-500 transition-transform duration-500"
              :style="{ transform: `rotate(${car.position?.heading || 0}deg)` }"
            />
            <span>{{ car.position ? `${Math.round(car.position.heading)}° (${compassDirection})` : 'N/A' }}</span>
          </div>
        </div>

        <!-- Coordinates -->
        <div class="p-3 flex items-center justify-between">
          <div class="flex items-center gap-2 text-slate-500 dark:text-slate-400">
            <MapPin class="w-4 h-4 text-emerald-400" />
            <span>Coordinates</span>
          </div>
          <div class="font-mono text-slate-800 dark:text-slate-200 text-[11px]">
            {{ car.position ? `${car.position.lat.toFixed(5)}, ${car.position.lng.toFixed(5)}` : 'Waiting for GPS' }}
          </div>
        </div>

        <!-- Fuel level -->
        <div class="p-3 flex items-center justify-between">
          <div class="flex items-center gap-2 text-slate-500 dark:text-slate-400">
            <Fuel class="w-4 h-4 text-amber-500" />
            <span>Fuel Level</span>
          </div>
          <div class="font-mono font-semibold text-slate-800 dark:text-slate-200">
            {{ car.fuelLevel ?? 80 }}%
          </div>
        </div>

        <!-- Fournisseur GPS -->
        <div class="p-3 flex items-center justify-between">
          <div class="flex items-center gap-2 text-slate-500 dark:text-slate-400">
            <Radio class="w-4 h-4 text-emerald-500" />
            <span>Fournisseur GPS</span>
          </div>
          <div>
            <span
              v-if="gpsProviderName === 'Traci.tn'"
              class="px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-sky-100 text-sky-700 dark:bg-sky-900/40 dark:text-sky-300 border border-sky-300 dark:border-sky-700"
            >
              Traci.tn
            </span>
            <span
              v-else-if="gpsProviderName === 'Winnou.tn'"
              class="px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-700"
            >
              Winnou.tn
            </span>
            <span
              v-else-if="gpsProviderName"
              class="px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300"
            >
              {{ gpsProviderName }}
            </span>
            <span v-else class="text-slate-400 text-[11px]">—</span>
          </div>
        </div>

        <!-- IMEI Boîtier -->
        <div class="p-3 flex items-center justify-between">
          <div class="flex items-center gap-2 text-slate-500 dark:text-slate-400">
            <Cpu class="w-4 h-4 text-slate-400" />
            <span>IMEI Boîtier</span>
          </div>
          <div class="font-mono text-slate-700 dark:text-slate-300 font-semibold text-[11px]">
            {{ carImei || car.trackerId || '—' }}
          </div>
        </div>

        <!-- Last Position Timestamp -->
        <div class="p-3 flex items-center justify-between">
          <div class="flex items-center gap-2 text-slate-500 dark:text-slate-400">
            <Clock class="w-4 h-4 text-slate-400" />
            <span>Last Update</span>
          </div>
          <div class="font-medium text-slate-800 dark:text-slate-200">
            {{ relativeTime }}
          </div>
        </div>
      </div>
    </div>
  </aside>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { useCarsStore } from '../stores/cars';
import { CarWithLiveState } from '../types';
import StatusBadge from './StatusBadge.vue';
import { getCarColor, getCarSvg } from '../utils/car-color';
import {
  X,
  Gauge,
  KeyRound,
  Compass,
  MapPin,
  Fuel,
  Cpu,
  Clock,
  LocateFixed,
  Navigation,
  Radio,
} from 'lucide-vue-next';

const props = defineProps<{
  car: CarWithLiveState | null;
}>();

defineEmits(['close']);

const carsStore = useCarsStore();

const carColorStyle = computed(() => {
  return getCarColor(props.car?.color);
});

const topDownCarSvg = computed(() => {
  return getCarSvg(props.car?.color, { width: 22, height: 36 });
});

const currentSpeed = computed(() => {
  return props.car?.position ? Math.round(props.car.position.speed) : 0;
});

const isIgnitionOn = computed(() => {
  return props.car?.position?.ignition ?? false;
});

const gpsProviderName = computed(() => {
  const p = (props.car?.gpsProvider || props.car?.position?.provider || '').toLowerCase();
  if (p === 'traci') return 'Traci.tn';
  if (p === 'winnou') return 'Winnou.tn';
  return props.car?.gpsProvider || props.car?.position?.provider || '';
});

const carImei = computed(() => {
  return props.car?.gpsImei || props.car?.position?.imei || props.car?.trackerId || '';
});

const compassDirection = computed(() => {
  if (!props.car?.position) return 'N';
  const heading = props.car.position.heading;
  const directions = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  const normalized = ((heading % 360) + 360) % 360;
  const index = Math.round(normalized / 45) % 8;
  return directions[index];
});

const relativeTime = computed(() => {
  if (!props.car?.position?.timestamp) return 'No telemetry received';
  const time = new Date(props.car.position.timestamp).getTime();
  const diffSec = Math.max(0, Math.floor((Date.now() - time) / 1000));
  if (diffSec < 5) return 'Just now';
  if (diffSec < 60) return `${diffSec} seconds ago`;
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin} min ago`;
  return new Date(time).toLocaleTimeString();
});
</script>
