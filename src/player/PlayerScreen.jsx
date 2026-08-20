import { useCallback, useState } from 'react'
import { Check, Loader2, MapPin, Trophy, WifiOff } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Avatar } from '@/components/Avatar'
import { CampusMap } from '@/components/CampusMap'
import { Leaderboard } from '@/components/Leaderboard'
import { ScoreCounter } from '@/components/ScoreCounter'
import { useGameSocket } from '@/net/useGameSocket'
import { useKeepAwake } from '@/net/useKeepAwake'
import { formatDistance, MAX_ROUND_SCORE } from '@/lib/game'
import { Quote } from '@/components/Quote'
import { cn } from '@/lib/utils'

const NICK_KEY = 'ait-guessr-nick'
const TOKEN_KEY = 'ait-guessr-token'

/**
 * A stable id for this device, created once and kept across reloads.
 *
 * The nickname alone is not enough to re-identify someone: after a drop the
 * server may still believe the old socket is alive, and would refuse the
 * rejoin because the name looks taken — by that same person's ghost. The token
 * matches the seat regardless.
 */
function deviceToken() {
  try {
    let t = window.localStorage.getItem(TOKEN_KEY)
    if (!t) {
      t = crypto.randomUUID?.() ?? String(Math.random()).slice(2) + Date.now()
      window.localStorage.setItem(TOKEN_KEY, t)
    }
    return t
  } catch {
    return null
  }
}

function rememberedNick() {
  try {
    return window.localStorage.getItem(NICK_KEY) || null
  } catch {
    return null
  }
}

function rememberNick(nick) {
  try {
    if (nick) window.localStorage.setItem(NICK_KEY, nick)
    else window.localStorage.removeItem(NICK_KEY)
  } catch {
    /* private mode: reconnect just falls back to the join screen */
  }
}

export function PlayerScreen() {
  const [error, setError] = useState(null)

  // A phone that locks its screen, sleeps, or switches WiFi drops the socket
  // and reconnects with a new id. Re-claim the same nickname automatically so
  // the student is not thrown back to the join screen mid-game; the server
  // hands them back their seat and their score.
  const reclaimSeat = useCallback((send) => {
    const nick = rememberedNick()
    if (!nick) return
    send('player:join', nick, (res) => {
      if (res?.error) {
        rememberNick(null)
        setError(res.error)
      }
    })
  }, [])

  // Host cleared the room: drop the saved nickname so the next connect does
  // not silently re-join, and send this phone back to the name screen.
  const handleKicked = useCallback(() => {
    rememberNick(null)
    // Deliberately keep the device token: it identifies the device, not the
    // seat, and a fresh join should still get a clean row.
    setError(null)
  }, [])

  const { state, status, emit } = useGameSocket({
    onConnect: reclaimSeat,
    onKicked: handleKicked,
  })

  // Keep the screen on once they are in a game — a locked screen is what
  // disconnects most phones in the first place.
  useKeepAwake(Boolean(state?.joined))

  if (!state) {
    return (
      <Center>
        <Loader2 className="mx-auto size-8 animate-spin text-accent" />
        <p className="mt-4 text-muted">Connecting…</p>
      </Center>
    )
  }

  if (!state.joined) {
    return <JoinScreen emit={emit} error={error} setError={setError} />
  }

  return (
    <div className="min-h-full">
      <StatusPill status={status} />
      {state.phase === 'lobby' && <PlayerLobby state={state} />}
      {state.phase === 'round' && (
        // Keyed by round so the dropped pin clears itself between rounds.
        <PlayerRound key={state.roundNumber} state={state} emit={emit} />
      )}
      {state.phase === 'reveal' && <PlayerReveal state={state} />}
      {state.phase === 'final' && <PlayerFinal state={state} />}
    </div>
  )
}

function Center({ children }) {
  return (
    <div className="vibe-bg flex min-h-dvh items-center justify-center p-6 text-center">
      <div className="w-full max-w-sm">{children}</div>
    </div>
  )
}

