import { createServer } from 'node:http'
import { existsSync } from 'node:fs'
import { randomBytes } from 'node:crypto'
import { fileURLToPath } from 'node:url'
import path from 'node:path'
import { networkInterfaces } from 'node:os'
import express from 'express'
import { Server } from 'socket.io'
import { Room, PHASE } from './room.mjs'

const ROOT = path.dirname(fileURLToPath(import.meta.url))
// Hosts inject PORT. Never hard-code it in production.
const PORT = Number(process.env.PORT ?? 3001)

// Split deploy (client on Netlify, server here) is cross-origin, so the
// browser needs an explicit allow. Comma-separate multiple origins. Unset
// falls back to reflecting the caller, which is fine for a single deploy where
// the only caller is the page this server itself served.
const ALLOWED_ORIGINS = (process.env.ALLOWED_ORIGINS ?? '')
  .split(',')
  .map((o) => o.trim())
  .filter(Boolean)

const corsOrigin = ALLOWED_ORIGINS.length > 0 ? ALLOWED_ORIGINS : true

// The host console lives behind an unguessable key rather than a public route.
// Set HOST_KEY to keep it stable across restarts; otherwise a fresh one is
// generated and printed below. It is never bundled into the client and never
// sent to a player socket.
const HOST_KEY = process.env.HOST_KEY ?? randomBytes(12).toString('base64url')

/** The address a phone on the LAN (or the public internet) can actually reach. */
function publicBase() {
  if (process.env.PUBLIC_URL) return process.env.PUBLIC_URL.replace(/\/$/, '')
  return `http://${lanAddress()}:${PORT}`
}

const app = express()
const http = createServer(app)
const io = new Server(http, {
  cors: { origin: corsOrigin, credentials: true },

  // FAILSAFE 1 — restore the same socket id after a brief drop.
  // Player identity IS the socket id, so recovery means a phone that dips
  // through a tunnel or locks its screen comes back as the same player with no
  // client-side work at all.
  connectionStateRecovery: {
    maxDisconnectionDuration: 3 * 60 * 1000,
    skipMiddlewares: false,
  },

  // FAILSAFE 2 — do not hang up on a phone that goes quiet for a moment.
  // A backgrounded mobile browser stops answering pings; the defaults drop it
  // after ~45s. This tolerates a couple of minutes instead. The cost is that a
  // genuinely-gone player lingers in the count, which the host can clear with
  // End round.
  pingInterval: 20000,
  pingTimeout: 120000,
})

// Defaults to the full set; the host can shorten it in the lobby.
const room = new Room({ rounds: 16, onRoundEnd: () => broadcast() })

const hosts = new Set()

function sendState() {
  const host = { ...room.hostState(), joinBase: publicBase() }
  for (const id of hosts) io.to(id).emit('state:host', host)

  // One leaderboard for the whole fan-out rather than one per recipient.
  const board = room.leaderboard()
  for (const id of room.players.keys()) {
    io.to(id).emit('state:player', room.playerState(id, board))
  }
}

let pending = null

/**
 * Coalesce bursts into a single fan-out.
 *
 * Thirty students tapping Guess at the same moment used to trigger thirty
 * separate broadcasts, each one rebuilding state for all thirty sockets. That
 * is quadratic in players and showed up as ~630ms median acknowledgement in a
 * 30-player burst test. Collapsing a burst into one send keeps it linear.
 */
function broadcast() {
  if (pending) return
  pending = setTimeout(() => {
    pending = null
    sendState()
  }, 30)
}

