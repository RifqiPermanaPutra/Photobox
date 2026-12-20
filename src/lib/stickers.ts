import type { StickerId } from './shared'
import { loadImage } from './image'
import { SHAPES } from './shapes'

const INK = 'stroke="#111" stroke-width="5" stroke-linejoin="round" stroke-linecap="round"'

const PETALS = Array.from(
  { length: 8 },
  (_, i) => `<ellipse cx="60" cy="28" rx="11" ry="20" transform="rotate(${i * 45} 60 60)"/>`,
).join('')

const DROPS = '<path d="M38 88l-6 18M62 88l-6 18M86 88l-6 18"'

/** Semua digambar sendiri pada kotak 120x120. */
const ART: Record<StickerId, { label: string; svg: string }> = {
  bintang: {
    label: 'Bintang',
    svg: `<path d="${SHAPES.bintang}" fill="#FFF300" ${INK}/>`,
  },
  hati: {
    label: 'Hati',
    svg: `<path d="${SHAPES.hati}" fill="#FFF300" ${INK}/><path d="M30 42c2-8 9-11 15-9" fill="none" stroke="#fff" stroke-width="6" stroke-linecap="round"/>`,
  },
  bunga: {
    label: 'Bunga',
    svg: `<g fill="#fff" ${INK}>${PETALS}</g><g fill="#fff">${PETALS}</g><circle cx="60" cy="60" r="13" fill="#FFF300" ${INK}/>`,
  },
  petir: { label: 'Petir', svg: `<path d="${SHAPES.petir}" fill="#00DEFF" ${INK}/>` },
  awan: {
    label: 'Awan hujan',
    svg: `<path d="${SHAPES.awan}" fill="#fff" ${INK}/>${DROPS} stroke="#111" stroke-width="13" stroke-linecap="round"/>${DROPS} stroke="#29A7D8" stroke-width="6" stroke-linecap="round"/>`,
  },
  payung: {
    label: 'Payung',
    svg: `<path d="M60 56v40a11 11 0 01-22 0" fill="none" stroke="#111" stroke-width="9" stroke-linecap="round"/><path d="M60 14v-5" ${INK}/><path d="M10 62a50 48 0 01100 0c-9-9-24-9-33 0-9-9-25-9-34 0-9-9-24-9-33 0z" fill="#29A7D8" ${INK}/><path d="M43 62c0-24 7-40 17-48 10 8 17 24 17 48-9-9-25-9-34 0z" fill="#FFF300" ${INK}/>`,
  },
  kacamata: {
    label: 'Kacamata',
    svg: `<path d="M52 54q8-7 16 0M10 46l-6 4M110 46l6 4" fill="none" stroke="#111" stroke-width="7" stroke-linecap="round"/><rect x="9" y="38" width="44" height="38" rx="10" fill="#FFF300" fill-opacity=".55" stroke="#111" stroke-width="8"/><rect x="67" y="38" width="44" height="38" rx="10" fill="#FFF300" fill-opacity=".55" stroke="#111" stroke-width="8"/><path d="M20 62l12-13M78 62l12-13" stroke="#fff" stroke-width="5" stroke-linecap="round"/>`,
  },
  tv: {
    label: 'TV',
    svg: `<path d="M60 34L42 10M60 34l20-24" ${INK}/><path d="M34 96l-5 14M86 96l5 14" stroke="#111" stroke-width="8" stroke-linecap="round"/><rect x="10" y="32" width="100" height="66" rx="14" fill="#FFF300" ${INK}/><rect x="20" y="42" width="60" height="46" rx="8" fill="#00DEFF" ${INK}/><path d="M25 54h50M25 65h50M25 76h50" stroke="#fff" stroke-width="3" opacity=".8"/><circle cx="95" cy="54" r="6" fill="#111"/><circle cx="95" cy="74" r="6" fill="#111"/>`,
  },
  kilau: {
    label: 'Kilau',
    svg: `<path d="M50 14c4 30 10 38 40 44-30 6-36 14-40 44-4-30-10-38-40-44 30-6 36-14 40-44z" fill="#fff" ${INK}/><path d="M92 10c2 13 5 17 18 20-13 3-16 7-18 20-2-13-5-17-18-20 13-3 16-7 18-20z" fill="#00DEFF" ${INK}/>`,
  },
  panah: {
    label: 'Panah',
    svg: `<path d="M8 46h58V22l46 38-46 38V74H8z" fill="#FFF300" ${INK}/>`,
  },
}

const wrap = (body: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="480" height="480" viewBox="0 0 120 120">${body}</svg>`

export const stickerUrl = (kind: StickerId) => `data:image/svg+xml,${encodeURIComponent(wrap(ART[kind].svg))}`
export const stickerLabel = (kind: StickerId) => ART[kind].label
export const stickerImage = (kind: StickerId) => loadImage(stickerUrl(kind))
