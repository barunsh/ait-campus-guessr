// Shared Leaflet configuration for the AIT campus.
export const CAMPUS_CENTER = { lat: 14.0792, lng: 100.61 }

// Sized to the photo set with roughly 200 m of margin on every side.
// The photos span 14.0765..14.0819 lat, 100.6051..100.6148 lng — the original
// bounds put the westernmost one about 10 m inside the edge, which pinned a
// marker against a wall the player could not pan past, and left a large dead
// area to the east where no location exists.
// Widen this if you add photos outside the range; a truth marker outside the
// bounds is unreachable.
export const CAMPUS_BOUNDS = [
  [14.0745, 100.6032],
  [14.0838, 100.6168],
]

export const MAP_OPTIONS = {
  center: [CAMPUS_CENTER.lat, CAMPUS_CENTER.lng],
  zoom: 16,
  minZoom: 15,
  maxZoom: 19,
  maxBounds: CAMPUS_BOUNDS,
  maxBoundsViscosity: 1.0,
}

// OSM standard tiles exist up to z19; z20 returns 400. Past this Leaflet
// upscales z19 tiles instead of requesting ones that do not exist.
export const OSM_MAX_NATIVE_ZOOM = 19

export const TILE_URL = 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png'
export const TILE_ATTRIBUTION =
  '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
