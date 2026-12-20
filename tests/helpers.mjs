import { existsSync } from 'node:fs'
import { chromium } from 'playwright-core'
import { PeerServer } from 'peer'
import { build, preview } from 'vite'

const CHROME = [
  process.env.CHROME_PATH,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome',
].find((p) => p && existsSync(p))

export const OUT = 'tests/out'

/** Chrome dengan kamera tiruan. */
export const launch = () =>
  chromium.launch({
    executablePath: CHROME,
    headless: true,
    args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', '--disable-gpu', '--disable-features=WebRtcHideLocalIpsWithMdns'],
  })

/** Server PeerJS lokal + hasil build + Chrome dengan kamera tiruan. */
export async function startEnv({ webPort = 4179, peerPort = 9179, env = {}, dist = `${OUT}/dist` } = {}) {
  Object.assign(process.env, {
    VITE_PEER_HOST: '127.0.0.1',
    VITE_PEER_PORT: String(peerPort),
    VITE_PEER_PATH: '/',
    VITE_PEER_SECURE: 'false',
    ...env,
  })
  const peerServer = await new Promise((ok) => {
    let s
    const app = PeerServer({ port: peerPort, path: '/' }, () => ok(s))
    s = app
  })
  await build({ logLevel: 'warn', build: { outDir: dist, emptyOutDir: true } })
  const web = await preview({ logLevel: 'warn', build: { outDir: dist }, preview: { port: webPort, strictPort: true, host: '127.0.0.1' } })
  const browser = await launch()
  return {
    url: `http://127.0.0.1:${webPort}/`,
    browser,
    peerServer,
    async stop() {
      await browser.close()
      await web.close()
    },
  }
}

/** Satu perangkat: konteks browser terpisah. `skew` menggeser jamnya (ms). */
export async function device(env, { skew = 0, init, width = 375, height = 812, ...context } = {}) {
  const ctx = await env.browser.newContext({
    viewport: { width, height },
    deviceScaleFactor: 2,
    permissions: ['clipboard-read', 'clipboard-write'],
    acceptDownloads: true,
    ...context,
  })
  ctx.setDefaultTimeout(12_000)
  const page = await ctx.newPage()
  page.errors = []
  page.on('pageerror', (e) => page.errors.push(String(e)))
  page.on('dialog', (d) => d.accept())
  await page.addInitScript((ms) => {
    const real = performance.now.bind(performance)
    const trueNow = () => performance.timeOrigin + real()
    performance.now = () => real() + ms
    // Waktu nyata tiap pengambilan foto dan tiap kedipan layar, untuk mengukur keserentakan.
    window.__shots = []
    window.__flashes = []
    const toBlob = HTMLCanvasElement.prototype.toBlob
    HTMLCanvasElement.prototype.toBlob = function (cb, type, q) {
      if (type === 'image/jpeg') window.__shots.push({ at: trueNow(), w: this.width, h: this.height })
      return toBlob.call(this, cb, type, q)
    }
    new MutationObserver((list) => {
      for (const m of list)
        for (const n of m.addedNodes)
          if (n.nodeType === 1 && (n.matches('.flash') || n.querySelector('.flash'))) window.__flashes.push(trueNow())
    }).observe(document, { childList: true, subtree: true })
  }, skew)
  if (init) await page.addInitScript(init)
  return page
}

/** Melarang jalur langsung, seperti dua jaringan yang tidak bisa saling terhubung. Pakai sebagai `init`. */
export const relayOnly = () => {
  const Real = RTCPeerConnection
  window.__pcs = []
  window.RTCPeerConnection = class extends Real {
    constructor(config) {
      super({ ...config, iceTransportPolicy: 'relay' })
      window.__pcs.push(this)
    }
  }
}

/** Jenis jalur tiap sambungan yang hidup: host, srflx, atau relay. */
export const routes = (page) =>
  page.evaluate(async () => {
    const out = []
    for (const pc of window.__pcs.filter((p) => p.connectionState === 'connected')) {
      const stats = await pc.getStats()
      stats.forEach((s) => s.type === 'candidate-pair' && s.nominated && out.push(stats.get(s.localCandidateId).candidateType))
    }
    return out
  })

export const status = (page, text, timeout = 15000) =>
  page.locator('[data-testid=status]', { hasText: text }).waitFor({ timeout })

/** Buat ruang di A dan gabung dari B lewat tautan. */
export async function pairUp(env, a, b) {
  await a.goto(env.url)
  await a.getByTestId('create').click()
  const code = (await a.getByTestId('code').textContent()).trim()
  await status(a, 'Menunggu pasangan')
  await b.goto(`${env.url}#${code}`)
  await b.getByTestId('join').click()
  await Promise.all([status(a, 'Tersambung'), status(b, 'Tersambung')])
  return code
}

export function check(ok, message) {
  if (!ok) throw new Error(`GAGAL: ${message}`)
  console.log(`  ok  ${message}`)
}

export const liveVideos = (page, n = 2) =>
  page.waitForFunction((n) => document.querySelectorAll('.tv[data-live=true]').length === n, n, { timeout: 15000 })

/** Dari ruang tunggu sampai halaman hasil, dengan pengaturan bawaan (4 foto). */
export async function shootAll(a, b) {
  await a.getByTestId('to-setup').click()
  await b.getByTestId('to-session').click()
  await a.locator('[data-testid=start]:enabled').click()
  await Promise.all([a, b].map((p) => p.getByTestId('result').waitFor({ timeout: 40000 })))
}
