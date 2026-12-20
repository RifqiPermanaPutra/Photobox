import { CARD_H, CELL_W, drawCard, MARGIN, placeholder, type CardColors, type Painter } from './card'
import { drawDeco, tintColor } from './design'
import { applyFilter, filterOf } from './filters'
import { frameOf, STRIP_W, type Frame } from './frames'
import type { DecoId, Design, EdgeId, FilterId, Sticker } from './shared'
import { stickerImage } from './stickers'
import type { Role } from './types'

type Ctx = CanvasRenderingContext2D

const TOP = 150
const GAP = 48
const BOTTOM = 290

/** Lebar hasil unduhan dalam piksel. */
export const EXPORT_W = 1600

const footerTop = (count: number) => TOP + (CARD_H + GAP) * count - GAP
export const stripHeight = (count: number) => footerTop(count) + BOTTOM

export type PhotoSource = Partial<Record<Role, HTMLImageElement>> | null

export interface StripInput extends Design {
  filter: FilterId
  nameA: string
  nameB: string
  date: string
  showDate: boolean
  photos: PhotoSource[]
  stickers?: Sticker[]
}

export function formatDate(iso: string) {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(y, m - 1, d).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })
}

/** Foto yang sudah dipotong dan difilter, disimpan agar mengetik nama tidak memproses ulang piksel. */
const cells = new WeakMap<HTMLImageElement, Map<number, { filter: FilterId; canvas: HTMLCanvasElement }>>()

function cell(img: HTMLImageElement, filter: FilterId, w: number, h: number) {
  let bySize = cells.get(img)
  if (!bySize) cells.set(img, (bySize = new Map()))
  const hit = bySize.get(w)
  if (hit?.filter === filter) return hit.canvas

  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!
  const scale = Math.max(w / img.naturalWidth, h / img.naturalHeight)
  const dw = img.naturalWidth * scale
  const dh = img.naturalHeight * scale
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(img, (w - dw) / 2, (h - dh) / 2, dw, dh)
  applyFilter(ctx, w, h, filter)
  if (filterOf(filter).scanlines) {
    ctx.fillStyle = 'rgba(0,0,0,0.22)'
    const pitch = h / 110
    for (let y = 0; y < h; y += pitch) ctx.fillRect(0, y, w, pitch / 2)
  }
  bySize.delete(w)
  bySize.set(w, { filter, canvas })
  // Cukup untuk pratinjau, contoh kecil, dan unduhan. Sisanya dibuang agar memori HP tidak penuh.
  if (bySize.size > 3) bySize.delete(bySize.keys().next().value!)
  return canvas
}

