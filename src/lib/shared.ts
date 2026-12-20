import { now } from './clock'
import type { Entry, Role } from './types'

export type Phase = 'lobby' | 'setup' | 'session' | 'result'
/** Latar strip. */
export const FRAME_IDS = ['kuning', 'biru', 'hitam', 'hujan', 'blok'] as const
export type FrameId = (typeof FRAME_IDS)[number]
/** Bentuk bingkai foto. */
export const EDGE_IDS = ['tv', 'cetak', 'film', 'sobek', 'bulat'] as const
export type EdgeId = (typeof EDGE_IDS)[number]
/** Warna bingkai foto. */
export const TINT_IDS = ['hitam', 'putih', 'kuning', 'cyan', 'biru'] as const
export type TintId = (typeof TINT_IDS)[number]
/** Elemen hiasan di sekitar foto. */
export const DECO_IDS = ['bunga', 'bintang', 'kilau', 'petir', 'hati', 'tanpa'] as const
export type DecoId = (typeof DECO_IDS)[number]

export interface Design {
  frame: FrameId
  edge: EdgeId
  tint: TintId
  deco: DecoId
}

export const FILTER_IDS = ['asli', 'bw', 'sepia', 'hangat', 'dingin', 'tv'] as const
export type FilterId = (typeof FILTER_IDS)[number]
export const STICKER_IDS = [
  'bintang', 'hati', 'bunga', 'petir', 'awan', 'payung', 'kacamata', 'tv', 'kilau', 'panah',
] as const
export type StickerId = (typeof STICKER_IDS)[number]

/** Posisi dalam satuan strip (lebar 1200). */
export interface Sticker {
  id: string
  kind: StickerId
  x: number
  y: number
  size: number
  rot: number
}

export interface Shared extends Design {
  phase: Phase
  count: 3 | 4
  filter: FilterId
  nameA: string
  nameB: string
  date: string
  showDate: boolean
  camA: boolean
  camB: boolean
  /** Nomor foto yang sedang diulang, atau null. */
  retake: number | null
  slots: (string | null)[]
  stickers: Sticker[]
}

export const MAX_STICKERS = 24
export const MAX_NAME = 16
const PHASES: Phase[] = ['lobby', 'setup', 'session', 'result']
const ENTRY_KEY = /^(phase|count|frame|edge|tint|deco|filter|nameA|nameB|date|showDate|camA|camB|retake|slot[0-3]|st:[a-z0-9]{1,20})$/

export function todayIso() {
  const d = new Date()
  const p = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
}

/**
 * Keadaan bersama kedua layar. Tiap kunci menyimpan nomor urut; nomor terbesar menang,
 * dan bila seri, sisi A menang. Kedua sisi selalu berakhir sama walau perubahan
 * terjadi bersamaan atau sambungan sempat putus.
 */
export class SharedState {
  entries: Record<string, Entry> = {}
  private counter = 0

  constructor(private readonly role: Role) {}

  set(changes: Record<string, unknown>) {
    const out: Record<string, Entry> = {}
    this.counter++
    for (const [key, v] of Object.entries(changes)) {
      out[key] = { v, c: this.counter, by: this.role }
    }
    Object.assign(this.entries, out)
    return out
  }

  /** Mengembalikan true bila ada yang berubah. */
  merge(incoming: Record<string, Entry>) {
    let changed = false
    for (const [key, e] of Object.entries(incoming ?? {})) {
      if (!ENTRY_KEY.test(key) || !e || !Number.isSafeInteger(e.c)) continue
      this.counter = Math.max(this.counter, e.c)
      const cur = this.entries[key]
      if (!cur || e.c > cur.c || (e.c === cur.c && e.by === 'A' && cur.by === 'B')) {
        this.entries[key] = { v: e.v, c: e.c, by: e.by === 'A' ? 'A' : 'B' }
        changed = true
      }
    }
    return changed
  }

  /** Isi dari pasangan diperiksa di sini, jadi nilai aneh jatuh ke bawaan. */
  read(): Shared {
    const raw = (key: string) => this.entries[key]?.v
    const oneOf = <T>(key: string, allowed: readonly T[], fallback: T) =>
      allowed.includes(raw(key) as T) ? (raw(key) as T) : fallback
    const text = (key: string, max: number, fallback = '') => {
      const v = raw(key)
      return typeof v === 'string' ? v.slice(0, max) : fallback
    }
    const date = text('date', 10, todayIso())
    const count = oneOf<3 | 4>('count', [3, 4], 4)
    const retake = raw('retake')
    return {
      phase: oneOf('phase', PHASES, 'lobby'),
      count,
      frame: oneOf('frame', FRAME_IDS, 'kuning'),
      edge: oneOf('edge', EDGE_IDS, 'tv'),
      tint: oneOf('tint', TINT_IDS, 'hitam'),
      deco: oneOf('deco', DECO_IDS, 'bunga'),
      filter: oneOf('filter', FILTER_IDS, 'asli'),
      nameA: text('nameA', MAX_NAME),
      nameB: text('nameB', MAX_NAME),
      date: /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : todayIso(),
      showDate: raw('showDate') !== false,
      camA: raw('camA') === true,
      camB: raw('camB') === true,
      retake: typeof retake === 'number' && retake >= 0 && retake < count ? retake : null,
      slots: Array.from({ length: count }, (_, i) => text(`slot${i}`, 40) || null),
      stickers: this.readStickers(),
    }
  }

  private readStickers() {
    const list: (Sticker & { c: number })[] = []
    for (const [key, e] of Object.entries(this.entries)) {
      if (!key.startsWith('st:') || !e.v || typeof e.v !== 'object') continue
      const s = e.v as Partial<Sticker>
      if (!STICKER_IDS.includes(s.kind as StickerId)) continue
      const num = (v: unknown, min: number, max: number, d: number) =>
        typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : d
      list.push({
        id: key.slice(3),
        kind: s.kind as StickerId,
        x: num(s.x, 0, 1200, 600),
        y: num(s.y, 0, 6000, 600),
        size: num(s.size, 80, 700, 240),
        rot: num(s.rot, -360, 360, 0),
        c: e.c,
      })
    }
    // Urutan tetap (menurut id) supaya tumpukan stiker sama di kedua layar.
    return list.sort((a, b) => (a.id < b.id ? -1 : 1)).slice(0, MAX_STICKERS).map(({ c: _c, ...s }) => s)
  }
}

/** Id stiker berawalan waktu supaya yang baru selalu di atas. */
export const stickerId = () =>
  Math.floor(now()).toString(36) + Math.floor(Math.random() * 1296).toString(36).padStart(2, '0')
