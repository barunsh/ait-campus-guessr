import { useEffect, useState } from 'react'
import {
  Users, Play, SkipForward, RotateCcw, Wifi, WifiOff, Copy, Check,
  TriangleAlert, Sparkles, UserX,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Avatar } from '@/components/Avatar'
import { Leaderboard, MiniLeaderboard, Podium } from '@/components/Leaderboard'
import { CampusMap } from '@/components/CampusMap'
import { useGameSocket } from '@/net/useGameSocket'
import { isLoopback, joinUrl, SERVER_URL } from '@/net/serverUrl'
import { JoinQR } from '@/components/JoinQR'
import { DIFFICULTIES, ROUND_CHOICES } from '@/lib/game'
import { Quote } from '@/components/Quote'
import { cn } from '@/lib/utils'

export function HostScreen({ hostKey }) {
  const { state, status, denied, emit } = useGameSocket({ hostKey })

  // FAILSAFE 6 — poke the health endpoint every few minutes from the host
  // screen. A free Render instance sleeps after ~15 minutes idle, and the wake
  // costs the better part of a minute; a lobby sitting open while students
  // filter in is exactly the idle window that triggers it.
  useEffect(() => {
    const base = SERVER_URL ?? ''
    const ping = () => {
      fetch(`${base}/healthz`, { cache: 'no-store' }).catch(() => {})
    }
    ping()
    const id = setInterval(ping, 4 * 60 * 1000)
    return () => clearInterval(id)
  }, [])

  if (denied) {
    return (
      <Shell>
        <p className="text-lg font-bold text-danger">That host link is wrong.</p>
        <p className="mt-2 text-sm text-muted">
          Check the link the server printed when it started.
        </p>
      </Shell>
    )
  }

  if (!state) {
    return (
      <Shell>
        <p className="animate-pulse text-muted">Connecting to the game server…</p>
      </Shell>
    )
  }

  return (
    <div className="min-h-full">
      <ConnectionPill status={status} />
      {state.phase === 'lobby' && <HostLobby state={state} emit={emit} />}
      {state.phase === 'round' && <HostRound state={state} emit={emit} />}
      {state.phase === 'reveal' && <HostReveal state={state} emit={emit} />}
      {state.phase === 'final' && <HostFinal state={state} emit={emit} />}
    </div>
  )
}

function Shell({ children }) {
  return (
    <div className="flex min-h-dvh items-center justify-center p-8 text-center">
      <div>{children}</div>
    </div>
  )
}

function ConnectionPill({ status }) {
  const online = status === 'online'
  return (
    <div
      className={cn(
        'fixed right-3 top-3 z-50 flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold',
        online ? 'bg-truth/15 text-truth' : 'bg-danger/15 text-danger',
      )}
    >
      {online ? <Wifi className="size-3" /> : <WifiOff className="size-3" />}
      {online ? 'live' : 'reconnecting'}
    </div>
  )
}

