/* city-gamehud.js (v48) - HUD city PERSIS game: bilah atas ☰ · cara gerak (v87) | katalog · teleport · 📱 · tpv · 🔊 · tas, tombol E + prompt "TAP · …",
   analog krem, toast kuning. Isi HUD kota lama (bar pemain, menu kotak-kotak, chat, peta, kamera, mode ringan, karakter, zoom)
   pindah ke menu ☰ kiri atas. Tombol tpv berganti tpv -> fpv -> 2.5d. Teleport: ketuk peta, lalu TELEPORT KE SINI.
   Tidak mengubah logika kota: tombol lama disembunyikan dan dipanggil (click) dari sini. */
import { createMusic } from './city-music.js?v=2';
import { createChat } from './city-chat.js?v=2';
import { createProfile, PERSON } from './ftr-profile.js?v=2';
const ICON_MC = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 4.5h16v11.5H11l-5 4v-4H4z"/><path d="M13.2 7v5.3"/><circle cx="11.5" cy="12.4" r="1.8"/><path d="M13.2 7l2.8 1"/></svg>';   // musik + chat

const $ = s => document.querySelector(s);
const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
const touch = matchMedia('(pointer:coarse)').matches || 'ontouchstart' in window;
const BAG = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 8h14l-1 12H6L5 8z"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/></svg>';
const trk = (k, d) => { try { window.ftrEvent && window.ftrEvent(k, d || ''); } catch (e) { } };

