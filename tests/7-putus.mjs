import { check, device, liveVideos, pairUp, status } from './helpers.mjs'

const committed = (p) => p.evaluate(() => document.querySelectorAll('.slot[data-state=done]').length)

export default async function (env) {
  const [a, b, c] = await Promise.all([device(env), device(env, { skew: -4000 }), device(env)])
  const code = await pairUp(env, a, b)
  await a.getByTestId('to-setup').click()
  await a.getByTestId('to-session').click()
  await b.locator('[data-testid=start]:enabled').click()
  await a.waitForFunction(() => document.querySelectorAll('.slot[data-state=done]').length >= 1, null, { timeout: 20000 })

  // B membeku 9 detik (HP terkunci, sinyal hilang) tanpa sempat pamit.
  const frozen = b.evaluate(() => {
    const end = Date.now() + 9000
    while (Date.now() < end);
  })
  await status(a, 'Terputus', 9000)
  check((await a.locator('.countdown-digit').count()) === 0, 'putus di tengah sesi: hitungan berhenti, status Terputus')
  // Slot pasangan ditahan, orang lain tidak bisa menyerobot.
  await c.goto(`${env.url}#${code}`)
  await c.getByTestId('join').click()
  await c.getByText('Ruang ini sudah berisi 2 orang.').waitFor()
  check(true, 'orang ketiga tetap ditolak selama pasangan terputus')
  await frozen
  await Promise.all([status(a, 'Tersambung', 20000), status(b, 'Tersambung', 20000)])
  await Promise.all([liveVideos(a), liveVideos(b)])
  const kept = await committed(a)
  check(kept >= 1 && kept < 4 && kept === (await committed(b)), `tersambung lagi, ${kept} foto tetap ada`)

  // B memuat ulang di tengah sesi: fotonya dikirim balik oleh A.
  await b.reload()
  await status(b, 'Tersambung', 20000)
  await b.waitForFunction((n) => document.querySelectorAll('.slot img').length === n * 2, kept, { timeout: 15000 })
  check(true, 'B dimuat ulang: foto lama diterima lagi dari A')
  await a.locator('[data-testid=start]:enabled', { hasText: 'Lanjutkan' }).click()
  await Promise.all([a, b].map((p) => p.getByTestId('result').waitFor({ timeout: 30000 })))
  const shots = await a.evaluate(() => window.__shots.length)
  check(shots <= 5, `hanya foto yang kurang yang diambil lagi (A mengambil ${shots} total)`)
  await Promise.all([a, b].map((p) => p.locator('[data-testid=download]:enabled').waitFor()))
  check(!a.errors.length && !b.errors.length, `tanpa galat JS ${[...a.errors, ...b.errors]}`)
}
