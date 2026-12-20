import { useEffect, useRef, type ReactNode } from 'react'
import { booth, useBooth } from '../lib/booth'
import { DECOS, drawDeco, EDGES, PRESETS, TINTS } from '../lib/design'
import { FRAMES } from '../lib/frames'
import type { Design } from '../lib/shared'
import { drawCardSample, drawStrip, fontsReady, type PhotoSource } from '../lib/strip'
import { usePhotoImages } from '../lib/usePhotoImages'
import { Choice } from './Choice'

type Draw = (canvas: HTMLCanvasElement) => void

function Sketch({ draw, className }: { draw: Draw; className: string }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    if (ref.current) draw(ref.current)
  }, [draw])
  return <canvas ref={ref} className={className} aria-hidden="true" />
}

const blank = { filter: 'asli', nameA: '', nameB: '', date: '', showDate: false } as const

// Gambar contoh tidak berubah, jadi fungsinya dibuat sekali di luar komponen.
const presetDraw = PRESETS.map(
  ({ design }): Draw =>
    (canvas) =>
      drawStrip(canvas, 240, { ...blank, ...design, photos: [null, null] }),
)
const frameDraw = FRAMES.map((frame): Draw => (canvas) => {
  canvas.width = canvas.height = 120
  const ctx = canvas.getContext('2d')!
  ctx.scale(0.1, 0.1)
  frame.paint(ctx, 1200)
})
const edgeDraw = EDGES.map(({ id }): Draw => (canvas) => drawCardSample(canvas, 120, id))
const decoDraw = DECOS.map(({ id }): Draw => (canvas) => {
  canvas.width = canvas.height = 120
  const ctx = canvas.getContext('2d')!
  drawDeco(ctx, id, 60, 60, 100, 0)
  if (id === 'tanpa') {
    ctx.lineWidth = 9
    ctx.strokeStyle = '#111111'
    ctx.beginPath()
    ctx.moveTo(26, 94)
    ctx.lineTo(94, 26)
    ctx.stroke()
  }
})

interface SwatchesProps<K extends keyof Design> {
  title: string
  part: K
  items: { id: Design[K]; label: string }[]
  face: (index: number) => ReactNode
}

/** Satu baris pilihan bergambar. Nama yang terpilih tampil di judulnya. */
function Swatches<K extends keyof Design>({ title, part, items, face }: SwatchesProps<K>) {
  const value = useBooth().shared[part]
  return (
    <fieldset className="swatch-set">
      <legend>
        {title}: {items.find((i) => i.id === value)?.label}
      </legend>
      <div className="swatches">
        {items.map((item, i) => (
          <label key={item.id} className="choice swatch" title={item.label}>
            <input
              type="radio"
              name={part}
              aria-label={item.label}
              checked={item.id === value}
              onChange={() => booth.update({ [part]: item.id })}
            />
            <span className="swatch-face">{face(i)}</span>
          </label>
        ))}
      </div>
    </fieldset>
  )
}

/** Strip kecil yang ikut berubah, supaya hasil pilihan terlihat tanpa menggulir. */
function MiniPreview({ images }: { images: PhotoSource[] }) {
  const { frame, edge, tint, deco, filter, nameA, nameB, date, showDate } = useBooth().shared
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    let alive = true
    void fontsReady().then(() => {
      if (alive && ref.current) {
        drawStrip(ref.current, 260, { frame, edge, tint, deco, filter, nameA, nameB, date, showDate, photos: images })
      }
    })
    return () => {
      alive = false
    }
  }, [frame, edge, tint, deco, filter, nameA, nameB, date, showDate, images])
  return <canvas ref={ref} className="mini" role="img" aria-label="Contoh strip" data-testid="mini" />
}

export function DesignPicker() {
  const { shared } = useBooth()
  const images = usePhotoImages()
  const matches = (d: Design) =>
    d.frame === shared.frame && d.edge === shared.edge && d.tint === shared.tint && d.deco === shared.deco

  return (
    <>
      <fieldset>
        <legend>Desain</legend>
        <div className="choices choices-design">
          {PRESETS.map((p, i) => (
            <Choice key={p.id} name="design" checked={matches(p.design)} onPick={() => booth.update({ ...p.design })}>
              <Sketch draw={presetDraw[i]} className="frame-thumb" />
              {p.label}
            </Choice>
          ))}
        </div>
      </fieldset>
      <section className="mix" aria-label="Ubah bagian desain">
        <MiniPreview images={images} />
        <div className="mix-parts">
          <Swatches title="Latar" part="frame" items={FRAMES} face={(i) => <Sketch draw={frameDraw[i]} className="swatch-art" />} />
          <Swatches title="Bingkai" part="edge" items={EDGES} face={(i) => <Sketch draw={edgeDraw[i]} className="swatch-art" />} />
          <Swatches
            title="Warna"
            part="tint"
            items={TINTS}
            face={(i) => <span className="swatch-art" style={{ background: TINTS[i].color }} />}
          />
          <Swatches title="Elemen" part="deco" items={DECOS} face={(i) => <Sketch draw={decoDraw[i]} className="swatch-art" />} />
        </div>
      </section>
    </>
  )
}
