import { useState, type FormEvent } from 'react'
import { Tv } from '../components/Tv'
import { Btn, Heading, Panel, Privacy } from '../components/ui'
import { booth } from '../lib/booth'
import { CODE_LENGTH, cleanCode, codeFromUrl, isValidCode } from '../lib/code'

const tvs = (
  <div className="home-tvs" aria-hidden="true">
    <Tv label="Kamu" stream={null} />
    <Tv label="Pasangan" stream={null} />
  </div>
)

export function Home() {
  const [invited] = useState(() => isValidCode(codeFromUrl()))
  const [code, setCode] = useState(codeFromUrl)
  const [error, setError] = useState('')

  const join = (e: FormEvent) => {
    e.preventDefault()
    if (code.length < CODE_LENGTH) setError(`Kode terdiri dari ${CODE_LENGTH} karakter.`)
    else if (!isValidCode(code)) setError('Kode tidak memakai huruf I, L, O atau angka 0, 1.')
    else booth.join(code)
  }

  return (
    <main className="page home">
      <div className="home-intro">
        <Heading lines={['Photobooth', 'jarak jauh']} glitch />
        {tvs}
        <p className="lead">
          Dua orang di tempat berbeda berfoto bersamaan memakai kamera masing-masing. Hasilnya satu photo strip.
        </p>
        {!invited && (
          <Btn onClick={() => booth.create()} data-testid="create">
            Buat Ruang
          </Btn>
        )}
      </div>
      <div className="home-tvs-wide">{tvs}</div>
      <Panel tilt="left" className="home-join">
        <form onSubmit={join} noValidate>
          <label htmlFor="code" className="field-label">
            {invited ? 'Kode dari tautan' : 'Punya kode ruang?'}
          </label>
          <div className="join-row">
            <input
              id="code"
              className="input code-input"
              value={code}
              onChange={(e) => {
                setCode(cleanCode(e.target.value))
                setError('')
              }}
              placeholder="K7M2QX"
              autoCapitalize="characters"
              autoComplete="off"
              autoCorrect="off"
              spellCheck={false}
              aria-invalid={!!error}
              aria-describedby="code-error"
            />
            <Btn type="submit" data-testid="join">
              Gabung
            </Btn>
          </div>
          <p id="code-error" className="field-error" role="alert">
            {error}
          </p>
        </form>
      </Panel>
      {invited && (
        <Btn variant="dark" small className="home-alt" onClick={() => booth.create()} data-testid="create">
          Buat Ruang baru
        </Btn>
      )}
      <Privacy />
    </main>
  )
}
