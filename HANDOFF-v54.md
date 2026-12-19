# HANDOFF v54: perbaikan bug + interaksi bangunan seperti game + stand pop-up + stadion

## Grafiti (art.js v12, city-v38-spray.js v4, city-graffiti-vr.js v7)
- Penghapus sekarang langsung terlihat menghapus karya yang sudah tersimpan, sebelum ditekan Simpan.
  - Penyebab lama: `paint()` di art.js tidak pernah memanggil `wall.preview`, jadi penghapus seolah tidak bekerja. Hasilnya baru kelihatan setelah disimpan.
  - Perbaikan: preview kini diterapkan ke overlay v38.
- Pindah tembok membersihkan `preview` tembok lama, supaya goresan penghapus tidak ikut ke tembok lain.
- Ukuran bawaan penghapus 68 px (sekitar 40 cm). Sebelumnya 102 px (sekitar 60 cm).
- Karya lokal sekarang disimpan di **IndexedDB** `fttr-city-art` (store `works`, index `surface`).
  - Sebelumnya disimpan di localStorage (sekitar 5 MB). Saat penuh, karya lama terhapus diam-diam, dan karya baru bisa "tidak tersimpan".
  - Data lama dipindah sekali secara otomatis.

## Stiker tiang (art.js, city-sticker.js v2)
- Kanvas tiang 276×1024, sesuai keliling 1,13 m dibanding tinggi 4,2 m, jadi stiker tidak melar.
- Area tempel = sisi depan tiang selebar diameternya, dari 0,1 m sampai 4,1 m. Lebar stiker maksimal = lebar tiang.
- Editor untuk papan tinggi:
  - Lebar papan sekitar 55% layar.
  - Geser jari di ruang kosong (bukan di stiker) untuk naik/turun. Roda mouse juga bisa.
  - Ada penggaris meter dan scrollbar.
  - Stiker baru muncul di tengah tampilan dan tidak bisa keluar dari lebar papan.

## Gerak di dalam bangunan
- `camBasis()`: di dalam ruangan, arah analog diambil dari kamera ortografis yang sedang dipakai.
- Sebelumnya memakai sudut TPV luar (`_vy`), sehingga "maju" di dalam ruangan malah serong.

## Interaksi bangunan seperti game
- `updateNearbyEntry` menghitung jarak ke pintu (< 3,4 m) atau ke dinding (< 1,7 m), di semua mode kamera.
  - Sebelumnya jarak diukur ke pusat bangunan dan hanya di TPV.
  - Prompt kini muncul di 197 dari 199 bangunan. Dua sisanya, billboard dan halte, memang dikecualikan.
- Dekat pintu: prompt "MASUK" didahulukan dibanding tembok grafiti (`data-near="door"`).
- Kartu bangunan (`#placeCard`) sekarang pop up besar bergaya game.
  - CSS ada di city-gamehud.css v4.
  - Selama kartu terbuka, prompt, tombol E, dan analog disembunyikan.

## Stand pop-up (city-stands.js v4, baru)
- 10 stand di titik kosong dekat pintu bangunan, berselang-seling PRE ORDER dan READY STOCK.
- 6 bentuk stand: kios beratap garis, gerobak rak, tenda kanopi, kontainer, van, lapak payung.
- Cara memilih titik:
  - Tidak boleh di jalan, rel, pagar, pohon, atau lampu (dicek dengan raycast dan posisi asli instance).
  - Tidak boleh menutup pintu, dan jarak antar stand minimal 30 m.
  - Hasilnya deterministik dan disimpan di localStorage `ftr.city.stands.v1:<jumlah places>`.
- Kaos diambil dari katalog asli (fttr-shop.js / Firestore), sama dengan Game Store: siluet warna produk ditambah desain produk.
- Interaksi:
  - Ketuk kaos: detail produk.
  - Ketuk badan stand atau prompt "LIHAT KAOS …": katalog sesuai jenis stand.
  - Kalau kategori stand sedang kosong (saat ini READY STOCK kosong), muncul toast lalu katalog kategori lainnya dibuka.
- `pickables` mendukung `userData.onTap` (onPointer di city.js).

## Stadion
- Masuk stadion besar (GBK, Old Trafford, Maguwo) atau stadion klub tidak lagi membuka ruangan 'stadiumhall' yang mirip rumah. Sekarang muncul pilihan:
  - **MASUK TRIBUN**: duduk di kursi penonton. Posisinya dicari dengan raycast ke model stadion. Kamera diatur lewat `stadCamHook`, dan layar bisa digeser untuk menoleh.
  - **MASUK LAPANGAN**: jalan bebas di rumput. `blocked()` dibatasi ke persegi lapangan, dan `camFree` mengabaikan kotak stadion.
  - Pilihan beli tiket dan kerja di stadion tetap ada.
- HUD bawah: pindah tribun/lapangan dan KELUAR. Keluar mengembalikan pemain ke depan gerbang dan memulihkan mode kamera sebelumnya.

