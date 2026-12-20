import { Choice, FilterChoices } from '../components/Choice'
import { DesignPicker } from '../components/DesignPicker'
import { CameraNotice, Pair } from '../components/Pair'
import { LinkNotice, TopBar } from '../components/Status'
import { Btn, Heading } from '../components/ui'
import { booth, useBooth } from '../lib/booth'
import { cssFilter, filterOf } from '../lib/filters'

export function Setup() {
  const { shared, link } = useBooth()
  const { count, filter } = shared
  return (
    <>
      <TopBar />
      <main className="page setup">
        <div className="setup-preview">
          <Heading lines={['Pengaturan']} />
          <Pair filter={cssFilter(filter)} scanlines={filterOf(filter).scanlines} />
          <CameraNotice />
        </div>
        <div className="setup-form">
          <LinkNotice />
          <fieldset>
            <legend>Jumlah foto</legend>
            <div className="choices choices-count">
              {([3, 4] as const).map((n) => (
                <Choice key={n} name="count" checked={count === n} onPick={() => booth.update({ count: n })}>
                  {n} foto
                </Choice>
              ))}
            </div>
          </fieldset>
          <DesignPicker />
          <FilterChoices />
          <p className="note">Pilihan berubah di kedua layar.</p>
          <Btn disabled={link !== 'connected'} onClick={() => booth.update({ phase: 'session' })} data-testid="to-session">
            Lanjut ke kamera
          </Btn>
        </div>
      </main>
    </>
  )
}
