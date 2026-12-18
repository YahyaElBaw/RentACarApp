<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { TabsList, type TabsListProps } from 'radix-vue'
import { cn } from '@/lib/utils'

const props = defineProps<TabsListProps & { class?: HTMLAttributes['class'] }>()
</script>

<template>
  <TabsList
    v-bind="props"
    :class="
      cn(
        'inline-flex items-center gap-1 border-b border-[var(--ds-border)] w-full overflow-x-auto',
        props.class,
      )
    "
  >
    <slot />
  </TabsList>
</template>
