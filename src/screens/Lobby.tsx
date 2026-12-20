import QRCode from 'qrcode'
import { useEffect, useState } from 'react'
import { CameraNotice, Pair } from '../components/Pair'
import { LinkNotice, TopBar } from '../components/Status'
import { Btn, Heading, Panel, Privacy } from '../components/ui'
import { booth, useBooth } from '../lib/booth'
import { roomUrl } from '../lib/code'
import { LINK_TEXT } from '../lib/text'

async function copy(text: string) {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    const area = document.createElement('textarea')
    area.value = text
    area.style.position = 'fixed'
    document.body.append(area)
    area.select()
    const ok = document.execCommand('copy')
    area.remove()
    return ok
  }
}

function Invite({ code }: { code: string }) {
  const url = roomUrl(code)
  const [qr, setQr] = useState('')
  const [copied, setCopied] = useState<'yes' | 'failed' | null>(null)

  useEffect(() => {
    void QRCode.toString(url, { type: 'svg', margin: 1, color: { dark: '#111111', light: '#ffffff' } }).then(setQr)
  }, [url])
  useEffect(() => {
    if (copied !== 'yes') return
    const t = setTimeout(() => setCopied(null), 2500)
    return () => clearTimeout(t)
  }, [copied])

  return (
    <Panel tilt="right" className="invite">
      <div className="invite-main">
        <p className="field-label">Kode ruang</p>
        <p className="code" data-testid="code">
          {code}
        </p>
        <Btn
          small
          onClick={async () => setCopied((await copy(url)) ? 'yes' : 'failed')}
          data-testid="copy"
        >
          {copied === 'yes' ? 'Tersalin' : 'Salin tautan'}
        </Btn>
        {copied === 'failed' && <p className="field-error">Tidak bisa menyalin. Tautan: {url}</p>}
      </div>
      <div className="qr" role="img" aria-label="Kode QR tautan ruang" dangerouslySetInnerHTML={{ __html: qr }} />
    </Panel>
  )
}

export function Lobby() {
  const { link, role, code } = useBooth()
  const { label, detail, tone } = LINK_TEXT[link]

  if (link === 'full' || link === 'unsupported') {
    return (
      <main className="page narrow" data-testid="blocked">
        <Heading lines={[label]} />
        <p className="lead">{detail}</p>
        <Btn onClick={() => booth.leave()}>Kembali ke beranda</Btn>
      </main>
    )
  }

  return (
    <>
      <TopBar />
      <main className="page lobby">
        <Heading lines={['Ruang tunggu']} />
        {role === 'A' && link !== 'connected' && <Invite code={code} />}
        <div className="lobby-cams">
          <Pair />
          <CameraNotice />
        </div>
        <div className="lobby-side">
          <LinkNotice />
          {tone === 'wait' && detail && <p className="lead">{detail}</p>}
          {link === 'connected' && <p className="lead">Pasangan sudah masuk. Siapa pun bisa melanjutkan.</p>}
          <Btn disabled={link !== 'connected'} onClick={() => booth.update({ phase: 'setup' })} data-testid="to-setup">
            Pilih desain
          </Btn>
          <Privacy />
        </div>
      </main>
    </>
  )
}
