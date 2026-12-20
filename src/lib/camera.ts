export type CameraError = 'denied' | 'in-use' | 'none' | 'unsupported' | 'stopped' | 'unknown'

export class CameraFailure extends Error {
  constructor(readonly reason: CameraError) {
    super(reason)
  }
}

function reasonOf(err: unknown): CameraError {
  const name = err instanceof Error || err instanceof DOMException ? err.name : ''
  if (name === 'NotAllowedError' || name === 'PermissionDeniedError' || name === 'SecurityError') return 'denied'
  if (name === 'NotReadableError' || name === 'TrackStartError' || name === 'AbortError') return 'in-use'
  if (name === 'NotFoundError' || name === 'DevicesNotFoundError') return 'none'
  return 'unknown'
}

/** Meminta kamera depan pada resolusi setinggi mungkin, lalu turun bila ditolak perangkat. */
export async function openCamera(): Promise<MediaStream> {
  if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) throw new CameraFailure('unsupported')
  const attempts: MediaTrackConstraints[] = [
    { facingMode: 'user', width: { ideal: 1920 }, height: { ideal: 1440 }, frameRate: { ideal: 30 } },
    { facingMode: 'user' },
    {},
  ]
  let last: CameraError = 'unknown'
  for (const video of attempts) {
    try {
      return await navigator.mediaDevices.getUserMedia({ video, audio: false })
    } catch (err) {
      last = reasonOf(err)
      if (last === 'denied' || last === 'none') break
    }
  }
  throw new CameraFailure(last)
}

const JPEG_QUALITY = 0.92

/**
 * Mengambil satu bingkai dari kamera sendiri pada resolusi penuh kamera.
 * Dicerminkan supaya hasilnya sama dengan yang terlihat di layar.
 */
export async function captureFrame(video: HTMLVideoElement): Promise<Blob> {
  const { videoWidth: w, videoHeight: h } = video
  if (!w || !h) throw new Error('kamera belum siap')
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')!
  ctx.translate(w, 0)
  ctx.scale(-1, 1)
  ctx.drawImage(video, 0, 0, w, h)
  const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, 'image/jpeg', JPEG_QUALITY))
  canvas.width = canvas.height = 0 // Safari iOS menahan memori canvas
  if (!blob) throw new Error('gagal menyimpan bingkai')
  return blob
}
