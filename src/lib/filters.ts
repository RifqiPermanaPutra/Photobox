import type { FilterId } from './shared'

type Step = ['grayscale' | 'sepia' | 'saturate' | 'contrast' | 'brightness', number]

interface Filter {
  id: FilterId
  label: string
  steps: Step[]
  scanlines?: boolean
}

export const FILTERS: Filter[] = [
  { id: 'asli', label: 'Asli', steps: [] },
  { id: 'bw', label: 'Hitam putih', steps: [['grayscale', 1], ['contrast', 1.15]] },
  { id: 'sepia', label: 'Sepia', steps: [['sepia', 0.75], ['contrast', 1.05]] },
  { id: 'hangat', label: 'Hangat', steps: [['sepia', 0.28], ['saturate', 1.35], ['brightness', 1.04]] },
  { id: 'dingin', label: 'Dingin', steps: [['saturate', 0.75], ['contrast', 1.08], ['brightness', 1.06]] },
  { id: 'tv', label: 'TV lama', steps: [['saturate', 1.5], ['contrast', 1.25], ['brightness', 0.95]], scanlines: true },
]

export const filterOf = (id: FilterId) => FILTERS.find((f) => f.id === id) ?? FILTERS[0]

/** Untuk pratinjau video. */
export const cssFilter = (id: FilterId) =>
  filterOf(id).steps.map(([fn, v]) => `${fn}(${v})`).join(' ') || undefined

/** Matriks 3x4 (baris: r g b + geser) sesuai definisi filter CSS. */
type Matrix = number[]

function matrixOf([fn, v]: Step): Matrix {
  switch (fn) {
    case 'brightness':
      return [v, 0, 0, 0, 0, v, 0, 0, 0, 0, v, 0]
    case 'contrast': {
      const o = 127.5 * (1 - v)
      return [v, 0, 0, o, 0, v, 0, o, 0, 0, v, o]
    }
    case 'grayscale':
    case 'saturate': {
      const s = fn === 'grayscale' ? 1 - Math.min(1, v) : v
      const [r, g, b] = [0.2126 * (1 - s), 0.7152 * (1 - s), 0.0722 * (1 - s)]
      return [r + s, g, b, 0, r, g + s, b, 0, r, g, b + s, 0]
    }
    case 'sepia': {
      const k = 1 - Math.min(1, v)
      return [
        0.393 + 0.607 * k, 0.769 - 0.769 * k, 0.189 - 0.189 * k, 0,
        0.349 - 0.349 * k, 0.686 + 0.314 * k, 0.168 - 0.168 * k, 0,
        0.272 - 0.272 * k, 0.534 - 0.534 * k, 0.131 + 0.869 * k, 0,
      ]
    }
  }
}

/**
 * Menerapkan filter ke piksel canvas. Tidak memakai ctx.filter karena Safari belum
 * mengaktifkannya; hasilnya sama dengan filter CSS di pratinjau.
 */
export function applyFilter(ctx: CanvasRenderingContext2D, w: number, h: number, id: FilterId) {
  const { steps } = filterOf(id)
  if (!steps.length) return
  const image = ctx.getImageData(0, 0, w, h)
  const d = image.data // Uint8ClampedArray: pembatasan 0-255 tiap langkah otomatis, seperti CSS
  for (const step of steps) {
    const m = matrixOf(step)
    for (let i = 0; i < d.length; i += 4) {
      const r = d[i], g = d[i + 1], b = d[i + 2]
      d[i] = m[0] * r + m[1] * g + m[2] * b + m[3]
      d[i + 1] = m[4] * r + m[5] * g + m[6] * b + m[7]
      d[i + 2] = m[8] * r + m[9] * g + m[10] * b + m[11]
    }
  }
  ctx.putImageData(image, 0, 0)
}
