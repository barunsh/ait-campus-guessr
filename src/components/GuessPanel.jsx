import { useState } from 'react'
import { Pin, PinOff, Maximize2 } from 'lucide-react'
import { CampusMap } from '@/components/CampusMap'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

export function GuessPanel({ guess, onPick, onSubmit }) {
  const [hovered, setHovered] = useState(false)
  const [pinned, setPinned] = useState(false)
  const expanded = hovered || pinned

  return (
    <div
      className="pointer-events-none fixed bottom-3 right-3 z-30 flex justify-end sm:bottom-5 sm:right-5"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
    >
      <div
        className={cn(
          'pointer-events-auto flex flex-col overflow-hidden rounded-2xl border border-white/10 bg-surface/70 shadow-2xl shadow-black/60 backdrop-blur-xl transition-all duration-300 ease-out',
          expanded
            ? 'h-[min(58vh,420px)] w-[min(92vw,480px)]'
            : 'h-32 w-40 sm:h-36 sm:w-52',
        )}
      >
        {/* Map area. The Guess button lives in its own footer below rather than
            floating over the map, so it never collides with Leaflet's
            attribution control. */}
        <div className="relative min-h-0 flex-1">
          <CampusMap
            guess={guess}
            onPick={onPick}
            interactive={expanded}
            resizeKey={expanded}
            className="h-full w-full"
          />

          {/* Collapsed: the whole panel is one big tap target that pins it open. */}
          {!expanded && (
            <button
              type="button"
              onClick={() => setPinned(true)}
              className="absolute inset-0 z-10 flex items-end justify-center bg-bg/25 pb-3 text-xs font-semibold text-ink"
            >
              <span className="flex items-center gap-1.5 rounded-full bg-bg/80 px-3 py-1.5">
                <Maximize2 className="size-3.5" />
                Tap to guess
              </span>
            </button>
          )}

          {expanded && (
            <button
              type="button"
              onClick={() => {
                setPinned((p) => !p)
                setHovered(false)
              }}
              aria-label={pinned ? 'Unpin map' : 'Pin map open'}
              className="absolute right-2 top-2 z-10 flex size-11 items-center justify-center rounded-lg border border-white/10 bg-bg/85 text-ink backdrop-blur transition-colors hover:bg-surface-2"
            >
              {pinned ? <PinOff className="size-4" /> : <Pin className="size-4" />}
            </button>
          )}
        </div>

        {expanded && (
          <div className="shrink-0 border-t border-white/10 bg-bg/85 p-2">
            <Button onClick={onSubmit} disabled={!guess} className="w-full">
              {guess ? 'Guess' : 'Drop a pin to guess'}
            </Button>
          </div>
        )}
      </div>
    </div>
  )
}
