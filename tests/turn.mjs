// Menguji jalur TURN: server TURN lokal, dan semua sambungan dipaksa lewat relay.
// Pakai: node tests/turn.mjs
import Turn from 'node-turn'
import { check, device, liveVideos, pairUp, shootAll, startEnv } from './helpers.mjs'

const turn = new Turn({ authMech: 'long-term', credentials: { uji: 'rahasia' }, listeningIps: ['127.0.0.1'], relayIps: ['127.0.0.1'], listeningPort: 3479, debugLevel: 'OFF' })
turn.start()
const env = await startEnv({
  webPort: 4183,
  peerPort: 9183,
  dist: 'tests/out/dist-turn',
  env: { VITE_TURN_URLS: 'turn:127.0.0.1:3479?transport=udp', VITE_TURN_USERNAME: 'uji', VITE_TURN_CREDENTIAL: 'rahasia', VITE_ICE_POLICY: 'relay' },
})
const init = () => {
  const Real = RTCPeerConnection
  window.__pcs = []
  window.RTCPeerConnection = class extends Real {
    constructor(...args) {
      super(...args)
      window.__pcs.push(this)
    }
  }
}
let code = 0
try {
  const [a, b] = await Promise.all([device(env, { init }), device(env, { init })])
  await pairUp(env, a, b)
  await Promise.all([liveVideos(a), liveVideos(b)])
  const types = await a.evaluate(async () => {
    const out = []
    for (const pc of window.__pcs.filter((p) => p.connectionState === 'connected')) {
      const stats = await pc.getStats()
      stats.forEach((s) => s.type === 'candidate-pair' && s.nominated && out.push(stats.get(s.localCandidateId).candidateType))
    }
    return out
  })
  check(types.length >= 3 && types.every((t) => t === 'relay'), `data dan video lewat TURN (${types})`)
  await shootAll(a, b)
  await Promise.all([a, b].map((p) => p.locator('[data-testid=download]:enabled').waitFor()))
  check(true, 'sesi penuh selesai lewat TURN')
} catch (err) {
  console.error(err.stack)
  code = 1
}
await env.stop()
process.exit(code)
