/* city-penalty.js (v41) - PINALTI + KIPER ROBOT di lapangan futsal kota (SITES.court), diport dari mode penalti game (outdoor.js).
   Tidak mengubah kamera kota: bidikan dihitung dari posisi gawang di LAYAR, jadi tahan terhadap sudut kamera apa pun.
   Dipasang dari city.js: createPenalty({THREE, cityGroup, SITES, getPlayer, getCamera, toast, teleport}) */
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export function penaltyResult(aimX, power, keeperSide, rnd = Math.random) {   // aimX -1..1, power 0..1, keeperSide -1/0/1
  if (power < .15) return 'LEMAH'; if (Math.abs(aimX) > .92 || power > .98 && rnd() < .3) return 'MELEBAR';
  const side = aimX < -.3 ? -1 : aimX > .3 ? 1 : 0, saved = side === keeperSide && !(Math.abs(aimX) > .7 && power > .8 && rnd() < .35);
  return saved ? 'DITEPIS' : 'GOL';
}
export function pickKeeperSide(aimX = 0, rnd = Math.random) { const side = aimX < -.3 ? -1 : aimX > .3 ? 1 : 0; return rnd() < .9 ? side : [-1, 0, 1].filter(v => v !== side)[rnd() < .5 ? 0 : 1]; }
export const swipeSpeed = (dx, dy, ms) => clamp(Math.hypot(dx, dy) / Math.max(30, ms) / 2.2, 0, 1);
const CSS = `.pn-btn{position:fixed;left:12px;bottom:calc(env(safe-area-inset-bottom,0px) + 96px);z-index:45;height:44px;padding:0 16px;border:2px solid #111;border-radius:12px;background:#fffdf3;color:#111;font:800 12px Inter,system-ui,sans-serif;letter-spacing:.06em;display:none}
.pn-ov{position:fixed;inset:0;z-index:80;touch-action:none;display:none}.pn-top{position:absolute;left:8px;right:8px;top:calc(env(safe-area-inset-top,0px) + 8px);display:flex;gap:8px;align-items:center;padding:6px;border-radius:14px;background:rgba(17,17,17,.82);color:#fffdf3;font:800 12px Inter,system-ui,sans-serif}
.pn-top b{flex:1;text-align:center;letter-spacing:.05em}.pn-x{height:38px;min-width:38px;border:0;border-radius:11px;background:rgba(255,253,243,.16);color:#fffdf3;font-weight:800}
.pn-msg{position:absolute;left:0;right:0;top:34%;text-align:center;font:900 44px Inter,system-ui,sans-serif;color:#fffdf3;text-shadow:0 3px 14px #000;pointer-events:none}
.pn-help{position:absolute;left:0;right:0;bottom:calc(env(safe-area-inset-bottom,0px) + 28px);text-align:center;font:700 13px Inter,system-ui,sans-serif;color:#fffdf3;text-shadow:0 1px 6px #000;pointer-events:none}`;
export function createPenalty(c) {
  const T = c.THREE, P = {}; const C = c.SITES.court, cx = C.x, GZ = C.z - 2.5 + .1, SPOT = GZ + 3.2, HALF = 1.3, GH = 1.25;   // gawang di ujung utara lapangan
  const g = new T.Group(); c.cityGroup.add(g);
  const mat = (col, o = {}) => new T.MeshLambertMaterial({ color: col, ...o }), box = (w, h, d, col, x, y, z, par) => { const m = new T.Mesh(new T.BoxGeometry(w, h, d), mat(col)); m.position.set(x, y, z); (par || g).add(m); return m; };
  // gawang: dua tiang + mistar + jaring tipis
  box(.08, GH, .08, 0xf2f2f2, cx - HALF, GH / 2, GZ); box(.08, GH, .08, 0xf2f2f2, cx + HALF, GH / 2, GZ); box(HALF * 2 + .08, .08, .08, 0xf2f2f2, cx, GH, GZ);
  const net = new T.Mesh(new T.PlaneGeometry(HALF * 2, GH), new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .16, side: T.DoubleSide })); net.position.set(cx, GH / 2, GZ - .55); g.add(net);
  box(.04, GH, .04, 0xf2f2f2, cx - HALF, GH / 2, GZ - .55); box(.04, GH, .04, 0xf2f2f2, cx + HALF, GH / 2, GZ - .55);
  const spot = new T.Mesh(new T.CircleGeometry(.12, 12), new T.MeshBasicMaterial({ color: 0xffffff })); spot.rotation.x = -Math.PI / 2; spot.position.set(cx, .07, SPOT); g.add(spot);
  // kiper robot
  const lean = new T.Group(); lean.position.set(cx, 0, GZ + .35); g.add(lean); const kp = new T.Group(); lean.add(kp);
  box(.5, .9, .3, 0x1f4fd8, 0, .95, 0, kp); box(.32, .32, .3, 0xe8c9a0, 0, 1.6, 0, kp); box(.2, .2, .2, 0x111111, -.42, .95, 0, kp); box(.2, .2, .2, 0x111111, .42, .95, 0, kp); box(.4, .6, .26, 0x1f4fd8, 0, .35, 0, kp); box(.34, .06, .32, 0xfffdf3, 0, 1.78, 0, kp);
  const ball = new T.Mesh(new T.SphereGeometry(.16, 16, 12), mat(0xf4f4f4)); g.add(ball); ball.position.set(cx, .17, SPOT);
  const dots = new T.Mesh(new T.SphereGeometry(.162, 8, 6), new T.MeshBasicMaterial({ color: 0x111111, wireframe: true })); ball.add(dots);
  const mark = new T.Mesh(new T.RingGeometry(.1, .17, 20), new T.MeshBasicMaterial({ color: 0xfffdf3, side: T.DoubleSide, depthTest: false })); mark.renderOrder = 9; mark.visible = false; g.add(mark);
  // UI
  const st = document.createElement('style'); st.textContent = CSS; document.head.append(st);
  const btn = document.createElement('button'); btn.className = 'pn-btn'; btn.textContent = '⚽ PINALTI'; document.body.append(btn);
  const ov = document.createElement('div'); ov.className = 'pn-ov'; ov.innerHTML = '<div class="pn-top"><button class="pn-x">✕</button><b id="pnSc">GOL 0 · TEPIS 0 · MELEBAR 0</b></div><div class="pn-msg" id="pnMsg"></div><div class="pn-help">Geser ke arah gawang: arah = kiri/kanan, tenaga = geser cepat dan ke atas</div>'; document.body.append(ov);
  const sc = ov.querySelector('#pnSc'), msg = ov.querySelector('#pnMsg'); let score = { g: 0, s: 0, m: 0 };
  const pen = { active: false, state: 'aim', aim: 0, power: 0, drag: null, t: 0, res: '', side: 0, from: null, to: null, dive: 0, ang: 1, dur: 1, speed: 0, kx: 0 };
  const proj = (x, y, z) => { const v = new T.Vector3(x, y, z).project(c.getCamera()); return { x: (v.x * .5 + .5) * innerWidth, y: (-v.y * .5 + .5) * innerHeight }; };
  function worldAim(a) { const L = proj(cx - HALF, 0, GZ), R = proj(cx + HALF, 0, GZ); return cx + (R.x >= L.x ? a : -a) * HALF; }
  function swipe(dx, dy) { const L = proj(cx - HALF, 0, GZ), R = proj(cx + HALF, 0, GZ), gw = Math.max(80, Math.abs(R.x - L.x)); return { aim: clamp(dx / (gw * .9), -1, 1), power: clamp(-dy / (innerHeight * .32), 0, 1) }; }
  function reset() { pen.state = 'aim'; pen.dive = 0; pen.kx = 0; ball.position.set(cx, .17, SPOT); mark.visible = false; msg.textContent = ''; }
  function shoot() {
    const pw = Math.min(.97, pen.speed);
    if (pen.power < .15 || pen.speed < .15) { c.toast('GESER LEBIH CEPAT KE ARAH GAWANG'); pen.state = 'aim'; return; }
    const side = pickKeeperSide(pen.aim), res = penaltyResult(pen.aim, pw, side); pen.side = side; pen.res = res;
    const tx = worldAim(pen.aim * (res === 'MELEBAR' ? 1.35 : 1)), ty = .2 + pen.power * 1.0;
    pen.from = { x: ball.position.x, z: SPOT, y: .17 }; pen.to = { x: tx, z: res === 'DITEPIS' ? GZ + .45 : GZ - .3, y: ty }; pen.t = 0; pen.dur = 1 - .72 * pen.speed; pen.state = 'fly'; pen.ang = res === 'DITEPIS' ? 1.1 : .9; pen.kxTo = side * .85;
    mark.visible = false;
  }
  function update(dt) {
    lean.rotation.z = -pen.dive; lean.position.x = cx + pen.kx;
    if (pen.state === 'aim') { if (pen.drag) { const s = swipe(pen.drag.dx, pen.drag.dy); pen.aim = s.aim; pen.power = s.power; mark.visible = true; mark.position.set(worldAim(s.aim), .2 + s.power * 1.0, GZ + .06); mark.lookAt(c.getCamera().position); } return; }
    if (pen.state === 'fly') {
      pen.t += dt / pen.dur; const u = Math.min(1, pen.t);
      ball.position.set(pen.from.x + (pen.to.x - pen.from.x) * u, pen.from.y + (pen.to.y - pen.from.y) * u + Math.sin(Math.PI * u) * .25 * pen.power, pen.from.z + (pen.to.z - pen.from.z) * u); ball.rotation.x -= dt * 14;
      const k = Math.min(1, dt * 12); pen.dive += (pen.side * pen.ang - pen.dive) * k; pen.kx += (pen.kxTo - pen.kx) * k;
      if (u >= 1) { pen.state = 'done'; pen.t = 0; if (pen.res === 'GOL') { score.g++; msg.textContent = 'GOL!'; } else if (pen.res === 'DITEPIS') { score.s++; msg.textContent = 'DITEPIS!'; } else { score.m++; msg.textContent = pen.res === 'LEMAH' ? 'LEMAH' : 'MELEBAR!'; } sc.textContent = `GOL ${score.g} · TEPIS ${score.s} · MELEBAR ${score.m}`; }
      return;
    }
    if (pen.state === 'done') { pen.t += dt; if (pen.res === 'DITEPIS') { ball.position.z += dt * 3.2; ball.position.y = Math.max(.17, ball.position.y - dt * 1.2); } if (pen.t > 1.5) reset(); }
  }
  let raf = 0, last = 0; const loop = t => { if (!pen.active) return; raf = requestAnimationFrame(loop); const dt = Math.min(.05, (t - (last || t)) / 1000); last = t; update(dt); }; 
  ov.addEventListener('pointerdown', e => { if (pen.state === 'aim' && !e.target.closest('.pn-x')) { ov.setPointerCapture && ov.setPointerCapture(e.pointerId); pen.drag = { x: e.clientX, y: e.clientY, t: performance.now(), dx: 0, dy: 0 }; } });
  ov.addEventListener('pointermove', e => { const d = pen.drag; if (!d || pen.state !== 'aim') return; d.dx = e.clientX - d.x; d.dy = e.clientY - d.y; if (Math.hypot(d.dx, d.dy) < 10) d.t = performance.now(); });
  const up = () => { const d = pen.drag; if (!d || pen.state !== 'aim') return; pen.drag = null; pen.speed = swipeSpeed(d.dx, d.dy, performance.now() - d.t); const s = swipe(d.dx, d.dy); pen.aim = s.aim; pen.power = s.power; shoot(); };
  ov.addEventListener('pointerup', up); ov.addEventListener('pointercancel', up);
  P.start = function () { if (pen.active) return; const p = c.getPlayer(); if (p) { c.teleport(cx, SPOT + 1.4); p.rotation.y = Math.PI; } pen.active = true; score = { g: 0, s: 0, m: 0 }; sc.textContent = 'GOL 0 · TEPIS 0 · MELEBAR 0'; reset(); ov.style.display = 'block'; btn.style.display = 'none'; last = 0; raf = requestAnimationFrame(loop); };
  P.stop = function () { pen.active = false; cancelAnimationFrame(raf); ov.style.display = 'none'; reset(); lean.rotation.z = 0; lean.position.x = cx; };
  ov.querySelector('.pn-x').onclick = () => P.stop(); btn.onclick = () => P.start();
  setInterval(() => { if (pen.active) return; const p = c.getPlayer(); const near = p && Math.hypot(p.position.x - cx, p.position.z - C.z) < 9 && !(window.__cityPaused); btn.style.display = near ? 'block' : 'none'; }, 500);
  P.update = update; P.state = pen; P.spot = { x: cx, z: SPOT };   // v48: tombol PINALTI diganti prompt E (city-gamehud.js), hanya muncul dekat titik penalti
  return P;
}
