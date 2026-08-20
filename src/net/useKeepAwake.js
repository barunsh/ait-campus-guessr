import { useEffect } from 'react'

/**
 * FAILSAFE 5 — hold a screen wake lock while the player is in a live game.
 *
 * A locked phone screen is the single most common cause of a dropped socket in
 * a room full of students. Preventing the lock removes the disconnect instead
 * of recovering from it. Chrome on Android and Safari 16.4+ support this;
 * elsewhere it fails silently and the other failsafes carry the load.
 *
 * The lock is released by the browser whenever the page is hidden, so it has to
 * be re-acquired on visibilitychange.
 */
export function useKeepAwake(active) {
  useEffect(() => {
    if (!active || !('wakeLock' in navigator)) return

    let lock = null
    let cancelled = false

    const acquire = async () => {
      if (cancelled || document.visibilityState !== 'visible') return
      try {
        lock = await navigator.wakeLock.request('screen')
        lock.addEventListener('release', () => {
          lock = null
        })
      } catch {
        // Denied, low battery, or unsupported — not worth surfacing.
      }
    }

    const onVisible = () => {
      if (document.visibilityState === 'visible' && !lock) acquire()
    }

    acquire()
    document.addEventListener('visibilitychange', onVisible)

    return () => {
      cancelled = true
      document.removeEventListener('visibilitychange', onVisible)
      lock?.release?.().catch(() => {})
    }
  }, [active])
}
