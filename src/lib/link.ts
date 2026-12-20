import Peer, { type DataConnection, type MediaConnection } from 'peerjs'
import { PeerClock, now } from './clock'
import { randomId } from './code'
import { peerOptions } from './config'
import type { LinkStatus, Msg, Role } from './types'

const PREFIX = 'photobox-ldr-'
const PING_EVERY = 1000
const DEAD_AFTER = 6000
const CONNECT_TIMEOUT = 15_000
/** Slot pasangan ditahan selama ini setelah putus, supaya orang lain tidak menyerobot. */
const HOLD_SLOT = 60_000
/** Batas laju video pratinjau. Foto asli dikirim terpisah lewat data channel. */
const PREVIEW_BITRATE = 900_000
const PREVIEW_SHORT_SIDE = 480
const MAX_BUFFER = 128 * 1024

interface LinkOptions {
  role: Role
  code: string
  /** Identitas tab ini. Dipakai untuk mengenali pasangan yang menyambung ulang. */
  client: string
  /** Ruang baru: kode bentrok berarti harus ganti kode. Ruang lama: tunggu lalu coba lagi. */
  fresh: boolean
  onStatus(status: LinkStatus): void
  onMessage(msg: Msg): void
  onStream(stream: MediaStream | null): void
  onCodeTaken(): void
}

/** Sambungan dua perangkat: satu data channel, ditambah satu video searah dari tiap sisi. */
export class Link {
  readonly clock = new PeerClock()
  status: LinkStatus = 'opening'

  private peer?: Peer
  private conn?: DataConnection
  private pending?: DataConnection
  private outgoing?: MediaConnection
  private incoming?: MediaConnection
  private stream: MediaStream | null = null
  private closed = false
  private everConnected = false
  private held?: { client: string; until: number }
  private lastSeen = 0
  private lastTick = 0
  private ticker: number
  private timers = new Map<string, number>()

  constructor(private readonly o: LinkOptions) {
    this.ticker = window.setInterval(() => this.tick(), PING_EVERY)
    document.addEventListener('visibilitychange', this.onVisible)
    window.addEventListener('online', this.onVisible)
    window.addEventListener('pagehide', this.onPageHide)
    this.open()
  }

  // ---------- publik ----------

  send(msg: Msg) {
    if (!this.conn?.open) return false
    try {
      this.conn.send(msg)
      return true
    } catch {
      return false
    }
  }

  /** Menunggu antrean kirim surut agar ping tidak tertahan di belakang foto. */
  async drained() {
    const conn = this.conn
    while (conn && conn === this.conn && conn.open) {
      if ((conn.dataChannel?.bufferedAmount ?? 0) < MAX_BUFFER) return true
      await new Promise((r) => setTimeout(r, 15))
    }
    return false
  }

  setStream(stream: MediaStream | null) {
    this.stream = stream
    this.callPartner()
  }

  resync() {
    for (let i = 0; i < 6; i++) window.setTimeout(() => this.ping(), i * 120)
  }

  close() {
    if (this.closed) return
    this.send({ t: 'bye' })
    this.closed = true
    clearInterval(this.ticker)
    this.timers.forEach((t) => clearTimeout(t))
    document.removeEventListener('visibilitychange', this.onVisible)
    window.removeEventListener('online', this.onVisible)
    window.removeEventListener('pagehide', this.onPageHide)
    const peer = this.peer
    // Beri waktu agar pesan terakhir terkirim.
    window.setTimeout(() => peer?.destroy(), 250)
  }

  // ---------- server ruang ----------

  private get hostId() {
    return PREFIX + this.o.code
  }

