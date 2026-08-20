import { CampusMap } from '@/components/CampusMap'
import { ScoreCounter } from '@/components/ScoreCounter'
import { Button } from '@/components/ui/button'
import { formatDistance, MAX_ROUND_SCORE } from '@/lib/game'

export function ResultScreen({ result, isLastRound, onNext }) {
  return (
    <div className="absolute inset-0 animate-fade-up">
      {/* Full-bleed on the result step: a corner panel is too small to read. */}
      <CampusMap
        guess={result.guess}
        truth={result.truth}
        interactive={false}
        resizeKey={result.id}
        bottomInset={230}
        className="h-full w-full"
      />

      <div className="pointer-events-none absolute inset-x-0 bottom-0 z-30 p-3 sm:p-5">
        <div className="pointer-events-auto mx-auto w-full max-w-md rounded-2xl border border-white/10 bg-surface/85 p-5 shadow-2xl shadow-black/60 backdrop-blur-xl">
          <div className="flex items-end justify-between gap-4">
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-widest text-muted">
                You were off by
              </p>
              <p className="text-2xl font-bold">
                {formatDistance(result.distance)}
              </p>
            </div>
            <div className="text-right">
              <p className="text-[10px] font-semibold uppercase tracking-widest text-muted">
                Points
              </p>
              <p className="text-3xl font-black text-accent">
                <ScoreCounter value={result.score} />
                <span className="text-base font-semibold text-muted">
                  /{MAX_ROUND_SCORE.toLocaleString()}
                </span>
              </p>
            </div>
          </div>

          <div className="mt-4 flex items-center gap-4 text-xs text-muted">
            <span className="flex items-center gap-1.5">
              <span className="size-2.5 rounded-full bg-guess" /> Your guess
            </span>
            <span className="flex items-center gap-1.5">
              <span className="size-2.5 rounded-full bg-truth" /> Actual
            </span>
          </div>

          <Button size="lg" className="mt-5 w-full" onClick={onNext}>
            {isLastRound ? 'See results' : 'Next place in AIT'}
          </Button>
        </div>
      </div>
    </div>
  )
}
