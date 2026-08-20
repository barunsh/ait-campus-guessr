import { Trophy } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { ScoreCounter } from '@/components/ScoreCounter'
import { formatDistance, MAX_ROUND_SCORE } from '@/lib/game'

export function FinalScreen({ results, onPlayAgain }) {
  const total = results.reduce((sum, r) => sum + r.score, 0)
  const max = results.length * MAX_ROUND_SCORE
  const pct = Math.round((total / max) * 100)

  return (
    <div className="flex min-h-full items-center justify-center p-4 sm:p-6">
      <Card className="w-full max-w-lg animate-fade-up border-white/10 bg-surface/85 backdrop-blur-xl">
        <CardContent className="space-y-6 p-6 sm:p-7">
          <div className="space-y-2 text-center">
            <div className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-accent/15 text-accent">
              <Trophy className="size-7" />
            </div>
            <p className="text-4xl font-black tracking-tight text-accent">
              <ScoreCounter value={total} />
              <span className="text-xl font-semibold text-muted">
                {' '}
                / {max.toLocaleString()}
              </span>
            </p>
            <p className="text-sm text-muted">{pct}% of a perfect game</p>
          </div>

          <div className="overflow-hidden rounded-xl border border-line">
            <table className="w-full text-sm">
              <thead className="bg-surface-2 text-muted">
                <tr>
                  <th className="px-3 py-2.5 text-left font-semibold">#</th>
                  <th className="px-3 py-2.5 text-left font-semibold">
                    Location
                  </th>
                  <th className="px-3 py-2.5 text-right font-semibold">Off by</th>
                  <th className="px-3 py-2.5 text-right font-semibold">Points</th>
                </tr>
              </thead>
              <tbody>
                {results.map((r, i) => (
                  <tr key={r.id} className="border-t border-line">
                    <td className="px-3 py-2.5 text-muted">{i + 1}</td>
                    <td className="max-w-[10rem] truncate px-3 py-2.5">
                      {r.name}
                    </td>
                    <td className="px-3 py-2.5 text-right tabular-nums text-muted">
                      {formatDistance(r.distance)}
                    </td>
                    <td className="px-3 py-2.5 text-right font-bold tabular-nums text-accent">
                      {r.score.toLocaleString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <Button size="lg" className="w-full" onClick={onPlayAgain}>
            Play again
          </Button>
        </CardContent>
      </Card>
    </div>
  )
}
