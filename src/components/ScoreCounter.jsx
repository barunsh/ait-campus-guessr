import { useEffect, useState } from 'react'

const DURATION_MS = 900

function prefersReducedMotion() {
  return (
    typeof window !== 'undefined' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  )
}

export function ScoreCounter({ value, className }) {
  const [reduce] = useState(prefersReducedMotion)
  const [shown, setShown] = useState(0)

  useEffect(() => {
    if (reduce) return

    let frame
    const start = performance.now()
    const tick = (now) => {
      const t = Math.min((now - start) / DURATION_MS, 1)
      const eased = 1 - (1 - t) ** 3
      setShown(Math.round(value * eased))
      if (t < 1) frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [value, reduce])

  // Reduced motion renders the final value directly rather than pushing it
  // through state from an effect.
  return (
    <span className={className}>
      {(reduce ? value : shown).toLocaleString()}
    </span>
  )
}
