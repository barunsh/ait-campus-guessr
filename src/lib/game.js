export const MAX_ROUND_SCORE = 5000

// Distance-decay scoring. Lower DECAY_METRES = harsher falloff.
// At 120 a 300 m miss scores ~410; raise toward 200-250 for a gentler curve.
export const DECAY_METRES = 120
export const PERFECT_RADIUS_METRES = 10

// Seconds a player gets to lock in a guess. The host can override this per
// game from the lobby; this is just the default the lobby starts on.
export const DEFAULT_ROUND_SECONDS = 40
export const ROUND_SECONDS_CHOICES = [20, 30, 40, 60, 90]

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
