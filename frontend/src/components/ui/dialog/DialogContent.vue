<script setup lang="ts">
import {
  DialogClose,
  DialogContent,
  type DialogContentEmits,
  type DialogContentProps,
  DialogOverlay,
  DialogPortal,
  useForwardPropsEmits,
} from 'radix-vue'
import { X } from 'lucide-vue-next'
import { cn } from '@/lib/utils'

const props = withDefaults(
  defineProps<DialogContentProps & {
    class?: string,
    overlayClass?: string,
    hideClose?: boolean,
    closeClass?: string,
    closeVariant?: 'light' | 'dark' | 'auto'
  }>(),
  {
    closeVariant: 'dark'
  }
)
const emits = defineEmits<DialogContentEmits>()

const forwarded = useForwardPropsEmits(props, emits)
</script>

<template>
  <DialogPortal>
    <DialogOverlay
      :class="
        cn(
          'fixed inset-0 z-[200] bg-[#14171F]/40 transition-opacity duration-200 ease-out data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0',
          props.overlayClass,
        )
      "
    />
    <DialogContent
      v-bind="forwarded"
      :class="
        cn(
          'fixed left-[50%] top-[50%] z-[201] grid w-[calc(100%-2rem)] translate-x-[-50%] translate-y-[-50%] gap-4 rounded-[12px] border border-[var(--ds-border)] bg-[var(--ds-surface)] p-6 text-[var(--ds-text)] shadow-[var(--ds-shadow-overlay)] transition-all duration-200 ease-out data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0',
          !props.class?.includes('max-w-') && 'max-w-lg',
          props.class,
        )
      "
    >
      <slot />

      <DialogClose
        v-if="!hideClose"
        :class="
          cn(
            'absolute right-4 top-4 z-[220] min-h-[44px] min-w-[44px] sm:min-h-[34px] sm:min-w-[34px] sm:h-8 sm:w-8 rounded-[8px] flex items-center justify-center transition-colors duration-150 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ds-primary)] cursor-pointer border',
            closeVariant === 'light'
              ? 'bg-white/15 hover:bg-white/25 text-white border-white/20'
              : 'bg-[var(--ds-surface)] hover:bg-[#F3F4F6] text-[var(--ds-text-secondary)] hover:text-[var(--ds-text)] border-[var(--ds-border)]',
            props.closeClass
          )
        "
      >
        <X class="h-4 w-4 stroke-[1.5]" />
        <span class="sr-only">Fermer</span>
      </DialogClose>
    </DialogContent>
  </DialogPortal>
</template>
