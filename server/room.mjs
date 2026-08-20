import { LOCATIONS } from '../src/data/locations.js'
import { buildDeck, haversineMetres, scoreFor } from '../src/lib/game.js'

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
  constructor({ rounds, difficulty = 'mixed', onRoundEnd }) {
    this.phase = PHASE.LOBBY
    this.difficulty = difficulty
    this.players = new Map()
    this.deck = []
    this.index = -1
    this.onRoundEnd = onRoundEnd
    this.configure({ rounds })
  }

  get maxRounds() {
    return LOCATIONS.length
  }

  configure({ rounds, difficulty }) {
    if (this.phase !== PHASE.LOBBY) return
    if (Number.isFinite(rounds)) {
      this.rounds = Math.max(1, Math.min(Math.trunc(rounds), this.maxRounds))
    }
    if (typeof difficulty === 'string') {
      this.difficulty = difficulty
    }
  }

  addPlayer(id, nickname, token) {
    const nick = String(nickname ?? '').trim().slice(0, 20)
    if (!nick) return { error: 'Enter a nickname.' }
    const key = typeof token === 'string' && token.length ? token : null

    // A device keeps a token across reloads, so identity survives even when
    // the server has not noticed the old socket is gone. Without this, a phone
    // that reconnects inside the ping timeout is told its own nickname is
    // taken — by its own ghost.
    const mine = key
      ? [...this.players.values()].find((p) => p.token === key)
      : null

    if (mine) {
      const previousId = mine.id
      this.players.delete(previousId)
      mine.id = id
      mine.connected = true
      // Let them change name on the way back in, but not to one someone else
      // is actively using.
      const clash = [...this.players.values()].some(
        (p) => p.connected && p.nick.toLowerCase() === nick.toLowerCase(),
      )
      if (!clash) mine.nick = nick
      this.players.set(id, mine)
      return { ok: true, reclaimed: true, previousId, nick: mine.nick }
    }

    const sameNick = [...this.players.values()].filter(
      (p) => p.nick.toLowerCase() === nick.toLowerCase(),
    )
    if (sameNick.some((p) => p.connected)) {
      return { error: 'That nickname is taken.' }
    }

    // No token match but the name is free and previously used: hand back that
    // seat and its score.
    const orphan = sameNick[0]
    if (orphan) {
      const previousId = orphan.id
      this.players.delete(previousId)
      orphan.id = id
      orphan.connected = true
      if (key) orphan.token = key
      this.players.set(id, orphan)
      return { ok: true, reclaimed: true, previousId, nick: orphan.nick }
    }

    // Late joiners are allowed in, they just start on zero.
    this.players.set(id, {
      id,
      nick,
      token: key,
      total: 0,
      connected: true,
      rounds: [],
      guess: null,
      guessedAt: null,
    })
    return { ok: true, nick }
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
    this.deck = buildDeck(LOCATIONS, this.rounds, this.difficulty)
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
      return true
    }
    this.index += 1
    this.phase = PHASE.ROUND

    for (const p of this.players.values()) {
      p.guess = null
      p.guessedAt = null
    }

    // No deadline: a round runs until every connected player has locked in, or
    // until the host closes it.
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
        // Round closed before this player locked in: no points.
        p.rounds.push({ distance: null, score: 0, guess: null, noGuess: true })
      }
    }

    this.onRoundEnd?.()
  }

  /**
   * Empty the room completely and return the ids that were in it.
   * `reset()` only drops disconnected players and zeroes the rest; this throws
   * everyone out so the host can start from a clean sheet.
   */
  clearPlayers() {
    const ids = [...this.players.keys()]
    this.players.clear()
    this.phase = PHASE.LOBBY
    this.deck = []
    this.index = -1
    return ids
  }

  reset() {
    this.phase = PHASE.LOBBY
    this.deck = []
    this.index = -1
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
                noGuess: last.noGuess,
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
      difficulty: this.difficulty,
      maxRounds: this.maxRounds,
      roundNumber: this.index + 1,
      totalRounds: this.deck.length || this.rounds,
      // Both counted over connected players only, so the ratio cannot show
      // something like "1/0" after someone guesses and then drops.
      answered: [...this.players.values()].filter((p) => p.connected && p.guess)
        .length,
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
  playerState(id, board = this.leaderboard()) {
    const p = this.players.get(id)
    const revealing = this.phase === PHASE.REVEAL
    const mine = board.find((r) => r.id === id) ?? null
    const location = this.deck[this.index]

    return {
      phase: this.phase,
      joined: Boolean(p),
      nick: p?.nick ?? null,
      roundNumber: this.index + 1,
      totalRounds: this.deck.length || this.rounds,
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