  private open() {
    if (this.closed) return
    const id = this.o.role === 'A' ? this.hostId : `${PREFIX}g-${randomId(16)}`
    const peer = new Peer(id, peerOptions(this.o.client))
    this.peer = peer

    peer.on('open', () => {
      if (this.conn) return
      if (this.o.role === 'A') this.setStatus(this.everConnected ? 'lost' : 'waiting')
      else this.connect()
    })
    peer.on('connection', (conn) => this.accept(conn))
    peer.on('call', (call) => this.receiveCall(call))
    peer.on('disconnected', () => this.later('reopen', 1500, () => this.reopen()))
    peer.on('error', (err) => {
      if (this.closed || peer !== this.peer) return
      switch (err.type) {
        case 'peer-unavailable':
          this.dropPending()
          if (!this.conn) {
            this.setStatus(this.everConnected ? 'lost' : 'not-found')
            this.later('connect', 4000, () => this.connect())
          }
          return
        case 'unavailable-id':
          if (this.o.fresh && !this.everConnected && this.status === 'opening') this.o.onCodeTaken()
          else this.later('reopen', 3000, () => this.reopen())
          return
        case 'browser-incompatible':
          this.setStatus('unsupported')
          return
        case 'webrtc':
          return
        default:
          if (!this.conn) this.setStatus(this.everConnected ? 'lost' : 'server')
          this.later('reopen', 3000, () => this.reopen())
      }
    })
  }

  private reopen() {
    if (this.closed || this.status === 'full') return
    const peer = this.peer
    if (peer?.open) return
    if (peer && !peer.destroyed && peer.disconnected) {
      try {
        peer.reconnect()
        this.later('reopen', 5000, () => this.reopen())
        return
      } catch {
        // jatuh ke pembuatan ulang
      }
    }
    // Peer yang dimusnahkan menutup semua sambungannya; jangan ganggu yang masih hidup.
    if (this.conn?.open && peer && !peer.destroyed) return
    peer?.destroy()
    this.open()
  }

  // ---------- data channel ----------

  /** Sisi B: hubungi pembuat ruang. */
  private connect() {
    if (this.closed || this.o.role !== 'B' || this.conn || this.pending) return
    const peer = this.peer
    if (!peer?.open) {
      this.reopen()
      return
    }
    if (this.status === 'opening' || this.status === 'server') this.setStatus('connecting')
    const conn = peer.connect(this.hostId, {
      reliable: true,
      serialization: 'binary',
      metadata: { client: this.o.client },
    })
    this.pending = conn
    conn.on('data', (raw) => {
      const msg = raw as Msg
      if (msg?.t === 'welcome' && conn === this.pending) {
        this.pending = undefined
        this.adopt(conn)
      } else if (msg?.t === 'full' && conn === this.pending) {
        this.setStatus('full')
        this.close()
      } else if (conn === this.conn) {
        this.handle(msg)
      }
    })
    conn.on('close', () => this.onConnClosed(conn))
    conn.on('error', () => this.onConnClosed(conn))
    this.later('connect-timeout', CONNECT_TIMEOUT, () => {
      if (this.pending !== conn) return
      this.dropPending()
      this.setStatus(this.everConnected ? 'lost' : 'ice-failed')
      this.later('connect', 1500, () => this.connect())
    })
  }

  private dropPending() {
    const conn = this.pending
    this.pending = undefined
    this.cancel('connect-timeout')
    conn?.close()
  }

  /** Sisi A: terima satu pasangan, tolak yang lain. */
  private accept(conn: DataConnection) {
    if (this.o.role !== 'A') {
      conn.close()
      return
    }
    const client = String((conn.metadata as { client?: unknown } | undefined)?.client ?? conn.peer)
    conn.on('open', () => {
      const sameClient = this.held?.client === client
      const slotTaken = this.held && (this.conn || now() < this.held.until)
      if (slotTaken && !sameClient) {
        conn.send({ t: 'full' } satisfies Msg)
        window.setTimeout(() => conn.close(), 1500)
        return
      }
      const old = this.conn
      this.conn = undefined
      old?.close()
      this.held = { client, until: Infinity }
      conn.send({ t: 'welcome' } satisfies Msg)
      this.adopt(conn)
    })
    conn.on('data', (raw) => {
      if (conn === this.conn) this.handle(raw as Msg)
    })
    conn.on('close', () => this.onConnClosed(conn))
    conn.on('error', () => this.onConnClosed(conn))
  }

  private adopt(conn: DataConnection) {
    this.conn = conn
    this.everConnected = true
    this.lastSeen = now()
    this.cancel('connect')
    this.cancel('connect-timeout')
    this.clock.reset()
    this.setStatus('connected')
    this.resync()
    this.callPartner()
  }

  private handle(msg: Msg) {
    this.lastSeen = now()
    switch (msg?.t) {
      case 'ping':
        this.send({ t: 'pong', t0: msg.t0, t1: now() })
        return
      case 'pong':
        this.clock.add(msg.t0, msg.t1, now())
        return
      case 'bye':
        if (this.held) this.held.until = 0
        this.drop()
        return
      default:
        if (msg) this.o.onMessage(msg)
    }
  }

