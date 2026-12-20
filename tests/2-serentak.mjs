import { check, device, pairUp } from './helpers.mjs'

const SKEW = 7342 // jam B sengaja dibuat lebih cepat 7,3 detik

export default async function (env) {
  const [a, b] = await Promise.all([device(env), device(env, { skew: SKEW })])
  await pairUp(env, a, b)
  await a.getByTestId('to-setup').click()

  await b.locator('.choice', { hasText: '3 foto' }).click()
  await a.locator('input[name=count]:checked + .choice-face', { hasText: '3 foto' }).waitFor()
  await a.locator('.choice', { hasText: 'Bioskop' }).click()
  await b.locator('input[name=design]:checked + .choice-face', { hasText: 'Bioskop' }).waitFor()
  check(true, 'pilihan tersinkron dua arah')

  await b.getByTestId('to-session').click()
  await a.locator('[data-testid=start]:enabled').click({ timeout: 10000 })
  await Promise.all([a, b].map((p) => p.locator('.countdown-digit', { hasText: '3' }).waitFor()))
  const digits = await Promise.all(
    Array.from({ length: 8 }, async (_, i) => {
      await a.waitForTimeout(i * 333)
      return Promise.all([a, b].map((p) => p.locator('[data-testid=countdown]').textContent()))
    }),
  )
  check(digits.filter(([x, y]) => x === y).length >= 7, `angka sama di kedua layar (${digits.map((d) => d.join('/')).join(' ')})`)

  await Promise.all([a, b].map((p) => p.getByTestId('result').waitFor({ timeout: 40000 })))
  const read = (p) => p.evaluate(() => ({ shots: window.__shots, flashes: window.__flashes }))
  const [ra, rb] = await Promise.all([read(a), read(b)])
  check(ra.shots.length === 3 && rb.shots.length === 3, 'tiap perangkat mengambil 3 foto')
  check(ra.shots.every((s) => s.w === 1920 && s.h === 1440), `resolusi penuh kamera (${ra.shots[0].w}x${ra.shots[0].h})`)
  const gap = ra.shots.map((s, i) => Math.abs(s.at - rb.shots[i].at).toFixed(1))
  check(gap.every((g) => g < 40), `selisih waktu foto ${gap.join(', ')} ms`)
  const flash = ra.flashes.map((t, i) => Math.abs(t - rb.flashes[i]).toFixed(1))
  check(flash.length === 3 && flash.every((g) => g < 80), `selisih kedipan ${flash.join(', ')} ms`)
  check(!a.errors.length && !b.errors.length, `tanpa galat JS ${[...a.errors, ...b.errors]}`)
}
