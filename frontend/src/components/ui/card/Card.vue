<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { cn } from '@/lib/utils'

const props = defineProps<{
  class?: HTMLAttributes['class']
}>()
</script>

<template>
  <div
    :class="
      cn(
        'rounded-[20px] bg-[var(--ds-surface)] text-[var(--ds-text)] shadow-[var(--ds-shadow-card)]',
        props.class,
      )
    "
  >
    <slot />
  </div>
</template>
