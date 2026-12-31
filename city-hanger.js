/* city-hanger.js (v55) - SALINAN kode hanger + kaos 3D dari game.js (Game Store), supaya kaos di stand city sama persis:
   badan kaos berlipit (RINGS), lengan, kerah, hanger kawat, tag harga; desain cetak asli produk (PNG admin) di dada,
   cadangan: foto produk tanpa latar (flood-fill). Hanya ~12 kaos terdekat yang memakai tekstur penuh (hemat memori), sisanya warna kain polos.
   Rak = rel besi + tiang + kaki, persis syncHangers() di game.
   createHangerKit({THREE, rp}) -> { rack(parent, n, opts) -> {hangers:[{g,m,set(p)}], len}, tick(px,pz), sway(t) } */
export function createHangerKit(c) {
  const THREE = c.THREE, rp = c.rp || (n => 'Rp' + Math.round(Number(n) || 0).toLocaleString('id-ID'));
  function mergeG(list) {
    const pos = [], nor = [], uv = [], idx = []; let off = 0;
    list.forEach(g => {
      const p = g.attributes.position, n = g.attributes.normal, u = g.attributes.uv;
      for (let i = 0; i < p.count; i++) { pos.push(p.getX(i), p.getY(i), p.getZ(i)); nor.push(n.getX(i), n.getY(i), n.getZ(i)); uv.push(u ? u.getX(i) : 0, u ? u.getY(i) : 0); }
      if (g.index) for (let i = 0; i < g.index.count; i++) idx.push(g.index.getX(i) + off); else for (let i = 0; i < p.count; i++) idx.push(i + off);
      off += p.count;
    });
    const m = new THREE.BufferGeometry();
    m.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); m.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); m.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); m.setIndex(idx);
    return m;
  }
  const RINGS = [[-.72, .255, .075], [-.55, .25, .078], [-.4, .245, .08], [-.25, .25, .085], [-.14, .255, .082], [-.095, .235, .07], [-.06, .17, .062], [-.035, .105, .055], [-.02, .085, .05]];
  function shirtParts() {
    const NS = 22, pos = [], idx = [];
    RINGS.forEach(([y, a, b], i) => {
      for (let j = 0; j < NS; j++) {
        const th = j / NS * Math.PI * 2, cc = Math.cos(th), s = Math.sin(th);
        const fold = 1 + .022 * Math.sin(3 * th + y * 18) + .014 * Math.sin(5 * th - y * 31 + 1.3) + (i === 0 ? .012 * Math.sin(7 * th) : 0);
        let yy = y; if (i >= 7 && s > 0) yy -= (i === 8 ? .04 : .02) * s; if (i === 0) yy += .012 * Math.sin(4 * th + 1);
        pos.push(a * cc * fold, yy, b * s * fold);
      }
    });
    for (let i = 0; i < RINGS.length - 1; i++) for (let j = 0; j < NS; j++) {
      const a = i * NS + j, b = i * NS + (j + 1) % NS, cc = (i + 1) * NS + (j + 1) % NS, d = (i + 1) * NS + j;
      idx.push(a, d, b, b, d, cc);
    }
    const torso = new THREE.BufferGeometry(); torso.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); torso.setIndex(idx); torso.computeVertexNormals();
    const collar = new THREE.TorusGeometry(.07, .009, 6, 18); collar.rotateX(Math.PI / 2); collar.scale(1.2, 1, .72); collar.translate(0, -.03, 0);
    const sleeves = [1, -1].map(s => {
      const g = new THREE.CylinderGeometry(.074, .09, .23, 14, 3, true), p = g.attributes.position;
      for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 + .03 * Math.sin(3 * Math.atan2(z, x) + y * 25); p.setXYZ(i, x * k, y, z * k); }
      const m = new THREE.Matrix4().makeTranslation(s * .3016, -.153, 0).multiply(new THREE.Matrix4().makeRotationZ(-s * 115 * Math.PI / 180)).multiply(new THREE.Matrix4().makeScale(1, 1, .8));
      g.applyMatrix4(m); return g;
    });
    return { torso, collar, sleeves };
  }
  function hangerGeo() {
    const N = new THREE.Vector3(0, 0, 0), A = new THREE.Vector3(-.21, -.1, 0), B = new THREE.Vector3(.21, -.1, 0);
    const path = new THREE.CurvePath(); path.add(new THREE.LineCurve3(A, N)); path.add(new THREE.LineCurve3(N, B)); path.add(new THREE.LineCurve3(B, A));
    const tube = new THREE.TubeGeometry(path, 30, .007, 5, false);
    const stem = new THREE.CylinderGeometry(.007, .007, .17, 5); stem.translate(0, .085, 0);
    const ring = new THREE.TorusGeometry(.03, .007, 5, 14); ring.rotateY(Math.PI / 2); ring.translate(0, .2, 0);
    return mergeG([tube, stem, ring]);
  }
  const CN = [[/hitam|black/i, '#141414'], [/putih|white/i, '#e9e9e6'], [/abu|grey|gray|ash|charcoal/i, '#7d7d80'], [/biru|blue|navy/i, '#2c4a7a'], [/merah|red|maroon/i, '#8a1d1d'], [/hijau|green|olive/i, '#3c5a3a'], [/coklat|cokelat|brown/i, '#4a1f20'], [/krem|cream|beige|sand/i, '#b9a98b'], [/kuning|yellow/i, '#d6c43a']];
  const colorOf = p => { const s = (p.colors && p.colors[0]) || ''; for (const [re, cc] of CN) if (re.test(s)) return cc; return ['#141414', '#e9e9e6', '#7d7d80'][(p.name || '').length % 3]; };

  const SC = 1.3, TW = 256, TH = 512, TAGW = 192;
  let HGEO = null, photoBusy = 0; const all = [];
  const PH = {}, plainM = {}, AR = {};
  const FAB_UV = [224 / TW, 1 - 288 / TH];
  const PRINT_W = .28, PRINT_TOP = -.15, PRINT_MAXH = .40;
  const frontUV = (x, y) => { const s = Math.max(.004, Math.min(.996, (x + .44) / .88)), tt = Math.max(.004, Math.min(.996, (y + .74) / .74)); return [s, 1 - (1 - tt) * .5]; };
  function buildHGeo() {
    const P = [], N = [], U = [], C = [], I = []; let off = 0;
    const addIndexed = (g, col, uvf) => {
      const p = g.attributes.position, n = g.attributes.normal, u = g.attributes.uv;
      for (let i = 0; i < p.count; i++) { P.push(p.getX(i), p.getY(i), p.getZ(i)); N.push(n.getX(i), n.getY(i), n.getZ(i)); C.push(col[0], col[1], col[2]); const t = uvf(p.getX(i), p.getY(i), u ? u.getX(i) : 0, u ? u.getY(i) : 0); U.push(t[0], t[1]); }
      if (g.index) for (let i = 0; i < g.index.count; i++) I.push(g.index.getX(i) + off); else for (let i = 0; i < p.count; i++) I.push(i + off);
      off += p.count;
    };
    const addTris = g => {
      const p = g.attributes.position, n = g.attributes.normal, ix = g.index, cnt = ix ? ix.count : p.count;
      for (let t = 0; t < cnt; t += 3) {
        const v = [0, 1, 2].map(k => ix ? ix.getX(t + k) : t + k), front = (p.getZ(v[0]) + p.getZ(v[1]) + p.getZ(v[2])) / 3 > 1e-4;
        v.forEach(i => { P.push(p.getX(i), p.getY(i), p.getZ(i)); N.push(n.getX(i), n.getY(i), n.getZ(i)); C.push(1, 1, 1); const uv = front ? frontUV(p.getX(i), p.getY(i)) : FAB_UV; U.push(uv[0], uv[1]); I.push(off++); });
      }
    };
    addIndexed(hangerGeo(), [.012, .012, .012], () => FAB_UV);
    const sp = shirtParts(); addTris(sp.torso); sp.sleeves.forEach(addTris); addIndexed(sp.collar, [1, 1, 1], () => FAB_UV);
    const tag = new THREE.PlaneGeometry(.15, .15); tag.rotateX(-.05); tag.translate(0, -.6, .105);
    addIndexed(tag, [1, 1, 1], (x, y, pu, pv) => [(2 + pu * (TAGW - 4)) / TW, 1 - (256 + 2 + (1 - pv) * (TAGW - 4)) / TH]);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I);
    return g;
  }
  function plainMat(hex) {
    return plainM[hex] || (plainM[hex] = (() => {
      const cv = document.createElement('canvas'); cv.width = cv.height = 4; const x = cv.getContext('2d'); x.fillStyle = hex; x.fillRect(0, 0, 4, 4);
      const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace;
      return new THREE.MeshLambertMaterial({ map: t, vertexColors: true, side: THREE.DoubleSide });
    })());
  }
  function drawTag(cx, p) {
    const W = TAGW; cx.fillStyle = '#fffdf3'; cx.fillRect(0, 0, W, W); cx.fillStyle = '#111'; cx.fillRect(0, 0, W, 30);
    cx.fillStyle = '#ffca1f'; cx.font = 'bold 19px monospace'; cx.textAlign = 'center'; cx.fillText(String(p.status || p.badge || '').toUpperCase().slice(0, 14), W / 2, 22);
    cx.fillStyle = '#111'; cx.font = 'bold 27px Arial Narrow, Arial, sans-serif';
    const words = String(p.name || '').toUpperCase().split(/\s+/); const lines = []; let cur = '';
    words.forEach(wd => { if (cx.measureText((cur + ' ' + wd).trim()).width > W - 16 && cur) { lines.push(cur); cur = wd; } else cur = (cur + ' ' + wd).trim(); }); if (cur) lines.push(cur);
    lines.slice(0, 3).forEach((l, i) => cx.fillText(l, W / 2, 66 + i * 30));
    cx.font = 'bold 25px monospace'; cx.fillText(p.priceN ? rp(p.priceN) : 'SOON', W / 2, W - 14);
  }
  function drawArtwork(cx, im) {
    const ar = im.naturalHeight / im.naturalWidth; let w = PRINT_W, h = w * ar; if (h > PRINT_MAXH) { h = PRINT_MAXH; w = h / ar; }
    cx.drawImage(im, (.44 - w / 2) / .88 * TW, (1 - (PRINT_TOP + .74) / .74) * 256, w / .88 * TW, h / .74 * 256);
  }
  function drawFull(o) {
    const cx = o.cv.getContext('2d'), p = o.p; cx.setTransform(o.k, 0, 0, o.k, 0, 0); cx.fillStyle = o.hex; cx.fillRect(0, 0, TW, TH);
    if (p.design) { const im = AR[p.design]; if (im) drawArtwork(cx, im); }
    else { const ph = PH[p.thumb]; if (ph) cx.drawImage(ph.cut, ph.bx, ph.by, ph.bw, ph.bh, 0, 0, TW, TW); }
    cx.save(); cx.translate(0, 256); drawTag(cx, p); cx.restore(); o.full.map.needsUpdate = true;
  }
  function makeFull(o) {
    o.k = o.p.design ? 2 : 1; o.cv = document.createElement('canvas'); o.cv.width = TW * o.k; o.cv.height = TH * o.k;
    const t = new THREE.CanvasTexture(o.cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
    o.full = new THREE.MeshLambertMaterial({ map: t, vertexColors: true, side: THREE.DoubleSide }); o.m.material = o.full; drawFull(o);
  }
  function dropFull(o) { o.m.material = plainMat(o.hex); o.full.map.dispose(); o.full.dispose(); o.full = null; o.cv = null; }
  function makeCut(im) {
    const w = im.naturalWidth, h = im.naturalHeight, whole = { cut: im, bx: 0, by: 0, bw: w, bh: h };
    try {
      const cv3 = document.createElement('canvas'); cv3.width = w; cv3.height = h; const cx = cv3.getContext('2d', { willReadFrequently: true }); cx.drawImage(im, 0, 0);
      const d = cx.getImageData(0, 0, w, h), px = d.data, N = w * h; let r = 0, g = 0, b = 0, n = 0;
      const edge = (x, y) => { const i = (y * w + x) * 4; r += px[i]; g += px[i + 1]; b += px[i + 2]; n++; };
      for (let x = 0; x < w; x++) { edge(x, 0); edge(x, h - 1); } for (let y = 1; y < h - 1; y++) { edge(0, y); edge(w - 1, y); }
      r /= n; g /= n; b /= n;
      const bg = new Uint8Array(N), st = [], isBg = i => { const k = i * 4; return Math.abs(px[k] - r) + Math.abs(px[k + 1] - g) + Math.abs(px[k + 2] - b) < 92; };
      const push = i => { if (!bg[i] && isBg(i)) { bg[i] = 1; st.push(i); } };
      for (let x = 0; x < w; x++) { push(x); push((h - 1) * w + x); } for (let y = 0; y < h; y++) { push(y * w); push(y * w + w - 1); }
      while (st.length) { const i = st.pop(), x = i % w, y = (i / w) | 0; if (x > 0) push(i - 1); if (x < w - 1) push(i + 1); if (y > 0) push(i - w); if (y < h - 1) push(i + w); }
      let x0 = w, y0 = h, x1 = 0, y1 = 0, fg = 0;
      for (let i = 0; i < N; i++) { if (bg[i]) px[i * 4 + 3] = 0; else { fg++; const x = i % w, y = (i / w) | 0; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } }
      if (fg < N * .12 || x1 - x0 < w * .25 || y1 - y0 < h * .25) return whole;
      cx.putImageData(d, 0, 0); return { cut: cv3, bx: x0, by: y0, bw: x1 - x0 + 1, bh: y1 - y0 + 1 };
    } catch (e) { return whole; }
  }
  function loadPhoto(o) {
    const p = o.p, d = p.design, u = d || p.thumb; if (!u || o.ph) return; o.ph = 1;
    const cache = d ? AR : PH;
    if (cache[u] !== undefined) { if (cache[u]) drawFull(o); return; }
    if (photoBusy >= 2) { o.ph = 0; return; }
    photoBusy++; cache[u] = null; const im = new Image(); im.crossOrigin = 'anonymous';
    im.onload = () => { photoBusy--; cache[u] = d ? im : makeCut(im); all.forEach(q => { if (q.p && (q.p.design || q.p.thumb) === u && q.full) drawFull(q); }); };
    im.onerror = () => { photoBusy--; };
    im.src = u.includes('/upload/') ? u.replace('/upload/', d ? '/upload/w_700,c_limit/' : '/upload/w_256,c_limit,q_auto/') : u;
  }
  const metal = new THREE.MeshStandardMaterial({ color: 0x151515, metalness: .8, roughness: .35 });
  const cyl = (p, r, h, x, y, z, rx, rz) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 10), metal); m.position.set(x, y, z); if (rx) m.rotation.x = rx; if (rz) m.rotation.z = rz; m.castShadow = true; p.add(m); return m; };
  const bx = (p, w, h, d, x, y, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), metal); m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; p.add(m); return m; };
  const SP = .8;
  return {
    colorOf,
    /* rak game: rel besi sepanjang x (tinggi 1,98 m), tiang 2 m di kedua ujung + kaki; n hanger berjarak 0,8 m, kaos menghadap +z */
    rack(parent, n, o = {}) {
      if (!HGEO) HGEO = buildHGeo();
      const span = (n - 1) * SP, len = span + .95, rg = new THREE.Group(); rg.position.set(o.x || 0, 0, o.z || 0); parent.add(rg);
      cyl(rg, .02, len, 0, 1.98, 0, 0, Math.PI / 2);
      [-len / 2, len / 2].forEach(x => { cyl(rg, .026, 2, x, 1, 0); bx(rg, .05, .03, .7, x, .015, 0); });
      const hangers = [];
      for (let i = 0; i < n; i++) {
        const g = new THREE.Group(); g.position.set(-span / 2 + i * SP, 1.98, 0); g.scale.setScalar(SC); g.userData.noMerge = true;
        const o2 = { g, m: null, p: null, hex: '#7d7d80', full: null, cv: null, k: 1, ph: 0, ph0: i * 1.7 + Math.random() * 3 };
        o2.m = new THREE.Mesh(HGEO, plainMat(o2.hex)); o2.m.position.y = -.2; o2.m.castShadow = true; o2.m.userData.noMerge = o2.m.userData.noMergeHard = true; g.add(o2.m); rg.add(g);
        o2.set = p => { if (o2.full) dropFull(o2); o2.p = p; o2.ph = 0; o2.hex = p ? colorOf(p) : '#7d7d80'; o2.m.material = plainMat(o2.hex); };
        hangers.push(o2); all.push(o2);
      }
      return { group: rg, hangers, len };
    },
    /* seperti photoTick() game: hanya ~12 kaos terdekat (< 8 m) memakai tekstur desain asli; dilepas lagi bila > 10 m */
    tick(px, pz) {
      const v = new THREE.Vector3();
      const list = all.filter(o => o.p && o.g.parent).map(o => { o.g.getWorldPosition(v); return { o, d: Math.hypot(px - v.x, pz - v.z) }; }).sort((a, b) => a.d - b.d); let made = 0;
      list.forEach(({ o, d }, k) => {
        if (k < 12 && d < 8) { if (!o.full && made < 2) { makeFull(o); made++; o.ph = 0; } if (o.full && !o.ph) loadPhoto(o); }
        else if (o.full && (k > 16 || d > 10)) { dropFull(o); o.ph = 0; }
      });
    },
    sway(t) { all.forEach(o => { o.g.rotation.x = Math.sin(t * 1.3 + o.ph0) * .016; }); }
  };
}
