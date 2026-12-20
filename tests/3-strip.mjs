import { readFileSync, writeFileSync } from 'node:fs'
import { OUT, check, device, pairUp, shootAll } from './helpers.mjs'

const pngSize = (buf) => ({ w: buf.readUInt32BE(16), h: buf.readUInt32BE(20), kb: Math.round(buf.length / 1024) })

async function download(page, name) {
  const [file] = await Promise.all([page.waitForEvent('download'), page.getByTestId('download').click()])
  const buf = readFileSync(await file.path())
  writeFileSync(`${OUT}/${name}`, buf)
  return { name: file.suggestedFilename(), buf, ...pngSize(buf) }
}

export default async function (env) {
  const [a, b] = await Promise.all([device(env), device(env)])
  await pairUp(env, a, b)
  await shootAll(a, b)
  check(true, '4 foto selesai, kedua layar pindah ke hasil')

  await a.getByTestId('name-a').fill('Raka')
  await b.getByTestId('name-b').fill('Dinda Ayu')
  await a.waitForFunction(() => document.querySelector('[data-testid=name-b]').value === 'Dinda Ayu')
  await b.waitForFunction(() => document.querySelector('[data-testid=name-a]').value === 'Raka')
  check(true, 'nama tersinkron')

  for (const p of [a, b]) await p.locator('[data-testid=download]:enabled').waitFor({ timeout: 15000 })
  const [fa, fb] = await Promise.all([download(a, 'strip-a.png'), download(b, 'strip-b.png')])
  check(fa.w >= 1200, `PNG ${fa.w}x${fa.h}, ${fa.kb} KB, ${fa.name}`)
  check(fa.buf.equals(fb.buf), 'PNG di kedua perangkat sama persis')

  const sources = () => a.evaluate(() => [...document.querySelectorAll('.retake img')].map((i) => i.src))
  const before = await sources()
  await b.getByTestId('retake-2').click()
  await a.locator('[data-testid=start]:enabled', { hasText: 'Ulang foto 2' }).click()
  await a.getByTestId('result').waitFor({ timeout: 20000 })
  await a.waitForFunction((n) => document.querySelectorAll('.retake img').length === n, before.length)
  await b.getByTestId('result').waitFor({ timeout: 20000 })
  const changed = (await sources()).flatMap((src, i) => (src === before[i] ? [] : [Math.floor(i / 2) + 1]))
  check(changed.join() === '2,2', `hanya foto 2 yang berganti (${changed})`)
  check(!a.errors.length && !b.errors.length, `tanpa galat JS ${[...a.errors, ...b.errors]}`)
}
