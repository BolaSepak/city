// city-v38-sticker.js — editor stiker diport dari sticker.js game (v40):
// pilih gambar -> perkecil (hapus EXIF) -> geser/skala/putar 2 jari di papan -> batas luas 50% -> TEMPEL.
import { GX_CSS } from './city-v38-spray.js?v=2';
export const BW = 1024, BH = 1536;
export const STICKER_MAX = 0.5;
export function capSize(w, h, BW_ = BW, BH_ = BH) {
  w = Math.min(w, BW_); h = Math.min(h, BH_); const cap = BW_ * BH_ * STICKER_MAX, a = w * h;
  if (a > cap) { const k = Math.sqrt(cap / a) * .999; w *= k; h *= k; }
  return { w, h };
}
export function fitSize(iw, ih, max = 512) {
  const k = Math.min(1, max / Math.max(iw, ih));
  return { w: Math.max(1, Math.round(iw * k)), h: Math.max(1, Math.round(ih * k)) };
}
export function boxOf(s, BW_ = BW, BH_ = BH) {
  const c = capSize(s.w, s.h, BW_, BH_), w = Math.max(1, Math.floor(c.w)), h = Math.max(1, Math.floor(c.h));
  return {
    x: Math.max(0, Math.min(BW_ - w, s.cx - w / 2)),
    y: Math.max(0, Math.min(BH_ - h, s.cy - h / 2)),
    w, h,
    rot: Math.round(((s.rot + 180) % 360 + 360) % 360 - 180)
  };
}
const trk = (k, d, o) => { try { window.ftrEvent && window.ftrEvent(k, d, o); } catch (e) { } };

