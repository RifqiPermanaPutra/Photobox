import { check, device, liveVideos, pairUp, status } from './helpers.mjs'

export default async function (env) {
  const [a, b, c] = await Promise.all([device(env), device(env), device(env)])
  const code = await pairUp(env, a, b)
  check(/^[A-HJKMNP-Z2-9]{6}$/.test(code), `kode 6 karakter (${code})`)
  await Promise.all([liveVideos(a), liveVideos(b)])
  check(true, 'dua video hidup di kedua layar')

  await c.goto(`${env.url}#${code}`)
  await c.getByTestId('join').click()
  await c.getByText('Ruang ini sudah berisi 2 orang.').waitFor({ timeout: 10000 })
  check(await a.getByText('Tersambung', { exact: true }).isVisible(), 'orang ketiga ditolak, dua yang pertama tetap tersambung')

  // B memuat ulang halaman: kembali sendiri ke ruang yang sama.
  await b.reload()
  await status(b, 'Tersambung')
  await Promise.all([liveVideos(a), liveVideos(b)])
  check(true, 'B dimuat ulang lalu tersambung lagi')

  // A (pembuat ruang) memuat ulang halaman.
  await a.reload()
  await Promise.all([status(a, 'Tersambung', 25000), status(b, 'Tersambung', 25000)])
  await Promise.all([liveVideos(a), liveVideos(b)])
  check(true, 'A dimuat ulang lalu tersambung lagi')

  // B menutup halaman.
  await b.close()
  await status(a, 'Terputus', 10000)
  check(true, 'status Terputus saat pasangan keluar')
  check(!a.errors.length && !b.errors.length && !c.errors.length, `tanpa galat JS ${[...a.errors, ...b.errors, ...c.errors]}`)
}
