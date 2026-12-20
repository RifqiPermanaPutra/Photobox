import { useRef, type KeyboardEvent, type PointerEvent, type RefObject } from 'react'
import { booth, useBooth } from '../lib/booth'
import { STRIP_W } from '../lib/frames'
import { STICKER_IDS, type Sticker, type StickerId } from '../lib/shared'
import { stickerLabel, stickerUrl } from '../lib/stickers'
import { stripHeight } from '../lib/strip'

const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v))

interface LayerProps {
  selected: string | null
  onSelect: (id: string | null) => void
}

/** Stiker di atas pratinjau. Bisa digeser dengan jari, tetikus, atau tombol panah. */
export function StickerLayer({ selected, onSelect }: LayerProps) {
  const { stickers, count } = useBooth().shared
  const layer = useRef<HTMLDivElement>(null)
  const drag = useRef<{ id: string; dx: number; dy: number; last: number } | null>(null)
  const height = stripHeight(count)

  const toStrip = (e: PointerEvent) => {
    const box = layer.current!.getBoundingClientRect()
    const unit = STRIP_W / box.width
    return { x: (e.clientX - box.left) * unit, y: (e.clientY - box.top) * unit }
  }
  const move = (s: Sticker, x: number, y: number) =>
    booth.changeSticker({ ...s, x: Math.round(clamp(x, 0, STRIP_W)), y: Math.round(clamp(y, 0, height)) })

  const onDown = (e: PointerEvent<HTMLButtonElement>, s: Sticker) => {
    e.currentTarget.setPointerCapture(e.pointerId)
    const p = toStrip(e)
    drag.current = { id: s.id, dx: s.x - p.x, dy: s.y - p.y, last: 0 }
    onSelect(s.id)
  }
  const onMove = (e: PointerEvent<HTMLButtonElement>, s: Sticker, final = false) => {
    const d = drag.current
    if (d?.id !== s.id) return
    // Batasi laju kirim ke pasangan; posisi terakhir selalu terkirim saat dilepas.
    if (!final && e.timeStamp - d.last < 30) return
    d.last = e.timeStamp
    const p = toStrip(e)
    move(s, p.x + d.dx, p.y + d.dy)
    if (final) drag.current = null
  }
  const onKey = (e: KeyboardEvent, s: Sticker) => {
    const step = { ArrowLeft: [-20, 0], ArrowRight: [20, 0], ArrowUp: [0, -20], ArrowDown: [0, 20] }[e.key]
    if (step) {
      e.preventDefault()
      move(s, s.x + step[0], s.y + step[1])
    } else if (e.key === 'Delete' || e.key === 'Backspace') booth.removeSticker(s.id)
  }

  return (
    <div className="sticker-layer" ref={layer} onPointerDown={(e) => e.target === e.currentTarget && onSelect(null)}>
      {stickers.map((s) => (
        <button
          key={s.id}
          type="button"
          className="sticker"
          data-selected={s.id === selected}
          data-testid="sticker"
          aria-label={`Stiker ${stickerLabel(s.kind)}. Geser dengan tombol panah.`}
          style={{
            left: `${(s.x / STRIP_W) * 100}%`,
            top: `${(s.y / height) * 100}%`,
            width: `${(s.size / STRIP_W) * 100}%`,
            transform: `translate(-50%, -50%) rotate(${s.rot}deg)`,
          }}
          onPointerDown={(e) => onDown(e, s)}
          onPointerMove={(e) => onMove(e, s)}
          onPointerUp={(e) => onMove(e, s, true)}
          onPointerCancel={() => (drag.current = null)}
          onFocus={() => onSelect(s.id)}
          onKeyDown={(e) => onKey(e, s)}
        >
          <img src={stickerUrl(s.kind)} alt="" draggable={false} />
        </button>
      ))}
    </div>
  )
}

/** Laci stiker. Menempel di bawah layar HP selama strip terlihat. */
export function StickerTray({ strip, selected, onSelect }: LayerProps & { strip: RefObject<HTMLDivElement | null> }) {
  const { stickers, count } = useBooth().shared
  const active = stickers.find((s) => s.id === selected)

  const add = (kind: StickerId) => {
    const box = strip.current!.getBoundingClientRect()
    const unit = STRIP_W / box.width
    // Taruh di tengah bagian strip yang sedang terlihat.
    const top = Math.max(box.top, 0)
    const bottom = Math.min(box.bottom, window.innerHeight - 120)
    const y = clamp(((top + bottom) / 2 - box.top) * unit, 150, stripHeight(count) - 150)
    onSelect(booth.addSticker(kind, STRIP_W / 2 + Math.round(Math.random() * 240 - 120), Math.round(y)))
  }
  const change = (part: Partial<Sticker>) => active && booth.changeSticker({ ...active, ...part })

  return (
    <div className="tray" role="group" aria-label="Stiker">
      {active ? (
        <div className="tray-tools">
          <button type="button" onClick={() => change({ size: Math.max(80, active.size / 1.2) })}>
            Kecilkan
          </button>
          <button type="button" onClick={() => change({ size: Math.min(700, active.size * 1.2) })}>
            Besarkan
          </button>
          <button type="button" onClick={() => change({ rot: (active.rot + 15) % 360 })}>
            Putar
          </button>
          <button
            type="button"
            onClick={() => {
              booth.removeSticker(active.id)
              onSelect(null)
            }}
          >
            Hapus
          </button>
          <button type="button" className="tray-done" onClick={() => onSelect(null)}>
            Selesai
          </button>
        </div>
      ) : (
        <div className="tray-list">
          {STICKER_IDS.map((kind) => (
            <button key={kind} type="button" onClick={() => add(kind)} aria-label={`Tambah stiker ${stickerLabel(kind)}`}>
              <img src={stickerUrl(kind)} alt="" />
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
