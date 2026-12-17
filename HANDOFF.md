# HANDOFF - CITY v41 (17 Des 2026)
Bahasa kerja: Indonesia. Pemilik bekerja dari HP. Game TIDAK diubah; hanya city.

## Sudah dikerjakan
1. **Hijau stabilo dibuang**: semua `#d7ff3f` / `rgba(215,255,63)` -> krem `#fffdf3` (palet game); `#171914` -> `#111111`. Berkas: css, art.js, city.js, city-store.js, city-world.js, football.js, svg.
2. **Tembok grafiti menyambung** (`art.js`, `addCourtyards`): keliling halaman kini tertutup; ujung di sudut diperpanjang setengah tebal tembok (tak ada ujung menggantung); celah gerbang dijembatani balok tembok `addLintel` (lorong lewat tetap 2,55 m). Tembok 8,8 m tunggal di jalan belum disambung.
3. **Sinkron fitur game v40**: `city-v38-wall.js` = `wall.js` game (buang gambar yang sudah dihapus server); `city-v38-spray.js` = `spray.js` game (Undo/Redo di bilah atas). Import di-versi ulang.
4. **Peta dirombak** (`openMap` di `city.js` + CSS akhir `ui-game.css`): peta canvas yang bisa digeser (jalan, danau, rel, stadion, lot, pin, posisi kamu), ketuk pin = menuju + kartu tempat, ketuk tanah = berjalan; daftar diurut jarak.
5. **Rasio mengikuti game**: FOV kamera perspektif memakai rumus game (HP tegak lebih lebar), `100vh` -> `100dvh`.
6b. **Coba Kaos** (`city-tryon.js`, tombol "Kaos" di dock): katalog dari fttr-shop (`window.FTTRShopEnsure` di city-store), tab Semua/Pre/Ready/Sold, panah ganti kaos, ↻ putar karakter, LEPAS/PAKAI/BELI; warna kain + cetakan desain di dada, tersimpan di perangkat (`ftr.city.kaos`). Karakter city = kotak, bukan GLB, jadi bukan cermin tapi tampak depan.
6c. **Pinalti + kiper robot** (`city-penalty.js`): gawang, titik penalti, kiper robot biru, dan bola dipasang di lapangan futsal kota (`SITES.court`). Tombol "PINALTI" muncul bila dekat lapangan (<9 m). Geser layar = arah + tenaga (arah dihitung dari posisi gawang di LAYAR, jadi tak bergantung sudut kamera); hasil GOL / DITEPIS / MELEBAR + skor sesi. Logika murni (`penaltyResult`, `pickKeeperSide`) sama dengan game dan lolos uji Node.
6d. **Grafiti melewati sudut** (`city-graffiti-vr.js`, fungsi `hop`): bila jari menyeret goresan ke tembok sebelah dalam satu halaman (`courtyard-N-*`), goresan di tembok lama otomatis ditempel lalu dilanjutkan di tembok baru tanpa angkat jari. Ada jeda singkat saat menempel (jaringan). Tiap tembok tetap kanvas/lapisan sendiri, jadi satu goresan = dua lapisan di server.
6. Cache: `city.js?v=67`, `art.js?v=5`, `city.css?v=11`, `ui-game.css?v=6`, SW `ftr-city-shell-v41`.

## BELUM / jujur
- Tidak ada WebGL di sandbox: **semua belum dilihat di browser/HP**. Hanya cek sintaks (lolos).
- Belum dipindah dari game: karakter GLB, papan stiker kaca. Di city sudah ada football.js, art.js (stiker/grafiti), spray editor.
- Goresan lintas sudut sudah bersambung lewat `hop` (lihat 6d) tetapi belum diuji di HP; ada jeda saat menempel. Alternatif bersih: satu kanvas untuk satu keliling.
- "Rombak total map" saya tafsirkan sebagai peta overlay; tata letak dunia (`city-layout.js`) tidak diubah. Bila yang dimaksud denah dunia, beri tahu.
- Backend dinding v39/v40 (hapus permanen) ada di zip game `backend/wall-worker`; wajib `wrangler deploy` agar `city-v38-wall.js` baru sinkron.

## Uji cepat di HP
Buka kota -> dekati halaman bertembok bata: keliling harus utuh, gerbang berbalok di atas. Tombol Peta: geser, ketuk pin. Cari warna hijau neon: seharusnya tidak ada.
