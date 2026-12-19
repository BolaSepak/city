// city-sticker.js (v45) - salinan sticker.js game, mekanik sama persis; papan bisa berukuran lain (o.BW, o.BH). Asli: sticker.js - editor stiker (overlay): pilih gambar -> perkecil (hapus EXIF) -> geser/skala/putar di papan kaca -> TEMPEL.
// openSticker({wall, setPaused, toast, onClose}); wall = createWall('sticker') (papan 1024 x 1536 satuan).
const DBW = 1024, DBH = 1536;                                      // ukuran papan bawaan (sama dengan game); city boleh memberi ukuran lain lewat o.BW/o.BH
export const BW = DBW, BH = DBH;
export const STICKER_MAX = 0.5;                                  // luas satu stiker maksimal 50% luas papan (sama dengan Worker core.js)
// Perkecil (rasio tetap) bila luasnya lebih dari 50% luas papan, supaya satu stiker tidak menutup semua stiker lain
export function capSize(w, h, BW_ = DBW, BH_ = DBH) {
  w = Math.min(w, BW_); h = Math.min(h, BH_); const cap = BW_ * BH_ * STICKER_MAX, a = w * h;
  if (a > cap) { const k = Math.sqrt(cap / a) * .999; w *= k; h *= k; }
  return { w, h };
}
export function fitSize(iw, ih, max = 512) { const k = Math.min(1, max / Math.max(iw, ih)); return { w: Math.max(1, Math.round(iw * k)), h: Math.max(1, Math.round(ih * k)) }; }
// Kotak kiri-atas dari pusat + ukuran; harus berada di dalam papan (aturan Worker), rotasi dibatasi -180..180
export function boxOf(s, BW_ = DBW, BH_ = DBH) {
  const c = capSize(s.w, s.h, BW_, BH_), w = Math.max(1, Math.floor(c.w)), h = Math.max(1, Math.floor(c.h));   // dibulatkan ke bawah: luas tak pernah melewati batas
  return { x: Math.max(0, Math.min(BW_ - w, s.cx - w / 2)), y: Math.max(0, Math.min(BH_ - h, s.cy - h / 2)), w, h, rot: Math.round(((s.rot + 180) % 360 + 360) % 360 - 180) };
}
const trk = (k, d, o) => { try { window.ftrEvent && window.ftrEvent(k, d, o); } catch (e) { } };   // pelacak aktivitas (ftr-track.js)
export function openSticker(o) {
  if (!o || !o.wall) { if (o && o.toast) o.toast('Papan stiker belum siap'); return; }
  const wall = o.wall, BW = o.BW || DBW, BH = o.BH || DBH, ov = document.createElement('div');
  ov.style.cssText = 'position:fixed;inset:0;z-index:70;background:#111;color:#fff;font:13px system-ui;touch-action:none';
  if (!(document.getElementById && document.getElementById('gx-css'))) { const st = document.createElement('style'); st.id = 'gx-css'; st.textContent = '.gx-top{position:absolute;left:8px;right:8px;top:calc(env(safe-area-inset-top,0px) + 8px);display:flex;align-items:center;gap:6px;padding:6px;background:rgba(18,18,20,.82);border:1px solid rgba(255,255,255,.1);border-radius:18px}.gx-b{display:flex;align-items:center;justify-content:center;gap:6px;min-width:40px;height:40px;padding:0 10px;border:0;border-radius:12px;background:rgba(255,255,255,.08);color:#f4f4ee;font:600 12px system-ui}.gx-b:active{background:rgba(255,255,255,.2)}.gx-b.ok{background:#f3efe6;color:#111;font-weight:800}.gx-sp{flex:1}'; ((document.head || document.body).appendChild(st)); }
  if (document.body.classList) document.body.classList.add('gxon');
  ov.innerHTML = '<canvas style="position:absolute;inset:0;width:100%;height:100%;touch-action:none"></canvas><div style="position:absolute;left:50%;transform:translateX(-50%);top:calc(env(safe-area-inset-top,0px) + 66px);max-width:92%;background:#000b;padding:6px 12px;border-radius:999px;font-size:12px;text-align:center;pointer-events:none"></div><div class="gx-top"></div><input type="file" accept="image/*" style="display:none">';
  document.body.append(ov);
  const [v, msg, bar, file] = ov.children, cx = v.getContext('2d'); let alive = true, S = null, view = { s: 1, ox: 0, oy: 0 };
  if (o.setPaused) o.setPaused(true);
  const say = t => msg.textContent = t;
  function close() { alive = false; ov.remove(); if (document.body.classList) document.body.classList.remove('gxon'); if (o.setPaused) o.setPaused(false); if (o.onClose) o.onClose(); }
  /* city v54: papan tinggi (tiang listrik) tidak dikecilkan sampai mungil; lebar papan ~55% layar dan papan digeser naik/turun
     dengan menggeser jari di ruang kosong (bukan di stiker). pan = jarak gulir dalam piksel layar dari puncak papan. */
  let pan = null, panMax = 0;
  function layout() { const d = devicePixelRatio || 1, w = v.clientWidth, h = v.clientHeight; if (v.width !== w * d) { v.width = w * d; v.height = h * d; }
    const topPad = 74, bot = 16, avail = h - topPad - bot, fit = Math.min(w / BW, avail / BH) * .95, tall = BW * fit < w * .4, s = tall ? Math.min(w * .55 / BW, w * .9 / BW) : fit;
    panMax = Math.max(0, BH * s - avail); if (pan == null) pan = panMax * (o.startY == null ? .5 : o.startY); pan = Math.max(0, Math.min(panMax, pan));
    view = { s, ox: (w - BW * s) / 2, oy: panMax > 0 ? topPad + 8 - pan : topPad + (avail - BH * s) / 2, d, tall: panMax > 0, h }; }
  function render() {
    if (!alive) return; layout(); const { s, ox, oy, d } = view; cx.setTransform(d, 0, 0, d, 0, 0); cx.fillStyle = '#1a1a1a'; cx.fillRect(0, 0, v.width, v.height);
    cx.save(); cx.translate(ox, oy); cx.scale(s, s); cx.fillStyle = '#bfe0ea'; cx.fillRect(0, 0, BW, BH); wall.drawInto(cx, 0, 0, BW, BH, BW, BH);
    if (S) { cx.translate(S.cx, S.cy); cx.rotate(S.rot * Math.PI / 180); cx.globalAlpha = .95; cx.drawImage(S.img, -S.w / 2, -S.h / 2, S.w, S.h); cx.globalAlpha = 1; cx.strokeStyle = '#fff'; cx.lineWidth = 3 / s; cx.setLineDash([10 / s, 6 / s]); cx.strokeRect(-S.w / 2, -S.h / 2, S.w, S.h); }
    cx.restore();
    if (o.ruler) { const R = o.ruler; cx.fillStyle = 'rgba(255,255,255,.75)'; cx.font = '600 11px system-ui'; cx.textAlign = 'right'; cx.strokeStyle = 'rgba(255,255,255,.35)'; cx.lineWidth = 1;
      for (let m = Math.ceil(R.bottom * 2) / 2; m <= R.top + 1e-6; m += .5) { const y = oy + (R.top - m) / (R.top - R.bottom) * BH * s; if (y < 70 || y > view.h) continue; cx.beginPath(); cx.moveTo(ox - 14, y); cx.lineTo(ox - 4, y); cx.stroke(); if (Math.abs(m % 1) < 1e-6) cx.fillText(m + ' m', ox - 18, y + 4); } }
    if (view.tall) { const H = view.h - 90, k = H / (H + panMax), bh = Math.max(30, H * k), by = 82 + (H - bh) * (pan / panMax); cx.fillStyle = 'rgba(255,255,255,.18)'; cx.fillRect(v.clientWidth - 8, 82, 4, H); cx.fillStyle = 'rgba(255,255,255,.7)'; cx.fillRect(v.clientWidth - 8, by, 4, bh); }
    requestAnimationFrame(render);
  }
  const toB = (px, py) => [(px - view.ox) / view.s, (py - view.oy) / view.s];
  const P = new Map(); let g = null;
  const onSticker = (px, py) => { if (!S) return false; const [bx, by] = toB(px, py), a = -S.rot * Math.PI / 180, dx = bx - S.cx, dy = by - S.cy, lx = dx * Math.cos(a) - dy * Math.sin(a), ly = dx * Math.sin(a) + dy * Math.cos(a), pad = 24 / view.s; return Math.abs(lx) <= S.w / 2 + pad && Math.abs(ly) <= S.h / 2 + pad; };
  let panning = false;
  v.addEventListener('wheel', e => { if (view.tall) { pan += e.deltaY; e.preventDefault(); } }, { passive: false });
  v.addEventListener('pointerdown', e => { try { v.setPointerCapture(e.pointerId); } catch (_) { } P.set(e.pointerId, [e.offsetX, e.offsetY]); if (P.size === 1) panning = view.tall && !onSticker(e.offsetX, e.offsetY); if (P.size === 2 && S) { panning = false; const [a, b] = [...P.values()]; g = { d: Math.hypot(a[0] - b[0], a[1] - b[1]), a: Math.atan2(b[1] - a[1], b[0] - a[0]), w: S.w, h: S.h, rot: S.rot }; } });
  v.addEventListener('pointermove', e => {
    const o2 = P.get(e.pointerId); if (!o2) return; P.set(e.pointerId, [e.offsetX, e.offsetY]);
    if (P.size === 1 && panning) { pan -= e.offsetY - o2[1]; return; }
    if (!S) return;
    if (P.size === 2 && g) { const [a, b] = [...P.values()], k = Math.hypot(a[0] - b[0], a[1] - b[1]) / g.d; S.w = Math.max(16, Math.min(BW, g.w * k)); S.h = Math.max(16, Math.min(BH, g.h * k)); clampS(); S.rot = g.rot + (Math.atan2(b[1] - a[1], b[0] - a[0]) - g.a) * 180 / Math.PI; return; }
    if (P.size === 1) { S.cx += (e.offsetX - o2[0]) / view.s; S.cy += (e.offsetY - o2[1]) / view.s; S.cx = Math.max(Math.min(S.w, BW) / 2, Math.min(BW - Math.min(S.w, BW) / 2, S.cx)); S.cy = Math.max(0, Math.min(BH, S.cy)); }
  });
  const up = e => { P.delete(e.pointerId); g = null; }; v.addEventListener('pointerup', up); v.addEventListener('pointercancel', up);
  let capMsg = 0;
  function clampS() {                                                // batas 50% luas papan
    const c = capSize(S.w, S.h, BW, BH); if (c.w < S.w - .01) { S.w = c.w; S.h = c.h; if (Date.now() - capMsg > 2500) { capMsg = Date.now(); say('Ukuran maksimal: 50% luas papan'); } }
  }
  file.onchange = () => {
    const f = file.files && file.files[0]; if (!f) return; trk('stiker_pilih', ''); const url = URL.createObjectURL(f), im = new Image();
    im.onload = () => { const z = fitSize(im.naturalWidth, im.naturalHeight), c = document.createElement('canvas'); c.width = z.w; c.height = z.h; c.getContext('2d').drawImage(im, 0, 0, z.w, z.h);   // gambar ulang = EXIF terhapus
      URL.revokeObjectURL(url); let sw = z.w * .5, sh = z.h * .5; const kk = Math.min(1, BW * .9 / sw); sw *= kk; sh *= kk;
      const cyv = view.tall ? Math.max(sh / 2, Math.min(BH - sh / 2, ((v.clientHeight + 74) / 2 - view.oy) / view.s)) : BH / 2;
      S = { img: c, cx: BW / 2, cy: cyv, w: sw, h: sh, rot: 0 }; clampS(); say(view.tall ? 'Geser stiker = pindah · geser ruang kosong = naik/turun tiang · dua jari = ukuran + putar' : 'Geser = pindah · dua jari = ukuran + putar'); ui(); };
    im.onerror = () => say('Gambar tidak bisa dibaca.'); im.src = url;
  };
  // PNG (bukan WEBP) agar Worker bisa membaca transparansinya dan membuang stiker yang tertutup total; bila > 340 KB, resolusi diturunkan bertahap
  async function enc() {
    for (let i = 0, sc = 1; i < 8; i++, sc *= .8) {
      let c = S.img; if (sc < 1) { c = document.createElement('canvas'); c.width = Math.max(1, Math.round(S.img.width * sc)); c.height = Math.max(1, Math.round(S.img.height * sc)); c.getContext('2d').drawImage(S.img, 0, 0, c.width, c.height); }
      const b = await new Promise(r => c.toBlob(r, 'image/png')); if (b && b.size <= 340000) return b;
    }
    throw new Error('Gambar terlalu besar');
  }
  async function paste() {
    if (!S) return say('Pilih gambar dulu.');
    try { say('Mengirim…'); const b = await enc(); const bx = boxOf(S, BW, BH), j = await wall.submit('sticker', bx, b); trk('stiker_tempel', j && j.status === 'pending' ? 'menunggu admin' : 'tertempel'); if (wall.addLocal && j && j.id) await wall.addLocal({ id: j.id, seq: j.seq, kind: 'sticker', x: bx.x, y: bx.y, w: bx.w, h: bx.h, rot: bx.rot }, b); if (wall.sync) await wall.sync(true); say(j && j.status === 'pending' ? 'Terkirim · menunggu persetujuan admin' : 'Tertempel ✔'); setTimeout(close, 900); }
    catch (e) { say(e.message + (e.retryMs ? ` (${Math.ceil(e.retryMs / 1000)} dtk)` : '')); }
  }
  function ui() {
    bar.innerHTML = ''; const ic = d => '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' + d + '</svg>';
    const add = (h, f, cls = '') => { const b = document.createElement('button'); b.className = 'gx-b ' + cls; b.innerHTML = h; b.onclick = f; bar.append(b); return b; };
    add(ic('<path d="M6 6l12 12M18 6L6 18"/>'), close);
    add(ic('<rect x="3" y="4" width="18" height="16" rx="3"/><circle cx="9" cy="10" r="2"/><path d="M21 16l-5-5-8 9"/>') + '<span>Gambar</span>', () => file.click());
    if (S) { add(ic('<path d="M12 5v14M5 12h14"/>'), () => { S.w *= 1.15; S.h *= 1.15; clampS(); }); add(ic('<path d="M5 12h14"/>'), () => { S.w /= 1.15; S.h /= 1.15; });
      add(ic('<path d="M4 12a8 8 0 108-8M4 4v5h5"/>'), () => S.rot -= 15); add(ic('<path d="M20 12a8 8 0 11-8-8M20 4v5h-5"/>'), () => S.rot += 15); }
    bar.append(Object.assign(document.createElement('span'), { className: 'gx-sp' }));
    if (S) add(ic('<path d="M5 12.5l4.5 4.5L19 7.5"/>') + '<span>TEMPEL</span>', paste, 'ok');
  }
  say(o.hint || 'Pilih gambar stiker (PNG/JPG/WEBP).'); ui(); render();
}
