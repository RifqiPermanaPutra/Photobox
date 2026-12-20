import { booth, useBooth } from '../lib/booth'
import { LINK_TEXT } from '../lib/text'

export function StatusPill() {
  const { link } = useBooth()
  const { label, tone } = LINK_TEXT[link]
  return (
    <p className="pill" data-tone={tone} data-testid="status" role="status">
      <span className="pill-dot" aria-hidden="true" />
      {label}
    </p>
  )
}

/** Baris atas di dalam ruang: kode, status, dan tombol keluar. */
export function TopBar() {
  const { code } = useBooth()
  const leave = () => {
    if (confirm('Keluar dari ruang? Foto yang belum diunduh akan hilang.')) booth.leave()
  }
  return (
    <header className="topbar">
      <span className="topbar-code">{code}</span>
      <StatusPill />
      <button type="button" className="topbar-leave" onClick={leave}>
        Keluar
      </button>
    </header>
  )
}

export function LinkNotice() {
  const { link } = useBooth()
  const { tone, label, detail } = LINK_TEXT[link]
  if (tone !== 'bad' || !detail) return null
  return (
    <div className="alert" role="alert">
      <strong>{label}</strong>
      <p>{detail}</p>
    </div>
  )
}
