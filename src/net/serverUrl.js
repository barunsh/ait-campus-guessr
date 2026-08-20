/**
 * Where the realtime server lives.
 *
 * Unset (the default) -> same origin. That is the single-deploy topology:
 * one Node host serves the built client and the websocket.
 *
 * Set to an absolute URL -> the split topology, e.g. the client on Netlify
 * talking to a Node server on Render. Configure it at build time:
 *
 *   VITE_SERVER_URL=https://ait-guessr-server.onrender.com
 *
 * Vite inlines this at build time, so it must be set wherever you BUILD, not
 * wherever you serve from.
 */
export const SERVER_URL = import.meta.env.VITE_SERVER_URL?.trim() || undefined

const LOOPBACK = new Set(['localhost', '127.0.0.1', '[::1]', '::1'])

/** True when this page was opened on the host machine's own loopback. */
export function isLoopback() {
  return LOOPBACK.has(window.location.hostname)
}

/**
 * The address players type or scan.
 *
 * Normally this page's own origin, which is already correct whether the host
 * opened the LAN address or a deployed URL. The exception is loopback: a QR of
 * http://localhost:3001/ is unscannable, because "localhost" on a student's
 * phone means the phone. In that case fall back to the reachable address the
 * server advertises.
 */
export function joinUrl(serverAdvertisedBase) {
  if (isLoopback() && serverAdvertisedBase) {
    return `${serverAdvertisedBase.replace(/\/$/, '')}/`
  }
  return `${window.location.origin}/`
}
