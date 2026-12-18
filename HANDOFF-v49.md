# HANDOFF CITY v49 (19 Des 2026) - render hanya sekitar pemain
Permintaan pemilik: dioptimasi agar tidak lag, render cuma sekitar pemain.

## Yang berubah (city.js v74)
- NEAR (nearScan/nearRegister/nearApply): InstancedMesh STATIS (pohon, lampu, pagar, dll; 23 mesh, 7190 salinan) dulu
  frustumCulled=false = semua salinan di seluruh kota digambar tiap frame. Kini hanya salinan dalam radius dari pemain yang digambar
  (urutan salinan disusun ulang + count), dihitung ulang tiap pemain pindah ~8 m atau zoom berubah, bukan tiap frame.
  Statis = matriks tak berubah 2 pemindaian (1 dtk jeda). Radius: 3D = 130 m; 2.5D = diagonal layar ortografik x 1,9 + 25 m.
- 3D (kamera perspektif): kabut 55-115 m, jarak pandang 120 m (dulu kabut 105-200 m tapi kamera menggambar sampai 900 m).
  2.5D: kabut kembali 105-200, jarak dihitung fitView seperti dulu.
- Hook uji ?debug: __cityDbgN(on/off), __cityDbgR() (draw call/segitiga), __cityScene().

## Ukuran (Chromium headless SwiftShader, 390x844)
- 3D: draw call 640 -> 518 (spawn), 785 -> 537 (tengah); segitiga 254k -> 193k, 260k -> 202k.
- 2.5D: segitiga 245k -> 102k, 244k -> 110k (instans digambar 990-1141 dari 7190).
- FPS SwiftShader (CPU) hampir tak berubah; di HP (GPU) beban turun sebanding draw call/segitiga. Belum diukur di HP asli.
- Zoom terjauh 2.5D: beda piksel ON vs OFF 0,65% (mobil/warga bergerak) = tidak ada benda di layar yang hilang.
Sisa beban terbesar: ~5600 mesh tunggal (bangunan dkk.) -> penggabungan geometri per blok = langkah optimasi berikutnya bila masih lag.
