/* city-tryon.js (v41) - COBA KAOS di city, diport dari tryon.js game. Katalog dari fttr-shop (sama dengan Game Store).
   Karakter kota = kotak (bukan GLB): warna kain + cetakan desain di dada (bidang datar di depan badan).
   Dipasang dari city.js: createTryOn({THREE, getPlayer, toast}) -> {open, close, active} */
export const TABS = [['all', 'Semua'], ['pre', 'Pre'], ['ready', 'Ready'], ['sold', 'Sold']];
const CN = [[/hitam|black/i, '#141414'], [/putih|white/i, '#e9e9e6'], [/abu|grey|gray|ash|charcoal/i, '#7d7d80'], [/biru|blue|navy/i, '#2c4a7a'], [/merah|red|maroon/i, '#8a1d1d'], [/hijau|green|olive/i, '#3c5a3a'], [/krem|cream|beige|sand|coklat|brown/i, '#b9a98b'], [/kuning|yellow/i, '#d6c43a']];
export const colorOf = p => { const s = (p.colors && p.colors[0]) || ''; for (const [re, c] of CN) if (re.test(s)) return c; return ['#141414', '#e9e9e6', '#7d7d80'][(p.name || '').length % 3]; };
export const filterProducts = (list, tab) => (list || []).filter(p => tab === 'all' || (p.badge || '').toLowerCase() === tab);
export const step = (i, n, d) => n ? (i + d + n) % n : 0;
export function decalSize(img, W = .3, MAXH = .38) { const r = img && img.naturalWidth ? img.naturalHeight / img.naturalWidth : 1; let w = W, h = w * r; if (h > MAXH) { h = MAXH; w = h / r; } return { w, h }; }
const CSS = `.ct-bar{position:fixed;left:8px;right:8px;top:calc(env(safe-area-inset-top,0px) + 8px);z-index:90;display:flex;gap:6px;align-items:center;padding:6px;background:rgba(17,17,17,.82);backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px);border-radius:16px;color:#fffdf3}
.ct-b{height:38px;min-width:38px;padding:0 11px;border:0;border-radius:11px;background:rgba(255,253,243,.14);color:#fffdf3;font:800 11px Inter,system-ui,sans-serif;letter-spacing:.05em}
.ct-b.on,.ct-b.ok{background:#fffdf3;color:#111}.ct-tabs{flex:1;min-width:0;display:flex;gap:4px;overflow-x:auto;scrollbar-width:none}.ct-tabs::-webkit-scrollbar{display:none}
.ct-strip{position:fixed;left:8px;right:8px;top:calc(env(safe-area-inset-top,0px) + 62px);z-index:90;display:flex;gap:8px;overflow-x:auto;padding:8px;background:rgba(17,17,17,.72);backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px);border-radius:16px}
.ct-th{flex:0 0 58px;height:58px;border-radius:12px;background:#111 center/cover no-repeat;border:2px solid transparent;color:#fffdf3;font-size:9px;overflow:hidden}.ct-th.on{border-color:#fffdf3}
.ct-info{position:fixed;left:0;right:0;bottom:calc(env(safe-area-inset-bottom,0px) + 22px);z-index:90;text-align:center;font:700 14px Inter,system-ui,sans-serif;color:#fffdf3;text-shadow:0 1px 6px #000;pointer-events:none}
.ct-arrow{position:fixed;top:50%;z-index:90;width:46px;height:64px;margin-top:-20px;border:0;border-radius:16px;background:rgba(17,17,17,.6);color:#fffdf3;font-size:22px}`;
export function createTryOn(c) {
  const T = { active: false }, THREE = c.THREE; let list = [], tab = 'all', idx = 0, root = null, decal = null, worn = null, shop = null, spin = 0, hold = 0, saveY = 0, baseCol = null;
  const KEY = 'ftr.city.kaos', imgs = {};
  const el = (t, cls, html, f) => { const e = document.createElement(t); if (cls) e.className = cls; if (html != null) e.innerHTML = html; if (f) e.onclick = f; return e; };
  const cz = () => { const p = c.getPlayer(); return p && p.userData && p.userData.cz; };
  const products = () => (shop && shop.S && shop.S.products) || [];
  function clearDecal() { const z = cz(); if (decal && z) { z.body.remove(decal); decal.geometry.dispose(); decal.material.dispose(); } decal = null; }
  function load(url, then) { if (imgs[url] !== undefined) return; imgs[url] = null; const im = new Image(); im.crossOrigin = 'anonymous'; im.onload = () => { imgs[url] = im; then(); }; im.onerror = () => { imgs[url] = false; }; im.src = url.includes('/upload/') ? url.replace('/upload/', '/upload/w_700,c_limit/') : url; }
  function wear(p) {
    const z = cz(); clearDecal(); if (!z) return; const m = z.body.material; if (!baseCol) baseCol = m.color.clone();
    if (!p) { m.color.copy(baseCol); return; }
    m.color.set(colorOf(p)); if (!p.design) return;
    const im = imgs[p.design]; if (!im) { load(p.design, () => { if (T.active ? list[idx] === p : worn === p) wear(p); }); return; }
    const { w, h } = decalSize(im), tex = new THREE.Texture(im); tex.needsUpdate = true; tex.colorSpace = THREE.SRGBColorSpace;
    decal = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, transparent: true, alphaTest: .02, polygonOffset: true, polygonOffsetFactor: -2 }));
    decal.position.set(0, .05 + .27 - h / 2 - .04, .153); z.body.add(decal);                    // badan: tinggi .58, depan = +z (mata di +z)
  }
  function draw() {
    list = filterProducts(products(), tab); if (idx >= list.length) idx = 0;
    root.tabs.innerHTML = ''; TABS.forEach(([k, n]) => root.tabs.append(el('button', 'ct-b' + (tab === k ? ' on' : ''), n, () => { tab = k; idx = 0; draw(); })));
    root.strip.innerHTML = ''; list.forEach((p, i) => { const b = el('div', 'ct-th' + (i === idx ? ' on' : ''), p.thumb ? '' : p.name); if (p.thumb) b.style.backgroundImage = `url("${p.thumb}")`; b.onclick = () => { idx = i; draw(); }; root.strip.append(b); });
    root.strip.style.display = list.length ? 'flex' : 'none'; wear(list[idx]);
    root.info.textContent = list[idx] ? `${list[idx].name} · ${shop.rp ? shop.rp(list[idx].priceN) : list[idx].priceN}` : (shop && shop.S.status === 'error' ? 'Katalog gagal dimuat' : 'Memuat katalog…');
  }
  function faceCam() { const p = c.getPlayer(), cam = c.getCamera && c.getCamera(); if (!p) return; saveY = p.rotation.y; const dx = cam ? cam.position.x - p.position.x : 0, dz = cam ? cam.position.z - p.position.z : 1; spin = Math.atan2(dx, dz); p.rotation.y = spin; hold = setInterval(() => { p.rotation.y = spin; }, 60); }
  T.open = async function () {
    if (T.active) return; T.active = true;
    if (!document.getElementById('ct-css')) { const s = document.createElement('style'); s.id = 'ct-css'; s.textContent = CSS; document.head.append(s); }
    root = el('div', 'ct-root'); root.tabs = el('div', 'ct-tabs'); root.strip = el('div', 'ct-strip'); root.info = el('div', 'ct-info');
    const bar = el('div', 'ct-bar'); bar.append(el('button', 'ct-b', '✕', () => T.close()), root.tabs, el('button', 'ct-b', '↻', () => { spin += Math.PI / 2; }), el('button', 'ct-b', 'LEPAS', () => { worn = null; try { localStorage.removeItem(KEY); } catch { } wear(null); c.toast && c.toast('Kaos dilepas'); }),
      el('button', 'ct-b', 'PAKAI', () => { const p = list[idx]; if (p) { worn = p; try { localStorage.setItem(KEY, String(p.id)); } catch { } T.close(); c.toast && c.toast('Kaos dipakai'); } }),
      el('button', 'ct-b ok', 'BELI', () => { const p = list[idx]; if (p && shop) { T.close(true); shop.openProduct(p.id); } }));
    const arrow = (t, d, side) => { const b = el('button', 'ct-arrow', t, () => { idx = step(idx, list.length, d); draw(); }); b.style[side] = '8px'; return b; };
    root.append(bar, root.strip, root.info, arrow('◀', -1, 'left'), arrow('▶', 1, 'right')); document.body.append(root); faceCam(); draw();
    try { shop = await (window.FTTRShopEnsure ? window.FTTRShopEnsure() : import('./fttr-shop.js?v=33')); } catch (e) { shop = null; }
    if (!shop) { root.info.textContent = 'Katalog belum bisa dimuat'; return; }
    draw(); const t = setInterval(() => { if (!T.active) return clearInterval(t); if (products().length !== list.length && tab === 'all') draw(); }, 1200);
  };
  T.close = function () { if (!T.active) return; T.active = false; clearInterval(hold); root && root.remove(); const p = c.getPlayer(); if (p) p.rotation.y = saveY; wear(worn); };
  setTimeout(function restore() {                                   // pulihkan kaos yang dipakai (disimpan di perangkat)
    let id = null; try { id = localStorage.getItem(KEY); } catch { } if (!id) return; let n = 0;
    const t = setInterval(async () => { if (++n > 60 || worn) return clearInterval(t); if (!cz()) return; if (!shop) { try { shop = await (window.FTTRShopEnsure ? window.FTTRShopEnsure() : null); } catch { } } const p = products().find(q => String(q.id) === id); if (p) { clearInterval(t); worn = p; wear(p); } }, 1000);
  }, 4000);
  return T;
}
