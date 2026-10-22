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
    closeVariant: 'auto'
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
          'fixed inset-0 z-[200] bg-black/80 backdrop-blur-sm data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0',
          props.overlayClass,
        )
      "
    />
    <DialogContent
      v-bind="forwarded"
      :class="
        cn(
          'fixed left-[50%] top-[50%] z-[201] grid w-full max-w-lg translate-x-[-50%] translate-y-[-50%] gap-4 border bg-background p-6 shadow-2xl duration-200 data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:slide-out-to-left-1/2 data-[state=closed]:slide-out-to-top-[48%] data-[state=open]:slide-in-from-left-1/2 data-[state=open]:slide-in-from-top-[48%] sm:rounded-lg md:w-full',
          props.class,
        )
      "
    >
      <slot />

      <DialogClose
        v-if="!hideClose"
        :class="
          cn(
            'absolute right-5 top-5 z-[220] w-9 h-9 rounded-xl flex items-center justify-center transition-all duration-200 active:scale-90 focus:outline-none cursor-pointer backdrop-blur-md border shadow-md group',
            closeVariant === 'dark'
              ? 'bg-slate-100 hover:bg-slate-200 text-slate-700 hover:text-slate-900 border-slate-200/80 shadow-xs'
              : 'bg-white/15 hover:bg-white/25 text-white border-white/20 shadow-md',
            props.closeClass
          )
        "
      >
        <X class="h-4 w-4 stroke-[2.5] transition-transform duration-200 group-hover:rotate-90" />
        <span class="sr-only">Fermer</span>
      </DialogClose>
    </DialogContent>
  </DialogPortal>
</template>
