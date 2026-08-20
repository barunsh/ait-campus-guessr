import { Avatar } from '@/components/Avatar'
import { formatDistance } from '@/lib/game'
import { cn } from '@/lib/utils'

const MEDAL = ['🥇', '🥈', '🥉']

export function Leaderboard({ rows, highlightId, showLastRound = true, compact }) {
  if (!rows?.length) {
    return (
      <p className="py-8 text-center text-sm text-muted">
        Nobody on the board yet.
      </p>
    )
  }

  return (
    <ol className="space-y-2">
      {rows.map((row, i) => {
        const me = row.id === highlightId
        return (
          <li
            key={row.id}
            className={cn(
              'flex animate-pop-in items-center gap-3 rounded-xl border px-3 py-2.5',
              me
                ? 'border-accent bg-accent/10'
                : 'border-line bg-surface-2/70',
              !row.connected && 'opacity-45',
            )}
            style={{ animationDelay: `${Math.min(i, 8) * 45}ms` }}
          >
            <span className="w-7 shrink-0 text-center text-lg font-black tabular-nums">
              {MEDAL[row.rank - 1] ?? (
                <span className="text-muted">{row.rank}</span>
              )}
            </span>

            <Avatar nick={row.nick} size={compact ? 32 : 40} />

            <span className="min-w-0 flex-1 truncate font-bold">
              {row.nick}
              {me && <span className="ml-1.5 text-xs text-accent">you</span>}
            </span>

            {showLastRound && row.lastRound && (
              <span className="shrink-0 text-right text-xs text-muted">
                {row.lastRound.timedOut ? (
                  <span className="text-danger">no guess</span>
                ) : (
                  <>
                    {formatDistance(row.lastRound.distance)}
                    <br />
                    <span className="text-truth">
                      +{row.lastRound.score.toLocaleString()}
                    </span>
                  </>
                )}
              </span>
            )}

            <span className="w-16 shrink-0 text-right text-lg font-black tabular-nums text-accent">
              {row.total.toLocaleString()}
            </span>
          </li>
        )
      })}
    </ol>
  )
}

export function Podium({ rows }) {
  const top = rows.slice(0, 3)
  const order = [1, 0, 2] // silver, gold, bronze left-to-right
  // Indexed by rank, not by column position: gold must be the tallest block.
  const heights = ['h-36', 'h-24', 'h-16']

  return (
    <div className="flex items-end justify-center gap-2 sm:gap-4">
      {order.map((idx) => {
        const row = top[idx]
        if (!row) return <div key={idx} className="w-20 sm:w-28" />
        return (
          <div key={row.id} className="flex w-20 flex-col items-center sm:w-28">
            <span className="mb-1 text-3xl">{MEDAL[idx]}</span>
            <Avatar nick={row.nick} size={44} />
            <span className="mt-1.5 w-full truncate text-center text-sm font-bold">
              {row.nick}
            </span>
            <span className="text-sm font-black tabular-nums text-accent">
              {row.total.toLocaleString()}
            </span>
            <div
              className={cn(
                'mt-2 w-full animate-rise rounded-t-xl border border-b-0 border-line',
                heights[idx],
                idx === 0 ? 'bg-gold/25' : 'bg-surface-2',
              )}
              style={{ animationDelay: `${idx * 120}ms` }}
            />
          </div>
        )
      })}
    </div>
  )
}
