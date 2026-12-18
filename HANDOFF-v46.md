# HANDOFF CITY v46 (19 Des 2026) - TAHAP 1: kamera + gerak persis game
Konteks: city = area outdoor game; game (repo fvcktherules3404-sketch/game) hanya patokan, TIDAK diubah.
Keputusan pemilik (19 Des): mode 2.5D/atas TETAP ada (3D = default); fitur kota tetap tapi digaya ulang; server grafiti bersama NANTI; push langsung ke main.

## Yang berubah (city.js v71)
- Kamera 3D (orang ketiga) = rumus outdoor.js game: 3,6 m di belakang, bahu kanan 0,38 m, target 1,5 m, pitch awal game (.06),
  kamera ditarik mendekat bila tertutup bangunan (camFree: places = tinggi, solids = < 3,1 m), posisi diperhalus exp(-dt*12).
  Konversi: yaw game = -_vy, pitch game = -_vp.
- Geser layar = putar kamera dengan konstanta game (.006 / .004), batas sudut game (TPV -0,4..0,8; FPV +-1,25). Panah kiri/kanan = putar kamera di 3D.
- 1P = FPV game: mata 1,62 m + ayunan langkah, TANGAN orang pertama (port FPH game, scene HS, dirender setelah clearDepth).
- Gerak jalan kaki di luar ruangan (semua mode tampilan): 3,6 m/dtk, inersia (approach 9/13), badan berbelok halus (dt*11),
  fase langkah 2,2 x kecepatan, bunyi langkah (90 Hz, sama dengan beep('step') game). Kendaraan & di dalam ruangan: cara kota lama.
- FOV melebar sedikit saat lari (fovKick game). FOV dasar tetap rumus game (62-95).
- Animasi GLB: klip Walk mengikuti fase langkah (seperti animHuman game).
- Toast "Karakter Game v38 berhasil dimuat" dihapus (game tidak punya).
- Hook uji hanya dengan ?debug: window.__cityDbg(), window.__cityDbgT.
- Cache: city.js v71, SW v46.

## Uji (Chromium headless + WebGL SwiftShader, HP 390x844)
- Kamera: jarak 3,61 m (3,6 + bahu), tinggi 1,28 m; dekat bangunan kamera merapat (0,55 m) dan tetap di luar bangunan; tiga arah diuji.
- Gerak: 3,24 m/dtk pada analog 90%, berhenti halus; 1P mata 1,62 m + tangan tampil + karakter disembunyikan.
- 2.5D: analog & tap-untuk-jalan tetap jalan. Tanpa error JS.
BELUM: dicoba di HP asli. NPC kota yang berdiri dekat kamera bisa menutupi pandangan (game tidak punya NPC).

## Rencana berikutnya (tunggu persetujuan pemilik per tahap)
2. HUD & kontrol gaya game (analog krem 130 px, tombol E + prompt "TAP ·", tombol pill krem bergaris tinta, toast kuning; rapikan 4 CSS).
3. Grafiti/stiker sisa: efek larut masuk mode lukis, teks prompt game, papan stiker gaya game.
4. Coba kaos (kaos GLB + kamera depan) & penalti (kamera di belakang bola) versi game.
5. (Nanti) server bersama fvck-wall.

Upload manual (bila tidak lewat push asisten):
    cd ~/city && git pull
