import { HostScreen } from '@/host/HostScreen'
import { PlayerScreen } from '@/player/PlayerScreen'
import { SoloGame } from '@/solo/SoloGame'

/**
 * Three surfaces, picked from the query string so no server rewrite rules are
 * needed on any host:
 *   /                 players (default)
 *   /?host=<key>      host console, key checked server-side
 *   /?solo=1          the original offline single-player game
 */
export default function App() {
  const params = new URLSearchParams(window.location.search)
  const hostKey = params.get('host')
  const route = params.get('solo')
    ? { kind: 'solo' }
    : hostKey
      ? { kind: 'host', hostKey }
      : { kind: 'player' }

  if (route.kind === 'solo') return <SoloGame />
  if (route.kind === 'host') return <HostScreen hostKey={route.hostKey} />
  return <PlayerScreen />
}
