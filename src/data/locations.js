// Sixteen photographs taken around the AIT campus, with coordinates read from
// each photo's GPS EXIF at import time.
//
// The served JPEGs have ALL metadata stripped, GPS included. That matters: a
// photo still carrying its EXIF hands the exact answer to anyone who downloads
// it. Re-run scripts/import-photos.sh if you add more; do not hand-copy files
// into public/locations/.
//
// A photo's GPS records where the photographer stood, which is not always the
// answer. Where a shot is *of* a landmark across a road or a field, the
// coordinate is repointed to the landmark itself so a player aiming at the
// obvious target scores well. Those entries are marked below.
//
// `difficulty` is how recognisable the spot is, not how far away it is:
// 'easy' is a named landmark anyone would know, 'hard' is an anonymous corner
// that could be most of the campus. The host picks a difficulty and the deck is
// drawn from that tier first, falling back through the others, so every round
// count stays playable no matter which tier is chosen.
//
// `imageUrl` is what the host screen shows. A location may instead carry an
// `embedUrl` (a keyless Google Street View iframe) and the host will fall back
// to that — see git history for the Street View seed set. Players receive
// neither; the server withholds both until a round closes.
export const LOCATIONS = [
  {
    id: 1,
    name: 'Shopfront with planters',
    imageUrl: '/locations/IMG_1703.jpg',
    difficulty: 'hard',
    lat: 14.078314,
    lng: 100.614813,
  },
  {
    id: 2,
    name: 'AIT letters by the lake',
    imageUrl: '/locations/IMG_1705.jpg',
    difficulty: 'easy',
    lat: 14.079845,
    lng: 100.614237,
  },
  {
    id: 3,
    name: 'Service yard behind the block',
    imageUrl: '/locations/IMG_1710.jpg',
    difficulty: 'hard',
    lat: 14.080308,
    lng: 100.612878,
  },
  {
    id: 4,
    name: 'AIT Pond',
    imageUrl: '/locations/IMG_1712.jpg',
    difficulty: 'medium',
    lat: 14.079344,
    lng: 100.611947,
  },
  {
    id: 5,
    name: 'AIT Library',
    imageUrl: '/locations/IMG_1716.jpg',
    difficulty: 'medium',
    lat: 14.079192,
    lng: 100.61148,
  },
  {
    id: 6,
    name: 'AIT Square Bicycle Shop',
    // pinned on the shop itself, not the camera position
    imageUrl: '/locations/IMG_1717.jpg',
    difficulty: 'medium',
    lat: 14.078402,
    lng: 100.611359,
  },
  {
    id: 7,
    name: '7-Eleven',
    // just in front of the store entrance
    imageUrl: '/locations/IMG_1719.jpg',
    difficulty: 'easy',
    lat: 14.078395,
    lng: 100.608404,
  },
  {
    id: 8,
    name: 'School of Management',
    // repointed to the landmark, not the camera position
    imageUrl: '/locations/IMG_1720.jpg',
    difficulty: 'easy',
    lat: 14.080547,
    lng: 100.607982,
  },
  {
    id: 9,
    name: 'Unfinished concrete building',
    imageUrl: '/locations/IMG_1721.jpg',
    difficulty: 'hard',
    lat: 14.080353,
    lng: 100.607855,
  },
  {
    id: 10,
    name: 'Wooden shelter in the long grass',
    imageUrl: '/locations/IMG_1727.jpg',
    difficulty: 'hard',
    lat: 14.081867,
    lng: 100.607995,
  },
  {
    id: 11,
    name: 'Digital AgriLab',
    imageUrl: '/locations/IMG_1731.jpg',
    difficulty: 'medium',
    lat: 14.081503,
    lng: 100.611825,
  },
  {
    id: 12,
    name: 'Corner',
    imageUrl: '/locations/IMG_1737.jpg',
    difficulty: 'medium',
    lat: 14.080442,
    lng: 100.610633,
  },
  {
    id: 13,
    name: 'Gate 2',
    imageUrl: '/locations/IMG_1740.jpg',
    difficulty: 'easy',
    lat: 14.076536,
    lng: 100.60717,
  },
  {
    id: 14,
    name: 'Benches by the open field',
    imageUrl: '/locations/IMG_1744.jpg',
    difficulty: 'hard',
    lat: 14.079153,
    lng: 100.605095,
  },
  {
    id: 15,
    name: 'AIT International School',
    // repointed to the landmark, not the camera position
    imageUrl: '/locations/IMG_1746.jpg',
    difficulty: 'easy',
    lat: 14.076563,
    lng: 100.605476,
  },
  {
    id: 16,
    name: 'UFM Bakery',
    imageUrl: '/locations/UFM.jpg',
    difficulty: 'easy',
    lat: 14.0783,
    lng: 100.614547,
  },
]
