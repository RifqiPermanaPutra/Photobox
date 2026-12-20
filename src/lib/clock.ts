/** Jam lokal yang tidak melompat walau jam sistem diubah (ms). */
export const now = () => performance.timeOrigin + performance.now()

interface Sample {
  rtt: number
  offset: number
  at: number
}

const MAX_AGE = 60_000
const MAX_SAMPLES = 40

/**
 * Menghitung selisih jam pasangan terhadap jam lokal dari ping bolak-balik.
 * Sampel dengan waktu tempuh terpendek dipakai karena galatnya paling kecil
 * (galat maksimal = setengah waktu tempuh).
 */
export class PeerClock {
  private samples: Sample[] = []

  add(sentAt: number, remoteAt: number, receivedAt: number) {
    const rtt = receivedAt - sentAt
    if (!Number.isFinite(remoteAt) || rtt < 0) return
    this.samples.push({ rtt, offset: remoteAt - (sentAt + receivedAt) / 2, at: receivedAt })
    this.samples = this.samples.filter((s) => receivedAt - s.at < MAX_AGE).slice(-MAX_SAMPLES)
  }

  reset() {
    this.samples = []
  }

  get ready() {
    return this.samples.length >= 3
  }

  private get best(): Sample | undefined {
    return this.samples.reduce<Sample | undefined>((a, b) => (!a || b.rtt < a.rtt ? b : a), undefined)
  }

  /** jam pasangan - jam lokal */
  get offset() {
    return this.best?.offset ?? 0
  }

  get rtt() {
    return this.best?.rtt ?? 0
  }

  toLocal(remoteTime: number) {
    return remoteTime - this.offset
  }
}
