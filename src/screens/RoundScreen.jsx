import { Panorama } from '@/components/Panorama'
import { GuessPanel } from '@/components/GuessPanel'

export function RoundScreen({
  location,
  roundNumber,
  totalRounds,
  score,
  guess,
  onPick,
  onSubmit,
}) {
  return (
    <div className="absolute inset-0 animate-fade-up">
      <Panorama location={location} />

      {/* Header never shows distance — only progress and running score. */}
      <header className="pointer-events-none absolute inset-x-0 top-0 z-20 flex items-start justify-between gap-3 p-3 sm:p-5">
        <div className="rounded-xl border border-white/10 bg-bg/80 px-3.5 py-2 backdrop-blur-md">
          <p className="text-[10px] font-semibold uppercase tracking-widest text-muted">
            Round
          </p>
          <p className="text-base font-bold leading-tight">
            {roundNumber}{' '}
            <span className="text-muted">of {totalRounds}</span>
          </p>
        </div>
        <div className="rounded-xl border border-white/10 bg-bg/80 px-3.5 py-2 text-right backdrop-blur-md">
          <p className="text-[10px] font-semibold uppercase tracking-widest text-muted">
            Score
          </p>
          <p className="text-base font-bold leading-tight text-accent">
            {score.toLocaleString()}
          </p>
        </div>
      </header>

      <GuessPanel guess={guess} onPick={onPick} onSubmit={onSubmit} />
    </div>
  )
}
