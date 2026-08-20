import { useEffect, useMemo, useRef, useState } from 'react'
import { io } from 'socket.io-client'
import { SERVER_URL } from '@/net/serverUrl'

/** The host key travels in the socket handshake, never in a game message. */
export function useGameSocket({ hostKey, onConnect, onKicked } = {}) {
  const [state, setState] = useState(null)
  const [status, setStatus] = useState('connecting')
  const [denied, setDenied] = useState(false)
  const socketRef = useRef(null)
  // Kept in a ref so a changing callback never tears down the socket.
  const onConnectRef = useRef(onConnect)
  useEffect(() => {
    onConnectRef.current = onConnect
  }, [onConnect])

  const onKickedRef = useRef(onKicked)
  useEffect(() => {
    onKickedRef.current = onKicked
  }, [onKicked])

  useEffect(() => {
    // FAILSAFE 3 — retry forever, and retry quickly. The defaults back off to
    // 5s between attempts and give up eventually; in a room full of phones on
    // patchy wifi that reads as "it disconnected me".
    const opts = {
      auth: hostKey ? { hostKey } : {},
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 500,
      reconnectionDelayMax: 3000,
      randomizationFactor: 0.4,
      timeout: 20000,
    }
    const socket = SERVER_URL ? io(SERVER_URL, opts) : io(opts)
    socketRef.current = socket

    // FAILSAFE 4 — the moment the phone is usable again, reconnect. Waking a
    // screen or regaining signal does not itself trigger socket.io's timer, so
    // without this a student can stare at "Reconnecting..." for seconds after
    // the phone is plainly back online.
    const nudge = () => {
      if (!socket.connected) socket.connect()
    }
    const onVisible = () => {
      if (document.visibilityState === 'visible') nudge()
    }
    document.addEventListener('visibilitychange', onVisible)
    window.addEventListener('online', nudge)
    window.addEventListener('pageshow', nudge)
    window.addEventListener('focus', nudge)

    socket.on('connect', () => {
      setStatus('online')
      // Fires on every reconnect too, not just the first connect. A reconnect
      // gets a brand new socket id, so whoever owns identity has to re-assert
      // it here or the server sees a stranger.
      onConnectRef.current?.((event, payload, ack) =>
        socket.emit(event, payload, ack),
      )
    })
    socket.on('disconnect', () => setStatus('offline'))
    socket.on('connect_error', () => setStatus('offline'))
    socket.on('state:host', setState)
    socket.on('state:player', setState)
    socket.on('host:denied', () => setDenied(true))
    socket.on('player:kicked', () => onKickedRef.current?.())

    return () => {
      document.removeEventListener('visibilitychange', onVisible)
      window.removeEventListener('online', nudge)
      window.removeEventListener('pageshow', nudge)
      window.removeEventListener('focus', nudge)
      socket.close()
    }
  }, [hostKey])

  const api = useMemo(
    () => ({
      emit: (event, payload, ack) => socketRef.current?.emit(event, payload, ack),
    }),
    [],
  )

  return { state, status, denied, ...api }
}
