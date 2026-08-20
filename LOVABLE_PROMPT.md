# Lovable prompt — AIT Campus Guessr

Paste everything below the line into Lovable as the first message.
Connect Supabase (green button, top right) when it asks — the app does not
work without it.

---

Build a Kahoot-style multiplayer geography guessing game set on the campus of
the Asian Institute of Technology (AIT) in Klong Luang, Pathum Thani, Thailand.

## The shape of the product

There are two separate surfaces, on two separate URLs:

1. **Host console** (`/host?key=SECRET`) — runs on a laptop plugged into a
   projector. It shows the panorama for the current round, the countdown, how
   many players have locked in, and the leaderboard between rounds. The host
   chooses the number of rounds and seconds per round, and starts the game.
   **The host console has no guessing map.** The person running it is an
   operator, not a player.

2. **Player portal** (`/`) — runs on each participant's phone. They enter a
   nickname to join. During a round they see **only** a map of the campus, a
   countdown, and a Guess button. **Players never see the panorama** — they
   look up at the projector for that.

Participants join by scanning a QR code shown on the host console. This must
work over the public internet, not a shared WiFi network.

## Non-negotiable architecture

Use **Supabase** for all shared state: Postgres for the data, Supabase Realtime
for live updates, and Postgres functions (`SECURITY DEFINER` RPCs) for anything
that must be authoritative.

Do **not** keep game state in React state or `localStorage` and do not
try to synchronise players peer-to-peer. Two phones must see the same game.

Do **not** attempt a Node/Express/Socket.IO server — there is nowhere to run
one. Everything server-side is a Postgres function or an Edge Function.

## The anti-cheat requirement (most important thing in this brief)

A player's device must **never receive the answer** for a round that is still
live. Not the latitude/longitude, not the Street View embed URL, not the image
URL, not the location name. If any of that reaches the browser, a player can
open devtools and win every round.

Enforce this in the database, not in the UI:

- Put the answer data in a `locations` table with **row level security on and
  no `SELECT` policy for anonymous users at all**. Client code can never read
  that table directly.
- Players submit a guess through an RPC (`submit_guess`) that runs with
  `SECURITY DEFINER`. It looks up the true coordinates server-side, computes
  the distance and the score inside Postgres, writes the result, and returns
  **nothing about the answer**.
- The truth is only exposed after a round closes, through a view or RPC that
  checks `rounds.revealed = true`.
- The host console gets the panorama through a separate RPC that requires the
  host key.

When you are done, I should be able to open the player portal, look at every
network response and every bit of client state during a live round, and find
nothing that identifies the location.

## Database schema

Create these tables (adjust names if you prefer, keep the shape):

- `locations` — `id`, `name`, `lat` (double precision), `lng`, `embed_url`
  (text), `image_url` (text, nullable). RLS on, **no anon select policy**.
- `games` — `id`, `join_code` (short, unique), `host_key` (text),
  `status` (`lobby` | `round` | `reveal` | `final`), `rounds_total` (int),
  `round_seconds` (int, default 40), `current_round` (int, default 0),
  `created_at`.
- `game_rounds` — `id`, `game_id`, `round_index`, `location_id`,
  `ends_at` (timestamptz), `revealed` (bool default false).
  RLS: anon may select `game_id`, `round_index`, `ends_at`, `revealed` but
  **never `location_id`**. Use a view that omits it.
- `players` — `id`, `game_id`, `nickname`, `score` (int default 0),
  `connected` (bool), `last_seen`. Unique on (`game_id`, lower(`nickname`)).
- `guesses` — `id`, `game_id`, `round_index`, `player_id`, `lat`, `lng`,
  `distance_m`, `score`, `created_at`. One row per player per round.

## Server-side functions

- `join_game(game_id, nickname)` → creates a player, or **reclaims an existing
  disconnected player with the same nickname, keeping their score**. Rejects a
  nickname currently held by a connected player.
- `start_game(game_id, host_key, rounds_total, round_seconds)` → shuffles
  locations, creates `game_rounds` rows, sets `status='round'`, sets `ends_at`
  on round 1.
