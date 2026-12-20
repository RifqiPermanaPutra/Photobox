import type { ReactNode } from 'react'
import { booth, useBooth } from '../lib/booth'
import { CAMERA_TEXT } from '../lib/text'
import type { Role } from '../lib/types'
import { Tv } from './Tv'
import { Btn } from './ui'

/** Dua kamera berdampingan. Pembuat ruang selalu di kiri, sama dengan di strip. */
export function Pair({ filter, scanlines, children }: { filter?: string; scanlines?: boolean; children?: ReactNode }) {
  const { role, localStream, remoteStream, link } = useBooth()
  const side = (r: Role) =>
    r === role ? (
      <Tv key={r} label="Kamu" stream={localStream} videoRef={booth.setCaptureVideo} filter={filter} scanlines={scanlines} />
    ) : (
      <Tv
        key={r}
        label="Pasangan"
        stream={link === 'connected' ? remoteStream : null}
        filter={filter}
        scanlines={scanlines}
      />
    )
  return (
    <div className="pair">
      {side('A')}
      {side('B')}
      {children}
    </div>
  )
}

export function CameraNotice() {
  const { camera, shared, role, link } = useBooth()
  if (camera === 'asking') return <p className="note">Izinkan kamera saat browser bertanya.</p>
  if (camera === 'on') {
    const partnerCam = role === 'A' ? shared.camB : shared.camA
    if (link === 'connected' && !partnerCam) return <p className="note">Kamera pasangan belum aktif.</p>
    return null
  }
  if (camera === 'off') return null
  const { title, detail } = CAMERA_TEXT[camera]
  return (
    <div className="alert" role="alert" data-testid="camera-error">
      <strong>{title}</strong>
      <p>{detail}</p>
      <Btn variant="dark" small onClick={() => void booth.startCamera()}>
        Coba lagi
      </Btn>
    </div>
  )
}
