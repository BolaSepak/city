# fvck-chat - chat bersama Game Store + City (Cloudflare Worker + Durable Object)
Satu ruang chat "global". Riwayat 120 pesan terakhir di SQLite Durable Object. Batas: 1 pesan/1,5 dtk & 8/menit per koneksi,
teks maks 200, nama 2-24 huruf/angka, pesan ulang ditolak, hanya dari domain game/city (ALLOWED_ORIGINS).
Klien: city-chat.js (city) = chat.js (game), berkas SAMA PERSIS. Alamat Worker di CHAT_API (baris paling atas berkas itu),
bawaan https://fvck-chat.bolasepak.workers.dev - ganti di KEDUA repo bila subdomain workers.dev akunmu berbeda.

## Deploy (sekali saja)
Termux -> Ubuntu (proot):
    cd ~/city && git pull && cd chat-worker
    npx wrangler login          # buka tautan di browser HP, izinkan
    npx wrangler deploy         # catat alamat yang tercetak: https://fvck-chat.<subdomain>.workers.dev
Opsional, kunci admin untuk hapus pesan:  npx wrangler secret put ADMIN_KEY
    hapus satu pesan:  curl -X POST https://.../admin/del -H "Authorization: Bearer KUNCI" -d '{"id":"<id>"}'
    kosongkan semua:   curl -X POST https://.../admin/clear -H "Authorization: Bearer KUNCI"

## Uji
    node tests/core.test.mjs                         # aturan (14 cek)
    npx wrangler dev --local                         # Worker lokal di :8787
