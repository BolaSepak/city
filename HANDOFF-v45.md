# HANDOFF CITY v45 (18 Des 2026)
Konteks: city = area outdoor toko game; game (fvck-v40) hanya patokan mekanik. Hanya city yang diubah.
## v45: grafiti + stiker disamakan PERSIS dengan game
GRAFITI (city-graffiti-vr.js v5, ui-game.css)
- Kamera = mata orang pertama (tinggi 1,6 m, karakter disembunyikan, fov mengikuti rasio layar), BUKAN lagi orang ketiga terkunci seperti v44.
- Geser jari yang MULAI di tembok = melukis; mulai di luar tembok = menoleh. Arah menoleh searah game (geser kanan = putar kanan, geser bawah = lihat ke bawah).
- Tombol TANGAN kembali di bilah atas (noHand dibuang): mode tangan = geser di mana pun hanya menoleh.
- Analog (joystick) tampil lagi saat grafiti, dikecilkan scale .6 seperti game. Akar masalah: ui-game.css menyembunyikan .joy saat body.street-art.
- Cincin kursor di tembok + kaleng pilox / kuas / pena / penghapus di depan kamera saat melukis (sama dengan game).
- Jalan sambil menyemprot, undo/redo, stabilizer, panduan, goresan menyambung antar panel: tetap.
STIKER (city-sticker.js BARU, art.js v9, server.js)
- Tekan "STICKER ZONE · TEMPEL" -> editor layar penuh yang sama dengan game: tombol Gambar, +, -, putar 15 derajat kiri/kanan, TEMPEL; geser = pindah, dua jari = ukuran + putar; maks 50% luas papan; kirim PNG (resolusi turun bertahap bila > 340 KB).
- Papan editor = area tempel (region) tiang/papan stiker, diperbesar K kali (sisi panjang 1536 satuan seperti papan game). Latar = permukaan apa adanya, jadi stiker lama terlihat dan bisa ditimpa.
- Stiker v38 menyimpan rotasi dalam DERAJAT (server.js: rot -180..180 untuk editor; tolak bila > 50% luas permukaan; batas PNG 340 KB). Render art.js memutar di sekitar pusat.
- Editor lama stiker (koleksi, kropan, slider) tidak dipakai lagi; kodenya masih ada di art.js.
YANG SENGAJA BELUM DISAMAKAN: hapus otomatis stiker/grafiti yang tertutup total dan hapus permanen di admin adalah fitur Worker game (fvck-wall). Server city belum punya; city masih membuang stiker tertua bila satu permukaan > 40.
UJI: smoke test headless (THREE tiruan): masuk mode, karakter tersembunyi, kamera 1,6 m, tombol tangan ada, geser di tembok = melukis, mulai di luar tembok = menoleh (searah game), mode tangan tidak melukis, analog maju; uji matematika batas 50% stiker. BELUM dicoba di HP asli dengan 3D sungguhan.
CEK DI HP: posisi/ukuran analog, kaleng tidak menutupi layar, stiker muncul di tiang setelah TEMPEL, rotasi stiker benar setelah muat ulang, stiker tidak menutupi tombol bilah atas.
Cache: art.js v9, graffiti-vr v5, city-sticker v1, SW v45. Bila memakai server kota, deploy ulang server.js.
Upload (Termux):
    cd ~/city && git pull && unzip -o ~/storage/downloads/city-v45.zip && git add -A && git commit -m "city v45" && git push
