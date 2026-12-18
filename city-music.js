// city-music.js — musik latar YouTube sinkron + WebAudio SFX (diport dari music.js & game.js).
const FB = 'https://www.gstatic.com/firebasejs/12.13.0/';
const CFG = {
  apiKey: 'AIzaSyCVL_C4opQiKC6fNG_Rw4l-519rQZICH58',
  authDomain: 'fvcktherules-store.firebaseapp.com',
  projectId: 'fvcktherules-store',
  appId: '1:382347904485:web:6715a7b395d44ad07a5b0c'
};
const ERR = {
  2: 'Link video tidak valid.',
  5: 'Video tidak bisa diputar di browser ini.',
  100: 'Video tidak ditemukan atau dibuat privat.',
  101: 'Pemilik video melarang diputar di luar YouTube.',
  150: 'Pemilik video melarang diputar di luar YouTube.'
};

const CSS = `.snd-pop{position:fixed;top:calc(env(safe-area-inset-top,0px) + 56px);right:10px;width:min(300px,calc(100vw - 20px));background:#fffdf3;color:#111;border:2px solid #111;border-radius:18px;box-shadow:0 4px 0 #111;padding:10px;z-index:85;font:600 12px Inter,system-ui,sans-serif}
.snd-pop.off{transform:translateX(120vw);pointer-events:none}
.snd-head{display:flex;align-items:center;justify-content:space-between;margin-bottom:8px;font-size:14px}
.snd-head button{min-height:32px;min-width:32px;padding:0;border-radius:999px;border:1.5px solid #111;background:#fff;color:#111;font-weight:700}
#ytBox{position:relative;aspect-ratio:16/9;background:#000;border-radius:10px;overflow:hidden}
#ytBox iframe{position:absolute;inset:0;width:100%;height:100%;border:0}
#sndInfo{margin:8px 0;font-size:12px;line-height:1.4}
#sndMute{width:100%;min-height:42px;font-size:12px;border-radius:999px;border:1.5px solid #111;background:#fff;color:#111;font-weight:600}
.snd-vol{display:flex;align-items:center;gap:10px;margin-top:8px;font-size:12px;font-weight:600}.snd-vol input{flex:1}`;