function HostLobby({ state, emit }) {
  const url = joinUrl(state.joinBase)
  const [copied, setCopied] = useState(false)
  const [confirmClear, setConfirmClear] = useState(false)
  // Opened on localhost: phones cannot reach that, so the QR would be dead.
  const loopbackWarning = isLoopback() && Boolean(state.joinBase)

  const players = state.leaderboard
  const canStart = players.length > 0

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(url)
      setCopied(true)
      setTimeout(() => setCopied(false), 1800)
    } catch {
      setCopied(false)
    }
  }

  return (
    <div className="vibe-bg mx-auto max-w-5xl space-y-8 p-6 sm:p-10">
      <header className="text-center">
        <span className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-surface/70 px-3 py-1 text-[11px] font-bold uppercase tracking-[0.25em] text-muted backdrop-blur">
          <Sparkles className="size-3.5 text-gold" />
          Host console
        </span>
        <h1 className="text-gradient animate-sheen mt-4 text-5xl font-black tracking-tight sm:text-7xl">
          AIT Campus Guessr
        </h1>
        <Quote className="mx-auto mt-4 max-w-md text-sm italic text-muted" />
      </header>

      {loopbackWarning && (
        <div className="flex items-start gap-3 rounded-2xl border border-gold/40 bg-gold/10 p-4">
          <TriangleAlert className="mt-0.5 size-5 shrink-0 text-gold" />
          <div className="min-w-0 text-sm">
            <p className="font-bold text-gold">
              You opened this on localhost
            </p>
            <p className="mt-1 text-muted">
              Phones cannot reach <code>localhost</code> — it means the phone
              itself. The QR below already points at{' '}
              <span className="font-semibold text-ink">{state.joinBase}</span>{' '}
              so scanning still works, but open the host console there too so
              everything matches:
            </p>
            <a
              href={`${state.joinBase}/?host=${hostKeyFromUrl()}`}
              className="mt-2 inline-block break-all font-semibold text-accent underline"
            >
              {state.joinBase}/?host=…
            </a>
          </div>
        </div>
      )}

      <div className="relative flex flex-col items-center gap-6 overflow-hidden rounded-3xl border border-white/10 bg-gradient-to-br from-accent/20 via-grape/10 to-punch/20 p-6 shadow-2xl shadow-black/40 sm:flex-row sm:gap-8 sm:p-8">
        <JoinQR
          url={url}
          className="animate-float w-44 shrink-0 overflow-hidden rounded-2xl bg-white p-2 shadow-xl shadow-black/40 sm:w-56"
        />
        <div className="min-w-0 flex-1 text-center sm:text-left">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-muted">
            Scan to join
          </p>
          <p className="mt-2 break-all text-2xl font-black text-ink sm:text-4xl">
            {url}
          </p>
          <p className="mt-3 text-sm text-muted">
            Point a phone camera at the code. Any browser, no app, no login.
          </p>
          <Button
            variant="secondary"
            className="mt-4"
            onClick={copyLink}
            aria-live="polite"
          >
            {copied ? (
              <>
                <Check className="size-4" /> Copied
              </>
            ) : (
              <>
                <Copy className="size-4" /> Copy join link
              </>
            )}
          </Button>
        </div>
      </div>

      <div className="grid gap-6 sm:grid-cols-2">
        <Setting label="Rounds">
          <div className="flex flex-wrap gap-2">
            {ROUND_CHOICES.map((n) => {
              const tooMany = n > state.maxRounds
              return (
                <ChoiceButton
                  key={n}
                  active={state.rounds === n}
                  disabled={tooMany}
                  title={
                    tooMany ? `Only ${state.maxRounds} locations` : undefined
                  }
                  onClick={() => emit('host:configure', { rounds: n })}
                >
                  {n === state.maxRounds ? `Play all ${n}` : n}
                </ChoiceButton>
              )
            })}
          </div>
          <p className="mt-3 text-sm text-muted">
            No time limit — you end each round.
          </p>
        </Setting>

        <Setting label="Difficulty">
          <div className="flex flex-wrap gap-2">
            {DIFFICULTIES.map((d) => (
              <button
                key={d.id}
                type="button"
                onClick={() => emit('host:configure', { difficulty: d.id })}
                className={cn(
                  'min-h-12 rounded-xl border px-4 text-base font-bold transition-all',
                  state.difficulty === d.id
                    ? DIFFICULTY_STYLE[d.id]
                    : 'border-line bg-surface-2 text-ink hover:border-muted',
                )}
              >
                {d.label}
              </button>
            ))}
          </div>
          <p className="mt-3 text-sm text-muted">
            {DIFFICULTIES.find((d) => d.id === state.difficulty)?.blurb}
            {state.rounds === state.maxRounds && ' — all 16 either way, just reordered'}
          </p>
        </Setting>
      </div>

      <div>
        <div className="mb-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-sm font-semibold text-muted">
            <Users className="size-4" />
            {players.length} joined
          </div>

          {players.length > 0 && (
            // Two-step on purpose: a stray click here during a live session
            // would throw the whole room out.
            <button
              type="button"
              onClick={() => {
                if (confirmClear) {
                  emit('host:clearPlayers')
                  setConfirmClear(false)
                } else {
                  setConfirmClear(true)
                  setTimeout(() => setConfirmClear(false), 4000)
                }
              }}
              className={cn(
                'flex min-h-11 items-center gap-2 rounded-xl border px-4 text-sm font-bold transition-all',
                confirmClear
                  ? 'border-danger bg-danger text-white'
                  : 'border-line bg-surface-2 text-muted hover:border-danger hover:text-danger',
              )}
            >
              <UserX className="size-4" />
              {confirmClear
                ? `Remove all ${players.length}? Tap again`
                : 'Clear players'}
            </button>
          )}
        </div>
        {players.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-line py-10 text-center text-muted">
            Waiting for players…
          </p>
        ) : (
          <div className="flex flex-wrap gap-2">
            {players.map((p) => (
              <span
                key={p.id}
                className="flex animate-pop-in items-center gap-2 rounded-full border border-line bg-surface-2 py-1.5 pl-1.5 pr-4 font-bold"
              >
                <Avatar nick={p.nick} size={30} />
                {p.nick}
              </span>
            ))}
          </div>
        )}
      </div>

      <Button
        size="lg"
        className="w-full text-lg"
        disabled={!canStart}
        onClick={() => emit('host:start')}
      >
        <Play className="size-5" />
        {canStart ? 'Start game' : 'Waiting for players'}
      </Button>
    </div>
  )
}

