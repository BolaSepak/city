# HANDOFF CITY v44 (18 Des 2026)
Konteks: city = area outdoor toko game; game hanya patokan. Hanya city yang diubah.
## v43 (tetap)
- Pagar bata 2,8 m; tembok tepi trotoar menutup lahan kosong antar bangunan (celah masuk tiap ~16 m); semua muka tembok bata = kanvas mural (dibuat lazy, maks ~10-14 muka dekat pemain).
## v44 (perbaikan bug dari video)
- AKAR BUG "tidak bisa gambar, malah geser kamera": bidang tembok city tidak punya ox/oz/ux/uz, sehingga sinar sentuh (hitSurf) selalu gagal -> jari dianggap "menoleh". Kini diisi di art.js addBrickSegment.
- Kamera grafiti = orang ketiga TERKUNCI seperti game (di belakang/samping karakter, menghadap tembok, tanpa menoleh, tanpa zoom). Joystick = melangkah. Tombol tangan disembunyikan (noHand).
- Karakter kini terlihat saat grafiti (dulu kamera di dalam kepala: tangan/kepala menutupi layar).
- Tembok sekitar dimuat terus selama grafiti (streamPanels), goresan melintasi panel f-* ikut menyambung (hop).
- 3D: jarak kamera dikunci (CHASE_D=5.6 di city.js), pinch/scroll zoom mati di 3D; geser = putar. Tombol baru 1P = pandangan pertama (karakter disembunyikan, geser = menoleh, boleh menengadah).
- Cache: art.js v8, city.js v70, graffiti-vr v4, spray v3, SW v44.
BELUM: belum dicoba di HP (hanya sintaks + uji hitung sinar). Mural masih lokal per perangkat (FTTR_CITY_API kosong).
Upload (Termux):
    cd ~/city && git pull && unzip -o ~/storage/downloads/city-v44.zip && git add -A && git commit -m "city v44" && git push
