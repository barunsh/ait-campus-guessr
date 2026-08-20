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

/** The address players type or scan. Always this page's own origin. */
export function joinUrl() {
  return `${window.location.origin}/`
}