/** Antena di atas kartu pertama. */
function antenna(ctx: Ctx, color: string) {
  ctx.strokeStyle = ctx.fillStyle = color
  ctx.lineWidth = 14
  ctx.lineCap = 'round'
  for (const dir of [-1, 1]) {
    ctx.beginPath()
    ctx.moveTo(600 + dir * 30, TOP)
    ctx.lineTo(600 + dir * 145, 34)
    ctx.stroke()
    ctx.beginPath()
    ctx.arc(600 + dir * 145, 34, 15, 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.beginPath()
  ctx.ellipse(600, TOP + 8, 80, 36, 0, Math.PI, 0)
  ctx.fill()
}

function plate(ctx: Ctx, text: string, cx: number, y: number, tilt: number, frame: Frame) {
  const label = text.trim().toUpperCase()
  if (!label) return
  const font = (size: number) => {
    ctx.font = `900 ${size}px Montserrat, sans-serif`
    return ctx.measureText(label).width
  }
  const max = CELL_W - 70
  let width = font(72)
  if (width > max) width = font(Math.max(24, (72 * max) / width))
  const w = width + 60
  ctx.save()
  ctx.translate(cx, y)
  ctx.rotate(tilt)
  ctx.fillStyle = frame.plate
  ctx.fillRect(-w / 2, -54, w, 108)
  ctx.fillStyle = frame.plateText
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(label, 0, 4)
  ctx.restore()
}

function cardColors(frame: Frame, tint: Design['tint']): CardColors {
  const color = tintColor(tint)
  return {
    tint: color,
    shadow: color === frame.shadow ? frame.shadowAlt : frame.shadow,
    outline: tint === frame.clash ? frame.line : '#111111',
  }
}

/** Hiasan di kepala strip, di sela antarfoto, dan di kaki strip. Selalu di tepi, jauh dari wajah. */
function decorate(ctx: Ctx, deco: DecoId, edge: EdgeId, count: number) {
  drawDeco(ctx, deco, 1088, 84, 150, 0.2)
  drawDeco(ctx, deco, 108, 78, 104, -0.25)
  if (edge !== 'tv') drawDeco(ctx, deco, 600, 70, 92, 0.05)
  for (let i = 1; i < count; i++) {
    const y = TOP + (CARD_H + GAP) * i - GAP / 2
    const right = i % 2 === 0
    drawDeco(ctx, deco, right ? 1128 : 72, y, 128, right ? 0.22 : -0.2)
    drawDeco(ctx, deco, right ? 66 : 1136, y + 14, 78, right ? -0.3 : 0.3)
  }
  const foot = footerTop(count) + 215
  drawDeco(ctx, deco, 104, foot, 118, -0.2)
  drawDeco(ctx, deco, 1096, foot + 4, 96, 0.25)
}

/** Contoh kecil satu bentuk bingkai, untuk tombol pilihan. Hanya foto kiri, supaya tepinya terlihat. */
export function drawCardSample(canvas: HTMLCanvasElement, width: number, edge: EdgeId) {
  canvas.width = canvas.height = width
  const ctx = canvas.getContext('2d')!
  const k = width / 640
  ctx.scale(k, k)
  ctx.fillStyle = '#FFF300'
  ctx.fillRect(0, 0, 640, 640)
  ctx.translate(592, 400)
  const colors = { tint: edge === 'cetak' || edge === 'sobek' ? '#FFFFFF' : '#111111', shadow: '#29A7D8', outline: '#111111' }
  drawCard(ctx, edge, colors, placeholder(ctx), 0)
}

/** Menggambar strip. `width` menentukan ukuran piksel; tata letaknya selalu sama. */
export function drawStrip(
  canvas: HTMLCanvasElement,
  width: number,
  input: StripInput,
  stickerImages?: Map<string, HTMLImageElement>,
) {
  const count = input.photos.length
  const h = stripHeight(count)
  const scale = width / STRIP_W
  canvas.width = width
  canvas.height = Math.round(h * scale)
  const ctx = canvas.getContext('2d')!
  ctx.scale(scale, scale)
  ctx.imageSmoothingQuality = 'high'
  const frame = frameOf(input.frame)

  ctx.save()
  frame.paint(ctx, h)
  ctx.restore()
  ctx.save()
  const colors = cardColors(frame, input.tint)
  if (input.edge === 'tv') antenna(ctx, input.tint === frame.clash ? frame.line : colors.tint)
  ctx.restore()

  input.photos.forEach((photo, i) => {
    ctx.save()
    ctx.translate(STRIP_W / 2, TOP + (CARD_H + GAP) * i + CARD_H / 2)
    ctx.rotate((i % 2 ? 1 : -1) * 0.011)
    const blank = placeholder(ctx)
    const paint: Painter = (role, x, y, w, h) => {
      const img = photo?.[role]
      if (img) ctx.drawImage(cell(img, input.filter, Math.round(w * scale), Math.round(h * scale)), x, y, w, h)
      else blank(role, x, y, w, h)
    }
    drawCard(ctx, input.edge, colors, paint, i)
    ctx.restore()
  })

  decorate(ctx, input.deco, input.edge, count)

  const footer = footerTop(count)
  plate(ctx, input.nameA, MARGIN + CELL_W / 2, footer + 100, -0.03, frame)
  plate(ctx, input.nameB, STRIP_W - MARGIN - CELL_W / 2, footer + 100, 0.03, frame)
  if (input.showDate) {
    const text = formatDate(input.date)
    ctx.font = '800 46px Montserrat, sans-serif'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    if (frame.dateBack) {
      const w = ctx.measureText(text).width + 48
      ctx.fillStyle = frame.dateBack
      ctx.fillRect(STRIP_W / 2 - w / 2, footer + 188, w, 70)
    }
    ctx.fillStyle = frame.dateText
    ctx.fillText(text, STRIP_W / 2, footer + 225)
  }

  for (const s of input.stickers ?? []) {
    const img = stickerImages?.get(s.kind)
    if (!img) continue
    ctx.save()
    ctx.translate(s.x, s.y)
    ctx.rotate((s.rot * Math.PI) / 180)
    ctx.drawImage(img, -s.size / 2, -s.size / 2, s.size, s.size)
    ctx.restore()
  }
}

export const fontsReady = () =>
  Promise.all([document.fonts.load('900 60px Montserrat'), document.fonts.load('800 40px Montserrat')]).catch(() => [])

export async function exportPng(input: StripInput): Promise<Blob> {
  await fontsReady()
  const kinds = [...new Set((input.stickers ?? []).map((s) => s.kind))]
  const images = new Map(await Promise.all(kinds.map(async (k) => [k, await stickerImage(k)] as const)))
  const canvas = document.createElement('canvas')
  drawStrip(canvas, EXPORT_W, input, images)
  const blob = await new Promise<Blob | null>((ok) => canvas.toBlob(ok, 'image/png'))
  canvas.width = canvas.height = 0 // Safari iOS menahan memori canvas
  if (!blob) throw new Error('PNG gagal dibuat')
  return blob
}