- `submit_guess(game_id, player_id, lat, lng)` → rejects if the round is not
  live, if `now() > ends_at`, or if the player already guessed. Otherwise
  computes distance and score server-side and inserts. Returns only
  `{ accepted: true }`.
- `end_round(game_id, host_key)` → sets `revealed = true`, scores anyone who
  did not guess as **0**, adds each round score onto `players.score`.
  Make it **idempotent** — it may be called twice.
- `next_round(game_id, host_key)` → advances, or sets `status='final'` on the
  last round.
- `get_round_media(game_id, host_key)` → returns `image_url` if set, otherwise
  `embed_url`, for the host console only.

## Scoring

Haversine distance in metres, then:

```
score = round(5000 * exp(-distance_metres / DECAY))
```

with a flat 5000 for anything under 10 m, and 0 for a player who ran out of
time. `DECAY` should be a single named constant, **set it to 200**.

(The original build used 120 and it was brutally harsh on a campus this small:
a 300 m miss scored about 410, and a whole game of reasonable guesses came to
roughly 14% of the maximum. 200 gives a curve that feels like scoring instead
of a wall. Keep it as one constant so it is easy to tune.)

Leaderboard is the running total across rounds, highest first. Break ties
toward whoever locked in first.

## The round timer

Default **40 seconds**, host-selectable from 20 / 30 / 40 / 60 / 90 before the
game starts. Make the default a constant that is trivial to change.

The deadline must be a server timestamp (`ends_at` on the round row), not a
client-side `setInterval` that each phone starts independently. Clients render
a countdown by comparing `ends_at` to now. A round closes when the clock
expires **or** when every connected player has locked in, whichever is first.
The host can also end a round early with a button.

Because there is no always-on server process, have the host console call
`end_round` when its countdown reaches zero, and make `end_round` idempotent
and safe to call from any client so a host disconnect cannot wedge the game.

## The map (both surfaces)

Use **react-leaflet with free OpenStreetMap tiles**. Do not use the Google Maps
JavaScript API and do not ask me for a Google API key.

- Campus centre `14.0785, 100.6148`
- `maxBounds` `[[14.0700, 100.6050], [14.0870, 100.6260]]` with
  `maxBoundsViscosity: 1.0` so a player cannot pan off campus
- `minZoom: 15`, `maxZoom: 19`
- Proper OSM attribution

On the player's full-screen guessing map, call `fitBounds(CAMPUS_BOUNDS)` on
mount rather than trusting a fixed zoom — a fixed zoom 16 overshoots badly on
tall phone screens and shows a lot of irrelevant map.

Player round map: tap to drop a draggable marker, Guess button disabled until a
marker exists, and **never show the distance before submitting**.

Host reveal map: show the true location as a distinctive **bullseye** marker
(green ring with a green centre dot), every player's guess as a small coloured
pin **labelled with their nickname**, and a dashed line from each guess back to
the truth. `fitBounds` over all of them.

## The panorama (host console only)

Each location has an `embed_url` — a keyless Google Street View iframe embed of
the form:

```
https://maps.google.com/maps?q=&layer=c&cbll=LAT,LNG&cbp=12,HEADING,0,0,0&output=svembed
```

If a location also has an `image_url`, show that photo instead of the iframe.
No API key is needed for either.

**Google's embed leaks the answer, and not where you would expect.** Verified
against the live iframe:

- **Top-left** — a title plus a "View on Google Maps" link. The title is often
  the literal place name. This is the real leak.
- **Bottom strip** — "Keyboard shortcuts | © Google | Terms | Report a
  problem", where "Report a problem" carries the coordinates.

Cover both with opaque overlays matching the app background, positioned so they
also block clicks on the links underneath. Make the bottom one a **single
full-width bar** — two separate corner patches leave a gap in the middle that
"Terms" shows through on narrow screens. Leave Google's centre watermark
visible.

## Seed data

Seed exactly these five locations. Every one has been checked against the live
embed and returns a real panorama — do not invent your own coordinates, because
large parts of the campus have no Street View coverage at all and render a
black "No Street View available" panel.

