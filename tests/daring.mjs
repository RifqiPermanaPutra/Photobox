// Uji sesi penuh di situs yang sudah online, lewat server PeerJS publik.
// Pakai: node tests/daring.mjs [alamat]
import { mkdirSync } from 'node:fs'
import { OUT, device, launch } from './helpers.mjs'
import serentak from './2-serentak.mjs'
import strip from './3-strip.mjs'

mkdirSync(OUT, { recursive: true })
const url = process.argv[2] ?? 'https://rifqipermanaputra.github.io/Photobox/'
const browser = await launch()
const env = { url, browser }
let failed = 0
for (const [name, test] of Object.entries({ serentak, strip })) {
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
