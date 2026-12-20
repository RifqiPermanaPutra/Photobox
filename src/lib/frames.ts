import type { FrameId, TintId } from './shared'

type Ctx = CanvasRenderingContext2D

/** Semua ukuran memakai satuan strip: lebar 1200. */
export const STRIP_W = 1200

export interface Frame {
  id: FrameId
  label: string
  /** Warna bingkai yang tenggelam di latar ini. Garis tepinya diganti warna `line`. */
  clash: TintId
  shadow: string
  /** Pengganti bila warna bingkai sama dengan bayangannya. */
  shadowAlt: string
  /** Blok nama. */
  plate: string
  plateText: string
  dateText: string
  /** Alas tanggal, untuk latar yang ramai. */
  dateBack?: string
  line: string
  paint(ctx: Ctx, h: number): void
}

/** Acak dengan benih tetap, supaya gambar di kedua layar sama persis. */
export function seeded(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
}

function fill(ctx: Ctx, color: string | CanvasGradient, h: number) {
  ctx.fillStyle = color
  ctx.fillRect(0, 0, STRIP_W, h)
}

/** Pita melengkung dengan tebal yang berubah, seperti sapuan kuas lebar. */
function ribbon(ctx: Ctx, y: number, thick: number, swing: number, color: string) {
  ctx.fillStyle = color
  ctx.beginPath()
  ctx.moveTo(-40, y)
  ctx.bezierCurveTo(300, y - swing, 620, y + swing * 1.5, 1240, y - swing * 0.4)
  ctx.lineTo(1240, y - swing * 0.4 + thick * 0.6)
  ctx.bezierCurveTo(640, y + swing * 1.5 + thick * 1.5, 320, y - swing + thick * 1.3, -40, y + thick)
  ctx.fill()
}

function cloud(ctx: Ctx, x: number, y: number, s: number, color: string) {
  ctx.fillStyle = color
  ctx.beginPath()
  for (const [dx, dy, r] of [[0, 0, 60], [70, -34, 78], [160, -14, 66], [225, 12, 44], [-60, 16, 40]]) {
    ctx.moveTo(x + (dx + r) * s, y + dy * s)
    ctx.arc(x + dx * s, y + dy * s, r * s, 0, Math.PI * 2)
  }
  ctx.rect(x - 60 * s, y, 285 * s, 56 * s)
  ctx.fill()
}