function StatusPill({ status }) {
  const online = status === 'online'
  if (online) return null
  return (
    <div className="fixed inset-x-0 top-0 z-50 flex items-center justify-center gap-1.5 bg-danger py-1.5 text-xs font-bold text-white">
      <WifiOff className="size-3.5" />
      Reconnecting…
    </div>
  )
}

function JoinScreen({ emit, error, setError }) {
  const [nick, setNick] = useState('')
  const [busy, setBusy] = useState(false)

  function submit(e) {
    e.preventDefault()
    const value = nick.trim()
    if (!value || busy) return
    setBusy(true)
    emit('player:join', { nick: value, token: deviceToken() }, (res) => {
      setBusy(false)
      if (res?.error) setError(res.error)
      else rememberNick(res?.nick ?? value)
    })
  }

  return (
    <Center>
      <form onSubmit={submit} className="animate-fade-up space-y-6">
        <div>
          <div className="mx-auto flex size-16 items-center justify-center rounded-2xl bg-accent/15 text-accent">
            <MapPin className="size-8" />
          </div>
          <h1 className="text-gradient mt-4 text-4xl font-black tracking-tight">
            AIT Campus Guessr
          </h1>
          <p className="mt-2 text-sm text-muted">
            Watch the big screen. Drop your pin. Closest wins.
          </p>
        </div>

        <div className="space-y-2 text-left">
          <label
            htmlFor="nick"
            className="text-xs font-semibold uppercase tracking-[0.2em] text-muted"
          >
            Your nickname
          </label>
          <input
            id="nick"
            value={nick}
            onChange={(e) => {
              setNick(e.target.value)
              setError(null)
            }}
            maxLength={20}
            autoComplete="off"
            autoFocus
            placeholder="e.g. Pinpoint Pete"
            className="min-h-14 w-full rounded-xl border border-line bg-surface-2 px-4 text-lg font-bold text-ink outline-none transition-colors placeholder:font-normal placeholder:text-muted focus:border-accent"
          />
          {error && <p className="text-sm font-semibold text-danger">{error}</p>}
        </div>

        <Button
          type="submit"
          size="lg"
          className="w-full text-lg"
          disabled={!nick.trim() || busy}
        >
          {busy ? 'Joining…' : 'Join game'}
        </Button>

        <Quote className="pt-1 text-xs italic text-muted" />
      </form>
    </Center>
  )
}

function PlayerLobby({ state }) {
  return (
    <Center>
      <div className="animate-fade-up">
        <Avatar nick={state.nick} size={80} />
        <h1 className="text-gradient mt-4 text-4xl font-black">You're in!</h1>
        <p className="mt-2 text-muted">
          {state.nick} · waiting for the host to start
        </p>
        <div className="mt-6 flex items-center justify-center gap-2 text-sm text-muted">
          <Loader2 className="size-4 animate-spin" />
          {state.playerCount} player{state.playerCount === 1 ? '' : 's'} in the
          room
        </div>
        <Quote className="mx-auto mt-8 max-w-xs text-sm italic text-muted" />
      </div>
    </Center>
  )
}

