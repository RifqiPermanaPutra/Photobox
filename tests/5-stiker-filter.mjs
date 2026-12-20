import { check, device, pairUp, shootAll } from './helpers.mjs'

const CSS = {
  'Hitam putih': 'grayscale(1) contrast(1.15)',
  Sepia: 'sepia(0.75) contrast(1.05)',
  Hangat: 'sepia(0.28) saturate(1.35) brightness(1.04)',
  Dingin: 'saturate(0.75) contrast(1.08) brightness(1.06)',
}
// Titik hijau di sudut foto pertama, jauh dari jarum kamera tiruan.
const pixel = (page) =>
  page.evaluate(() => [...document.querySelector('[data-testid=strip]').getContext('2d').getImageData(150, 180, 1, 1).data].slice(0, 3))

export default async function (env) {
  const [a, b] = await Promise.all([device(env), device(env)])
  await pairUp(env, a, b)
  await shootAll(a, b)
  await a.locator('[data-testid=download]:enabled').waitFor()

  // Stiker: tambah di A, geser dengan tetikus di B, ubah dan hapus.
  await a.getByLabel('Tambah stiker Bintang').click()
  await b.getByTestId('sticker').waitFor()
  await b.getByTestId('sticker').scrollIntoViewIfNeeded()
  const box = await b.getByTestId('sticker').boundingBox()
  const [x, y] = [box.x + box.width / 2, box.y + box.height / 2]
  await b.mouse.move(x, y)
  await b.mouse.down()
  await b.mouse.move(x - 60, y - 50, { steps: 6 })
  await b.mouse.up()
  const pos = (p) => p.getByTestId('sticker').first().evaluate((e) => `${e.style.left} ${e.style.top} ${e.style.width}`)
  await a.waitForTimeout(300)
  const [pa, pb] = [await pos(a), await pos(b)]
  check(pa === pb && Math.abs((await b.getByTestId('sticker').boundingBox()).x - box.x + 60) < 4, `stiker digeser di B, sama di A (${pa})`)
  await b.getByText('Besarkan').click()
  await a.waitForFunction((w) => !document.querySelector('.sticker').getAttribute('style').includes(w), pb.split(' ')[2])
  check(true, 'ukuran stiker tersinkron')

  // Dua stiker ditambah bersamaan: keduanya harus bertahan di kedua sisi.
  await b.getByText('Selesai').click()
  await a.getByText('Selesai').click()
  await Promise.all([a.getByLabel('Tambah stiker Hati').click(), b.getByLabel('Tambah stiker Petir').click()])
  await Promise.all([a, b].map((p) => p.waitForFunction(() => document.querySelectorAll('.sticker').length === 3)))
  await a.getByText('Hapus').click()
  await b.waitForFunction(() => document.querySelectorAll('.sticker').length === 2)
  check(true, 'tambah bersamaan dan hapus tersinkron')

  // Lima desain siap pakai: gambar strip sama di kedua layar dan berbeda satu sama lain.
  const picture = (p) => p.getByTestId('strip').evaluate((c) => c.toDataURL())
  const seen = new Set()
  for (const name of ['Album', 'Bioskop', 'Hujan', 'Kliping', 'Siaran']) {
    await b.locator('.choice', { hasText: name }).click()
    await a.locator('input[name=design]:checked + .choice-face', { hasText: name }).waitFor()
    await a.waitForTimeout(300)
    const [x, y] = await Promise.all([picture(a), picture(b)])
    if (x !== y) check(false, `desain ${name} berbeda di kedua layar`)
    seen.add(x)
  }
  check(seen.size === 5, '5 desain tersinkron, gambarnya sama di kedua layar')

  // Ganti bagian satu per satu dari layar yang berbeda.
  const before = await picture(a)
  await a.getByLabel('Rol film').click()
  await b.locator('input[name=tint][aria-label=Biru]').click()
  await a.getByLabel('Tanpa', { exact: true }).click()
  await b.getByLabel('Blok langit').click()
  await a.waitForTimeout(400)
  const parts = (p) => p.evaluate(() => ['frame', 'edge', 'tint', 'deco'].map((n) => document.querySelector(`input[name=${n}]:checked`).ariaLabel).join(', '))
  const [ma, mb] = await Promise.all([parts(a), parts(b)])
  check(ma === mb && ma === 'Blok langit, Rol film, Biru, Tanpa', `campuran bagian tersinkron (${ma})`)
  check((await a.locator('input[name=design]:checked').count()) === 0 && (await picture(a)) === (await picture(b)) && (await picture(a)) !== before, 'campuran tampil sama di strip')
  await a.locator('.choice', { hasText: 'Siaran' }).click()
  await a.waitForTimeout(400)

  const plain = await pixel(a)
  for (const [label, css] of Object.entries(CSS)) {
    await b.locator('.choice', { hasText: label }).click()
    await a.locator('input[name=filter]:checked + .choice-face', { hasText: label }).waitFor()
    await a.waitForTimeout(400)
    const got = await pixel(a)
    const want = await a.evaluate(
      ([rgb, css]) => {
        const c = document.createElement('canvas')
        const x = c.getContext('2d')
        x.filter = css
        x.fillStyle = `rgb(${rgb})`
        x.fillRect(0, 0, 20, 20)
        return [...x.getImageData(5, 5, 1, 1).data].slice(0, 3)
      },
      [plain, css],
    )
    check(got.every((v, i) => Math.abs(v - want[i]) <= 3), `filter ${label}: strip ${got} = pratinjau CSS ${want}`)
  }

  // Web Share: berkas PNG dikirim ke lembar berbagi.
  await a.evaluate(() => {
    navigator.canShare = () => true
    navigator.share = async ({ files }) => void (window.__shared = `${files[0].name} ${files[0].type} ${files[0].size > 50000}`)
  })
  await a.getByTestId('share').click()
  await a.waitForFunction(() => window.__shared)
  check((await a.evaluate(() => window.__shared)).endsWith('.png image/png true'), 'bagikan mengirim berkas PNG')
  check(!a.errors.length && !b.errors.length, `tanpa galat JS ${[...a.errors, ...b.errors]}`)
}
