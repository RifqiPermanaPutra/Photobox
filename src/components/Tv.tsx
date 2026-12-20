import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Static } from './Static'

interface TvProps {
  label: string
  stream: MediaStream | null
  /** Dipanggil dengan elemen video, untuk pengambilan foto. */
  videoRef?: (el: HTMLVideoElement | null) => void
  filter?: string
  scanlines?: boolean
  children?: ReactNode
}

/** Bingkai TV lama. Tanpa gambar, layarnya menampilkan semut. */
export function Tv({ label, stream, videoRef, filter, scanlines, children }: TvProps) {
  const ref = useRef<HTMLVideoElement>(null)
  const [playing, setPlaying] = useState(false)

  useEffect(() => {
    const video = ref.current
    if (!video) return
    // React tidak menulis atribut muted ke DOM, padahal iOS memerlukannya untuk putar otomatis.
    video.muted = true
    video.setAttribute('muted', '')
    video.srcObject = stream
    setPlaying(false)
    if (!stream) return
    const play = () => void video.play().catch(() => undefined)
    play()
    // Semut TV bertahan sampai bingkai pertama benar-benar tergambar.
    let frame = 0
    const onPlaying = () => {
      if (!('requestVideoFrameCallback' in video)) setPlaying(true)
      else frame = video.requestVideoFrameCallback(() => setPlaying(true))
    }
    const onVisible = () => document.visibilityState === 'visible' && play()
    video.addEventListener('playing', onPlaying)
    video.addEventListener('loadedmetadata', play)
    document.addEventListener('visibilitychange', onVisible)
    // Mode hemat daya di iOS menahan putar otomatis sampai layar disentuh.
    document.addEventListener('pointerup', play)
    return () => {
      if (frame) video.cancelVideoFrameCallback(frame)
      video.removeEventListener('playing', onPlaying)
      video.removeEventListener('loadedmetadata', play)
      document.removeEventListener('visibilitychange', onVisible)
      document.removeEventListener('pointerup', play)
    }
  }, [stream])

  useEffect(() => {
    videoRef?.(ref.current)
    return () => videoRef?.(null)
  }, [videoRef])

  const live = !!stream && playing
  return (
    <figure className="tv" data-live={live}>
      <div className="tv-antenna" aria-hidden="true" />
      <div className="tv-case">
        <div className="tv-screen">
          <video ref={ref} playsInline muted autoPlay disablePictureInPicture style={{ filter }} />
          {!live && <Static />}
          {live && scanlines && <div className="tv-lines" />}
          {children}
        </div>
        <figcaption className="tv-label">
          <span className="tv-name">{label}</span>
          <span className="tv-knobs" aria-hidden="true" />
        </figcaption>
      </div>
    </figure>
  )
}
