/* city-stands.js (v54) - STAND POP-UP FVCKTHERULES di sudut-sudut kota.
   Tiap stand memajang kaos asli dari katalog toko (Firestore yang sama dengan Game Store): stand PRE ORDER atau READY STOCK, bergantian.
   Bentuk stand berbeda-beda: kios beratap garis, gerobak rak, tenda kanopi, kontainer, mobil van pop-up.
   Interaksi seperti game: dekat stand -> prompt kecil "LIHAT KAOS ..." (tombol E); ketuk kaos -> detail produk; ketuk stand -> katalog terfilter.
   createStands({THREE, cityGroup, solids, places, blocked, roadDist, toast, shop}) -> { near(), list(), update(dt, px, pz) } */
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

  /* ---------- kaos: siluet kaos berwarna + desain produk di dada (seperti hanger di Game Store) ---------- */
  const CN = [[/hitam|black/i, '#141414'], [/putih|white/i, '#e9e9e6'], [/abu|grey|gray|ash|charcoal/i, '#7d7d80'], [/biru|blue|navy/i, '#2c4a7a'], [/merah|red|maroon/i, '#8a1d1d'], [/hijau|green|olive/i, '#3c5a3a'], [/krem|cream|beige|sand|coklat|brown/i, '#b9a98b'], [/kuning|yellow/i, '#d6c43a']];
  const colorOf = p => { const s = (p && p.colors && p.colors[0]) || ''; for (const [re, cc] of CN) if (re.test(s)) return cc; return ['#141414', '#e9e9e6', '#7d7d80'][((p && p.name) || '').length % 3]; };
  function shirtPath(g, W, H) {
    g.beginPath(); g.moveTo(W * .36, H * .06); g.quadraticCurveTo(W * .5, H * .16, W * .64, H * .06); g.lineTo(W * .96, H * .2); g.lineTo(W * .86, H * .4); g.lineTo(W * .76, H * .34);
    g.lineTo(W * .76, H * .96); g.lineTo(W * .24, H * .96); g.lineTo(W * .24, H * .34); g.lineTo(W * .14, H * .4); g.lineTo(W * .04, H * .2); g.closePath();
  }
  const IMG = {};
  function loadImg(url, cb) {
    if (!url) return; const u = url.includes('/upload/') ? url.replace('/upload/', '/upload/w_300,c_limit,q_auto/') : url;
    let e = IMG[u]; if (!e) { e = IMG[u] = { im: null, cbs: [] }; const im = new Image(); im.crossOrigin = 'anonymous'; im.onload = () => { e.im = im; e.cbs.forEach(f => f(im)); e.cbs = []; }; im.onerror = () => { e.cbs = []; }; im.src = u; }
    if (e.im) cb(e.im); else e.cbs.push(cb);
  }
  function shirtTex(p, label) {
    const W = 256, H = 288, cv = document.createElement('canvas'); cv.width = W; cv.height = H; const g = cv.getContext('2d'), col = colorOf(p);
    const draw = im => {
      g.clearRect(0, 0, W, H); g.save(); shirtPath(g, W, H); g.fillStyle = col; g.fill(); g.lineWidth = 4; g.strokeStyle = 'rgba(0,0,0,.35)'; g.stroke(); g.clip();
      if (im) { const k = Math.min(W * .42 / im.width, H * .42 / im.height); g.drawImage(im, W / 2 - im.width * k / 2, H * .3, im.width * k, im.height * k); }
      else { g.fillStyle = /#(e9|b9|d6)/.test(col) ? '#111' : '#fffdf3'; g.font = '900 22px Inter, system-ui'; g.textAlign = 'center'; g.fillText(label || 'FVCK', W / 2, H * .5); }
      g.restore(); tex.needsUpdate = true;
    };
    const tex = new T.CanvasTexture(cv); tex.colorSpace = T.SRGBColorSpace; draw(null);
    if (p) loadImg(p.design || p.thumb, draw);
    return tex;
  }
  const SHIRT_GEO = new T.PlaneGeometry(.62, .7);
  function shirtMesh(p, label) {
    const m = new T.Mesh(SHIRT_GEO, new T.MeshStandardMaterial({ map: shirtTex(p, label), transparent: true, alphaTest: .4, side: T.DoubleSide, roughness: .95 }));
    m.castShadow = true; m.userData.noMerge = m.userData.noMergeHard = true; return m;
  }

  /* ---------- 5 bentuk stand. Semua menghadap +z lokal (sisi depan), kaos digantung di slot `slots` ---------- */
  const KIND = { pre: { label: 'PRE ORDER', bg: '#111111', fg: '#ffca1f' }, ready: { label: 'READY STOCK', bg: '#ffca1f', fg: '#111111' } };
  const SHAPES = [
    function kiosk(g, K) {      // kios kayu beratap garis
      box(g, 3.2, .9, 1.1, '#8a5a34', 0, .45, .1); box(g, 3.3, .08, 1.2, '#f3eadb', 0, .94, .1);
      [[-1.55, -.45], [1.55, -.45], [-1.55, .62], [1.55, .62]].forEach(([x, z]) => box(g, .09, 2.5, .09, '#5a3a22', x, 1.25, z));
      const aw = new T.Mesh(new T.PlaneGeometry(3.6, 1.6), stripes(K.bg, '#fffdf3')); aw.rotation.x = -Math.PI / 2 + .35; aw.position.set(0, 2.55, .25); aw.castShadow = true; g.add(aw);
      box(g, 3.2, 1.6, .06, '#6b4a2e', 0, 1.75, -.5);
      sign(g, 'FVCKTHERULES · ' + K.label, K.bg, K.fg, 3, .42, 0, 2.95, .95);
      return { slots: [[-1, 1.75, -.44], [-.34, 1.75, -.44], [.34, 1.75, -.44], [1, 1.75, -.44]], w: 3.6, d: 1.8 };
    },
    function cart(g, K) {       // gerobak rak baju beroda
      box(g, 2.6, .12, .9, '#222', 0, .55, 0); [-1.1, 1.1].forEach(x => [-.38, .38].forEach(z => { const w = cyl(g, .18, .08, '#111', x, .2, z); w.rotation.x = Math.PI / 2; }));
      [-1.2, 1.2].forEach(x => cyl(g, .035, 1.7, '#cfcfcf', x, 1.4, 0)); const r = cyl(g, .03, 2.5, '#cfcfcf', 0, 2.22, 0); r.rotation.z = Math.PI / 2;
      sign(g, K.label, K.bg, K.fg, 1.6, .36, 0, .82, .47);
      const flag = new T.Mesh(new T.PlaneGeometry(.7, .45), new T.MeshBasicMaterial({ map: signTex('FVCK', K.bg, K.fg, 256, 160), side: T.DoubleSide })); flag.position.set(1.55, 2.6, 0); flag.userData.noMerge = flag.userData.noMergeHard = true; g.add(flag); cyl(g, .02, 1.2, '#cfcfcf', 1.2, 2.3, 0);
      return { slots: [[-.84, 1.82, .03], [-.28, 1.82, .03], [.28, 1.82, .03], [.84, 1.82, .03]], w: 3, d: 1.2 };
    },
    function tent(g, K) {       // tenda kanopi lipat
      [[-1.5, -1.2], [1.5, -1.2], [-1.5, 1.2], [1.5, 1.2]].forEach(([x, z]) => cyl(g, .04, 2.3, '#e6e6e6', x, 1.15, z));
      const roof = new T.Mesh(new T.ConeGeometry(2.25, .8, 4, 1, true), stripes(K.bg, K.bg === '#111111' ? '#2a2a2a' : '#ffe27a', 4)); roof.rotation.y = Math.PI / 4; roof.position.y = 2.7; roof.castShadow = true; g.add(roof);
      box(g, 3.2, .16, .06, K.bg, 0, 2.22, 1.22); sign(g, 'FVCKTHERULES POP-UP', K.bg, K.fg, 3, .32, 0, 2.05, 1.26);
      box(g, 1.8, .75, .8, '#f3eadb', 0, .38, .55); sign(g, K.label, K.bg, K.fg, 1.6, .3, 0, .5, .96);
      const r = cyl(g, .025, 2.8, '#bdbdbd', 0, 1.95, -.9); r.rotation.z = Math.PI / 2;
      return { slots: [[-1.05, 1.55, -.88], [-.35, 1.55, -.88], [.35, 1.55, -.88], [1.05, 1.55, -.88]], w: 3.4, d: 2.8 };
    },
    function container(g, K) {  // kontainer pop-up, sisi depan terbuka
      const wall = K.bg === '#111111' ? '#1d1d1d' : '#d9a92a';
      box(g, 4.2, .12, 2.1, '#3a3a3a', 0, .06, 0); box(g, 4.2, .12, 2.1, wall, 0, 2.5, 0); box(g, 4.2, 2.4, .1, wall, 0, 1.3, -1); box(g, .1, 2.4, 2.1, wall, -2.05, 1.3, 0); box(g, .1, 2.4, 2.1, wall, 2.05, 1.3, 0);
      for (let x = -1.9; x <= 1.9; x += .3) box(g, .05, 2.3, .03, K.bg === '#111111' ? '#262626' : '#c99a20', x, 1.3, -.94);
      sign(g, 'FVCKTHERULES · ' + K.label, K.bg, K.fg, 3.6, .4, 0, 2.78, 1.06);
      const r = cyl(g, .025, 3.6, '#bdbdbd', 0, 2.05, -.55); r.rotation.z = Math.PI / 2;
      return { slots: [[-1.35, 1.65, -.53], [-.45, 1.65, -.53], [.45, 1.65, -.53], [1.35, 1.65, -.53]], w: 4.4, d: 2.3 };
    },
    function van(g, K) {        // mobil van pop-up, pintu samping terbuka
      const body = K.bg === '#111111' ? '#151515' : '#f1d24a';
      box(g, 4, 1.7, 1.9, body, 0, 1.25, -.2); box(g, 1.1, 1.1, 1.9, body, 2.4, .95, -.2); box(g, .05, .6, 1.5, '#9fd0d8', 2.96, 1.2, -.2);
      [-1.3, 1.3, 2.3].forEach(x => [-1.05, .65].forEach(z => { const w = cyl(g, .32, .22, '#111', x, .32, z); w.rotation.x = Math.PI / 2; }));
      box(g, 2.6, 1.3, .04, '#fffdf3', -.3, 1.3, .76);
      sign(g, 'FVCK VAN · ' + K.label, K.bg, K.fg, 3.4, .42, -.2, 2.35, .77);
      return { slots: [[-1.2, 1.4, .8], [-.55, 1.4, .8], [.1, 1.4, .8], [.75, 1.4, .8]], w: 5.4, d: 2.4 };
    },
    function umbrella(g, K) {   // lapak payung: meja lipat + payung besar + rak kecil (muat di trotoar sempit)
      box(g, 1.4, .06, .7, '#f3eadb', -.7, .75, .25); [[-1.3, -.05], [-.1, -.05], [-1.3, .55], [-.1, .55]].forEach(([x, z]) => cyl(g, .025, .75, '#444', x, .38, z));
      cyl(g, .03, 2.4, '#ddd', -.7, 1.2, .25); const um = new T.Mesh(new T.ConeGeometry(1.25, .45, 8, 1, true), stripes(K.bg, '#fffdf3', 8)); um.position.set(-.7, 2.45, .25); um.castShadow = true; g.add(um);
      sign(g, K.label, K.bg, K.fg, 1.3, .3, -.7, .55, .62);
      [.2, 1.3].forEach(x => cyl(g, .025, 1.75, '#cfcfcf', x, .88, 0)); const r = cyl(g, .022, 1.3, '#cfcfcf', .75, 1.76, 0); r.rotation.z = Math.PI / 2;
      return { slots: [[.48, 1.72, .02], [1.02, 1.72, .02]], w: 3, d: 1.4 };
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
      for (const r of [3.5, 5, 6.5, 8.5]) for (let k = 0; k < 12; k++) {
        const a = k / 12 * Math.PI * 2, x = p.fx + Math.cos(a) * r, z = p.fz + Math.sin(a) * r;
        const rd = c.roadDist(x, z), ry = Math.atan2(nx, nz);                               // menghadap sama dengan pintu (ke jalan)
        cand.push({ x, z, ry, p, pri: (z < -72 ? 60 : 0) + (p.id === 'fttr' ? -40 : 0) + Math.hypot(x - 13, z + 31) * .03 + rnd() * 6 + (rd > 6 ? 3 : 0) });
      }
    }
    cand.sort((a, b) => a.pri - b.pri); const out = [];
    const ok = (q, w, d) => !out.some(o => Math.hypot(o.x - q.x, o.z - q.z) < 30) && !rectHit(q.x, q.z, w, d, q.ry, .25) && !c.places.some(p => p.fx != null && Math.hypot(p.fx - q.x, p.fz - q.z) < 2.6) && floorFree(q.x, q.z, w, d, q.ry);
    let n = 0, m = 0;
    for (const q of cand) {
      if (out.length >= maxN) break;
      if (ok(q, 4.6, 2.6)) { q.shape = [0, 2, 3, 4, 1][n++ % 5]; out.push(q); }
      else if (ok(q, 3.1, 1.4)) { q.shape = m++ % 2 ? 1 : 5; out.push(q); }                               // trotoar sempit kota: gerobak rak saja muat
    }
    SPH = INST = null; return out;
  }

  function build() {
    /* hasil pencarian titik disimpan (deterministik), jadi kunjungan berikutnya tidak menghitung ulang (hemat ~1 dtk di HP) */
    const KEY = 'ftr.city.stands.v1:' + c.places.length; let spots = null;
    try { const j = JSON.parse(localStorage.getItem(KEY) || 'null'); if (Array.isArray(j) && j.length) spots = j; } catch (e) { }
    if (!spots) { spots = chooseSpots(c.max || 10).map(q => ({ x: +q.x.toFixed(2), z: +q.z.toFixed(2), ry: +q.ry.toFixed(4), shape: q.shape })); try { localStorage.setItem(KEY, JSON.stringify(spots)); } catch (e) { } }
    spots.forEach((q, i) => {
      const kind = i % 2 ? 'ready' : 'pre', K = KIND[kind], g = new T.Group(); g.position.set(q.x, 0, q.z); g.rotation.y = q.ry; G.add(g);
      const shape = SHAPES[q.shape != null ? q.shape : i % SHAPES.length], info = shape(g, K), hit = new T.Mesh(new T.BoxGeometry(info.w, 1.05, info.d), new T.MeshBasicMaterial({ visible: false })); hit.position.y = .52;   // hanya badan bawah: kaos di atasnya tetap kena ketuk duluan g.add(hit);
      const st = { id: 'stand-' + i, kind, label: K.label, g, slots: info.slots, shirts: [], x: q.x, z: q.z, ry: q.ry, w: info.w, d: info.d, hit, sig: '' };
      hit.userData.onTap = () => openKind(st); hit.userData.standId = st.id;
      // badan stand padat (kaos & papan tetap bisa diketuk)
      c.solids.push({ x: q.x, z: q.z, w: info.w, d: info.d, rot: q.ry });
      if (c.pickables) c.pickables.push(hit);
      stands.push(st); fill(st);
    });
    console.info('FVCKTHERULES pop-up stands:', stands.length);
  }
  function fill(st) {
    const S = shopS(), list = S ? S.products.filter(p => p.badge === st.kind) : [], k = stands.indexOf(st), pick = [];
    for (let i = 0; i < st.slots.length; i++) if (list.length) pick.push(list[(k * 2 + i) % list.length]);
    const sig = pick.map(p => p.id + (p.design || p.thumb)).join('|') || ('empty:' + (S ? S.status : '-')); if (sig === st.sig) return; st.sig = sig;
    st.shirts.forEach(m => { m.parent && m.parent.remove(m); m.material.map && m.material.map.dispose(); m.material.dispose(); if (c.pickables) { const j = c.pickables.indexOf(m); if (j >= 0) c.pickables.splice(j, 1); } }); st.shirts = [];
    st.slots.forEach((s, i) => {
      const p = pick[i] || null, m = shirtMesh(p, S && S.status === 'ok' ? 'SOON' : (st.kind === 'pre' ? 'PO' : 'READY')); m.position.set(s[0], s[1] - .42, s[2] + .03); st.g.add(m); st.shirts.push(m);
      const hk = cylH(); hk.position.set(s[0], s[1] - .04, s[2] + .03); st.g.add(hk); st.shirts.push(hk);
      m.userData.onTap = () => p ? openProduct(p.id, st) : openKind(st); if (c.pickables) c.pickables.push(m);
    });
  }
  const HOOK = new T.TorusGeometry(.05, .008, 5, 12), HMAT = new T.MeshStandardMaterial({ color: '#cfcfcf', metalness: .6, roughness: .4 });
  const cylH = () => { const m = new T.Mesh(HOOK, HMAT); m.userData.noMerge = m.userData.noMergeHard = true; return m; };

  /* ---------- katalog (fttr-shop.js, sama persis dengan Game Store) ---------- */
  let shopMod = null, shopP = null;
  const shopS = () => shopMod && shopMod.S;
  function ensureShop() { if (shopP) return shopP; shopP = (c.shop ? c.shop() : import('./fttr-shop.js?v=33')).then(m => { shopMod = m; if (m && m.S && m.S.listeners) m.S.listeners.add(() => stands.forEach(fill)); stands.forEach(fill); return m; }).catch(e => { shopP = null; console.warn('katalog stand', e); return null; }); return shopP; }
  function openKind(st) { ensureShop().then(m => { if (!(m && m.openCatalog)) { c.toast && c.toast('Katalog belum bisa dimuat.'); return; }
    const has = m.S && m.S.products && m.S.products.some(p => p.badge === st.kind);
    if (!has && m.S && m.S.status === 'ok') { const other = st.kind === 'ready' ? 'pre' : 'ready'; c.toast && c.toast(st.label + ' sedang kosong · lihat ' + KIND[other].label); m.openCatalog(other); return; }
    m.openCatalog(st.kind); }); }
  function openProduct(pid, st) { ensureShop().then(m => { if (m && m.openProduct) m.openProduct(pid, () => m.openCatalog(st.kind)); }); }

  let nearSt = null, tAcc = 0;
  return {
    build,
    list: () => stands.map(s => ({ id: s.id, kind: s.kind, x: s.x, z: s.z, shirts: s.shirts.length / 2, sig: s.sig })),
    near: () => nearSt ? { t: 'LIHAT KAOS ' + nearSt.label, go: () => openKind(nearSt) } : null,
    update(dt, px, pz) {
      tAcc += dt; if (tAcc < .25) return; tAcc = 0; nearSt = null; let best = 1e9;
      for (const s of stands) { const d = Math.hypot(px - s.x, pz - s.z); if (d < 60 && !shopP) ensureShop(); const lim = Math.max(s.w, s.d) / 2 + 2.6; if (d < lim && d < best) { best = d; nearSt = s; } }
    }
  };
}
