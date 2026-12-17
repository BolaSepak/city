/* City <-> Game bridge. City remains the parent; the game is never modified. */
const GAME='https://game.fucktherules.my.id/';
let root=null,frame=null,loaded=false,opening=false,timer=null;\nconst gameOrigin=new URL(GAME).origin;\nfunction syncProfile(){\n if(!frame?.contentWindow||!loaded)return;\n const p=window.FTTRCity?.profile?.();if(!p)return;\n frame.contentWindow.postMessage({ftr:'city-profile',version:1,profile:p},gameOrigin);\n}\nfunction validGameMessage(event){return event.origin===gameOrigin&&event.source===frame?.contentWindow&&event.data&&typeof event.data==='object';}
const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n;};
function ensure(){
 if(root)return;
 root=el('section','city-game-layer');root.setAttribute('aria-label','FVCKTHERULES Game Store');root.hidden=true;
 const bar=el('header','city-game-bar'),back=el('button','city-game-back','← KOTA'),title=el('b','city-game-title','F.RLS STORE'),external=el('a','city-game-external','BUKA ↗');
 back.type='button';external.href=GAME;external.target='_blank';external.rel='noopener';
 bar.append(back,title,external);
 const stage=el('div','city-game-stage'),loading=el('div','city-game-loading','MEMUAT GAME…');
 frame=document.createElement('iframe');frame.title='FVCKTHERULES Game';frame.allow='fullscreen; clipboard-write; payment; accelerometer; gyroscope';frame.referrerPolicy='strict-origin-when-cross-origin';frame.src='about:blank';
 frame.addEventListener('load',()=>{if(frame.src!=='about:blank'){loaded=true;loading.hidden=true;syncProfile();}});
 stage.append(frame,loading);root.append(bar,stage);document.body.append(root);
 back.addEventListener('click',()=>closeToCity());
 window.addEventListener('message',onMessage);
}
function show(){
 ensure();root.hidden=false;root.classList.remove('leaving');requestAnimationFrame(()=>root.classList.add('visible'));
 document.body.classList.add('city-game-open');window.__cityPaused=true;\n if(loaded)syncProfile();
 if(!loaded||frame.src==='about:blank'){const loading=root.querySelector('.city-game-loading');if(loading)loading.hidden=false;frame.src=GAME+'?embed=1';}
}
function closeToCity(){
 if(!root||root.hidden)return;
 root.classList.add('leaving');
 window.FTTRCity?.returnFromGame?.();
 window.setTimeout(()=>{
   root.hidden=true;root.classList.remove('visible','leaving');document.body.classList.remove('city-game-open');
   window.__cityPaused=false;
   /* Game has no embed pause/audio API; unload it on exit to prevent duplicate audio/GPU work. */
   frame.src='about:blank';loaded=false;
 },180);
}
function onMessage(event){
 let origin='';try{origin=new URL(GAME).origin;}catch{}
 if(!validGameMessage(event))return;\n if(event.data.ftr==='exit')closeToCity();\n else if(event.data.ftr==='profile-request')syncProfile();
}
export function openGameStore(){show();}
export function initCityGameBridge(){
 ensure();
 const cameFromGame=(()=>{try{return new URLSearchParams(location.search).has('fromGame')||document.referrer.startsWith(new URL(GAME).origin);}catch{return false;}})();
 if(cameFromGame)window.setTimeout(()=>window.FTTRCity?.returnFromGame?.(),250);
}
