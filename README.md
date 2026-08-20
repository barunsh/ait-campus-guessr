# AIT Campus Guessr

A Kahoot-style guessing game for the Asian Institute of Technology campus in
Klong Luang, Pathum Thani. The host puts a panorama on the big screen; everyone
else drops a pin on their phone. Closest guess scores most.

Also ships the original solo game at `/?solo=1`.

## Run

```bash
npm install
npm start
```

`npm start` builds the client and starts the server. It prints two links:

```
Players join   http://192.168.1.50:3001/
Host console   http://192.168.1.50:3001/?host=<key>
```

Put the player link on the big screen, keep the host link to yourself. Any
phone on the same WiFi can join — no app, no login.

For UI work, run the two halves separately so you get hot reload:

```bash
npm run server
```

```bash
npm run dev
```

Vite proxies websockets through to the server, so open the dev URL instead.

Requires Node 20+ (developed on Node 24).

## How a game runs

1. **Lobby** — the host picks the number of rounds (3, 5, 7, or Play all 16 —
   the default) and a difficulty. Players join with a nickname and appear as coloured tiles. The
   host starts when everyone is in.
2. **Round** — the host screen shows the photograph and a locked-in counter.
   Players see only a map and a Guess button. **There is no time limit:** the
   round ends when every connected player has locked in, or when the host
   presses End round.
3. **Reveal** — the host map shows every player's pin labelled with their name,
   lines back to the true spot, and the updated leaderboard. Each player sees
   their own distance, points and rank.
4. **Final** — podium plus full standings on both screens.

### Staying connected

A room of phones on campus wifi will drop sockets: screens lock, browsers get
backgrounded, people walk between access points. Six independent measures, so
no single failure shows up as "it disconnected me":

1. **Screen wake lock** on the player page while they are in a game, so the
   phone does not lock in the first place. This removes the cause rather than
   recovering from it.
2. **Connection state recovery** — Socket.IO restores the *same socket id*
   after a drop of up to three minutes. Since player identity is the socket id,
   the round simply continues.
3. **Generous ping timeout** (120s) so a briefly backgrounded browser is not
   hung up on.
4. **Reconnect nudges** on `visibilitychange`, `online`, `pageshow` and
   `focus`, so waking the phone retries immediately instead of waiting out a
   backoff.
5. **Infinite, fast retries** — 500ms to 3s, never gives up.
6. **A device token** as the last line. Each phone generates a UUID once and
   keeps it in `localStorage`; the join sends it alongside the nickname and the
   server matches the seat on the token.

   The nickname alone is not enough. After a drop the server may still believe
   the old socket is alive — with a 120s ping timeout, for up to two minutes —
   so a rejoin under the same name would be refused as "that nickname is
   taken", by the person's own ghost. The token matches regardless, hands back
   the score, and disconnects the stale socket so it stops blocking the round
   from ending. A *different* device asking for a name that is genuinely in use
   is still refused.

The host screen also pings `/healthz` every four minutes, so a free Render
instance cannot fall asleep while a lobby sits open waiting for students.

A player whose phone drops reclaims their seat and their score automatically:
the nickname is kept in `localStorage` and re-sent on every reconnect. This
matters because a locked screen, a backgrounded browser or a WiFi-to-data
switch all drop the socket, and a reconnect arrives with a new socket id that
the server would otherwise treat as a stranger. A player the round closes on without a guess scores zero
for that round.

### The host link

The host console is gated on a key checked server-side, not a public route. It
is generated on startup and printed to the terminal; set `HOST_KEY` to keep it
stable:

```bash
HOST_KEY=some-long-random-string npm start
```

The key travels in the socket handshake, is never bundled into the client and
is never sent to a player. A wrong key gets no host state at all.

## Adding locations

Locations live in [`src/data/locations.js`](src/data/locations.js). The five
seeded entries are coverage-checked placeholders — replace them.

```bash
node scripts/parse-streetview.mjs --id 6 --name "Library steps" "<street-view-url>"
```

