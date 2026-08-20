import { useEffect, useState } from 'react'
import { QUOTES } from '@/lib/quotes'
import { cn } from '@/lib/utils'

/** Cycles a line every few seconds so the lobby is not dead air. */
export function Quote({ intervalMs = 6000, className }) {
  const [i, setI] = useState(() => Math.floor(Math.random() * QUOTES.length))
  const [show, setShow] = useState(true)

  useEffect(() => {
    const id = setInterval(() => {
      setShow(false)
      setTimeout(() => {
        setI((n) => (n + 1) % QUOTES.length)
        setShow(true)
      }, 350)
    }, intervalMs)
    return () => clearInterval(id)
  }, [intervalMs])

  return (
    <p
      className={cn(
        'text-balance transition-opacity duration-300',
        show ? 'opacity-100' : 'opacity-0',
        className,
      )}
    >
      “{QUOTES[i]}”
    </p>
  )
}
