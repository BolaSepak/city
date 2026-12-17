# HANDOFF CITY v43 (17 Des 2026)
Konteks dari pemilik: city = area outdoor dari toko game; game hanya patokan awal. Yang diubah hanya city.
- Pagar bata 1,7 -> 2,8 m.
- art.js addStreetWalls(): tembok di tepi trotoar menutup lahan kosong antar bangunan, celah masuk tiap ~16 m.
- Semua muka tembok bata bisa dimural (addPanel/streamPanels: kanvas dibuat hanya untuk maks 10 muka terdekat).
- Simpanan mural lokal: 8 -> 80 goresan.
- Cache: art.js v7, city.js v69, graffiti-vr v3, SW v43.
BELUM: belum dilihat di browser/HP (hanya cek sintaks + simulasi penempatan, 0 potongan di jalan). Mural masih lokal per HP (FTTR_CITY_API kosong).

Upload (Termux):
    cd ~/city && git pull && unzip -o ~/storage/downloads/city-v43.zip && git add -A && git commit -m "city v43" && git push