| name | lat | lng | heading |
| --- | --- | --- | --- |
| North campus road | 14.0787 | 100.6136 | 0 |
| Lawn near AIT Center | 14.0796 | 100.6152 | 120 |
| South academic block | 14.0770 | 100.6120 | 240 |
| Inner ring road | 14.0755 | 100.6140 | 60 |
| West approach | 14.0762 | 100.6100 | 300 |

Build the `embed_url` for each from the template above.

Locations must never repeat inside one game. If the host picks more rounds than
there are locations, disable that option in the UI rather than repeating.

## Host access

The host console lives at `/host?key=SECRET` — a different URL that I hand to
one person who operates the game. Every host-only RPC takes the key and
verifies it **server-side**. A wrong or missing key must return nothing useful,
not merely hide the UI.

Store the expected key as a Supabase secret / environment value, not hard-coded
in client source.

## The QR code

The host lobby shows a large QR code of the **player** URL, big enough to scan
from across a room off a projector, plus the URL as text and a "Copy join link"
button.

Generate the QR **client-side** with the `qrcode` npm package. Do not call an
external QR image service.

**Critical:** encode `window.location.origin + '/'` — the player portal only.
Do **not** encode `window.location.href`. The host page URL contains the secret
key, so encoding the current URL would put your host key on the projector for
everyone in the room to scan.

## Look and feel

Dark, high contrast, rounded cards, big bold type, playful and energetic —
Kahoot-like rather than corporate. React + Vite + Tailwind + shadcn/ui.

- Mobile-first. The player portal must be fully usable one-handed in portrait,
  tap targets at least 44px.
- Give every player a colour derived from their nickname, and an avatar chip
  with their first two letters. Use the same colour for their pin on the host
  reveal map so they can spot themselves.
- **Never use green in that player palette** — the truth marker is green and a
  green player pin next to it is unreadable.
- Animate: score count-ups, leaderboard rows popping in, a podium that rises on
  the final screen, and the countdown turning red and pulsing under 10 seconds.
- Respect `prefers-reduced-motion`.

## Known traps — please avoid these specifically

These are real bugs from a previous build of this exact game:

1. **Leaflet z-index.** Leaflet's internal panes run z-index 400–700 and its
   controls up to 1000. Without its own stacking context they paint over your
   floating UI and result cards vanish. Set `z-index: 0` on
   `.leaflet-container` in global CSS.
2. **fitBounds under overlays.** If a result card overlays the bottom of the
   screen, pass extra bottom padding to `fitBounds`, or the lower marker fits
   "on screen" but underneath the card.
3. **Podium heights.** Index the bar heights by **rank**, not by left-to-right
   column position, or first place ends up with a shorter block than second.
4. **Nested `min-h-full` collapses.** Use `min-h-dvh` for full-height centred
   screens.
5. **Rank denominators.** If you keep disconnected players on the leaderboard,
   compute "rank X of N" against the same set, or you get nonsense like
   "#5 of 4 players".
6. **Duplicate players.** A phone that drops and rejoins with the same nickname
   must reclaim its row and its score, not create a second one.
7. **Round timer drift.** Never let each client start its own timer from when
   it happened to render. Always count down to the server's `ends_at`.

## Deployment

This must be live on the internet, not localhost:

- Publish the app from Lovable so it is reachable at a public `*.lovable.app`
  URL (or a custom domain if I attach one).
- The Supabase project backs it, so no separate server hosting is needed.
- Confirm to me at the end: the public player URL, the public host URL
  including the key, and that both work from a phone on mobile data with WiFi
  turned off.

## Definition of done

- Two phones on mobile data can join by scanning the QR and play a full game
  against each other.
- The host console shows the panorama; neither phone ever does.
- During a live round, nothing on a player device reveals the location.
- The leaderboard updates for everyone after each round without a refresh.
- A player who misses the timer scores 0 for that round and stays in the game.
- Closing and reopening a player's browser rejoins them with their score.
- The final screen shows a podium and full standings on both surfaces.

Start by setting up the Supabase schema, RLS policies and the RPCs. Show me the
schema and the policies before you build the UI.
