# HANDOFF CITY v51 (19 Des 2026) - panel MUSIK & CHAT (game + city) + chat lintas game & city
Permintaan pemilik: panel suara disederhanakan (mute & volume kiri-kanan satu baris), di bawahnya chat antar pengguna;
penyimpanan pakai Cloudflare; city BELUM multiplayer, tapi bisa chat antar game & city; ikon speaker diganti lambang musik + chat.

## Berkas
- chat-worker/ (BARU): Worker "fvck-chat" + Durable Object ChatRoom (SQLite). README = cara deploy. tests/core.test.mjs.
- city-chat.js (BARU) = chat.js di repo game (SAMA PERSIS). CHAT_API bawaan https://fvck-chat.bolasepak.workers.dev (ASUMSI subdomain
  sama dengan Worker multiplayer; ganti di kedua repo bila beda). Sebelum Worker di-deploy, status chat = "chat segera hadir".
- city-gamehud.js v4 / css v3: panel "musik & chat" (video, mute bulat + volume satu baris, chat), ikon tombol = gelembung chat + not musik,
  garis merah saat suara mati, titik merah jumlah pesan belum dibaca. Ketik di chat tidak menggerakkan karakter.
- city-music.js v2: tombol mute hanya ikon 🔊/🔇 (+aria-label). SW v51.
- Repo game (fvcktherules3404-sketch/game): chat.js (baru), index.html (panel & ikon), music.js v3 (ikon mute), game.js (createChat, ikon muted), style.css.

## Uji
- Worker lokal (wrangler dev, Durable Object + SQLite asli): 12/12 (riwayat, game<->city, label sumber, spam/ulang/tidak valid ditolak,
  asal asing 403, admin tanpa kunci 401, riwayat bertahan setelah sambung ulang). core 14/14.
- Browser (game :5174 + city :5173 ke Worker lokal): 12/12 (ikon, tersambung, mute+volume satu baris, kirim city -> game dengan label,
  titik belum dibaca, balasan game -> city, ketik tidak menggerakkan karakter, mute mencoret ikon). Tanpa error JS.
BELUM: Worker belum di-deploy (konektor Cloudflare tidak termuat di sesi ini) -> pemilik deploy (README) lalu cek alamat CHAT_API.