function PlayerRound({ state, emit }) {
  const [guess, setGuess] = useState(null)
  const locked = state.hasGuessed

  return (
    <div className="absolute inset-0 flex flex-col">
      <header className="shrink-0 border-b border-line bg-surface p-3">
        <div className="flex items-center justify-between text-sm">
          <span className="font-bold">
            Round {state.roundNumber}
            <span className="text-muted">/{state.totalRounds}</span>
          </span>
          <span className="font-black tabular-nums text-accent">
            {state.total.toLocaleString()} pts
          </span>
        </div>
      </header>

      <div className="relative min-h-0 flex-1">
        <CampusMap
          guess={guess}
          onPick={locked ? undefined : setGuess}
          interactive={!locked}
          resizeKey={state.roundNumber}
          fitCampus
          className="h-full w-full"
        />
        {locked && (
          <div className="absolute inset-0 z-30 flex items-center justify-center bg-bg/70 backdrop-blur-sm">
            <div className="animate-pop-in text-center">
              <div className="mx-auto flex size-16 items-center justify-center rounded-full bg-truth text-bg">
                <Check className="size-9" strokeWidth={3} />
              </div>
              <p className="mt-3 text-2xl font-black">Locked in</p>
              <p className="mt-1 text-sm text-muted">
                Waiting for the other players…
              </p>
              <Quote className="mx-auto mt-6 max-w-[16rem] text-xs italic text-muted" />
            </div>
          </div>
        )}
      </div>

      <div className="shrink-0 border-t border-line bg-surface p-3">
        <Button
          size="lg"
          className="w-full text-lg"
          disabled={!guess || locked}
          onClick={() => emit('player:guess', guess)}
        >
          {locked ? 'Guess submitted' : guess ? 'Lock in guess' : 'Tap the map to drop a pin'}
        </Button>
      </div>
    </div>
  )
}

function PlayerReveal({ state }) {
  const r = state.result
  const noGuess = r?.noGuess

  return (
    <div className="absolute inset-0 flex flex-col">
      <div className="relative min-h-0 flex-1">
        <CampusMap
          guess={r?.guess}
          truth={r?.truth}
          interactive={false}
          resizeKey={state.roundNumber}
          bottomInset={40}
          className="h-full w-full"
        />
      </div>

      <div className="shrink-0 space-y-4 border-t border-line bg-surface p-4">
        {noGuess ? (
          <p className="text-center text-lg font-black text-danger">
            No guess — no points
          </p>
        ) : (
          <div className="flex items-end justify-between">
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-muted">
                Off by
              </p>
              <p className="text-2xl font-bold">
                {formatDistance(r?.distance ?? 0)}
              </p>
            </div>
            <div className="text-right">
              <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-muted">
                Points
              </p>
              <p className="text-3xl font-black text-accent">
                <ScoreCounter value={r?.score ?? 0} />
                <span className="text-sm text-muted">
                  /{MAX_ROUND_SCORE.toLocaleString()}
                </span>
              </p>
            </div>
          </div>
        )}

        <div className="flex items-center justify-center gap-2 rounded-xl bg-surface-2 py-2.5 font-bold">
          <Trophy className="size-4 text-gold" />
          Rank {state.rank} of {state.boardSize}
          <span className="text-muted">·</span>
          <span className="text-accent">{state.total.toLocaleString()} pts</span>
        </div>
      </div>
    </div>
  )
}

function PlayerFinal({ state }) {
  const me = state.leaderboard.find((r) => r.nick === state.nick)

  return (
    <div className="vibe-bg mx-auto max-w-md space-y-6 p-5">
      <header className="animate-pop-in pt-4 text-center">
        <div
          className={cn(
            'mx-auto flex size-20 items-center justify-center rounded-2xl',
            state.rank === 1 ? 'bg-gold/20 text-gold' : 'bg-accent/15 text-accent',
          )}
        >
          <Trophy className="size-10" />
        </div>
        <p className="text-gradient mt-4 text-6xl font-black">#{state.rank}</p>
        <p className="mt-1 text-muted">
          {state.rank === 1 ? 'You won!' : `of ${state.boardSize} players`}
        </p>
        <p className="mt-3 text-3xl font-black text-accent">
          <ScoreCounter value={me?.total ?? state.total} /> pts
        </p>
      </header>

      <div>
        <h2 className="mb-3 text-sm font-semibold uppercase tracking-[0.2em] text-muted">
          Final standings
        </h2>
        <Leaderboard
          rows={state.leaderboard}
          highlightId={me?.id}
          showLastRound={false}
          compact
        />
      </div>
    </div>
  )
}
