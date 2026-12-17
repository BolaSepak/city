(()=>{'use strict';
const KEY='ftr.city.hud.v1';
const items=[
 ['stats','Status & energi','hud-hide-stats'],
 ['actions','Tombol atas','hud-hide-actions'],
 ['right','Tombol kanan','hud-hide-right'],
 ['quick','Menu cepat','hud-hide-quick'],
 ['joy','Joystick','hud-hide-joy'],
 ['hint','Petunjuk layar','hud-hide-hint']
];
const q=s=>document.querySelector(s);
let saved={};
try{saved=JSON.parse(localStorage.getItem(KEY)||'{}')||{};}catch{}
const panel=document.createElement('section');
panel.className='hud-settings-panel';panel.id='hudSettingsPanel';panel.hidden=true;
panel.setAttribute('aria-label','Pengaturan HUD');
panel.innerHTML='<header><div><small>FVCKTHERULES CITY</small><b>ATUR TAMPILAN</b></div><button type="button" class="hud-settings-close" aria-label="Tutup">×</button></header><div class="hud-settings-options"></div><button type="button" class="hud-settings-reset">PULIHKAN SEMUA</button>';
const list=panel.querySelector('.hud-settings-options');
const apply=(key,on)=>{const item=items.find(x=>x[0]===key);if(!item)return;document.body.classList.toggle(item[2],!on);const input=panel.querySelector('[data-hud="'+key+'"]');if(input)input.checked=on;};
items.forEach(([key,label])=>{const row=document.createElement('label');row.className='hud-setting-row';row.innerHTML='<span>'+label+'</span><input type="checkbox" data-hud="'+key+'" checked><i aria-hidden="true"></i>';list.append(row);row.querySelector('input').addEventListener('change',e=>{apply(key,e.target.checked);saved[key]=e.target.checked;try{localStorage.setItem(KEY,JSON.stringify(saved));}catch{}});});
items.forEach(([key])=>apply(key,saved[key]!==false));
const btn=document.createElement('button');btn.type='button';btn.id='hudSettingsBtn';btn.className='hud-settings-trigger';btn.setAttribute('aria-label','Atur tampilan HUD');btn.setAttribute('aria-expanded','false');btn.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h9m4 0h3M4 17h3m4 0h9M13 4v6M7 14v6"/></svg>';
const close=()=>{panel.hidden=true;btn.setAttribute('aria-expanded','false');};
btn.addEventListener('click',()=>{panel.hidden=!panel.hidden;btn.setAttribute('aria-expanded',panel.hidden?'false':'true');});
panel.querySelector('.hud-settings-close').addEventListener('click',close);
panel.querySelector('.hud-settings-reset').addEventListener('click',()=>{saved={};items.forEach(([key])=>apply(key,true));try{localStorage.removeItem(KEY);}catch{}});
document.addEventListener('pointerdown',e=>{if(!panel.hidden&&!panel.contains(e.target)&&!btn.contains(e.target))close();});
document.addEventListener('keydown',e=>{if(e.key==='Escape')close();});
const mount=()=>{const top=q('.hud-top');if(top&&!btn.isConnected){const actions=top.querySelector('.hud-actions');top.insertBefore(btn,actions||null);document.body.append(panel);}};
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',mount,{once:true});else mount();
})();