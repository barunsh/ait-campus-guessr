// Shared Leaflet configuration for the AIT campus.
export const CAMPUS_CENTER = { lat: 14.0785, lng: 100.6148 }
export const CAMPUS_BOUNDS = [
  [14.07, 100.605],
  [14.087, 100.626],
]

export const MAP_OPTIONS = {
  center: [CAMPUS_CENTER.lat, CAMPUS_CENTER.lng],
  zoom: 16,
  minZoom: 15,
  maxZoom: 19,
  maxBounds: CAMPUS_BOUNDS,
  maxBoundsViscosity: 1.0,
}

export const TILE_URL = 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png'
export const TILE_ATTRIBUTION =
  '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
