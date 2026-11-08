<template>
  <span
    :class="[
      'inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold tracking-wide border transition-all duration-300',
      badgeClass
    ]"
  >
    <span :class="['w-2 h-2 rounded-full', dotClass]" />
    {{ label }}
  </span>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { CarStatus } from '../types';

const props = defineProps<{
  status: CarStatus;
}>();

const label = computed(() => {
  switch (props.status) {
    case 'moving':
      return 'Moving';
    case 'idle':
      return 'Idle';
    case 'offline':
    default:
      return 'Offline';
  }
});

const badgeClass = computed(() => {
  switch (props.status) {
    case 'moving':
      return 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/30';
    case 'idle':
      return 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/30';
    case 'offline':
    default:
      return 'bg-slate-500/10 text-slate-600 dark:text-slate-400 border-slate-500/20';
  }
});

const dotClass = computed(() => {
  switch (props.status) {
    case 'moving':
      return 'bg-emerald-500 animate-pulse';
    case 'idle':
      return 'bg-amber-500';
    case 'offline':
    default:
      return 'bg-slate-400';
  }
});
</script>
