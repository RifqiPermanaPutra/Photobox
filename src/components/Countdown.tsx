import { useEffect, useState } from 'react'
import { COUNTDOWN } from '../lib/booth'
import { now } from '../lib/clock'
import type { PlannedShot } from '../lib/types'

const FLASH = 380

interface Moment {
  /** Urutan foto dalam rencana ini, mulai 0. */
  index: number
  digit: number | null
  flash: boolean
}

function momentAt(plan: PlannedShot[], t: number): Moment {
  let index = plan.findIndex((s) => s.at + FLASH > t)
  if (index < 0) index = plan.length - 1
  const left = plan[index].at - t
  return {
    index,
    digit: left > 0 && left <= COUNTDOWN ? Math.ceil(left / 1000) : null,
    flash: left <= 0 && left > -FLASH,
  }
}

/** Dihitung dari jam, bukan dari penghitung, jadi kedua layar berganti angka bersamaan. */
export function useMoment(plan: PlannedShot[] | null) {
  const [moment, setMoment] = useState<Moment | null>(null)
  useEffect(() => {
    if (!plan) {
      setMoment(null)
      return
    }
    let frame = 0
    const loop = () => {
      const next = momentAt(plan, now())
      setMoment((cur) =>
        cur && cur.index === next.index && cur.digit === next.digit && cur.flash === next.flash ? cur : next,
      )
      frame = requestAnimationFrame(loop)
    }
    loop()
    return () => cancelAnimationFrame(frame)
  }, [plan])
  return moment
}

export function Countdown({ moment }: { moment: Moment | null }) {
  return (
    <>
      <div className="countdown" role="timer" aria-live="assertive" data-testid="countdown">
        {moment?.digit != null && (
          <span key={moment.digit} className="countdown-digit" data-text={moment.digit}>
            {moment.digit}
          </span>
        )}
      </div>
      {moment?.flash && <div className="flash" aria-hidden="true" />}
    </>
  )
}
