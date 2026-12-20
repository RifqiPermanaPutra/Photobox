// Uji sesi penuh di situs yang sudah online, lewat server PeerJS publik.
// Pakai: node tests/daring.mjs [alamat]
import { mkdirSync } from 'node:fs'
import { OUT, check, device, launch, liveVideos, pairUp, relayOnly, routes, shootAll } from './helpers.mjs'
import serentak from './2-serentak.mjs'
import strip from './3-strip.mjs'

mkdirSync(OUT, { recursive: true })
const url = process.argv[2] ?? 'https://rifqipermanaputra.github.io/Photobox/'
const browser = await launch()
const env = { url, browser }
let failed = 0

/** Jalur langsung dilarang: hanya lulus bila TURN di situs itu terisi dan berfungsi. */
async function turn(env) {
  const [a, b] = await Promise.all([device(env, { init: relayOnly }), device(env, { init: relayOnly })])
  await pairUp(env, a, b)
  await Promise.all([liveVideos(a), liveVideos(b)])
  const types = await routes(a)
  check(types.length >= 3 && types.every((t) => t === 'relay'), `data dan video lewat TURN (${types})`)
  await shootAll(a, b)
  check(true, 'sesi penuh selesai lewat TURN')
}

for (const [name, test] of Object.entries({ turn, serentak, strip })) {
  try {
    await test(env)
    console.log(`LULUS ${name}`)
  } catch (err) {
    failed++
    console.error(`GAGAL ${name}\n${err.stack}`)
  }
}
const page = await device(env)
await page.goto(url)
await page.screenshot({ path: `${OUT}/daring.png` })
await browser.close()
process.exit(failed ? 1 : 0)
