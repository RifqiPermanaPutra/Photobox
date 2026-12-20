// Memotret semua layar pada 375px dan 1280px ke tests/out. Pakai: node tests/potret.mjs
import { mkdirSync, writeFileSync } from 'node:fs'
import { OUT, device, liveVideos, startEnv, status } from './helpers.mjs'

mkdirSync(OUT, { recursive: true })
const env = await startEnv({ webPort: 4181, peerPort: 9181, dist: `${OUT}/dist-potret` })
const [hp, pc] = await Promise.all([device(env), device(env, { width: 1280, height: 800, deviceScaleFactor: 1 })])
const snap = (name, fullPage = false) =>
  Promise.all([
    hp.screenshot({ path: `${OUT}/hp-${name}.png`, fullPage }),
    pc.screenshot({ path: `${OUT}/pc-${name}.png`, fullPage }),
  ])
const overflow = async (name) => {
  for (const [label, p] of [['hp', hp], ['pc', pc]]) {
    const out = await p.evaluate(() =>
      [...document.querySelectorAll('.page *')]
        .filter((el) => !el.closest('.tray-list') && el.getBoundingClientRect().right > innerWidth + 0.5)
        .map((el) => el.className || el.tagName),
    )
    if (out.length) console.log(`${label}-${name}: meluber`, out.slice(0, 5))
  }
}

await Promise.all([hp.goto(env.url), pc.goto(env.url)])
await hp.waitForTimeout(500)
await snap('1-beranda')
await overflow('beranda')
await hp.getByTestId('create').click()
const code = (await hp.getByTestId('code').textContent()).trim()
await status(hp, 'Menunggu pasangan')
await hp.waitForTimeout(600)
await hp.screenshot({ path: `${OUT}/hp-2-tunggu.png`, fullPage: true })
await pc.goto("about:blank")
await pc.goto(`${env.url}#${code}`)
await pc.getByTestId('join').click()
await Promise.all([liveVideos(hp), liveVideos(pc)])
await snap('3-tersambung')
await hp.getByTestId('to-setup').click()
await pc.getByTestId('to-session').waitFor()
await Promise.all([liveVideos(hp), liveVideos(pc)])
await snap('4-pengaturan', true)
await overflow('pengaturan')
await pc.getByTestId('to-session').click()
await hp.locator('[data-testid=start]:enabled').waitFor()
await snap('5-sesi')
await hp.getByTestId('start').click()
await hp.locator('.countdown-digit', { hasText: '2' }).waitFor()
await snap('6-hitung')
await Promise.all([hp, pc].map((p) => p.getByTestId('result').waitFor({ timeout: 40000 })))
await hp.getByTestId('name-a').fill('Raka')
await hp.getByTestId('name-b').fill('Dinda')
for (const s of ['Hati', 'Payung']) {
  await hp.getByLabel(`Tambah stiker ${s}`).click()
  await hp.getByText('Selesai').click()
}
await hp.locator('[data-testid=download]:enabled').waitFor()
await hp.waitForTimeout(400)
await hp.screenshot({ path: `${OUT}/hp-7-hasil-atas.png` })
await snap('7-hasil', true)
await overflow('hasil')
// Kanvas strip utuh, tanpa laci stiker yang menutupinya.
const saveStrip = async (name) => {
  await hp.waitForTimeout(250)
  const data = await hp.getByTestId('strip').evaluate((c) => c.toDataURL('image/jpeg', 0.85))
  writeFileSync(`${OUT}/desain-${name}.jpg`, Buffer.from(data.split(',')[1], 'base64'))
}
for (const name of ['Siaran', 'Album', 'Bioskop', 'Hujan', 'Kliping']) {
  await hp.locator('.choice', { hasText: name }).first().click()
  await saveStrip(name.toLowerCase())
}
console.log('galat JS:', [...hp.errors, ...pc.errors])
await env.stop()
process.exit(0)
