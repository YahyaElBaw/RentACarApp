<script setup lang="ts">
import type { Component, HTMLAttributes } from 'vue'
import { cn } from '@/lib/utils'

const props = defineProps<{
  icon?: Component
  title: string
  description?: string
  class?: HTMLAttributes['class']
}>()
</script>

<template>
  <div
    :class="
      cn(
        'flex flex-col items-center justify-center text-center py-10 px-6 rounded-[12px] border border-dashed border-[var(--ds-border)] bg-[var(--ds-surface)]',
        props.class,
      )
    "
  >
    <div
      v-if="icon"
      class="w-11 h-11 rounded-[12px] bg-[#F3F4F6] text-[var(--ds-text-secondary)] flex items-center justify-center mb-3"
    >
      <component :is="icon" class="w-5 h-5 stroke-[1.5]" />
    </div>
    <p class="text-[14px] font-medium text-[var(--ds-text)]">
      {{ title }}
    </p>
    <p v-if="description" class="text-[12px] text-[var(--ds-text-secondary)] mt-1 max-w-sm">
      {{ description }}
    </p>
    <div v-if="$slots.action" class="mt-4">
      <slot name="action" />
    </div>
  </div>
</template>
