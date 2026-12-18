// core.js - aturan chat (murni, diuji di Node). Dipakai worker.js (Cloudflare Durable Object).
export const MAX_TEXT = 200, MAX_NAME = 24, KEEP = 120, HIST = 60, MAX_CONN = 300;
export const SOURCES = ['game', 'city'];
// nama: huruf/angka/spasi/._- ; dirapikan, kosong -> null
export function cleanName(v) {
  if (typeof v !== 'string') return null;
  const s = v.normalize('NFKC').replace(/[^\p{L}\p{N} ._\-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, MAX_NAME);
  return s.length >= 2 ? s : null;
}
// teks: tanpa karakter kontrol, spasi dirapikan, maks 200; kosong -> null
export function cleanText(v) {
  if (typeof v !== 'string') return null;
  const s = v.normalize('NFKC').replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, MAX_TEXT);
  return s.length ? s : null;
}
// pesan masuk dari klien -> {n, x} atau null
export function parseIn(raw) {
  if (typeof raw !== 'string' || raw.length > 2048) return null;
  let m; try { m = JSON.parse(raw); } catch (e) { return null; }
  if (!m || m.t !== 'msg') return null;
  const n = cleanName(m.n), x = cleanText(m.x);
  return n && x ? { n, x } : null;
}
// batas laju per koneksi: maks 1 pesan / 1,5 dtk dan 8 pesan / menit. r = {last, win, n}; kembalikan alasan tolak atau ''
export function rateCheck(r, now) {
  if (now - r.last < 1500) return 'Pelan-pelan, tunggu sebentar.';
  if (now - r.win > 60000) { r.win = now; r.n = 0; }
  if (r.n >= 8) return 'Terlalu banyak pesan, tunggu satu menit.';
  r.last = now; r.n++; return '';
}
// pesan sama berturut-turut dari koneksi yang sama ditolak (anti spam salin-tempel)
export const isRepeat = (prev, x) => !!prev && prev.toLowerCase() === x.toLowerCase();
