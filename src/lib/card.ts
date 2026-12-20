import { seeded } from './frames'
import type { EdgeId } from './shared'
import type { Role } from './types'

type Ctx = CanvasRenderingContext2D

export const MARGIN = 56
export const EDGE = 12
export const CARD_W = 1200 - MARGIN * 2
export const CELL_W = (CARD_W - EDGE * 3) / 2
/** Perbandingan 4:5, sama dengan layar TV di halaman sesi. Semua bentuk bingkai memakainya. */
export const CELL_H = Math.round((CELL_W * 5) / 4)
export const CARD_H = CELL_H + EDGE * 2

export interface CardColors {
  tint: string
  shadow: string
  outline: string
}

/** Menggambar isi foto pada kotak yang diberikan. */
export type Painter = (role: Role, x: number, y: number, w: number, h: number) => void

const ROLES = ['A', 'B'] as const
const SHADOW = 16
const LINE = 5

function roundRect(ctx: Ctx, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.arcTo(x + w, y, x + w, y + h, r)
  ctx.arcTo(x + w, y + h, x, y + h, r)
  ctx.arcTo(x, y + h, x, y, r)
  ctx.arcTo(x, y, x + w, y, r)
  ctx.closePath()
}

function rect(ctx: Ctx, x: number, y: number, w: number, h: number) {
  ctx.beginPath()
  ctx.rect(x, y, w, h)
}

/** Bayangan keras, isi, lalu garis tepi, dari satu bentuk yang sama. */
function slab(ctx: Ctx, c: CardColors, shape: () => void) {
  ctx.save()
  ctx.translate(SHADOW, SHADOW)
  shape()
  ctx.fillStyle = c.shadow
  ctx.fill()
  ctx.restore()
  shape()
  ctx.fillStyle = c.tint
  ctx.fill()
  ctx.strokeStyle = c.outline
  ctx.lineWidth = LINE
  ctx.lineJoin = 'round'
  ctx.stroke()
}

function tornPath(ctx: Ctx, w: number, h: number, seed: number) {
  const rand = seeded(seed)
  const jag = () => (rand() - 0.5) * 18
  const step = 26
  ctx.beginPath()
  ctx.moveTo(-w / 2, -h / 2)
  for (let x = -w / 2 + step; x < w / 2; x += step) ctx.lineTo(x, -h / 2 + jag())
  for (let y = -h / 2; y < h / 2; y += step) ctx.lineTo(w / 2 + jag(), y)
  for (let x = w / 2; x > -w / 2; x -= step) ctx.lineTo(x, h / 2 + jag())
  for (let y = h / 2; y > -h / 2; y -= step) ctx.lineTo(-w / 2 + jag(), y)
  ctx.closePath()
}

/** Satu baris strip: dua foto berdampingan. Titik (0, 0) ada di tengah baris. */
const CARDS: Record<EdgeId, (ctx: Ctx, c: CardColors, photo: Painter, row: number) => void> = {
  tv(ctx, c, photo) {
    const x = -CARD_W / 2
    const y = -CARD_H / 2
    slab(ctx, c, () => rect(ctx, x, y, CARD_W, CARD_H))
    ROLES.forEach((role, i) => photo(role, x + EDGE + i * (CELL_W + EDGE), y + EDGE, CELL_W, CELL_H))
  },

  cetak(ctx, c, photo, row) {
    const w = 530
    const h = CARD_H + 26
    const pw = w - 50
    ROLES.forEach((role, i) => {
      ctx.save()
      ctx.translate((i ? 1 : -1) * (CARD_W / 4 + 1), 0)
      ctx.rotate(((i + row) % 2 ? 1 : -1) * 0.016)
      slab(ctx, c, () => rect(ctx, -w / 2, -h / 2, w, h))
      photo(role, -pw / 2, -h / 2 + 25, pw, (pw * 5) / 4)
      // Selotip.
      ctx.translate(0, -h / 2 + 2)
      ctx.rotate(i ? 0.06 : -0.05)
      ctx.fillStyle = 'rgba(255,243,0,0.82)'
      ctx.fillRect(-72, -20, 144, 40)
      ctx.restore()
    })
  },

  film(ctx, c, photo) {
    const h = CARD_H + 26
    const y = -h / 2
    const ph = h - 112
    const pw = (ph * 4) / 5
    const gap = (CARD_W - pw * 2) / 3
    slab(ctx, c, () => rect(ctx, -CARD_W / 2, y, CARD_W, h))
    ctx.fillStyle = c.tint === '#111111' ? '#FFFFFF' : '#111111'
    const holes = 18
    const pitch = CARD_W / holes
    for (let i = 0; i < holes; i++) {
      for (const hy of [y + 13, y + h - 43]) {
        roundRect(ctx, -CARD_W / 2 + pitch * (i + 0.5) - 17, hy, 34, 30, 7)
        ctx.fill()
      }
    }
    ROLES.forEach((role, i) => photo(role, -CARD_W / 2 + gap + i * (pw + gap), -ph / 2, pw, ph))
  },

  sobek(ctx, c, photo, row) {
    const w = 526
    const h = CARD_H + 16
    const pw = w - 56
    const ph = (pw * 5) / 4
    ROLES.forEach((role, i) => {
      ctx.save()
      ctx.translate((i ? 1 : -1) * (CARD_W / 4 + 3), 0)
      ctx.rotate(((i + row) % 2 ? -1 : 1) * 0.014)
      slab(ctx, c, () => tornPath(ctx, w, h, 31 + row * 7 + i * 3))
      photo(role, -pw / 2, -ph / 2, pw, ph)
      ctx.restore()
    })
  },

  bulat(ctx, c, photo) {
    const x = -CARD_W / 2
    const y = -CARD_H / 2
    slab(ctx, c, () => roundRect(ctx, x, y, CARD_W, CARD_H, 78))
    ROLES.forEach((role, i) => {
      const px = x + EDGE + i * (CELL_W + EDGE)
      ctx.save()
      roundRect(ctx, px, y + EDGE, CELL_W, CELL_H, 66)
      ctx.clip()
      photo(role, px, y + EDGE, CELL_W, CELL_H)
      ctx.restore()
    })
  },
}

export const drawCard = (ctx: Ctx, edge: EdgeId, colors: CardColors, photo: Painter, row: number) =>
  CARDS[edge](ctx, colors, photo, row)

/** Siluet sederhana untuk contoh sebelum ada foto. */
export function placeholder(ctx: Ctx): Painter {
  return (role, x, y, w, h) => {
    ctx.save()
    rect(ctx, x, y, w, h)
    ctx.clip()
    ctx.fillStyle = role === 'A' ? '#BFEFFB' : '#FFFBB0'
    ctx.fillRect(x, y, w, h)
    ctx.fillStyle = role === 'A' ? '#16799F' : '#29A7D8'
    ctx.beginPath()
    ctx.arc(x + w / 2, y + h * 0.42, w * 0.2, 0, Math.PI * 2)
    ctx.fill()
    ctx.beginPath()
    ctx.ellipse(x + w / 2, y + h * 1.02, w * 0.38, h * 0.36, 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.restore()
  }
}