export function createCityAudio({ btn }) {
  let muted = false;
  try { muted = localStorage.getItem('fvckgame.mute') === '1'; } catch { }
  let ac = null;

  function beep(type) {
    if (muted) return;
    try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); } catch { return; }
    const seq = {
      step: [[90, .03, 'square', .02]],
      add: [[520, .08], [780, .1]],
      ding: [[880, .12], [1320, .25]],
      door: [[160, .12, 'sawtooth'], [110, .2, 'sawtooth']],
      kick: [[200, .06, 'square'], [140, .08, 'square']]
    }[type] || [];
    let at = ac.currentTime;
    seq.forEach(([f, d, w = 'sine', v = .06]) => {
      const o = ac.createOscillator(), g = ac.createGain();
      o.type = w; o.frequency.value = f;
      g.gain.setValueAtTime(v, at);
      g.gain.exponentialRampToValueAtTime(.0001, at + d);
      o.connect(g).connect(ac.destination);
      o.start(at); o.stop(at + d); at += d * .9;
    });
  }

  if (!document.getElementById('snd-css')) {
    const st = document.createElement('style'); st.id = 'snd-css'; st.textContent = CSS;
    document.head.appendChild(st);
  }
  const pop = document.createElement('div');
  pop.id = 'snd'; pop.className = 'snd-pop off'; pop.setAttribute('role', 'dialog'); pop.setAttribute('aria-label', 'Pemutar musik');
  pop.innerHTML = '<div class="snd-head"><b>Musik &amp; suara</b><button id="sndX" aria-label="Tutup">✕</button></div><div id="ytBox"><div id="ytP"></div></div><p id="sndInfo">Belum ada musik yang dipilih admin.</p><button id="sndMute"></button><label class="snd-vol">Volume <input id="sndVol" type="range" min="0" max="100" step="5" value="100"></label>';
  document.body.appendChild(pop);

  const info = pop.querySelector('#sndInfo'), vol = pop.querySelector('#sndVol'), muteBtn = pop.querySelector('#sndMute'), closeBtn = pop.querySelector('#sndX');
  let skew = 0, synced = false, doc = null, player = null, ready = false, unlocked = false, cur = '', err = '';
  let localVol = Number((() => { try { return localStorage.getItem('fvckgame.vol') ?? 100; } catch { return 100; } })());
  vol.value = localVol;

  const setBtnIcon = () => { if (btn) btn.textContent = muted ? '🔇' : '🔊'; };
  const say = t => { info.textContent = t; };
  async function clock() {
    try {
      const t0 = Date.now(), r = await fetch(location.pathname, { method: 'HEAD', cache: 'no-store' }), t1 = Date.now(), h = r.headers.get('date');
      if (h) skew = new Date(h).getTime() + 500 - (t0 + t1) / 2;
    } catch { }
  }
  const target = () => { const d = player && player.getDuration ? player.getDuration() : 0; return d > 5 ? ((Date.now() + skew) / 1000) % d : 0; };
  const seekSync = () => { try { const t = target(); if (t > 0) player.seekTo(t, true); } catch { } };
  setInterval(() => {
    try {
      if (!ready || !player || player.getPlayerState() !== 1) return;
      const t = target(); if (t > 0 && Math.abs(player.getCurrentTime() - t) > 2.5) player.seekTo(t, true);
    } catch { }
  }, 15000);

  function sync() {
    setBtnIcon();
    muteBtn.textContent = muted ? '🔇  Suara mati — ketuk untuk menyalakan' : '🔊  Suara nyala — ketuk untuk mematikan';
    if (!doc || !doc.videoId) return say('Belum ada musik yang dipilih admin.');
    if (err) return say(err);
    if (!unlocked) return say('Ketuk layar sekali untuk memulai musik.');
    if (!doc.playing) return say('Musik dijeda oleh admin.');
    say(muted ? 'Musik berhenti karena suara dimatikan.' : 'Musik sedang diputar.');
  }

  function apply() {
    sync();
    if (!ready || !doc) return;
    const want = unlocked && doc.playing !== false && !muted && !!doc.videoId && !err;
    const v = Math.round((Number(doc.volume ?? 60) || 0) * localVol / 100);
    try {
      player.setVolume(Math.max(0, Math.min(100, v)));
      if (doc.videoId && cur !== doc.videoId) {
        cur = doc.videoId; err = ''; synced = false;
        want ? player.loadVideoById(cur) : player.cueVideoById(cur);
        return;
      }
      if (want) { if (player.getPlayerState() !== 1) player.playVideo(); }
      else if (player.getPlayerState() === 1) { player.pauseVideo(); synced = false; }
    } catch (e) { console.warn('musik', e); }
  }

  function boot() {
    if (player || !doc || !doc.videoId) return;
    const make = () => {
      if (!window.YT || !YT.Player) return;
      player = new YT.Player('ytP', {
        width: '100%', height: '100%',
        playerVars: { playsinline: 1, controls: 0, rel: 0, modestbranding: 1, loop: 1, disablekb: 1 },
        events: {
          onReady: () => { ready = true; apply(); },
          onStateChange: e => {
            if (e.data === 0) { synced = false; try { player.playVideo(); } catch { } }
            else if (e.data === 1 && !synced) { synced = true; seekSync(); }
          },
          onAutoplayBlocked: () => say('Browser menahan suara. Ketuk layar sekali lagi.'),
          onError: e => { err = ERR[e.data] || 'Video tidak bisa diputar.'; apply(); }
        }
      });
    };
    if (window.YT && YT.Player) return make();
    const prevReady = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => { try { prevReady && prevReady(); } catch { } make(); };
    if (!document.querySelector('script[src*="youtube.com/iframe_api"]')) {
      const s = document.createElement('script'); s.src = 'https://www.youtube.com/iframe_api'; s.async = true;
      document.head.appendChild(s);
    }
  }

  async function listen() {
    try {
      const { initializeApp, getApps } = await import(FB + 'firebase-app.js');
      const { getFirestore, doc: d, onSnapshot } = await import(FB + 'firebase-firestore.js');
      const app = getApps().find(a => a.name === 'fvckMusic') || initializeApp(CFG, 'fvckMusic');
      onSnapshot(d(getFirestore(app), 'settings', 'musik'), s => {
        doc = s.exists() ? s.data() : null;
        if (doc && doc.videoId && doc.videoId !== cur) err = '';
        boot(); apply();
      }, () => say('Musik tidak bisa dimuat.'));
    } catch { }
  }

  const open = o => { pop.classList.toggle('off', !o); if (btn) btn.setAttribute('aria-expanded', o ? 'true' : 'false'); };
  if (btn) { setBtnIcon(); btn.onclick = e => { e.stopPropagation(); open(pop.classList.contains('off')); }; }
  closeBtn.onclick = () => open(false);
  document.addEventListener('pointerdown', e => {
    if (!unlocked) { unlocked = true; apply(); }
    if (!pop.classList.contains('off') && !pop.contains(e.target) && !(btn && btn.contains(e.target))) open(false);
  });
  muteBtn.onclick = () => {
    muted = !muted;
    try { localStorage.setItem('fvckgame.mute', muted ? '1' : '0'); } catch { }
    apply();
  };
  vol.oninput = () => {
    localVol = Number(vol.value);
    try { localStorage.setItem('fvckgame.vol', localVol); } catch { }
    apply();
  };

  clock().then(() => { if (synced) seekSync(); });
  listen();
  setBtnIcon();
  return { beep, apply, start() { unlocked = true; apply(); } };
}
