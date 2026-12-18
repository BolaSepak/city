# HANDOFF CITY v48 (19 Des 2026) - HUD city PERSIS game
Permintaan pemilik: UI/UX seperti game; sisa HUD kota masuk menu ☰ kiri atas (bar pemain energi/makan dll, menu kanan bawah, tombol yang
dilingkari: peta, chat, HP, kamera, peta nyata, ringan, karakter); tombol pengaturan HUD dihapus; bug tombol PINALTI yang selalu muncul;
tambah musik & katalog; KASIR -> TELEPORT (pilih lokasi di peta); 2.5D digabung ke tombol tpv (tpv -> fpv -> 2.5d).

## Berkas
- city-gamehud.js (BARU, modul): bilah atas game (☰ katalog teleport 📱 tpv 🔊 tas), tombol E + prompt "TAP · …"/"PRESS E · …",
  menu ☰ (bar pemain #hudStats dipindah ke sini, ID tetap; tombol lain = proxy klik ke tombol kota lama yang disembunyikan),
  siklus sudut pandang lewat .vw-seg lama, teleport (FTRCityMap.snapshot + FTTRCity.teleportSafe), musik, katalog/tas (FTTRShopEnsure).
  Prompt E: grafiti/stiker (#artPrompt) > penalti (dekat titik, < 2,2 m) > masuk bangunan (#nearbyEntryPrompt).
- city-gamehud.css (BARU): gaya style.css game (pill krem garis tinta, Inter/Gaegu, analog 130 px krem, E 84 px, toast kuning, panel #snd).
  Menyembunyikan HUD lama: .hud-top, #hudSettingsBtn, .dock, .hud-dock, .vw-seg, .hint, .pn-btn, #artPrompt, .nearby-entry-prompt.
- city-music.js (BARU) = salinan persis music.js game (YouTube, Firestore settings/musik toko). Volume disimpan ftr.city.vol, mute ftr.city.mute.
- city.js v73: FTTRCity.pos(), FTTRCity.teleportSafe(x,z) (cari titik bisa dipijak terdekat, maks 30 m; tolak saat di dalam bangunan),
  knob analog mengikuti ukuran analog, bunyi langkah ikut mute.
- city-penalty.js v2: P.spot (titik penalti) untuk prompt E. Tombol .pn-btn lama disembunyikan CSS.
- index.html/city.html: hud-settings.js tidak dimuat lagi (file masih ada). SW v48.

## Uji (Chromium headless, layar sentuh 390x844): 17/17 lolos
bilah atas, HUD lama tersembunyi, PINALTI lama tak tampil, menu ☰ + isi, siklus tpv->fpv->2.5d->tpv, teleport (pindah ke titik bisa dipijak),
prompt penalti hanya dekat titik + E memulai penalti, panel musik, katalog. Tanpa error JS.
Musik: Firestore terbaca; video yang sekarang dipilih admin ditolak pemilik video untuk diputar di luar YouTube (sama di game) -> ganti video di admin.
BELUM: dilihat di HP asli.

## Berikutnya
Lapangan persis game (task), optimasi render hanya sekitar pemain (task), lalu grafiti/stiker sisa & coba kaos.