## Debug (`?debug`)
- `__cityDbgT.room(key)`, `__cityDbgT.ins()`, `__cityDbgT.stad(id, 'tribun'|'pitch')` atau `stad()` untuk keluar.
- `__artDbg.stk()`, `FTTRStands.list()`.

## Versi
- city.js?v=78, art.js?v=12, city-gamehud.js?v=5 dan .css?v=4, city-sticker v2, city-stands v4, SW ftr-city-shell-v54.

## v55: kaos 3D seperti game
- city-hanger.js (baru) = salinan kode hanger + kaos 3D dari game.js: shirtParts, hangerGeo, buildHGeo, plainMat, drawTag, drawArtwork, drawFull, makeFull, dropFull, makeCut, loadPhoto, dan photoTick sebagai `tick`.
  - Rak game: rel besi setinggi 1,98 m, tiang 2 m, kaki. Jarak antar hanger 0,8 m, skala kaos 1,3.
  - Kaos bergoyang pelan (`sway`).
  - Tekstur desain penuh hanya untuk sekitar 12 kaos terdekat dalam radius 8 m.
- city-stands.js v5: semua bentuk stand kini memakai rak game (kios, gerobak, tenda, kontainer, van: 3–4 hanger; lapak payung: 2 hanger).
  - Ketuk kaos membuka detail produk.
  - Cache titik stand naik ke v2, karena footprint stand ikut membesar.
- Versi: city.js?v=79, SW v55.

## v56: semua stand beratap
- Fungsi `awning()` membuat atap miring berumbai dengan tiang depan.
- Atap tiap bentuk:
  - Kios: atap garis menaungi meja dan rak.
  - Gerobak: terpal miring.
  - Van: awning samping dari atap van.
  - Lapak payung: payung besar (radius 2 m) menaungi meja dan rak.
  - Tenda dan kontainer sudah beratap dari awal.
- Bentuk stand dicampur merata: tiap titik mencoba bentuk yang paling jarang dipakai dulu, dengan ukuran tapak per bentuk. Hasilnya 12 stand: 2 kios, 2 tenda, 2 kontainer, 1 van, 3 gerobak, 2 lapak payung. Cache titik naik ke `ftr.city.stands.v3`.
- Versi: city.js?v=80, city-stands v6, SW v56.

## v57: arah stand + getaran saat berjalan
- Stand menghadap JALAN terdekat. Dicek dengan 16 arah roadDist, lalu dirapikan ke kelipatan 90°. Dulu arah stand mengikuti pintu toko, sehingga sebagian menghadap ke toko. Cache titik naik ke `ftr.city.stands.v4`. Hasil uji: 12 dari 12 stand menghadap jalan.
- Getaran saat berjalan:
  - Bayangan: di HP peta bayangan dulu digambar ulang tiap 2–3 frame, sehingga bayangan karakter tertinggal dan terlihat bergetar. Sekarang selama pemain/kamera bergerak, bayangan digambar tiap frame; penghematan hanya saat diam.
  - Matahari: posisinya mengikuti pemain dan kini dikunci ke grid texel di ruang cahaya (`sunFollow`), jadi tepi bayangan tidak berkedip/"berenang".
  - Resolusi adaptif diberi jeda: turun setelah 2 kali berturut-turut < 28 fps, naik setelah 4 kali berturut-turut > 56 fps, dengan jendela ukur 2 dtk. Dulu resolusi bisa naik-turun terus, dan tiap perubahan bikin layar tersentak.
- Versi: city.js?v=81, city-stands v7, SW v57.

## v58: stand menghadap toko
- Koreksi v57. Permintaan "yang depan toko hadapnya ke toko" artinya stand harus MENGHADAP pintu toko di dekatnya, bukan ke jalan.
  - Sekarang `ry = atan2(pintu - stand)`, dirapikan ke kelipatan 90°.
  - Hasil uji: 11 dari 12 stand menghadap pintu toko terdekat. Satu sisanya (stand-9) menghadap pintu toko asalnya, sedangkan pintu toko lain kebetulan lebih dekat.
- Cache titik naik ke `ftr.city.stands.v5`. Versi: city.js?v=82, city-stands v8, SW v58.

## v59: grafiti delay + karakter tembus kamera
- Karakter tembus kamera: `update()` dulu memunculkan lagi karakter tiap frame selama mode grafiti/stiker (`fpHide` false saat FTTRArt.on). Akibatnya saat kamera grafiti maju, kepala karakter terlihat di depan kamera. Sekarang selama FTTRArt.on karakter tetap disembunyikan.
- Delay grafiti:
  - Stabilizer bawaan di city 3 → 1. Dengan stabilizer 3, ujung goresan hanya mengejar sekitar 22% jarak jari per gerakan, jadi garis tertinggal jauh di belakang jari. Simpanan lama ver<4 dengan nilai 3 ikut diubah ke 1. Nilai bisa diatur lagi lewat tombol Stabilizer.
  - Repaint tembok dibatasi 1x per frame layar (rAF, `drawLive`).
  - Lapisan karya v38 di-cache (`s.v38Dirty`); preview penghapus digambar di salinan.
- Versi: city.js?v=83, art.js?v=13, graffiti-vr v8, spray v5, SW v59.
