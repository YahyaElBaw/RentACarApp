<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import {
  DialogRoot,
  DialogPortal,
  DialogOverlay,
  DialogContent,
  DialogClose,
  DialogTitle,
  DialogDescription,
} from 'radix-vue'
import { X } from 'lucide-vue-next'
import { cn } from '@/lib/utils'

const props = withDefaults(
  defineProps<{
    open: boolean
    side?: 'left' | 'right'
    title?: string
    description?: string
    class?: HTMLAttributes['class']
    widthClass?: string
  }>(),
  {
    side: 'right',
    widthClass: 'w-full max-w-[420px]',
  }
)

const emit = defineEmits<{
  (e: 'update:open', value: boolean): void
}>()
</script>

<template>
  <DialogRoot :open="open" @update:open="emit('update:open', $event)">
    <DialogPortal>
      <DialogOverlay
        class="fixed inset-0 z-[200] bg-[#14171F]/35 transition-opacity duration-200 ease-out"
      />
      <DialogContent
        :class="
          cn(
            'fixed top-0 bottom-0 z-[201] flex flex-col bg-[var(--ds-surface)] text-[var(--ds-text)] shadow-[var(--ds-shadow-overlay)] transition-transform duration-200 ease-out focus:outline-none',
            side === 'right'
              ? 'right-0 border-l border-[var(--ds-border)]'
              : 'left-0 border-r border-[var(--ds-border)]',
            widthClass,
            props.class,
          )
        "
      >
        <div
          v-if="title || $slots.header"
          class="flex items-center justify-between gap-3 px-5 py-4 border-b border-[var(--ds-border)] shrink-0"
        >
          <div class="min-w-0">
            <slot name="header">
              <DialogTitle class="text-[16px] font-semibold text-[var(--ds-text)] truncate">
                {{ title }}
              </DialogTitle>
              <DialogDescription v-if="description" class="text-[12px] text-[var(--ds-text-secondary)] mt-0.5">
                {{ description }}
              </DialogDescription>
            </slot>
          </div>
          <DialogClose
            class="min-h-[44px] min-w-[44px] sm:min-h-[34px] sm:min-w-[34px] sm:h-8 sm:w-8 rounded-[8px] border border-[var(--ds-border)] bg-[var(--ds-surface)] text-[var(--ds-text-secondary)] hover:bg-[#F3F4F6] hover:text-[var(--ds-text)] flex items-center justify-center transition-colors duration-150 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ds-primary)] cursor-pointer shrink-0"
          >
            <X class="w-4 h-4 stroke-[1.5]" />
            <span class="sr-only">Fermer</span>
          </DialogClose>
        </div>

        <div class="flex-1 overflow-y-auto p-5">
          <slot />
        </div>

        <div
          v-if="$slots.footer"
          class="px-5 py-4 border-t border-[var(--ds-border)] bg-[var(--ds-bg)] shrink-0"
        >
          <slot name="footer" />
        </div>
      </DialogContent>
    </DialogPortal>
  </DialogRoot>
</template>
