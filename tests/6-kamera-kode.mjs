import { check, device, liveVideos, pairUp, status } from './helpers.mjs'

/** Kamera gagal dengan galat tertentu sampai window.__fix diisi. */
const broken = (name) => `
  const real = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices)
  navigator.mediaDevices.getUserMedia = (c) => window.__fix ? real(c) : Promise.reject(new DOMException('uji', '${name}'))`

export default async function (env) {
  const [denied, busy, lost, host] = await Promise.all([
    device(env, { init: broken('NotAllowedError') }),
    device(env, { init: broken('NotReadableError') }),
    device(env),
    device(env),
  ])
  await pairUp(env, denied, busy)
  await Promise.all([denied.getByText('Izin kamera ditolak').waitFor(), busy.getByText('Kamera sedang dipakai').waitFor()])
  check(true, 'pesan izin ditolak dan kamera dipakai aplikasi lain')
  await denied.getByTestId('to-setup').click()
  await denied.getByTestId('to-session').click()
  await busy.getByTestId('start').waitFor()
  check(await busy.getByTestId('start').isDisabled(), 'foto tidak bisa dimulai tanpa kamera')
  for (const p of [denied, busy]) {
    await p.evaluate(() => (window.__fix = true))
    await p.getByRole('button', { name: 'Coba lagi' }).click()
  }
  await Promise.all([liveVideos(denied), liveVideos(busy)])
  await busy.locator('[data-testid=start]:enabled').waitFor()
  check(true, 'Coba lagi menyalakan kamera di tengah sambungan')

  // Kamera direbut aplikasi lain di tengah jalan.
  await busy.evaluate(() => {
    const own = [...document.querySelectorAll('.tv')].find((tv) => tv.innerText.includes('KAMU'))
    own.querySelector('video').srcObject.getVideoTracks()[0].dispatchEvent(new Event('ended'))
  })
  await busy.getByText('Kamera berhenti').waitFor()
  await denied.getByText('Kamera pasangan belum aktif.').waitFor()
  check(true, 'kamera berhenti diberitahukan di kedua layar')

  // Kode salah: format keliru, lalu kode yang tidak ada.
  await lost.goto(env.url)
  await lost.locator('#code').fill('abc')
  await lost.getByTestId('join').click()
  await lost.getByText('Kode terdiri dari 6 karakter.').waitFor()
  await lost.locator('#code').fill('zzzzz2')
  await lost.getByTestId('join').click()
  await status(lost, 'Ruang tidak ditemukan')
  check(true, 'kode salah mendapat pesan')
  await lost.getByText('Keluar').click()

  // Tautan undangan dibuka di tab yang sudah memuat halaman ini.
  await host.emulateMedia({ reducedMotion: 'reduce' })
  await host.goto(env.url)
  const motion = await host.evaluate(() => getComputedStyle(document.querySelector('.glitch'), '::before').animationName)
  check(motion === 'none', 'gerak dimatikan pada prefers-reduced-motion')
  await host.getByTestId('create').click()
  const code = (await host.getByTestId('code').textContent()).trim()
  await status(host, 'Menunggu pasangan')
  await host.getByTestId('copy').click()
  const link = await host.evaluate(() => navigator.clipboard.readText())
  check(link === `${env.url}#${code}`, `salin tautan (${link})`)
  await lost.evaluate((l) => (location.href = l), link)
  await lost.waitForFunction((c) => document.querySelector('#code')?.value === c, code)
  await lost.getByTestId('join').click()
  await status(lost, 'Tersambung')
  check(true, 'tautan undangan mengisi kode')
  const errors = [denied, busy, lost, host].flatMap((p) => p.errors)
  check(!errors.length, `tanpa galat JS ${errors}`)
}
