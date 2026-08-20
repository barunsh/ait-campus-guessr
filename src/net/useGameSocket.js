import { useEffect, useMemo, useRef, useState } from 'react'
import { io } from 'socket.io-client'
import { SERVER_URL } from '@/net/serverUrl'

/** The host key travels in the socket handshake, never in a game message. */
export function useGameSocket({ hostKey } = {}) {
  const [state, setState] = useState(null)
  const [status, setStatus] = useState('connecting')
  const [denied, setDenied] = useState(false)
  const socketRef = useRef(null)

  useEffect(() => {
    // SERVER_URL undefined -> same origin. Set -> cross-origin backend.
    const socket = SERVER_URL
      ? io(SERVER_URL, { auth: hostKey ? { hostKey } : {} })
      : io({ auth: hostKey ? { hostKey } : {} })
    socketRef.current = socket

    socket.on('connect', () => setStatus('online'))
    socket.on('disconnect', () => setStatus('offline'))
    socket.on('connect_error', () => setStatus('offline'))
    socket.on('state:host', setState)
    socket.on('state:player', setState)
    socket.on('host:denied', () => setDenied(true))

    return () => socket.close()
  }, [hostKey])

  const api = useMemo(
    () => ({
      emit: (event, payload, ack) => socketRef.current?.emit(event, payload, ack),
    }),
    [],
  )

  return { state, status, denied, ...api }
}

/** Live seconds remaining against a server-issued deadline. */
export function useCountdown(endsAt) {
  const [now, setNow] = useState(() => Date.now())

  useEffect(() => {
    if (!endsAt) return
    const id = setInterval(() => setNow(Date.now()), 100)
    return () => clearInterval(id)
  }, [endsAt])

  if (!endsAt) return { seconds: null, fraction: 0 }
  const msLeft = Math.max(0, endsAt - now)
  return { seconds: Math.ceil(msLeft / 1000), msLeft }
}
