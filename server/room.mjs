import { LOCATIONS } from '../src/data/locations.js'
import { haversineMetres, scoreFor, shuffle } from '../src/lib/game.js'

export const PHASE = {
  LOBBY: 'lobby',
  ROUND: 'round',
  REVEAL: 'reveal',
  FINAL: 'final',
}

/**
 * One authoritative game. The server owns the clock, the deck and the scores.
 *
 * The key rule: a player socket is NEVER sent a location's coordinates,
 * embedUrl or imageUrl while a round is live. Players receive nothing but the
 * round number and the deadline, so the answer cannot be read out of devtools
 * the way it can in the single-player build. Only the host screen gets the
 * panorama, and only the reveal payload carries the truth.
 */
export class Room {
  constructor({ rounds, roundSeconds, onRoundEnd }) {
    this.phase = PHASE.LOBBY
    this.players = new Map()
    this.deck = []
    this.index = -1
    this.endsAt = null
    this.timer = null
    this.onRoundEnd = onRoundEnd
    this.configure({ rounds, roundSeconds })
  }

  get maxRounds() {
    return LOCATIONS.length
  }

  configure({ rounds, roundSeconds }) {
    if (this.phase !== PHASE.LOBBY) return
    if (Number.isFinite(rounds)) {
      this.rounds = Math.max(1, Math.min(Math.trunc(rounds), this.maxRounds))
    }
    if (Number.isFinite(roundSeconds)) {
      this.roundSeconds = Math.max(5, Math.min(Math.trunc(roundSeconds), 300))
    }
  }

  addPlayer(id, nickname) {
    const nick = String(nickname ?? '').trim().slice(0, 20)
    if (!nick) return { error: 'Enter a nickname.' }

    const sameNick = [...this.players.values()].filter(
      (p) => p.nick.toLowerCase() === nick.toLowerCase(),
    )
    if (sameNick.some((p) => p.connected)) {
      return { error: 'That nickname is taken.' }
    }

    // A dropped phone rejoining under the same nickname reclaims its seat and
    // its score rather than appearing twice on the board.
    const orphan = sameNick[0]
    if (orphan) {
      this.players.delete(orphan.id)
      orphan.id = id
      orphan.connected = true
      this.players.set(id, orphan)
      return { ok: true, reclaimed: true }
    }

    // Late joiners are allowed in, they just start on zero.
    this.players.set(id, {
      id,
      nick,
      total: 0,
      connected: true,
      rounds: [],
      guess: null,
      guessedAt: null,
    })
    return { ok: true }
  }

  removePlayer(id) {
    const p = this.players.get(id)
    if (!p) return
    // Keep their score on the board if the game is running; a dropped phone
    // reconnecting mid-game shouldn't wipe the leaderboard.
    if (this.phase === PHASE.LOBBY) this.players.delete(id)
    else p.connected = false
  }

  start() {
    if (this.phase !== PHASE.LOBBY) return false
    if (this.players.size === 0) return false
    this.deck = shuffle(LOCATIONS).slice(0, this.rounds)
    this.index = -1
    for (const p of this.players.values()) {
      p.total = 0
      p.rounds = []
    }
    return this.nextRound()
  }

  nextRound() {
    if (this.index + 1 >= this.deck.length) {
      this.phase = PHASE.FINAL
      this.clearTimer()
      return true
    }
    this.index += 1
    this.phase = PHASE.ROUND
    this.endsAt = Date.now() + this.roundSeconds * 1000

    for (const p of this.players.values()) {
      p.guess = null
      p.guessedAt = null
    }

    this.clearTimer()
    this.timer = setTimeout(() => this.endRound(), this.roundSeconds * 1000)
    return true
  }

  submitGuess(id, lat, lng) {
    if (this.phase !== PHASE.ROUND) return { error: 'Round is not live.' }
    const p = this.players.get(id)
    if (!p) return { error: 'You are not in this game.' }
    if (p.guess) return { error: 'Already locked in.' }
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
      return { error: 'Bad coordinates.' }
    }

    p.guess = { lat, lng }
    p.guessedAt = Date.now()