export const FRAMES: Frame[] = [
  {
    id: 'kuning',
    label: 'Kuning',
    clash: 'kuning',
    shadow: '#00DEFF',
    shadowAlt: '#29A7D8',
    plate: '#111111',
    plateText: '#FFFFFF',
    dateText: '#111111',
    line: '#111111',
    paint(ctx, h) {
      fill(ctx, '#FFF300', h)
      for (let y = 260, i = 0; y < h - 300; y += 720, i++) {
        const dir = i % 2 ? -1 : 1
        ribbon(ctx, y, 130, 170 * dir, '#29A7D8')
        ribbon(ctx, y + 210, 34, 150 * dir, '#29A7D8')
      }
    },
  },
  {
    id: 'biru',
    label: 'Biru',
    clash: 'biru',
    shadow: '#16799F',
    shadowAlt: '#16799F',
    plate: '#FFF300',
    plateText: '#111111',
    dateText: '#111111',
    line: '#FFFFFF',
    paint(ctx, h) {
      fill(ctx, '#29A7D8', h)
      const rand = seeded(7)
      for (let y = 60; y < h; y += 330) {
        cloud(ctx, -60 + rand() * 260, y + rand() * 120, 0.9 + rand() * 0.9, 'rgba(255,255,255,0.75)')
        cloud(ctx, 780 + rand() * 260, y + 160 + rand() * 120, 0.8 + rand() * 0.8, 'rgba(255,255,255,0.6)')
      }
      ctx.fillStyle = 'rgba(255,255,255,0.16)'
      for (let y = 0; y < h; y += 12) ctx.fillRect(0, y, STRIP_W, 4)
      for (let y = 420, i = 0; y < h - 300; y += 730, i++) {
        const dir = i % 2 ? 1 : -1
        ribbon(ctx, y, 120, 170 * dir, '#FFF300')
        ribbon(ctx, y + 200, 32, 150 * dir, '#FFF300')
      }
    },
  },
  {
    id: 'hitam',
    label: 'Hitam',
    clash: 'hitam',
    shadow: '#00DEFF',
    shadowAlt: '#FFF300',
    plate: '#00DEFF',
    plateText: '#111111',
    dateText: '#FFFFFF',
    dateBack: '#111111',
    line: '#FFF300',
    paint(ctx, h) {
      fill(ctx, '#111111', h)
      // Cincin siaran dari sudut atas.
      ctx.strokeStyle = '#222222'
      ctx.lineWidth = 58
      for (let r = 160; r < h + 400; r += 150) {
        ctx.beginPath()
        ctx.arc(1200, 0, r, 0, Math.PI * 2)
        ctx.stroke()
      }
      // Sobekan sinyal dari kedua tepi.
      const rand = seeded(21)
      for (let y = 40; y < h; y += 70 + rand() * 110) {
        const w = 60 + rand() * 190
        ctx.fillStyle = rand() > 0.35 ? '#FFF300' : '#00DEFF'
        ctx.fillRect(rand() > 0.5 ? STRIP_W - w : 0, y, w, 8 + rand() * 18)
      }
    },
  },
  {
    id: 'hujan',
    label: 'Malam hujan',
    clash: 'hitam',
    shadow: '#FFF300',
    shadowAlt: '#00DEFF',
    plate: '#FFF300',
    plateText: '#111111',
    dateText: '#FFFFFF',
    dateBack: '#0A1622',
    line: '#FFF300',
    paint(ctx, h) {
      const sky = ctx.createLinearGradient(0, 0, 0, h)
      sky.addColorStop(0, '#0B1C2E')
      sky.addColorStop(0.7, '#14506E')
      sky.addColorStop(1, '#16799F')
      fill(ctx, sky, h)
      const rand = seeded(11)
      // Deretan rumah dengan jendela menyala.
      for (let x = -20; x < STRIP_W; ) {
        const w = 90 + rand() * 110
        const top = h - 190 - rand() * 120
        ctx.fillStyle = '#0A1622'
        ctx.beginPath()
        ctx.moveTo(x, h)
        ctx.lineTo(x, top)
        ctx.lineTo(x + w / 2, top - 46)
        ctx.lineTo(x + w, top)
        ctx.lineTo(x + w, h)
        ctx.fill()
        ctx.fillStyle = '#FFF300'
        for (let wy = top + 24; wy < h - 40; wy += 56) {
          for (let wx = x + 20; wx < x + w - 36; wx += 44) if (rand() > 0.6) ctx.fillRect(wx, wy, 20, 28)
        }
        x += w + 4
      }
      // Hujan miring.
      ctx.lineCap = 'round'
      for (let i = 0; i < h / 6; i++) {
        const x = rand() * 1300
        const y = rand() * h
        const len = 40 + rand() * 90
        ctx.strokeStyle = `rgba(190,235,255,${0.18 + rand() * 0.4})`
        ctx.lineWidth = 2 + rand() * 3
        ctx.beginPath()
        ctx.moveTo(x, y)
        ctx.lineTo(x - len * 0.28, y + len)
        ctx.stroke()
      }
    },
  },
  {
    id: 'blok',
    label: 'Blok langit',
    clash: 'kuning',
    shadow: '#111111',
    shadowAlt: '#00DEFF',
    plate: '#111111',
    plateText: '#FFFFFF',
    dateText: '#111111',
    dateBack: '#FFF300',
    line: '#111111',
    paint(ctx, h) {
      fill(ctx, '#29A7D8', h)
      const rand = seeded(17)
      for (let y = 90; y < h; y += 420) cloud(ctx, 760 + rand() * 260, y, 1 + rand() * 0.8, 'rgba(255,255,255,0.8)')
      ctx.fillStyle = 'rgba(255,255,255,0.18)'
      for (let y = 0; y < h; y += 12) ctx.fillRect(0, y, STRIP_W, 4)
      // Blok kuning bertingkat dari kiri, dengan batang sinyal di sisi langit.
      ctx.fillStyle = '#FFF300'
      const steps = [560, 760, 640, 880, 480, 700]
      for (let y = 0, n = 0; y < h - 270; n++) {
        const tall = 130 + rand() * 170
        ctx.fillRect(0, y, steps[n % steps.length], tall + 1)
        const w = 70 + rand() * 260
        ctx.fillRect(STRIP_W - w * (n % 2 ? 1 : 0.5), y + tall * 0.5, w, 10 + rand() * 16)
        y += tall
      }
      ctx.fillRect(0, h - 270, 900, 270)
    },
  },
]

export const frameOf = (id: FrameId) => FRAMES.find((f) => f.id === id) ?? FRAMES[0]
