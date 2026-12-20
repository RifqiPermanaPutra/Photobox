import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { FilterChoices } from '../components/Choice'
import { DesignPicker } from '../components/DesignPicker'
import { LinkNotice, TopBar } from '../components/Status'
import { StickerLayer, StickerTray } from '../components/Stickers'
import { Btn, Heading, Privacy } from '../components/ui'
import { booth, useBooth } from '../lib/booth'
import { MAX_NAME } from '../lib/shared'
import { drawStrip, exportPng, fontsReady, type StripInput } from '../lib/strip'
import { usePhotoImages } from '../lib/usePhotoImages'

const PREVIEW_W = 900

function save(blob: Blob, name: string) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = name
  document.body.append(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(a.href), 60_000)
}

export function Result() {
  const { shared, link } = useBooth()
  const { frame, edge, tint, deco, filter, nameA, nameB, date, showDate, stickers } = shared
  const images = usePhotoImages()
  const canvas = useRef<HTMLCanvasElement>(null)
  const strip = useRef<HTMLDivElement>(null)
  const [selected, setSelected] = useState<string | null>(null)
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)

  const complete = images.length === shared.count && images.every((p) => p?.A && p.B)
  const base = useMemo<StripInput>(
    () => ({ frame, edge, tint, deco, filter, nameA, nameB, date, showDate, photos: images }),
    [frame, edge, tint, deco, filter, nameA, nameB, date, showDate, images],
  )

  useEffect(() => {
    let alive = true
    void fontsReady().then(() => {
      if (alive && canvas.current) drawStrip(canvas.current, PREVIEW_W, base)
    })
    return () => {
      alive = false
    }
  }, [base])

  // Safari hanya mengizinkan berbagi tepat setelah ketukan, jadi PNG disiapkan lebih dulu
  // begitu pengguna berhenti mengubah strip.
  const stickerKey = JSON.stringify(stickers)
  const input = useMemo<StripInput>(() => ({ ...base, stickers: JSON.parse(stickerKey) }), [base, stickerKey])
  const ready = useRef<{ input: StripInput; png: Promise<Blob> } | null>(null)
  const getPng = useCallback(() => {
    if (ready.current?.input !== input) ready.current = { input, png: exportPng(input) }
    return ready.current.png
  }, [input])
  useEffect(() => {
    if (!complete) return
    const t = setTimeout(() => void getPng().catch(() => undefined), 1200)
    return () => clearTimeout(t)
  }, [complete, getPng])

  const fileName = `photobox-${date}.png`
  const run = async (job: (png: Blob) => Promise<void> | void) => {
    setBusy(true)
    setMessage('')
    try {
      await job(await getPng())
    } catch {
      ready.current = null
      setMessage('PNG gagal dibuat. Coba lagi.')
    } finally {
      setBusy(false)
    }
  }

  const download = () =>
    run((png) => {
      save(png, fileName)
      setMessage('PNG diunduh.')
    })

  const share = () =>
    run(async (png) => {
      const files = [new File([png], fileName, { type: 'image/png' })]
      if (!navigator.canShare?.({ files })) {
        setMessage('Browser ini tidak bisa membagikan gambar. Unduh PNG lalu kirim dari galeri.')
        return
      }
      try {
        await navigator.share({ files })
      } catch (err) {
        const name = err instanceof DOMException ? err.name : ''
        if (name === 'AbortError') return
        setMessage(
          name === 'NotAllowedError'
            ? 'Gambar sudah siap. Tekan Bagikan sekali lagi.'
            : 'Tidak bisa membagikan. Unduh PNG lalu kirim dari galeri.',
        )
      }
    })

  return (
    <>
      <TopBar />
      <main className="page result" data-testid="result">
        <div className="result-strip">
          <Heading lines={['Hasil']} />
          <div className="strip" ref={strip}>
            <canvas ref={canvas} role="img" aria-label={`Photo strip berisi ${shared.count} foto`} data-testid="strip" />
            <StickerLayer selected={selected} onSelect={setSelected} />
          </div>
          <StickerTray strip={strip} selected={selected} onSelect={setSelected} />
        </div>

        <div className="result-side">
          <LinkNotice />
          <div className="actions">
            {!complete && <p className="note">Sebagian foto belum sampai.</p>}
            <Btn onClick={download} disabled={!complete || busy} data-testid="download">
              Unduh PNG
            </Btn>
            <Btn variant="dark" onClick={share} disabled={!complete || busy} data-testid="share">
              Bagikan
            </Btn>
            <p className="note" role="status" data-testid="message">
              {message}
            </p>
          </div>

          <fieldset>
            <legend>Nama dan tanggal</legend>
            <div className="names">
              <label>
                <span>Nama kiri</span>
                <input
                  className="input"
                  value={nameA}
                  maxLength={MAX_NAME}
                  autoComplete="off"
                  onChange={(e) => booth.update({ nameA: e.target.value })}
                  data-testid="name-a"
                />
              </label>
              <label>
                <span>Nama kanan</span>
                <input
                  className="input"
                  value={nameB}
                  maxLength={MAX_NAME}
                  autoComplete="off"
                  onChange={(e) => booth.update({ nameB: e.target.value })}
                  data-testid="name-b"
                />
              </label>
              <label>
                <span>Tanggal</span>
                <input
                  type="date"
                  className="input"
                  value={date}
                  onChange={(e) => e.target.value && booth.update({ date: e.target.value })}
                />
              </label>
              <label className="check">
                <input
                  type="checkbox"
                  checked={showDate}
                  onChange={(e) => booth.update({ showDate: e.target.checked })}
                />
                <span>Tampilkan tanggal</span>
              </label>
            </div>
          </fieldset>

          <fieldset>
            <legend>Ulangi satu foto</legend>
            <div className="retakes">
              {images.map((pair, i) => (
                <button
                  key={i}
                  type="button"
                  className="retake"
                  disabled={link !== 'connected'}
                  onClick={() => booth.update({ phase: 'session', retake: i })}
                  data-testid={`retake-${i + 1}`}
                >
                  <span className="retake-photos">
                    {pair?.A && <img src={pair.A.src} alt="" />}
                    {pair?.B && <img src={pair.B.src} alt="" />}
                  </span>
                  Ulangi {i + 1}
                </button>
              ))}
            </div>
          </fieldset>

          <DesignPicker />
          <FilterChoices />

          <Btn
            variant="plain"
            small
            disabled={link !== 'connected'}
            onClick={() => {
              if (confirm('Semua foto di strip ini akan dihapus. Lanjut?')) booth.restart()
            }}
          >
            Sesi baru
          </Btn>
          <Privacy />
        </div>
      </main>
    </>
  )
}
