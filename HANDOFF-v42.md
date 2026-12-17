# HANDOFF CITY v42 (17 Des 2026)
- Lebar bangunan x1.5 (city-layout.js D0.w*1.5; tempat bernama 1.25->1.875 di city.js), tinggi x1.5 (g.scale.y / jumlah lantai tower). Stadion tidak diubah.
- Pagar bata keliling + penyambung antar bangunan: art.js addFences() (H=1.7, M=jarak dari bangunan).
- Tembok grafiti 4.6 -> 2.8 m; halaman grafiti maks 3 -> 6.
- Default HD + bayangan (kunci simpanan baru gfx2/q2), auto-ringan & auto-matikan bayangan dibuang.
- Cache: city.js v68, art.js v6, layout v34, SW v42.
BELUM: belum dilihat di browser/HP (hanya cek sintaks + uji penempatan: 60 lot, semua tempat bernama dapat posisi).
Cek: pagar menembus/menghalangi pintu, FPS di HP, grafiti lama di tembok yang kini pendek, tembok courtyard-4..6 tersimpan atau tidak.

## Upload lewat Termux (repo BolaSepak/city)
ATURAN UNTUK ASISTEN BERIKUTNYA: setiap kirim zip baru (city-vNN.zip), sertakan perintah upload di bawah dengan NN disesuaikan dengan nama file, dan perbarui handoff (HANDOFF-vNN.md).

Pertama kali saja:

    pkg update -y && pkg install -y git unzip
    termux-setup-storage
    git config --global user.name "BolaSepak"
    git config --global user.email "fucktherules3404@gmail.com"
    git config --global credential.helper store
    cd ~ && git clone https://github.com/BolaSepak/city.git

Setiap upload (ganti angka 42 sesuai nama zip):

    cd ~/city && git pull && unzip -o ~/storage/downloads/city-v42.zip && git add -A && git commit -m "city v42" && git push

Username: BolaSepak. Password: token GitHub (github.com/settings/tokens, classic, centang repo). JANGAN tulis token di handoff atau chat.
Jika file game ada di subfolder repo, cd ke situ sebelum unzip. Jika zip terunduh dengan nama lain, mis. "city-v42 (1).zip", pakai nama itu dalam tanda kutip.
