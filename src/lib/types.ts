/** A = pembuat ruang (selalu di kiri), B = yang bergabung (selalu di kanan). */
export type Role = 'A' | 'B'

export type LinkStatus =
  | 'opening' // menghubungi server ruang
  | 'waiting' // ruang terbuka, pasangan belum masuk
  | 'connecting' // menghubungi pasangan
  | 'connected'
  | 'lost' // pernah tersambung lalu putus
  | 'not-found' // kode tidak ada atau pembuat ruang sedang tidak aktif
  | 'ice-failed' // server ruang bisa dihubungi, pasangan tidak
  | 'server' // server ruang tidak bisa dihubungi
  | 'full'
  | 'unsupported'

export interface Entry {
  v: unknown
  c: number
  by: Role
}

export interface PlannedShot {
  slot: number
  id: string
  at: number
}

export type Msg =
  | { t: 'welcome' }
  | { t: 'full' }
  | { t: 'bye' }
  | { t: 'ping'; t0: number }
  | { t: 'pong'; t0: number; t1: number }
  | { t: 'state'; entries: Record<string, Entry> }
  | { t: 'have'; keys: string[] }
  | { t: 'plan'; shots: PlannedShot[] }
  | { t: 'chunk'; id: string; role: Role; i: number; n: number; data: ArrayBuffer }
