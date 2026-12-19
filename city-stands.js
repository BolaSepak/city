/* city-stands.js (v54) - STAND POP-UP FVCKTHERULES di sudut-sudut kota.
   Tiap stand memajang kaos asli dari katalog toko (Firestore yang sama dengan Game Store): stand PRE ORDER atau READY STOCK, bergantian.
   Bentuk stand berbeda-beda: kios beratap garis, gerobak rak, tenda kanopi, kontainer, mobil van pop-up.
   Interaksi seperti game: dekat stand -> prompt kecil "LIHAT KAOS ..." (tombol E); ketuk kaos -> detail produk; ketuk stand -> katalog terfilter.
   createStands({THREE, cityGroup, solids, places, blocked, roadDist, toast, shop}) -> { near(), list(), update(dt, px, pz) } */
import { createHangerKit } from './city-hanger.js?v=1';
export function createStands(c) {
  const T = c.THREE, G = c.cityGroup, stands = [], V = T.Vector3;
  const MAT = {}, mat = (hex, o) => { const k = hex + JSON.stringify(o || {}); return MAT[k] || (MAT[k] = new T.MeshStandardMaterial({ color: hex, roughness: .8, ...(o || {}) })); };
  const box = (p, w, h, d, col, x, y, z, ry) => { const m = new T.Mesh(new T.BoxGeometry(w, h, d), typeof col === 'string' || typeof col === 'number' ? mat(col) : col); m.position.set(x, y, z); if (ry) m.rotation.y = ry; m.castShadow = true; m.receiveShadow = true; p.add(m); return m; };
  const cyl = (p, r, h, col, x, y, z) => { const m = new T.Mesh(new T.CylinderGeometry(r, r, h, 10), mat(col)); m.position.set(x, y, z); m.castShadow = true; p.add(m); return m; };
  function signTex(txt, bg, fg, w = 512, h = 128) {
    const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const g = cv.getContext('2d');
    g.fillStyle = bg; g.fillRect(0, 0, w, h); g.strokeStyle = fg; g.lineWidth = 8; g.strokeRect(4, 4, w - 8, h - 8);
    g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle'; let fs = h * .46; g.font = `900 ${fs}px Inter, system-ui, sans-serif`;
    while (g.measureText(txt).width > w * .88 && fs > 10) { fs -= 2; g.font = `900 ${fs}px Inter, system-ui, sans-serif`; }
    g.fillText(txt, w / 2, h / 2 + 2); const t = new T.CanvasTexture(cv); t.colorSpace = T.SRGBColorSpace; return t;
  }
  const sign = (p, txt, bg, fg, w, h, x, y, z, ry) => { const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map: signTex(txt, bg, fg), side: T.DoubleSide })); m.position.set(x, y, z); if (ry) m.rotation.y = ry; m.userData.noMerge = m.userData.noMergeHard = true; p.add(m); return m; };
  function stripes(a, b, n = 8) { const cv = document.createElement('canvas'); cv.width = 256; cv.height = 32; const g = cv.getContext('2d'); for (let i = 0; i < n; i++) { g.fillStyle = i % 2 ? b : a; g.fillRect(i * 256 / n, 0, 256 / n + 1, 32); } const t = new T.CanvasTexture(cv); t.colorSpace = T.SRGBColorSpace; return new T.MeshStandardMaterial({ map: t, roughness: .9, side: T.DoubleSide }); }

  /* kaos 3D + rak = salinan persis dari game (city-hanger.js) */
  const HK = createHangerKit({ THREE: T });

  const KIND = { pre: { label: 'PRE ORDER', bg: '#111111', fg: '#ffca1f' }, ready: { label: 'READY STOCK', bg: '#ffca1f', fg: '#111111' } };
  /* atap miring (terpal/kanopi): dari belakang (z0, y0) ke depan (z1, y1), selebar w; tiang depan di kedua sisi */
  function awning(g, mat, w, x, z0, y0, z1, y1, poles, col) {
    const L = Math.hypot(z1 - z0, y1 - y0), a = new T.Mesh(new T.PlaneGeometry(w, L), mat); a.position.set(x, (y0 + y1) / 2, (z0 + z1) / 2); a.rotation.x = -Math.PI / 2 + Math.atan2(y0 - y1, z1 - z0); a.castShadow = true; a.receiveShadow = true; g.add(a);
    const val = new T.Mesh(new T.PlaneGeometry(w, .22), mat); val.position.set(x, y1 - .11, z1); val.castShadow = true; g.add(val);   // rumbai depan
    if (poles) [-w / 2 + .06, w / 2 - .06].forEach(px => cyl(g, .035, y1, col || '#e6e6e6', x + px, y1 / 2, z1 - .04));
    return a;
  }
  /* bentuk stand (menghadap +z lokal). Kaos digantung di RAK GAME (city-hanger.js: rel besi + tiang + hanger + kaos 3D) di posisi `rack` */
  const SHAPES = [
    function kiosk(g, K) {      // kios kayu beratap garis, rak game di depan meja
      const Z = -.55; box(g, 3.2, .9, 1.1, '#8a5a34', 0, .45, Z); box(g, 3.3, .08, 1.2, '#f3eadb', 0, .94, Z);
      [[-1.55, Z - .55], [1.55, Z - .55], [-1.55, Z + .52], [1.55, Z + .52]].forEach(([x, z]) => box(g, .09, 2.5, .09, '#5a3a22', x, 1.25, z));
      awning(g, stripes(K.bg, '#fffdf3'), 3.8, 0, Z - .6, 2.75, 1.3, 2.4, true, '#5a3a22');   // atap garis menaungi meja + rak
      box(g, 3.2, 1.6, .06, '#6b4a2e', 0, 1.75, Z - .6);
      sign(g, 'FVCKTHERULES · ' + K.label, K.bg, K.fg, 3, .42, 0, 3.0, Z - .55);
      return { rack: { x: 0, z: .75, n: 4 }, w: 3.6, d: 2.5 };
    },
    function cart(g, K) {       // gerobak beroda + rak game di sampingnya
      const Z = -.55; box(g, 2.4, .12, .8, '#222', 0, .55, Z); [-1, 1].forEach(x => [-.33, .33].forEach(z => { const w = cyl(g, .18, .08, '#111', x, .2, Z + z); w.rotation.x = Math.PI / 2; }));
      box(g, 2.2, .4, .6, '#f3eadb', 0, .81, Z); sign(g, K.label, K.bg, K.fg, 1.6, .32, 0, .81, Z + .31);
      const flag = new T.Mesh(new T.PlaneGeometry(.7, .45), new T.MeshBasicMaterial({ map: signTex('FVCK', K.bg, K.fg, 256, 160), side: T.DoubleSide })); flag.position.set(1.15, 3.05, Z - .45); flag.userData.noMerge = flag.userData.noMergeHard = true; g.add(flag); cyl(g, .02, .7, '#cfcfcf', .78, 3.0, Z - .45);
      [-1.45, 1.45].forEach(x => cyl(g, .035, 2.7, '#cfcfcf', x, 1.35, Z - .45));
      awning(g, stripes(K.bg === '#111111' ? '#2d2d2d' : '#ffca1f', '#fffdf3', 6), 3.0, 0, Z - .45, 2.7, .95, 2.4, true, '#cfcfcf');   // terpal miring menaungi gerobak + rak
      return { rack: { x: 0, z: .45, n: 3 }, w: 3.1, d: 2.2 };
    },
    function tent(g, K) {       // tenda kanopi lipat, rak game di bawah tenda
      [[-1.5, -1.2], [1.5, -1.2], [-1.5, 1.2], [1.5, 1.2]].forEach(([x, z]) => cyl(g, .04, 2.3, '#e6e6e6', x, 1.15, z));
      const roof = new T.Mesh(new T.ConeGeometry(2.25, .8, 4, 1, true), stripes(K.bg, K.bg === '#111111' ? '#2a2a2a' : '#ffe27a', 4)); roof.rotation.y = Math.PI / 4; roof.position.y = 2.7; roof.castShadow = true; g.add(roof);
      box(g, 3.2, .16, .06, K.bg, 0, 2.22, 1.22); sign(g, 'FVCKTHERULES POP-UP', K.bg, K.fg, 3, .32, 0, 2.05, 1.26);
      box(g, 1.2, .75, .6, '#f3eadb', 0, .38, .75); sign(g, K.label, K.bg, K.fg, 1.1, .26, 0, .5, 1.06);
      return { rack: { x: 0, z: -.45, n: 3 }, w: 3.4, d: 2.8 };
    },
    function container(g, K) {  // kontainer pop-up, sisi depan terbuka, rak game di dalam
      const wall = K.bg === '#111111' ? '#1d1d1d' : '#d9a92a';
      box(g, 4.2, .12, 2.1, '#3a3a3a', 0, .06, 0); box(g, 4.2, .12, 2.1, wall, 0, 2.5, 0); box(g, 4.2, 2.4, .1, wall, 0, 1.3, -1); box(g, .1, 2.4, 2.1, wall, -2.05, 1.3, 0); box(g, .1, 2.4, 2.1, wall, 2.05, 1.3, 0);
      for (let x = -1.9; x <= 1.9; x += .3) box(g, .05, 2.3, .03, K.bg === '#111111' ? '#262626' : '#c99a20', x, 1.3, -.94);
      sign(g, 'FVCKTHERULES · ' + K.label, K.bg, K.fg, 3.6, .4, 0, 2.78, 1.06);
      return { rack: { x: 0, z: -.1, n: 4, y: .12 }, w: 4.4, d: 2.3 };
    },
    function van(g, K) {        // mobil van pop-up, rak game di samping pintu
      const body = K.bg === '#111111' ? '#151515' : '#f1d24a', Z = -.7;
      box(g, 4, 1.7, 1.9, body, 0, 1.25, Z); box(g, 1.1, 1.1, 1.9, body, 2.4, .95, Z); box(g, .05, .6, 1.5, '#9fd0d8', 2.96, 1.2, Z);
      [-1.3, 1.3, 2.3].forEach(x => [-.85, .85].forEach(z => { const w = cyl(g, .32, .22, '#111', x, .32, Z + z); w.rotation.x = Math.PI / 2; }));
      box(g, 2.6, 1.3, .04, '#fffdf3', -.3, 1.3, Z + .96);
      sign(g, 'FVCK VAN · ' + K.label, K.bg, K.fg, 3.4, .42, -.2, 1.85, Z + .97);
      box(g, 3.9, .1, .12, '#cfcfcf', -.3, 2.45, Z + .95); awning(g, stripes(K.bg, '#fffdf3', 10), 3.9, -.3, Z + .95, 2.5, 1.5, 2.35, true, '#cfcfcf');   // awning samping van
      return { rack: { x: -.3, z: .85, n: 4 }, w: 5.4, d: 3.2 };
    },
    function umbrella(g, K) {   // lapak payung: meja lipat + payung besar + rak game kecil (muat di trotoar sempit)
      const X = -.95; box(g, 1.2, .06, .7, '#f3eadb', X, .75, 0); [[-.55, -.3], [.55, -.3], [-.55, .3], [.55, .3]].forEach(([x, z]) => cyl(g, .025, .75, '#444', X + x, .38, z));
      cyl(g, .04, 2.75, '#ddd', -.15, 1.38, -.55); const um = new T.Mesh(new T.ConeGeometry(2.0, .55, 10, 1, true), stripes(K.bg, '#fffdf3', 10)); um.position.set(-.15, 2.78, -.1); um.castShadow = true; g.add(um);   // payung besar menaungi meja + rak
      const ub = new T.Mesh(new T.CylinderGeometry(.02, .02, .55, 6), mat('#ddd')); ub.position.set(-.15, 2.6, -.32); ub.rotation.x = .9; g.add(ub);
      sign(g, K.label, K.bg, K.fg, 1.1, .28, X, .55, .37);
      return { rack: { x: .62, z: 0, n: 2 }, w: 3.2, d: 1.6 };
    }
  ];

  /* ---------- cari titik kosong: di samping pintu bangunan, di trotoar/rumput, tidak di jalan, tidak menutup pintu ---------- */
  function rectHit(x, z, w, d, ry, m) { const cs = Math.cos(ry), sn = Math.sin(ry); for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const lx = i * (w / 2 + m), lz = j * (d / 2 + m), X = x + lx * cs + lz * sn, Z = z - lx * sn + lz * cs; if (c.blocked(X, Z, .2) || c.roadDist(X, Z) < 1.4) return true; } return false; }
  /* cek lantai benar-benar kosong: raycast ke bawah ke mesh di sekitar (pagar, bangkunya, rel, bangunan) + posisi asli pohon/lampu (InstancedMesh) */
  let SPH = null, INST = null; const rc = new T.Raycaster(), DOWN = new V(0, -1, 0);
  function scan() {
    SPH = []; INST = []; G.updateMatrixWorld(true);
    G.traverse(o => {
      if (!o.isMesh || o.userData.mergedCell) return; const g = o.geometry; if (!g) return;
      if (o.isInstancedMesh) { const R = o.userData.nearReg; if (!g.boundingBox) g.computeBoundingBox(); const hgt = g.boundingBox.max.y - g.boundingBox.min.y; if (hgt < .3) return;
        if (R && R.P) { for (let i = 0; i < R.n; i++) INST.push([R.P[i * 2], R.P[i * 2 + 1]]); } else { const m = new T.Matrix4(), v = new V(); for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, m); v.setFromMatrixPosition(m).applyMatrix4(o.matrixWorld); INST.push([v.x, v.z]); } } return; }
      if (!g.boundingSphere) g.computeBoundingSphere(); const sp = g.boundingSphere.clone().applyMatrix4(o.matrixWorld); if (sp.radius > 60 && !(o.material && o.material.color && o.material.color.getHex() === 0xa89a7e)) return; SPH.push([o, sp]);   // mesh raksasa (tanah) dilewati, kecuali jalur rel
    });
  }
  function floorFree(x, z, w, d, ry) {
    if (!SPH) scan(); const R = Math.hypot(w, d) / 2 + .6, near = SPH.filter(([o, sp]) => Math.hypot(sp.center.x - x, sp.center.z - z) < R + sp.radius).map(a => a[0]);
    if (INST.some(([a, b]) => Math.hypot(a - x, b - z) < R)) return false;
    const cs = Math.cos(ry), sn = Math.sin(ry);
    for (let i = -2; i <= 2; i++) for (let j = -1; j <= 1; j++) {
      const lx = i * (w / 4 + .1), lz = j * (d / 2 + .2), X = x + lx * cs + lz * sn, Z = z - lx * sn + lz * cs; rc.set(new V(X, 15, Z), DOWN); rc.far = 16; rc.camera = c.camera || null;
      for (const h of rc.intersectObjects(near, false)) { if (h.point.y > .2) return false; const m = h.object.material; if (m && m.color && m.color.getHex() === 0xa89a7e) return false; }   // a89a7e = kerikil rel kereta
    }
    return true;
  }
  let seed = 20261219; const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
  function chooseSpots(maxN) {
    const cand = [], doors = c.places.filter(p => p.kind === 'building' && p.fx != null && !['billboard', 'busstop'].includes(p.id) && !/^dock-|^stadium/.test(p.id));
    for (const p of doors) {
      const ox = p.fx - p.x, oz = p.fz - p.z, L = Math.hypot(ox, oz) || 1, nx = ox / L, nz = oz / L;
      for (const r of [3.5, 5, 6.5, 8.5, 11]) for (let k = 0; k < 12; k++) {
        const a = k / 12 * Math.PI * 2, x = p.fx + Math.cos(a) * r, z = p.fz + Math.sin(a) * r;
        const rd = c.roadDist(x, z); let ry = Math.atan2(nx, nz), best = 1e9;                  // v57: depan stand menghadap JALAN terdekat (tempat orang lewat), bukan ke toko
        for (let a2 = 0; a2 < 16; a2++) { const t = a2 / 16 * Math.PI * 2, dx = Math.sin(t), dz = Math.cos(t), v = c.roadDist(x + dx * 3, z + dz * 3) + c.roadDist(x + dx * 6, z + dz * 6) * .5; if (v < best - 1e-3) { best = v; ry = t; } }
        { const q4 = Math.round(ry / (Math.PI / 2)) * (Math.PI / 2); if (Math.abs(ry - q4) < .35) ry = q4; }   // jalan kota lurus: rapikan ke kelipatan 90 derajat
        cand.push({ x, z, ry, p, pri: (z < -72 ? 60 : 0) + (p.id === 'fttr' ? -40 : 0) + Math.hypot(x - 13, z + 31) * .03 + rnd() * 6 + (rd > 6 ? 3 : 0) });
      }
    }
    cand.sort((a, b) => a.pri - b.pri); const out = [];
    const ok = (q, w, d) => !out.some(o => Math.hypot(o.x - q.x, o.z - q.z) < 30) && !rectHit(q.x, q.z, w, d, q.ry, .25) && !c.places.some(p => p.fx != null && Math.hypot(p.fx - q.x, p.fz - q.z) < 2.6) && floorFree(q.x, q.z, w, d, q.ry);
    /* campuran bentuk merata: tiap titik dicoba bentuk yang paling jarang dipakai dulu (ukuran tapak per bentuk), baru yang lain */
    const FOOT = { 0: [3.8, 2.7], 1: [3.2, 2.3], 2: [3.6, 3.0], 3: [4.6, 2.5], 4: [5.6, 3.4], 5: [3.4, 1.9] }, used = { 0: 0, 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
    for (const q of cand) {
      if (out.length >= maxN) break;
      const order = Object.keys(FOOT).map(Number).sort((a, b) => used[a] - used[b] || (FOOT[b][0] * FOOT[b][1]) - (FOOT[a][0] * FOOT[a][1]));
      for (const sh of order) { if (ok(q, FOOT[sh][0], FOOT[sh][1])) { q.shape = sh; used[sh]++; out.push(q); break; } }
    }
    SPH = INST = null; return out;
  }

  function build() {
    /* hasil pencarian titik disimpan (deterministik), jadi kunjungan berikutnya tidak menghitung ulang (hemat ~1 dtk di HP) */
    const KEY = 'ftr.city.stands.v4:' + c.places.length; let spots = null;
    try { const j = JSON.parse(localStorage.getItem(KEY) || 'null'); if (Array.isArray(j) && j.length) spots = j; } catch (e) { }
    if (!spots) { spots = chooseSpots(c.max || 12).map(q => ({ x: +q.x.toFixed(2), z: +q.z.toFixed(2), ry: +q.ry.toFixed(4), shape: q.shape })); try { localStorage.setItem(KEY, JSON.stringify(spots)); } catch (e) { } }
    spots.forEach((q, i) => {
      const kind = i % 2 ? 'ready' : 'pre', K = KIND[kind], g = new T.Group(); g.position.set(q.x, 0, q.z); g.rotation.y = q.ry; G.add(g);
      const shape = SHAPES[q.shape != null ? q.shape : i % SHAPES.length], info = shape(g, K), hit = new T.Mesh(new T.BoxGeometry(info.w, 1.05, info.d), new T.MeshBasicMaterial({ visible: false })); hit.position.y = .52;   // hanya badan bawah: kaos di atasnya tetap kena ketuk duluan g.add(hit);
      const R = info.rack, rk = HK.rack(g, R.n, { x: R.x, z: R.z }); if (R.y) rk.group.position.y = R.y;
      const st = { id: 'stand-' + i, kind, label: K.label, g, rack: rk, x: q.x, z: q.z, ry: q.ry, w: info.w, d: info.d, hit, sig: '' };
      rk.hangers.forEach(h => { h.m.userData.onTap = () => h.p ? openProduct(h.p.id, st) : openKind(st); if (c.pickables) c.pickables.push(h.m); });
      hit.userData.onTap = () => openKind(st); hit.userData.standId = st.id;
      // badan stand padat (kaos & papan tetap bisa diketuk)
      c.solids.push({ x: q.x, z: q.z, w: info.w, d: info.d, rot: q.ry });
      if (c.pickables) c.pickables.push(hit);
      stands.push(st); fill(st);
    });
    console.info('FVCKTHERULES pop-up stands:', stands.length);
  }
  function fill(st) {
    const S = shopS(), list = S ? S.products.filter(p => p.badge === st.kind) : [], k = stands.indexOf(st), n = st.rack.hangers.length, pick = [];
    for (let i = 0; i < n; i++) if (list.length) pick.push(list[(k * 2 + i) % list.length]);
    const sig = pick.map(p => p.id + (p.design || p.thumb) + (p.colors || []).join()).join('|') || ('empty:' + (S ? S.status : '-')); if (sig === st.sig) return; st.sig = sig;
    st.rack.hangers.forEach((h, i) => h.set(pick[i] || null));
  }
  /* ---------- katalog (fttr-shop.js, sama persis dengan Game Store) ---------- */
  let shopMod = null, shopP = null;
  const shopS = () => shopMod && shopMod.S;
  function ensureShop() { if (shopP) return shopP; shopP = (c.shop ? c.shop() : import('./fttr-shop.js?v=33')).then(m => { shopMod = m; if (m && m.S && m.S.listeners) m.S.listeners.add(() => stands.forEach(fill)); stands.forEach(fill); return m; }).catch(e => { shopP = null; console.warn('katalog stand', e); return null; }); return shopP; }
  function openKind(st) { ensureShop().then(m => { if (!(m && m.openCatalog)) { c.toast && c.toast('Katalog belum bisa dimuat.'); return; }
    const has = m.S && m.S.products && m.S.products.some(p => p.badge === st.kind);
    if (!has && m.S && m.S.status === 'ok') { const other = st.kind === 'ready' ? 'pre' : 'ready'; c.toast && c.toast(st.label + ' sedang kosong · lihat ' + KIND[other].label); m.openCatalog(other); return; }
    m.openCatalog(st.kind); }); }
  function openProduct(pid, st) { ensureShop().then(m => { if (m && m.openProduct) m.openProduct(pid, () => m.openCatalog(st.kind)); }); }

  let nearSt = null, tAcc = 0, tT = 0, pT = 0;
  return {
    build,
    list: () => stands.map(s => ({ id: s.id, kind: s.kind, x: s.x, z: s.z, ry: s.ry, shirts: s.rack.hangers.length, sig: s.sig })),
    near: () => nearSt ? { t: 'LIHAT KAOS ' + nearSt.label, go: () => openKind(nearSt) } : null,
    update(dt, px, pz) {
      tT += dt; HK.sway(tT); pT += dt; if (pT > .5) { pT = 0; HK.tick(px, pz); }
      tAcc += dt; if (tAcc < .25) return; tAcc = 0; nearSt = null; let best = 1e9;
      for (const s of stands) { const d = Math.hypot(px - s.x, pz - s.z); if (d < 60 && !shopP) ensureShop(); const lim = Math.max(s.w, s.d) / 2 + 2.6; if (d < lim && d < best) { best = d; nearSt = s; } }
    }
  };
}
