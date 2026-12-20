// Menguji jalur TURN: server TURN lokal, dan semua sambungan dipaksa lewat relay.
// Pakai: node tests/turn.mjs
import Turn from 'node-turn'
import { check, device, liveVideos, pairUp, relayOnly, routes, shootAll, startEnv } from './helpers.mjs'

const turn = new Turn({ authMech: 'long-term', credentials: { uji: 'rahasia' }, listeningIps: ['127.0.0.1'], relayIps: ['127.0.0.1'], listeningPort: 3479, debugLevel: 'OFF' })
turn.start()
const env = await startEnv({
  webPort: 4183,
  peerPort: 9183,
  dist: 'tests/out/dist-turn',
  env: { VITE_TURN_URLS: '127.0.0.1:3479', VITE_TURN_USERNAME: 'uji', VITE_TURN_CREDENTIAL: 'rahasia' },
})
let code = 0
try {
  const [a, b] = await Promise.all([device(env, { init: relayOnly }), device(env, { init: relayOnly })])
  await pairUp(env, a, b)
  await Promise.all([liveVideos(a), liveVideos(b)])
  const types = await routes(a)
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
