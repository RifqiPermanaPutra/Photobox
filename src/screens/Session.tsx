import { Countdown, useMoment } from '../components/Countdown'
import { CameraNotice, Pair } from '../components/Pair'
import { LinkNotice, TopBar } from '../components/Status'
import { Btn, Heading } from '../components/ui'
import { booth, useBooth } from '../lib/booth'
import { cssFilter, filterOf } from '../lib/filters'

export function Session() {
  const { shared, plan, settling, link, clockReady, photos } = useBooth()
  const moment = useMoment(plan)
  const { retake, slots, filter, count } = shared
  const missing = booth.missingSlots()
  const done = count - missing.length
  const ready = link === 'connected' && clockReady && shared.camA && shared.camB

  const current = plan && moment ? plan[moment.index].slot : null
  const title =
    current !== null
      ? `Foto ${current + 1} dari ${count}`
      : settling
        ? 'Mengirim foto'
        : retake !== null
          ? `Ulang foto ${retake + 1}`
          : done
            ? `${done} dari ${count} foto selesai`
            : `${count} foto`
  const action = retake !== null ? `Ulang foto ${retake + 1}` : done ? 'Lanjutkan' : 'Mulai foto'

  return (
    <>
      <TopBar />
      <main className="page session">
        <div className="session-stage">
          <Pair filter={cssFilter(filter)} scanlines={filterOf(filter).scanlines}>
            <Countdown moment={moment} />
          </Pair>
        </div>
        <div className="session-side">
          <Heading as="h2" lines={[title]} />
          <ol className="slots" aria-label="Foto yang sudah diambil">
            {slots.map((id, i) => {
              const pair = id ? photos[id] : undefined
              return (
                <li key={i} className="slot" data-state={current === i ? 'now' : id ? 'done' : 'empty'}>
                  {pair?.A && pair.B ? (
                    <>
                      <img src={pair.A.url} alt="" />
                      <img src={pair.B.url} alt="" />
                    </>
                  ) : (
                    <span>{i + 1}</span>
                  )}
                </li>
              )
            })}
          </ol>
          <LinkNotice />
          <CameraNotice />
          {!plan && (
            <div className="actions">
              {settling ? (
                <p className="note">Menunggu foto dari kedua perangkat.</p>
              ) : (
                <>
                  {!done && retake === null && (
                    <p className="note">Hitungan 3 detik tiap foto, dengan jeda antarfoto. Siapa pun bisa memulai.</p>
                  )}
                  {done > 0 && retake === null && (
                    <p className="note">Foto {missing.map((i) => i + 1).join(', ')} belum lengkap dari kedua perangkat.</p>
                  )}
                  <Btn disabled={!ready} onClick={() => booth.startShots()} data-testid="start">
                    {action}
                  </Btn>
                  <Btn
                    variant="plain"
                    small
                    onClick={() => (retake !== null ? booth.update({ phase: 'result', retake: null }) : booth.restart())}
                  >
                    {retake !== null ? 'Batal' : 'Ubah pengaturan'}
                  </Btn>
                </>
              )}
            </div>
          )}
        </div>
      </main>
    </>
  )
}
