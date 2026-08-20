import { MapPin } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { cn } from '@/lib/utils'

const ROUND_OPTIONS = [3, 5, 10]

export function StartScreen({ rounds, onRoundsChange, onPlay, available }) {
  return (
    <div className="flex min-h-full items-center justify-center p-5">
      <Card className="w-full max-w-md animate-fade-up border-white/10 bg-surface/80 backdrop-blur-xl">
        <CardContent className="space-y-7 p-7 text-center">
          <div className="space-y-3">
            <div className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-accent/15 text-accent">
              <MapPin className="size-7" />
            </div>
            <h1 className="text-3xl font-black tracking-tight">
              AIT Campus Guessr
            </h1>
            <p className="text-sm text-muted">
              Look around the panorama, drop a pin where you think you are, and
              score by how close you get.
            </p>
          </div>

          <div className="space-y-3">
            <p className="text-xs font-semibold uppercase tracking-widest text-muted">
              Rounds
            </p>
            <div className="grid grid-cols-3 gap-2">
              {ROUND_OPTIONS.map((n) => {
                const tooMany = n > available
                return (
                  <button
                    key={n}
                    type="button"
                    disabled={tooMany}
                    onClick={() => onRoundsChange(n)}
                    title={
                      tooMany
                        ? `Needs ${n} locations, only ${available} available`
                        : undefined
                    }
                    className={cn(
                      'min-h-12 rounded-xl border text-base font-bold transition-all',
                      'disabled:cursor-not-allowed disabled:opacity-30',
                      rounds === n && !tooMany
                        ? 'border-accent bg-accent/15 text-accent'
                        : 'border-line bg-surface-2 text-ink hover:border-muted',
                    )}
                  >
                    {n}
                  </button>
                )
              })}
            </div>
            {available < 10 && (
              <p className="text-xs text-muted">
                {available} locations loaded — add more in{' '}
                <code className="text-accent">src/data/locations.js</code>
              </p>
            )}
          </div>

          <Button size="lg" className="w-full" onClick={onPlay}>
            Play
          </Button>
        </CardContent>
      </Card>
    </div>
  )
}
