import { type VariantProps, cva } from 'class-variance-authority'

export { default as Button } from './Button.vue'

export const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-[12px] text-[14px] font-medium transition-all duration-150 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ds-primary)] focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 cursor-pointer select-none',
  {
    variants: {
      variant: {
        default:
          'ds-brand-gradient text-white shadow-[var(--ds-shadow-primary)] hover:opacity-95',
        destructive:
          'bg-[var(--ds-rose)] text-white hover:bg-[#BE123C]',
        'destructive-outline':
          'border border-[var(--ds-red-border)] bg-[var(--ds-red-tint)] text-[var(--ds-rose)] hover:bg-[#FFE4E6]',
        outline:
          'border border-[var(--ds-border)] bg-[var(--ds-surface)] text-[var(--ds-text)] hover:bg-[#F4F5FB]',
        secondary:
          'border border-[var(--ds-border)] bg-[var(--ds-surface)] text-[var(--ds-text)] hover:bg-[#F4F5FB]',
        ghost:
          'text-[var(--ds-text-secondary)] hover:bg-[#F4F5FB] hover:text-[var(--ds-text)]',
        link: 'text-[var(--ds-primary)] underline-offset-4 hover:underline',
      },
      size: {
        default: 'min-h-[44px] sm:min-h-[40px] px-4 py-2',
        sm: 'min-h-[44px] sm:min-h-[36px] rounded-[12px] px-3.5 text-[13px]',
        lg: 'min-h-[44px] px-5 py-2.5',
        icon: 'min-h-[44px] min-w-[44px] sm:min-h-[38px] sm:min-w-[38px] sm:h-[38px] sm:w-[38px] p-0',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  },
)

export type ButtonVariants = VariantProps<typeof buttonVariants>
