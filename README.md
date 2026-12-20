# Photobox LDR

Photobooth untuk dua orang di tempat berbeda. Tiap orang memakai kameranya sendiri, foto diambil serentak, hasilnya satu photo strip PNG.

Foto tidak disimpan di server. Foto dikirim antarperangkat lewat WebRTC (terenkripsi), dan hilang saat halaman ditutup. Server PeerJS hanya mempertemukan kedua perangkat. Server TURN, bila dipakai, meneruskan data terenkripsi tanpa bisa membacanya.

## Menjalankan

```
npm install
npm run dev       # http://localhost:5173
npm run build     # hasil statis di dist/
npm test          # uji otomatis dua browser dengan kamera tiruan
npm test -- 2     # satu tahap saja
node tests/turn.mjs     # uji jalur TURN dengan server lokal
node tests/potret.mjs   # potret semua layar 375px dan 1280px ke tests/out
```

Uji otomatis memakai Chrome atau Edge yang terpasang. Lokasi lain: isi `CHROME_PATH`.

## Server TURN

TURN meneruskan data bila dua jaringan tidak bisa terhubung langsung, misalnya Wi-Fi dengan data seluler. Tanpa TURN, pasangan seperti itu gagal tersambung.

Layanan yang dipakai: [ExpressTURN](https://www.expressturn.com/), paket gratis 1000 GB per bulan. Username dan password ada di dasbornya setelah mendaftar.

Untuk build di komputer sendiri, salin `.env.example` menjadi `.env.local`, lalu isi:

```
VITE_TURN_URLS=free.expressturn.com:3478
VITE_TURN_USERNAME=...
VITE_TURN_CREDENTIAL=...
```

Alamat tanpa awalan `turn:` dipakai lewat UDP dan TCP. Beberapa alamat dipisah koma.

Nilai dibaca saat build, jadi build ulang setelah mengubahnya. Semua nilai `VITE_*` bisa dibaca siapa pun lewat browser. Pakai kredensial yang kuotanya terbatas dan bisa diganti.

## Hosting

Unggah isi `dist/` ke hosting statis apa pun yang memakai **https** (GitHub Pages, Netlify, Cloudflare Pages). Alamatnya relatif, jadi bisa di subfolder. Kamera tidak bisa dibuka lewat http, kecuali di `localhost`.

Bila build dijalankan oleh layanan hosting, isi variabel TURN di pengaturan environment layanan itu.

### GitHub Pages

Setiap push ke `main` membangun dan memasang situs lewat `.github/workflows/pages.yml`. Sekali saja, buka Settings > Pages di repo dan pilih **GitHub Actions** sebagai Source.

Untuk TURN, isi secret `VITE_TURN_USERNAME` dan `VITE_TURN_CREDENTIAL` di Settings > Secrets and variables > Actions, lalu jalankan ulang workflow. Secret `VITE_TURN_URLS` hanya perlu bila memakai layanan selain ExpressTURN. Nilainya ikut tertulis di berkas situs, jadi pakai kredensial yang dibatasi kuotanya.

## Menguji di dua HP dengan jaringan berbeda

1. Build dengan TURN terisi, unggah `dist/` ke hosting https.
2. HP 1 memakai Wi-Fi. HP 2 mematikan Wi-Fi dan memakai data seluler.
3. HP 1: buka situs di Safari atau Chrome, tekan **Buat Ruang**, izinkan kamera. Biarkan halaman terbuka.
4. HP 2: pindai QR, tekan **Gabung**, izinkan kamera. Kedua layar harus menampilkan **Tersambung** dan dua video.
5. Pilih 4 foto, ganti bingkai dan filter dari HP yang berbeda. Pilihan harus berubah di kedua layar.
6. Uji keserentakan: arahkan kedua kamera ke satu stopwatch yang sama (letakkan kedua HP berdekatan), lalu mulai sesi. Bandingkan angka stopwatch di foto kiri dan kanan.
7. Uji putus: di tengah sesi, aktifkan mode pesawat di HP 2 selama 10 detik. HP 1 harus menampilkan **Terputus** dalam sekitar 6 detik. Matikan mode pesawat, tunggu **Tersambung**, lalu tekan **Lanjutkan**.
8. Uji ruang penuh: buka tautan yang sama dari perangkat ketiga.
9. Unduh PNG di kedua HP, lalu coba **Bagikan**.

Memastikan TURN bekerja: jalankan `node tests/daring.mjs`. Bagian `turn` melarang jalur langsung, jadi hanya lulus bila TURN di situs berfungsi.

Bila status **Tidak bisa tersambung** muncul, ruang ditemukan tetapi jaringan memblokir sambungan: periksa isian TURN, dan sertakan alamat `turns:` di port 443.

## Cara kerja singkat

- `src/lib/link.ts`: sambungan PeerJS, sambung ulang, batas dua orang.
- `src/lib/clock.ts`: selisih jam dari ping. Waktu foto dikirim sebagai jam, bukan perintah.
- `src/lib/shared.ts`: pilihan yang tersinkron di kedua layar.
- `src/lib/booth.ts`: alur ruang, rencana foto, kirim dan terima foto.
- `src/lib/strip.ts`: susunan strip di canvas.
- `src/lib/design.ts`: 5 desain siap pakai, warna, dan elemen. Latar ada di `frames.ts`, bentuk bingkai di `card.ts`.
- `src/lib/filters.ts`, `stickers.ts`: filter dan stiker.

## Menambah desain

Tambah satu baris di `PRESETS` pada `src/lib/design.ts`, berisi gabungan latar, bentuk bingkai, warna, dan elemen yang sudah ada.
# Photobox
