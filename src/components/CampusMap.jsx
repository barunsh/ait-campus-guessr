import { Fragment, useEffect } from 'react'
import {
  MapContainer,
  Marker,
  Polyline,
  TileLayer,
  useMap,
  useMapEvents,
} from 'react-leaflet'
import L from 'leaflet'
import {
  CAMPUS_BOUNDS,
  MAP_OPTIONS,
  OSM_MAX_NATIVE_ZOOM,
  TILE_ATTRIBUTION,
  TILE_URL,
} from '@/lib/map'
import { nickColor } from '@/lib/colors'

// divIcons avoid the classic bundler-breaks-Leaflet's-default-marker-PNG issue.
const pinIcon = (color, pulse) =>
  L.divIcon({
    className: '',
    iconSize: [22, 22],
    iconAnchor: [11, 11],
    html: `<span style="
      display:block;width:22px;height:22px;border-radius:9999px;
      background:${color};border:3px solid #0b0f14;
      box-shadow:0 0 0 2px ${color}66, 0 4px 10px rgba(0,0,0,.6);
      ${pulse ? 'animation:fade-up .3s both;' : ''}
    "></span>`,
  })

const GUESS_ICON = pinIcon('#3b82f6', true)
// Bullseye rather than a plain dot, so the answer is unmistakable among pins.
const TRUTH_ICON = L.divIcon({
  className: '',
  iconSize: [30, 30],
  iconAnchor: [15, 15],
  html: `<span style="display:flex;align-items:center;justify-content:center;
    width:30px;height:30px;border-radius:9999px;background:#22c55e33;
    border:2px solid #22c55e;box-shadow:0 0 0 2px #0b0f14,0 4px 12px rgba(0,0,0,.6)">
    <span style="display:block;width:12px;height:12px;border-radius:9999px;
      background:#22c55e;border:2px solid #0b0f14"></span></span>`,
})

// Smaller, labelled pin for every player's guess on the host reveal map.
const crowdIcon = (nick, color) =>
  L.divIcon({
    className: '',
    iconSize: [16, 16],
    iconAnchor: [8, 8],
    html: `<span style="position:relative;display:block;width:16px;height:16px">
      <span style="display:block;width:16px;height:16px;border-radius:9999px;
        background:${color};border:2px solid #0b0f14;
        box-shadow:0 2px 6px rgba(0,0,0,.6)"></span>
      <span style="position:absolute;left:50%;top:18px;transform:translateX(-50%);
        white-space:nowrap;font:700 10px/1 system-ui,sans-serif;color:#e8eef6;
        background:rgba(11,15,20,.8);padding:2px 5px;border-radius:5px">${nick}</span>
    </span>`,
  })

function ClickToGuess({ onPick }) {
  useMapEvents({
    click(e) {
      onPick({ lat: e.latlng.lat, lng: e.latlng.lng })
    },
  })
  return null
}

// Leaflet renders blank if the container was resized while it was hidden.
function ResizeOnChange({ dep }) {
  const map = useMap()
  useEffect(() => {
    const id = setTimeout(() => map.invalidateSize(), 220)
    return () => clearTimeout(id)
  }, [map, dep])
  return null
}

function FitCampus({ enabled }) {
  const map = useMap()
  useEffect(() => {
    if (!enabled) return
    // A fixed zoom 16 overshoots the campus on tall phone screens, showing a
    // lot of off-campus map. Framing the bounds keeps every viewport on campus.
    map.fitBounds(CAMPUS_BOUNDS, { padding: [8, 8], animate: false })
  }, [map, enabled])
  return null
}

function FitToPoints({ points, bottomInset = 0 }) {
  const map = useMap()
  useEffect(() => {
    if (!points || points.length < 2) return
    const bounds = L.latLngBounds(points.map((p) => [p.lat, p.lng]))
    // The result card overlays the bottom of the screen, so pad past it or the
    // lower marker fits "inside the viewport" but underneath the card.
    map.fitBounds(bounds, {
      paddingTopLeft: [56, 56],
      paddingBottomRight: [56, 56 + bottomInset],
      maxZoom: 18,
      animate: true,
    })
  }, [map, points, bottomInset])
  return null
}

export function CampusMap({
  guess,
  truth,
  crowd,
  fitCampus = false,
  onPick,
  interactive = true,
  resizeKey,
  bottomInset = 0,
  className,
}) {
  const showResult = Boolean(truth)

  return (
    <MapContainer
      {...MAP_OPTIONS}
      className={className}
      zoomControl={interactive}
      attributionControl
      style={{ height: '100%', width: '100%' }}
    >
      {/* maxZoom MUST be passed here as well as on the map. Leaflet's TileLayer
          defaults to maxZoom 18 regardless of the map's setting, and a GridLayer
          whose zoom is outside its own range drops every tile — so zooming to
          19 turned the whole map black. maxNativeZoom keeps it upscaling the
          last real tiles rather than requesting ones OSM will not serve. */}
      <TileLayer
        url={TILE_URL}
        attribution={TILE_ATTRIBUTION}
        maxZoom={MAP_OPTIONS.maxZoom}
        maxNativeZoom={OSM_MAX_NATIVE_ZOOM}
        minZoom={MAP_OPTIONS.minZoom}
      />

      {interactive && onPick && <ClickToGuess onPick={onPick} />}
      <ResizeOnChange dep={resizeKey} />
      <FitCampus enabled={fitCampus} />

      {guess && (
        <Marker
          position={[guess.lat, guess.lng]}
          icon={GUESS_ICON}
          draggable={interactive && !showResult}
          eventHandlers={{
            dragend: (e) => {
              const { lat, lng } = e.target.getLatLng()
              onPick?.({ lat, lng })
            },
          }}
        />
      )}

      {showResult && (
        <>
          <Marker position={[truth.lat, truth.lng]} icon={TRUTH_ICON} />

          {crowd?.map((c, i) => (
            <Fragment key={`${c.nick}-${i}`}>
              <Marker
                position={[c.lat, c.lng]}
                icon={crowdIcon(c.nick, nickColor(c.nick))}
              />
              <Polyline
                positions={[
                  [c.lat, c.lng],
                  [truth.lat, truth.lng],
                ]}
                pathOptions={{
                  color: nickColor(c.nick),
                  weight: 1.5,
                  dashArray: '4 6',
                  opacity: 0.55,
                }}
              />
            </Fragment>
          ))}
          {crowd?.length > 0 && (
            <FitToPoints points={[...crowd, truth]} bottomInset={bottomInset} />
          )}
          {guess && (
            <>
              <Polyline
                positions={[
                  [guess.lat, guess.lng],
                  [truth.lat, truth.lng],
                ]}
                pathOptions={{
                  color: '#8ea0b5',
                  weight: 2,
                  dashArray: '6 8',
                  opacity: 0.9,
                }}
              />
              <FitToPoints points={[guess, truth]} bottomInset={bottomInset} />
            </>
          )}
        </>
      )}
    </MapContainer>
  )
}
