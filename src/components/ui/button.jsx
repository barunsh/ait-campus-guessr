import { cva } from 'class-variance-authority'
import { cn } from '@/lib/utils'

const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-xl text-sm font-semibold transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/70 disabled:pointer-events-none disabled:opacity-40 active:scale-[0.98] select-none',
  {
    variants: {
      variant: {
        default:
          'bg-accent text-bg hover:bg-accent/90 shadow-lg shadow-accent/20',
        secondary:
          'bg-surface-2 text-ink border border-line hover:bg-line',
        ghost: 'text-muted hover:bg-surface-2 hover:text-ink',
        success:
          'bg-truth text-bg hover:bg-truth/90 shadow-lg shadow-truth/20',
      },
      size: {
        // Every size clears the 44px minimum tap target.
        default: 'min-h-11 px-5 py-2.5',
        lg: 'min-h-13 px-7 text-base',
        icon: 'size-11 rounded-lg',
      },
    },
    defaultVariants: { variant: 'default', size: 'default' },
  },
)

export function Button({ className, variant, size, ...props }) {
  return (
    <button
      className={cn(buttonVariants({ variant, size }), className)}
      {...props}
    />
  )
}
