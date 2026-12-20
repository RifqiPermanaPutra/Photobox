// Pakai: npm test            semua tahap
//        npm test -- 1 3     tahap tertentu
import { mkdirSync, readdirSync } from 'node:fs'
import { OUT, startEnv } from './helpers.mjs'

mkdirSync(OUT, { recursive: true })
const want = process.argv.slice(2)
const files = readdirSync(new URL('.', import.meta.url))
  .filter((f) => /^\d-.*\.mjs$/.test(f) && (!want.length || want.includes(f[0])))
  .sort()

const env = await startEnv()
let failed = 0
// Tiga berkas sekaligus: lebih cepat, tanpa membebani pengodean video.
const queue = [...files]
const runOne = async (f) => {
  const t = Date.now()
  try {
    await (await import(`./${f}`)).default(env)
    console.log(`LULUS ${f} (${((Date.now() - t) / 1000).toFixed(0)} dtk)`)
  } catch (err) {
    failed++
    console.error(`GAGAL ${f}\n${err.stack}`)
  }
}
// Uji waktu berjalan sendirian, karena beban uji lain mengubah hasil ukurnya.
const timing = queue.findIndex((f) => f.startsWith('2-'))
if (timing >= 0) await runOne(queue.splice(timing, 1)[0])
await Promise.all(
  [0, 1, 2].map(async () => {
    for (let f; (f = queue.shift()); ) await runOne(f)
  }),
)
await env.stop()
process.exit(failed ? 1 : 0)