const DIFFICULTY_STYLE = {
  easy: 'border-lime bg-lime/15 text-lime',
  mixed: 'border-accent bg-accent/15 text-accent',
  hard: 'border-punch bg-punch/15 text-punch',
}

/** Reads the key back out of the address bar to build the matching LAN link. */
function hostKeyFromUrl() {
  return new URLSearchParams(window.location.search).get('host') ?? ''
}

function Setting({ label, children }) {
  return (
    <div className="rounded-2xl border border-line bg-surface p-5">
      <p className="mb-3 text-xs font-semibold uppercase tracking-[0.2em] text-muted">
        {label}
      </p>
      {children}
    </div>
  )
}

function ChoiceButton({ active, children, ...props }) {
  return (
    <button
      type="button"
      className={cn(
        'min-h-12 min-w-12 rounded-xl border px-4 text-base font-bold transition-all',
        'disabled:cursor-not-allowed disabled:opacity-30',
        active
          ? 'border-accent bg-accent/15 text-accent'
          : 'border-line bg-surface-2 text-ink hover:border-muted',
      )}
      {...props}
    >
      {children}
    </button>
  )
}

/** The panorama or photo. This is the only surface that ever shows it. */
function Media({ media }) {
  if (!media) return null
  if (media.imageUrl) {
    return (
      <img
        src={media.imageUrl}
        alt="Where on campus is this?"
        className="h-full w-full object-cover"
      />
    )
  }
  return (
    <div className="relative h-full w-full">
      <iframe
        title="Street view"
        src={media.embedUrl}
        className="h-full w-full border-0"
        loading="eager"
        referrerPolicy="no-referrer-when-downgrade"
      />
      {/* Same leak cover as the solo build: top-left carries the place name
          and a "View on Google Maps" link, the bottom strip carries "Report a
          problem" with the coordinates in it. */}
      <div aria-hidden className="absolute left-0 top-0 h-20 w-[19rem] max-w-[85%] bg-bg" />
      <div aria-hidden className="absolute inset-x-0 bottom-0 h-9 bg-bg" />
    </div>
  )
}