It also reads stdin (`pbpaste | node scripts/parse-streetview.mjs`), resolves
`maps.app.goo.gl` short links, and warns if the coordinates fall outside the
campus map bounds.

**Your own photos.** Give a location an `imageUrl` and the host screen shows
that image instead of the Street View embed. This sidesteps Google's coverage
gaps, which are real: several plausible campus coordinates return "No Street
View available."

**About `embedUrl`.** A Street View *share* URL does not contain the `pb=`
token a `google.com/maps/embed` iframe needs — that only exists in the
**Share → Embed a map** tab. The script emits the keyless
`maps.google.com/maps?...&output=svembed` form, which it can build from
lat/lng/heading alone. That endpoint is undocumented; if Google breaks it,
paste a `pb=` URL into `embedUrl` by hand. Both render.

Round counts above the number of loaded locations are disabled, since locations
never repeat within a game.

## Difficulty

Each location carries a `difficulty` of `easy`, `medium` or `hard`. It measures
how *recognisable* the spot is, not how far away it is — `easy` is a named
landmark anyone would know (the 7-Eleven, the AIT letters, Gate 2), `hard` is an
anonymous corner that could be most of the campus.

The host picks Easy, Mixed or Hard. The deck is drawn from the chosen tier
first and falls through the others if it runs out, so every round count stays
playable: Easy with 7 rounds gives the 6 easy spots plus one medium rather than
greying the option out, and 16 rounds always means all 16 photos, just ordered
easiest-first or hardest-first. Mixed is a straight shuffle.

Scoring does not change with difficulty, so scores stay comparable between
games. Retag a spot by editing its `difficulty` in
[`src/data/locations.js`](src/data/locations.js).

## Scoring

`5000 * exp(-distanceMetres / 120)`, flat 5000 under 10 m, summed across
rounds. Ties break toward whoever locked in first.

On a campus this small a decay constant of 120 is punishing — a 300 m miss
scores about 410, and a full game of plausible guesses lands near 14% of the
maximum. `DECAY_METRES` in [`src/lib/game.js`](src/lib/game.js) is one line;
200–250 gives a curve that feels like scoring rather than a wall.

| What | Where |
| --- | --- |
| Scoring curve | [`src/lib/game.js`](src/lib/game.js) |
| Map centre, zoom, campus bounds | [`src/lib/map.js`](src/lib/map.js) |
| Colours and animations | [`src/index.css`](src/index.css) |
| Lobby / waiting-screen quotes | [`src/lib/quotes.js`](src/lib/quotes.js) |
| Game rules, payloads | [`server/room.mjs`](server/room.mjs) |

## Anti-cheat

**Players never receive the answer.** The server is authoritative: a player
socket gets the round number and the deadline, nothing else. Coordinates, the
`embedUrl` and the `imageUrl` are withheld until the round closes, so there is
nothing to read out of devtools. This is a real guarantee, unlike the solo
build's cosmetic overlays.

The host screen still renders Google's embed, which leaks in two places —
checked against the live iframe, and **not** where you would expect:

