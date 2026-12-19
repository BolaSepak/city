/* city-pitch.js (v50) - LAPANGAN PERSIS GAME (outdoor.js game: F, stepBall, penaltyResult, pickKeeperSide, swipeAim, swipeSpeed, goal, kiper robot,
   bola, tendang E, mode penalti kamera di belakang bola). Menggantikan city-penalty.js (lapangan kecil 8 x 5 m).
   Sumbu lokal: u = panjang lapangan (= z game, +u = gawang penalti / "selatan" game), v = lebar (= x game). Lapangan sejajar sumbu x dunia:
   x = CX + u, z = CZ + v. Ukuran game: 16,2 x 8,2 m, gawang lebar 3,4 m tinggi 2 m dalam 1,72 m, mulut gawang 2,04 m dari ujung, titik penalti 4,2 m.
   Dipasang dari city.js: createPitch({THREE, cityGroup, solids, getPlayer, getCamera, toast, roadDist, center:{x,z}}) -> P
   P = {spot, state:{active}, start(), stop(), inField(), kickE(), camHook} ; window.FTTRCamHook dipakai city.js sebelum render. */
export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const L = 16.2, WD = 8.2, HALF = 1.7, GH = 2, MOUTH = L / 2 - 2.04, BACK = L / 2 - .32, PEN = MOUTH - 4.2, BU = L / 2 - .25, BV = WD / 2 - .25;
// ---- fungsi murni: sama dengan outdoor.js game (z->u, x->v) ----
export function stepBall(b, dt) {
  b.vy -= 9.8 * dt; b.u += b.vu * dt; b.v += b.vv * dt; b.y += b.vy * dt;
  if (b.y < .18) { b.y = .18; if (Math.abs(b.vy) > 1) b.vy = -b.vy * .55; else b.vy = 0; }
  const f = Math.pow(b.y <= .19 ? .3 : .85, dt); b.vu *= f; b.vv *= f;
  const inMouth = Math.abs(b.v) < HALF && b.y < 2; let goal = false;
  if (inMouth && (b.u > MOUTH - .1 || b.u < -MOUTH + .1)) goal = true;
  if (inMouth) { if (b.u > BACK - .2) { b.u = BACK - .2; b.vu = -Math.abs(b.vu) * .25; } if (b.u < -BACK + .2) { b.u = -BACK + .2; b.vu = Math.abs(b.vu) * .25; } }
  else { if (b.u > MOUTH) { b.u = MOUTH; b.vu = -Math.abs(b.vu) * .5; } if (b.u < -MOUTH) { b.u = -MOUTH; b.vu = Math.abs(b.vu) * .5; } }
  if (b.v < -BV) { b.v = -BV; b.vv = Math.abs(b.vv) * .5; } if (b.v > BV) { b.v = BV; b.vv = -Math.abs(b.vv) * .5; }
  if (b.u < -BU) { b.u = -BU; b.vu = Math.abs(b.vu) * .5; } if (b.u > BU) { b.u = BU; b.vu = -Math.abs(b.vu) * .5; }
  return goal;
}
export function penaltyResult(aimX, power, keeperSide, rnd = Math.random) {
  if (power < .15) return 'LEMAH'; if (Math.abs(aimX) > .92 || power > .98 && rnd() < .3) return 'MELEBAR';
  const side = aimX < -.3 ? -1 : aimX > .3 ? 1 : 0, saved = side === keeperSide && !(Math.abs(aimX) > .7 && power > .8 && rnd() < .35);
  return saved ? 'DITEPIS' : 'GOL';
}
export function pickKeeperSide(aimX = 0, rnd = Math.random) { const side = aimX < -.3 ? -1 : aimX > .3 ? 1 : 0; return rnd() < .9 ? side : [-1, 0, 1].filter(v => v !== side)[rnd() < .5 ? 0 : 1]; }
export const swipeSpeed = (dx, dy, ms) => clamp(Math.hypot(dx, dy) / Math.max(30, ms) / 2.2, 0, 1);
export function swipeAim(dx, dy, W = 160, H = 220) { return { aim: clamp(dx / W, -1, 1), power: clamp(-dy / H, 0, 1) }; }

