export const MAX_ROUND_SCORE = 5000

export const ROUND_CHOICES = [3, 5, 7, 16]

export const DIFFICULTIES = [
  { id: 'easy', label: 'Easy', blurb: 'Landmarks anyone would know' },
  { id: 'mixed', label: 'Mixed', blurb: 'A bit of everything' },
  { id: 'hard', label: 'Hard', blurb: 'Anonymous corners of campus' },
]

// Tier preference order for each difficulty. The deck is filled from the first
// tier, then the next, so asking for more rounds than a tier holds still works
// instead of greying the option out — 16 rounds always means all 16 photos,
// just ordered easiest-first or hardest-first.
const TIER_ORDER = {
  easy: ['easy', 'medium', 'hard'],
  hard: ['hard', 'medium', 'easy'],
}

export function buildDeck(locations, rounds, difficulty) {
  if (difficulty === 'mixed' || !TIER_ORDER[difficulty]) {
    return shuffle(locations).slice(0, rounds)
  }
  const ordered = TIER_ORDER[difficulty].flatMap((tier) =>
    shuffle(locations.filter((l) => l.difficulty === tier)),
  )
  // Anything untagged still gets a chance rather than being silently dropped.
  const rest = shuffle(locations.filter((l) => !ordered.includes(l)))
  return [...ordered, ...rest].slice(0, rounds)
}

// Distance-decay scoring. Lower DECAY_METRES = harsher falloff.
// At 120 a 300 m miss scores ~410; raise toward 200-250 for a gentler curve.
export const DECAY_METRES = 120
export const PERFECT_RADIUS_METRES = 10

const EARTH_RADIUS_M = 6371000
const toRad = (deg) => (deg * Math.PI) / 180

export function haversineMetres(a, b) {
  const dLat = toRad(b.lat - a.lat)
  const dLng = toRad(b.lng - a.lng)
  const lat1 = toRad(a.lat)
  const lat2 = toRad(b.lat)

  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.sin(dLng / 2) ** 2 * Math.cos(lat1) * Math.cos(lat2)

  return 2 * EARTH_RADIUS_M * Math.asin(Math.sqrt(h))
}

export function scoreFor(distanceMetres) {
  if (distanceMetres < PERFECT_RADIUS_METRES) return MAX_ROUND_SCORE
  return Math.round(MAX_ROUND_SCORE * Math.exp(-distanceMetres / DECAY_METRES))
}

export function formatDistance(metres) {
  if (metres < 1000) return `${Math.round(metres)} m`
  return `${(metres / 1000).toFixed(2)} km`
}

export function shuffle(items) {
  const out = [...items]
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[out[i], out[j]] = [out[j], out[i]]
  }
  return out
}
