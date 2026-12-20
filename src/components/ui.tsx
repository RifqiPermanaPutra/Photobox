import type { ButtonHTMLAttributes, ReactNode } from 'react'

const cx = (...parts: (string | false | undefined)[]) => parts.filter(Boolean).join(' ')

interface BtnProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'main' | 'dark' | 'plain'
  small?: boolean
}

export function Btn({ variant = 'main', small, className, ...rest }: BtnProps) {
  return <button type="button" className={cx('btn', `btn-${variant}`, small && 'btn-small', className)} {...rest} />
}

/** Judul di atas blok hitam. Lebar blok mengikuti panjang tiap baris. */
export function Heading({ lines, glitch, as: Tag = 'h1' }: { lines: string[]; glitch?: boolean; as?: 'h1' | 'h2' }) {
  return (
    <Tag className={cx('heading', Tag === 'h1' ? 'heading-1' : 'heading-2')}>
      {lines.map((line) => (
        <span key={line} className="heading-line">
          <span className="heading-text">
            {glitch ? (
              <span className="glitch" data-text={line}>
                {line}
              </span>
            ) : (
              line
            )}
          </span>
        </span>
      ))}
    </Tag>
  )
}

export function Panel({ children, tilt, className }: { children: ReactNode; tilt?: 'left' | 'right'; className?: string }) {
  return (
    <section className={cx('panel', tilt && `panel-${tilt}`, className)}>
      <div className="panel-body">{children}</div>
    </section>
  )
}

export function Privacy() {
  return (
    <p className="privacy">
      Foto tidak disimpan di server. Foto dikirim langsung antara kedua perangkat dan hilang saat halaman ditutup.
    </p>
  )
}
