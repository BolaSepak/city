# CITY v41 — Catatan perubahan
Tanggal paket: 17 Desember 2026
Sumber: `city-v41.zip`

## Perubahan yang dicatat dalam paket
- Palet neon hijau diganti ke krem/hitam agar konsisten dengan identitas visual FTTR.
- Dinding courtyard grafiti disambungkan di sudut dan diberi balok atas pada bukaan gerbang.
- Sinkronisasi modul dinding dan spray editor dengan implementasi Game v40, termasuk Undo/Redo.
- Peta kota diubah menjadi peta kanvas yang dapat digeser, menampilkan jalan, danau, rel, stadion, lot, pin, serta posisi pemain. Pin dapat dipilih untuk navigasi dan kartu lokasi.
- Penyesuaian kamera/FOV mengikuti rasio layar game; tinggi viewport menggunakan `100dvh`.
- Penambahan fitur Coba Kaos melalui katalog FTTR Shop: kategori produk, navigasi item, putar karakter, pakai/lepas/beli, serta penyimpanan pilihan lokal.
- Penambahan mini-game Pinalti di lapangan futsal: gawang, kiper robot, kontrol arah/tenaga, hasil tendangan, dan skor sesi.
- Penambahan perpindahan goresan grafiti melewati sudut antar dinding courtyard tanpa melepas sentuhan.
- Cache asset dan service worker diperbarui untuk paket v41.

## Batas verifikasi
- Pemeriksaan sintaks JavaScript dilaporkan lolos dalam handoff paket.
- Tampilan belum diverifikasi di browser/HP karena lingkungan uji tidak menyediakan WebGL.
- Interaksi grafiti lintas sudut, kamera, peta, coba kaos, dan penalti masih perlu dites langsung di perangkat.
- Perubahan ini hanya untuk repository City; game asli tidak boleh ditimpa.
- Backend worker untuk fitur dinding harus dideploy terpisah bila perubahan API backend diperlukan.

## Berkas utama yang ditandai berubah pada paket
`city.html`, `index.html`, `city.js`, `city-world.js`, `city.css`, `ui-game.css`, `art.js`, `football.js`, `city-store.js`, `city-progress.css`, `city-hud-refresh.css`, `sw.js`, serta modul tambahan `city-v38-wall.js`, `city-v38-spray.js`, `city-tryon.js`, `city-penalty.js`, dan `city-graffiti-vr.js`.

Catatan ini mendokumentasikan isi paket. Ini bukan klaim bahwa seluruh file biner dan sumber paket telah disalin ke branch.