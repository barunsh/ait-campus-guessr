// Placeholder set. Every coordinate below was checked against the live embed
// and returns a real panorama — swap in your own spots when you have them.
// Generate an entry from a Street View share link:
//   node scripts/parse-streetview.mjs --id 6 --name "Library steps" "<url>"
//
// embedUrl may be either:
//   1. the keyless Street View embed the script emits
//      (maps.google.com/maps?...&output=svembed), or
//   2. a Google Maps "Share > Embed a map" URL (google.com/maps/embed?pb=...)
//      pasted by hand, which is the documented and more stable form.
//
// Not every point on campus has coverage. A coordinate with no nearby pano
// renders a black "No Street View available." panel, so check new entries in
// the browser before committing them.
//
// Optional `imageUrl`: your own photo of the spot. When present the host
// screen shows it instead of the Street View embed, which sidesteps Google's
// coverage gaps entirely. Players never receive either one.
export const LOCATIONS = [
  {
    id: 1,
    name: 'Placeholder 1 — north campus road',
    embedUrl:
      'https://maps.google.com/maps?q=&layer=c&cbll=14.0787,100.6136&cbp=12,0,0,0,0&output=svembed',
    lat: 14.0787,
    lng: 100.6136,
  },
  {
    id: 2,
    name: 'Placeholder 2 — lawn near AIT Center',
    embedUrl:
      'https://maps.google.com/maps?q=&layer=c&cbll=14.0796,100.6152&cbp=12,120,0,0,0&output=svembed',
    lat: 14.0796,
    lng: 100.6152,
  },
  {
    id: 3,
    name: 'Placeholder 3 — south academic block',
    embedUrl:
      'https://maps.google.com/maps?q=&layer=c&cbll=14.0770,100.6120&cbp=12,240,0,0,0&output=svembed',
    lat: 14.077,
    lng: 100.612,
  },
  {
    id: 4,
    name: 'Placeholder 4 — inner ring road',
    embedUrl:
      'https://maps.google.com/maps?q=&layer=c&cbll=14.0755,100.6140&cbp=12,60,0,0,0&output=svembed',
    lat: 14.0755,
    lng: 100.614,
  },
  {
    id: 5,
    name: 'Placeholder 5 — west approach',
    embedUrl:
      'https://maps.google.com/maps?q=&layer=c&cbll=14.0762,100.6100&cbp=12,300,0,0,0&output=svembed',
    lat: 14.0762,
    lng: 100.61,
  },
]
