#!/usr/bin/env node
/**
 * Turn a Google Maps Street View share URL into a LOCATIONS entry.
 *
 *   node scripts/parse-streetview.mjs "https://www.google.com/maps/@14.07,100.61,3a,75y,120h,90t/..."
 *   pbpaste | node scripts/parse-streetview.mjs
 *   node scripts/parse-streetview.mjs --id 7 --name "Library steps" "<url>"
 *
 * Short links (maps.app.goo.gl) are resolved over the network first.
 *
 * NOTE ON embedUrl: a *share* URL does not contain the `pb=` token that a
 * google.com/maps/embed iframe needs — that token only exists in the
 * "Share > Embed a map" tab. So this script emits the keyless
 * `output=svembed` form instead, which is built purely from lat/lng/heading.
 * It works today but is undocumented; if Google breaks it, replace embedUrl
 * with a hand-copied `google.com/maps/embed?pb=...` URL. Both render fine.
 */

const CAMPUS_BOUNDS = { minLat: 14.07, maxLat: 14.087, minLng: 100.605, maxLng: 100.626 }

function parseArgs(argv) {
  const opts = { id: null, name: null, url: null }
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i]
    if (arg === '--id') opts.id = Number(argv[++i])
    else if (arg === '--name') opts.name = argv[++i]
    else if (!opts.url) opts.url = arg
  }
  return opts
}

async function readStdin() {
  if (process.stdin.isTTY) return ''
  let data = ''
  process.stdin.setEncoding('utf8')
  for await (const chunk of process.stdin) data += chunk
  return data.trim()
}

async function expand(url) {
  if (!/(maps\.app\.goo\.gl|goo\.gl\/maps)/.test(url)) return url
  process.stderr.write('Resolving short link...\n')
  const res = await fetch(url, {
    redirect: 'follow',
    headers: { 'User-Agent': 'Mozilla/5.0' },
  })
  if (!res.ok && !res.url) throw new Error(`Could not resolve short link (${res.status})`)
  return res.url
}

function extract(url) {
  // Camera position: /@LAT,LNG,3a,75y,120.5h,90t
  const at = url.match(
    /@(-?\d+\.\d+),(-?\d+\.\d+)(?:,[\d.]+a)?(?:,[\d.]+y)?(?:,(-?[\d.]+)h)?(?:,(-?[\d.]+)t)?/,
  )
  if (at) {
    return {
      lat: Number(at[1]),
      lng: Number(at[2]),
      heading: at[3] !== undefined ? Number(at[3]) : 0,
      tilt: at[4] !== undefined ? Number(at[4]) : 90,
    }
  }

  // Place pin encoded in the data blob: !3dLAT!4dLNG
  const data = url.match(/!3d(-?\d+\.\d+)!4d(-?\d+\.\d+)/)
  if (data) {
    return { lat: Number(data[1]), lng: Number(data[2]), heading: 0, tilt: 90 }
  }

  // Bare coordinate query: ?q=LAT,LNG or &cbll=LAT,LNG
  const q = url.match(/[?&](?:q|ll|cbll)=(-?\d+\.\d+),(-?\d+\.\d+)/)
  if (q) {
    return { lat: Number(q[1]), lng: Number(q[2]), heading: 0, tilt: 90 }
  }

  return null
}

function buildEmbedUrl({ lat, lng, heading, tilt }) {
  // cbp = <fov-ish>,<yaw>,<roll>,<pitch>,<zoom>. Google's URL tilt is 90 at the
  // horizon; svembed's pitch is 0 at the horizon, hence the offset.
  const yaw = ((heading % 360) + 360) % 360
  const pitch = Math.max(-90, Math.min(90, 90 - tilt))
  return (
    `https://maps.google.com/maps?q=&layer=c` +
    `&cbll=${lat},${lng}` +
    `&cbp=12,${yaw.toFixed(2)},0,${pitch.toFixed(2)},0` +
    `&output=svembed`
  )
}

const opts = parseArgs(process.argv.slice(2))
const input = opts.url || (await readStdin())

if (!input) {
  console.error('Usage: node scripts/parse-streetview.mjs [--id N] [--name "Label"] <street-view-url>')
  process.exit(1)
}

const url = await expand(input.trim())
const found = extract(url)

if (!found) {
  console.error('Could not find coordinates in that URL.')
  console.error('Resolved to: ' + url)
  console.error('Open the pano in Google Maps and copy the full /maps/@... URL from the address bar.')
  process.exit(1)
}

const { lat, lng } = found
const inBounds =
  lat >= CAMPUS_BOUNDS.minLat &&
  lat <= CAMPUS_BOUNDS.maxLat &&
  lng >= CAMPUS_BOUNDS.minLng &&
  lng <= CAMPUS_BOUNDS.maxLng

if (!inBounds) {
  process.stderr.write(
    `\n  WARNING: ${lat},${lng} is outside the campus maxBounds in src/lib/map.js.\n` +
      '  The truth marker will be unreachable on the guess map.\n\n',
  )
}

console.log(`  {
    id: ${opts.id ?? 'REPLACE_ME'},
    name: ${JSON.stringify(opts.name ?? 'REPLACE_ME')},
    embedUrl:
      '${buildEmbedUrl(found)}',
    lat: ${lat},
    lng: ${lng},
  },`)