function boot() {
  if (document.getElementById('ghud')) return;
  document.body.classList.add('ghud'); if (touch) document.body.classList.add('g-touch');
  if (!document.querySelector('link[href^="city-gamehud.css"]')) { const l = el('link'); l.rel = 'stylesheet'; l.href = 'city-gamehud.css?v=5'; document.head.appendChild(l); }

  // ---------- bilah atas + prompt + E + musik ----------
  const hud = el('div'); hud.id = 'ghud';
  hud.innerHTML = `<div class="g-top">
    <button class="hb" id="gMenu" aria-label="Profil &amp; menu" aria-expanded="false">${PERSON}</button>
    <button class="hb" id="moveBtn" aria-label="Cara gerak: analog atau gerak HP"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="7" y="2.5" width="10" height="19" rx="2.5"/><path d="M11 18.5h2"/><path d="M3 9.5l-1.5 2.5L3 14.5M21 9.5l1.5 2.5-1.5 2.5"/></svg></button>
    <span class="grow"></span>
    <button class="hb" id="gCat">katalog</button>
    <button class="hb" id="gTeleBtn">teleport</button>
    <button class="hb" id="gPhone" aria-label="Buka HP">📱</button>
    <button class="hb" id="gView" aria-label="Ganti sudut pandang">tpv</button>
    <button class="hb" id="bMute" aria-label="Musik dan chat" aria-expanded="false">${ICON_MC}</button>
    <button class="hb" id="gCart" aria-label="Tas belanja">${BAG}<b id="gCartN" hidden>0</b></button>
  </div>
  <div id="gPrompt" hidden></div>
  <button id="gRun" aria-label="Lari" aria-pressed="false">lari</button>
  <button id="gAct" aria-label="Aksi">E</button>`;
  document.body.appendChild(hud);
  const snd = el('div'); snd.id = 'snd'; snd.className = 'off'; snd.setAttribute('role', 'dialog'); snd.setAttribute('aria-label', 'Musik dan chat');
  snd.innerHTML = `<div class="snd-head"><b>musik &amp; chat</b><button id="sndX" aria-label="Tutup">✕</button></div>
    <div id="ytBox"><div id="ytP"></div></div><p id="sndInfo">Belum ada musik yang dipilih admin.</p>
    <div class="snd-row"><button id="sndMute" aria-label="Matikan suara">🔊</button><input id="sndVol" type="range" min="0" max="100" step="5" value="100" aria-label="Volume"></div>
    <div id="chatBox"></div>`;
  document.body.appendChild(snd);

  // ---------- musik (sama dengan game) ----------
  let muted = false; try { muted = localStorage.getItem('ftr.city.mute') === '1'; } catch (e) { }
  let music = null;
  const setMute = m => { muted = m; window.FTTRMuted = m; try { localStorage.setItem('ftr.city.mute', m ? '1' : '0'); } catch (e) { } $('#bMute').classList.toggle('muted', m); music && music.apply(); };
  try { music = createMusic({ $, isMuted: () => muted, setMuted: setMute }); } catch (e) { console.warn('musik', e); }
  setMute(muted);
  // ---------- chat bersama game & city (Worker fvck-chat) ----------
  let chat = null; try { chat = createChat({ el: $('#chatBox'), src: 'city', badge: $('#bMute'), getName: () => (window.FTTRCity && window.FTTRCity.name && window.FTTRCity.name()) || '' }); } catch (e) { console.warn('chat', e); }
  new MutationObserver(() => { chat && chat.open(!snd.classList.contains('off')); }).observe(snd, { attributes: true, attributeFilter: ['class'] });
  const unlock = () => { removeEventListener('pointerdown', unlock, true); try { music && music.start(); } catch (e) { } };
  addEventListener('pointerdown', unlock, true);                     // sentuhan pertama = izin suara (game: tombol PLAY)

  // ---------- katalog + tas (fttr-shop.js, sama dengan Game Store) ----------
  const shop = () => (window.FTTRShopEnsure ? window.FTTRShopEnsure() : import('./fttr-shop.js?v=33'));
  $('#gCat').onclick = () => { trk('katalog', 'kota'); shop().then(m => m && m.openCatalog && m.openCatalog('all')).catch(() => toast('Katalog belum bisa dimuat.')); };
  $('#gCart').onclick = () => { shop().then(m => m && m.openCart && m.openCart()).catch(() => toast('Tas belum bisa dimuat.')); };
  const cartN = () => { try { const c = JSON.parse(localStorage.getItem('fvckgame.cart') || localStorage.getItem('ftr.city.cart') || '[]'); return Array.isArray(c) ? c.reduce((n, i) => n + (i.qty || 0), 0) : 0; } catch (e) { return 0; } };
  let shopMod = null; shop().then(m => { shopMod = m; }).catch(() => { });
  const syncCart = () => { const n = shopMod && shopMod.cartCount ? shopMod.cartCount() : cartN(), b = $('#gCartN'); b.hidden = !n; b.textContent = n; };

  // ---------- HP ----------
  $('#gPhone').onclick = () => { const b = $('#phoneBtn'); b && b.click(); };

  // ---------- sudut pandang: tpv -> fpv -> 2.5d ----------
  const vb = s => document.querySelector('.vw-b' + s);
  const viewNow = () => !document.body.classList.contains('view-chase') ? '2.5d' : (vb('[data-fp]') && vb('[data-fp]').classList.contains('on') ? 'fpv' : 'tpv');
  const setView = v => {
    const cur = viewNow(); if (cur === v) return;
    if (v === '2.5d') { vb('[data-m="iso"]') && vb('[data-m="iso"]').click(); }
    else { if (cur === '2.5d') vb('[data-m="chase"]') && vb('[data-m="chase"]').click(); const fpOn = vb('[data-fp]') && vb('[data-fp]').classList.contains('on'); if ((v === 'fpv') !== fpOn) vb('[data-fp]') && vb('[data-fp]').click(); }
  };
  $('#gView').onclick = () => { const n = { tpv: 'fpv', fpv: '2.5d', '2.5d': 'tpv' }[viewNow()]; setView(n); setTimeout(syncView, 60); };
  const syncView = () => { const v = viewNow(), b = $('#gView'); if (b.textContent !== v) b.textContent = v; };

  // ---------- menu ☰ ----------
  const drawer = el('aside'); drawer.id = 'gDrawer'; drawer.hidden = true; drawer.setAttribute('aria-label', 'Menu kota');
  document.body.appendChild(drawer);
  const stats = $('#hudStats');
  const proxy = (sel, icon, label, opt = {}) => { const src = typeof sel === 'string' ? document.querySelector(sel) : sel; if (!src || src.hidden) return null;
    const b = el('button', opt.on ? 'on' : '', `<i>${icon}</i><span>${label}</span>`); b.onclick = () => { if (opt.close !== false) closeMenu(); src.click(); }; return b; };
  function buildMenu() {
    drawer.textContent = '';
    const head = el('div', 'g-head', `<img src="logo.png" alt=""><div><b>fvcktherules city</b><small>${($('#districtName') && $('#districtName').textContent) || ''}</small></div>`);
    const x = el('button', 'x', '✕'); x.setAttribute('aria-label', 'Tutup menu'); x.onclick = closeMenu; head.append(x); drawer.append(head);
    const pb = el('div', 'g-prof'); drawer.append(el('h3', '', 'profil'), pb); prof.mount(pb);   // v49: profil akun toko (masuk, riwayat beli, ganti kaos)
    if (stats) { stats.classList.add('g-in'); drawer.append(el('h3', '', 'pemain')); drawer.append(stats); }
    const g1 = el('div', 'g-grid');
    [proxy('[data-app="map"]', '📍', 'peta'), proxy('[data-app="travel"]', '🚌', 'travel'), proxy('[data-app="football"]', '⚽', 'bola'),
     proxy('[data-tryon]', '👕', 'kaos'), proxy('[data-app="jobs"]', '💼', 'kerja'), proxy('#phoneBtn', '📱', 'hp'),
     proxy('#onlineBtn', '💬', 'chat'), proxy('#mapBtn', '🗺️', 'daftar tempat')].forEach(b => b && g1.append(b));
    drawer.append(el('h3', '', 'menu'), g1);
    const dk = a => document.querySelector('.dock .dk[data-act="' + a + '"]');
    const g2 = el('div', 'g-grid');
    const charOn = dk('char') && dk('char').getAttribute('aria-pressed') !== 'false' && !dk('char').classList.contains('off');
    [proxy(dk('upload'), '📷', 'upload foto'), proxy(dk('realmap'), '🗺', 'peta nyata'), proxy(dk('quality'), '⚡', 'mode ringan'),
     proxy(dk('char'), '🧍', charOn ? 'karakter: on' : 'karakter: off', { on: charOn }), proxy('#gfxBtn', '✨', 'kualitas gambar')].forEach(b => b && g2.append(b));
    drawer.append(el('h3', '', 'lainnya'), g2);
    if (viewNow() === '2.5d') {
      const g3 = el('div', 'g-grid');
      [proxy('#zoomIn', '＋', 'perbesar', { close: false }), proxy('#zoomOut', '－', 'perkecil', { close: false }), proxy('#cameraReset', '⌖', 'pusatkan', { close: false }), proxy('#cameraFollow', '👣', 'ikuti')].forEach(b => b && g3.append(b));
      drawer.append(el('h3', '', 'kamera 2.5d'), g3);
    }
  }
  const prof = createProfile({ fbUrl: 'https://fucktherules.my.id/firebase.js?v=20261045', toast: m => toast(m), trk,
    onTryOn: () => { closeMenu(); const t = document.querySelector('[data-tryon]'); if (t) t.click(); } });   /* URL firebase.js = sama dgn fttr-shop.js (status login ikut sama) */
  prof.onAuth(() => prof.paintBtn($('#gMenu')));
  const openMenu = () => { buildMenu(); drawer.hidden = false; $('#gMenu').setAttribute('aria-expanded', 'true'); $('#gMenu').classList.add('on'); };
  function closeMenu() { drawer.hidden = true; $('#gMenu').setAttribute('aria-expanded', 'false'); $('#gMenu').classList.remove('on'); }
  $('#gMenu').onclick = e => { e.stopPropagation(); drawer.hidden ? openMenu() : closeMenu(); };
  document.addEventListener('pointerdown', e => { if (!drawer.hidden && !drawer.contains(e.target) && !e.target.closest('#gMenu')) closeMenu(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') closeMenu(); });

  // ---------- E + prompt (game: PRESS E / TAP · …) ----------
  const P = $('#gPrompt'), pre = touch ? 'TAP · ' : 'PRESS E · ';
  let act = null;
  const vis = e => e && !e.hidden && e.isConnected;
  function pick() {
    const ne0 = $('#nearbyEntryPrompt'); if (vis(ne0) && ne0.dataset.near === 'door') { const n = (ne0.querySelector('strong') && ne0.querySelector('strong').textContent || '').trim(); return { t: 'MASUK ' + n.toUpperCase(), go: () => ne0.click() }; }   // v54: tepat di depan pintu, masuk didahulukan dari tembok grafiti
    const sn = window.FTTRStands && window.FTTRStands.near && window.FTTRStands.near(); if (sn) return sn;   // v54: stand pop-up kaos
    const art = $('#artPrompt'); if (vis(art)) { const s = /STICKER|STIKER/i.test(art.textContent) ? 'TEMPEL STIKER' : 'LUKIS TEMBOK'; return { t: s, go: () => art.click() }; }
    const pit = window.FTTRPitch;                                     // game: di dalam lapangan muncul tombol "pinalti"; E = tendang bola
    if (pit && pit.inField && pit.inField() && !(pit.state && pit.state.active)) return { t: 'pinalti', raw: true, go: () => pit.start() };
    const ne = $('#nearbyEntryPrompt'); if (vis(ne)) { const n = (ne.querySelector('strong') && ne.querySelector('strong').textContent || '').trim(); return { t: 'MASUK ' + n.toUpperCase(), go: () => ne.click() }; }
    return null;
  }
  const busy = () => { const pc = $('#placeCard'), nm = $('#noticeModal'); return (pc && !pc.hidden) || (nm && !nm.hidden) || busy0(); };
  const busy0 = () => !drawer.hidden || !$('#gTele').hidden || !snd.classList.contains('off') || document.body.classList.contains('street-art');
  function tick() {
    act = busy() ? null : pick();
    if (act) { const t = act.raw ? act.t : pre + act.t; if (P.textContent !== t) P.textContent = t; P.hidden = false; } else P.hidden = true;
    const pen = window.FTTRPenalty; document.body.classList.toggle('g-pen', !!(pen && pen.state && pen.state.active));
    syncView(); syncCart(); syncRun();
  }
  // ---------- lari: ketuk = lari terus, ketuk lagi = jalan biasa (sembunyi saat naik kendaraan; mode grafiti menyembunyikan seluruh #ghud) ----------
  const runBtn = $('#gRun');
  function syncRun() { const c = window.FTTRCity, on = c.running(); runBtn.hidden = !c.canRun(); runBtn.classList.toggle('on', on); runBtn.setAttribute('aria-pressed', on ? 'true' : 'false'); }
  runBtn.onclick = () => { window.FTTRCity.setRun(!window.FTTRCity.running()); syncRun(); };
  setInterval(tick, 160);
  const doAct = e => { if (e) e.preventDefault(); if (act) { const a = act; act = null; P.hidden = true; a.go(); } };
  const eAct = e => { if (e) e.preventDefault(); const pit = window.FTTRPitch; if (pit && pit.kickE && pit.kickE()) return; if (act && act.raw) return; doAct(); };
  P.addEventListener('pointerdown', doAct); $('#gAct').addEventListener('pointerdown', eAct);
  addEventListener('keydown', e => { if (/INPUT|SELECT|TEXTAREA/.test(e.target.tagName)) return; if (e.key.toLowerCase() === 'e') eAct(e); });

  // ---------- teleport: peta kota, ketuk lokasi lalu TELEPORT KE SINI ----------
  const tp = el('div'); tp.id = 'gTele'; tp.hidden = true;
  tp.innerHTML = `<div class="t-sheet" role="dialog" aria-modal="true" aria-label="Teleport"><div class="t-bar"><span>teleport</span><button class="t-zi" aria-label="Perbesar">＋</button><button class="t-zo" aria-label="Perkecil">－</button><button class="t-x" aria-label="Tutup">✕</button></div>
    <div class="t-map"><canvas></canvas></div><div class="t-foot"><small class="t-msg">Ketuk lokasi tujuan di peta.</small><button class="t-go" disabled>teleport ke sini</button></div></div>`;
  document.body.appendChild(tp);
  const cv = tp.querySelector('canvas'), cx = cv.getContext('2d'), msg = tp.querySelector('.t-msg'), go = tp.querySelector('.t-go');
  let M = null, view = { s: 1, ox: 0, oy: 0 }, pick2 = null, drag = null, pin = null;
  const P2 = new Map();
  function fit() { const r = cv.getBoundingClientRect(), d = devicePixelRatio || 1; cv.width = Math.round(r.width * d); cv.height = Math.round(r.height * d); if (!M) return; const s = Math.min(r.width / M.w, r.height / M.h); view = { s, ox: (r.width - M.w * s) / 2, oy: (r.height - M.h * s) / 2, d }; }
  const w2s = (x, z) => [view.ox + (x - M.bounds.x1) / (M.bounds.x2 - M.bounds.x1) * M.w * view.s, view.oy + (z - M.bounds.z1) / (M.bounds.z2 - M.bounds.z1) * M.h * view.s];
  const s2w = (sx, sy) => [M.bounds.x1 + (sx - view.ox) / (M.w * view.s) * (M.bounds.x2 - M.bounds.x1), M.bounds.z1 + (sy - view.oy) / (M.h * view.s) * (M.bounds.z2 - M.bounds.z1)];
  function draw() {
    if (tp.hidden) return; const d = view.d || 1; cx.setTransform(d, 0, 0, d, 0, 0); cx.clearRect(0, 0, cv.width, cv.height);
    if (!M) { requestAnimationFrame(draw); return; }
    cx.imageSmoothingEnabled = true; cx.drawImage(M.img, view.ox, view.oy, M.w * view.s, M.h * view.s);
    const me = window.FTTRCity && window.FTTRCity.pos && window.FTTRCity.pos();
    if (me) { const [a, b] = w2s(me.x, me.z); cx.fillStyle = '#ffca1f'; cx.strokeStyle = '#111'; cx.lineWidth = 2.5; cx.beginPath(); cx.arc(a, b, 8, 0, 6.283); cx.fill(); cx.stroke(); }
    if (pin) { const [a, b] = w2s(pin.x, pin.z); cx.strokeStyle = '#111'; cx.fillStyle = '#ff5f1f'; cx.lineWidth = 2.5; cx.beginPath(); cx.moveTo(a, b); cx.arc(a, b - 18, 9, 2.4, .74, false); cx.closePath(); cx.fill(); cx.stroke(); cx.fillStyle = '#fff'; cx.beginPath(); cx.arc(a, b - 18, 3.5, 0, 6.283); cx.fill(); }
    requestAnimationFrame(draw);
  }
  const zoomAt = (k, sx, sy) => { const r = cv.getBoundingClientRect(); sx = sx == null ? r.width / 2 : sx; sy = sy == null ? r.height / 2 : sy; const ns = Math.max(view.s0 || view.s, Math.min((view.s0 || view.s) * 8, view.s * k)); view.ox = sx - (sx - view.ox) * ns / view.s; view.oy = sy - (sy - view.oy) * ns / view.s; view.s = ns; };
  tp.querySelector('.t-zi').onclick = () => zoomAt(1.5); tp.querySelector('.t-zo').onclick = () => zoomAt(1 / 1.5);
  const loc = e => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  cv.addEventListener('pointerdown', e => { cv.setPointerCapture(e.pointerId); P2.set(e.pointerId, loc(e)); drag = { moved: 0, pinch: P2.size === 2 ? null : undefined }; if (P2.size === 2) { const [a, b] = [...P2.values()]; drag.pd = Math.hypot(a[0] - b[0], a[1] - b[1]); } });
  cv.addEventListener('pointermove', e => { if (!P2.has(e.pointerId) || !M) return; const o = P2.get(e.pointerId), n = loc(e); P2.set(e.pointerId, n);
    if (P2.size === 2) { const [a, b] = [...P2.values()], dd = Math.hypot(a[0] - b[0], a[1] - b[1]); if (drag.pd) zoomAt(dd / drag.pd, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2); drag.pd = dd; drag.moved = 99; return; }
    view.ox += n[0] - o[0]; view.oy += n[1] - o[1]; drag.moved += Math.hypot(n[0] - o[0], n[1] - o[1]); });
  const up = e => { if (!P2.has(e.pointerId)) return; const p = P2.get(e.pointerId); P2.delete(e.pointerId);
    if (drag && drag.moved < 8 && M && !P2.size) { const [x, z] = s2w(p[0], p[1]); if (x < M.bounds.x1 || x > M.bounds.x2 || z < M.bounds.z1 || z > M.bounds.z2) return; pin = { x, z };
      const near = (M.boxes || []).find(b => x > b.x1 - 2 && x < b.x2 + 2 && z > b.z1 - 2 && z < b.z2 + 2);
      msg.textContent = near && near.name ? 'Tujuan: dekat ' + near.name : 'Tujuan dipilih.'; go.disabled = false; }
    if (!P2.size) drag = null; };
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  cv.addEventListener('wheel', e => { e.preventDefault(); const [sx, sy] = loc(e); zoomAt(e.deltaY < 0 ? 1.2 : 1 / 1.2, sx, sy); }, { passive: false });
  const closeTp = () => { tp.hidden = true; pin = null; go.disabled = true; };
  tp.querySelector('.t-x').onclick = closeTp; tp.addEventListener('pointerdown', e => { if (e.target === tp) closeTp(); });
  go.onclick = () => { if (!pin || !window.FTTRCity || !window.FTTRCity.teleportSafe) return; const r = window.FTTRCity.teleportSafe(pin.x, pin.z); if (r === 'inside') { toast('Keluar dari bangunan dulu untuk teleport.'); return; } trk('teleport', Math.round(pin.x) + ',' + Math.round(pin.z)); closeTp(); toast('Teleport ✔'); };
  $('#gTeleBtn').onclick = () => {
    closeMenu(); tp.hidden = false; msg.textContent = 'Memuat peta…'; go.disabled = true; pin = null;
    setTimeout(() => { try { M = M || (window.FTRCityMap && window.FTRCityMap.snapshot()); } catch (e) { M = null; }
      if (!M) { msg.textContent = 'Peta belum siap, coba lagi sebentar.'; return; }
      fit(); view.s0 = view.s; msg.textContent = 'Ketuk lokasi tujuan di peta. Geser/cubit untuk menggeser & zoom.';
      const me = window.FTTRCity && window.FTTRCity.pos && window.FTTRCity.pos(); if (me) { zoomAt(2.2); const [a, b] = w2s(me.x, me.z), r = cv.getBoundingClientRect(); view.ox += r.width / 2 - a; view.oy += r.height / 2 - b; }
      requestAnimationFrame(draw); }, 30);
  };
  addEventListener('resize', () => { if (!tp.hidden && M) { const s0 = view.s; fit(); view.s0 = view.s; } });

  function toast(t) { try { window.FTTRCity ? window.FTTRCity.toast(t) : null; } catch (e) { } }
  tick();
}
const wait = () => { if (document.getElementById('hudStats') && window.FTTRCity && document.querySelector('.vw-seg')) boot(); else setTimeout(wait, 300); };
wait();
