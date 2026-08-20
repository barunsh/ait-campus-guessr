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
    // SERVER_URL undefined -> same origin. Set -> cross-origin backend.
    const socket = SERVER_URL
      ? io(SERVER_URL, { auth: hostKey ? { hostKey } : {} })
      : io({ auth: hostKey ? { hostKey } : {} })
    socketRef.current = socket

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
