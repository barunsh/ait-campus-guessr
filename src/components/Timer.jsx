import { cn } from '@/lib/utils'

export function TimerBar({ seconds, total, className }) {
  const fraction = total > 0 ? Math.max(0, Math.min(seconds / total, 1)) : 0
  const urgent = seconds !== null && seconds <= 10

  return (
    <div className={cn('flex items-center gap-3', className)}>
      <div
        className={cn(
          'flex size-14 shrink-0 items-center justify-center rounded-full text-2xl font-black tabular-nums transition-colors',
          urgent ? 'bg-danger text-white' : 'bg-surface-2 text-ink',
          urgent && 'animate-pulse-urgent',
        )}
      >
        {seconds ?? '--'}
      </div>
      <div className="h-3 flex-1 overflow-hidden rounded-full bg-surface-2">
        <div
          className={cn(
            'h-full rounded-full transition-[width] duration-100 ease-linear',
            urgent ? 'bg-danger' : 'bg-accent',
          )}
          style={{ width: `${fraction * 100}%` }}
        />
      </div>
    </div>
  )
}
