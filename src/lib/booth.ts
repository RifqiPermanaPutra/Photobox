import { useSyncExternalStore } from 'react'
import { CameraFailure, captureFrame, openCamera, type CameraError } from './camera'
import { now } from './clock'
import { newCode, randomId } from './code'
import { Link } from './link'
import { MAX_STICKERS, SharedState, stickerId, type Shared, type Sticker, type StickerId } from './shared'
import type { LinkStatus, Msg, PlannedShot, Role } from './types'

export const COUNTDOWN = 3000
/** Jeda antarfoto sebelum hitungan berikutnya. */
const REST = 2500
/** Waktu tunggu awal supaya rencana pasti sampai di pasangan sebelum hitungan mulai. */
const LEAD = 1500
const CHUNK = 14_000
const MAX_CHUNKS = 2000
const SETTLE = 10_000
const SESSION_KEY = 'photobox-session'

export interface Photo {
  blob: Blob
  url: string
}
export type Pair = Partial<Record<Role, Photo>>

export interface View {
  screen: 'home' | 'room'
  role: Role
  code: string
  link: LinkStatus
  camera: 'off' | 'asking' | 'on' | CameraError
  localStream: MediaStream | null
  remoteStream: MediaStream | null
  shared: Shared
  photos: Record<string, Pair>
  plan: PlannedShot[] | null
  /** Rencana selesai, foto masih dalam perjalanan. */
  settling: boolean
  clockReady: boolean
}

interface Saved {
  code: string
  role: Role
  client: string
}

interface Incoming {
  parts: (ArrayBuffer | undefined)[]
  got: number
}

class Booth {
  private listeners = new Set<() => void>()
  private link?: Link
  private state = new SharedState('A')
  private client = ''
  private releaseLock?: () => void
  private video: HTMLVideoElement | null = null
  private shotTimers: number[] = []
  private settleTimer = 0
  private incoming = new Map<string, Incoming>()
  private queue: string[] = []
  private pumping = false
  private wakeLock?: WakeLockSentinel

  view: View = {
    screen: 'home',
    role: 'A',
    code: '',
    link: 'opening',
    camera: 'off',
    localStream: null,
    remoteStream: null,
    shared: this.state.read(),
    photos: {},
    plan: null,
    settling: false,
    clockReady: false,
  }

