# Grafis baru (percobaan)

Semua tampilan baru ada di `grafis.js`, ditambah beberapa kaitan kecil yang ditandai "GRAFIS BARU".

## Kembali ke tampilan lama
- **Untuk satu perangkat:** tekan tombol ✨ di layar, lalu pilih **Lama**. Bisa juga membuka alamat dengan `?grafis=lama`.
- **Untuk semua pengunjung, tanpa mencabut kode:** di `grafis.js` ganti isi `grafisBaru` menjadi `() => false`.
- **Mencabut total:** `git revert` commit grafis ini, atau pakai isi zip cadangan `city-sebelum-grafis-c10bbea.zip` (versi asli: commit `c10bbea`).

## Mengatur suasana
Di awal `grafis.js` ada tabel `W` untuk siang, sore dan malam: arah matahari, warna, dan terang. File `grafis.js` di Game Store dan City sama persis, jadi ubah keduanya.