io.on('connection', (socket) => {
  const isHost = socket.handshake.auth?.hostKey === HOST_KEY

  if (isHost) {
    hosts.add(socket.id)
    socket.emit('host:ok')
    socket.emit('state:host', { ...room.hostState(), joinBase: publicBase() })

    socket.on('host:configure', (cfg = {}) => {
      room.configure({
        rounds: Number(cfg.rounds),
        difficulty: cfg.difficulty,
      })
      broadcast()
    })

    socket.on('host:start', () => {
      if (room.start()) broadcast()
    })

    socket.on('host:next', () => {
      if (room.phase === PHASE.REVEAL) {
        room.nextRound()
        broadcast()
      }
    })

    socket.on('host:skip', () => {
      if (room.phase === PHASE.ROUND) room.endRound()
    })

    socket.on('host:reset', () => {
      room.reset()
      broadcast()
    })

    socket.on('host:clearPlayers', () => {
      const removed = room.clearPlayers()
      // The normal fan-out only reaches sockets still in the room, and these
      // are not any more — so tell them directly. `player:kicked` also makes
      // the phone forget its saved nickname; without that the auto-rejoin on
      // the next reconnect would quietly put everyone straight back in.
      for (const id of removed) {
        io.to(id).emit('player:kicked')
        io.to(id).emit('state:player', room.playerState(id))
      }
      broadcast()
    })

    socket.on('disconnect', () => hosts.delete(socket.id))
    return
  }

  // Anything without the key is a player and gets the redacted view only.
  if (socket.handshake.auth?.hostKey) socket.emit('host:denied')

  // Recovered session: same id, so the player is already in the room — just
  // mark them live again rather than making them re-join.
  if (socket.recovered && room.players.has(socket.id)) {
    room.players.get(socket.id).connected = true
    broadcast()
  }

  socket.emit('state:player', room.playerState(socket.id))

  socket.on('player:join', (payload, ack) => {
    // Older clients sent a bare string; new ones send { nick, token }.
    const nickname = typeof payload === 'string' ? payload : payload?.nick
    const token = typeof payload === 'string' ? null : payload?.token

    const res = room.addPlayer(socket.id, nickname, token)
    ack?.(res)

    if (res.ok) {
      // Drop the stale socket this seat used to belong to, so a ghost cannot
      // sit in the connected count blocking the round from ending.
      if (res.previousId && res.previousId !== socket.id) {
        io.sockets.sockets.get(res.previousId)?.disconnect(true)
      }
      broadcast()
    }
  })

  socket.on('player:guess', (payload = {}, ack) => {
    const res = room.submitGuess(
      socket.id,
      Number(payload.lat),
      Number(payload.lng),
    )
    ack?.(res)
    // endRound already broadcasts through onRoundEnd.
    if (res.ok && !res.endedRound) broadcast()
  })

  socket.on('disconnect', () => {
    room.removePlayer(socket.id)
    broadcast()
  })
})

// Uptime pingers hit this to keep free-tier hosts from sleeping before an
// event. Deliberately reveals nothing about the game in progress.
app.get('/healthz', (_req, res) => res.json({ ok: true, uptime: process.uptime() }))

// Serve the production build when it exists. In dev, Vite serves the UI and
// proxies /socket.io here. In a split deploy the client is on Netlify and
// these routes simply go unused.
const dist = path.join(ROOT, '..', 'dist')
app.use(express.static(dist))
app.get(/.*/, (req, res) => {
  // A request that looks like a file (has an extension) must 404 when the file
  // is missing. Falling back to index.html for those returns 200 with HTML
  // where an image was expected, which silently hides a broken deploy behind a
  // broken-image icon instead of a clear error.
  if (path.extname(req.path)) {
    return res.status(404).type('text/plain').send('Not found')
  }

  const index = path.join(dist, 'index.html')
  if (!existsSync(index)) {
    return res
      .status(404)
      .type('text/plain')
      .send('No client build here. This server is running in API-only mode.')
  }
  res.sendFile(index)
})

function lanAddress() {
  for (const list of Object.values(networkInterfaces())) {
    for (const net of list ?? []) {
      if (net.family === 'IPv4' && !net.internal) return net.address
    }
  }
  return 'localhost'
}

http.listen(PORT, () => {
  const base = publicBase()
  console.log('\n  AIT Campus Guessr server\n')
  console.log(`  Players join   ${base}/`)
  console.log(`  Host console   ${base}/?host=${HOST_KEY}`)
  if (ALLOWED_ORIGINS.length > 0) {
    console.log(`\n  CORS allowed   ${ALLOWED_ORIGINS.join(', ')}`)
  }
  if (!process.env.HOST_KEY) {
    console.log('\n  HOST_KEY was not set, so this key changes on every')
    console.log('  restart. Set it in the environment before an event.')
  }
  console.log()
})
