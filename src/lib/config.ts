import type { PeerOptions } from 'peerjs'

const env = import.meta.env

const list = (value?: string) =>
  (value ?? '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)

const stunUrls = list(env.VITE_STUN_URLS)
/** "host:port" saja juga diterima: dilengkapi menjadi jalur UDP dan TCP. */
const turnUrls = list(env.VITE_TURN_URLS).flatMap((url) =>
  /^turns?:/.test(url) ? [url] : [`turn:${url}?transport=udp`, `turn:${url}?transport=tcp`],
)
const username = env.VITE_TURN_USERNAME?.trim()
const credential = env.VITE_TURN_CREDENTIAL?.trim()

// Alamat tanpa kredensial ditolak browser, jadi ketiganya harus ada.
export const hasTurn = Boolean(turnUrls.length && username && credential)

const iceServers: RTCIceServer[] = [
  { urls: stunUrls.length ? stunUrls : ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302'] },
]
if (hasTurn) {
  iceServers.push({
    urls: turnUrls,
    username,
    credential,
  })
}

export function peerOptions(token: string): PeerOptions {
  const options: PeerOptions = {
    token,
    debug: 0,
    config: {
      iceServers,
      iceTransportPolicy: env.VITE_ICE_POLICY === 'relay' ? 'relay' : 'all',
    },
  }
  if (env.VITE_PEER_HOST) {
    options.host = env.VITE_PEER_HOST
    options.secure = env.VITE_PEER_SECURE !== 'false'
    options.port = Number(env.VITE_PEER_PORT) || (options.secure ? 443 : 80)
    options.path = env.VITE_PEER_PATH || '/'
  }
  return options
}
