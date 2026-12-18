<script lang="ts">
import { type VariantProps, cva } from 'class-variance-authority'

export const badgeVariants = cva(
  'inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[12px] font-medium leading-4 transition-colors duration-150 ease-out whitespace-nowrap',
  {
    variants: {
      variant: {
        default:
          'border-[#C7D2FE] bg-[var(--ds-primary-tint)] text-[var(--ds-primary)]',
        primary:
          'border-[#C7D2FE] bg-[var(--ds-primary-tint)] text-[var(--ds-primary)]',
        green:
          'border-[var(--ds-green-border)] bg-[var(--ds-green-tint)] text-[var(--ds-green)]',
        success:
          'border-[var(--ds-green-border)] bg-[var(--ds-green-tint)] text-[var(--ds-green)]',
        amber:
          'border-[var(--ds-amber-border)] bg-[var(--ds-amber-tint)] text-[var(--ds-amber)]',
        warning:
          'border-[var(--ds-amber-border)] bg-[var(--ds-amber-tint)] text-[var(--ds-amber)]',
        red:
          'border-[var(--ds-red-border)] bg-[var(--ds-red-tint)] text-[var(--ds-red)]',
        destructive:
          'border-[var(--ds-red-border)] bg-[var(--ds-red-tint)] text-[var(--ds-red)]',
        blue:
          'border-[var(--ds-blue-border)] bg-[var(--ds-blue-tint)] text-[var(--ds-blue)]',
        info:
          'border-[var(--ds-blue-border)] bg-[var(--ds-blue-tint)] text-[var(--ds-blue)]',
        gray:
          'border-[var(--ds-gray-border)] bg-[var(--ds-gray-tint)] text-[var(--ds-gray)]',
        secondary:
          'border-[var(--ds-gray-border)] bg-[var(--ds-gray-tint)] text-[var(--ds-gray)]',
        outline:
          'border-[var(--ds-border)] bg-transparent text-[var(--ds-text-secondary)]',
      },
    },
    defaultVariants: {
      variant: 'default',
    },
  },
)
</script>

<script setup lang="ts">
import { type HTMLAttributes } from 'vue'
import { cn } from '@/lib/utils'

interface BadgeProps extends /* @vue-ignore */ VariantProps<typeof badgeVariants> {
  class?: HTMLAttributes['class']
  variant?:
    | 'default'
    | 'primary'
    | 'green'
    | 'success'
    | 'amber'
    | 'warning'
    | 'red'
    | 'destructive'
    | 'blue'
    | 'info'
    | 'gray'
    | 'secondary'
    | 'outline'
}

const props = defineProps<BadgeProps>()
</script>

<template>
  <span :class="cn(badgeVariants({ variant: props.variant }), props.class)">
    <slot />
  </span>
</template>
