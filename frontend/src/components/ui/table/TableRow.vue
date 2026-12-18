<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { cn } from '@/lib/utils'

const props = defineProps<{
  class?: HTMLAttributes['class']
}>()
</script>

<template>
  <tr
    :class="
      cn(
        'h-12 border-b border-[var(--ds-border)] transition-colors duration-150 ease-out hover:bg-[#F7F8FA] data-[state=selected]:bg-[var(--ds-primary-tint)]',
        props.class,
      )
    "
  >
    <slot />
  </tr>
</template>
