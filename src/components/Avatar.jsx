import { nickColor } from '@/lib/colors'

export function Avatar({ nick = '?', size = 40 }) {
  const color = nickColor(nick)
  return (
    <span
      className="inline-flex shrink-0 items-center justify-center rounded-full font-black text-bg"
      style={{
        width: size,
        height: size,
        background: color,
        fontSize: size * 0.42,
        boxShadow: `0 0 0 2px ${color}55`,
      }}
    >
      {nick.slice(0, 2).toUpperCase()}
    </span>
  )
}
