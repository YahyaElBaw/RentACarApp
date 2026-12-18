<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { TabsTrigger, type TabsTriggerProps } from 'radix-vue'
import { cn } from '@/lib/utils'

const props = defineProps<TabsTriggerProps & { class?: HTMLAttributes['class'] }>()
</script>

<template>
  <TabsTrigger
    v-bind="props"
    :class="
      cn(
        'inline-flex items-center justify-center gap-2 whitespace-nowrap px-3.5 py-2.5 min-h-[44px] sm:min-h-[40px] text-[14px] font-medium text-[var(--ds-text-secondary)] border-b-2 border-transparent -mb-px transition-colors duration-200 ease-out hover:text-[var(--ds-text)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ds-primary)] data-[state=active]:border-[var(--ds-primary)] data-[state=active]:text-[var(--ds-primary)] disabled:pointer-events-none disabled:opacity-50 cursor-pointer',
        props.class,
      )
    "
  >
    <slot />
  </TabsTrigger>
</template>
