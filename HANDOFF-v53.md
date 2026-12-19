# HANDOFF v53 — optimasi render city

## Yang berubah
- **city-merge.js (baru)**: menggabungkan mesh statis per sel 40 m. Mesh yang bahannya sama (warnanya boleh beda) jadi satu draw call; warnanya disimpan di warna titik (vertexColors).
  - Mesh asli disembunyikan, tidak dihapus, jadi raycast/ketuk tetap jalan.
  - Validasi dicicil per frame. Kalau ada anggota yang bergerak, dimunculkan kode lain, ganti warna/material, atau leluhurnya disembunyikan, anggota itu dilepas dan diberi `__mNever`, lalu selnya dibangun ulang.
  - Yang tidak digabung: instanced, skinned, transparan, multi-material, pickable, `material.visible=false`, mesh raksasa (radius > 24 m), dan grup/leluhur `noMerge`.
  - Mesh daun ber-`noMerge` (lantai/marka datar tanpa bayangan) BOLEH digabung asal diam. Mesh yang sama sekali tidak boleh digabung: beri `userData.noMergeHard = true` (contohnya bola di city-pitch.js).
  - Sel ditentukan dari pusat geometri di dunia. Ada mesh yang titiknya sudah berkoordinat dunia dengan posisi 0,0; kalau pakai posisi mesh, semuanya menumpuk di satu sel raksasa.
- **Benda bergerak yang jauh disembunyikan**: grup `noMerge` (mobil, warga, hewan, perahu, kereta, kincir).
  - 3D: disembunyikan bila jaraknya lebih dari min(130, 40 + 10 × jari-jari benda).
  - 2.5D: disembunyikan bila di luar radius pandang + jari-jari benda.
- **Kotak ketuk bangunan** memakai `visible:false`: tidak digambar lagi, raycast tetap jalan.
- **Bayangan**:
  - HP: PCFShadowMap (bukan Soft), area ±26 m (desktop ±32 m), peta digambar ulang tiap 2 frame (tiap 3 frame bila resolusi sudah di batas bawah).
  - Desktop: tiap frame.
- **Resolusi adaptif dua arah** (menggantikan perfLvl yang cuma bisa turun sekali): tiap 1,5 dtk diukur.
  - fps < 30: skala turun .08 (atau .15 kalau < 20), minimal .55.
  - fps > 55: skala naik .05, maksimal 1 (mode ringan maksimal .65).
- `chat-worker/.wrangler` dihapus dari repo, `.gitignore` ditambahkan.
- Versi: city.js?v=77, city-pitch.js?v=2, city-merge.js?v=1, SW ftr-city-shell-v53.

## Hasil ukur (Chromium headless + SwiftShader, 390×844, resolusi dikunci sama)
| lokasi / mode | draw call sebelum → sesudah | segitiga |
|---|---|---|
| spawn TPV | 505 → 363 | 191k → 196k |
| tengah TPV | 525 → 357 | 199k → 205k |
| spawn 2.5D | 258 → 236 | 101k → 102k |
| tengah 2.5D | 207 → 197 | 110k → 111k |

- Gambar sebelum/sesudah hampir identik. Selisih pikselnya 0–0,8%, dan itu berasal dari warga yang bergerak.
- FPS di SwiftShader tidak berubah, karena SwiftShader me-raster di CPU (terbatas fill-rate). Hemat draw call baru terasa di GPU HP asli.
- Profil CPU: 90% waktu ada di raster native, JS city sekitar 10%. **Rust/WASM tidak dibutuhkan**: tidak ada hotspot hitungan di JS.
- Biaya merger:
  - pemindaian sekitar 7 ms tiap 20 dtk;
  - validasi dicicil sekitar 40 anggota per frame;
  - culling benda bergerak 0,1 ms tiap 0,25 dtk.

## Debug (`?debug`)
- `__cityPerf()`: statistik merge (cells, members, movers, hidden), skala, pixel ratio.
- `__cityG()`: cityGroup, camera, renderer, MERGER.
- `?nomerge`: matikan merger dan culling benda bergerak, untuk perbandingan.
- `window.__cityNoAdapt = true`: kunci resolusi.

## Catatan
- hudtest lama (v48) masih mencari teks "TAP · PENALTI" dari city-penalty.js yang sudah diganti pitch v50. Tes yang berlaku sekarang pitchtest (9/9 lulus).