export function createPitch(c) {
  const T = c.THREE, CX = c.center.x, CZ = c.center.z, P = {}, W = (u, v) => ({ x: CX + u, z: CZ + v });
  const g = new T.Group(); g.position.set(CX, 0, CZ); c.cityGroup.add(g);
  const mat = (col, o = {}) => new T.MeshLambertMaterial({ color: col, ...o }), basic = o => new T.MeshBasicMaterial(o);
  const box = (w, h, d, col, u, y, v, par) => { const m = new T.Mesh(new T.BoxGeometry(w, h, d), mat(col)); m.position.set(u, y, v); (par || g).add(m); return m; };   // w = arah u, d = arah v
  // ---------- lantai lapangan: karet hijau 12 garis + garis putih (62 px/m, sama dengan game) ----------
  { const k = 62, cv = document.createElement('canvas'); cv.width = Math.round(L * k); cv.height = Math.round(WD * k); const t = cv.getContext('2d'), W2 = cv.width, H2 = cv.height;
    for (let i = 0; i < 12; i++) { t.fillStyle = i % 2 ? '#2f8f3a' : '#37a044'; t.fillRect(i * W2 / 12, 0, W2 / 12 + 1, H2); }
    t.strokeStyle = '#fff'; t.lineWidth = 5; const m = .2 * k, U = u => (u + L / 2) * k, V = v => (v + WD / 2) * k;
    t.strokeRect(m, m, W2 - 2 * m, H2 - 2 * m); t.beginPath(); t.moveTo(U(0), m); t.lineTo(U(0), H2 - m); t.stroke(); t.beginPath(); t.arc(U(0), V(0), 1.5 * k, 0, 7); t.stroke();
    [[MOUTH, -1], [-MOUTH, 1]].forEach(([mu, s]) => { t.strokeRect(U(mu) + (s < 0 ? -3.2 * k : 0), V(-2.7), 3.2 * k, 5.4 * k); t.strokeRect(U(mu) + (s < 0 ? -.6 * k : 0), V(-HALF), .6 * k, 2 * HALF * k); });
    t.fillStyle = '#fff'; t.beginPath(); t.arc(U(PEN), V(0), 6, 0, 7); t.fill();
    const tx = new T.CanvasTexture(cv); tx.colorSpace = T.SRGBColorSpace; tx.anisotropy = 4;
    const fl = new T.Mesh(new T.PlaneGeometry(L, WD), basic({ map: tx, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 })); fl.rotation.x = -Math.PI / 2; fl.position.y = .04; g.add(fl);
    const rim = new T.Mesh(new T.PlaneGeometry(L + 1.4, WD + 1.4), mat(0x9a9da1, { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })); rim.rotation.x = -Math.PI / 2; rim.position.y = .03; g.add(rim); }
  // ---------- gawang 2 sisi (sama dengan goal() game) ----------
  const goal = (mouthU, backU) => { const h = GH, dd = Math.abs(backU - mouthU), mu = (mouthU + backU) / 2, ghost = o => { o.material.transparent = true; o.material.opacity = .22; };
    [-1, 1].forEach(s => { box(.1, h, .1, 0xffffff, mouthU, h / 2, s * HALF); box(.08, h, .08, 0xdddddd, backU, h / 2, s * HALF); box(dd, .06, .06, 0xdddddd, mu, h, s * HALF); ghost(box(dd, h, .04, 0xdddddd, mu, h / 2, s * HALF)); });
    box(.1, .1, HALF * 2 + .1, 0xffffff, mouthU, h, 0); ghost(box(.04, h, HALF * 2, 0xdddddd, backU, h / 2, 0)); ghost(box(dd, .04, HALF * 2, 0xdddddd, mu, h, 0)); };
  goal(MOUTH, BACK); goal(-MOUTH, -BACK);
  // ---------- kiper robot (gawang penalti), hanya miring ----------
  const keeper = new T.Group(); box(.3, 1.0, .5, 0x1f4fd8, 0, 1.0, 0, keeper); box(.3, .34, .34, 0xe8c9a0, 0, 1.75, 0, keeper); box(.22, .22, .22, 0x111111, 0, 1.0, -.45, keeper); box(.22, .22, .22, 0x111111, 0, 1.0, .45, keeper); box(.26, .8, .4, 0x1f4fd8, 0, .4, 0, keeper);
  const lean = new T.Group(); lean.userData.noMerge = true; lean.position.set(MOUTH + .35, 0, 0); lean.add(keeper); g.add(lean);
  // ---------- bola (tekstur sama dengan game) ----------
  const ballTex = (() => { const cv = document.createElement('canvas'); cv.width = 128; cv.height = 64; const t = cv.getContext('2d'); t.fillStyle = '#f2f2f2'; t.fillRect(0, 0, 128, 64); t.fillStyle = '#111'; for (let i = 0; i < 6; i++) { t.beginPath(); t.arc(10 + i * 22, 14 + (i % 2) * 30, 9, 0, 7); t.fill(); } const x = new T.CanvasTexture(cv); x.colorSpace = T.SRGBColorSpace; x.wrapS = x.wrapT = T.RepeatWrapping; return x; })();
  const ballM = new T.Mesh(new T.SphereGeometry(.18, 18, 14), mat(0xffffff, { map: ballTex })); ballM.castShadow = true; ballM.userData.noMerge = ballM.userData.noMergeHard = true; g.add(ballM);
  // ---------- pagar besi keliling + gerbang menghadap jalan ----------
  const FU = L / 2 + .55, FV = WD / 2 + .55, FH = 2.2, GATE = 2.2;
  const sideToRoad = c.roadDist ? (c.roadDist(CX, CZ + FV + 2) < c.roadDist(CX, CZ - FV - 2) ? 1 : -1) : 1;
  { const bars = [], rails = [], posts = [];
    const run = (u0, v0, u1, v1, gap) => { const len = Math.hypot(u1 - u0, v1 - v0), n = Math.round(len / .14);
      for (let i = 0; i <= n; i++) { const t = i / n, u = u0 + (u1 - u0) * t, v = v0 + (v1 - v0) * t; if (gap && Math.abs(gap(u, v)) < GATE / 2) continue; bars.push([u, v]); if (i % 18 === 0 || i === n) posts.push([u, v]); }
      const segs = gap ? [[0, .5 - GATE / 2 / len], [.5 + GATE / 2 / len, 1]] : [[0, 1]];
      for (const [a, b] of segs) { const ua = u0 + (u1 - u0) * a, va = v0 + (v1 - v0) * a, ub = u0 + (u1 - u0) * b, vb = v0 + (v1 - v0) * b; rails.push([ua, va, ub, vb]);
        const w0 = W(ua, va), w1 = W(ub, vb), sl = Math.hypot(w1.x - w0.x, w1.z - w0.z); if (c.solids && sl > .2) c.solids.push({ x: (w0.x + w1.x) / 2, z: (w0.z + w1.z) / 2, w: Math.abs(u1 - u0) > .1 ? sl + .1 : .3, d: Math.abs(u1 - u0) > .1 ? .3 : sl + .1 }); } };
    run(-FU, -FV, FU, -FV, sideToRoad < 0 ? (u => u) : null); run(-FU, FV, FU, FV, sideToRoad > 0 ? (u => u) : null); run(-FU, -FV, -FU, FV, null); run(FU, -FV, FU, FV, null);
    const ink = mat(0x1d1f22), inst = (geo, list, place) => { const m = new T.InstancedMesh(geo, ink, list.length), o = new T.Object3D(); list.forEach((q, i) => { place(o, q); o.updateMatrix(); m.setMatrixAt(i, o.matrix); }); m.castShadow = true; g.add(m); return m; };
    inst(new T.BoxGeometry(.035, FH, .035), bars, (o, [u, v]) => o.position.set(u, FH / 2, v));
    inst(new T.BoxGeometry(.08, FH + .1, .08), posts, (o, [u, v]) => o.position.set(u, (FH + .1) / 2, v));
    for (const y of [.12, FH - .05]) rails.forEach(([ua, va, ub, vb]) => { const len = Math.hypot(ub - ua, vb - va); box(Math.abs(ub - ua) > .1 ? len : .06, .06, Math.abs(ub - ua) > .1 ? .06 : len, 0x1d1f22, (ua + ub) / 2, y, (va + vb) / 2); }); }
  // ---------- keadaan ----------
  const st = { ball: { u: -1.5, v: 1.2, y: .18, vu: 0, vv: 0, vy: 0 }, score: { g: 0, s: 0, m: 0 }, scored: 0, ks: 0, last: null };
  const pen = { active: false, state: 'aim', aim: 0, power: 0, drag: null, t: 0, res: '', side: 0, to: null, from: null, dive: 0, speed: 0 };
  P.state = pen; P.spot = W(PEN, 0); P.center = { x: CX, z: CZ };
  const pl = () => c.getPlayer(), loc = p => ({ u: p.position.x - CX, v: p.position.z - CZ });
  P.inField = () => { const p = pl(); if (!p) return false; const q = loc(p); return Math.abs(q.u) <= L / 2 && Math.abs(q.v) <= WD / 2; };
  const trk = (k, d) => { try { window.ftrEvent && window.ftrEvent(k, d || ''); } catch (e) { } };
  // E di lapangan = tendang (game: ext.kick)
  P.kickE = () => { if (pen.active || !P.inField()) return false; const p = pl(), q = loc(p), b = st.ball; if (Math.hypot(q.u - b.u, q.v - b.v) > 1.5) { c.toast('Dekati bola dulu'); return true; }
    const ry = p.rotation.y; b.vu = Math.sin(ry) * 10; b.vv = Math.cos(ry) * 10; b.vy = 3.5; return true; };
  // ---------- antarmuka penalti (sama dengan game: tombol ✕ merah, tulisan "swipe untuk menendang", tanpa tulisan lain) ----------
  const ov = document.createElement('div'); ov.style.cssText = 'position:fixed;inset:0;z-index:44;display:none;touch-action:none';
  const x = document.createElement('button'); x.textContent = '✕'; x.setAttribute('aria-label', 'Keluar dari mode pinalti');
  x.style.cssText = 'position:fixed;left:calc(12px + env(safe-area-inset-left,0px));top:calc(64px + env(safe-area-inset-top,0px));width:44px;height:44px;padding:0;border-radius:50%;background:#e5252a;color:#111;border:2px solid #111;box-shadow:0 2px 0 #111;font:700 20px/40px system-ui,sans-serif;text-align:center;z-index:50;cursor:pointer';
  const hint = document.createElement('div'); hint.textContent = 'swipe untuk menendang';
  hint.style.cssText = 'position:fixed;left:0;right:0;bottom:calc(5px + env(safe-area-inset-bottom,0px));text-align:center;z-index:50;font:500 11px/1 system-ui,sans-serif;color:#f3efe6;opacity:.85;text-shadow:0 1px 2px #000;pointer-events:none';
  ov.append(x, hint); document.body.appendChild(ov);
  x.addEventListener('pointerdown', e => { e.stopPropagation(); }); x.addEventListener('click', e => { e.stopPropagation(); P.stop(); });
  ov.addEventListener('pointerdown', e => { if (e.target === x || pen.state !== 'aim') return; try { ov.setPointerCapture && ov.setPointerCapture(e.pointerId); } catch (er) { } pen.drag = { x: e.clientX, y: e.clientY, t: performance.now(), dx: 0, dy: 0 }; });
  ov.addEventListener('pointermove', e => { const d = pen.drag; if (!d) return; d.dx = e.clientX - d.x; d.dy = e.clientY - d.y; if (Math.hypot(d.dx, d.dy) < 10) d.t = performance.now(); const s = swipeAim(d.dx, d.dy); pen.aim = s.aim; pen.power = s.power; });
  const up = () => { const d = pen.drag; if (!d) return; pen.drag = null; pen.speed = swipeSpeed(d.dx, d.dy, performance.now() - d.t); shoot(); };
  ov.addEventListener('pointerup', up); ov.addEventListener('pointercancel', up);
  const fade = () => { const f = document.createElement('div'); f.style.cssText = 'position:fixed;inset:0;z-index:60;background:#fffdf3;opacity:.9;pointer-events:none;transition:opacity .45s'; document.body.appendChild(f); requestAnimationFrame(() => requestAnimationFrame(() => { f.style.opacity = '0'; })); setTimeout(() => f.remove(), 520); };
  P.start = () => {
    if (pen.active) return; trk('pinalti', 'mulai'); fade();
    const ch = document.querySelector('.vw-b[data-m="chase"]'); if (!document.body.classList.contains('view-chase') && ch) ch.click();
    pen.active = true; pen.state = 'aim'; pen.aim = 0; pen.power = 0; pen.drag = null; pen.dive = 0; Object.assign(st.ball, { u: PEN, v: 0, y: .18, vu: 0, vv: 0, vy: 0 });
    window.FTTRLock = true; ov.style.display = 'block'; document.body.classList.add('g-pen');
  };
  P.stop = () => {
    if (!pen.active) return; fade(); pen.active = false; ov.style.display = 'none'; document.body.classList.remove('g-pen'); window.FTTRLock = false; lean.rotation.x = 0;
    const p = pl(); if (p) { const w = W(PEN - 1.6, 0); if (window.FTTRCity) window.FTTRCity.teleport(w.x, w.z); p.rotation.y = Math.PI / 2; p.visible = true; }
    const ch = document.querySelector('.vw-b[data-m="chase"]'); if (ch) ch.click();   // kamera kembali ke belakang pemain, menghadap gawang
  };
  function shoot() {
    if (pen.power < .15 || pen.speed < .15) { c.toast('SWIPE LEBIH CEPAT KE ARAH GAWANG'); pen.state = 'aim'; return; }
    const side = pickKeeperSide(pen.aim), power = Math.min(.97, pen.speed); pen.side = side; pen.res = penaltyResult(pen.aim, power, side);
    const tv = pen.aim * (HALF + (pen.res === 'MELEBAR' ? .8 : 0)), ty = .2 + pen.power * 1.6;   // kamera menghadap +u: kanan layar = +v
    pen.from = { u: st.ball.u, v: st.ball.v, y: .18 }; pen.to = { v: tv, u: pen.res === 'DITEPIS' ? MOUTH + .15 : MOUTH + .5, y: ty }; pen.t = 0; pen.dur = 1 - .72 * pen.speed; pen.state = 'fly';
    pen.ang = pen.res === 'DITEPIS' ? clamp(Math.atan2(Math.abs(tv), Math.max(.4, ty)), .25, 1.35) : 1;
  }
  function penUpdate(dt) {
    lean.rotation.x = pen.dive;
    if (pen.state === 'aim') { pen.dive = 0; return; }
    const b = st.ball;
    if (pen.state === 'fly') { pen.t += dt / pen.dur; const u = Math.min(1, pen.t); b.u = pen.from.u + (pen.to.u - pen.from.u) * u; b.v = pen.from.v + (pen.to.v - pen.from.v) * u; b.y = pen.from.y + (pen.to.y - pen.from.y) * u + Math.sin(Math.PI * u) * .3 * pen.power;
      pen.dive += (pen.side * pen.ang - pen.dive) * Math.min(1, dt * 12);
      if (u >= 1) { pen.state = 'done'; pen.t = 0; { const n = st.score.g + st.score.s + st.score.m + 1; trk('tendang', pen.res + ' ke-' + n); }
        if (pen.res === 'GOL') { st.score.g++; c.toast('GOL!'); } else if (pen.res === 'DITEPIS') { st.score.s++; c.toast('DITEPIS KIPER!'); b.vu = -4; b.vy = 2; } else { st.score.m++; c.toast('MELEBAR!'); } } return; }
    if (pen.state === 'done') { pen.t += dt; if (pen.res === 'DITEPIS') stepBall(b, dt); if (pen.t > 1.6) { pen.state = 'aim'; pen.dive = 0; Object.assign(b, { u: PEN, v: 0, y: .18, vu: 0, vv: 0, vy: 0 }); } }
  }
  // kamera penalti: orang pertama di belakang bola menghadap gawang (game: cam (cx,1.6,pen-1.1) -> lookAt (cx,.8,mouthS+.5))
  window.FTTRCamHook = cam => { if (!pen.active) return false; const p = pl(); if (p) p.visible = false; const a = W(PEN - 1.1, 0), b = W(MOUTH + .5, 0); cam.position.set(a.x, 1.6, a.z); cam.lookAt(b.x, .8, b.z); cam.updateMatrixWorld(); return true; };
  // ---------- pembaruan tiap frame (dipanggil city.js) ----------
  P.update = dt => {
    const b = st.ball;
    if (pen.active) penUpdate(dt);
    else {
      const p = pl();
      if (p) { const q = loc(p), prev = st.last; st.last = q; const sp = prev && dt > 0 ? Math.hypot(q.u - prev.u, q.v - prev.v) / dt : 0;
        const du = b.u - q.u, dv = b.v - q.v, db = Math.hypot(du, dv); if (db < .6 && sp > .4 && db > 1e-3) { b.vu += du / db * 40 * dt; b.vv += dv / db * 40 * dt; } }
      if (stepBall(b, dt) && !st.scored) { st.scored = 1; st.score.g++; c.toast('GOL! ' + st.score.g); setTimeout(() => { Object.assign(b, { u: -1.5, v: 1.2, vu: 0, vv: 0, vy: 0 }); st.scored = 0; }, 1500); }
      st.ks += dt; lean.rotation.x = Math.sin(st.ks * 1.4) * .18;
      ballM.rotation.z -= b.vu * dt / .18; ballM.rotation.x += b.vv * dt / .18;
    }
    ballM.position.set(b.u, b.y, b.v);
  };
  return P;
}
