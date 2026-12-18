# HANDOFF CITY v52 (19 Des 2026) - perbaikan bug grafiti tembok (dari video pemilik)
Hanya repo city yang diubah (game tidak disentuh).

## Bug & perbaikan
1. Orang menembus tembok: warga (walkers) berjalan di offset tetap 3,4 m dari tengah jalan; di gang (setengah lebar 2,1 m) pagar
   berdiri di 3,3-3,45 m -> warga berjalan DI DALAM pagar (tampak sebagai gumpalan hitam di tembok saat mode spray).
   city.js v76: rute menyimpan setengah lebar jalan per titik; walkOff() = min(3,4; hw+0,75), dicek sekali per ruas ke solids
   (dipersempit 0,3 m bila masih menabrak), perpindahan antar ruas dihaluskan. Uji: warga di dalam pagar 56/640 -> 0/480 sampel.
2. Tembok terpotong-potong: pagar tepi jalan dulu dibagi panel kanvas tiap 3 balok (±4-6 m) -> garis sambungan tiap beberapa meter.
   art.js v11: satu ruas lurus menerus = SATU panel (maks 23,9 m = 4096 px, batas tekstur HP). Langkah yang hampir segaris
   (simpangan <= 6 cm) digabung lintas titik jalan. Celah gerbang 3 m kini tiap 22,5 m (dulu 36 m) supaya satu ruas = satu panel.
   Panel: 536 muka (rata2 4,1 m) -> 152 muka (rata2 13,7 m, maks 23,5 m).
   - Grafiti yang sudah tersimpan di panel lama TIDAK hilang: tata letak lama dihitung ulang (tanpa geometri), tiap panel baru
     menyimpan daftar id lama yang segaris + offsetnya (linkLegacy); loadSurf ikut memuat karya id lama (server & lokal) dan
     menggesernya ke posisinya. Karya baru disimpan dengan id panel baru.
   - Hemat memori: kanvas "base" bata dihapus (diganti pola), streaming panel pakai jarak ke ruas (bukan ke titik tengah),
     batas panel termuat 8 (jalan) / 10 (mode spray).
3. Pindah ke tembok samping tidak bisa ("Tempel dulu sebelum pindah tembok"): city-graffiti-vr.js v6 - menyentuh/menggeser ke
   tembok lain kini selalu bisa; goresan di tembok lama ditempel otomatis dulu, lalu lanjut di tembok baru.
4. Kecil: tick() art.js tidak lagi error (street.from null) saat modul grafiti sedang dimuat.

## Uji (Chromium headless, SwiftShader)
Panel & warga (di atas); grafiti lama di id panel lama tampil di panel panjang baru; gambar di tembok kiri gerbang lalu sentuh
tembok kanan -> tertempel otomatis, panel aktif pindah, bisa langsung melukis. Tanpa error JS. BELUM dicoba di HP asli.
SW v52.