  constructor() {
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState !== 'visible' || this.view.screen !== 'room') return
      void this.keepAwake()
      const track = this.view.localStream?.getVideoTracks()[0]
      if (this.view.camera === 'stopped' || (track && track.readyState === 'ended')) void this.startCamera()
    })
  }

  subscribe = (fn: () => void) => {
    this.listeners.add(fn)
    return () => this.listeners.delete(fn)
  }
  getView = () => this.view

  private patch(changes: Partial<View>) {
    this.view = { ...this.view, ...changes }
    this.listeners.forEach((fn) => fn())
  }

  // ---------- masuk dan keluar ruang ----------

  create() {
    this.enter({ code: newCode(), role: 'A', client: randomId(16) }, true)
  }

  join(code: string) {
    this.enter({ code, role: 'B', client: randomId(16) }, true)
  }

  /** Setelah halaman dimuat ulang, kembali ke ruang yang sama dengan peran yang sama. */
  async resume(code: string) {
    let saved: Saved | null = null
    try {
      saved = JSON.parse(sessionStorage.getItem(SESSION_KEY) ?? 'null')
    } catch {
      // penyimpanan diblokir
    }
    if (!saved || saved.code !== code || !saved.client || (saved.role !== 'A' && saved.role !== 'B')) return false
    // Tab hasil duplikasi ikut membawa sessionStorage. Kuncinya masih dipegang tab asal.
    if (!(await this.lock(saved.client))) return false
    this.enter(saved, false)
    return true
  }

  private lock(client: string) {
    if (!navigator.locks) return Promise.resolve(true)
    return new Promise<boolean>((resolve) => {
      navigator.locks
        .request(`photobox-${client}`, { ifAvailable: true }, (lock) => {
          resolve(!!lock)
          if (lock) return new Promise<void>((release) => (this.releaseLock = release))
        })
        .catch(() => resolve(true))
    })
  }

  private enter(saved: Saved, fresh: boolean) {
    this.link?.close()
    this.client = saved.client
    if (fresh) void this.lock(saved.client)
    this.state = new SharedState(saved.role)
    this.patch({
      screen: 'room',
      role: saved.role,
      code: saved.code,
      link: 'opening',
      shared: this.state.read(),
      remoteStream: null,
      clockReady: false,
    })
    try {
      sessionStorage.setItem(SESSION_KEY, JSON.stringify(saved))
    } catch {
      // penyimpanan diblokir
    }
    history.replaceState(null, '', `#${saved.code}`)
    this.openLink(fresh)
    void this.startCamera()
    void this.keepAwake()
  }

  private openLink(fresh: boolean) {
    const link: Link = new Link({
      role: this.view.role,
      code: this.view.code,
      client: this.client,
      fresh,
      onStatus: (status) => {
        if (link === this.link) this.onStatus(status)
      },
      onMessage: (msg) => {
        if (link === this.link) this.onMessage(msg)
      },
      onStream: (remoteStream) => {
        if (link === this.link) this.patch({ remoteStream })
      },
      onCodeTaken: () => {
        link.close()
        this.link = undefined
        this.enter({ code: newCode(), role: 'A', client: this.client }, true)
      },
    })
    this.link = link
    link.setStream(this.view.localStream)
  }

  leave() {
    this.stopPlan()
    this.link?.close()
    this.link = undefined
    this.releaseLock?.()
    this.releaseLock = undefined
    this.view.localStream?.getTracks().forEach((t) => t.stop())
    Object.values(this.view.photos).forEach((p) => this.freePair(p))
    this.incoming.clear()
    this.queue = []
    void this.wakeLock?.release().catch(() => undefined)
    this.wakeLock = undefined
    try {
      sessionStorage.removeItem(SESSION_KEY)
    } catch {
      // penyimpanan diblokir
    }
    history.replaceState(null, '', location.pathname + location.search)
    this.state = new SharedState('A')
    this.patch({
      screen: 'home',
      code: '',
      camera: 'off',
      localStream: null,
      remoteStream: null,
      photos: {},
      settling: false,
      shared: this.state.read(),
    })
  }

  private onStatus(link: LinkStatus) {
    this.patch({ link, clockReady: link === 'connected' && this.view.clockReady })
    if (link === 'connected') {
      this.stopPlan()
      this.link?.send({ t: 'state', entries: this.state.entries })
      this.link?.send({ t: 'have', keys: this.photoKeys() })
      const waitClock = () => {
        if (this.view.link !== 'connected') return
        if (this.link?.clock.ready) this.patch({ clockReady: true })
        else window.setTimeout(waitClock, 100)
      }
      waitClock()
    } else if (link === 'lost') {
      this.stopPlan()
      this.incoming.clear()
      this.queue = []
    }
  }

  private async keepAwake() {
    try {
      this.wakeLock = await navigator.wakeLock?.request('screen')
    } catch {
      // tidak didukung atau baterai hemat daya; tidak penting
    }
  }

  // ---------- kamera ----------

  async startCamera() {
    if (this.view.camera === 'asking') return
    this.view.localStream?.getTracks().forEach((t) => t.stop())
    this.patch({ camera: 'asking', localStream: null })
    try {
      const stream = await openCamera()
      if (this.view.screen !== 'room') {
        stream.getTracks().forEach((t) => t.stop())
        return
      }
      stream.getVideoTracks()[0].addEventListener('ended', () => {
        if (this.view.localStream !== stream) return
        this.patch({ camera: 'stopped', localStream: null })
        this.link?.setStream(null)
        this.update({ [`cam${this.view.role}`]: false })
      })
      this.patch({ camera: 'on', localStream: stream })
      this.link?.setStream(stream)
      this.update({ [`cam${this.view.role}`]: true })
    } catch (err) {
      if (this.view.screen !== 'room') return
      this.patch({ camera: err instanceof CameraFailure ? err.reason : 'unknown' })
      this.link?.setStream(null)
      this.update({ [`cam${this.view.role}`]: false })
    }
  }

  /** Elemen video kamera sendiri yang sedang tampil; sumber pengambilan foto. */
  setCaptureVideo = (el: HTMLVideoElement | null) => {
    this.video = el
  }

  // ---------- keadaan bersama ----------

  update(changes: Partial<Omit<Shared, 'slots' | 'stickers'>> | Record<string, unknown>) {
    const entries = this.state.set(changes)
    this.link?.send({ t: 'state', entries })
    this.afterStateChange()
  }

  private afterStateChange() {
    const shared = this.state.read()
    this.patch({ shared })
    if (shared.phase !== 'session') this.stopPlan()
    this.prunePhotos()
  }

  addSticker(kind: StickerId, x: number, y: number) {
    if (this.view.shared.stickers.length >= MAX_STICKERS) return null
    const id = stickerId()
    this.update({ [`st:${id}`]: { kind, x, y, size: 240, rot: Math.round(Math.random() * 24 - 12) } })
    return id
  }

  changeSticker({ id, ...rest }: Sticker) {
    this.update({ [`st:${id}`]: rest })
  }

  removeSticker(id: string) {
    this.update({ [`st:${id}`]: null })
  }

  restart() {
    this.update({ phase: 'setup', retake: null, slot0: null, slot1: null, slot2: null, slot3: null })
  }

  // ---------- pesan ----------

  private onMessage(msg: Msg) {
    switch (msg.t) {
      case 'state':
        if (this.state.merge(msg.entries)) this.afterStateChange()
        return
      case 'have': {
        const theirs = new Set(Array.isArray(msg.keys) ? msg.keys : [])
        this.photoKeys().forEach((key) => {
          if (!theirs.has(key)) this.enqueue(key)
        })
        return
      }
      case 'plan': {
        if (!Array.isArray(msg.shots) || !this.link) return
        const { clock } = this.link
        this.runPlan(
          msg.shots
            .slice(0, 4)
            .map((s) => ({ slot: Number(s.slot), id: String(s.id).slice(0, 40), at: clock.toLocal(Number(s.at)) })),
        )
        return
      }
      case 'chunk':
        this.receiveChunk(msg)
    }
  }

  // ---------- pengambilan foto ----------

  /** Slot yang belum punya foto lengkap. */
  missingSlots() {
    const { slots } = this.view.shared
    return slots.flatMap((id, i) => (id ? [] : [i]))
  }

  startShots() {
    const { shared, plan, settling } = this.view
    if (plan || settling || !this.link || !this.view.clockReady) return
    const slots = shared.retake !== null ? [shared.retake] : this.missingSlots()
    if (!slots.length) return
    const first = now() + LEAD + COUNTDOWN
    const shots = slots.map((slot, i) => ({ slot, id: randomId(12), at: first + i * (COUNTDOWN + REST) }))
    if (this.link.send({ t: 'plan', shots })) this.runPlan(shots)
  }

  private runPlan(shots: PlannedShot[]) {
    this.stopPlan()
    if (!shots.length) return
    this.dropUncommitted()
    this.planSlots = new Map(shots.map((s) => [s.id, s.slot]))
    this.patch({ plan: shots, settling: false })
    for (const shot of shots) {
      // Bangun sedikit lebih awal, lalu tunggu tepat waktunya: setTimeout bisa telat.
      this.shotTimers.push(
        window.setTimeout(() => this.waitUntil(shot), Math.max(0, shot.at - now() - 60)),
      )
    }
    const end = shots[shots.length - 1].at + 900
    this.shotTimers.push(
      window.setTimeout(() => {
        this.patch({ plan: null, settling: true })
        this.armSettle()
        this.commit()
      }, Math.max(0, end - now())),
    )
  }

  private waitUntil(shot: PlannedShot) {
    const left = shot.at - now()
    if (left > 4) {
      this.shotTimers.push(window.setTimeout(() => this.waitUntil(shot), left > 12 ? left - 10 : 0))
      return
    }
    while (now() < shot.at) {
      // paling lama 4 ms
    }
    void this.take(shot)
  }

  private async take(shot: PlannedShot) {
    if (!this.video) return
    try {
      const blob = await captureFrame(this.video)
      this.storePhoto(shot.id, this.view.role, blob)
      this.enqueue(`${shot.id}:${this.view.role}`)
    } catch {
      // Slot tetap kosong, layar sesi menawarkan pengulangan.
    }
  }

  private stopPlan() {
    this.shotTimers.forEach((t) => clearTimeout(t))
    this.shotTimers = []
    clearTimeout(this.settleTimer)
    if (this.view.plan || this.view.settling) this.patch({ plan: null, settling: false })
  }

  private armSettle() {
    clearTimeout(this.settleTimer)
    this.settleTimer = window.setTimeout(() => this.patch({ settling: false }), SETTLE)
  }

  // ---------- foto ----------

  private planSlots = new Map<string, number>()

  private storePhoto(id: string, role: Role, blob: Blob) {
    const pair = this.view.photos[id] ?? {}
    if (pair[role]) return
    this.patch({
      photos: { ...this.view.photos, [id]: { ...pair, [role]: { blob, url: URL.createObjectURL(blob) } } },
    })
    this.commit()
  }

  /** Sisi A mengesahkan slot setelah kedua foto lengkap. Foto lama bertahan sampai saat itu. */
  private commit() {
    const { role, photos, shared, plan } = this.view
    if (role !== 'A' || shared.phase !== 'session') return
    const changes: Record<string, unknown> = {}
    for (const [id, slot] of this.planSlots) {
      const pair = photos[id]
      if (!pair?.A || !pair.B) continue
      changes[`slot${slot}`] = id
      if (shared.retake === slot) changes.retake = null
      this.planSlots.delete(id)
    }
    const complete = shared.slots.every((id, i) => id || changes[`slot${i}`])
    const retaking = shared.retake !== null && !('retake' in changes)
    if (complete && !retaking && !plan) changes.phase = 'result'
    if (Object.keys(changes).length) this.update(changes)
  }

  private photoKeys() {
    return Object.entries(this.view.photos).flatMap(([id, pair]) =>
      (['A', 'B'] as const).filter((r) => pair[r]).map((r) => `${id}:${r}`),
    )
  }

  private freePair(pair: Pair) {
    Object.values(pair).forEach((p) => URL.revokeObjectURL(p.url))
  }

  private previousSlots: (string | null)[] = []

  /** Buang foto yang slotnya sudah diganti. */
  private prunePhotos() {
    const { slots } = this.view.shared
    const gone = this.previousSlots.filter((id): id is string => !!id && !slots.includes(id))
    this.previousSlots = slots
    this.dropPhotos(gone)
  }

  /** Buang sisa sesi yang gagal: foto yang tidak pernah lengkap berdua. */
  private dropUncommitted() {
    const { photos, shared } = this.view
    this.dropPhotos(Object.keys(photos).filter((id) => !shared.slots.includes(id)))
  }

  private dropPhotos(gone: string[]) {
    if (!gone.length) return
    const photos = { ...this.view.photos }
    for (const id of gone) {
      if (photos[id]) this.freePair(photos[id])
      delete photos[id]
    }
    this.patch({ photos })
  }

  // ---------- kirim dan terima foto ----------

  private enqueue(key: string) {
    if (!this.queue.includes(key)) this.queue.push(key)
    void this.pump()
  }

  private async pump() {
    if (this.pumping) return
    this.pumping = true
    try {
      while (this.queue.length && this.link) {
        const [id, role] = this.queue.shift()!.split(':') as [string, Role]
        const photo = this.view.photos[id]?.[role]
        if (photo) {
          const data = await photo.blob.arrayBuffer()
          const n = Math.ceil(data.byteLength / CHUNK)
          for (let i = 0; i < n; i++) {
            if (!(await this.link?.drained())) break
            this.link?.send({ t: 'chunk', id, role, i, n, data: data.slice(i * CHUNK, (i + 1) * CHUNK) })
          }
        }
      }
    } finally {
      this.pumping = false
    }
  }

  private receiveChunk({ id, role, i, n, data }: Extract<Msg, { t: 'chunk' }>) {
    if (typeof id !== 'string' || (role !== 'A' && role !== 'B')) return
    if (!(n > 0 && n <= MAX_CHUNKS && i >= 0 && i < n)) return
    if (this.view.photos[id]?.[role]) return
    const key = `${id}:${role}`
    const item = this.incoming.get(key) ?? { parts: new Array(n), got: 0 }
    this.incoming.set(key, item)
    if (item.parts[i]) return
    item.parts[i] = data
    item.got++
    if (this.view.settling) this.armSettle()
    if (item.got === n) {
      this.incoming.delete(key)
      this.storePhoto(id, role, new Blob(item.parts as ArrayBuffer[], { type: 'image/jpeg' }))
    }
  }
}

export const booth = new Booth()
export const useBooth = () => useSyncExternalStore(booth.subscribe, booth.getView)
