# HANDOFF CITY v47 (19 Des 2026) - pagar bata panjang di tepi jalan
Permintaan pemilik (tangkapan layar dicoret): pagar JANGAN melingkari rumah/pohon/taman; buat PANJANG menyusuri jalan, untuk semua.

## Yang berubah (art.js v10)
- Pagar keliling tiap bangunan (v42, addFences loop per bangunan) DIBUANG.
- 6 halaman grafiti tertutup di sekeliling rumah (addCourtyards, v41) TIDAK dipasang lagi (fungsi masih ada, tidak dipanggil).
- 5 tembok grafiti lama yang berdiri sendiri (ART_OLD.walls wall-01..05) TIDAK dipasang lagi.
- addStreetWalls v47: pagar 2,8 m menyusuri kedua tepi setiap jalan kota (offset hw+1,35 m), menerus lintas segmen jalan,
  berhenti di: persimpangan (jalan lain terlalu dekat), muka bangunan + 3,4 m di depannya, lingkar 2,4 m di sekitar titik pintu,
  area khusus (keepOut: rel, plaza, lapangan, kolam, situs), air, tiang/papan stiker. Ruas < 6 m tidak dibuat (tanpa potongan acak).
  Celah gerbang 3 m tiap 36 m pagar menerus agar lahan di belakang tetap bisa didatangi.
- Perbaikan bug lama: pagar tepi jalan dulu putus-putus (tiap 1,4 m dikirim terpisah lalu terbuang oleh penyaring duplikat); kini satu ruas = satu garis.
- Semua muka pagar tetap kanvas grafiti (panel f-*), dimuat saat pemain mendekat.
- Potongan pagar: 2602 (v46) -> 698. city.js v72 hanya menambah hook uji ?debug. SW v47.

## Uji (Chromium headless, WebGL SwiftShader)
- Akses pintu: 197 bangunan, hasil SAMA PERSIS dengan v46 (101 terjangkau dalam 26 m dari jalan kota; 96 sisanya balai/warung desa yang
  dihubungkan jalan desa, tidak terhitung oleh tes ini - sama sebelum & sesudah). Pagar baru tidak menutup pintu mana pun.
- Peta atas seluruh kota + tangkapan layar 2.5D di area yang dicoret pemilik: tidak ada lagi pagar keliling rumah. Tanpa error JS.
CATATAN: grafiti lokal yang pernah dibuat di tembok halaman (courtyard-*) / wall-01..05 / panel lama tidak tampil lagi (data lokal per perangkat).
BELUM: dilihat di HP asli.

## Rencana berikutnya (tunggu persetujuan pemilik)
Tahap 2 HUD & kontrol gaya game; tahap 3 sisa grafiti/stiker; tahap 4 coba kaos & penalti; (nanti) server bersama fvck-wall.