export function openSticker(o) {
  if (!o || !o.wall) { if (o && o.toast) o.toast('Papan stiker belum siap'); return; }
  const wall = o.wall, W_ = o.W || BW, H_ = o.H || BH, bg = o.bg || '#bfe0ea';
  const ov = document.createElement('div');
  ov.className = 'gx';
  ov.style.cssText = 'position:fixed;inset:0;z-index:75;background:#111;color:#fff;font:13px system-ui;touch-action:none;pointer-events:auto';
  if (!document.getElementById('gx-css')) {
    const st = document.createElement('style'); st.id = 'gx-css'; st.textContent = GX_CSS;
    (document.head || document.body).appendChild(st);
  }
  document.body.classList.add('gxon', 'street-art');
  ov.innerHTML = '<canvas style="position:absolute;inset:0;width:100%;height:100%;touch-action:none"></canvas><div style="position:absolute;left:50%;transform:translateX(-50%);top:calc(env(safe-area-inset-top,0px) + 66px);max-width:92%;background:rgba(0,0,0,.72);padding:6px 12px;border-radius:999px;font-size:12px;text-align:center;pointer-events:none"></div><div class="gx-top"></div><input type="file" accept="image/*" style="display:none">';
  document.body.append(ov);
  const [v, msg, bar, file] = ov.children, cx = v.getContext('2d');
  let alive = true, S = null, busy = false, view = { s: 1, ox: 0, oy: 0 };
  if (o.setPaused) o.setPaused(true);
  const say = t => { msg.textContent = t; msg.style.display = t ? 'block' : 'none'; };

  function close() {
    if (!alive) return;
    alive = false; ov.remove();
    document.body.classList.remove('gxon', 'street-art');
    if (o.setPaused) o.setPaused(false);
    if (o.onClose) o.onClose();
  }
  function layout() {
    const d = devicePixelRatio || 1, w = v.clientWidth, h = v.clientHeight;
    if (v.width !== Math.round(w * d) || v.height !== Math.round(h * d)) { v.width = Math.round(w * d); v.height = Math.round(h * d); }
    const topPad = 74, s = Math.min(w / W_, Math.max(80, h - topPad) / H_) * .94;
    view = { s, ox: (w - W_ * s) / 2, oy: topPad + (h - topPad - H_ * s) / 2, d };
  }
  function render() {
    if (!alive) return;
    layout();
    const { s, ox, oy, d } = view;
    cx.setTransform(d, 0, 0, d, 0, 0);
    cx.fillStyle = '#18181b'; cx.fillRect(0, 0, v.clientWidth, v.clientHeight);
    cx.save(); cx.translate(ox, oy); cx.scale(s, s);
    if (o.baseCanvas) cx.drawImage(o.baseCanvas, 0, 0, W_, H_);
    else { cx.fillStyle = bg; cx.fillRect(0, 0, W_, H_); }
    if (wall.drawInto) wall.drawInto(cx, 0, 0, W_, H_, W_, H_);
    if (S) {
      cx.translate(S.cx, S.cy); cx.rotate(S.rot * Math.PI / 180);
      cx.globalAlpha = .95; cx.drawImage(S.img, -S.w / 2, -S.h / 2, S.w, S.h); cx.globalAlpha = 1;
      cx.strokeStyle = '#fff'; cx.lineWidth = 3 / s; cx.setLineDash([10 / s, 6 / s]);
      cx.strokeRect(-S.w / 2, -S.h / 2, S.w, S.h);
    }
    cx.restore();
    requestAnimationFrame(render);
  }
  const P = new Map(); let g = null;
  v.addEventListener('pointerdown', e => {
    v.setPointerCapture && v.setPointerCapture(e.pointerId);
    P.set(e.pointerId, [e.offsetX, e.offsetY]);
    if (P.size === 2 && S) {
      const [a, b] = [...P.values()];
      g = { d: Math.max(1, Math.hypot(a[0] - b[0], a[1] - b[1])), a: Math.atan2(b[1] - a[1], b[0] - a[0]), w: S.w, h: S.h, rot: S.rot };
    }
  });
  v.addEventListener('pointermove', e => {
    const o2 = P.get(e.pointerId); if (!o2 || !S) return;
    P.set(e.pointerId, [e.offsetX, e.offsetY]);
    if (P.size === 2 && g) {
      const [a, b] = [...P.values()], k = Math.hypot(a[0] - b[0], a[1] - b[1]) / g.d;
      S.w = Math.max(16, Math.min(W_, g.w * k)); S.h = Math.max(16, Math.min(H_, g.h * k));
      clampS(); S.rot = g.rot + (Math.atan2(b[1] - a[1], b[0] - a[0]) - g.a) * 180 / Math.PI;
      return;
    }
    if (P.size === 1) {
      S.cx = Math.max(0, Math.min(W_, S.cx + (e.offsetX - o2[0]) / view.s));
      S.cy = Math.max(0, Math.min(H_, S.cy + (e.offsetY - o2[1]) / view.s));
    }
  });
  const up = e => { P.delete(e.pointerId); g = null; };
  v.addEventListener('pointerup', up); v.addEventListener('pointercancel', up);

  let capMsg = 0;
  function clampS() {
    const c = capSize(S.w, S.h, W_, H_);
    if (c.w < S.w - .01) {
      S.w = c.w; S.h = c.h;
      if (Date.now() - capMsg > 2500) { capMsg = Date.now(); say('Ukuran maksimal: 50% luas papan'); }
    }
  }
  file.onchange = () => {
    const f = file.files && file.files[0]; file.value = ''; if (!f) return;
    trk('stiker_pilih', '');
    const url = URL.createObjectURL(f), im = new Image();
    im.onload = () => {
      const z = fitSize(im.naturalWidth, im.naturalHeight), c = document.createElement('canvas');
      c.width = z.w; c.height = z.h; c.getContext('2d').drawImage(im, 0, 0, z.w, z.h);
      URL.revokeObjectURL(url);
      const initW = Math.min(W_ * .45, z.w * (W_ / 1024)), initH = initW * (z.h / z.w);
      S = { img: c, cx: W_ / 2, cy: H_ / 2, w: initW, h: initH, rot: 0 };
      clampS(); say('Geser = pindah · dua jari = ukuran + putar'); ui();
    };
    im.onerror = () => { URL.revokeObjectURL(url); say('Gambar tidak bisa dibaca.'); };
    im.src = url;
  };
  async function enc() {
    for (let i = 0, sc = 1; i < 8; i++, sc *= .8) {
      let c = S.img;
      if (sc < 1) {
        c = document.createElement('canvas');
        c.width = Math.max(1, Math.round(S.img.width * sc));
        c.height = Math.max(1, Math.round(S.img.height * sc));
        c.getContext('2d').drawImage(S.img, 0, 0, c.width, c.height);
      }
      const b = await new Promise(r => c.toBlob(r, 'image/png'));
      if (b && b.size <= 340000) return b;
    }
    throw new Error('Gambar terlalu besar');
  }
  async function paste() {
    if (busy) return;
    if (!S) return say('Pilih gambar dulu.');
    busy = true; ui();
    try {
      say('Mengirim…');
      const b = await enc(), bx = boxOf(S, W_, H_), j = await wall.submit('sticker', bx, b);
      trk('stiker_tempel', j && j.status === 'pending' ? 'menunggu admin' : 'tertempel');
      if (wall.addLocal && j && j.id) await wall.addLocal({ id: j.id, seq: j.seq, kind: 'sticker', x: bx.x, y: bx.y, w: bx.w, h: bx.h, rot: bx.rot }, b);
      if (wall.sync) await wall.sync(true);
      say(j && j.status === 'pending' ? 'Terkirim · menunggu persetujuan admin' : 'Tertempel ✔');
      setTimeout(close, 800);
    } catch (e) {
      busy = false; ui();
      say((e && e.message ? e.message : 'Gagal menempel') + (e && e.retryMs ? ` (${Math.ceil(e.retryMs / 1000)} dtk)` : ''));
    }
  }
  function ui() {
    bar.innerHTML = '';
    const ic = d => '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' + d + '</svg>';
    const add = (h, f, cls = '') => { const b = document.createElement('button'); b.className = 'gx-b ' + cls; b.innerHTML = h; b.onclick = f; bar.append(b); return b; };
    add(ic('<path d="M6 6l12 12M18 6L6 18"/>'), close);
    add(ic('<rect x="3" y="4" width="18" height="16" rx="3"/><circle cx="9" cy="10" r="2"/><path d="M21 16l-5-5-8 9"/>') + '<span>Gambar</span>', () => file.click());
    if (S) {
      add(ic('<path d="M12 5v14M5 12h14"/>'), () => { S.w *= 1.15; S.h *= 1.15; clampS(); });
      add(ic('<path d="M5 12h14"/>'), () => { S.w = Math.max(16, S.w / 1.15); S.h = Math.max(16, S.h / 1.15); });
      add(ic('<path d="M4 12a8 8 0 108-8M4 4v5h5"/>'), () => { S.rot -= 15; });
      add(ic('<path d="M20 12a8 8 0 11-8-8M20 4v5h-5"/>'), () => { S.rot += 15; });
    }
    bar.append(Object.assign(document.createElement('span'), { className: 'gx-sp' }));
    if (S) { const ok = add(busy ? '…' : ic('<path d="M5 12.5l4.5 4.5L19 7.5"/>') + '<span>TEMPEL</span>', paste, 'ok'); ok.disabled = busy; }
  }
  say('Pilih gambar stiker (PNG/JPG/WEBP).'); ui(); render();
}
