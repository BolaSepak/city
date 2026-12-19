/* city-merge.js (v52) - GABUNG GEOMETRI STATIS PER BLOK (optimasi draw call).
   Mesh statis di cityGroup (tidak bergerak, tidak di-toggle, bukan pickable/instanced/skinned/transparan/multi-material)
   digabung per (jenis material tanpa warna + bayangan + sel 64 m). Warna material ditanam ke atribut warna titik (vertexColors),
   jadi ratusan material yang hanya beda warna menjadi satu. Mesh asli disembunyikan (tetap ada untuk raycast/ketuk).
   PENJAGA: tiap 1,5 dtk anggota diperiksa; bila ada yang bergerak, dilepas dari scene, dimunculkan lagi oleh kode lain,
   atau leluhurnya disembunyikan -> anggota itu dikeluarkan dan selnya dibangun ulang (mesh asli dikembalikan).
   createMerger({THREE, root, pickables}) -> { update(dt), stats(), off() } */
export function createMerger(c) {
  const T = c.THREE, root = c.root, CELL = 40, ALLOW = new Set(['MeshLambertMaterial', 'MeshStandardMaterial', 'MeshPhongMaterial', 'MeshBasicMaterial', 'MeshToonMaterial']);
  const buckets = new Map(), member = new Map(), matCache = new Map(), seen = new Map();
  let t = 0, passes = 0, vt = 0, enabled = true;
  const wc = new T.Vector3(), inv = new T.Matrix4(), tmp = new T.Matrix4(), col = new T.Color();
  const hx = c => c ? c.getHexString() : '-', id = x => x ? x.uuid : '-';
  const matKey = m => [m.type, id(m.map), hx(m.emissive), m.emissiveIntensity, id(m.emissiveMap), m.side, m.flatShading ? 1 : 0, m.roughness, m.metalness, m.shininess, id(m.alphaMap), m.alphaTest,
    m.fog ? 1 : 0, m.toneMapped ? 1 : 0, m.polygonOffset ? [m.polygonOffsetFactor, m.polygonOffsetUnits].join('/') : 0, m.depthWrite ? 1 : 0, m.depthTest ? 1 : 0, m.wireframe ? 1 : 0, id(m.aoMap), id(m.normalMap), id(m.roughnessMap), id(m.lightMap), m.dithering ? 1 : 0].join('|');
  function sharedMat(m) { const k = matKey(m); let s = matCache.get(k); if (!s) { s = m.clone(); s.color = new T.Color(1, 1, 1); s.vertexColors = true; s.needsUpdate = true; s.name = 'merged:' + m.type; matCache.set(k, s); } return { k, s }; }
  let pick = new Set(c.pickables || []);
  function noMergeChain(o) { for (let q = o.parent; q && q !== root; q = q.parent) if (q.userData && q.userData.noMerge) return true; return false; }
  function hiddenChain(o) { for (let q = o.parent; q && q !== root; q = q.parent) if (!q.visible) return true; return false; }
  function attached(o) { for (let q = o; q; q = q.parent) if (q === root) return true; return false; }
  function eligible(o) {
    if (!o.isMesh || o.material && o.material.visible === false || o.isInstancedMesh || o.isSkinnedMesh || !o.visible || o.userData.__mNever || o.userData.mergedCell || o.userData.noMerge && (o.children.length || o.castShadow || o.userData.noMergeHard)) return false;   // noMerge pada mesh daun datar tanpa bayangan (lantai/marka statis) boleh, asal diam 2 pemindaian
    if (pick.has(o) || Array.isArray(o.material) || !o.material || !ALLOW.has(o.material.type) || o.material.transparent || o.material.userData.noMerge) return false;
    const g = o.geometry; if (!g || !g.attributes.position || g.morphAttributes && Object.keys(g.morphAttributes).length) return false;
    if (o.onBeforeRender !== T.Object3D.prototype.onBeforeRender || o.onAfterRender !== T.Object3D.prototype.onAfterRender) return false;
    if (!g.boundingSphere) g.computeBoundingSphere();
    if (g.boundingSphere.radius * o.matrixWorld.getMaxScaleOnAxis() > CELL * .6) return false;   // benda raksasa (tanah, laut, rel panjang) tidak digabung: hanya membuat sel tidak bisa di-cull
    return !hiddenChain(o) && !noMergeChain(o);
  }
  const msig = o => { const m = o.material; return m.uuid + (m.color ? m.color.getHex() : '') + (m.emissive ? m.emissive.getHex() : '') + '/' + m.emissiveIntensity + (m.map ? m.map.uuid : '') + (m.visible ? 1 : 0); };
  const sig = o => { const e = o.matrixWorld.elements; let h = ''; for (let i = 0; i < 16; i++) h += (Math.round(e[i] * 1000)) + ','; return h; };
  function bake(o, wantUV) {
    const g = o.geometry, n = g.attributes.position.count, m = o.material;
    tmp.multiplyMatrices(inv, o.matrixWorld);
    const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), cl = new Float32Array(n * 3), uv = wantUV ? new Float32Array(n * 2) : null;
    const P = g.attributes.position, N = g.attributes.normal, C = g.attributes.color, U = g.attributes.uv, v = new T.Vector3(), nm = new T.Matrix3().getNormalMatrix(tmp);
    col.copy(m.color || col.set(1, 1, 1));
    for (let i = 0; i < n; i++) {
      v.fromBufferAttribute(P, i).applyMatrix4(tmp); pos[i * 3] = v.x; pos[i * 3 + 1] = v.y; pos[i * 3 + 2] = v.z;
      if (N) { v.fromBufferAttribute(N, i).applyMatrix3(nm).normalize(); nor[i * 3] = v.x; nor[i * 3 + 1] = v.y; nor[i * 3 + 2] = v.z; }
      const r = C && m.vertexColors ? C.getX(i) : 1, gg = C && m.vertexColors ? C.getY(i) : 1, b = C && m.vertexColors ? C.getZ(i) : 1;
      cl[i * 3] = col.r * r; cl[i * 3 + 1] = col.g * gg; cl[i * 3 + 2] = col.b * b;
      if (uv) { uv[i * 2] = U ? U.getX(i) : 0; uv[i * 2 + 1] = U ? U.getY(i) : 0; }
    }
    let idx; if (g.index) idx = Array.from(g.index.array); else { idx = new Array(n); for (let i = 0; i < n; i++) idx[i] = i; }
    if (tmp.determinant() < 0) for (let i = 0; i < idx.length; i += 3) { const a = idx[i + 1]; idx[i + 1] = idx[i + 2]; idx[i + 2] = a; }
    return { pos, nor, cl, uv, idx, n, needNormal: !N };
  }
  function build(b) {
    if (b.mesh) { root.remove(b.mesh); b.mesh.geometry.dispose(); b.mesh = null; }
    const list = b.list.filter(o => member.get(o) === b);
    if (list.length < 2) { list.forEach(release); b.list = []; return; }
    root.updateMatrixWorld(true); inv.copy(root.matrixWorld).invert();
    const parts = list.map(o => bake(o, b.uv)); let nv = 0, ni = 0; parts.forEach(p => { nv += p.n; ni += p.idx.length; });
    const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), cl = new Float32Array(nv * 3), uv = b.uv ? new Float32Array(nv * 2) : null, I = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni);
    let ov = 0, oi = 0, anyNoNormal = false;
    for (const p of parts) { pos.set(p.pos, ov * 3); nor.set(p.nor, ov * 3); cl.set(p.cl, ov * 3); if (uv) uv.set(p.uv, ov * 2); for (let i = 0; i < p.idx.length; i++) I[oi + i] = p.idx[i] + ov; ov += p.n; oi += p.idx.length; if (p.needNormal) anyNoNormal = true; }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('normal', new T.BufferAttribute(nor, 3)); g.setAttribute('color', new T.BufferAttribute(cl, 3)); if (uv) g.setAttribute('uv', new T.BufferAttribute(uv, 2)); g.setIndex(new T.BufferAttribute(I, 1));
    if (anyNoNormal) g.computeVertexNormals(); g.computeBoundingSphere(); g.computeBoundingBox();
    const mesh = new T.Mesh(g, b.mat); mesh.castShadow = b.cast; mesh.receiveShadow = b.recv; mesh.matrixAutoUpdate = false; mesh.userData.mergedCell = true; mesh.userData.noMerge = true; mesh.name = 'merged-cell';
    root.add(mesh); b.mesh = mesh; b.list = list;
    list.forEach(o => { o.visible = false; });
  }
  function release(o) { const b = member.get(o); member.delete(o); seen.delete(o); if (o.userData.__mSig != null) delete o.userData.__mSig; if (attached(o) && !o.userData.__mShown) o.visible = true; delete o.userData.__mShown; return b; }
  function pass() {
    passes++; pick = new Set(c.pickables || []); root.updateMatrixWorld(true); const add = new Set();
    root.traverse(o => { if (member.has(o)) return; if (!eligible(o)) { seen.delete(o); return; } const s = sig(o); if (seen.get(o) === s) add.add(o); else seen.set(o, s); });
    if (!add.size) return 0;
    const dirty = new Set();
    for (const o of add) {
      const { k, s } = sharedMat(o.material); wc.copy(o.geometry.boundingSphere.center).applyMatrix4(o.matrixWorld); const cell = Math.floor(wc.x / CELL) + ',' + Math.floor(wc.z / CELL);   // sel menurut pusat geometri di dunia (ada mesh yang titiknya sudah berkoordinat dunia)
      const key = k + '#' + (o.castShadow ? 1 : 0) + (o.receiveShadow ? 1 : 0) + '@' + cell;
      let b = buckets.get(key); if (!b) { b = { key, list: [], mat: s, cast: o.castShadow, recv: o.receiveShadow, uv: !!o.material.map || !!o.material.aoMap || !!o.material.alphaMap || !!o.material.lightMap || !!o.material.normalMap || !!o.material.roughnessMap, mesh: null }; buckets.set(key, b); }
      b.list.push(o); member.set(o, b); o.userData.__mSig = sig(o); o.userData.__mMat = msig(o); dirty.add(b);
    }
    // sel yang anggotanya cuma satu tidak digabung (tidak menghemat apa pun) - anggota tetap tercatat, ditunggu teman pada pemindaian berikut
    for (const b of dirty) { if (b.list.length >= 2) build(b); else { b.list.forEach(o => { member.delete(o); seen.set(o, o.userData.__mSig); delete o.userData.__mSig; }); b.list = []; } }
    return add.size;
  }
  /* validasi dicicil: tiap panggilan memeriksa sebagian anggota (seluruh anggota terperiksa ~tiap 1,5 dtk) supaya tidak ada patah-patah berkala di HP */
  let vIter = null;
  function validate(frac) {
    const bad = new Map(), n = frac ? Math.max(40, Math.ceil(member.size * frac)) : Infinity; let k = 0;
    if (!frac || !vIter) vIter = member.entries();
    while (k < n) {
      const it = vIter.next(); if (it.done) { vIter = null; break; } k++;
      const [o, b] = it.value; if (member.get(o) !== b) continue;
      let ok = attached(o) && !hiddenChain(o);
      if (ok && o.visible) { o.userData.__mShown = true; ok = false; }                 // kode lain memunculkannya lagi
      if (ok) { o.updateWorldMatrix(true, false); if (sig(o) !== o.userData.__mSig || msig(o) !== o.userData.__mMat) ok = false; }   // bergerak, atau warna/material diganti
      if (!ok) { if (!bad.has(b)) bad.set(b, []); bad.get(b).push(o); }
    }
    // benda yang ternyata bergerak/di-toggle dikeluarkan dan tidak digabung lagi
    if (bad.size) vIter = null;
    for (const [b, os] of bad) { os.forEach(o => { release(o); seen.delete(o); o.userData.__mNever = true; }); b.list = b.list.filter(o => member.get(o) === b); build(b); }
    return bad.size;
  }
  /* PENGHEMAT BENDA BERGERAK: grup noMerge (mobil, warga, hewan, perahu, kereta...) disembunyikan bila jauh dari pemain.
     3D: batas min(R, 40 + 10 x jari-jari benda) -> benda kecil hilang ~45 m (sudah tertutup kabut), benda besar tetap. 2.5D: batas = radius pandang + jari-jari. */
  const movers = []; let mvT = 0, mvScan = 0; const bs = new T.Box3(), sp = new T.Sphere(), wp = new T.Vector3();
  function scanMovers() { const seenSet = new Set(movers.map(m => m.o)); root.traverse(o => { if (o === root || seenSet.has(o) || !o.userData.noMerge || o.userData.mergedCell || !o.children.length) return; for (let q = o.parent; q && q !== root; q = q.parent) if (q.userData.noMerge) return;
      bs.setFromObject(o); if (bs.isEmpty()) return; bs.getBoundingSphere(sp); o.getWorldPosition(wp); movers.push({ o, r: Math.max(.5, sp.radius), hid: false }); }); }
  function cullMovers(dt, px, pz, R, persp) {
    mvT -= dt; if (mvT > 0) return; mvT = .25; if (--mvScan <= 0) { mvScan = 40; scanMovers(); }
    for (const m of movers) { const o = m.o; if (!o.parent) continue; o.getWorldPosition(wp); const lim = persp ? Math.min(R, 40 + 10 * m.r) : R + m.r, far = Math.hypot(wp.x - px, wp.z - pz) > lim;
      if (far && o.visible) { o.visible = false; m.hid = true; } else if (!far && m.hid) { if (!o.visible) o.visible = true; m.hid = false; } else if (m.hid && o.visible) m.hid = false; }
  }
  function showMovers() { for (const m of movers) if (m.hid) { m.o.visible = true; m.hid = false; } }
  const origEligible = eligible;
  return {
    update(dt) {
      if (!enabled) return; t += dt; vt += dt;
      if (member.size) validate(Math.min(.5, dt / 1.5));
      if ((passes < 2 && t > 2.5 + passes * 1.6) || t > 20) { if (t > 20) t = 4; pass(); }
    },
    movers(dt, px, pz, R, persp) { if (!enabled) return; cullMovers(dt, px, pz, R, persp); },
    showMovers,
    stats() { let cells = 0, members = 0, tris = 0; for (const b of buckets.values()) if (b.mesh) { cells++; members += b.list.length; tris += b.mesh.geometry.index.count / 3; } return { cells, members, materials: matCache.size, passes, tris: Math.round(tris), movers: movers.length, hidden: movers.filter(m => m.hid).length }; },
    off() { enabled = false; showMovers(); for (const b of buckets.values()) { if (b.mesh) { root.remove(b.mesh); b.mesh.geometry.dispose(); b.mesh = null; } b.list.forEach(o => { member.delete(o); if (attached(o)) o.visible = true; }); b.list = []; } seen.clear(); },
    _eligible: origEligible, _pass: pass, _validate: () => validate(), _cull: (px, pz) => { mvT = 0; cullMovers(0, px, pz, 130, true); }
  };
}
