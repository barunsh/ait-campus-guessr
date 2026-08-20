// Deliberately no green: the truth marker is green, and a player pin in the
// same hue is unreadable next to it on the host reveal map.
const COLORS = [
  '#38bdf8', '#f472b6', '#a78bfa', '#facc15',
  '#c084fc', '#fb923c', '#60a5fa', '#f87171',
]

/** Stable per-nickname colour so players recognise themselves on the board. */
export function nickColor(nick = '') {
  let h = 0
  for (let i = 0; i < nick.length; i++) h = (h * 31 + nick.charCodeAt(i)) >>> 0
  return COLORS[h % COLORS.length]
}
