import { SHAPES } from './shapes'
import type { DecoId, Design, EdgeId, TintId } from './shared'

type Ctx = CanvasRenderingContext2D

/** Lima desain siap pakai. Memilih satu mengisi keempat bagiannya sekaligus. */
export const PRESETS: { id: string; label: string; design: Design }[] = [
  { id: 'siaran', label: 'Siaran', design: { frame: 'kuning', edge: 'tv', tint: 'hitam', deco: 'bunga' } },
  { id: 'album', label: 'Album', design: { frame: 'biru', edge: 'cetak', tint: 'putih', deco: 'hati' } },
  { id: 'bioskop', label: 'Bioskop', design: { frame: 'hitam', edge: 'film', tint: 'kuning', deco: 'bintang' } },
  { id: 'hujan', label: 'Hujan', design: { frame: 'hujan', edge: 'bulat', tint: 'cyan', deco: 'petir' } },
  { id: 'kliping', label: 'Kliping', design: { frame: 'blok', edge: 'sobek', tint: 'putih', deco: 'kilau' } },
]

export const EDGES: { id: EdgeId; label: string }[] = [
  { id: 'tv', label: 'TV' },
  { id: 'cetak', label: 'Foto cetak' },
  { id: 'film', label: 'Rol film' },
  { id: 'sobek', label: 'Kertas sobek' },
  { id: 'bulat', label: 'Sudut bulat' },
]

export const TINTS: { id: TintId; label: string; color: string }[] = [
  { id: 'hitam', label: 'Hitam', color: '#111111' },
  { id: 'putih', label: 'Putih', color: '#FFFFFF' },
  { id: 'kuning', label: 'Kuning', color: '#FFF300' },
  { id: 'cyan', label: 'Cyan', color: '#00DEFF' },
  { id: 'biru', label: 'Biru', color: '#29A7D8' },
]

export const DECOS: { id: DecoId; label: string }[] = [
  { id: 'bunga', label: 'Bunga' },
  { id: 'bintang', label: 'Bintang' },
  { id: 'kilau', label: 'Kilau' },
  { id: 'petir', label: 'Petir' },
  { id: 'hati', label: 'Hati' },
  { id: 'tanpa', label: 'Tanpa' },
]

export const tintColor = (id: TintId) => TINTS.find((t) => t.id === id)?.color ?? '#111111'

const DECO_FILL = { bintang: '#FFF300', hati: '#FFF300', petir: '#00DEFF', kilau: '#FFFFFF' }

/** Satu elemen hiasan, berpusat di (x, y). */
export function drawDeco(ctx: Ctx, id: DecoId, x: number, y: number, size: number, turn: number) {
  if (id === 'tanpa') return
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(turn)
  ctx.scale(size / 120, size / 120)
  ctx.strokeStyle = '#111111'
  ctx.lineWidth = 5
  ctx.lineJoin = 'round'
  if (id === 'bunga') {
    // Garis tepi dulu untuk semua kelopak, lalu isinya, supaya garis di tengah hilang.
    ctx.fillStyle = '#FFFFFF'
    for (const pass of ['stroke', 'fill'] as const) {
      for (let i = 0; i < 8; i++) {
        ctx.rotate(Math.PI / 4)
        ctx.beginPath()
        ctx.ellipse(0, -33, 11, 21, 0, 0, Math.PI * 2)
        ctx[pass]()
      }
    }
    ctx.fillStyle = '#FFF300'
    ctx.beginPath()
    ctx.arc(0, 0, 13, 0, Math.PI * 2)
    ctx.fill()
    ctx.stroke()
  } else {
    const path = new Path2D(SHAPES[id])
    ctx.translate(-60, -60)
    ctx.fillStyle = DECO_FILL[id]
    ctx.fill(path)
    ctx.stroke(path)
  }
  ctx.restore()
}
