<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { cn } from '@/lib/utils'

const props = defineProps<{
  class?: HTMLAttributes['class']
}>()
</script>

<template>
  <thead :class="cn('sticky top-0 z-10 bg-[#F7F8FA] [&_tr]:border-b [&_tr]:border-[var(--ds-border)]', props.class)">
    <slot />
  </thead>
</template>