function HostRound({ state, emit }) {
  const everyoneIn =
    state.playerCount > 0 && state.answered >= state.playerCount

  return (
    <div className="absolute inset-0 flex flex-col">
      <div className="relative min-h-0 flex-1">
        <Media media={state.media} />

        {/* Standings over the photo so players can track themselves without
            waiting for the reveal. Carries no information about this round. */}
        <div className="pointer-events-none absolute right-3 top-3 z-20 sm:right-5 sm:top-5">
          <MiniLeaderboard rows={state.leaderboard} />
        </div>
      </div>

      <div className="shrink-0 border-t border-line bg-surface p-4 sm:p-5">
        <div className="mx-auto flex max-w-6xl items-center gap-5">
          <div className="shrink-0">
            <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-muted">
              Round
            </p>
            <p className="text-2xl font-black leading-none">
              {state.roundNumber}
              <span className="text-muted">/{state.totalRounds}</span>
            </p>
          </div>

          <div className="min-w-0 flex-1 text-center">
            <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-muted">
              Locked in
            </p>
            <p className="text-3xl font-black leading-none text-truth">
              {state.answered}
              <span className="text-muted">/{state.playerCount}</span>
            </p>
          </div>

          {/* With no clock, this button is the only way a round ends when
              somebody never guesses. Highlight it once everyone is in. */}
          <Button
            size="lg"
            variant={everyoneIn ? 'success' : 'secondary'}
            onClick={() => emit('host:skip')}
          >
            <SkipForward className="size-4" />
            {everyoneIn ? 'Everyone in — reveal' : 'End round'}
          </Button>
        </div>
      </div>
    </div>
  )
}

function HostReveal({ state, emit }) {
  const isLast = state.roundNumber >= state.totalRounds

  return (
    <div className="absolute inset-0 flex flex-col lg:flex-row">
      <div className="relative min-h-0 flex-1">
        <CampusMap
          truth={state.truth}
          crowd={state.guesses}
          interactive={false}
          resizeKey={state.roundNumber}
          className="h-full w-full"
        />
        {state.name && (
          <div className="absolute left-1/2 top-4 z-30 -translate-x-1/2 rounded-full border border-white/10 bg-bg/90 px-5 py-2 text-center backdrop-blur">
            <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-muted">
              It was
            </p>
            <p className="text-lg font-black">{state.name}</p>
          </div>
        )}
      </div>

      <aside className="flex max-h-[45vh] w-full shrink-0 flex-col border-t border-line bg-surface p-5 lg:max-h-none lg:w-[26rem] lg:border-l lg:border-t-0">
        <h2 className="mb-4 text-2xl font-black">Leaderboard</h2>
        <div className="min-h-0 flex-1 overflow-y-auto">
          <Leaderboard rows={state.leaderboard} />
        </div>
        <Button size="lg" className="mt-4 w-full" onClick={() => emit('host:next')}>
          {isLast ? 'Final results' : 'Next place in AIT'}
        </Button>
      </aside>
    </div>
  )
}

function HostFinal({ state, emit }) {
  const winner = state.leaderboard[0]

  return (
    <div className="vibe-bg mx-auto max-w-3xl space-y-8 p-6 sm:p-10">
      <header className="text-center">
        <p className="text-xs font-semibold uppercase tracking-[0.3em] text-muted">
          Final results
        </p>
        <h1 className="text-gradient mt-2 text-5xl font-black sm:text-6xl">
          {winner ? `${winner.nick} wins!` : 'Game over'}
        </h1>
        <Quote className="mx-auto mt-3 max-w-sm text-sm italic text-muted" />
      </header>

      <Podium rows={state.leaderboard} />

      <Leaderboard rows={state.leaderboard} showLastRound={false} />

      <Button
        size="lg"
        variant="secondary"
        className="w-full"
        onClick={() => emit('host:reset')}
      >
        <RotateCcw className="size-4" />
        Back to lobby
      </Button>
    </div>
  )
}