- **Top-left** — a title plus a "View on Google Maps" link. The title is often
  the actual place name (two test coordinates rendered "Khlong Nueng, Pathum
  Thani").
- **Bottom strip** — "Keyboard shortcuts | © Google | Terms | Report a
  problem", where "Report a problem" carries the coordinates.

Both are covered with opaque overlays that also block the links. That only
matters if players can see the host's browser chrome; on a projector it is
moot. If you switch a location to a `pb=` embed, re-check the corners — that
variant places its chrome differently.

## Capacity

Measured with 30 simulated players against the real server: all 30 joined in
about 2s and 30 simultaneous guesses were all accepted in about 1s. Thirty
phones is comfortable.

State fan-out is coalesced — a burst of guesses produces one broadcast rather
than one per guess, and the leaderboard is sorted once per broadcast rather
than once per recipient. Before that change a 30-player round pushed 1458 state
updates; afterwards the same round pushes 150.

The free Render instance is the limiting factor, not the code. It has a small
CPU share and sleeps when idle — see below.

## Deploy

The game needs a **long-lived Node process** for the websocket, the shared game
state and the round timer. That rules out running the whole thing on a purely
static host.

### Option A — one deploy on Render (recommended)

Render serves the built client and the websocket from a single domain, so both
portals live under one URL and there is no CORS to configure.

1. Push this folder to GitHub.
2. Render → **New → Web Service** → pick the repo. `render.yaml` supplies the
   build and start commands and the health check.
3. In **Environment**, set `HOST_KEY` to a long random string. Generate one:

   ```bash
   node -e "console.log(require('crypto').randomBytes(24).toString('base64url'))"
   ```

4. Optionally set `PUBLIC_URL` to your Render URL so the boot log prints your
   real links instead of a LAN address.

You get:

| Portal | URL |
| --- | --- |
| Players (QR points here) | `https://<app>.onrender.com/` |
| Host console | `https://<app>.onrender.com/?host=<HOST_KEY>` |

### Option B — client on Netlify, server on Render

Use this if you specifically want Netlify. Deploy the server first (steps
above), then:

1. Netlify → **Add new site** → pick the repo. `netlify.toml` sets the build
   command, the publish directory and the SPA redirect.
2. In **Site settings → Environment variables**, set:

   ```
   VITE_SERVER_URL = https://<your-server>.onrender.com
   ```

   Vite inlines this at build time, so changing it requires a redeploy.
3. On the Render service, set `ALLOWED_ORIGINS` to your Netlify origin:

   ```
   ALLOWED_ORIGINS = https://<your-site>.netlify.app
   ```

   Miss this and browsers block the socket — the page loads but sits on
   "Reconnecting". With it set, other origins are refused.

Both portals are then on the Netlify domain; the Render service is only spoken
to over the socket.

### Clearing the room

The lobby has a **Clear players** button once anyone has joined. It removes
everyone — names and scores — and sends each phone back to the nickname screen.
It is two-step: the first tap arms it, a second within four seconds confirms.

It also tells each phone to forget its saved nickname. Without that the
auto-rejoin described above would put everyone straight back in on their next
reconnect, which is the opposite of what the button is for.

Note that **Back to lobby** on the final screen is a different thing: it keeps
everyone in the room and only zeroes the scores.

### Joining

The host lobby shows a **QR code of the player URL**, sized for a projector.
Participants point a phone camera at it and land straight on the join screen
over the public internet — no shared WiFi, no app, no login. There is a
**Copy join link** button next to it.

The QR encodes the player URL only. It never contains `?host=`, so projecting
it cannot leak the host link.

### The host link

The host console is the same site with `?host=<HOST_KEY>`, checked server-side
on the socket handshake. It is never bundled into the client and never sent to
a player; a wrong key gets no host state at all.

Hand that one URL to whoever is operating. Treat it like a password — on a
public deploy, anyone holding it can start rounds and see answers. Rotate it by
changing `HOST_KEY` and restarting.

### Free-tier cold starts

Render's free plan sleeps a service after about 15 minutes idle, and the next
request pays a cold start of roughly a minute. Before an event, open
`https://<app>.onrender.com/healthz` to wake it, or point a free uptime pinger
at that path. A paid instance removes the problem.

### Running it locally instead

For a one-off on campus with no hosting at all, `npm start` on your laptop
still works — it prints a LAN link everyone on the same WiFi can use.

The solo game at `/?solo=1` is fully static and would deploy anywhere on its
own, Netlify included.

## Stack

React 19 · Vite · Tailwind v4 · Leaflet · Socket.IO · Express.

UI primitives in `src/components/ui/` follow shadcn/ui conventions (CVA
variants, a `cn()` merge helper, copy-owned source) but were written directly
rather than pulled through the `shadcn` CLI.