    // Everyone answered - no reason to sit out the rest of the clock.
    const live = [...this.players.values()].filter((x) => x.connected)
    if (live.length > 0 && live.every((x) => x.guess)) {
      this.endRound()
      return { ok: true, endedRound: true }
    }
    return { ok: true }
  }

  endRound() {
    if (this.phase !== PHASE.ROUND) return
    this.clearTimer()
    this.phase = PHASE.REVEAL

    const location = this.deck[this.index]
    const truth = { lat: location.lat, lng: location.lng }

    for (const p of this.players.values()) {
      if (p.guess) {
        const distance = haversineMetres(p.guess, truth)
        const score = scoreFor(distance)
        p.total += score
        p.rounds.push({ distance, score, guess: p.guess, timedOut: false })
      } else {
        // No guess before the buzzer scores nothing.
        p.rounds.push({ distance: null, score: 0, guess: null, timedOut: true })
      }
    }

    this.onRoundEnd?.()
  }

  clearTimer() {
    if (this.timer) clearTimeout(this.timer)
    this.timer = null
  }

  reset() {
    this.clearTimer()
    this.phase = PHASE.LOBBY
    this.deck = []
    this.index = -1
    this.endsAt = null
    for (const [id, p] of this.players) {
      if (!p.connected) this.players.delete(id)
      else Object.assign(p, { total: 0, rounds: [], guess: null, guessedAt: null })
    }
  }

  /**
   * Sorted standings. Ties break toward whoever locked in first.
   * Deliberately omits each player's guess coordinates: the host gets those
   * through hostState().guesses, and nobody else has a use for them.
   */
  leaderboard() {
    return [...this.players.values()]
      .map((p) => {
        const last = p.rounds[p.rounds.length - 1] ?? null
        return {
          id: p.id,
          nick: p.nick,
          total: p.total,
          connected: p.connected,
          lastRound: last
            ? {
                distance: last.distance,
                score: last.score,
                timedOut: last.timedOut,
              }
            : null,
          guessedAt: p.guessedAt,
        }
      })
      .sort(
        (a, b) =>
          b.total - a.total ||
          (a.guessedAt ?? Infinity) - (b.guessedAt ?? Infinity) ||
          a.nick.localeCompare(b.nick),
      )
      .map((row, i) => ({ ...row, rank: i + 1 }))
  }

  /** Payload for the host screen. Carries the panorama and the truth. */
  hostState() {
    const location = this.deck[this.index]
    const revealing = this.phase === PHASE.REVEAL
    return {
      phase: this.phase,
      rounds: this.rounds,
      roundSeconds: this.roundSeconds,
      maxRounds: this.maxRounds,
      roundNumber: this.index + 1,
      totalRounds: this.deck.length || this.rounds,
      endsAt: this.endsAt,
      answered: [...this.players.values()].filter((p) => p.guess).length,
      playerCount: [...this.players.values()].filter((p) => p.connected).length,
      leaderboard: this.leaderboard(),
      media:
        location && (this.phase === PHASE.ROUND || revealing)
          ? {
              imageUrl: location.imageUrl ?? null,
              embedUrl: location.embedUrl,
            }
          : null,
      truth: revealing && location ? { lat: location.lat, lng: location.lng } : null,
      name: revealing && location ? location.name : null,
      guesses: revealing
        ? [...this.players.values()]
            .filter((p) => p.guess)
            .map((p) => ({ nick: p.nick, ...p.guess }))
        : [],
    }
  }

  /** Payload for one player. Deliberately free of anything answer-shaped. */
  playerState(id) {
    const p = this.players.get(id)
    const revealing = this.phase === PHASE.REVEAL
    const board = this.leaderboard()
    const mine = board.find((r) => r.id === id) ?? null
    const location = this.deck[this.index]

    return {
      phase: this.phase,
      joined: Boolean(p),
      nick: p?.nick ?? null,
      roundNumber: this.index + 1,
      totalRounds: this.deck.length || this.rounds,
      roundSeconds: this.roundSeconds,
      endsAt: this.phase === PHASE.ROUND ? this.endsAt : null,
      hasGuessed: Boolean(p?.guess),
      total: p?.total ?? 0,
      rank: mine?.rank ?? null,
      // Connected count drives the lobby; boardSize is the denominator for a
      // rank, which is computed against everyone who has played.
      playerCount: board.filter((r) => r.connected).length,
      boardSize: board.length,
      leaderboard: board.slice(0, 10),
      // Truth reaches the player only after the round is closed.
      result:
        revealing && p
          ? {
              ...(p.rounds[p.rounds.length - 1] ?? {}),
              truth: location ? { lat: location.lat, lng: location.lng } : null,
              name: location?.name ?? null,
            }
          : null,
    }
  }
}
