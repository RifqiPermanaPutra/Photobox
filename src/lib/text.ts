import type { View } from './booth'
import { hasTurn } from './config'
import type { LinkStatus } from './types'

export const LINK_TEXT: Record<LinkStatus, { label: string; tone: 'wait' | 'ok' | 'bad'; detail?: string }> = {
  opening: { label: 'Membuka ruang', tone: 'wait' },
  waiting: { label: 'Menunggu pasangan', tone: 'wait', detail: 'Kirim kode atau tautan ke pasangan. Biarkan halaman ini terbuka.' },
  connecting: { label: 'Menghubungi pasangan', tone: 'wait' },
  connected: { label: 'Tersambung', tone: 'ok' },
  lost: { label: 'Terputus', tone: 'bad', detail: 'Menyambung ulang otomatis. Biarkan halaman ini terbuka di kedua perangkat.' },
  'not-found': {
    label: 'Ruang tidak ditemukan',
    tone: 'bad',
    detail: 'Periksa kodenya. Bila sudah benar, minta pembuat ruang membuka halamannya. Dicoba lagi tiap 4 detik.',
  },
  'ice-failed': {
    label: 'Tidak bisa tersambung',
    tone: 'bad',
    detail: hasTurn
      ? 'Ruang ditemukan, tetapi jaringan memblokir sambungan. Coba pindah ke jaringan lain. Dicoba lagi otomatis.'
      : 'Ruang ditemukan, tetapi kedua jaringan tidak bisa saling terhubung. Coba pindah ke Wi-Fi. Dicoba lagi otomatis.',
  },
  server: { label: 'Server ruang tidak terjangkau', tone: 'bad', detail: 'Periksa koneksi internet. Dicoba lagi otomatis.' },
  full: { label: 'Ruang penuh', tone: 'bad', detail: 'Ruang ini sudah berisi 2 orang.' },
  unsupported: { label: 'Browser tidak didukung', tone: 'bad', detail: 'Buka halaman ini di Safari atau Chrome versi terbaru.' },
}

export const CAMERA_TEXT: Record<Exclude<View['camera'], 'on' | 'off' | 'asking'>, { title: string; detail: string }> = {
  denied: {
    title: 'Izin kamera ditolak',
    detail: 'Buka pengaturan situs di browser (ikon di samping alamat), izinkan kamera, lalu tekan Coba lagi.',
  },
  'in-use': {
    title: 'Kamera sedang dipakai',
    detail: 'Tutup aplikasi lain yang memakai kamera, misalnya panggilan video, lalu tekan Coba lagi.',
  },
  none: { title: 'Kamera tidak ditemukan', detail: 'Pasang kamera atau pakai perangkat lain, lalu tekan Coba lagi.' },
  unsupported: {
    title: 'Kamera tidak bisa dibuka di sini',
    detail: 'Buka tautan langsung di Safari atau Chrome, bukan di dalam aplikasi lain. Alamatnya harus https.',
  },
  stopped: { title: 'Kamera berhenti', detail: 'Kamera diambil alih aplikasi lain atau dicabut. Tekan Coba lagi.' },
  unknown: { title: 'Kamera gagal dibuka', detail: 'Muat ulang halaman, lalu tekan Coba lagi.' },
}
