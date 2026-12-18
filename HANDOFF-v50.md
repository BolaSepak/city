# HANDOFF CITY v50 (19 Des 2026) - LAPANGAN PERSIS GAME
Keputusan pemilik (19 Des): lapangan PINDAH ke rumput lapang (pusat x 12,5 z -68,5; 37 m dari spawn) dengan ukuran persis game;
lapangan lama 8x5 m dibuang (tempat lama di dekat spawn hanya muat lebar ±6,5 m).

## Berkas
- city-pitch.js (BARU) menggantikan city-penalty.js (file lama tidak dimuat lagi). Port langsung dari outdoor.js game:
  16,2 x 8,2 m (sejajar sumbu x; u = panjang, +u = gawang penalti), tekstur 12 garis + garis lapangan 62 px/m, 2 gawang 3,4 x 2 m dalam 1,72 m
  (mulut 2,04 m dari ujung), kiper robot di gawang +u, titik penalti 4,2 m dari mulut. stepBall/penaltyResult/pickKeeperSide/swipeAim/swipeSpeed
  sama dengan game. Bola terdorong pemain, E = tendang (dekat bola, 10 m/s), gol -> toast "GOL! n". Pagar besi 2,2 m keliling (InstancedMesh)
  + solids, gerbang 2,2 m di sisi panjang yang menghadap jalan.
  Penalti: kamera orang pertama di belakang bola menghadap gawang (window.FTTRCamHook, dipanggil city.js sebelum render), pemain disembunyikan
  & dikunci (window.FTTRLock), geser layar = arah + tenaga, hasil GOL/DITEPIS/MELEBAR (toast), tombol ✕ merah + "swipe untuk menendang".
- city.js v75: PITCH_C, impor city-pitch.js, FTTRPitch.update tiap frame, FTTRCamHook sebelum render, FTTRLock di moveInput,
  lantai lapangan lama dihapus, keepOut lapangan baru (pagar bata tepi jalan tidak menutup gerbang).
- city-gamehud.js v2: di dalam lapangan prompt "pinalti" (seperti tombol dock game); tombol/tuts E = tendang bola. css v2: analog disembunyikan saat penalti.
- SW v50.

## Uji (Chromium headless, sentuh 390x844): 9/9
gerbang terbuka + pagar menahan, berjalan masuk lewat gerbang, prompt "pinalti", mode penalti (HUD & karakter tersembunyi, kamera 1,6 m di belakang bola),
tendangan -> hasil (kiper level HARD game: tebakan benar 90%), ✕ keluar. Tanpa error JS.
Catatan: di Chromium tanpa GPU geseran Playwright terbaca terlalu pelan ("SWIPE LEBIH CEPAT") - diuji dengan geseran cepat. BELUM dicoba di HP asli.