  private onConnClosed(conn: DataConnection) {
    if (conn === this.conn) this.drop()
    else if (conn === this.pending) {
      this.dropPending()
      if (this.closed) return
      this.setStatus(this.everConnected ? 'lost' : 'ice-failed')
      this.later('connect', 2000, () => this.connect())
    }
  }

  private drop() {
    const conn = this.conn
    if (!conn) return
    this.conn = undefined
    if (this.held && this.held.until === Infinity) this.held.until = now() + HOLD_SLOT
    conn.close()
    this.outgoing?.close()
    this.incoming?.close()
    this.outgoing = this.incoming = undefined
    this.o.onStream(null)
    if (this.closed) return
    this.setStatus('lost')
    if (this.o.role === 'B') this.later('connect', 1000, () => this.connect())
  }

  // ---------- video ----------

  private callPartner() {
    const old = this.outgoing
    this.outgoing = undefined
    old?.close()
    const { peer, conn, stream } = this
    if (this.closed || !conn?.open || !stream) return
    if (!peer?.open) {
      this.later('call', 1500, () => this.callPartner())
      return
    }
    const call = peer.call(conn.peer, stream)
    if (!call) return
    this.outgoing = call
    const retry = () => {
      if (call !== this.outgoing) return
      this.outgoing = undefined
      this.later('call', 1500, () => this.callPartner())
    }
    call.on('close', retry)
    call.on('error', retry)
    void this.limitPreview(call)
  }

  private async limitPreview(call: MediaConnection) {
    const pc = call.peerConnection
    if (!pc) return
    if (pc.connectionState !== 'connected') {
      pc.addEventListener('connectionstatechange', () => {
        if (pc.connectionState === 'connected') void this.limitPreview(call)
      })
      return
    }
    for (const sender of pc.getSenders()) {
      const { width = 0, height = 0 } = sender.track?.getSettings() ?? {}
      const params = sender.getParameters()
      if (!params.encodings?.length) continue
      params.encodings[0].maxBitrate = PREVIEW_BITRATE
      params.encodings[0].scaleResolutionDownBy = Math.max(1, Math.min(width, height) / PREVIEW_SHORT_SIDE)
      await sender.setParameters(params).catch(() => undefined)
    }
  }

  private receiveCall(call: MediaConnection) {
    if (!this.conn || call.peer !== this.conn.peer) {
      call.close()
      return
    }
    const old = this.incoming
    this.incoming = call
    old?.close()
    call.on('stream', (stream) => {
      if (call === this.incoming) this.o.onStream(stream)
    })
    call.on('close', () => {
      if (call !== this.incoming) return
      this.incoming = undefined
      this.o.onStream(null)
    })
    call.answer()
  }

  // ---------- pemantauan ----------

  private ping() {
    this.send({ t: 'ping', t0: now() })
  }

  private tick() {
    const t = now()
    // Halaman baru bangun dari jeda (HP terkunci / pindah aplikasi): beri kesempatan dulu.
    if (t - this.lastTick > 3000) this.lastSeen = Math.max(this.lastSeen, t - 2000)
    this.lastTick = t
    if (!this.conn) return
    if (t - this.lastSeen > DEAD_AFTER) this.drop()
    else this.ping()
  }

  private onVisible = () => {
    if (document.visibilityState !== 'visible' || this.closed) return
    if (this.peer && !this.peer.open) this.reopen()
    if (this.conn) this.resync()
    else if (this.o.role === 'B') this.connect()
  }

  private onPageHide = () => {
    this.send({ t: 'bye' })
  }

  private setStatus(status: LinkStatus) {
    if (this.closed && status !== 'full') return
    if (this.status === status) return
    this.status = status
    this.o.onStatus(status)
  }

  private later(key: string, ms: number, fn: () => void) {
    this.cancel(key)
    if (this.closed) return
    this.timers.set(
      key,
      window.setTimeout(() => {
        this.timers.delete(key)
        if (!this.closed) fn()
      }, ms),
    )
  }

  private cancel(key: string) {
    clearTimeout(this.timers.get(key))
    this.timers.delete(key)
  }
}
