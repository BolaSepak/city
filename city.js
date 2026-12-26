import {createJobs} from './city-jobs.js?v=34';
import {createFarm} from './city-farm.js?v=33';
import {warp as WARPF,warpRot as WARPR} from './city-warp.js?v=33';
import {createWorld} from './city-world.js?v=33';
import {createMerger} from './city-merge.js?v=1';
import {createHousing} from './city-housing.js?v=33';
import {createStore} from './city-store.js?v=36';
import {createProgress} from './city-progress.js?v=6';
import {createMotion,MOVES,isHP,savedMove,saveMove,GAINS,savedGain,saveGain} from './city-motion.js?v=5';
import {buildLayout,RIVER_HW,LAKE,SITES,RAIL} from './city-layout.js?v=34';
const $ = s => document.querySelector(s);
const canvas = $('#world');
const moneyEl = $('#moneyVal');
let money = Number(localStorage.getItem('fttr.city.money') || 1250);
let THREE, WLD, renderer, scene, camera, raycaster, pointer, ground, cityGroup, interiorGroup, player, playerBody, playerHead, ring;
let isInside = false, selectedPlace = null, destination = null, lastTime = 0, toastTimer = 0;
let cameraTarget, cameraFollow=true, cameraZoom=1, dragState=null, pinchDistance=0, topView=false;
const needs = (()=>{try{return {...{hunger:86,thirst:90,health:100,energy:95,mood:80},...JSON.parse(localStorage.getItem('fttr.city.needs')||'{}')}}catch{return {hunger:86,thirst:90,health:100,energy:95}}})();
const CHASE_D=3.6,CAM_SH=.38,CAM_HY=1.5,PITCH_C={x:12.5,z:-68.5},CITIZEN_S=.7,CAM_OFF=[15.5,28,15.5],CAM_SIN=28/Math.hypot(15.5,15.5,28),BASE_ZOOM=1.3,FHT=1.05,CAM_D=Math.hypot(15.5,15.5,28),VIEWS={iso:{y:Math.PI/4,p:Math.asin(28/Math.hypot(15.5,15.5,28))},top:{y:0,p:Math.PI/2-.004},chase:{y:0,p:-.06}};
let tapMarker,stuckT=0,JOBSYS,ride=null,FARM;
const houseSpots=[];
const doorPoint=(cx,cz,w,d,face)=>face==='N'?{x:cx,z:cz-d/2-1.2}:face==='E'?{x:cx+d/2+1.2,z:cz}:face==='W'?{x:cx-d/2-1.2,z:cz}:{x:cx,z:cz+d/2+1.2};
let gfxMode=(()=>{try{return localStorage.getItem('fttr.city.gfx2')||'hd';}catch{return 'hd';}})();let viewH=24,sunLight;let lastNeedsTick=0, activeJob=null, jobTimer=null;
let TRYON=null;const pickables = [], places = [], botWorkers = [], cars = [], walkers = [];
const remoteAvatars = new Map(); let lastOnlineSync = 0; let activeDistrict = 'Central City';
const mat = (color, roughness = .9, extra = {}) => new THREE.MeshStandardMaterial({color, roughness, ...extra});
const M = {};
function material(name, color, roughness = .9, extra = {}) { return M[name] || (M[name] = mat(color, roughness, extra)); }
function box(parent, w,h,d, color, x,y,z, opts={}) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w,h,d), typeof color === 'string' ? material(color,color) : color);
  mesh.position.set(x,y,z); if(opts.ry) mesh.rotation.y=opts.ry; mesh.castShadow=opts.shadow !== false; mesh.receiveShadow=true; parent.add(mesh); return mesh;
}
function cylinder(parent, r1,r2,h,color,x,y,z,segments=12) { const m=new THREE.Mesh(new THREE.CylinderGeometry(r1,r2,h,segments),material(color,color));m.position.set(x,y,z);m.castShadow=true;parent.add(m);return m; }
function textTexture(text, bg='#111111', fg='#fffdf3', width=512, height=128) {
  const c=document.createElement('canvas');c.width=width;c.height=height;const x=c.getContext('2d');x.fillStyle=bg;x.fillRect(0,0,width,height);x.fillStyle=fg;x.textAlign='center';x.textBaseline='middle';x.font='900 58px Arial, sans-serif';x.fillText(text,width/2,height/2,width-24);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;return new THREE.MeshBasicMaterial({map:t});
}
function sign(parent,text,x,y,z,w=3.5,h=.7,bg='#111111',fg='#fffdf3') { const m=new THREE.Mesh(new THREE.PlaneGeometry(w,h),textTexture(text,bg,fg));m.position.set(x,y,z);parent.add(m);return m; }
const EAST_X=206,NORTH_Z=-190;
/* V21: jaringan jalan organik dari city-layout.js (ruang dunia, tanpa warp). */
const LAYC=buildLayout({seed:21,rmin:17,rvar:11,del:0,laneGap:7.6,laneMin:9,maxLots:1500,hard:[[85.5,97.5,-66.5,-11]],dt:{x:20,z:5,r:50},xl:[-104, -62, -23, 14, 48, 76, 108, 154, 208, 250],zl:[-58, -21, -5.5, 2, 47.5],segs:[[-104,-58,-104,47.5,2],[-62,-58,-62,47.5,2],[-23,-58,-23,47.5,2],[14,-58,14,47.5,2],[48,-58,48,47.5,3],[76,-58,76,47.5,2],[108,-58,108,47.5,2],[154,-58,154,47.5,3],[208,-58,208,47.5,2],[250,-58,250,47.5,2],[-104,-58,250,-58,2],[-104,-21,250,-21,2],[-104,-5.5,84,-5.5,3],[108,2,250,2,2],[-104,47.5,250,47.5,3]]});
const dSeg=(px,pz,ax,az,bx,bz)=>{const dx=bx-ax,dz=bz-az,t=Math.max(0,Math.min(1,((px-ax)*dx+(pz-az)*dz)/(dx*dx+dz*dz||1)));return Math.hypot(px-(ax+dx*t),pz-(az+dz*t));};
const RBS=LAYC.rbs;
const roadDist=(x,z,skip)=>LAYC.roadDist(x,z,skip);
const nearRing=(x,z,m=0)=>RBS.some(b=>Math.hypot(x-b.x,z-b.z)<b.r+3.2+m);
const roadWarp=(x,z)=>WARPF(x,z);
const solids=[],LOT={A:-4.6,B:17.4,C:-26.6,E:39.4,F:-48.6};
const faceRot=f=>f==='N'?Math.PI:f==='E'?Math.PI/2:f==='W'?-Math.PI/2:0;
const RND=seed=>{let s=(seed*7919+13)%2147483647;return()=>(s=(s*16807+11)%2147483647)/2147483647;};
const TEXC=new Map();
function facadeTex(w,h,o){
 const key=[w.toFixed(1),h.toFixed(1),o.wall,o.n,o.gf.toFixed(2),o.brick?1:0,o.glass?1:0,o.door===false?0:1,o.sign||'',o.sb||'',o.sf||'',(o.seed||0)%4].join('|');
 if(TEXC.has(key))return TEXC.get(key);
 const cw=Math.max(64,Math.min(512,Math.round(w*56))),ch=Math.max(64,Math.min(512,Math.round(h*56)));
 const c=document.createElement('canvas');c.width=cw;c.height=ch;const x=c.getContext('2d'),rnd=RND((o.seed||0)%4+3);
 x.fillStyle=o.wall;x.fillRect(0,0,cw,ch);
 if(o.brick){x.strokeStyle='rgba(0,0,0,.1)';for(let y=0;y<ch;y+=8){x.beginPath();x.moveTo(0,y);x.lineTo(cw,y);x.stroke();for(let k=(y/8%2)*10;k<cw;k+=20){x.beginPath();x.moveTo(k,y);x.lineTo(k,y+8);x.stroke();}}}
 const gh=Math.round(ch*o.gf),n=o.n,uh=(ch-gh)/Math.max(1,n),cols=Math.max(1,Math.round(w/1.5));
 for(let f=0;f<n;f++){const y0=f*uh;
  if(o.glass){const g=x.createLinearGradient(0,y0,0,y0+uh);g.addColorStop(0,'#8fdcf5');g.addColorStop(1,'#2f78b4');x.fillStyle=g;x.fillRect(4,y0+3,cw-8,uh-6);x.fillStyle='#1d2b33';for(let k=0;k<=cols*2;k++)x.fillRect(4+k*(cw-8)/(cols*2)-1,y0+3,2,uh-6);continue;}
  for(let k=0;k<cols;k++){const ww=cw/cols,wx=k*ww+ww*.24,wd=ww*.52,wy=y0+uh*.2,wh=uh*.56,lit=rnd()<.28;
   x.fillStyle='#2a2d28';x.fillRect(wx-3,wy-3,wd+6,wh+6);const g=x.createLinearGradient(0,wy,0,wy+wh);if(lit){g.addColorStop(0,'#fbe6a2');g.addColorStop(1,'#e2a94f');}else{g.addColorStop(0,'#a9c4c4');g.addColorStop(1,'#587a80');}
   x.fillStyle=g;x.fillRect(wx,wy,wd,wh);x.fillStyle='#2a2d28';x.fillRect(wx+wd/2-1,wy,2,wh);x.fillStyle='#e4e0d1';x.fillRect(wx-5,wy+wh+3,wd+10,4);}}
 const gy=ch-gh;x.fillStyle='rgba(0,0,0,.14)';x.fillRect(0,gy,cw,gh);
 if(o.sign){x.fillStyle=o.sb;x.fillRect(0,gy,cw,gh*.3);x.fillStyle=o.sf;x.font='900 '+Math.round(gh*.2)+'px Inter,Arial,sans-serif';x.textAlign='center';x.textBaseline='middle';x.fillText(o.sign,cw/2,gy+gh*.15,cw*.9);}
 const top=gy+(o.sign?gh*.34:gh*.12),hh=ch-top-gh*.06,dw=cw*.14;
 if(o.door!==false){x.fillStyle='#23261f';x.fillRect(cw/2-dw/2-3,top,dw+6,hh);x.fillStyle='#9dbbb8';x.fillRect(cw/2-dw/2,top+4,dw,hh*.55);x.fillStyle='#fffdf3';x.fillRect(cw/2-dw/2,top+hh*.62,dw,3);
  for(const s of [-1,1]){const sw=(cw/2-dw/2-cw*.07)*.88,sx=s<0?cw*.045:cw/2+dw/2+cw*.03;x.fillStyle='#23261f';x.fillRect(sx-3,top,sw+6,hh*.8);const g=x.createLinearGradient(0,top,0,top+hh*.8);g.addColorStop(0,'#fff0b8');g.addColorStop(1,'#d9b062');x.fillStyle=g;x.fillRect(sx,top+3,sw,hh*.8-6);}
 }else{for(let k=0;k<cols;k++){const ww=cw/cols,wx=k*ww+ww*.24;x.fillStyle='#2a2d28';x.fillRect(wx-3,top,ww*.52+6,hh*.7);x.fillStyle='#a9c4c4';x.fillRect(wx,top+3,ww*.52,hh*.7-6);}}
 x.fillStyle='rgba(0,0,0,.25)';x.fillRect(0,ch-6,cw,6);
 const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=4;TEXC.set(key,t);return t;}
function pitchTex(){if(TEXC.has('pitch'))return TEXC.get('pitch');const c=document.createElement('canvas');c.width=320;c.height=200;const x=c.getContext('2d');for(let i=0;i<10;i++){x.fillStyle=i%2?'#3f8a4c':'#4a9a57';x.fillRect(i*32,0,32,200);}x.strokeStyle='#f2efdf';x.lineWidth=3;x.strokeRect(8,8,304,184);x.beginPath();x.moveTo(160,8);x.lineTo(160,192);x.stroke();x.beginPath();x.arc(160,100,28,0,7);x.stroke();x.strokeRect(8,60,44,80);x.strokeRect(268,60,44,80);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;TEXC.set('pitch',t);return t;}
function gable(g,w,d,rh,color,y){const s=new THREE.Shape();s.moveTo(-d/2-.15,0);s.lineTo(d/2+.15,0);s.lineTo(0,rh);s.closePath();const geo=new THREE.ExtrudeGeometry(s,{depth:w+.3,bevelEnabled:false});geo.rotateY(Math.PI/2);geo.translate(-(w+.3)/2,0,0);const m=new THREE.Mesh(geo,material('roof-'+color,color,.85));m.position.y=y;m.castShadow=true;g.add(m);}
function inst(geo,color,list,shadow){const m=new THREE.InstancedMesh(geo,new THREE.MeshStandardMaterial({color,roughness:.9}),Math.max(1,list.length)),d=new THREE.Object3D();list.forEach((p,i)=>{d.position.set(p[0],p[1],p[2]);d.scale.set(p[3]??1,p[4]??1,p[5]??1);d.rotation.set(0,p[6]||0,0);d.updateMatrix();m.setMatrixAt(i,d.matrix);});m.castShadow=!!shadow;m.receiveShadow=true;m.frustumCulled=false;cityGroup.add(m);return m;}
function logoBoard(w,h,sq){const img=new Image();img.src='logo.png?v=1';const W=sq?256:768,Hh=sq?256:Math.round(768*h/w),cn=document.createElement('canvas');cn.width=W;cn.height=Hh;const x=cn.getContext('2d'),tex=new THREE.CanvasTexture(cn);
 const draw=()=>{x.fillStyle='#111111';x.fillRect(0,0,W,Hh);x.strokeStyle='#fffdf3';x.lineWidth=Math.round(W/90);x.strokeRect(8,8,W-16,Hh-16);const ok=img.complete&&img.naturalWidth;
  if(sq){if(ok){const hh=Hh*.62,ww=img.naturalWidth/img.naturalHeight*hh;x.drawImage(img,(W-ww)/2,Hh*.1,ww,hh);}x.fillStyle='#fffdf3';x.font='900 '+Math.round(W/13)+'px Inter,Arial,sans-serif';x.textAlign='center';x.textBaseline='middle';x.fillText('FVCKTHERULES',W/2,Hh*.86,W*.92);}
  else{if(ok){const hh=Hh*.78,ww=img.naturalWidth/img.naturalHeight*hh;x.drawImage(img,Hh*.12,Hh*.11,ww,hh);}x.fillStyle='#fffdf3';x.font='900 '+Math.round(Hh*.34)+'px Inter,Arial,sans-serif';x.textAlign='left';x.textBaseline='middle';x.fillText('FVCKTHERULES',Hh*.12+(ok?img.naturalWidth/img.naturalHeight*Hh*.78:0)+Hh*.12,Hh*.4);x.fillStyle='#f2efdf';x.font='700 '+Math.round(Hh*.16)+'px Inter,Arial,sans-serif';x.fillText('STREETWEAR STORE',Hh*.12+(ok?img.naturalWidth/img.naturalHeight*Hh*.78:0)+Hh*.12,Hh*.72);}
  tex.needsUpdate=true;};
 draw();img.onload=draw;return new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshBasicMaterial({map:tex,transparent:true,side:THREE.DoubleSide}));}
const EX={
 tables:(g,w,d)=>{[-1,1].forEach((s,i)=>{const x=s*w*.28,z=d/2+.5;cylinder(g,.03,.03,.5,'#444',x,.35,z,6);cylinder(g,.22,.22,.04,'#e8e2cc',x,.62,z,10);cylinder(g,.03,.03,.9,'#444',x,1.0,z,6);cylinder(g,.02,.48,.22,['#c4533f','#fffdf3'][i],x,1.5,z,10);});},
 crates:(g,w,d)=>{['#c4533f','#d9a441','#6aa84f','#e0d9c7'].forEach((c,i)=>box(g,.38,.3,.32,c,-w/2+.6+i*.45,.3,d/2+.5));},
 fttr:(g,w,d,H)=>{const lb=logoBoard(w*.96,1.5);lb.position.set(0,H+1.35,d/2-.3);g.add(lb);box(g,w*.96,.12,.14,'#111111',0,H+.58,d/2-.3);[-1,1].forEach(s=>box(g,.1,.8,.1,'#111111',s*w*.42,H+.42,d/2-.3));const bl=logoBoard(1.2,1.2,true);bl.position.set(w/2+.75,H-.95,d/2-.15);bl.rotation.y=Math.PI/2;g.add(bl);box(g,.8,.08,.08,'#111111',w/2+.35,H-.3,d/2-.15);box(g,w+.2,.16,.2,'#fffdf3',0,H+.28,d/2);[-1,1].forEach(s=>box(g,.5,1.1,.05,'#fffdf3',s*(w/2+.05),H-.5,d/2+.1,{shadow:false}));box(g,.5,.5,.5,'#fffdf3',0,.35,d/2+.5);},
 station:(g,w,d,H)=>{box(g,1.1,3.4,1.1,'#a9ab9f',-w/2+.9,H+1.8,-.3);cylinder(g,.4,.4,.12,'#f2efdf',-w/2+.9,H+2.8,.3,16).rotation.x=Math.PI/2;box(g,w+3,.14,2.6,'#2f4f43',0,2.9,-d/2-1.6);[-1,1].forEach(s=>[0,1].forEach(k=>cylinder(g,.07,.07,2.8,'#2a2d28',s*(w/2+1),1.5,-d/2-.5-k*2,6)));box(g,w+3,.28,2.6,'#cfcbbb',0,.2,-d/2-1.6);},
 hq:(g,w,d,H)=>{box(g,w+.2,.2,d+.2,'#fffdf3',0,H+.25,0);cylinder(g,.05,.08,2.4,'#2a2d28',w/4,H+1.4,0,6);},
 police:(g,w,d,H)=>{box(g,.5,.2,.3,'#d64e4e',-.5,H+.4,0);box(g,.5,.2,.3,'#4a7bd6',.1,H+.4,0);cylinder(g,.04,.04,2.2,'#999',w/2-.3,H+1.2,d/2-.3,6);box(g,.7,.4,.03,'#2f5fb8',w/2+.05,H+2.0,d/2-.3);},
 press:(g,w,d,H)=>{const m=new THREE.Mesh(new THREE.SphereGeometry(.55,12,6,0,Math.PI*2,0,Math.PI/2),material('dish','#e8e6dc'));m.rotation.x=-.9;m.position.set(w/4,H+.6,0);g.add(m);cylinder(g,.05,.05,.7,'#555',w/4,H+.4,0,6);},
 balc:(g,w,d,H)=>{for(let k=0;k<4;k++)[-1,1].forEach(s=>{box(g,1.3,.08,.5,'#3a3c36',s*w*.26,1.75+k*1.15,d/2+.25);box(g,1.3,.4,.04,'#5a5d55',s*w*.26,2.0+k*1.15,d/2+.5,{shadow:false});});},
 pub:(g,w,d)=>{box(g,.9,.5,.06,'#111111',w/2-.2,1.7,d/2+.4);cylinder(g,.22,.22,.45,'#7a5a3a',-w/2+.4,.35,d/2+.5,8);cylinder(g,.22,.22,.45,'#7a5a3a',-w/2+.9,.35,d/2+.5,8);},
 hospital:(g,w,d,H)=>{box(g,1.4,.35,.2,'#d64e4e',0,H+.7,d/2-.2);box(g,.35,1.4,.2,'#d64e4e',0,H+.7,d/2-.2);box(g,2.8,.14,1.2,'#c93a3a',0,1.75,d/2+.55);[-1,1].forEach(s=>cylinder(g,.05,.05,1.7,'#eee',s*1.3,.9,d/2+1.0,6));},
 garage:(g,w,d)=>{for(let k=0;k<3;k++)cylinder(g,.28,.28,.2+.0,'#1b1c18',w/2-.6,.2+k*.2,d/2+.5,10);},
 works:(g,w,d,H)=>{box(g,.25,4.2,.25,'#d9a441',w/2-.8,H+2.1,-d/4);box(g,3.2,.2,.25,'#d9a441',w/2-2.2,H+4.1,-d/4);cylinder(g,.02,.02,1.4,'#222',w/2-3.6,H+3.4,-d/4,4);}
};
function stadiumBits(g,w,d,o){
 const pw=w-2.2,pd=d-2.2,pm=new THREE.Mesh(new THREE.PlaneGeometry(pw,pd),new THREE.MeshStandardMaterial({map:pitchTex(),roughness:1}));pm.rotation.x=-Math.PI/2;pm.position.y=.16;pm.receiveShadow=true;g.add(pm);
 const hN=o.small?[1.6,1.1,.7]:[3.0,2.1,1.2],hS=o.small?[.8,.6,.4]:[1.3,.9,.55],cols=[o.club||'#c4533f','#d9d4bd',o.club||'#c4533f'];
 for(let t=0;t<3;t++){const off=.28+t*.5;box(g,w-t,hN[t],.5,cols[t],0,hN[t]/2+.1,-(d/2-off));box(g,.5,hN[t],d-t,cols[t],-(w/2-off),hN[t]/2+.1,0);box(g,w-t,hS[t],.5,cols[t],0,hS[t]/2+.1,d/2-off);box(g,.5,hS[t],d-t,cols[t],w/2-off,hS[t]/2+.1,0);}
 for(const sx of [-1,1])for(const sz of [-1,1]){cylinder(g,.07,.09,5.5,'#4a4e44',sx*(w/2-.1),2.8,sz*(d/2-.1),6);box(g,1.1,.5,.15,material('flood','#fff3c0'),sx*(w/2-.1),5.6,sz*(d/2-.1),{shadow:false});}
 [-1,1].forEach(s=>cylinder(g,.06,.06,1.6,'#2a2d28',s*1.1,.9,d/2+.1,6));sign(g,o.glyph||'GROUND',0,1.95,d/2+.12,2.6,.5,'#111111','#fffdf3');
 sign(g,'LIVE',0,hN[0]+.55,-(d/2)+.5,2.2,.6,'#111111','#fffdf3');}
function busBits(g,w,d){box(g,w,.1,d,'#b3b1a5',0,.05,0,{shadow:false});[[-1,-1],[1,-1],[-1,1],[1,1]].forEach(([a,b])=>cylinder(g,.05,.05,2.3,'#2a2d28',a*(w/2-.1),1.2,b*(d/2-.1),6));box(g,w+.3,.12,d+.4,'#1f6f5c',0,2.4,0);
 const gl=material('glass','#9fd0d8',.2,{transparent:true,opacity:.4});box(g,w-.2,1.6,.04,gl,0,1.3,-d/2+.1,{shadow:false});[-1,1].forEach(s=>box(g,.04,1.6,d-.2,gl,s*(w/2-.1),1.3,0,{shadow:false}));box(g,1.6,.1,.4,'#7a5a3a',0,.6,-d/2+.4);box(g,1.6,.4,.06,'#7a5a3a',0,.85,-d/2+.2);
 cylinder(g,.04,.04,3,'#2a2d28',w/2+.4,1.5,d/2,6);sign(g,'BUS',w/2+.4,3.1,d/2+.05,.8,.5,'#1f6f5c','#fff');sign(g,'HALTE',0,2.62,d/2+.22,2.2,.3,'#1f6f5c','#fff');}
function boardBits(g,w,d){[-1,1].forEach(s=>cylinder(g,.1,.12,3,'#353830',s*(w/2-.5),1.5,0,8));box(g,w,2.2,.2,'#111111',0,3.2,0);sign(g,'YOUR AD HERE',0,3.2,.11,w-.4,1.8,'#111111','#fffdf3');box(g,w,.12,.5,'#4a4e44',0,2.05,.25);[-1,0,1].forEach(s=>box(g,.2,.12,.2,material('flood','#fff3c0'),s*1.8,4.45,.2,{shadow:false}));}
function detail(g,o,w,d,H){
 const hs=[...(o.id||'x')].reduce((a,c)=>(a*31+c.charCodeAt(0))>>>0,7),fl=o.fl||2,gf=o.gfH||1.5,dark='#8a867a',top=H+.3,N={shadow:false};
 if(H>2.6)[-1,1].forEach(s=>box(g,.26,H,.26,dark,s*(w/2),H/2+.1,d/2,N));
 if(o.roofType==='gable'){box(g,.5,1.1,.5,'#7b4a3c',w*(hs%2?.25:-.25),H+1,-d*.15);box(g,1.3,.12,.7,'#a8a498',0,.1,d/2+.35,N);box(g,1.6,.09,.9,o.roof||'#8a4b3a',0,1.75,d/2+.5,N);[-.7,.7].forEach(s=>box(g,.07,1.6,.07,'#3a3c36',s,.9,d/2+.85,N));return;}
 if(fl>=3){const y=gf+1.15+.12;[-1,1].forEach(s=>{const x=s*w*.25;box(g,w*.3,.09,.55,'#9b988c',x,y,d/2+.27,N);box(g,w*.3,.34,.04,'#2a2d28',x,y+.22,d/2+.52,N);});}
 let ty=top;
 if(o.glass||fl>=4){box(g,w*.66,1.1,d*.66,'#33464d',0,top+.55,0);box(g,w*.74,.14,d*.74,'#2a2d28',0,top+1.15,0,N);cylinder(g,.03,.03,2,'#222',w*.2,top+2.1,0,4);ty=top+1.2;}
 else{box(g,w,.35,.14,dark,0,top+.17,d/2-.07,N);box(g,w,.35,.14,dark,0,top+.17,-d/2+.07,N);box(g,1.1,.8,1.1,dark,-w*.2,top+.4,-d*.15);}
 if(hs%3===0){cylinder(g,.45,.45,.8,'#8b6a4a',w*.22,ty+.9,d*.1,10);cylinder(g,.02,.46,.3,'#5d4632',w*.22,ty+1.45,d*.1,10);[-.25,.25].forEach(s=>box(g,.06,.5,.06,'#2a2d28',w*.22+s,ty+.3,d*.1,N));}
}
function mk(o){
 const w=o.w,d=o.d,fl=o.fl||2,gfH=o.gfH||1.5,fh=1.15,H=gfH+fl*fh,z=o.z??LOT[o.row]-d/2;
 const g=new THREE.Group();g.position.set(o.x,0,z);g.rotation.y=o.rot!==undefined?o.rot:faceRot(o.face);cityGroup.add(g);if(!['billboard','busstop'].includes(o.id))g.scale.y=1.5;   // v42: tinggi x1.5
 if(!o.lite)box(g,w+1.2,.1,d+1.2,o.kind==='busstop'||o.kind==='billboard'?'#8f9e82':'#b9b7aa',0,.05,.2,{shadow:false});
 let HH=H;
 if(o.kind==='stadium'){stadiumBits(g,w,d,o);HH=3;}
 else if(o.kind==='busstop'){busBits(g,w,d);HH=2.6;}
 else if(o.kind==='billboard'){boardBits(g,w,d);HH=4.5;}
 else{
  const base={wall:o.wall||'#cfc9b8',n:fl,gf:gfH/H,brick:o.brick,glass:o.glass,seed:(o.id||'x').length};
  const fm=(ww,ex)=>new THREE.MeshStandardMaterial({map:facadeTex(ww,H,{...base,...ex}),roughness:.88});
  const rm=new THREE.MeshStandardMaterial({color:o.roof||'#6b6e66',roughness:.9});
  const front=fm(w,{sign:o.glyph?(o.sign||o.glyph):'',sb:o.sb||'#111111',sf:o.sf||'#fffdf3'}),side=fm(d,{door:false,sign:'',seed:3});
  const body=new THREE.Mesh(new THREE.BoxGeometry(w,H,d),[side,side,rm,rm,front,side]);body.position.y=H/2+.1;body.castShadow=body.receiveShadow=true;g.add(body);
  box(g,w+.2,.2,d+.2,'#3a3c36',0,H+.2,0,{shadow:false});
  if(o.roofType==='gable')gable(g,w,d,o.rh||1.2,o.roof||'#8a4b3a',H+.3);else if(!o.lite){box(g,.9,.5,.8,'#8a8c82',w/4,H+.55,-d/4);box(g,.7,.4,.6,'#9a9c92',-w/4,H+.5,d/5,{shadow:false});}
  if(o.awning){box(g,w*.92,.1,.6,o.awning,0,.98,d/2+.3,{shadow:false});}
  if(o.extra&&EX[o.extra])EX[o.extra](g,w,d,H);detail(g,o,w,d,H);
 }
 return {g,z,H:HH};}
function addPlace(o0){const L=LAY[o0.id]||{},o={...o0,...L};if(L.row&&L.z===undefined)delete o.z;
 if(!['billboard','busstop'].includes(o.id)){const q=v=>Math.round(v*1.875*2)/2;o.w=q(o.w);o.d=q(o.d);}const {id,name,type,desc,glyph,tag,x,w,d,hours='OPEN · ALL DAY',kind='building'}=o;const r=mk(o),z=r.z,g=r.g;
 const hit=new THREE.Mesh(new THREE.BoxGeometry(w+.8,r.H+.8,d+.8),new THREE.MeshBasicMaterial({transparent:true,opacity:0.001,depthWrite:false,visible:false}));hit.position.set(0,r.H/2+.2,0);hit.userData.placeId=id;g.add(hit);pickables.push(hit);
 const p={id,name,type,desc,glyph,tag,x,z,w,d,hours,kind,group:g,hit,rot0:o.rot!==undefined?o.rot:faceRot(o.face),rot:o.rot!==undefined?o.rot:faceRot(o.face)};places.push(p);return p;}
const LAY={
 fttr:{x:-9,row:'A',w:5.6,d:4.4,fl:2,wall:'#22241f',sb:'#fffdf3',sf:'#111111',awning:'#fffdf3',extra:'fttr'},
 market:{x:-17,row:'A',w:4.4,d:3.4,fl:1,wall:'#cfd8c3',sb:'#2f6b3a',sf:'#ffffff',awning:'#2f6b3a',extra:'crates'},
 cafe2:{x:6.5,row:'A',w:4,d:3.2,fl:1,wall:'#d4c2a8',sb:'#5a3b2a',sf:'#f4e3c8',awning:'#a64e3d',extra:'tables'},
 station:{x:14.5,row:'A',w:6.4,d:4.6,fl:2,wall:'#c2c4ba',sb:'#1f4f3f',sf:'#ffffff',extra:'station'},
 hq:{x:-9,row:'C',w:5,d:4,fl:5,glass:true,wall:'#3d4f57',sb:'#111111',extra:'hq'},
 jobcentre:{x:9,row:'C',w:4.6,d:3.6,fl:2,wall:'#c9d0c3',sb:'#2d4f7a',sf:'#ffffff'},
 police:{x:-17,row:'C',w:4.4,d:3.6,fl:2,wall:'#c2c9ce',sb:'#1f3f7a',sf:'#ffffff',extra:'police'},
 press:{x:17,row:'C',w:4.8,d:3.8,fl:3,wall:'#d2cdbd',sb:'#111111',extra:'press'},
 residential:{x:-16.5,row:'B',w:6,d:4.2,fl:5,wall:'#cdb9a3',brick:true,sb:'#3a3c36',sf:'#f2efdf',extra:'balc'},
 pub:{x:-9,row:'B',w:4.6,d:3.6,fl:2,wall:'#74443a',brick:true,sb:'#111111',sf:'#fffdf3',extra:'pub'},
 cafe:{x:8,row:'B',w:4.8,d:3.6,fl:1,wall:'#d8c4a6',sb:'#8a3b2d',sf:'#ffffff',awning:'#a64e3d',extra:'tables'},
 hospital:{x:16,row:'B',w:6.2,d:4.6,fl:4,wall:'#e8e7de',sb:'#c93a3a',sf:'#ffffff',extra:'hospital'},
 busstop:{kind:'busstop',x:-10,z:3.9,w:3.2,d:1.3},
 billboard:{kind:'billboard',x:-8,z:9,w:5.8,d:1},
 'northside-fc':{kind:'stadium',x:-36,row:'C',w:8,d:6,club:'#2a5fa8'},
 'northside-athletic':{kind:'stadium',x:-36,row:'A',w:7,d:5.5,club:'#c4533f'},
 'northside-market':{x:-57,row:'A',w:6,d:4,fl:1,wall:'#cdbfa8',sb:'#a64e3d',sf:'#fff',awning:'#a64e3d',extra:'crates'},
 training:{kind:'stadium',small:true,x:-36,row:'B',w:8,d:5.5,club:'#2a5fa8'},
 'eastbank-united':{kind:'stadium',x:36,row:'C',w:8,d:6,club:'#d9a441'},
 'eastbank-rovers':{kind:'stadium',x:36,row:'A',w:7,d:5.5,club:'#2f8f5b'},
 'eastbank-market':{x:57,row:'A',w:6,d:4,fl:1,wall:'#b8c3b9',sb:'#2d4f7a',sf:'#fff',awning:'#2d4f7a',extra:'crates'},
 garage:{x:36,row:'B',w:5.4,d:3.8,fl:1,gfH:2.2,wall:'#b9b0a4',sb:'#2a2d28',sf:'#fffdf3',roofType:'gable',rh:.9,roof:'#6b6e66',extra:'garage'},
 jnt:{x:-1,row:'A',w:5,d:3.6,fl:1,gfH:2.4,wall:'#f1ece0',sb:'#d71920',sf:'#ffffff',awning:'#d71920',extra:'crates'},
 vendor:{x:-1,row:'B',w:5.6,d:4,fl:1,gfH:2.4,wall:'#9aa39c',sb:'#2a2d28',sf:'#fffdf3',roofType:'gable',rh:.9,roof:'#4a4f48',extra:'works'},
 works:{x:57,row:'B',w:5.6,d:4,fl:1,gfH:2.4,wall:'#aaa99f',sb:'#2a2d28',sf:'#fffdf3',roofType:'gable',rh:.9,roof:'#5b5e56',extra:'works'}
};
function roads(){
 const asph='#4a5262',walk='#ece4d0',dx=[],zb=[],lamps=[],HW=3;
 const ribbon=(pts,off,half,y,col,runs)=>{ /* pita sepanjang polyline; runs = daftar [i0,i1] indeks titik */
  const pos=[],nor=[],idx=[];let vb=0;
  (runs||[[0,pts.length-1]]).forEach(([i0,i1])=>{if(i1-i0<1)return;
   for(let i=i0;i<=i1;i++){const p=pts[i],a=pts[Math.max(i0,i-1)],b=pts[Math.min(i1,i+1)],L=Math.hypot(b.x-a.x,b.z-a.z)||1,nx=-(b.z-a.z)/L,nz=(b.x-a.x)/L;
    [1,-1].forEach(sd=>{pos.push(p.x+nx*(off+sd*half),y,p.z+nz*(off+sd*half));nor.push(0,1,0);});}
   for(let i=0;i<i1-i0;i++){const q=vb+i*2;idx.push(q,q+2,q+1,q+1,q+2,q+3);}vb=pos.length/3;});
  if(!pos.length)return;
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(new Float32Array(pos),3));g.setAttribute('normal',new THREE.BufferAttribute(new Float32Array(nor),3));g.setIndex(idx);
  const m=new THREE.Mesh(g,new THREE.MeshStandardMaterial({color:col,roughness:1,side:THREE.DoubleSide,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1}));m.receiveShadow=true;m.userData.noMerge=true;m.userData.warped=true;cityGroup.add(m);};
 const disc=(x,z,r,y,col)=>{const m=new THREE.Mesh(new THREE.CylinderGeometry(r,r,.06,22),material('disc'+col,col,1,{polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1}));m.position.set(x,y,z);m.receiveShadow=true;m.userData.noMerge=true;m.userData.warped=true;cityGroup.add(m);};
 const sq=(x,z,h,y,col)=>{const m=new THREE.Mesh(new THREE.BoxGeometry(h*2,.06,h*2),material('disc'+col,col,1,{polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1}));m.position.set(x,y,z);m.receiveShadow=true;m.userData.noMerge=true;m.userData.warped=true;cityGroup.add(m);};
  const jnodes=LAYC.nodes.map((n,i)=>({x:n.x,z:n.z,d:LAYC.deg(i)})).filter(n=>n.d>=3||n.d===1);
 const ringAt=(x,z)=>RBS.some(b=>Math.hypot(x-b.x,z-b.z)<b.r+4.6);
 LAYC.allEdges.forEach((e,ei)=>{const p=e.pts;if(p.length<2)return;const hw=e.hw||HW,so=hw+.4;
  ribbon(p,0,hw,.06,asph);
  /* trotoar: putus di dekat simpang / jalan lain */
  [-1,1].forEach(sd=>{const runs=[];let st=-1;for(let i=0;i<p.length;i++){const q=p[Math.min(p.length-1,i+1)],o=p[Math.max(0,i-1)],L=Math.hypot(q.x-o.x,q.z-o.z)||1,x=p[i].x+(-(q.z-o.z)/L)*so*sd,z=p[i].z+((q.x-o.x)/L)*so*sd;
    const ok=LAYC.roadDist(x,z,ei)>so+.5&&!jnodes.some(n=>Math.hypot(x-n.x,z-n.z)<(n.d===1?4.3:5.2))&&!ringAt(x,z);
    if(ok&&st<0)st=i;if((!ok||i===p.length-1)&&st>=0){runs.push([st,ok?i:i-1]);st=-1;}}
   ribbon(p,so*sd,.4,.09,walk,runs);});
  let acc=0;for(let i=1;i<p.length;i++){const L=Math.hypot(p[i].x-p[i-1].x,p[i].z-p[i-1].z);acc+=L;if(acc>=4){acc=0;const mx=(p[i].x+p[i-1].x)/2,mz=(p[i].z+p[i-1].z)/2;
    if(!jnodes.some(n=>Math.hypot(mx-n.x,mz-n.z)<5.4)&&!ringAt(mx,mz)&&hw>=2.4&&LAYC.roadDist(mx,mz,ei)>hw+.6){const ry=Math.atan2(p[i].x-p[i-1].x,p[i].z-p[i-1].z);if(hw>=4){const qx=Math.cos(ry),qz=-Math.sin(ry);[-.4,.4].forEach(o=>dx.push([mx+qx*o,.075,mz+qz*o,.14,.02,1.5,ry]));}else dx.push([mx,.075,mz,.14,.02,1.5,ry]);}}}
  let la=7;for(let i=1;i<p.length;i++){la+=Math.hypot(p[i].x-p[i-1].x,p[i].z-p[i-1].z);if(la>=14){la=0;const o=p[i-1],q=p[i],L=Math.hypot(q.x-o.x,q.z-o.z)||1,x=q.x-(q.z-o.z)/L*(hw+.5),z=q.z+(q.x-o.x)/L*(hw+.5);
    if(!jnodes.some(n=>Math.hypot(x-n.x,z-n.z)<6)&&!ringAt(x,z)&&LAYC.roadDist(x,z,ei)>hw+1.6)lamps.push([x,0,z]);}}
 });
 /* simpang: cakram aspal + trotoar melingkar kecil, zebra di tiap lengan */
 LAYC.nodes.forEach((n,i)=>{const d=LAYC.deg(i);if(RBS.some(b=>b.node===i))return;const jh=LAYC.ADJ[i].reduce((m,ei)=>Math.max(m,LAYC.edges[ei].hw||HW),HW);if(d===1&&n.z<DOM_MAXZ){sq(n.x,n.z,jh*.9,.062,asph);}else if(d===2){const ds=LAYC.ADJ[i].map(q=>{const e=LAYC.edges[q],o=e.a===i?e.pts[1]:e.pts[e.pts.length-2],L=Math.hypot(o.x-n.x,o.z-n.z)||1;return [(o.x-n.x)/L,(o.z-n.z)/L];});if(Math.abs(ds[0][0]*ds[1][0]+ds[0][1]*ds[1][1])<.95)sq(n.x,n.z,jh,.062,asph);}});
 LAYC.edges.forEach((e,ei)=>{[[e.a,0,1],[e.b,e.pts.length-1,-1]].forEach(([n,pi,dir])=>{if(LAYC.deg(n)<3||RBS.some(b=>b.node===n)||e.len<14)return;const k=pi+dir*Math.round(5.8/2.5),a=e.pts[Math.max(0,Math.min(e.pts.length-1,k))],b=e.pts[Math.max(0,Math.min(e.pts.length-1,k+dir))],L=Math.hypot(b.x-a.x,b.z-a.z)||1,tx=(b.x-a.x)/L,tz=(b.z-a.z)/L,ry=Math.atan2(tx,tz);
   const kz=Math.max(3,Math.round(e.hw||HW));for(let j=-kz;j<=kz;j++)zb.push([a.x-tz*j*.8,.077,a.z+tx*j*.8,.5,.02,1.2,ry]);});});
 (LAYC.lanes||[]).forEach(l=>{const q=l.pts[l.pts.length-1];disc(q.x,q.z,l.hw+1.3,.062,asph);});
 /* bundaran */
 RBS.forEach(b=>{const N=34,len=2*Math.PI*b.r/N+.3;
  for(let k=0;k<N;k++){const a=(k+.5)/N*Math.PI*2,x=b.x+Math.cos(a)*b.r,z=b.z+Math.sin(a)*b.r,ry=Math.atan2(-Math.cos(a),-Math.sin(a));box(cityGroup,len,.065,5.8,asph,x,0,z,{ry,shadow:false});
   const sx=b.x+Math.cos(a)*(b.r+3.5),sz=b.z+Math.sin(a)*(b.r+3.5),slen=2*Math.PI*(b.r+3.5)/N+.3;
   if(LAYC.roadDist(sx,sz)>4.6)box(cityGroup,slen,.1,.8,walk,sx,.04,sz,{ry,shadow:false});
   const ix=b.x+Math.cos(a)*(b.r-3.2),iz=b.z+Math.sin(a)*(b.r-3.2);box(cityGroup,len*.7,.14,.5,'#bfbcae',ix,.07,iz,{ry,shadow:false});}
  cylinder(cityGroup,b.r-3.4,b.r-3.4,.12,'#86d65a',b.x,.06,b.z,24);cylinder(cityGroup,1.7,1.9,.5,'#bfbcae',b.x,.3,b.z,18);cylinder(cityGroup,1.35,1.35,.52,'#3aa6e6',b.x,.3,b.z,18);cylinder(cityGroup,.18,.24,1.5,'#bfbcae',b.x,1,b.z,8);
  [0,2.1,4.2].forEach((a2,i)=>{const tx=b.x+Math.cos(a2+.6)*2.6,tz=b.z+Math.sin(a2+.6)*2.6;cylinder(cityGroup,.1,.16,1.2,'#6b5239',tx,.7,tz,6);const c=new THREE.Mesh(new THREE.IcosahedronGeometry(.95,1),material('rb-tree'+i,'#4fb84a'));c.position.set(tx,1.9,tz);c.castShadow=true;cityGroup.add(c);});});
 const B=new THREE.BoxGeometry(1,1,1);inst(B,'#ffeaa0',dx);inst(B,'#ffffff',zb);
 inst(new THREE.CylinderGeometry(.05,.07,1,6),'#3a3d36',lamps.map(p=>[p[0],1.3,p[2],1,2.6,1]));inst(new THREE.SphereGeometry(.18,8,6),'#ffe9a8',lamps.map(p=>[p[0],2.7,p[2]]));
 /* jembatan: dek + pagar di tiap penyeberangan sungai */
 LAYC.edges.forEach(e=>{if(!e.bridge)return;const p=e.pts;let inB=false;for(let i=0;i<p.length-1;i++){const m=[(p[i].x+p[i+1].x)/2,(p[i].z+p[i+1].z)/2];const rd=LAYC.riverDist(m[0],m[1]);if(rd>RIVER_HW+3.2)continue;
   const L=Math.hypot(p[i+1].x-p[i].x,p[i+1].z-p[i].z),ry=Math.atan2(p[i+1].x-p[i].x,p[i+1].z-p[i].z),nx=Math.cos(ry),nz=-Math.sin(ry);
   box(cityGroup,6.4,.3,L+.15,'#7d8794',m[0],.0,m[1],{ry,shadow:false});
   [-1,1].forEach(sd=>box(cityGroup,.16,.6,L+.1,'#5a5d55',m[0]+nx*3.2*sd,.45,m[1]+nz*3.2*sd,{ry,shadow:false}));}});
}
const DOM_MAXZ=54;
const SHOPS=[['BAKERY','#a64e3d','#ffffff'],['LAUNDRY','#2d4f7a','#ffffff'],['BARBER','#111111','#fffdf3'],['PHARMACY','#2f6b3a','#ffffff'],['KIOSK','#d9a441','#111111'],['BOOKS','#5a3b2a','#f4e3c8'],['TAILOR','#6b4f6e','#ffffff'],['MOTOR','#2a2d28','#fffdf3'],['RAMEN','#c4533f','#ffffff'],['COFFEE','#3a2a1f','#f4e3c8'],['SPORTS','#2a5fa8','#ffffff'],['VINYL','#111111','#e8e2cc']];
function river(){WLD.river();}
function fillCity(){
 const W=['#ffd98a','#ff9f8a','#8fd3f4','#fff0a8','#ff8f7a','#a6e58a','#c4b0ff','#ffbf5e'],RC=['#e5483b','#d9582f','#2a8bd8','#f2a824'];let n=100;
 const behindMax=(x,z)=>{for(let q=2;q<=34;q+=2)for(const f of [0,.25,.5,.75,1]){const a=q*f,b=q-a;if(roadDist(x-a,z-b)<3.2||nearRing(x-a,z-b))return q/1.1;}return 99;};
 LAYC.lots.forEach(lot=>{n++;const {x:cx,z:cz,w,d,rot,kind,k}=lot,fx=Math.sin(rot),fz=Math.cos(rot);
  if(!(kind==='shop'&&cx>28))houseSpots.push({x:cx+fx*(d/2+1.2),z:cz+fz*(d/2+1.2)});
  const o={id:'f'+n,x:cx,z:cz,rot,w,d,lite:true,wall:W[n%8]};
  if(kind==='house')Object.assign(o,{fl:1+(n%2),gfH:1.4,roof:RC[n%4],roofType:'gable',rh:1.2,brick:n%2===0});
  else if(kind==='shop'&&cx>28)Object.assign(o,{fl:1,gfH:2.2,roofType:'gable',rh:.9,roof:'#6b6e66',wall:'#aaa99f',glyph:'WAREHOUSE',sb:'#2a2d28',sf:'#fffdf3'});
  else if(kind==='shop'){const s=SHOPS[n%12];Object.assign(o,{fl:2,glyph:s[0],sb:s[1],sf:s[2],awning:s[1],brick:n%3===0});}
  else{
   const apt=kind==='apt',tw=Math.max(w,3.8),td=Math.max(d,3.4),ext=Math.max(tw,td)/2,hmax=behindMax(cx-ext,cz-ext);
   const ctr=Math.abs(cx-20)<40&&cz>-40&&cz<50,want=apt?3+(n%3):5+(n*7)%4+(ctr?(n%3===0?4:n%7===0?2:0):0),fl=Math.round(Math.max(2,Math.min(want,Math.floor((hmax-3.2)/FHT)))*1.5);
   const tr=WLD.tower({x:cx,z:cz,w:tw,d:td,fl,rot,style:WLD.styleFor(cx,n),seed:n,kind:apt?'apt':'office'});solids.push({x:cx,z:cz,w:tw+.6,d:td+.6,rot});return;}
  mk(o);solids.push({x:cx,z:cz,w:w+.6,d:d+.6,rot});});
}
const OFFICES=[
 {id:'office-cleaner',name:'DINAS KEBERSIHAN',glyph:'KEBERSIHAN',sb:'#2f9a6a',tx:-12,tz:37.7,desc:'Kantor Dinas Kebersihan Kota. Petugas mengambil sapu dan kantong sampah di sini sebelum membersihkan jalanan.'},
 {id:'office-garden',name:'DINAS PERTAMANAN',glyph:'PERTAMANAN',sb:'#59b84a',tx:-41,tz:37.7,desc:'Kantor Dinas Pertamanan. Tukang taman mengambil penyiram dan peralatan tanam di sini.'},
 {id:'office-medic',name:'POS AMBULANS 118',glyph:'AMBULANS',sb:'#e5483b',tx:31,tz:37.7,desc:'Pos ambulans gawat darurat. Paramedis mengambil tas P3K dan kunci ambulans di sini.'},
 {id:'office-bus',name:'PO BUS KOTA',glyph:'BUS KOTA',sb:'#f2a824',tx:58,tz:37.7,desc:'Kantor operator bus kota. Sopir mengambil mesin tiket dan kunci bus di sini.'},
 {id:'office-photo',name:'STUDIO FOTO MATCHDAY',glyph:'STUDIO FOTO',sb:'#2a74c8',tx:41,tz:-50.3,desc:'Studio foto dan peminjaman kamera untuk fotografer matchday.'}];
function houses(){
 OFFICES.forEach(od=>{const L=LAY[od.id]||{};addPlace({id:od.id,name:od.name,type:'KANTOR PEKERJAAN',desc:od.desc,glyph:od.glyph,tag:'KANTOR',x:L.x??od.tx,z:L.z??od.tz,rot:L.rot,w:4.4,d:3.4,fl:2,wall:'#e8f1f6',sb:od.sb,sf:'#ffffff',awning:od.sb});});
}
function scenery(){
 const rnd=RND(5),tr=[],cr=[],cr2=[];
 const free=(x,z)=>!places.some(p=>inRect(p,x,z,1.5))&&!solids.some(p=>inRect(p,x,z,1.2));
 const NOTREE=[[RAIL.x1,RAIL.x2,RAIL.z-RAIL.hz-.6,RAIL.z+RAIL.hz+.6],SITES.plaza.r,SITES.court.r].concat(WLD.reserved);
 const onRoad=(x,z)=>roadDist(x,z)<4.8||nearRing(x,z,1);
 const ok=(x,z)=>!onRoad(x,z)&&free(x,z)&&z<53&&LAYC.riverDist(x,z)>RIVER_HW+1.4&&!LAYC.lakeIn(x,z,2.5)&&!NOTREE.some(r=>x>r[0]-1&&x<r[1]+1&&z>r[2]-1&&z<r[3]+1);
 const addTree=(x,z)=>{const s=.85+rnd()*.6;tr.push([x,.6*s,z,s,1.2*s,s]);(rnd()>.5?cr:cr2).push([x,1.9*s,z,1.1*s,1.15*s,1.1*s,rnd()*3]);};
 for(let i=0,c=0;i<14000&&c<760;i++){const x=-110+rnd()*366,z=-64+rnd()*116;if(ok(x,z)){addTree(x,z);c++;}}
 /* pohon di tepi sungai */
 LAYC.rpts.forEach((p,i)=>{if(i%3)return;[-1,1].forEach(sd=>{const x=p.x-p.tz*sd*(RIVER_HW+2.6),z=p.z+p.tx*sd*(RIVER_HW+2.6);if(x>-112&&x<258&&ok(x,z))addTree(x,z);});});
 inst(new THREE.CylinderGeometry(.12,.18,1,6),'#6b5239',tr,true);inst(new THREE.IcosahedronGeometry(1,1),'#4fb84a',cr,true);inst(new THREE.IcosahedronGeometry(1,1),'#3ea146',cr2,true);
 // plaza air mancur
 const fx=SITES.plaza.x,fz=SITES.plaza.z;box(cityGroup,13,.06,6.5,'#c9c4b0',fx,.04,fz-.3,{shadow:false});cylinder(cityGroup,1.9,2,.4,'#bfbcae',fx,.3,fz,20);cylinder(cityGroup,1.55,1.55,.42,'#3aa6e6',fx,.3,fz,20);cylinder(cityGroup,.2,.25,1.2,'#bfbcae',fx,.9,fz,10);cylinder(cityGroup,.7,.1,.2,'#bfbcae',fx,1.5,fz,12);
 [[-4,-2.5],[4,-2.5],[-4,2.5],[4,2.5]].forEach(([dx,dz])=>{const x=fx+dx,z=fz+dz;box(cityGroup,1.3,.1,.4,'#755b3f',x,.5,z);box(cityGroup,1.3,.3,.08,'#755b3f',x,.7,z-.2);cylinder(cityGroup,.04,.04,.4,'#333',x-.5,.25,z,5);cylinder(cityGroup,.04,.04,.4,'#333',x+.5,.25,z,5);});
 // lapangan futsal
 /* v50: lapangan lama 8x5 m dibuang; lapangan ukuran game = city-pitch.js di PITCH_C */
 // rel + kereta; peron mengikuti stasiun
 const st=places.find(p=>p.id==='station'),sx=Math.max(-55,Math.min(55,st?st.x:14.5));
 WLD.buildRail({x:sx,z:RAIL.z});box(cityGroup,9,.25,1.7,'#cfcbbb',sx,.12,RAIL.z+1.7);
}
function bigStadiums(){
 const reg=(id,kind,x,z,o)=>{const r=WLD.buildStadium(kind,x,z);WLD.reserved.push([x-21,x+21,z-18.5,z+18.5]);const hit=new THREE.Mesh(new THREE.BoxGeometry(r.w,r.H+1,r.d),new THREE.MeshBasicMaterial({transparent:true,opacity:.001,depthWrite:false,visible:false}));hit.position.set(x,r.H/2,z);hit.userData.placeId=id;cityGroup.add(hit);pickables.push(hit);places.push({id,...o,x,z,w:r.w,d:r.d,hours:'MATCHDAY · 24 JAM',kind:'building',group:null,hit,rot0:0});};
 reg('stadium-ot','ot',-48,-47.5,{name:'OLD TRAFFORD',type:'FOOTBALL STADIUM',desc:'Stadion klasik empat tribun dengan atap kantilever dan kursi merah, di sudut barat laut kota. Panggung derby dan malam Eropa para supporter.',glyph:'OLD TRAFFORD',tag:'MATCHDAY'});
 reg('stadium','gbk',181,-42,{name:'GELORA BUNG KARNO (GBK)',type:'FOOTBALL STADIUM',desc:'Stadion utama kota bergaya oval dengan atap cincin ikonik, di sudut timur laut. Tempat final liga, konser besar, dan perayaan juara.',glyph:'GBK',tag:'MAIN STADIUM'});
 reg('stadium-maguwo','maguwo',181,23.5,{name:'STADION MAGUWO',type:'FOOTBALL STADIUM',desc:'Stadion modern beratap gelombang di sudut tenggara kota. Tribun hijau, suara supporter paling vokal, dan matchday ramah keluarga.',glyph:'MAGUWO',tag:'MATCHDAY'});
}

/* ===== LENGKUNGKAN KOTA: grid → dunia ===== */
function bakeMesh(m){
  m.updateWorldMatrix(true,false);const g=m.geometry.clone();g.applyMatrix4(m.matrixWorld);
  const P=g.attributes.position,N=g.attributes.normal;
  for(let i=0;i<P.count;i++){const x=P.getX(i),z=P.getZ(i),f=WARPF(x,z);P.setX(i,f.x);P.setZ(i,f.z);if(N){const th=WARPR(x,z);if(th){const c=Math.cos(th),sn=Math.sin(th),nx=N.getX(i),nz=N.getZ(i);N.setX(i,nx*c+nz*sn);N.setZ(i,-nx*sn+nz*c);}}}
  P.needsUpdate=true;if(N)N.needsUpdate=true;g.computeBoundingSphere();g.computeBoundingBox();
  m.geometry=g;m.position.set(0,0,0);m.rotation.set(0,0,0);m.scale.set(1,1,1);m.updateMatrix();if(m.parent!==cityGroup)cityGroup.add(m);
}
function warpInst(im){
  if(im.userData.warped)return;const mt=new THREE.Matrix4(),p=new THREE.Vector3(),q=new THREE.Quaternion(),sc=new THREE.Vector3(),rq=new THREE.Quaternion(),ay=new THREE.Vector3(0,1,0);
  for(let i=0;i<im.count;i++){im.getMatrixAt(i,mt);mt.decompose(p,q,sc);const f=WARPF(p.x,p.z),th=WARPR(p.x,p.z);rq.setFromAxisAngle(ay,th);q.premultiply(rq);p.x=f.x;p.z=f.z;mt.compose(p,q,sc);im.setMatrixAt(i,mt);}
  im.instanceMatrix.needsUpdate=true;im.frustumCulled=false;
}
function applyWarp(){
  /* V21: dunia sudah di ruang dunia (tanpa lengkung); hanya hitung titik depan bangunan + sumbu jalan/sungai untuk tabrakan */
  places.forEach(p=>{p.rot=p.rot0||0;const k=p.d/2+1.3;p.fx=p.x+Math.sin(p.rot)*k;p.fz=p.z+Math.cos(p.rot)*k;});
  ROADW=[];LAYC.allEdges.forEach(e=>e.pts.forEach((q,i)=>ROADW.push({x:q.x,z:q.z,cut:i===e.pts.length-1})));
  RBS.forEach(b=>{for(let k=0;k<=24;k++)ROADW.push({x:b.x+Math.cos(k/24*Math.PI*2)*b.r,z:b.z+Math.sin(k/24*Math.PI*2)*b.r,cut:k===24});});
  CANALW=LAYC.rpts.map((p,i)=>({x:p.x,z:p.z,cut:i===LAYC.rpts.length-1}));BASINW=null;
}
const warpSurf=()=>LAYC.art;
/* titik kerja untuk misi: sudut simpang & trotoar (grid → dunia) */
function farmPtsWorld(){const P=FARM?.points;if(!P)return null;const m=p=>WARPF(p.x,p.z);return {wheat:P.wheat.map(m),corn:P.corn.map(m),ranch:P.ranch.map(m),sheep:P.sheep.map(m),veg:P.veg.map(m),coop:m(P.coop),stall:m(P.stall)};}
function jobCorners(n){const all=[];LAYC.nodes.forEach((nd,i)=>{if(LAYC.deg(i)<3||nd.z>48||RBS.some(b=>b.node===i))return;[[3.9,3.9],[-3.9,-3.9],[3.9,-3.9],[-3.9,3.9]].forEach(([a,b])=>all.push({x:nd.x+a,z:nd.z+b}));});
  for(let i=all.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[all[i],all[j]]=[all[j],all[i]];}const out=[];all.forEach(p=>{if(out.length<n&&!blocked(p.x,p.z,.5)&&roadDist(p.x,p.z)>3&&out.every(o=>Math.hypot(o.x-p.x,o.z-p.z)>26))out.push(p);});return out;}
function jobStreetPts(n,xr){const out=[],es=LAYC.edges.filter(e=>!e.bridge&&e.len>14);for(let t=0;t<600&&out.length<n&&es.length;t++){const e=es[Math.floor(Math.random()*es.length)],c=LAYC.at(e,4+Math.random()*(e.len-8)),sd=Math.random()<.5?-1:1,x=c.x-c.tz*3.4*sd,z=c.z+c.tx*3.4*sd;
  if(xr&&(x<xr[0]||x>xr[1]))continue;if(roadDist(x,z,-2)<2.4||blocked(x,z,.5)||out.some(o=>Math.hypot(o.x-x,o.z-z)<14))continue;out.push({x,z});}return out;}
/* v32: titik muncul aman. Setelah tata kota berubah, titik awal lama bisa jatuh di dalam bangunan sehingga pemain terjebak. */
function safeSpawn(){
 /* titik awal karakter: tepat di depan Toko FVCKTHERULES, menghadap pintu */
 {const st=places.find(q=>q.id==='fttr');if(st){const r=st.rot0||0,k=(st.d||4)/2+1.3+2.6;player.position.set(st.x+Math.sin(r)*k,0,st.z+Math.cos(r)*k);player.rotation.y=r+Math.PI;if(cameraTarget)cameraTarget.set(player.position.x,0,player.position.z);}}
 const x0=player.position.x,z0=player.position.z;
 const good=(x,z)=>!blocked(x,z,.9)&&inLandSafe(x,z);
 if(good(x0,z0)&&LAYC.roadDist(x0,z0)<14)return;
 for(let r=1.5;r<90;r+=1.5)for(let a=0;a<6.2832;a+=.31){const x=x0+Math.cos(a)*r,z=z0+Math.sin(a)*r,d=LAYC.roadDist(x,z);if(d>3.3&&d<7.5&&good(x,z)){player.position.set(x,0,z);return;}}
 for(let r=1.5;r<120;r+=2)for(let a=0;a<6.2832;a+=.31){const x=x0+Math.cos(a)*r,z=z0+Math.sin(a)*r;if(good(x,z)){player.position.set(x,0,z);return;}}
}
const inLandSafe=(x,z)=>WLD?WLD.inLand(x,z):true;
function planLayout(){
 const q=v=>Math.round(v*1.875*2)/2,ids=['fttr','jnt','vendor','station','hq','jobcentre','hospital','residential','police','press','cafe','cafe2','market','pub','garage','works','northside-market','eastbank-market','busstop','billboard'];
 const list=ids.map(id=>{const L=LAY[id],sp=id==='busstop'||id==='billboard',w=sp?L.w:q(L.w),d=sp?L.d:q(L.d),tz=L.z!==undefined?L.z:LOT[L.row]-d/2;return {id,w,d,tx:L.x,tz,base:sp?4.4:4.6,cam:id==='fttr'};});
 OFFICES.forEach(o=>list.push({id:o.id,w:q(4.4),d:q(3.4),tx:o.tx,tz:o.tz,base:4.6}));
 LAYC.placeNamed(list);
 list.forEach(it=>{const p=LAYC.named[it.id];if(p){const L=LAY[it.id]||(LAY[it.id]={});L.x=p.x;L.z=p.z;L.rot=p.rot;delete L.row;}});
 LAYC.addGridLanes(30,26);LAYC.addLanes(40,3);LAYC.frontage(4.6);LAYC.frontage(4.6);LAYC.addLanes(60,3);LAYC.frontage(4.6);
}
function createCity(){
 planLayout();
 cityGroup=new THREE.Group();scene.add(cityGroup);
 ground=WLD.makeGround();ground.userData.noWarp=true;
 roads();river();WLD.buildCoast();WLD.buildParks();bigStadiums();
 FARM=createFarm({THREE,group:()=>cityGroup,RND,solids,sign,gable,regPlace,addNPC,warp:WARPF,warpRot:WARPR});FARM.build();
  addPlace({id:'fttr',name:'FVCKTHERULES STORE',type:'STREETWEAR / RETAIL',desc:'Toko utama FVCKTHERULES di pusat kota. Jelajahi koleksi, lihat produk di rak, lalu lanjutkan ke katalog dan checkout asli.',glyph:'FVCKTHERULES',tag:'FLAGSHIP STORE',x:-7,z:-7,w:5.5,d:4.2,color:'#c8c3b4'});
  addPlace({id:'jnt',name:'KANTOR J&T EXPRESS',type:'PENGIRIMAN',desc:'Paket FVCKTHERULES yang sudah diserahkan ke J&T. Ketuk untuk cek resi dan lacak perjalanan paketmu.',glyph:'J&T',tag:'PENGIRIMAN',x:-1,z:-7,w:5,d:3.6,color:'#e6dccc'});
  addPlace({id:'vendor',name:'VENDOR SABLON FTR',type:'PRODUKSI',desc:'Tempat kaosmu dibentuk: potong kain, sablon, dan cek kualitas. Ketuk untuk melihat pesanan yang sedang diproduksi.',glyph:'VENDOR',tag:'PRODUKSI',x:-1,z:7,w:5.6,d:4,color:'#9aa39c'});
  addPlace({id:'station',name:'CENTRAL STATION',type:'TRANSPORT HUB',desc:'Stasiun utama yang menghubungkan Central City dengan Northside, Eastbank, dan kota-kota berikutnya.',glyph:'CENTRAL',tag:'TRAIN · BUS',x:8,z:-7,w:5,d:4,color:'#b7b9af'});
  addPlace({id:'billboard',name:'CENTRAL BILLBOARD',type:'ADVERTISING SPACE',desc:'Slot iklan kota. Pada versi ini billboard masih kosong; nantinya admin dapat menjadwalkan kampanye dan sponsor.',glyph:'YOUR AD',tag:'AD SLOT',x:0,z:-14,w:5.8,d:2.8,color:'#c7b9a7'});
  addPlace({id:'cafe',name:'CORNER KITCHEN',type:'FOOD & DRINK',desc:'Tempat membeli makanan dan memulihkan stamina. Pesan dari dalam restoran atau gunakan aplikasi Food di HP.',glyph:'KITCHEN',tag:'FOOD',x:8,z:7,w:4.3,d:3.5,color:'#d0bca1'});
  addPlace({id:'pub',name:'THE AWAY END',type:'SUPPORTER PUB',desc:'Tempat berkumpul supporter sebelum derby, membahas pertandingan, dan merencanakan perjalanan tandang.',glyph:'AWAY END',tag:'SUPPORTERS',x:-9,z:7,w:4.5,d:3.5,color:'#b9b7a0'});
  addPlace({id:'hospital',name:'CENTRAL CITY HOSPITAL',type:'HEALTHCARE / EMERGENCY',desc:'Rumah sakit kota untuk pemeriksaan, pemulihan kesehatan, dan layanan darurat. Gunakan Health di Phone untuk perawatan.',glyph:'HOSPITAL',tag:'HEALTHCARE',x:-16,z:1,w:5.5,d:4.2,color:'#d2cfc1'});
  addPlace({id:'cafe2',name:'HIGH STREET CAFÉ',type:'CAFÉ / DRINKS',desc:'Kopi, teh, air mineral, dan minuman untuk memulihkan thirst dan energi.',glyph:'CAFÉ',tag:'FOOD · DRINK',x:1,z:-8,w:4,d:3,color:'#c5b49e'});
  addPlace({id:'market',name:'CENTRAL MINI MARKET',type:'GROCERIES',desc:'Beli makanan cepat saji, buah, air mineral, dan kebutuhan harian.',glyph:'MINI MART',tag:'GROCERIES',x:-14,z:-7,w:4.2,d:3.2,color:'#b9c4b1'});
  addPlace({id:'garage',name:'EASTBANK GARAGE',type:'VEHICLE SERVICE',desc:'Bengkel kendaraan dan pusat pekerjaan mekanik di kawasan Eastbank.',glyph:'GARAGE',tag:'WORKSHOP',x:20,z:17,w:5.2,d:3.6,color:'#b4aaa0'});
  addPlace({id:'press',name:'CITY PRESS OFFICE',type:'MEDIA / NEWSROOM',desc:'Kantor berita kota, tempat jurnalis menulis laporan dan fotografi matchday.',glyph:'CITY PRESS',tag:'MEDIA JOBS',x:-15,z:14,w:4.8,d:3.5,color:'#c9c4b4'});
  addPlace({id:'works',name:'EASTBANK WORKS',type:'INDUSTRIAL / CONSTRUCTION',desc:'Area industri, gudang, dan pekerjaan konstruksi.',glyph:'WORKS',tag:'INDUSTRY',x:21,z:22,w:5.5,d:4,color:'#aaa99f'});
  addPlace({id:'police',name:'CITY POLICE',type:'PUBLIC SERVICE',desc:'Pos polisi untuk pengamanan event, pengumuman insiden, dan roleplay petugas pada tahap multiplayer berikutnya.',glyph:'POLICE',tag:'CITY SAFETY',x:15,z:-1,w:4,d:3,color:'#b8c1bd'});
  addPlace({id:'busstop',name:'HIGH STREET BUS STOP',type:'PUBLIC TRANSPORT',desc:'Halte bus untuk perjalanan antardistrik dan keberangkatan supporter.',glyph:'BUS STOP',tag:'BUS',x:-1,z:8,w:3.2,d:2.2,color:'#c8c3b3'});
  addPlace({id:'hq',name:'OFFICE FVCKTHERULES',type:'BRAND OFFICE',desc:'Kantor pusat FVCKTHERULES. Ketuk untuk cek pesananmu dengan kode pemesanan.',glyph:'OFFICE',tag:'CEK PESANAN',x:-8,z:-14,w:5,d:4,color:'#d4d0c2'});
  addPlace({id:'jobcentre',name:'CITY JOB CENTRE',type:'EMPLOYMENT',desc:'Pusat lowongan kota. Lihat pekerjaan, ambil shift, dan gantikan bot yang sedang bertugas.',glyph:'JOB CENTRE',tag:'JOBS',x:8,z:-14,w:4.6,d:3.5,color:'#c1c9bb'});
  addPlace({id:'residential',name:'RESIDENTIAL BLOCK',type:'HOUSING',desc:'Kamar sewa dan apartemen untuk tidur, memulihkan energi, dan memperbaiki mood.',glyph:'HOUSING',tag:'RENT · SLEEP',x:3,z:15,w:6,d:4,color:'#cbb8a2'});
  addPlace({id:'northside-market',name:'NORTHSIDE HIGH STREET',type:'SHOPPING DISTRICT',desc:'Jalan komersial Northside: kios, tempat makan, dan titik kumpul supporter.',glyph:'NORTHSIDE',tag:'DISTRICT',x:-27,z:8,w:6,d:4,color:'#c2b6a2'});
  addPlace({id:'eastbank-market',name:'EASTBANK CANAL MARKET',type:'INDUSTRIAL MARKET',desc:'Pasar kanal Eastbank di antara gudang bata, jembatan, dan kawasan kerja.',glyph:'EASTBANK',tag:'DISTRICT',x:27,z:8,w:6,d:4,color:'#aeb9b1'});
 houses();fillCity();scenery();
 try{liveCity();}catch(e){console.warn('liveCity',e);}
 try{const mr=WLD.mergeStatic(cityGroup);console.info('FTTR merge',mr);}catch(e){console.warn('mergeStatic',e);}
 applyWarp();
}
function shirt(parent,x,z,color,scale=1){const g=new THREE.Group();g.position.set(x,0,z);parent.add(g);const body=box(g,.52*scale,.68*scale,.12*scale,color,0,.82*scale,0);body.rotation.z=.02;box(g,.24*scale,.3*scale,.11*scale,color,-.34*scale,.94*scale,0,{ry:0});box(g,.24*scale,.3*scale,.11*scale,color,.34*scale,.94*scale,0);box(g,.18*scale,.035*scale,.125*scale,'#f2efdf',0,.87*scale,.066*scale,{shadow:false});return g;}

function makeCar(color,route,t,dir){const c=new THREE.Group();c.scale.setScalar(1.45);box(c,1.7,.42,.82,color,0,.4,0);box(c,.9,.34,.7,'#dfe6df',-.05,.76,0);box(c,.2,.16,.84,'#2a2d27',.2,.78,0,{shadow:false});box(c,.14,.1,.1,'#ffe9a3',.86,.42,.25,{shadow:false});box(c,.14,.1,.1,'#ffe9a3',.86,.42,-.25,{shadow:false});for(const [x,z] of [[-.55,.42],[.55,.42],[-.55,-.42],[.55,-.42]])box(c,.3,.3,.12,'#1b1c18',x,.15,z,{shadow:false});
  c.userData={route,t,s:dir*(3.2+Math.abs(t%3)*.4),noMerge:true};cityGroup.add(c);cars.push(c);return c;}
/* rute acak menyusuri graf jalan (maju lurus bila bisa) */
function makeRoute(rnd,minLen){const E=LAYC.edges;for(let tries=0;tries<30;tries++){const e0=E[Math.floor(rnd()*E.length)];if(e0.bridge&&rnd()<.5)continue;
  let e=e0,node=e0.b,pts=e0.pts.map(p=>[p.x,p.z]),hw=e0.pts.map(()=>e0.hw||3),len=e0.len,prev=e0,guard=0;
  while(len<minLen&&guard++<12){const nx=LAYC.ADJ[node].map(i=>E[i]).filter(f=>f!==prev&&f.len>3);if(!nx.length)break;
   const last=pts[pts.length-1],bef=pts[Math.max(0,pts.length-3)],hx=last[0]-bef[0],hz=last[1]-bef[1];let best=null,bs=-9;
   nx.forEach(f=>{const fw=f.a===node,fp=fw?f.pts:f.pts.slice().reverse(),dx=fp[Math.min(2,fp.length-1)].x-fp[0].x,dz=fp[Math.min(2,fp.length-1)].z-fp[0].z,sc=(hx*dx+hz*dz)/(Math.hypot(hx,hz)*Math.hypot(dx,dz)||1)+rnd()*.5;if(sc>bs){bs=sc;best={f,fp};}});
   {const rb=RBS.find(b=>b.node===node);if(rb){const a0=Math.atan2(last[1]-rb.z,last[0]-rb.x),a1=Math.atan2(best.fp[0].z-rb.z,best.fp[0].x-rb.x);let d=a1-a0;while(d<0)d+=Math.PI*2;if(d>.2&&d<Math.PI*2-.2){const n=Math.max(2,Math.ceil(d/(Math.PI/10)));for(let k=1;k<n;k++){const a=a0+d*k/n;pts.push([rb.x+Math.cos(a)*rb.r,rb.z+Math.sin(a)*rb.r]);hw.push(Math.min(hw[hw.length-1],best.f.hw||3));}len+=d*rb.r-Math.hypot(best.fp[0].x-last[0],best.fp[0].z-last[1]);}}}
   best.fp.slice(1).forEach(p=>{pts.push([p.x,p.z]);hw.push(best.f.hw||3);});len+=best.f.len;node=best.f.a===node?best.f.b:best.f.a;prev=best.f;}
  if(len<Math.min(minLen,40))continue;
  const cum=[0];for(let i=1;i<pts.length;i++)cum.push(cum[i-1]+Math.hypot(pts[i][0]-pts[i-1][0],pts[i][1]-pts[i-1][1]));return {xs:pts.map(p=>p[0]),zs:pts.map(p=>p[1]),hw,cum,len:cum[cum.length-1]};}
  return null;}
function routeAt(r,t){let i=1;while(i<r.cum.length-1&&r.cum[i]<t)i++;const a=i-1,L=r.cum[i]-r.cum[a]||1,k=Math.max(0,Math.min(1,(t-r.cum[a])/L));return {x:r.xs[a]+(r.xs[i]-r.xs[a])*k,z:r.zs[a]+(r.zs[i]-r.zs[a])*k,hx:(r.xs[i]-r.xs[a])/L,hz:(r.zs[i]-r.zs[a])/L,i:a};}
/* v51: warga berjalan di trotoar DI DEPAN pagar tepi jalan. Dulu offset tetap 3,4 m: di gang (setengah lebar 2,1 m) pagar berdiri di 3,3-3,45 m
   sehingga warga menembus tembok. Kini offset per ruas rute = min(3,4; setengah lebar + 0,75) lalu dicek sekali ke solids (pagar/bangunan),
   dipersempit bila masih menabrak; perpindahan antar ruas dihaluskan. */
function walkOff(u,q){const r=u.route,sg=Math.sign(u.off)||1;if(!u.so)u.so=[];let t=u.so[q.i];
  if(t===undefined){const hw=r.hw?Math.min(r.hw[q.i]||3,r.hw[q.i+1]||3):3,ax=r.xs[q.i],az=r.zs[q.i],bx=r.xs[q.i+1]??ax,bz=r.zs[q.i+1]??az,L=Math.hypot(bx-ax,bz-az)||1,hx=(bx-ax)/L,hz=(bz-az)/L;
    t=Math.min(Math.abs(u.off),hw+.75);
    const hit=o=>{for(let k=0;k<=6;k++){const f=Math.min(L,1.2+(L-2.4)*k/6),x=ax+hx*f-hz*o*sg,z=az+hz*f+hx*o*sg;if(L>2.4&&blocked(x,z,.3))return true;}return false;};
    while(t>1.2&&hit(t))t-=.3;u.so[q.i]=t;}
  if(u.co===undefined)u.co=t;u.co+=(t-u.co)*.08;return u.co*sg;}
function createTraffic(){const cl=['#fffdf3','#c4533f','#4a6fa5','#e8e2cc','#2f3a34','#d9a441'],rnd=RND(321);
  for(let i=0;i<18;i++){const r=makeRoute(rnd,150);if(r)makeCar(cl[i%6],r,rnd()*r.len,i%2?1:-1);}
  const sk=['#d5a07b','#b87d58','#8d5a3c'],sh=['#fffdf3','#5875a6','#c76f51','#e0d9c7','#5d8c83','#f2efdf','#586a8c','#a64e3d'];
  for(let i=0;i<16;i++){const r=makeRoute(rnd,60);if(!r)continue;const n=makeCitizen({key:'w'+i,shirt:sh[i%8],skin:sk[i%3],hair:'#30251f',pants:'#34372f',eyes:false});n.scale.setScalar(CITIZEN_S);n.userData.noMerge=true;
    const rr=Math.min(6+i%4*2,r.len/2-1);Object.assign(n.userData,{route:r,c:r.len/2+(rnd()-.5)*(r.len-2*rr-2),t:0,off:(i%4<2?-1:1)*3.4,r:rr,s:.9+(i%3)*.25,p:i});cityGroup.add(n);walkers.push(n);}}
function liveCity(){
 const rnd=RND(4242),tr=[],cr=[[],[],[],[]],f1=[],f2=[],cab=[],cl=['#e8453c','#2f7fd1','#f2c230','#f5f5f0','#2fa86a','#8e5bd8'],cars=cl.map(()=>[]);
 const clear=(x,z,r)=>!places.some(p=>inRect(p,x,z,r))&&!solids.some(p=>inRect(p,x,z,r));
 const tree=(x,z)=>{const s=.8+rnd()*.5,k=rnd();tr.push([x,.7*s,z,.16*s,1.4*s,.16*s]);cr[k<.5?0:k<.8?1:k<.92?2:3].push([x,1.9*s,z,.85*s,.8*s,.85*s,rnd()*6]);if(k>.4){f1.push([x+.75,.2,z+.2,.28,.22,.28]);f2.push([x-.7,.2,z-.25,.26,.2,.26]);}};
 const PS=1.45,wh=[],park=(x,z,rot)=>{const i=Math.floor(rnd()*6);cars[i].push([x,.36,z,PS,PS,PS,rot]);cab.push([x,.95,z,PS,PS,PS,rot]);const c=Math.cos(rot),sn=Math.sin(rot);[[-.55,.42],[.55,.42],[-.55,-.42],[.55,-.42]].forEach(([dx,dz])=>wh.push([x+(dx*c+dz*sn)*PS,.22,z+(-dx*sn+dz*c)*PS,PS,PS,PS,rot]));};
 LAYC.edges.forEach((e,ei)=>{if(e.bridge)return;let a1=4,a2=6;for(let u=4;u<e.len-4;u+=1.5){const c=LAYC.at(e,u);
   if(u>=a1){a1=u+7+rnd()*2;const hh=(e.hw||3)+.4,tx=c.x+c.tz*hh,tz=c.z-c.tx*hh;if(roadDist(tx,tz,ei)>hh+.9&&!nearRing(tx,tz,1)&&LAYC.roadClear(tx,tz,-.5)&&clear(tx,tz,.4)&&LAYC.riverDist(tx,tz)>RIVER_HW+1.5)tree(tx,tz);}
   if(u>=a2){a2=u+9+rnd()*8;const sd=rnd()<.5?-1:1,px=c.x-c.tz*2.6*sd,pz=c.z+c.tx*2.6*sd;if(roadDist(px,pz,ei)>5.2&&!nearRing(px,pz,1)&&rnd()<.6&&clear(px,pz,.2)&&LAYC.roadClear(px,pz,-.9))park(px,pz,-Math.atan2(c.tz,c.tx));}}});
 inst(new THREE.CylinderGeometry(.12,.18,1,6),'#6b4a2f',tr,false);
 ['#4fb046','#3c9a3a','#f2b134','#ff9ec4'].forEach((c,i)=>inst(new THREE.IcosahedronGeometry(1,0),c,cr[i],false));
 inst(new THREE.IcosahedronGeometry(1,0),'#ff5d8f',f1,false);inst(new THREE.IcosahedronGeometry(1,0),'#ffd23f',f2,false);
 const bg=new THREE.BoxGeometry(1.7,.42,.82);cars.forEach((l,i)=>inst(bg,cl[i],l,false));inst(new THREE.BoxGeometry(.9,.34,.7),'#dfe9ee',cab,false);inst(new THREE.BoxGeometry(.3,.3,.12),'#1b1c18',wh,false);
}
function createBotWorkers(){createTraffic();
  const spots=['fttr','station','cafe','pub','hospital','press','police','garage','market'].map((id,i)=>{const p=places.find(q=>q.id===id);return p?[p.fx+1.2,p.fz-.7,['#fffdf3','#5875a6','#c76f51','#e0d9c7','#5d8c83','#b6b4a8','#586a8c','#fffdf3','#e0d9c7'][i]]:null;}).filter(Boolean);
  spots.forEach(([x,z,shirtColor],i)=>{const npc=makeCitizen({key:'bot'+i,shirt:shirtColor,skin:i%2?'#b87d58':'#d5a07b',hair:'#30251f',pants:'#34372f'});npc.scale.setScalar(CITIZEN_S);npc.position.set(x,0,z);npc.userData.phase=i*.7;cityGroup.add(npc);botWorkers.push(npc);});
}
function createInterior(){
  interiorGroup=new THREE.Group();scene.add(interiorGroup);interiorGroup.visible=false;
  // roof-free store floor and perimeter walls: deliberately top-down 2.5D
  box(interiorGroup,16,.18,12,'#d8d2c2',0,-.1,0,{shadow:false});
  box(interiorGroup,16,2.6,.28,'#b7b2a3',0,1.2,-6);box(interiorGroup,.28,2.6,12,'#b7b2a3',-8,1.2,0);box(interiorGroup,.28,2.6,12,'#b7b2a3',8,1.2,0);
  box(interiorGroup,16,.14,.22,'#111111',0,2.5,-6);box(interiorGroup,.14,.14,12,'#111111',-8,2.5,0);box(interiorGroup,.14,.14,12,'#111111',8,2.5,0);
  // FTTR wall and sign
  box(interiorGroup,5,.05,1.4,'#111111',0,2.42,-5.82);sign(interiorGroup,'FVCKTHERULES',0,2.47,-5.72,4.7,.8,'#111111','#fffdf3');
  // tiled zones and rug
  box(interiorGroup,7,.035,4.2,'#c5c0b0',0,.02,-1.5,{shadow:false});box(interiorGroup,4,.04,2.6,'#fffdf3',0,.03,2.6,{shadow:false});
  // wall racks and hanging shirts
  for(const x of [-5.6,-2.7,2.7,5.6]){box(interiorGroup,1.5,.15,.55,'#292c25',x,1.45,-3.8);box(interiorGroup,1.45,.08,.08,'#fffdf3',x,1.8,-3.8);for(let j=0;j<3;j++)shirt(interiorGroup,x-.48+j*.48,-3.8,['#111111','#f2efdf','#4a648b'][j],.55);}
  // central display islands
  for(const [x,z] of [[-3,-.2],[0,-.2],[3,-.2]]){box(interiorGroup,1.9,.45,1.2,'#b5ad9c',x,.25,z);box(interiorGroup,1.92,.08,1.22,'#111111',x,.51,z);shirt(interiorGroup,x,z,['#111111','#f2efdf','#7583a0'][Math.round(x+3)/3],.7);}
  // cashier counter and screen
  box(interiorGroup,3,.95,.8,'#111111',0,.5,4.1);box(interiorGroup,3.05,.1,.85,'#fffdf3',0,1.02,4.1);box(interiorGroup,.55,.5,.12,'#353830',0,1.32,3.82);box(interiorGroup,.45,.3,.08,'#91b5a7',0,1.35,3.73);
  sign(interiorGroup,'SHOP FLOOR',0,.15,5.9,3,.45,'#f2efdf','#111111');
  // door threshold
  box(interiorGroup,2,.12,.3,'#fffdf3',0,.02,5.7,{shadow:false});
  const floorHit=new THREE.Mesh(new THREE.PlaneGeometry(15,10),new THREE.MeshBasicMaterial({transparent:true,opacity:0.001,side:THREE.DoubleSide}));floorHit.rotation.x=-Math.PI/2;floorHit.position.set(0,.025,0);floorHit.userData.floor=true;interiorGroup.add(floorHit);groundInterior=floorHit;
  // merchandise rack hit targets
  const rackHit=new THREE.Mesh(new THREE.BoxGeometry(2.2,1.5,1),new THREE.MeshBasicMaterial({transparent:true,opacity:0.001}));rackHit.position.set(0,1,0);rackHit.userData.action='merch';interiorGroup.add(rackHit);
  ROOMS.store={g:interiorGroup,hits:[rackHit],ground:groundInterior,name:'FVCKTHERULES STORE',spawn:[0,4.8]};buildRooms();
}
let groundInterior;
/* ===== INTERIOR ROOMS (rumah sakit, restoran/kafe/pub/minimarket, stasiun) ===== */
const ROOMS={};let currentRoom=null,enteredFrom=null,pendingAct=null,savedPick=null,seatCool=0;
const FOOD_ITEMS={chicken:{name:'Rajawali Chicken',cost:120,need:'hunger',value:30},fish:{name:'Corner Kitchen set',cost:180,need:'hunger',value:45},fruit:{name:'Market fruit pack',cost:80,need:'hunger',value:20},water:{name:'Bottled water',cost:35,need:'thirst',value:35},drink:{name:'High Street latte',cost:60,need:'thirst',value:15,extra:{energy:10}},sandwich:{name:'Corner deli sandwich',cost:95,need:'hunger',value:25},burger:{name:'Matchday burger',cost:140,need:'hunger',value:35,extra:{mood:4}},noodle:{name:'Ramen bowl',cost:110,need:'hunger',value:28},soda:{name:'Away-End soda',cost:55,need:'thirst',value:25,extra:{mood:6}},coffee:{name:'Flat white',cost:70,need:'thirst',value:12,extra:{energy:14}},snack:{name:'Snack pack',cost:45,need:'hunger',value:12},nasi:{name:'Nasi + lauk desa',cost:15,need:'hunger',value:25},esteh:{name:'Es teh manis',cost:6,need:'thirst',value:22},gorengan:{name:'Gorengan',cost:8,need:'hunger',value:10,extra:{mood:3}},kopi:{name:'Kopi tubruk',cost:7,need:'thirst',value:10,extra:{energy:10}}};
const MENU={kitchen:{icon:'🍳',title:'CORNER KITCHEN',items:['chicken','fish','noodle','water']},cafe:{icon:'☕',title:'HIGH STREET CAFÉ',items:['coffee','drink','sandwich','water']},pub:{icon:'⚽',title:'THE AWAY END',items:['burger','soda','chicken','water']},mart:{icon:'🛒',title:'MINIMARKET',items:['fruit','sandwich','snack','water']},warung:{icon:'🍜',title:'WARUNG DESA',items:['nasi','esteh','gorengan','kopi']}};
const DEST={farm:{name:'Farmland',x:8,z:-91.4},north:{name:'Northside',x:-30,z:-3.4},east:{name:'Eastbank',x:30,z:-3.4},central:{name:'Central City',x:-5,z:5.6}};
function showMenu(v){const m=MENU[v];showNotice(m.icon,m.title,'Pilih menu · saldo ₡'+money.toLocaleString('id-ID'),m.items.map((k,i)=>({label:FOOD_ITEMS[k].name+' · ₡'+FOOD_ITEMS[k].cost+' · '+(FOOD_ITEMS[k].need==='hunger'?'Hunger':'Thirst')+' +'+FOOD_ITEMS[k].value,acid:i===0,run:()=>handleAction('food:'+k)})));}
function fade(cb){let o=$('#fadeOv');if(!o){o=document.createElement('div');o.id='fadeOv';o.style.cssText='position:fixed;inset:0;background:#111111;opacity:0;pointer-events:none;transition:opacity .45s;z-index:30';document.body.appendChild(o);}o.style.opacity=1;o.style.pointerEvents='auto';setTimeout(()=>{cb();setTimeout(()=>{o.style.opacity=0;o.style.pointerEvents='none';},350);},480);}
function destFor(key){const d=DEST[key];if(d){const f=WARPF(d.x,d.z);return {name:d.name,x:f.x,z:f.z};}const p=places.find(q=>q.id===key);return p&&key.startsWith('stadium')?{name:p.name,x:p.fx,z:p.fz}:null;}
const trk=(k,d)=>{try{window.ftrEvent&&window.ftrEvent(k,d==null?'':String(d));}catch{}};   /* v62: aktivitas Kota ke Insight admin (ftr-track.js) */
function rideTo(key,fare=100){const d=destFor(key);if(!d)return;trk('naik',d.name||key);const here=player.position.z<-72?'farm':player.position.x<-20?'north':player.position.x>20?'east':'central';if(here===key){toast('Kamu sudah berada di '+d.name);return;}if(money<fare){toast('Saldo virtual tidak cukup');return;}setMoney(money-fare);fade(()=>{if(isInside)exitRoom(true);player.position.set(d.x,0,d.z);destination=null;cameraTarget?.set(d.x,0,d.z);cameraFollow=true;camera.position.set(d.x+CAM_OFF[0],CAM_OFF[1],d.z+CAM_OFF[2]);camera.lookAt(cameraTarget);toast('Tiba di '+d.name+' · −₡'+fare);});}
function floorTex(a,b,n,w,h){const c=document.createElement('canvas');c.width=c.height=256;const x=c.getContext('2d'),s=256/n;for(let i=0;i<n;i++)for(let j=0;j<n;j++){x.fillStyle=(i+j)%2?a:b;x.fillRect(i*s,j*s,s,s);}x.strokeStyle='rgba(0,0,0,.09)';for(let i=0;i<=n;i++){x.beginPath();x.moveTo(i*s,0);x.lineTo(i*s,256);x.stroke();x.beginPath();x.moveTo(0,i*s);x.lineTo(256,i*s);x.stroke();}const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(w,h);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=4;return t;}
function shell(key,o){const g=new THREE.Group();g.visible=false;scene.add(g);const R={g,hits:[],ground:null,name:o.name,spawn:o.spawn||[0,5]};ROOMS[key]=R;
 const fl=new THREE.Mesh(new THREE.PlaneGeometry(16,12),new THREE.MeshStandardMaterial({map:floorTex(o.f1,o.f2,4,4,3),roughness:.85}));fl.rotation.x=-Math.PI/2;fl.position.y=.01;fl.receiveShadow=true;g.add(fl);
 box(g,16.4,.2,12.4,'#111111',0,-.1,0,{shadow:false});box(g,16,2.8,.28,o.wall,0,1.3,-6);box(g,.28,2.8,12,o.wall,-8,1.3,0);box(g,.28,.9,12,o.wall,8,.35,0);
 box(g,16.1,.16,.34,'#111111',0,2.75,-6);box(g,.34,.16,12,'#111111',-8,2.75,0);box(g,16,.12,.3,'#fffdf3',0,.12,-5.9,{shadow:false});box(g,.3,.12,12,'#fffdf3',-7.9,.12,0,{shadow:false});box(g,2.4,.1,.5,'#fffdf3',0,.04,5.8,{shadow:false});
 const gh=new THREE.Mesh(new THREE.PlaneGeometry(15,10),new THREE.MeshBasicMaterial({transparent:true,opacity:.001,side:THREE.DoubleSide}));gh.rotation.x=-Math.PI/2;gh.position.y=.03;g.add(gh);R.ground=gh;hit(R,2.4,.6,.8,0,.3,5.8,'exit');return R;}
function hit(R,w,h,d,x,y,z,act,o={}){const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),new THREE.MeshBasicMaterial({transparent:true,opacity:.001,depthWrite:false,visible:false}));m.position.set(x,y,z);m.userData.roomAct=act;m.userData.dz=o.dz??1.8;m.userData.dx=o.dx||0;R.g.add(m);R.hits.push(m);return m;}
function person(g,x,z,shirt,rot,o={}){const p=new THREE.Group();p.position.set(x,o.sit?-.22:0,z);p.rotation.y=rot||0;g.add(p);const skin=['#d5a07b','#b87d58','#8d5a3c','#f1c7a0'][Math.floor(Math.abs(x*7+z*3))%4],pants=o.pants||'#2a2d28';
 box(p,.46,.56,.28,shirt,0,.88,0);box(p,.32,.32,.3,skin,0,1.33,0);box(p,.34,.11,.32,o.hair||'#2a211b',0,1.53,-.01,{shadow:false});box(p,.14,.4,.16,shirt,-.31,.88,0);box(p,.14,.4,.16,shirt,.31,.88,0);box(p,.15,.36,.17,pants,-.12,.4,0);box(p,.15,.36,.17,pants,.12,.4,0);if(o.apron)box(p,.4,.5,.05,o.apron,0,.84,.16);return p;}
function lamp(g,x,z,col){cylinder(g,.015,.015,1,'#222',x,2.3,z,4);cylinder(g,.08,.4,.3,col||'#111111',x,1.75,z,10);box(g,.3,.04,.3,material('lamp-glow','#fff3c0'),x,1.58,z,{shadow:false});}
function plant(g,x,z){cylinder(g,.25,.18,.4,'#2a2d28',x,.2,z,8);const s=new THREE.Mesh(new THREE.IcosahedronGeometry(.4,0),material('plant','#4d8a45'));s.position.set(x,.75,z);g.add(s);}
function bench(g,x,z,w=1.8){box(g,w,.12,.55,'#3a3d36',x,.45,z);box(g,w,.5,.1,'#2a2d28',x,.75,z-.25);box(g,.1,.45,.5,'#111111',x-w/2+.1,.22,z);box(g,.1,.45,.5,'#111111',x+w/2-.1,.22,z);}
function table(R,x,z){const g=R.g;cylinder(g,.05,.07,.7,'#2a2d28',x,.35,z,6);cylinder(g,.5,.5,.06,'#f2efdf',x,.72,z,16);[-1,1].forEach(s=>{box(g,.4,.08,.4,'#111111',x+s*.85,.45,z,{shadow:false});box(g,.06,.4,.4,'#111111',x+s*1.03,.68,z,{shadow:false});});hit(R,2,.9,1.2,x,.5,z,'sit',{dz:1.5});}
function buildHospital(){const R=shell('hospital',{name:'CENTRAL CITY HOSPITAL',f1:'#eef1ec',f2:'#e1e6df',wall:'#dde3dd'}),g=R.g;
 box(g,.4,.02,8.4,'#fffdf3',0,.04,1.4,{shadow:false});box(g,5.6,1.2,.12,'#111111',.3,2.05,-5.8);sign(g,'HOSPITAL',.6,2.05,-5.72,4.2,.8,'#111111','#fffdf3');box(g,.9,.26,.1,'#c93a3a',-1.9,2.05,-5.7);box(g,.26,.9,.1,'#c93a3a',-1.9,2.05,-5.7);
 box(g,4.4,1,1,'#111111',0,.55,-3.2);box(g,4.5,.1,1.1,'#fffdf3',0,1.08,-3.2);box(g,.9,.55,.08,'#2a2d28',-1.2,1.5,-3.45);box(g,.8,.42,.05,'#9fd0d8',-1.2,1.52,-3.4,{shadow:false});person(g,0,-4.2,'#4fa3a5',0,{apron:'#f2efdf'});person(g,1.6,-4.2,'#4fa3a5',0,{apron:'#f2efdf'});
 sign(g,'RESEPSI · CHECK-UP ₡180',0,1.85,-2.6,3.4,.4,'#f2efdf','#111111');hit(R,4.4,1.6,1.4,0,.8,-3.2,'hosp-check');
 [-1.2,.6,2.4].forEach(z=>bench(g,-5.6,z,1.8));person(g,-5.6,.6,'#c4533f',Math.PI/2,{sit:true});person(g,-5.6,2.4,'#5875a6',Math.PI/2,{sit:true});plant(g,-7.2,3.8);plant(g,7.2,-5.2);
 [[5.4,-3.9],[5.4,-1.5]].forEach(([x,z])=>{box(g,2.4,.35,1.2,'#2a2d28',x,.3,z);box(g,2.3,.22,1.1,'#f2efdf',x,.52,z);box(g,.6,.14,.8,'#ffffff',x+.8,.7,z);box(g,1.5,.1,1.05,'#4fa3a5',x-.3,.66,z);box(g,.06,.2,1.2,'#111111',x+1.25,.9,z);hit(R,2.6,1,1.4,x,.5,z,'hosp-ward',{dz:1.9});});box(g,.05,1.7,3.6,'#9fd0d8',3.95,.95,-2.7);sign(g,'WARD · ISTIRAHAT ₡60',5.2,2.1,-5.72,3.2,.4,'#111111','#fffdf3');
 box(g,1.3,2.1,.12,'#c93a3a',-5.8,1.1,-5.8);sign(g,'IGD / ER · ₡350',-5.8,2.35,-5.72,2.2,.34,'#c93a3a','#ffffff');hit(R,1.6,2,.8,-5.8,1,-5.4,'hosp-er',{dz:2.4});
 box(g,3,1,.9,'#111111',-5.2,.5,3.8);box(g,3.1,.1,1,'#fffdf3',-5.2,1.05,3.8);box(g,3,1.6,.4,'#2a2d28',-5.2,.8,5.0);for(let j=0;j<3;j++)for(let k=0;k<6;k++)box(g,.3,.25,.25,['#f2efdf','#c93a3a','#4fa3a5'][(j+k)%3],-6.4+k*.48,.5+j*.42,4.75,{shadow:false});person(g,-5.2,4.7,'#4fa3a5',Math.PI,{apron:'#f2efdf'});sign(g,'APOTEK · P3K ₡90',-5.2,1.75,3.3,2.6,.36,'#f2efdf','#111111');hit(R,3,1.4,1.2,-5.2,.7,3.8,'hosp-kit',{dz:1.6});
 lamp(g,0,-1.5,'#111111');lamp(g,-5.6,.6,'#111111');lamp(g,5.2,-2.7,'#111111');}
function buildFood(key,o){const R=shell(key,{name:o.name,f1:o.f1,f2:o.f2,wall:o.wall}),g=R.g,v=o.variant;
 box(g,5,1,.12,'#111111',2.2,2.1,-5.8);sign(g,o.sign,2.2,2.1,-5.72,4.6,.8,'#111111','#fffdf3');box(g,2.8,1.4,.1,'#111111',-5.2,1.85,-5.8);sign(g,'MENU',-5.2,2.35,-5.72,1.4,.3,'#111111','#fffdf3');MENU[v].items.forEach((k,i)=>sign(g,FOOD_ITEMS[k].name.slice(0,15)+' ₡'+FOOD_ITEMS[k].cost,-5.2,2.02-i*.24,-5.72,2.5,.2,'#111111','#f2efdf'));
 if(v==='mart'){for(const x of [-4.2,-1.4,1.4]){box(g,.7,1.5,3.6,'#2a2d28',x,.8,-1.6);for(let j=0;j<4;j++)for(let k=0;k<6;k++)box(g,.5,.22,.4,['#c4533f','#d9a441','#2f8f5b','#2a5fa8','#f2efdf','#e86ab0'][(j+k)%6],x,.35+j*.35,-3.0+k*.55,{shadow:false});}
  box(g,.9,1.9,3,'#9fb8c4',7.1,1,-3.2);for(let j=0;j<5;j++)box(g,.7,.12,2.6,'#e4e6df',6.85,.4+j*.35,-3.2,{shadow:false});box(g,2.6,1,.9,'#111111',4.4,.5,3.1);box(g,2.7,.1,1,'#fffdf3',4.4,1.05,3.1);box(g,.5,.4,.4,'#2a2d28',3.7,1.3,3.1);person(g,4.4,2.2,'#2f6b3a',0,{apron:'#f2efdf'});hit(R,2.8,1.4,1.2,4.4,.7,3.1,'menu:mart',{dz:1.5});sign(g,'KASIR · BELI',4.4,1.8,3.6,2.4,.34,'#fffdf3','#111111');
  person(g,-2.8,-.2,'#c4533f',Math.PI/2);person(g,0,.4,'#5875a6',Math.PI);}
 else{box(g,7.4,1,1.1,'#111111',-.5,.55,-3.2);box(g,7.5,.1,1.2,'#fffdf3',-.5,1.08,-3.2);for(let i=0;i<5;i++){cylinder(g,.05,.05,.55,'#2a2d28',-3+i*1.5,.3,-1.9,6);cylinder(g,.22,.22,.08,'#fffdf3',-3+i*1.5,.62,-1.9,10);}
  box(g,6.6,.1,.4,'#5a4a3a',-.5,1.6,-5.55);for(let i=0;i<14;i++)box(g,.18,.4,.18,['#c4533f','#d9a441','#2f8f5b','#2a5fa8','#e8e2cc'][i%5],-3.4+i*.5,1.85,-5.5,{shadow:false});
  if(v==='kitchen'){box(g,2.4,.9,.9,'#a8aaa0',-2,.45,-4.7);[-2.5,-1.6].forEach(x=>cylinder(g,.22,.22,.3,'#444',x,1.05,-4.7,10));box(g,2.4,.6,1,'#8a8c82',-2,2.2,-4.8);person(g,-2,-4.0,'#ffffff',0,{apron:'#f2efdf'});person(g,1.6,-4.1,'#111111',0,{apron:'#fffdf3'});}
  if(v==='cafe'){box(g,.9,.6,.5,'#c4533f',-1.8,1.4,-3.45);for(let i=0;i<4;i++)cylinder(g,.1,.08,.14,'#f2efdf',-.4+i*.35,1.17,-3.3,8);box(g,2.2,.55,.7,'#9fd0d8',2,1.4,-3.3,{shadow:false});person(g,0,-4.1,'#111111',0,{apron:'#c4533f'});}
  if(v==='pub'){box(g,2.8,1.6,.12,'#111111',4.8,1.9,-5.8);const tv=new THREE.Mesh(new THREE.PlaneGeometry(2.5,1.35),new THREE.MeshBasicMaterial({map:pitchTex()}));tv.position.set(4.8,1.9,-5.72);g.add(tv);hit(R,2.8,1.6,.6,4.8,1.9,-5.5,'tv',{dz:3.2});[['#fffdf3',1],['#111111',1.35],['#fffdf3',1.7]].forEach(([c,x])=>box(g,.28,1.1,.05,c,x-.3,1.6,-5.78,{shadow:false}));cylinder(g,.4,.4,.05,'#2a2d28',-5.2,1.0,-5.75,16).rotation.x=Math.PI/2;person(g,-.5,-4.1,'#2a5fa8',0,{apron:'#111111'});}
  hit(R,7.4,1.5,1.3,-.5,.8,-3.2,'menu:'+v,{dz:1.9});
  [[-5.2,1.2],[-2.4,1.9],[2.4,1.9],[5.2,1.2]].forEach(([x,z],i)=>{table(R,x,z);lamp(g,x,z,'#111111');if(i%2===0)person(g,x-.85,z,['#c4533f','#5875a6'][i/2],Math.PI/2,{sit:true});});}
 lamp(g,-2,-2,'#111111');lamp(g,2,-2,'#111111');plant(g,-7.2,4.4);plant(g,7.2,4.4);}
function boardTex(rows){const c=document.createElement('canvas');c.width=512;c.height=256;const x=c.getContext('2d');x.fillStyle='#101210';x.fillRect(0,0,512,256);x.fillStyle='#fffdf3';x.font='bold 30px monospace';x.fillText('DESTINASI',20,44);x.font='bold 26px monospace';rows.forEach((r,i)=>{x.fillStyle=i%2?'#f2efdf':'#fffdf3';x.fillText(r,20,100+i*46);});const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;return t;}
function buildStation(){const R=shell('station',{name:'CENTRAL STATION',f1:'#cfd0c8',f2:'#c3c5bc',wall:'#aeb4ae'}),g=R.g;
 sign(g,'CENTRAL STATION',0,2.5,-5.72,5,.42,'#111111','#fffdf3');
 box(g,13,1.9,1.9,'#111111',0,1.2,-4.6);box(g,13.02,.18,1.92,'#fffdf3',0,.85,-4.6);for(let i=0;i<8;i++)box(g,1.1,.6,.05,'#9fd0d8',-5.6+i*1.6,1.5,-3.63,{shadow:false});[-4,0,4].forEach(x=>box(g,1.2,1.5,.06,'#2a2d28',x,1.05,-3.62));hit(R,13,2,1.2,0,1.1,-4.4,'train',{dz:3});box(g,15,.05,.25,'#f2c200',0,.04,-2.85,{shadow:false});
 [-1.6,0,1.6].forEach(x=>{box(g,.5,.9,.7,'#2a2d28',x,.5,-1.5);box(g,.5,.08,.7,'#fffdf3',x,.98,-1.5,{shadow:false});});
 box(g,3.2,1,.9,'#111111',-5.2,.55,-1.1);box(g,3.3,.1,1,'#fffdf3',-5.2,1.08,-1.1);box(g,2.6,.7,.06,'#9fd0d8',-5.2,1.5,-1.35,{shadow:false});person(g,-5.2,-2.0,'#fffdf3',0,{pants:'#111111'});sign(g,'LOKET TIKET',-5.2,2.0,-.5,2.6,.36,'#fffdf3','#111111');hit(R,3.2,1.4,1.2,-5.2,.7,-1.1,'ticket',{dz:1.6});
 [3.4,4.6,5.8].forEach(x=>{box(g,.8,1.5,.6,'#111111',x,.8,.2);box(g,.55,.4,.05,'#fffdf3',x,1.2,.52,{shadow:false});hit(R,.9,1.6,.8,x,.8,.2,'ticket',{dz:1.7});});sign(g,'MESIN TIKET',4.6,1.95,.8,2.4,.34,'#111111','#fffdf3');
 box(g,3.2,1.7,.16,'#111111',-1,1.6,1.6);const bd=new THREE.Mesh(new THREE.PlaneGeometry(3,1.5),new THREE.MeshBasicMaterial({map:boardTex(['NORTHSIDE  PL.1 ₡100','EASTBANK   PL.1 ₡100','CENTRAL    PL.2 ₡100'])}));bd.position.set(-1,1.6,1.7);g.add(bd);cylinder(g,.05,.05,1.6,'#2a2d28',-2.4,.8,1.6,6);cylinder(g,.05,.05,1.6,'#2a2d28',.4,.8,1.6,6);hit(R,3.2,1.8,.6,-1,1.6,1.6,'board',{dz:1.8});
 bench(g,5.6,3.3,2.2);bench(g,2.4,3.6,2.2);person(g,5.2,3.3,'#c4533f',Math.PI,{sit:true});person(g,6.1,3.3,'#5875a6',Math.PI,{sit:true});person(g,2.4,3.6,'#e0d9c7',Math.PI,{sit:true});person(g,-1.6,3.0,'#d9a441',Math.PI*.8);
 box(g,2.6,1,.9,'#111111',-5.4,.55,3.7);box(g,2.7,.1,1,'#fffdf3',-5.4,1.08,3.7);box(g,2.9,.1,1.3,'#c4533f',-5.4,2.0,3.7);[-1,1].forEach(s=>cylinder(g,.04,.04,2,'#2a2d28',-5.4+s*1.35,1,3.2,6));sign(g,'KIOSK',-5.4,1.6,3.25,1.6,.3,'#111111','#fffdf3');person(g,-5.4,4.5,'#4a648b',Math.PI,{apron:'#f2efdf'});hit(R,2.8,1.6,1.4,-5.4,.8,3.7,'kiosk',{dz:1.8});
 [-4,0,4].forEach(x=>lamp(g,x,1,'#111111'));plant(g,7.2,.6);}
function buildRooms(){buildHospital();buildFood('kitchen',{name:'CORNER KITCHEN',sign:'CORNER KITCHEN',variant:'kitchen',f1:'#3a3d36',f2:'#33362f',wall:'#c9b79c'});buildFood('cafe',{name:'HIGH STREET CAFÉ',sign:'HIGH ST CAFÉ',variant:'cafe',f1:'#8a6a4a',f2:'#7a5c3e',wall:'#d8cbb4'});buildFood('pub',{name:'THE AWAY END',sign:'THE AWAY END',variant:'pub',f1:'#2a1f1a',f2:'#33261f',wall:'#5c3a30'});buildFood('mart',{name:'MINIMARKET',sign:'MINIMARKET',variant:'mart',f1:'#e4e6df',f2:'#d6d9d0',wall:'#cfd8c3'});buildFood('warung',{name:'WARUNG DESA',sign:'WARUNG DESA',variant:'warung',f1:'#b79a6c',f2:'#a78a5c',wall:'#d9c9a3'});buildBalai();buildStation();buildThemeRooms();STORE=createStore({THREE,ROOMS,scene,shell,hit,box,sign,person,lamp,plant,toast,getPlayer:()=>player,getCamera:()=>camera,isTop:()=>topView&&isInside,inStore:()=>currentRoom==='store',refreshPickables:()=>{if(currentRoom==='store'&&ROOMS.store)pickables.splice(0,pickables.length,...ROOMS.store.hits);}});STORE.build();}
/* ===== (v31) interior tematik: semua jenis bangunan bisa dimasuki ===== */
const OFFICE_JOB2={'office-cleaner':'cleaner','office-garden':'gardener','office-photo':'photo','office-medic':'medic','office-bus':'bus',barn:'farmer',dairy:'rancher',sheepfold:'shepherd',farmstall:'farmtruck',jobcentre:'courier',police:'police',press:'journalist',works:'builder',garage:'mechanic'};
const ROOM_FOR={police:'police',garage:'garage',works:'works',press:'press',jobcentre:'jobcentre','office-bus':'officejob','office-cleaner':'officejob','office-garden':'officejob','office-medic':'officejob','office-photo':'studio',barn:'barn',dairy:'dairy',sheepfold:'sheepfold',farmstall:'farmstall',farmhouse:'hut',hq:'office',residential:'apt',stadium:'stadiumhall','stadium-ot':'stadiumhall','stadium-maguwo':'stadiumhall',training:'stadiumhall','northside-fc':'stadiumhall','northside-athletic':'stadiumhall','eastbank-united':'stadiumhall','eastbank-rovers':'stadiumhall'};
function buildThemeRooms(){
 const F={
  desk:(g,x,z)=>{box(g,1.8,.1,.9,'#8a6a4a',x,.75,z);box(g,.1,.7,.8,'#5a4a3a',x-.8,.38,z);box(g,.1,.7,.8,'#5a4a3a',x+.8,.38,z);box(g,.6,.4,.06,'#111111',x,1.05,z-.2);box(g,.5,.08,.5,'#2a2d33',x,.45,z+.8);box(g,.5,.5,.08,'#2a2d33',x,.75,z+1.05);},
  shelf:(g,x,z,w=2.4)=>{const cols=['#fffdf3','#e8643c','#5aa8d6','#f2efdf'];box(g,w,2,.5,'#7a5a3a',x,1,z);for(let r=0;r<3;r++)for(let i=0;i<Math.floor(w/.5);i++)box(g,.34,.3,.3,cols[(i+r)%4],x-w/2+.35+i*.5,.45+r*.6,z+.08,{shadow:false});},
  bed:(g,x,z,col)=>{box(g,2,.35,1.1,'#d8d2c2',x,.3,z);box(g,.5,.15,.8,'#ffffff',x-.7,.55,z);box(g,1.3,.12,1.12,col||'#6a8fb0',x+.3,.52,z);},
  sofa:(g,x,z,col,w=2.4)=>{box(g,w,.4,.9,col,x,.3,z);box(g,w,.6,.2,col,x,.7,z-.4);box(g,.2,.5,.9,col,x-w/2+.1,.5,z);box(g,.2,.5,.9,col,x+w/2-.1,.5,z);},
  tv:(g,x,z)=>{box(g,1.6,.5,.5,'#5a4a3a',x,.25,z);box(g,1.4,.8,.06,'#111111',x,.95,z);box(g,1.32,.72,.02,'#2a6fa8',x,.95,z+.04,{shadow:false});},
  kitchen:(g,x,z)=>{box(g,3,.9,.8,'#cfc9b8',x,.45,z);box(g,.9,.04,.6,'#222222',x-.8,.92,z);box(g,.8,1.8,.8,'#e8e8e0',x+2.1,.9,z);},
  wardrobe:(g,x,z)=>box(g,1.4,2,.6,'#8a6a4a',x,1,z),
  counter:(g,x,z,w=3.6)=>{box(g,w,1,.8,'#a8793a',x,.5,z);box(g,.5,.3,.4,'#111111',x+w/2-.6,1.15,z);},
  crates:(g,x,z)=>{box(g,.8,.8,.8,'#a9824f',x,.4,z);box(g,.8,.8,.8,'#b8925c',x+.9,.4,z);box(g,.8,.8,.8,'#a9824f',x+.4,1.15,z);},
  bales:(g,x,z)=>{cylinder(g,.55,.55,.9,'#d9c36a',x,.45,z,12);cylinder(g,.55,.55,.9,'#d9c36a',x+1.2,.45,z+.2,12);},
  car:(g,x,z,col)=>{box(g,2.6,.6,1.2,col,x,.55,z);box(g,1.3,.5,1.1,'#9fc4cf',x-.1,1.1,z);[-.9,.9].forEach(dx=>[-.55,.55].forEach(dz=>cylinder(g,.25,.25,.2,'#1f2125',x+dx,.25,z+dz,10)));},
  cells:(g,x,z)=>{box(g,3,2,.1,'#3a3d36',x,1,z);for(let i=0;i<7;i++)box(g,.06,2,.06,'#9aa0a0',x-1.4+i*.47,1,z+.08);},
  lockers:(g,x,z)=>{for(let i=0;i<4;i++)box(g,.7,2,.5,i%2?'#3a5a8a':'#2f4a70',x+i*.72,1,z);},
  cooler:(g,x,z)=>{box(g,.5,1.4,.5,'#d8e8ee',x,.7,z);box(g,.3,.4,.3,'#5aa8d6',x,1.6,z);},
  light:(g,x,z)=>{box(g,.1,2.2,.6,'#e8e4d4',x,1.1,z);box(g,.5,.5,.5,'#ffffff',x,2.3,z,{shadow:false});}
 };
 const S=(g,t,x,y,z,w,bg,fg)=>sign(g,t,x,y,z,w||3,.34,bg||'#111111',fg||'#fffdf3');
 const room=(key,name,f1,f2,wall,fn)=>{const R=shell(key,{name,f1,f2,wall});fn(R,R.g);return R;};
 const jobDesk=(R,g,x,z,label)=>{F.counter(g,x,z,3.4);S(g,label,x,1.6,z-.46,2.8,'#2a5a3a','#ffffff');hit(R,3.6,1.2,1,x,.6,z,'job-desk',{dz:1.9});};
 const infoBoard=(R,g,x)=>{box(g,1.2,1.4,.12,'#5a4a3a',x,1.5,-5.8);S(g,'INFO RUMAH',x,1.7,-5.72,1.1,'#fffdf3','#111111');hit(R,1.4,1.5,.6,x,1,-5.5,'home-info',{dz:2.5});};
 room('home','RUMAH','#b99a74','#a98a64','#e6dcc8',(R,g)=>{F.bed(g,-5.4,-4,'#6a8fb0');hit(R,2.2,.8,1.3,-5.4,.4,-4,'home-bed',{dz:1.8});F.wardrobe(g,-7.2,-1.6);F.sofa(g,2.8,-3,'#7a5a4a');F.tv(g,2.8,-5.3);hit(R,1.8,1.2,.7,2.8,.7,-5.3,'tv',{dz:3});F.kitchen(g,-3,-5.45);hit(R,.9,1.8,.9,-.9,.9,-5.45,'home-fridge',{dz:1.7});table(R,2.8,1.8);plant(g,-7.2,4.4);plant(g,7.2,4.4);lamp(g,-2,0,'#111111');infoBoard(R,g,6.2);});
 room('apt','APARTEMEN','#a9a8a0','#9b9a92','#d8d4c8',(R,g)=>{F.bed(g,-5.4,-4.2,'#8a6fb0');hit(R,2.2,.8,1.3,-5.4,.4,-4.2,'home-bed',{dz:1.8});F.sofa(g,2.8,-3.4,'#4a6a8a');F.tv(g,2.8,-5.3);hit(R,1.8,1.2,.7,2.8,.7,-5.3,'tv',{dz:3});F.kitchen(g,-2.4,-5.45);hit(R,.9,1.8,.9,-.3,.9,-5.45,'home-fridge',{dz:1.7});plant(g,7,4.4);lamp(g,0,0,'#111111');infoBoard(R,g,6.2);box(g,1.6,1.8,.12,'#9fc4cf',-3,1.4,-5.82);});
 room('hut','RUMAH DESA','#a98a5c','#99794c','#d9c9a3',(R,g)=>{F.bed(g,-5.4,-4,'#c76f51');hit(R,2.2,.8,1.3,-5.4,.4,-4,'home-bed',{dz:1.8});F.kitchen(g,-2.4,-5.45);hit(R,.9,1.8,.9,-.3,.9,-5.45,'home-fridge',{dz:1.7});F.crates(g,5.4,-4.6);table(R,2.4,1.2);plant(g,-7.2,4.4);lamp(g,2,-2,'#111111');infoBoard(R,g,6.6);});
 room('shop','TOKO','#d4d6cc','#c6c9bf','#cfd8c3',(R,g)=>{F.shelf(g,-4.6,-5.5,3);hit(R,3,2,.8,-4.6,1,-5.5,'shop-shelf',{dz:2});F.shelf(g,0,-5.5,3);hit(R,3,2,.8,0,1,-5.5,'shop-shelf',{dz:2});F.shelf(g,4.6,-5.5,3);hit(R,3,2,.8,4.6,1,-5.5,'shop-shelf',{dz:2});F.shelf(g,-7.6,-1,2.6);hit(R,.8,2,2.6,-7.6,1,-1,'shop-shelf',{dz:1.5,dx:1.6});F.counter(g,3.8,1.6,3.6);hit(R,3.8,1.2,1,3.8,.6,1.6,'shop-cashier',{dz:1.8});person(g,3.8,.6,'#c76f51',0,{apron:'#f2efdf'});S(g,'TOKO',0,2.5,-5.72,3,.4,'#2a5a3a','#ffffff');plant(g,-7.2,4.4);lamp(g,-2,0,'#111111');lamp(g,2,0,'#111111');});
 room('office','KANTOR','#c9ccd4','#bcc0c9','#dfe1e6',(R,g)=>{[[-4.8,-3.2],[-1.4,-3.2],[2,-3.2],[5.4,-3.2]].forEach(([x,z],i)=>{F.desk(g,x,z);hit(R,1.9,1,1,x,.6,z,'office-desk',{dz:2.2});person(g,x,z+.9,['#5d8c83','#c76f51','#d9a441','#6a8fb0'][i],Math.PI,{sit:true});});F.cooler(g,-7.2,-5);F.shelf(g,5,-5.6,3.2);table(R,-2,2.4);plant(g,7.2,4.4);lamp(g,0,0,'#111111');S(g,'KANTOR',0,2.5,-5.72,3,.4,'#111111','#fffdf3');});
 room('police','CITY POLICE','#b9bcc4','#aeb2bb','#9fb0c8',(R,g)=>{jobDesk(R,g,-3,-4.4,'LAYANAN POLISI');person(g,-3,-5.4,'#2a4a7a',0);F.cells(g,5.2,-5.4);F.lockers(g,-7,-5.4);F.desk(g,5,.6);hit(R,1.9,1,1,5,.6,.6,'room-info',{dz:2.2});F.desk(g,-5.6,1.6);bench(g,0,4,3);S(g,'CITY POLICE',0,2.5,-5.72,4,.4,'#1f3a66','#ffffff');lamp(g,0,-1,'#111111');});
 room('garage','GARAGE','#8a8d90','#7d8084','#a6a9ac',(R,g)=>{F.car(g,-3.6,-2.2,'#c93a3a');box(g,3.2,.12,1.6,'#d9a22a',-3.6,.08,-2.2,{shadow:false});hit(R,3,1.2,1.6,-3.6,.7,-2.2,'room-info',{dz:2.2});F.car(g,3.6,-2.2,'#3a6ac9');box(g,3.2,.12,1.6,'#d9a22a',3.6,.08,-2.2,{shadow:false});hit(R,3,1.2,1.6,3.6,.7,-2.2,'room-info',{dz:2.2});jobDesk(R,g,-4.6,-5.1,'MEJA BENGKEL');F.crates(g,5.6,-5.2);F.shelf(g,0,-5.6,2.6);S(g,'GARAGE',0,2.5,-5.72,3,.4,'#111111','#d9a22a');lamp(g,0,1,'#111111');});
 room('works','WORKS DEPOT','#aaa690','#9c9884','#c7c2aa',(R,g)=>{jobDesk(R,g,-4.2,-4.8,'MEJA PROYEK');F.crates(g,4,-5);F.crates(g,6,-3.4);box(g,3.4,.15,2.2,'#d9902b',3.6,.08,1.8,{shadow:false});F.shelf(g,0,-5.6,2.6);S(g,'WORKS DEPOT',0,2.5,-5.72,4,.4,'#111111','#d9902b');lamp(g,0,0,'#111111');});
 room('press','PRESS OFFICE','#d0cbc0','#c3beb3','#e1dccf',(R,g)=>{jobDesk(R,g,-4.2,-4.8,'REDAKSI');F.desk(g,3.2,-3.2);F.desk(g,6,-3.2);F.shelf(g,0,-5.6,3);F.light(g,-6.8,2.6);table(R,-2,2.6);S(g,'PRESS OFFICE',0,2.5,-5.72,4,.4,'#111111','#fffdf3');plant(g,7.2,4.4);});
 room('jobcentre','JOB CENTRE','#c4cdb8','#b8c2ac','#dfe6d3',(R,g)=>{jobDesk(R,g,-3.6,-4.8,'LOWONGAN KERJA');box(g,3.4,1.4,.1,'#5a4a3a',4,1.9,-5.8);S(g,'PAPAN LOWONGAN',4,2.3,-5.72,3,.3,'#111111','#fffdf3');hit(R,3.4,1.4,.6,4,1.9,-5.5,'room-info',{dz:3});bench(g,-3,3,3);bench(g,3,3,3);plant(g,7.2,4.4);S(g,'JOB CENTRE',0,2.5,-5.72,3.4,.4,'#2a5a3a','#ffffff');});
 room('officejob','KANTOR LAYANAN','#c9c6b9','#bdbaad','#e0ddd0',(R,g)=>{jobDesk(R,g,-3.6,-4.8,'MEJA LAYANAN');F.desk(g,4,-3.4);bench(g,0,3.6,3);F.cooler(g,7,-5);plant(g,-7.2,4.4);S(g,'KANTOR LAYANAN',0,2.5,-5.72,4,.4,'#111111','#fffdf3');});
 room('studio','STUDIO FOTO','#2a2d33','#24272d','#3a3d46',(R,g)=>{box(g,6,2.4,.1,'#e8e2d4',0,1.3,-5.8);F.light(g,-4.6,-4.4);F.light(g,4.6,-4.4);person(g,0,-3.6,'#d9a441',0);jobDesk(R,g,5.2,2.6,'MEJA STUDIO');S(g,'STUDIO FOTO',-4,2.5,-5.72,3.4,.4,'#111111','#fffdf3');F.cooler(g,-7,2);});
 room('barn','LUMBUNG TANI','#b79a6c','#a78a5c','#c8ad7c',(R,g)=>{F.bales(g,-5.4,-4.6);F.bales(g,-2.8,-4.2);F.crates(g,5.4,-4.8);jobDesk(R,g,2.6,.4,'MEJA PETANI');F.shelf(g,-6.8,.6,2.2);S(g,'LUMBUNG TANI',0,2.5,-5.72,4,.4,'#5a3a1a','#ffe9a8');});
 room('dairy','PETERNAKAN SAPI','#d8d2bc','#cac4ae','#e8e3d0',(R,g)=>{jobDesk(R,g,-3.6,-4.8,'MEJA PETERNAK');F.crates(g,4.6,-4.8);F.crates(g,6.4,-3);F.shelf(g,0,-5.6,2.6);S(g,'PETERNAKAN',0,2.5,-5.72,4,.4,'#2a5a3a','#ffffff');});
 room('sheepfold','KANDANG DOMBA','#b79a6c','#a78a5c','#cdb78a',(R,g)=>{F.bales(g,-5.4,-4.6);F.bales(g,5.2,-4.4);jobDesk(R,g,-.6,-4.9,'MEJA GEMBALA');S(g,'KANDANG DOMBA',0,2.5,-5.72,4,.4,'#5a3a1a','#ffe9a8');});
 room('farmstall','PASAR TANI','#cdb78a','#bfa97c','#e4d3a6',(R,g)=>{jobDesk(R,g,-4,-4.8,'KASIR PASAR TANI');F.crates(g,3,-5.1);F.crates(g,5.2,-4.2);F.crates(g,-7,-1);F.shelf(g,0,-5.6,2.6);S(g,'PASAR TANI',0,2.5,-5.72,3.4,.4,'#2a5a3a','#ffffff');});
 room('stadiumhall','STADION','#bfc3c8','#b2b6bc','#9aa7b8',(R,g)=>{box(g,3.6,1.2,.9,'#a8793a',-3.4,.6,-4.8);S(g,'LOKET TIKET',-3.4,1.6,-5.2,2.8,'#c93a3a','#ffffff');hit(R,3.8,1.4,1.1,-3.4,.7,-4.8,'stad-ticket',{dz:1.9});F.shelf(g,3.6,-5.5,3.4);hit(R,3.4,2,.8,3.6,1,-5.5,'shop-shelf',{dz:2});bench(g,-3,3,3);bench(g,3,3,3);S(g,'MASUK STADION',0,2.5,-5.72,4,.4,'#111111','#fffdf3');lamp(g,-6,-1,'#111111');lamp(g,6,-1,'#111111');});
}
function houseNotice(p){const h=p&&p.house;if(!h){openPhone('housing');return;}
 const a=HOUSING.action(h);showNotice(h.kind==='apt'?'🏢':'🏠',h.name,h.addr+' · '+HOUSING.statusLong(h),h.owned?[{label:'TUTUP'}]:[{label:a.label,acid:true,run:()=>{HOUSING.buy(h,{money,setMoney,toast});}},{label:'TUTUP'}]);}
function themeAct(a,x,z){
 const p=enteredFrom,h=p&&p.house;
 if(STORE&&STORE.act(a))return true;
 if(a==='job-desk'){const j=p&&OFFICE_JOB2[p.id];if(j)jobNotice(p,j);else showNotice('🏢',(p&&p.name)||'Kantor',(p&&p.desc)||'Meja layanan.');return true;}
 if(a==='home-info'){houseNotice(p);return true;}
 if(a==='home-bed'){if(h&&h.owned)HOUSING.rest(h,{toast,recoverNeed});else toast('Ini bukan rumahmu. Beli dulu agar bisa istirahat di tempat tidurnya.');return true;}
 if(a==='home-fridge'){if(h&&h.owned){const n=Date.now();if(n<seatCool){toast('Kulkas baru saja dibuka');return true;}seatCool=n+15000;recoverNeed('hunger',12);recoverNeed('thirst',10);toast('Makan dari kulkas · Lapar +12 · Haus +10');}else toast('Kulkas milik penghuni rumah ini');return true;}
 if(a==='office-desk'){const n=Date.now();if(n<seatCool){toast('Kamu baru saja bekerja');return true;}if(needs.energy<10){toast('Energi terlalu rendah');return true;}seatCool=n+30000;spend('energy',8);setMoney(money+40);toast('Lembur singkat di meja kantor · +₡40');return true;}
 if(a==='shop-shelf'){showNotice('🛒',(p&&p.name)||'Toko','Pilih barang untuk dibeli.',[{label:'AIR MINERAL · ₡35',acid:true,run:()=>handleAction('food:water')},{label:'SANDWICH · ₡95',run:()=>handleAction('food:sandwich')},{label:'TUTUP'}]);return true;}
 if(a==='shop-cashier'){const n=Date.now();if(n<seatCool){toast('Kasir sedang melayani');return true;}seatCool=n+20000;recoverNeed('mood',3);toast('Ngobrol dengan kasir · Mood +3');return true;}
 if(a==='stad-ticket'){showNotice('🎟',(p&&p.name)||'Stadion',`Tiket matchday ₡60. Tiketmu: ${tickets}.`,[{label:'BELI TIKET · ₡60',acid:true,run:()=>{if(money<60){toast('Saldo tidak cukup');return;}setMoney(money-60);tickets++;localStorage.setItem('fttr.city.tickets',tickets);recoverNeed('mood',8);toast('Tiket dibeli · Mood +8');}},{label:'LIHAT JADWAL',run:()=>openPhone('football')},{label:'TUTUP'}]);return true;}
 if(a==='room-info'){showNotice('ℹ️',(p&&p.name)||'Ruangan',(p&&p.desc)||'Tidak ada yang perlu dilakukan di sini.');return true;}
 return false;}

function buildBalai(){const R=shell('balai',{name:'BALAI DESA',f1:'#c9b79c',f2:'#b9a78c',wall:'#e8dcc0'}),g=R.g;
 box(g,3.6,1.4,.1,'#5a4a3a',-4,1.9,-5.8);sign(g,'PENGUMUMAN',-4,2.35,-5.72,3,.3,'#111111','#fffdf3');sign(g,'Kerja bakti tiap hari',-4,1.95,-5.72,3,.22,'#f2efdf','#111111');hit(R,3.6,1.4,.6,-4,1.9,-5.5,'balai-info',{dz:3});
 box(g,2.8,.9,1.1,'#a8793a',3.6,.5,-4.4);sign(g,'KERJA BAKTI · +₡40',3.6,1.15,-3.85,2.6,.3,'#2a5a3a','#ffffff');hit(R,2.8,1.2,1.4,3.6,.6,-4.4,'balai-work',{dz:1.9});
 box(g,6,.12,2.2,'#7a5a3a',0,.45,-1.2);[-2.6,2.6].forEach(x=>{box(g,.15,.45,.15,'#5a4a3a',x,.22,-1.9);box(g,.15,.45,.15,'#5a4a3a',x,.22,-.5);});hit(R,6,.9,2.4,0,.5,-1.2,'sit',{dz:2});
 person(g,-1.6,-1.2,'#5d8c83',Math.PI,{sit:true});person(g,1.4,-1.2,'#c76f51',Math.PI,{sit:true});person(g,-6,2,'#d9a441',Math.PI/2);
 table(R,-4,2.4);table(R,4,2.4);plant(g,-7.2,4.4);plant(g,7.2,4.4);lamp(g,-2,-2,'#111111');lamp(g,2,-2,'#111111');}
function enterRoom(key,from){if(!charMode){needChar('masuk bangunan');return;}const R=ROOMS[key];if(!R)return;if(ride){toast('Turun dari kendaraan dulu: selesaikan atau batalkan misi');return;}enteredFrom=from||null;trk('masuk',(from&&from.name)||key);savedPick=[...pickables];isInside=true;document.body.classList.add('in-room');cityGroup.visible=false;Object.values(ROOMS).forEach(r=>{r.g.visible=r===R;});currentRoom=key;groundInterior=R.ground;pickables.splice(0,pickables.length,...R.hits);player.position.set(R.spawn[0],0,R.spawn[1]);destination=null;pendingAct=null;const nm=(from&&from.name)||R.name;$('#interiorHud').hidden=false;$('#interiorName').textContent=nm;$('#districtName').textContent=nm;cameraFollow=true;cameraZoom=1.4;camera.zoom=cameraZoom;cameraTarget?.set(0,0,0);camera.position.set(15,22,15);camera.lookAt(0,0,0);camera.updateProjectionMatrix();$('#cameraFollow')?.classList.add('active');toast('Masuk: '+nm);if(key==='store'&&STORE)STORE.onEnter();}
function exitRoom(silent){if(topView)setTopView(false);if(currentRoom==='store'&&STORE)STORE.onExit();const R=ROOMS[currentRoom];if(R)R.g.visible=false;isInside=false;document.body.classList.remove('in-room');cityGroup.visible=true;pickables.splice(0,pickables.length,...(savedPick||places.map(p=>p.hit)));const p=enteredFrom;if(!silent&&p)player.position.set(p.fx??p.x,0,p.fz??(p.z+(p.d||4)/2+2.5));destination=null;pendingAct=null;currentRoom=null;$('#interiorHud').hidden=true;const x=player.position.x;$('#districtName').textContent=x<-20?'NORTHSIDE':x>20?'EASTBANK':'CENTRAL CITY';cameraZoom=1;camera.zoom=1;cameraTarget?.set(player.position.x,0,player.position.z);cameraFollow=true;camera.updateProjectionMatrix();$('#cameraFollow')?.classList.add('active');if(!silent)toast('Kembali ke jalan');}
function roomAction(a,x,z){
 if(a==='exit'){exitRoom();return;}
 if(themeAct(a,x,z))return;
 if(a==='hosp-check'){handleAction('health:check');return;}if(a==='hosp-ward'){handleAction('health:ward');return;}if(a==='hosp-er'){handleAction('health:emergency');return;}if(a==='hosp-kit'){handleAction('health:kit');return;}
 if(a.startsWith('menu:')){showMenu(a.slice(5));return;}
 if(a==='sit'){const n=Date.now();if(n<seatCool){toast('Kamu baru saja duduk santai');return;}seatCool=n+20000;trk('duduk','');player.position.set(x,0,z+1.0);recoverNeed('mood',5);recoverNeed('energy',6);toast('Duduk santai · Mood +5 · Energy +6');return;}
 if(a==='tv'){openPhone('football');return;}
 if(a==='balai-info'){showNotice('📌','PENGUMUMAN DESA','Kerja bakti tiap hari di balai. Warung desa buka sepanjang hari. Jalan tanah menghubungkan semua desa di utara.');return;}if(a==='balai-work'){villageWork();return;}
 if(a==='train'||a==='ticket'){showNotice('🚆','PLATFORM 1','Kereta siap berangkat. Tarif dibayar dengan uang virtual saat naik.',[{label:'NORTHSIDE · ₡100',acid:true,run:()=>rideTo('north')},{label:'EASTBANK · ₡100',acid:true,run:()=>rideTo('east')}]);return;}
 if(a==='board'){showNotice('▤','DESTINASI','Northside (2 klub) dan Eastbank (2 klub), Peron 1, ₡100. Kereta berangkat saat kamu naik; jadwal dinamis belum tersedia.');return;}
 if(a==='kiosk'){showNotice('🥤','KIOSK STASIUN','Air mineral untuk perjalanan.',[{label:'AIR MINERAL · ₡35',acid:true,run:()=>handleAction('food:water')}]);return;}}

/* ===== WARGA: rig berkerangka (pinggul/bahu berporos) supaya kaki & tangan berayun saat jalan ===== */
/* v100: label nama di atas kepala pemain online (sprite kanvas, selalu menghadap kamera); warna avatar pemain online dari server */
function nameTag(n){const cv=document.createElement('canvas'),g=cv.getContext('2d'),t=String(n||'Warga').slice(0,24);cv.width=256;cv.height=64;g.font='700 30px system-ui,sans-serif';const w=Math.min(248,g.measureText(t).width+28);g.fillStyle='rgba(17,17,17,.72)';g.beginPath();g.roundRect?g.roundRect((256-w)/2,10,w,44,22):g.rect((256-w)/2,10,w,44);g.fill();g.fillStyle='#fffdf3';g.textAlign='center';g.textBaseline='middle';g.fillText(t,128,33);const tx=new THREE.CanvasTexture(cv);tx.colorSpace=THREE.SRGBColorSpace;const s=new THREE.Sprite(new THREE.SpriteMaterial({map:tx,transparent:true,depthWrite:false}));s.scale.set(1.8,.45,1);s.position.y=2.75/CITIZEN_S;s.renderOrder=30;return s;}
let BLOB;
function makeCitizen(o){
  const pick=(v,k)=>typeof v==='string'?material(k,v):v,key=o.key||'cz';
  const cloth=pick(o.shirt,key+'-s'+o.shirt),skin=pick(o.skin,'cz-k'+o.skin),hair=pick(o.hair||'#30251f','cz-h'+(o.hair||'#30251f')),pants=pick(o.pants||'#34372f','cz-p'+(o.pants||'#34372f')),shoes=pick(o.shoes||'#f2efdf','cz-sh'+(o.shoes||'#f2efdf'));
  const g=new THREE.Group(),rig=new THREE.Group();g.add(rig);
  const body=box(rig,.48,.58,.3,cloth,0,.82,0),head=box(rig,.34,.34,.32,skin,0,1.28,0);
  box(rig,.36,.12,.34,hair,0,1.5,-.015,{shadow:false});
  if(o.eyes!==false){box(rig,.08,.055,.025,'#111111',-.075,1.3,.17,{shadow:false});box(rig,.08,.055,.025,'#111111',.075,1.3,.17,{shadow:false});}
  const limb=(x,y,w,h,d,mt)=>{const p=new THREE.Group();p.position.set(x,y,0);rig.add(p);box(p,w,h,d,mt,0,-h/2,0);return p;};
  const armL=limb(-.33,1.04,.14,.44,.16,cloth),armR=limb(.33,1.04,.14,.44,.16,cloth),legL=limb(-.13,.5,.16,.44,.18,pants),legR=limb(.13,.5,.16,.44,.18,pants);
  [legL,legR].forEach(l=>box(l,.18,.1,.25,shoes,0,-.43,.035));
  [armL,armR].forEach(a=>box(a,.15,.1,.17,skin,0,-.42,0,{shadow:false}));
  if(!BLOB)BLOB={geo:new THREE.CircleGeometry(.42,14),mat:new THREE.MeshBasicMaterial({color:'#10240a',transparent:true,opacity:.32,depthWrite:false})};
  const sh=new THREE.Mesh(BLOB.geo,BLOB.mat);sh.rotation.x=-Math.PI/2;sh.position.y=.16;sh.renderOrder=1;g.add(sh);
  g.userData.cz={rig,body,head,armL,armR,legL,legR,blob:sh,phase:Math.random()*6,amp:0,seed:Math.random()*10};
  return g;
}
/* v = kecepatan nyata (unit/detik). v=0 → diam bernapas; makin cepat → ayunan & langkah makin cepat */
function animCitizen(g,dt,v,t){
  const u=g.userData.cz;if(!u||!(dt>=0))return;
  if(u.seated){u.legL.rotation.x=-1.05;u.legR.rotation.x=-1.05;u.armL.rotation.x=-.75;u.armR.rotation.x=-.75;u.rig.position.y=u.seatY;u.rig.rotation.x=.1;u.rig.rotation.z=0;u.amp=0;return;}
  u.amp+=(Math.min(1,v/1)-u.amp)*Math.min(1,dt*12);u.phase+=dt*(5+Math.min(v,4)*2.2);
  const a=u.amp,s=Math.sin(u.phase),sw=a*(.5+.3*Math.min(1,v/3));
  u.legL.rotation.x=s*sw*1.15;u.legR.rotation.x=-s*sw*1.15;u.armL.rotation.x=-s*sw*.9;u.armR.rotation.x=s*sw*.9;
  u.rig.position.y=.08+Math.abs(Math.cos(u.phase))*.05*a;u.rig.rotation.x=.1*a;u.rig.rotation.z=s*.04*a;
  u.rig.scale.y=1+Math.sin(t*2.2+u.seed)*.012*(1-a);u.head.rotation.y=Math.sin(t*.7+u.seed)*.25*(1-a);
}
/* ===== PENANDA TAP: cincin berdenyut + panah di titik tujuan, dan riak saat layar disentuh ===== */
function createTapMarker(){
  tapMarker=new THREE.Group();tapMarker.visible=false;scene.add(tapMarker);
  const mk2=(geo,color,op,ro)=>{const m=new THREE.Mesh(geo,new THREE.MeshBasicMaterial({color,transparent:true,opacity:op,depthTest:false,depthWrite:false,side:THREE.DoubleSide,toneMapped:false}));m.renderOrder=ro;return m;};
  const flatR=m=>{m.rotation.x=-Math.PI/2;return m;};
  const ring=flatR(mk2(new THREE.RingGeometry(.46,.62,28),'#ffcf3f',.95,990)),dot=flatR(mk2(new THREE.CircleGeometry(.17,16),'#ffffff',.95,991)),pulse=flatR(mk2(new THREE.RingGeometry(.42,.52,28),'#ffffff',.8,989)),arrow=mk2(new THREE.ConeGeometry(.26,.55,4),'#ffcf3f',1,993);
  arrow.rotation.x=Math.PI;tapMarker.add(ring,dot,pulse,arrow);
  const burst=flatR(mk2(new THREE.RingGeometry(.4,.55,28),'#ffffff',1,992));burst.visible=false;scene.add(burst);
  tapMarker.userData={ring,dot,pulse,arrow,burst,t:0,b:9,bx:0,bz:0};
}
function tapBurst(x,z){const u=tapMarker?.userData;if(!u)return;u.b=0;u.bx=x;u.bz=z;}
function updateTapMarker(dt){
  const m=tapMarker;if(!m)return;const u=m.userData;u.t+=dt;
  if(destination&&viewMode!=='chase'){m.visible=true;m.position.set(destination.x,.1,destination.z);const k=(u.t%1.1)/1.1;u.pulse.scale.setScalar(.7+k*1.5);u.pulse.material.opacity=.75*(1-k);u.ring.scale.setScalar(1+Math.sin(u.t*7)*.07);u.arrow.position.y=1+Math.abs(Math.sin(u.t*4.5))*.28;}else m.visible=false;
  if(u.b<.45){u.b+=dt;u.burst.visible=true;u.burst.position.set(u.bx,.1,u.bz);const k=Math.min(1,u.b/.45);u.burst.scale.setScalar(.4+k*2.2);u.burst.material.opacity=1-k;}else u.burst.visible=false;
}


function regPlace(o){const hit=new THREE.Mesh(new THREE.BoxGeometry(o.w,(o.H||4)+1,o.d),new THREE.MeshBasicMaterial({transparent:true,opacity:.001,depthWrite:false,visible:false}));hit.position.set(o.x,(o.H||4)/2,o.z);hit.userData.placeId=o.id;cityGroup.add(hit);pickables.push(hit);places.push({hours:'OPEN · ALL DAY',kind:'building',rot0:0,...o,hit});}
function addNPC(x,z,color){const i=botWorkers.length;const npc=makeCitizen({key:'npc'+i,shirt:color,skin:i%2?'#b87d58':'#d5a07b',hair:'#30251f',pants:'#34372f'});npc.scale.setScalar(CITIZEN_S);npc.position.set(x,0,z);npc.userData.phase=i*.7;npc.userData.noMerge=true;npc.rotation.y=i*1.3;cityGroup.add(npc);botWorkers.push(npc);}
let held=null;
function setHeld(kind){
  const u=player?.userData.cz;if(!u)return;if(held){held.parent?.remove(held);held=null;}if(!kind)return;
  const g=new THREE.Group(),b=(w,h,d,c,x,y,z)=>box(g,w,h,d,c,x,y,z,{shadow:false});let host=u.armR,pos=[0,-.4,.12],rx=0;
  if(kind==='camera'){b(.26,.18,.16,'#2a2d28',0,0,0);b(.12,.12,.14,'#6fb4d8',0,0,.14);}
  else if(kind==='broom'){b(.05,1,.05,'#8d6a44',0,.1,0);b(.28,.18,.1,'#c9a23a',0,-.45,.04);rx=-.4;}
  else if(kind==='bag'){host=u.rig;pos=[0,.9,-.27];b(.5,.56,.22,'#ff8a2a',0,0,0);b(.4,.18,.06,'#2a2d28',0,.1,.12);}
  else if(kind==='radio'){b(.11,.22,.07,'#2a2d28',0,0,0);b(.02,.18,.02,'#c0c8d0',.04,.2,0);b(.07,.03,.02,'#e5483b',0,.06,.04);}
  else if(kind==='torch'){b(.07,.28,.07,'#2a2d28',0,0,0);b(.12,.08,.12,mat0('torch-head','#fff2a8'),0,.17,0);rx=-.5;}
  else if(kind==='kit'){b(.32,.22,.14,'#f4f6f8',0,0,0);b(.16,.05,.15,'#e5483b',0,0,0);b(.05,.16,.15,'#e5483b',0,0,0);}
  else if(kind==='clip'){b(.22,.3,.03,'#8d6a44',0,0,0);b(.18,.24,.035,'#ffffff',0,0,.02);}
  else if(kind==='can'){b(.22,.18,.14,'#3a8f5a',0,0,0);b(.04,.04,.28,'#3a8f5a',.12,.08,.1);}
  else if(kind==='toolbox'){b(.32,.16,.14,'#e5483b',0,0,0);b(.16,.04,.04,'#2a2d28',0,.1,0);}
  else if(kind==='hammer'){b(.04,.34,.04,'#8d6a44',0,0,0);b(.16,.08,.08,'#8d98a3',0,.18,0);}
  else if(kind==='tray'){b(.36,.03,.26,'#c9c4b0',0,0,0);b(.08,.1,.08,'#ffffff',-.08,.06,0);rx=-.9;pos=[0,-.3,.22];}
  else if(kind==='bucket'){b(.2,.2,.2,'#6fa3c8',0,0,0);b(.16,.03,.16,'#e0c25a',0,.1,0);}
  else if(kind==='staff'){b(.05,1.5,.05,'#8d6a44',0,.3,0);b(.18,.05,.05,'#8d6a44',.07,1.05,0);}
  else if(kind==='hat'){host=u.head;pos=[0,.18,0];b(.62,.04,.62,'#d9b84a',0,0,0);b(.34,.16,.34,'#d9b84a',0,.1,0);}
  else if(kind==='vest'){host=u.body;pos=[0,0,0];b(.54,.4,.34,'#ff9a1a',0,.08,0);b(.55,.05,.35,'#f4f6f8',0,.0,0);}
  g.rotation.x=rx;g.position.set(pos[0],pos[1],pos[2]);host.add(g);held=g;
}
const mat0=(k,c)=>new THREE.MeshStandardMaterial({color:c,emissive:c,emissiveIntensity:.8});
/* ===== KENDARAAN (misi pekerjaan) ===== */
const RIDE={motor:{speed:5.8,margin:.55,seatY:.71,hide:false},patrol:{speed:6.6,margin:1.05,hide:true},ambulance:{speed:6.4,margin:1.15,hide:true},bus:{speed:5.2,margin:1.4,hide:true},tractor:{speed:4.4,margin:.95,seatY:1.71,hide:false},truck:{speed:6.2,margin:1.3,hide:true}};
/* jalan kaki (m/dtk): luar 4,8 · dalam ruangan 4,0. Lari = 1,5x, lewat tombol "lari" (menetap) atau tahan Shift. Kendaraan memakai RIDE.speed, tidak ikut lari. */
const WALK_OUT=4.8,WALK_IN=4,RUN_X=1.5;let runOn=false,shiftHeld=false;
const walkSpeed=()=>(isInside?WALK_IN:WALK_OUT)*(runOn||shiftHeld?RUN_X:1);
const moveBase=()=>ride?ride.speed:walkSpeed();
let EMI;
function makeVehicleModel(kind){
  const g=new THREE.Group(),wheels=[];
  if(!EMI)EMI={red:new THREE.MeshStandardMaterial({color:'#e5483b',emissive:'#e5483b',emissiveIntensity:.9}),blue:new THREE.MeshStandardMaterial({color:'#2a74d8',emissive:'#2a74d8',emissiveIntensity:.9}),lamp:new THREE.MeshStandardMaterial({color:'#fff6c0',emissive:'#fff2a8',emissiveIntensity:.9})};
  const wheel=(x,y,z,r,w)=>{const m=new THREE.Mesh(new THREE.CylinderGeometry(r,r,w,10),material('veh-tire','#1b1c18'));m.rotation.z=Math.PI/2;m.castShadow=true;const h=new THREE.Group();h.position.set(x,y,z);h.add(m);g.add(h);wheels.push(h);};
  const B=(w,h,d,c,x,y,z)=>box(g,w,h,d,c,x,y,z);
  if(kind==='motor'){wheel(0,.3,.62,.3,.16);wheel(0,.3,-.62,.3,.16);B(.3,.32,1.15,'#d94a3a',0,.62,0);B(.34,.16,.6,'#222',0,.84,-.28);B(.7,.07,.07,'#222',0,1.02,.42);B(.16,.16,.1,EMI.lamp,0,.9,.66);B(.3,.06,.5,'#d94a3a',0,.45,.62);B(.3,.06,.5,'#d94a3a',0,.5,-.7);}
  else if(kind==='patrol'){[[-.78,1],[.78,1],[-.78,-1],[.78,-1]].forEach(([x,z])=>wheel(x,.32,z,.32,.22));B(1.5,.5,3.1,'#f4f6f8',0,.62,0);B(1.54,.14,2.4,'#1e6bd8',0,.58,0);B(1.3,.44,1.5,'#dfe9ee',0,1.08,-.2);B(.45,.14,.3,EMI.red,-.2,1.36,-.2);B(.45,.14,.3,EMI.blue,.2,1.36,-.2);B(1.2,.14,.12,EMI.lamp,0,.72,1.56);}
  else if(kind==='ambulance'){[[-.8,1.1],[.8,1.1],[-.8,-1.1],[.8,-1.1]].forEach(([x,z])=>wheel(x,.34,z,.34,.24));B(1.6,1.1,3.4,'#ffffff',0,.95,0);B(1.62,.16,3.42,'#e5483b',0,.72,0);B(1.4,.4,.06,'#6fb4d8',0,1.25,1.72);[-1,1].forEach(sd=>{B(.05,.5,.16,'#e5483b',sd*.82,1.1,-.4);B(.05,.16,.5,'#e5483b',sd*.82,1.1,-.4);});B(.5,.14,.3,EMI.red,-.25,1.58,.4);B(.5,.14,.3,EMI.blue,.25,1.58,.4);}
  else if(kind==='tractor'){const t=FARM.tractorModel();t.g.position.z=.7;g.add(t.g);t.wheels.forEach(w=>wheels.push(w));}
  else if(kind==='truck'){[[-.85,1.3],[.85,1.3],[-.85,-1.5],[.85,-1.5]].forEach(([x,z])=>wheel(x,.4,z,.4,.26));B(1.8,.9,1.5,'#2a74d8',0,1.1,1.1);B(1.7,.5,.06,'#9fd6ee',0,1.4,1.86);B(1.8,.3,3.4,'#8d98a3',0,.7,-.8);B(1.7,.9,2.9,'#a8793a',0,1.25,-.9);for(let i=0;i<5;i++)B(.5,.4,.5,['#e5483b','#f2a824','#7ac34f'][i%3],-.4+(i%2)*.8,1.9,-1.5+Math.floor(i/2)*.9);}
  else{[[-.9,1.8],[.9,1.8],[-.9,-1.8],[.9,-1.8]].forEach(([x,z])=>wheel(x,.42,z,.42,.26));B(1.9,1.4,5.4,'#ffcf3f',0,1.2,0);B(1.92,.5,4.8,'#3a6f8f',0,1.65,0);B(1.94,.14,5.42,'#e5483b',0,.78,0);B(1.6,.5,.06,'#3a6f8f',0,1.5,2.72);}
  return {g,wheels};
}
function setRide(kind){
  const u=player?.userData.cz;
  if(ride){scene.remove(ride.g);ride=null;if(u){u.seated=false;u.rig.visible=true;}}
  if(kind&&RIDE[kind]&&u){const m=makeVehicleModel(kind);scene.add(m.g);ride={kind,g:m.g,wheels:m.wheels,...RIDE[kind]};m.g.position.set(player.position.x,0,player.position.z);m.g.rotation.y=player.rotation.y;if(ride.hide)u.rig.visible=false;else{u.seated=true;u.seatY=ride.seatY;}toast('Naik '+({motor:'motor',patrol:'mobil patroli',ambulance:'ambulans',bus:'bus',tractor:'traktor',truck:'truk'}[kind]));}
}
function projectToScreen(x,y,z){const v=new THREE.Vector3(x,y,z).project(camera);return {x:(v.x*.5+.5)*innerWidth,y:(-v.y*.5+.5)*innerHeight,behind:v.z>1};}
function jobNotice(p,id){if(!charMode){needChar('kerja');return;}const d=JOBSYS?.def(id);if(!d){openPhone('jobs');return;}showNotice(d.icon,p.name,`${d.desc} Gaji ₡${d.reward}. Terbuka untuk semua warga.`,[{label:'MULAI MISI: '+d.name.toUpperCase(),acid:true,run:()=>JOBSYS.start(id)},{label:'LIHAT SEMUA PEKERJAAN',run:()=>openPhone('jobs')}]);}
function createPlayer(){
  player=makeCitizen({key:'player',shirt:material('citizen-shirt','#fffdf3'),skin:material('citizen-skin','#c98f68'),hair:material('citizen-hair','#29231f'),pants:material('citizen-trousers','#252a25'),shoes:material('citizen-shoes','#f2efdf')});
  scene.add(player);playerBody=player.userData.cz.body;playerHead=player.userData.cz.head;
  ring=new THREE.Mesh(new THREE.RingGeometry(.4,.47,4),new THREE.MeshBasicMaterial({color:'#fffdf3',side:THREE.DoubleSide}));ring.rotation.x=-Math.PI/2;ring.position.y=.16;player.add(ring);
  const arrow=new THREE.Mesh(new THREE.ConeGeometry(.2,.4,4),new THREE.MeshBasicMaterial({color:'#ffcf3f',depthTest:false,transparent:true,opacity:.95}));arrow.rotation.x=Math.PI;arrow.position.y=2.25;arrow.renderOrder=999;player.add(arrow);player.userData.arrow=arrow;ring.visible=viewMode!=='chase';arrow.visible=viewMode!=='chase';
  player.scale.setScalar(CITIZEN_S);{const f=WARPF(-6,5);player.position.set(f.x,0,f.z);}applyProfile();
}
/* Coba kaos: dimuat saat kota dibuka supaya kaos pilihan (termasuk yang dipilih di toko) langsung terpasang */
let tryonP=null;
const loadTryOn=()=>tryonP||(tryonP=import('./city-tryon.js?v=2').then(m=>TRYON=m.createTryOn({THREE,getPlayer:()=>player,getCamera:()=>camera,toast})).catch(e=>{tryonP=null;throw e;}));
const syncKaos=()=>loadTryOn().then(t=>t.sync()).catch(e=>console.warn('kaos',e));
/* ===== FVCKTHERULES GAME v38 PLAYER AVATAR =====
   Reuse the exact player.glb used by the store game. Keep the existing city
   controller, shadow, selection ring, interaction rig and fallback avatar. */
async function loadGameV38Avatar(){
  const p=player;if(!p)return;
  try{
    /* model dioptimasi (0,96 MB, meshopt + kuantisasi + WebP) disimpan di city sendiri; perlu dekoder meshopt */
    const [{GLTFLoader},{MeshoptDecoder}]=await Promise.all([import('https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/loaders/GLTFLoader.js'),import('https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/libs/meshopt_decoder.module.js')]);
    const ldr=new GLTFLoader();ldr.setMeshoptDecoder(MeshoptDecoder);
    const gltf=await ldr.loadAsync('assets/player.glb?v=39');
    if(player!==p)return;
    const root=gltf.scene;
    root.traverse(o=>{if(!o.isMesh)return;o.castShadow=true;o.receiveShadow=true;o.frustumCulled=false;});
    const bounds=new THREE.Box3().setFromObject(root),size=bounds.getSize(new THREE.Vector3());
    if(!Number.isFinite(size.y)||size.y<.2)throw new Error('Ukuran player.glb tidak valid');
    const avatar=new THREE.Group();
    const targetLocalHeight=1.8/CITIZEN_S;
    /* jangkar cetakan kaos, ikut tulang dada; angka sama dengan wrapGLB di game.js toko. Dihitung sebelum root diskalakan. */
    let kaos=null;const tee=root.getObjectByName('Tee'),chest=root.getObjectByName('Chest');
    if(tee?.material&&chest){root.updateMatrixWorld(true);const anchor=new THREE.Group();anchor.matrixAutoUpdate=false;
      anchor.matrix.copy(chest.matrixWorld).invert().multiply(new THREE.Matrix4().compose(new THREE.Vector3(0,1.22,-.0055),new THREE.Quaternion().setFromEuler(new THREE.Euler(-.024,0,0)),new THREE.Vector3(1.114,1,.775)));
      chest.add(anchor);kaos={anchor,mat:tee.material,chestR:.1625,printTopY:.16};}
    const scale=targetLocalHeight/size.y;
    root.scale.setScalar(scale);
    root.position.y=-bounds.min.y*scale;
    avatar.add(root);p.add(avatar);
    const u=p.userData.cz;
    if(u?.rig)u.rig.traverse(o=>{if(o.isMesh)o.visible=false;});
    const walk=THREE.AnimationClip.findByName(gltf.animations,'Walk');
    const idle=THREE.AnimationClip.findByName(gltf.animations,'Idle');
    if(!walk||!idle)throw new Error('Animasi Walk/Idle tidak ditemukan di player.glb');
    const mixer=new THREE.AnimationMixer(root),walkAction=mixer.clipAction(walk),idleAction=mixer.clipAction(idle);
    walkAction.play();idleAction.play();walkAction.setEffectiveWeight(0);idleAction.setEffectiveWeight(1);
    p.userData.frlsAvatar={root,mixer,walkAction,idleAction,walkDuration:walk.duration,idleDuration:idle.duration,blend:0,clock:0,kaos};
    TRYON?.refresh();
  }catch(e){console.warn('FVCKTHERULES Game v38 avatar gagal dimuat; memakai karakter cadangan City.',e);}
}
/* v101: pemain online memakai model 3D yang sama dengan pemain sendiri (player.glb, satu kali muat, di-clone per pemain + animasi Walk/Idle sendiri).
   Model kotak (makeCitizen) tetap jadi cadangan sampai model termuat / kalau gagal. Maks 16 model 3D sekaligus (HP kentang). */
let RGLB=null;
function remoteGLBSrc(){return RGLB||(RGLB=(async()=>{const [{GLTFLoader},{MeshoptDecoder},SU]=await Promise.all([import('https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/loaders/GLTFLoader.js'),import('https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/libs/meshopt_decoder.module.js'),import('https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/utils/SkeletonUtils.js')]);
  const ldr=new GLTFLoader();ldr.setMeshoptDecoder(MeshoptDecoder);const gltf=await ldr.loadAsync('assets/player.glb?v=39');return {gltf,clone:SU.clone};})().catch(e=>{console.warn('model pemain online gagal',e);RGLB=null;throw e;}));}
function remoteGLB(g,shirt){let n=0;remoteAvatars.forEach(x=>{if(x.userData.frlsAvatar||x.userData.glbWait)n++;});if(n>=16)return;g.userData.glbWait=true;
  remoteGLBSrc().then(({gltf,clone})=>{g.userData.glbWait=false;if(!g.parent)return;
    const root=clone(gltf.scene);root.traverse(o=>{if(!o.isMesh)return;o.castShadow=true;o.frustumCulled=false;});
    const tee=root.getObjectByName('Tee');if(tee&&shirt)tee.traverse(o=>{if(o.isMesh&&o.material){o.material=o.material.clone();if(o.material.color)o.material.color.set(shirt);}});
    const bounds=new THREE.Box3().setFromObject(root),size=bounds.getSize(new THREE.Vector3());if(!(size.y>.2))return;
    const sc=(1.8/CITIZEN_S)/size.y;root.scale.setScalar(sc);root.position.y=-bounds.min.y*sc;const av=new THREE.Group();av.add(root);g.add(av);
    const u=g.userData.cz;if(u?.rig)u.rig.traverse(o=>{if(o.isMesh)o.visible=false;});
    const walk=THREE.AnimationClip.findByName(gltf.animations,'Walk'),idle=THREE.AnimationClip.findByName(gltf.animations,'Idle');
    const mixer=new THREE.AnimationMixer(root),wa=walk&&mixer.clipAction(walk),ia=idle&&mixer.clipAction(idle);if(wa){wa.play();wa.setEffectiveWeight(0);}if(ia){ia.play();ia.setEffectiveWeight(1);}
    g.userData.frlsAvatar={root,mixer,wa,ia,wd:walk?walk.duration:1,id:idle?idle.duration:1,blend:0,clock:Math.random()*3,ph:0};
  }).catch(()=>{g.userData.glbWait=false;});}
function updRemoteGLB(g,dt,v){const a=g.userData.frlsAvatar;if(!a||!(dt>0))return;const mov=v>.3;a.blend+=((mov?1:0)-a.blend)*Math.min(1,dt*9);a.clock+=dt;if(mov)a.ph+=dt*2.2*Math.min(v,3.2);
  if(a.wa){a.wa.time=(((a.ph/(Math.PI*2))%1)+1)%1*a.wd;a.wa.setEffectiveWeight(a.blend);}if(a.ia){a.ia.time=a.clock%a.id;a.ia.setEffectiveWeight(1-a.blend);}a.mixer.update(0);}
function updateGameV38Avatar(dt,speed){
  const a=player?.userData?.frlsAvatar;if(!a)return;
  const mov=speed>.4;a.blend+=((mov?1:0)-a.blend)*Math.min(1,dt*9);if(!mov&&a.blend<.002)a.blend=0;
  a.clock+=dt;if(!(Math.hypot(pvx,pvz)>.02))walkPh+=mov?dt*2.2*speed:0;
  a.walkAction.time=(((walkPh/(Math.PI*2))%1)+1)%1*a.walkDuration;
  a.idleAction.time=a.clock%a.idleDuration;
  a.walkAction.setEffectiveWeight(a.blend);
  a.idleAction.setEffectiveWeight(1-a.blend);
  a.mixer.update(0);
}
function setMoney(v){money=Math.max(0,v);moneyEl.textContent=money.toLocaleString('id-ID');localStorage.setItem('fttr.city.money',String(money));}
function toast(message){const el=$('#toast');el.textContent=message;el.classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.classList.remove('show'),2400);}
function saveNeeds(){localStorage.setItem('fttr.city.needs',JSON.stringify(needs));}
function updateNeedsUI(){for(const [key,label] of [['hunger','Hunger'],['thirst','Thirst'],['health','Health'],['energy','Energy'],['mood','Mood']]){const value=Math.round(needs[key]);const bar=$(`#${key}Bar`),val=$(`#${key}Val`);if(bar)bar.style.width=value+'%';if(val)val.textContent=value;bar?.closest('.need')?.classList.toggle('low',value<25);}const mood=$('#needMood');if(mood)mood.textContent=needs.health<35?'NEED MEDIC':needs.hunger<20?'HUNGRY':needs.thirst<20?'THIRSTY':needs.energy<20?'TIRED':'FIT';}
function recoverNeed(key,value){needs[key]=Math.min(100,needs[key]+value);saveNeeds();updateNeedsUI();}
function needsSummary(){return `<div class="needs-inline">${[['Hunger','hunger'],['Thirst','thirst'],['Health','health'],['Energy','energy'],['Mood','mood']].map(([n,k])=>`<div><small>${n}</small><b>${Math.round(needs[k])}/100</b></div>`).join('')}</div>`;}

function showNotice(icon,title,text,actions=[]){$('#noticeIcon').textContent=icon;$('#noticeTitle').textContent=title;$('#noticeText').textContent=text;$('#noticeActions').innerHTML='';actions.forEach(a=>{const b=document.createElement('button');b.className='solid-btn '+(a.acid?'acid':'');b.textContent=a.label;b.onclick=()=>{if(a.run)a.run();$('#noticeModal').hidden=true;};$('#noticeActions').appendChild(b);});$('#noticeModal').hidden=false;}
function openPlace(p){if(p.house&&HOUSING){openHouse(p);return;}selectedPlace=p;$('#placeEnter').hidden=false;{const pb=$('#placeBuy');if(pb)pb.hidden=true;}$('#placeCard').hidden=false;$('#placeGlyph').textContent=p.glyph;$('#placeGlyph').style.fontSize=String(p.glyph).length>8?'12px':'';$('#placeTag').textContent=p.tag;$('#placeType').textContent=p.type;$('#placeName').textContent=p.name;$('#placeDesc').textContent=p.desc;$('#placeHours').textContent=p.hours;$('#placeDistance').textContent=`⌖ ${Math.round(Math.hypot(player.position.x-p.x,player.position.z-p.z)*18)} m`;$('#placeEnter').innerHTML=(p.id==='fttr'?'MASUK STORE':p.id==='hq'?'CEK PESANAN':p.id==='jnt'?'CEK RESI':p.id==='vendor'?'LIHAT PRODUKSI':'MASUK LOKASI')+' <span>↗</span>';$('#placeArt').style.background=p.id==='fttr'?'#111111':String(p.id).startsWith('stadium')?'#536d4d':p.id==='billboard'?'#b5a895':'#34382f';}
function closePlace(){selectedPlace=null;$('#placeCard').hidden=true;}
function openHouse(p){const h=p.house;selectedPlace=p;$('#placeCard').hidden=false;$('#placeGlyph').textContent=h.kind==='apt'?'🏢':'🏠';$('#placeTag').textContent='HUNIAN';$('#placeType').textContent=h.type;$('#placeName').textContent=h.name;$('#placeDesc').textContent=h.addr+' · '+HOUSING.statusLong(h);$('#placeHours').textContent=HOUSING.statusShort(h);$('#placeDistance').textContent=`⌖ ${Math.round(Math.hypot(player.position.x-p.x,player.position.z-p.z)*18)} m`;
 const b=$('#placeEnter');b.hidden=false;b.innerHTML='MASUK <span>↗</span>';let bb=$('#placeBuy');if(!bb){bb=b.cloneNode(true);bb.id='placeBuy';b.after(bb);bb.addEventListener('click',()=>{const q=selectedPlace;if(q&&q.house){HOUSING.act(q.house,{money,setMoney,toast,recoverNeed});openHouse(q);}});}
 const a=HOUSING.action(h);bb.hidden=false;bb.innerHTML=a.label+' <span>↗</span>';$('#placeArt').style.background=h.owned?'#2f5d3a':h.res===0?'#3a4e63':'#34382f';}
function houseAct(p){const r=HOUSING.act(p.house,{money,setMoney,toast,recoverNeed});openHouse(p);return r;}
const spend=(k,v)=>{needs[k]=Math.max(0,needs[k]-v);saveNeeds();updateNeedsUI();};
function villageWork(){if(!charMode){needChar('kerja bakti');return;}if(needs.energy<15){toast('Energi kurang untuk kerja bakti');return;}spend('energy',12);setMoney(money+40);recoverNeed('mood',6);toast('Kerja bakti selesai · +₡40');}
let fishing=false;function goFish(){if(fishing){toast('Pancingmu masih di air');return;}if(needs.energy<8){toast('Energi terlalu rendah');return;}fishing=true;toast('Melempar pancing…');setTimeout(()=>{fishing=false;spend('energy',4);if(Math.random()<.72){const g=15+Math.floor(Math.random()*40);setMoney(money+g);recoverNeed('mood',5);showNotice('🐟','IKAN DAPAT!','Hasil tangkapan dijual ke pengepul: +₡'+g);}else toast('Belum ada ikan yang makan umpan');},8000);}
let actx=null;function voice(kind){try{actx=actx||new (window.AudioContext||window.webkitAudioContext)();const o=actx.createOscillator(),g=actx.createGain(),t=actx.currentTime;o.type=kind==='cow'?'sawtooth':'square';o.frequency.setValueAtTime(kind==='cow'?150:420,t);o.frequency.linearRampToValueAtTime(kind==='cow'?105:340,t+.55);g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(.08,t+.05);g.gain.exponentialRampToValueAtTime(.0001,t+.6);o.connect(g).connect(actx.destination);o.start(t);o.stop(t+.65);}catch{}}
function petAnimal(a,obj){const w=new THREE.Vector3();obj.getWorldPosition(w);if(Math.hypot(player.position.x-w.x,player.position.z-w.z)>8){destination=new THREE.Vector3(w.x,0,w.z+2);tapBurst(destination.x,destination.z);toast('Dekati '+(a.kind==='cow'?'sapi':'domba')+' dulu');return;}if(Date.now()<(a.cd||0)){toast('Hewan sedang makan');return;}a.cd=Date.now()+12000;voice(a.kind);recoverNeed('mood',4);toast((a.kind==='cow'?'Moo!':'Mbee!')+' · Mood +4');}

/* ===== v54 STADION: masuk = ke TRIBUN (duduk, lihat lapangan, geser layar untuk menoleh) atau ke LAPANGAN (jalan bebas di rumput).
   Dulu semua stadion membuka ruangan 'stadiumhall' yang mirip rumah. Posisi tribun dicari dengan raycast ke model stadion. ===== */
const STAD_IDS=['stadium','stadium-ot','stadium-maguwo','northside-fc','northside-athletic','eastbank-united','eastbank-rovers','training'];
let STAD=null,stadHud=null;
const STAD_BIG={stadium:[11,6.8],'stadium-ot':[10,6.2],'stadium-maguwo':[10.5,6.7]};
function stadGeo(p){const big=STAD_BIG[p.id],V=THREE.Vector3;
  if(big){const c=p.hit?p.hit.getWorldPosition(new V()):new V(p.x,0,p.z);return {hx:big[0],hz:big[1],big:true,toW:(x,y,z)=>new V(c.x+x,y,c.z+z),toL:(x,z)=>({x:x-c.x,z:z-c.z}),dOut:16};}
  const g=p.group;g.updateMatrixWorld(true);const inv=g.matrixWorld.clone().invert();
  return {hx:Math.max(1.5,(p.w-2.2)/2),hz:Math.max(1.2,(p.d-2.2)/2),big:false,toW:(x,y,z)=>g.localToWorld(new V(x,y,z)),toL:(x,z)=>{const v=new V(x,0,z).applyMatrix4(inv);return {x:v.x,z:v.z};},dOut:p.d/2+.6};}
function stadIn(x,z,m){const l=STAD.geo.toL(x,z),e=STAD.geo.big?1.2:.2;return Math.abs(l.x)<STAD.geo.hx+e-m&&Math.abs(l.z)<STAD.geo.hz+e-m;}
function stadSeat(geo){const rc=new THREE.Raycaster(),objs=[cityGroup];rc.camera=camera;let best=null;
  for(let d=geo.hz+.6;d<geo.hz+geo.dOut;d+=.5){const o=geo.toW(0,40,-d);rc.set(o,new THREE.Vector3(0,-1,0));rc.far=60;const h=rc.intersectObjects(objs,true).find(q=>q.object.visible!==false||q.object.userData.__mSig);if(!h)continue;const y=h.point.y;
    if(y>(geo.big?3.6:1.4)&&y<(geo.big?7.6:3.4)){best={d:d+(geo.big?.8:.2),y};break;}}
  if(!best)best={d:geo.hz+(geo.big?4.5:1.2),y:geo.big?4.6:1.8};
  return {pos:geo.toW(0,best.y+(geo.big?1.6:1.25),-best.d),look:geo.toW(0,0,0)};}
function stadiumMenu(p){showNotice('🏟',p.name,'Mau masuk ke mana? Tribun: duduk menonton dari kursi penonton. Lapangan: jalan-jalan di rumput stadion.',[
  {label:'MASUK TRIBUN',acid:true,run:()=>enterStadium(p,'tribun')},{label:'MASUK LAPANGAN',acid:true,run:()=>enterStadium(p,'pitch')},
  {label:'BELI TIKET · ₡60',run:()=>{if(money<60){toast('Saldo tidak cukup');return;}setMoney(money-60);tickets++;localStorage.setItem('fttr.city.tickets',tickets);recoverNeed('mood',8);toast('Tiket dibeli · Mood +8');}},
  {label:'KERJA DI STADION',run:()=>JOBSYS?.start(p.id==='stadium-maguwo'?'security':'stadium')}]);}
function stadHudShow(){if(!stadHud){stadHud=document.createElement('div');stadHud.id='stadHud';stadHud.style.cssText='position:fixed;left:50%;transform:translateX(-50%);bottom:calc(env(safe-area-inset-bottom,0px) + 18px);z-index:40;display:flex;gap:8px;align-items:center;background:rgba(17,17,17,.82);padding:8px;border-radius:999px;font:800 12px system-ui';document.body.appendChild(stadHud);}
  const bt=(t,f,acid)=>{const b=document.createElement('button');b.textContent=t;b.style.cssText='border:2px solid #111;border-radius:999px;padding:10px 14px;font:800 12px system-ui;letter-spacing:.04em;background:'+(acid?'#e8ff3c':'#fffdf3')+';color:#111';b.onclick=f;return b;};
  stadHud.innerHTML='';const nm=document.createElement('span');nm.style.cssText='color:#fffdf3;padding:0 6px;max-width:34vw;overflow:hidden;text-overflow:ellipsis;white-space:nowrap';nm.textContent=STAD.p.name;
  stadHud.append(nm,STAD.mode==='tribun'?bt('KE LAPANGAN',()=>enterStadium(STAD.p,'pitch'),true):bt('KE TRIBUN',()=>enterStadium(STAD.p,'tribun'),true),bt('KELUAR',()=>exitStadium()));stadHud.hidden=false;document.body.classList.add('in-stadium');}
function enterStadium(p,mode){if(!charMode){needChar('masuk stadion');return;}if(ride){toast('Turun dari kendaraan dulu');return;}trk('stadion',(p&&p.name)||'');$('#noticeModal').hidden=true;
  const geo=STAD&&STAD.p===p?STAD.geo:stadGeo(p),prevView=STAD?STAD.prevView:viewMode;STAD={p,mode,geo,prevView};destination=null;pvx=pvz=0;
  if(mode==='pitch'){window.FTTRLock=false;const w=geo.toW(0,0,geo.hz*.55);player.position.set(w.x,0,w.z);player.visible=true;const c=geo.toW(0,0,0);player.rotation.y=Math.atan2(c.x-w.x,c.z-w.z);if(viewMode==='chase'){_vy=_ty=player.rotation.y+Math.PI;_vp=_tp=VIEWS.chase.p;}camInit=false;if(cameraTarget)cameraTarget.set(w.x,0,w.z);toast('Di lapangan '+p.name+' · jalan bebas di rumput');}
  else{STAD.seat=stadSeat(geo);window.FTTRLock=true;if(viewMode!=='chase')setViewMode('chase',false);const d=STAD.seat.look.clone().sub(STAD.seat.pos);_vy=_ty=Math.atan2(-d.x,-d.z);_vp=_tp=0;STAD.vp0=0;const q=geo.toW(0,0,geo.hz+.4);player.position.set(q.x,0,q.z);toast('Duduk di tribun · geser layar untuk menoleh');}
  stadHudShow();}
function exitStadium(){if(!STAD)return;const p=STAD.p,pv=STAD.prevView;STAD=null;window.FTTRLock=false;if(stadHud)stadHud.hidden=true;document.body.classList.remove('in-stadium');player.visible=true;
  const fx=p.fx!=null?p.fx:p.x,fz=p.fz!=null?p.fz:p.z+p.d/2+1.5;FTTRCity.teleportSafe(fx,fz);if(pv&&pv!==viewMode)setViewMode(pv,false);toast('Keluar dari '+p.name);}
function stadCamHook(cam){if(!STAD||STAD.mode!=='tribun'||!STAD.seat||!cam.isPerspectiveCamera)return false;if(player)player.visible=false;const s=STAD.seat.pos,dn=Math.max(-.5,Math.min(.95,.32+(_vp-STAD.vp0)*.8)),cp=Math.cos(dn);
  cam.position.copy(s);cam.lookAt(s.x-Math.sin(_vy)*cp,s.y-Math.sin(dn),s.z-Math.cos(_vy)*cp);cam.updateMatrixWorld();return true;}
function enterPlace(){if(!selectedPlace)return;const p=selectedPlace;if(p.house){closePlace();enterRoom(p.house.room,p);return;}closePlace();if(STAD_IDS.includes(p.id)){stadiumMenu(p);return;}if(p.room){enterRoom(p.room,p);return;}
  const RM={hospital:'hospital',cafe:'kitchen',cafe2:'cafe',pub:'pub',market:'mart','northside-market':'mart','eastbank-market':'mart',station:'station'};if(RM[p.id]){enterRoom(RM[p.id],p);return;}if(ROOM_FOR[p.id]){enterRoom(ROOM_FOR[p.id],p);return;}
  if(p.id.startsWith('warung-')){enterRoom('warung',p);return;}
  if(p.id.startsWith('balai-')){enterRoom('balai',p);return;}
  if(p.id.startsWith('dock-')){showNotice('⚓',p.name,'Dermaga kayu di tepi danau. Perahu layar bergoyang pelan.',[{label:'MANCING · 8 DETIK',acid:true,run:()=>goFish()},{label:'BERLAYAR SANTAI · ₡30',run:()=>{if(money<30){toast('Saldo tidak cukup');return;}if(needs.energy<8){toast('Energi terlalu rendah');return;}setMoney(money-30);spend('energy',6);spend('hunger',3);recoverNeed('mood',12);toast('Berlayar santai · Mood +12');}}]);return;}
  if(p.id==='hq'||p.id==='jnt'||p.id==='vendor'){PROG&&PROG.open(p.id);return;}
  const OFFICE_JOB={'office-cleaner':'cleaner','office-garden':'gardener','office-photo':'photo','office-medic':'medic','office-bus':'bus',barn:'farmer',dairy:'rancher',sheepfold:'shepherd',farmstall:'farmtruck'};if(OFFICE_JOB[p.id]){jobNotice(p,OFFICE_JOB[p.id]);return;}if(p.id==='farmhouse'){showNotice('🏡',p.name,p.desc);return;}if(p.id==='jobcentre'){jobNotice(p,'courier');return;}if(p.id==='police'){jobNotice(p,'police');return;}
  if(p.id==='residential'){openPhone('housing');return;}
  if(p.id==='training'){showNotice('⚽','TRAINING GROUND','Lapangan latihan klub. Latihan pemain dan akademi masuk tahap berikutnya.',[{label:'LIHAT FOOTBALL',acid:true,run:()=>openPhone('football')}]);return;}
  if(['stadium','stadium-ot','stadium-maguwo','northside-fc','northside-athletic','eastbank-united','eastbank-rovers'].includes(p.id)){showNotice('🎟',p.name,`Tiket matchday ₡60. Tiketmu: ${tickets}. Tiket dan jadwal masih tersimpan lokal.`,[{label:'BELI TIKET · ₡60',acid:true,run:()=>{if(money<60){toast('Saldo tidak cukup');return;}setMoney(money-60);tickets++;localStorage.setItem('fttr.city.tickets',tickets);recoverNeed('mood',8);toast('Tiket dibeli · Mood +8');}},{label:'KERJA DI STADION',run:()=>JOBSYS?.start(p.id==='stadium-maguwo'?'security':'stadium')},{label:'LIHAT JADWAL',run:()=>openPhone('football')}]);return;}if(p.id==='hospital'){openPhone('health');return;}if(['cafe','cafe2','market','northside-market','eastbank-market'].includes(p.id)){openPhone('food');return;}if(['press','works','garage'].includes(p.id)){jobNotice(p,{press:'journalist',works:'builder',garage:'mechanic'}[p.id]);return;}if(p.id==='fttr'){enterStore();return;}if(p.id==='station'){openPhone('travel');return;}if(p.id==='cafe'){openPhone('food');return;}if(p.id==='stadium'){openPhone('football');return;}if(p.id==='billboard'){showNotice('▤','CENTRAL BILLBOARD','Slot iklan ini sengaja dibiarkan kosong dalam prototype. Nantinya slot dapat dipesan brand, sponsor event, atau kampanye FVCKTHERULES.');return;}if(p.id==='police'){showNotice('✚','CITY POLICE','Pos layanan polisi. Sistem patroli, pengamanan derby, laporan insiden, dan roleplay petugas direncanakan untuk versi multiplayer.');return;}if(p.id==='busstop'){openPhone('travel');return;}if(p.id==='pub'){showNotice('⚑','THE AWAY END','Tempat berkumpul supporter, menyusun perjalanan tandang, dan membaca berita klub. Fitur grup supporter akan ditambahkan di tahap berikutnya.');return;}showNotice('↗',p.name,p.desc);}
function enterStore(){trk('toko_game','');import('./city-store-embed.js?v=3').then(m=>m.openGameStore({toast,onClose:syncKaos})).catch(e=>{console.warn(e);toast('Toko belum bisa dibuka');});}
function exitStore(){exitRoom();}
function resize(){if(!renderer||!camera||renderer.xr?.isPresenting)return;const w=innerWidth,h=innerHeight;const dpr=window.devicePixelRatio||1;
  /* semi-pixel: tiap piksel render = blok 2px layar (1,5px di layar standar), lalu dibesarkan tanpa blur (image-rendering:pixelated) */
  const block=dpr>=1.5?2:1.5,pr=(gfxMode==='pixel'?Math.max(.5,Math.min(1.5,dpr/block)):Math.min(dpr,1.75))*gfxScale;
  renderer.setSize(Math.max(1,Math.round(w*pr)),Math.max(1,Math.round(h*pr)),false);canvas.style.width='100%';canvas.style.height='100%';canvas.classList.toggle('pixel',gfxMode==='pixel');
  const aspect=w/h;const view=w<h?24:19;viewH=view;{const o=camO||camera;o.left=-view*aspect/2;o.right=view*aspect/2;o.top=view/2;o.bottom=-view/2;o.updateProjectionMatrix();if(camP){camP.aspect=aspect;camP.fov=camBaseFov=Math.max(62,Math.min(95,2*Math.atan(Math.tan(75*Math.PI/360)/aspect)*180/Math.PI));camP.updateProjectionMatrix();}   /* v41: rasio mengikuti game (HP tegak = sudut lebih lebar) */}}
let _fdv,POMATS=[],POBASE=1,_lastPk=-1;
/* v27: rentang kedalaman kamera mengikuti zoom (tidak lagi memotong tanah di bawah layar saat zoom out) + offset polygon dikompensasi zoom */
function fitView(){if(!camera||!renderer||camera.isPerspectiveCamera)return;
 _fdv=_fdv||new THREE.Vector3();camera.getWorldDirection(_fdv);
 const s=Math.max(.3,-_fdv.y),cot=Math.sqrt(Math.max(0,1-s*s))/s,D0=camera.position.y/s,h=camera.top/Math.max(.05,camera.zoom),span=h*cot+48,n=D0-span,f=D0+span;
 if(Math.abs(n-camera.near)>.4||Math.abs(f-camera.far)>.4){camera.near=n;camera.far=f;camera.updateProjectionMatrix();}
 const pk=Math.min(2.5,Math.max(.05,camera.zoom*renderer.domElement.height/POBASE));
 if(POMATS.length&&Math.abs(pk-_lastPk)>.02){_lastPk=pk;POMATS.forEach(a=>{a[0].polygonOffsetFactor=a[1]*pk;});}}
function applyZoom(v){if(window.FTTRArt?.on||(viewMode==='chase'&&!isInside))return;cameraZoom=Math.max(.16,Math.min(2.4,v));}
/* v34: tampilan ATAS di dalam ruangan (seperti ATAS di AI Office): kamera lurus dari atas, seluruh ruangan muat di layar. Ketuk lantai tetap jalan; label kategori di toko bisa diketuk. */
let _topPos=null;   // dibuat saat dipakai: THREE baru dimuat di init()
function topFit(){const w=innerWidth,h=innerHeight,vw=w<h?24:19;return Math.max(.16,Math.min(2.4,Math.min(vw*(w/h)/17.4,vw/14.6)));}
/* ===== mode tampilan kota: 2D atas / 2.5D (default) / 3D dari belakang karakter (kamera perspektif, ala GTA). ===== */
let fpView=false,viewMode='chase',_vy=VIEWS.chase.y,_vp=VIEWS.chase.p,_ty=_vy,_tp=_vp,vTrans=false,quality='normal',camO=null,camP=null;
const _cbV={x:0,y:0,z:0};
/* v54: di dalam bangunan kamera selalu ortografis miring (bukan kamera TPV luar), jadi arah analog diambil dari arah kamera yang sedang dipakai:
   dorong ke atas = maju menjauhi layar. Dulu memakai sudut kamera TPV luar (_vy) sehingga di dalam ruangan "maju" malah serong/menabrak dinding. */
function camBasis(){if(isInside&&camera){const e=camera.matrixWorld.elements;let fx=-e[8],fz=-e[10];const l=Math.hypot(fx,fz);if(l>1e-4){fx/=l;fz/=l;return {fx,fz,rx:-fz,rz:fx};}}return {fx:-Math.sin(_vy),fz:-Math.cos(_vy),rx:Math.cos(_vy),rz:-Math.sin(_vy)};}
function setViewMode(m,save=true){if(!VIEWS[m])return;const was=viewMode;viewMode=m;document.body.classList.toggle('view-chase',m==='chase');_ty=VIEWS[m].y;_tp=VIEWS[m].p;
  if(m!==was){cameraZoom=1;}
  if(m==='chase'){cameraFollow=true;$('#cameraFollow')?.classList.add('active');if(player)_ty=player.rotation.y+Math.PI;destination=null;}
  // In third-person 3D, hide the editor-style ground selection square and direction cone.
  if(player){if(ring)ring.visible=m!=='chase';if(player.userData.arrow)player.userData.arrow.visible=m!=='chase';}
  if(Math.abs(_ty-_vy)>Math.PI)_vy+=Math.round((_ty-_vy)/(2*Math.PI))*2*Math.PI;
  try{if(save)localStorage.setItem('ftr.city.view',m);}catch{}document.querySelectorAll('.vw-b[data-m]').forEach(b=>b.classList.toggle('on',b.dataset.m===m));}
/* ===== mode karakter / non karakter: non karakter = hanya melihat-lihat kota (tanpa karakter, bar status, joystick, dan kerja) ===== */
let charMode=true;
function flyOrWalk(x,z){if(charMode){destination=new THREE.Vector3(x,0,z);}else{cameraTarget||=new THREE.Vector3();cameraFollow=false;cameraTarget.set(x,0,z);}}
function setCharMode(on,save=true){charMode=!!on;try{if(save)localStorage.setItem('ftr.city.char',on?'1':'0');}catch{}
  document.body.classList.toggle('no-char',!charMode);const b=document.querySelector('[data-act=char]');if(b){b.classList.toggle('off',!charMode);b.classList.remove('hint');b.title=charMode?'Mode karakter (aktif)':'Mode karakter mati (ketuk untuk mengaktifkan)';b.setAttribute('aria-pressed',charMode?'true':'false');}
  if(!charMode){destination=null;try{keys.clear();}catch{}joyVec=null;cameraFollow=false;try{JOBSYS?.cancel?.();}catch{}}
  else{cameraFollow=true;$('#cameraFollow')?.classList.add('active');if(player&&cameraTarget)cameraTarget.set(player.position.x,0,player.position.z);}
  if(player)player.visible=charMode;}
function needChar(what){const b=document.querySelector('[data-act=char]');if(b){b.classList.add('hint');setTimeout(()=>b.classList.remove('hint'),9000);}
  showNotice('🧍','HARUS PAKAI MODE KARAKTER',`Untuk ${what||'kerja'} kamu harus menggunakan mode karakter. Cara mengaktifkannya:\n1. Lihat tombol berikon orang di sisi kanan layar, tepat di bawah tombol ⚡.\n2. Kalau ikon orangnya dicoret, mode karakter sedang mati. Ketuk tombol itu sekali.\n3. Joystick dan bar nyawa, lapar, haus muncul. Sekarang kamu bisa berjalan dan kerja.`,[{label:'AKTIFKAN SEKARANG',acid:true,run:()=>setCharMode(true)},{label:'NANTI'}]);}
function setQuality(q,save=true){quality=q;if(q==='ringan'){gfxScale=Math.min(gfxScale,.65);perfLvl=2;if(sunLight)sunLight.castShadow=false;}else{gfxScale=1;perfLvl=0;perfN=0;perfSum=0;if(sunLight)sunLight.castShadow=true;}
  try{if(save)localStorage.setItem('ftr.city.q2',q);}catch{}const b=document.querySelector('[data-act=quality]');if(b){b.classList.toggle('on',q==='ringan');b.title=q==='ringan'?'Kualitas ringan (aktif)':'Kualitas normal';}resize();}
/* ===== v46: KAMERA + GERAK PERSIS GAME (outdoor.js / game.js). Hanya mode 3D (chase); 2.5D/atas tidak berubah. =====
   Konversi: yaw game = -_vy, pitch game = -_vp. Orang ketiga: 3,6 m di belakang, bahu kanan 0,38 m, target 1,5 m,
   kamera ditarik mendekat bila tertutup bangunan (seperti free()/tall[] game), posisi diperhalus exp(-dt*12).
   Orang pertama: mata 1,62 m + ayunan langkah, tangan dirender di scene terpisah (HS) setelah depth dibersihkan. */
/* ===== v49: RENDER HANYA SEKITAR PEMAIN =====
   InstancedMesh statis (pohon, lampu, pagar, dll; dulu frustumCulled=false = SEMUA salinan di seluruh kota digambar tiap frame)
   kini hanya menggambar salinan dalam radius R dari pemain. Dihitung ulang tiap pemain pindah ~8 m (bukan tiap frame).
   Mesh dianggap statis bila matriksnya tidak berubah selama 2 kali pemindaian (2 dtk) - yang bergerak (mobil, warga) tidak disentuh.
   3D: jarak pandang = batas kabut (benda di balik kabut memang tak terlihat). */
const NEAR={list:[],cand:new Map(),last:{x:1e9,z:1e9,r:-1},scanT:0,on:true};
const CHASE_FOG=[55,115],CHASE_FAR=120;
function nearHash(o){const a=o.instanceMatrix.array,n=Math.min(a.length,o.count*16);let h=o.count|0;for(let i=12;i<n;i+=16*3)h=(h*31+Math.round(a[i]*64)+Math.round(a[i+2]*64)*7)|0;return h;}
function nearScan(){scene.traverse(o=>{if(!o.isInstancedMesh||o.userData.nearReg||o.userData.nearSkip||o.count<24)return;const h=nearHash(o),prev=NEAR.cand.get(o);if(prev===h)nearRegister(o);else NEAR.cand.set(o,h);});}
function nearRegister(o){o.updateMatrixWorld(true);const n=o.count,M=o.instanceMatrix.array.slice(0,n*16),C=o.instanceColor?o.instanceColor.array.slice(0,n*3):null,P=new Float32Array(n*2),W=o.matrixWorld.elements;
  for(let i=0;i<n;i++){const x=M[i*16+12],y=M[i*16+13],z=M[i*16+14];P[i*2]=W[0]*x+W[4]*y+W[8]*z+W[12];P[i*2+1]=W[2]*x+W[6]*y+W[10]*z+W[14];}
  o.userData.nearReg={n,M,C,P};NEAR.list.push(o);NEAR.cand.delete(o);NEAR.last.r=-1;}
function nearRadius(){if(isInside)return 0;if(camera&&camera.isPerspectiveCamera)return CHASE_FAR+10;if(!camera)return 400;const z=Math.max(.05,camera.zoom||1),hw=Math.abs(camera.right-camera.left)/2/z,hh=Math.abs(camera.top-camera.bottom)/2/z;return Math.hypot(hw,hh)*1.9+25;}
function nearApply(dt){
  NEAR.scanT-=dt;if(NEAR.scanT<=0){NEAR.scanT=1;nearScan();}
  if(!NEAR.list.length||!player)return;const R=nearRadius();if(!R)return;
  const px=player.position.x,pz=player.position.z,moved=Math.hypot(px-NEAR.last.x,pz-NEAR.last.z);
  if(moved<8&&Math.abs(R-NEAR.last.r)<R*.12&&NEAR.last.r>0)return;
  const Rx=R+(R<300?14:30);NEAR.last={x:px,z:pz,r:R};const R2=Rx*Rx;
  for(const o of NEAR.list){const d=o.userData.nearReg,A=o.instanceMatrix.array,Ca=o.instanceColor&&o.instanceColor.array;let k=0;
    for(let i=0;i<d.n;i++){const dx=d.P[i*2]-px,dz=d.P[i*2+1]-pz;if(dx*dx+dz*dz>R2)continue;if(k!==i){A.set(d.M.subarray(i*16,i*16+16),k*16);if(Ca)Ca.set(d.C.subarray(i*3,i*3+3),k*3);}else if(o.count!==d.n||o.userData.nearDirty){A.set(d.M.subarray(i*16,i*16+16),k*16);if(Ca)Ca.set(d.C.subarray(i*3,i*3+3),k*3);}k++;}
    o.count=k;o.userData.nearDirty=true;o.instanceMatrix.needsUpdate=true;if(o.instanceColor)o.instanceColor.needsUpdate=true;o.boundingSphere=null;o.visible=k>0;}
}
function nearView(){if(!scene.fog||!camera)return;if(camera.isPerspectiveCamera&&!isInside){if(scene.fog.near!==CHASE_FOG[0]){scene.fog.near=CHASE_FOG[0];scene.fog.far=CHASE_FOG[1];}if(camera.far!==CHASE_FAR){camera.far=CHASE_FAR;camera.updateProjectionMatrix();}}
  else if(scene.fog.near===CHASE_FOG[0]){scene.fog.near=105;scene.fog.far=200;}}
let camInit=false,camBaseFov=60,fovKick=0,pvx=0,pvz=0,walkPh=0,stepAc=null;const camPos={x:0,y:0,z:0};
const approachV=(a,b,k,dt)=>a+(b-a)*Math.min(1,k*dt);
function camFree(x,y,z){if(y<=.3)return false;const f=p=>p!==(STAD&&STAD.p)&&inRect(p,x,z,.2);if(places.some(f))return false;if(y<3.1&&solids.some(f))return false;return true;}
/* kamera halus: arah pandang mengejar jari dengan pelan (tanpa lompatan titik sentuh), jarak dicari teliti lalu diperhalus,
   posisi menempel pemain (dulu posisi tertinggal sementara arah langsung berputar = karakter bergetar saat kamera digeser) */
const EYE={};
function eyeTurn(e,yaw,pitch,dt,snap){const d=yaw-e.y;if(snap||e.y===undefined||Math.abs(d)>1.2){e.y=e.y1=yaw;e.p=e.p1=pitch;}else{const a=1-Math.exp(-dt*32);e.y1+=(yaw-e.y1)*a;e.p1+=(pitch-e.p1)*a;e.y+=(e.y1-e.y)*a;e.p+=(e.p1-e.p)*a;}return e;}
function eyeDist(e,max,free,dt,snap){let d=max;for(;d>=.3;d-=.1)if(free(d))break;if(d<.3)d=.15;else if(d<max){let a=d,b=d+.1;for(let i=0;i<6;i++){const m=(a+b)/2;if(free(m))a=m;else b=m;}d=a;}e.d=snap||e.d===undefined?d:e.d+(d-e.d)*(1-Math.exp(-dt*(d<e.d?18:5)));return e.d;}
function gameCam(dt){
  eyeTurn(EYE,_vy,_vp,dt,hpGo()||(!camInit&&!fpNow()));const vy=EYE.y,vp=EYE.p;
  const px=player.position.x,pz=player.position.z,cp=Math.cos(vp),sy=Math.sin(vy),cy=Math.cos(vy),moving=Math.hypot(pvx,pvz)>.4;
  if(cameraTarget)cameraTarget.set(px,0,pz);
  if(fpNow()){const bob=moving&&!hpGo()?Math.sin(walkPh*2)*.03:0,ex=px-sy*.08,ey=1.62+bob,ez=pz-cy*.08;camera.position.set(ex,ey,ez);camera.lookAt(ex-sy*cp,ey-Math.sin(vp),ez-cy*cp);camInit=false;}
  else{
    const ox=sy*cp,oy=Math.sin(vp),oz=cy*cp,rx=cy,rz=-sy,hy=CAM_HY;
    const d=eyeDist(EYE,CHASE_D,d=>camFree(px+ox*d+rx*CAM_SH,hy+oy*d,pz+oz*d+rz*CAM_SH),dt,!camInit),sh=CAM_SH*Math.min(1,d/.6);camInit=true;
    camPos.x=px+ox*d+rx*sh;camPos.y=hy+oy*d;camPos.z=pz+oz*d+rz*sh;
    camera.position.set(camPos.x,camPos.y,camPos.z);camera.lookAt(px+rx*sh,hy,pz+rz*sh);
  }
  if(camera.isPerspectiveCamera){const spd=Math.hypot(pvx,pvz);fovKick=approachV(fovKick,Math.max(0,Math.min(1.1,spd-2.5))*2.2,4,dt);const tf=camBaseFov+fovKick;if(Math.abs(camera.fov-tf)>.02){camera.fov=tf;camera.updateProjectionMatrix();}}
  updateFPH();
}
let HS=null,FPH=null,FPI=null;
function buildFPH(){if(HS)return;HS=new THREE.Scene();HS.add(new THREE.HemisphereLight(0xffffff,0x9a8f80,1.7));{const dl=new THREE.DirectionalLight(0xffffff,1.1);dl.position.set(.2,1.5,.3);HS.add(dl);}
  FPH=new THREE.Group();HS.add(FPH);FPI=new THREE.Group();FPH.add(FPI);const hm=c=>new THREE.MeshLambertMaterial({color:c});
  [-1,1].forEach(sg=>{const a=new THREE.Group();a.position.set(.2*sg,-.34,-.2);a.rotation.set(-1.22,0,-.1*sg);FPI.add(a);
    const part=(geo,mat,y,sx=1,sz=1)=>{const m=new THREE.Mesh(geo,mat);m.position.y=y;m.scale.set(sx,1,sz);a.add(m);return m;};
    part(new THREE.CapsuleGeometry(.062,.18,4,8),hm(0xcbc8da),.08);part(new THREE.CapsuleGeometry(.05,.14,4,8),hm(0xe2b89e),.28);
    part(new THREE.SphereGeometry(.058,10,8),hm(0xe2b89e),.42,1,.8).scale.y=1.15;
    const th=part(new THREE.CapsuleGeometry(.016,.04,3,6),hm(0xe2b89e),.4);th.position.x=-.05*sg;th.rotation.z=.6*sg;});
  FPH.visible=false;}
function updateFPH(){const on=fpNow()&&viewMode==='chase'&&!isInside&&!window.FTTRArt?.on&&charMode&&!ride;if(on&&!HS)buildFPH();if(!FPH)return;FPH.visible=on;if(!on)return;
  const moving=Math.hypot(pvx,pvz)>.4,t=performance.now()/1000;FPI.position.set(Math.sin(walkPh)*(moving?.012:0),moving?Math.abs(Math.sin(walkPh))*.015:Math.sin(t*1.1)*.004,0);
  camera.updateMatrixWorld();FPH.position.copy(camera.position);FPH.quaternion.copy(camera.quaternion);}
function renderFPH(){if(!FPH||!FPH.visible||window.FTTRArt?.on)return;const ac=renderer.autoClear;renderer.autoClear=false;renderer.clearDepth();renderer.render(HS,camera);renderer.autoClear=ac;}
function stepBeep(){if(window.FTTRMuted)return;try{stepAc=stepAc||new (window.AudioContext||window.webkitAudioContext)();if(stepAc.state!=='running')return;const o=stepAc.createOscillator(),g=stepAc.createGain(),at=stepAc.currentTime;o.type='square';o.frequency.value=90;g.gain.setValueAtTime(.02,at);g.gain.exponentialRampToValueAtTime(.0001,at+.03);o.connect(g).connect(stepAc.destination);o.start(at);o.stop(at+.03);}catch{}}
addEventListener('pointerdown',()=>{try{if(stepAc&&stepAc.state==='suspended')stepAc.resume();}catch{}},{passive:true});
/* gerak berjalan kaki di luar ruangan (semua mode tampilan): kecepatan dari walkSpeed(), percepatan 9 / perlambatan 13, badan berbelok halus (dt*11), fase langkah 2,2 x kecepatan */
function gameWalk(dt,ix,iz){
  const m=Math.hypot(ix,iz);let dx=0,dz=0;if(m>0){const k=Math.min(1,m)/m;dx=ix*k;dz=iz*k;}
  const sp=walkSpeed()*(needs.energy<20?.6:1),mm=Math.hypot(dx,dz);
  pvx=approachV(pvx,dx*sp,mm>.08?9:13,dt);pvz=approachV(pvz,dz*sp,mm>.08?9:13,dt);
  const spd=Math.hypot(pvx,pvz);
  if(spd>.02){player.position.x+=pvx*dt;player.position.z+=pvz*dt;}
  if(spd>.5){let da=Math.atan2(pvx,pvz)-player.rotation.y;da=Math.atan2(Math.sin(da),Math.cos(da));player.rotation.y+=da*Math.min(1,dt*11);}
  if(spd>.4){const w0=walkPh;walkPh+=dt*2.2*spd;if(Math.floor(w0/Math.PI)!==Math.floor(walkPh/Math.PI))stepBeep();}
}
function setFP(on,save=true){fpView=!!on;if(!fpView){_tp=_vp=Math.max(-.8,Math.min(.4,_vp));}camInit=false;document.querySelectorAll('.vw-b[data-fp]').forEach(b=>b.classList.toggle('on',fpView));try{if(save)localStorage.setItem('ftr.city.fp',fpView?'1':'0');}catch{}}
function buildViewUI(){if(document.querySelector('.vw-seg'))return;
  const seg=document.createElement('div');seg.className='vw-seg';seg.setAttribute('role','group');seg.setAttribute('aria-label','Mode tampilan');
  seg.innerHTML='<button class="vw-b" data-m="iso">2.5D</button><button class="vw-b" data-m="chase">3D</button><button class="vw-b" data-fp="1" aria-label="Pandangan pertama">1P</button>';
  const top=document.querySelector('.hud-top'),act=document.querySelector('.hud-actions');(top&&act?top.insertBefore(seg,act):document.body.append(seg));
  seg.querySelectorAll('.vw-b[data-m]').forEach(b=>b.onclick=()=>{if(b.dataset.m==='iso')setFP(false);setViewMode(b.dataset.m);});seg.querySelector('[data-fp]').onclick=()=>{if(viewMode!=='chase')setViewMode('chase');setFP(!fpView);};
  try{if(!localStorage.getItem('ftr.city.phoneSeen'))document.querySelector('.hud-actions .hbtn-gold')?.classList.add('pulse');}catch{}
  const dock=document.createElement('div');dock.className='dock';
  dock.innerHTML='<button class="dk" data-act="upload" hidden aria-label="Upload fotomu"><i>📷</i><span>Upload</span></button><button class="dk" data-act="realmap" hidden aria-label="Peta nyata"><i>🗺️</i><span>Peta Nyata</span></button><button class="dk" data-act="quality" aria-label="Kualitas ringan"><i>⚡</i><span>Ringan</span></button><button class="dk" data-act="char" aria-label="Mode karakter" aria-pressed="true"><i>🧍</i><span>Karakter</span></button>';
  document.body.append(dock);dock.querySelector('[data-act=quality]').onclick=()=>setQuality(quality==='normal'?'ringan':'normal');
  dock.querySelector('[data-act=char]').onclick=()=>setCharMode(!charMode);
  try{if(localStorage.getItem('ftr.city.char')==='0')setCharMode(false,false);}catch{}
  let sm='iso',sq=null;try{sm=localStorage.getItem('ftr.city.view')||'chase';sq=localStorage.getItem('ftr.city.q2');}catch{}
  if(sm==='free')sm='chase';
  
  try{fpView=localStorage.getItem('ftr.city.fp')==='1';}catch{}setViewMode(VIEWS[sm]?sm:'chase',false);document.querySelectorAll('.vw-b[data-fp]').forEach(b=>b.classList.toggle('on',fpView));_vy=_ty;_vp=_tp;setQuality(sq==='ringan'?'ringan':'normal',false);}
/* ===== gambar peta kota asli (render atas seluruh dunia) + hitbox bangunan; dipakai pemilih lokasi galeri ===== */
const MAPB={x1:-148,x2:284,z1:-262,z2:62};let _snap=null;
function mapSnapshot(W=2048){
  if(_snap)return _snap;const B=MAPB,sw=B.x2-B.x1,sh=B.z2-B.z1,H=Math.round(W*sh/sw),cx=(B.x1+B.x2)/2,cz=(B.z1+B.z2)/2;
  const cam=new THREE.OrthographicCamera(-sw/2,sw/2,sh/2,-sh/2,1,900);cam.up.set(0,0,-1);cam.position.set(cx,420,cz);cam.lookAt(cx,0,cz);cam.updateProjectionMatrix();
  const hid=[];scene.traverse(o=>{if((o.isSprite||o===player)&&o.visible){hid.push(o);o.visible=false;}});const fog=scene.fog;scene.fog=null;
  renderer.setSize(W,H,false);renderer.render(scene,cam);const cv=document.createElement('canvas');cv.width=W;cv.height=H;cv.getContext('2d').drawImage(renderer.domElement,0,0);
  hid.forEach(o=>{o.visible=true;});scene.fog=fog;resize();
  const f=v=>Math.round(v*10)/10,boxes=places.filter(p=>p.hit).map(p=>{p.hit.updateWorldMatrix(true,false);const b=new THREE.Box3().setFromObject(p.hit);return {id:p.id,name:p.name,x1:f(b.min.x),x2:f(b.max.x),z1:f(b.min.z),z2:f(b.max.z),top:f(b.max.y)};});
  return _snap={bounds:B,w:W,h:H,img:cv,boxes};}
function sendMapToParent(){const m=mapSnapshot();m.img.toBlob(b=>{const r=new FileReader();r.onload=()=>{if(window.parent!==window)window.parent.postMessage({ftr:'citymap',map:{v:1,bounds:m.bounds,w:m.w,h:m.h,boxes:m.boxes},image:r.result},'*');};r.readAsDataURL(b);},'image/jpeg',.82);}
function exportMap(){const m=mapSnapshot(),dl=(blob,name)=>{const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;document.body.append(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove();},1500);};
  m.img.toBlob(b=>{dl(b,'city-map.jpg');setTimeout(()=>dl(new Blob([JSON.stringify({v:1,bounds:m.bounds,w:m.w,h:m.h,boxes:m.boxes})],{type:'application/json'}),'city-map.json'),700);toast('Peta diekspor: city-map.jpg + city-map.json');},'image/jpeg',.86);}
window.FTRCityMap={snapshot:()=>mapSnapshot(),getBoxes:()=>places.filter(p=>p.hit).map(p=>{p.hit.updateWorldMatrix(true,false);const b=new THREE.Box3().setFromObject(p.hit);return {id:p.id,name:p.name,cx:(b.min.x+b.max.x)/2,cz:(b.min.z+b.max.z)/2,top:b.max.y};})};
function setTopView(on){on=!!on&&isInside;if(on===topView)return;topView=on;const b=$('#viewTop');if(b){b.textContent=on?'NORMAL':'ATAS';b.classList.toggle('on',on);}
 if(on){cameraFollow=false;$('#cameraFollow')?.classList.remove('active');cameraZoom=topFit();camera.up.set(0,0,-1);cameraTarget ||= new THREE.Vector3();cameraTarget.set(0,0,0);}
 else{camera.up.set(0,1,0);cameraFollow=true;cameraZoom=isInside?1.4:1;if(player)cameraTarget?.set(player.position.x,0,player.position.z);$('#cameraFollow')?.classList.add('active');}
 camera.updateProjectionMatrix();}
function resetCamera(){if(topView)setTopView(false);cameraFollow=true;cameraZoom=1;if(player)cameraTarget?.set(player.position.x,0,player.position.z);$('#cameraFollow')?.classList.add('active');toast('Kamera mengikuti karakter');}
function pointerDown(e){if(window.FTTRArt?.on&&window.FTTRArt.pointerDown?.(e))return;if(e.pointerType==='touch'&&e.isPrimary===false&&viewMode!=='chase')return;dragState={id:e.pointerId,x:e.clientX,y:e.clientY,lastX:e.clientX,lastY:e.clientY,moved:false};canvas.setPointerCapture?.(e.pointerId);}
function pointerMove(e){if(window.FTTRArt?.on&&window.FTTRArt.pointerMove?.(e))return;if(topView&&isInside){if(dragState&&dragState.id===e.pointerId&&Math.hypot(e.clientX-dragState.x,e.clientY-dragState.y)>(e.pointerType==='touch'?12:5))dragState.moved=true;return;}if(!dragState||dragState.id!==e.pointerId)return;const dx=e.clientX-dragState.lastX,dy=e.clientY-dragState.lastY;const dragThreshold=e.pointerType==='touch'?12:5;if(Math.hypot(e.clientX-dragState.x,e.clientY-dragState.y)>dragThreshold)dragState.moved=true;if(viewMode==='chase'&&!isInside){if(dragState.moved){_vy-=dx*.006;_ty=_vy;_vp=Math.max(fpView?-1.25:-.8,Math.min(fpView?1.25:.4,_vp+dy*.004));_tp=_vp;}dragState.lastX=e.clientX;dragState.lastY=e.clientY;return;}
  if(dragState.moved){cameraFollow=false;$('#cameraFollow')?.classList.remove('active');const u=viewH/((innerHeight||1)*camera.zoom),k=.7071;cameraTarget ||= new THREE.Vector3(player?.position.x||0,0,player?.position.z||0);const nx=Math.max(-148,Math.min(284,cameraTarget.x-u*(Math.cos(_vy)*dx+Math.sin(_vy)*dy/Math.sin(_vp)))),nz=Math.max(-262,Math.min(62,cameraTarget.z+u*(Math.sin(_vy)*dx-Math.cos(_vy)*dy/Math.sin(_vp))));const panX=nx-cameraTarget.x,panZ=nz-cameraTarget.z;cameraTarget.x+=panX;cameraTarget.z+=panZ;camera.position.x+=panX;camera.position.z+=panZ;camera.lookAt(cameraTarget); }dragState.lastX=e.clientX;dragState.lastY=e.clientY;}
function pointerUp(e){if(window.FTTRArt?.on&&window.FTTRArt.pointerUp?.(e))return;if(!dragState)return;const moved=dragState.moved;dragState=null;if(!moved)onPointer(e);}
function touchPinch(e){if(e.touches?.length===2){if(viewMode==='chase'&&!isInside){pinchDistance=0;e.preventDefault();return;}if(viewMode==='chase'){const joy=document.querySelector('#joy'),r=joy?.getBoundingClientRect();const onJoy=t=>!!r&&t.clientX>=r.left&&t.clientX<=r.right&&t.clientY>=r.top&&t.clientY<=r.bottom;if([...e.touches].some(onJoy)){pinchDistance=0;return;}}const d=Math.hypot(e.touches[0].clientX-e.touches[1].clientX,e.touches[0].clientY-e.touches[1].clientY);if(pinchDistance)applyZoom(cameraZoom*(d/pinchDistance));pinchDistance=d;e.preventDefault();}else pinchDistance=0;}
function worldFromEvent(e){const rect=canvas.getBoundingClientRect();pointer.x=((e.clientX-rect.left)/rect.width)*2-1;pointer.y=-((e.clientY-rect.top)/rect.height)*2+1;raycaster.setFromCamera(pointer,camera);}
function onPointer(e){if(window.FTTRArt?.on){window.FTTRArt.tap(e);return;}if($('#phoneOverlay').hidden===false||$('#mapOverlay').hidden===false||$('#noticeModal').hidden===false||$('#shopOverlay').hidden===false)return;worldFromEvent(e);if(!isInside&&((GAL&&GAL.hit(raycaster))||(PROG&&PROG.hit(raycaster))))return;const hits=raycaster.intersectObjects(pickables,true);if(hits.length){const obj=hits[0].object;if(obj.userData.onTap){obj.userData.onTap();return;}const ra=obj.userData.roomAct;if(ra){const o=new THREE.Vector3();obj.getWorldPosition(o);destination=new THREE.Vector3(Math.max(-6.5,Math.min(6.5,o.x+(obj.userData.dx||0))),0,Math.max(-4.8,Math.min(4.8,o.z+(obj.userData.dz??1.8))));pendingAct={act:ra,x:o.x,z:o.z,dest:destination};tapBurst(destination.x,destination.z);return;}if(obj.userData.animal){petAnimal(obj.userData.animal,obj);return;}const id=obj.userData.placeId;if(id){const p=places.find(q=>q.id===id);if(p){if(viewMode!=='chase'){destination=new THREE.Vector3(p.fx,0,p.fz);tapBurst(destination.x,destination.z);}openPlace(p);}return;}const aid=obj.userData.artId;if(aid&&window.FTTRArt){const q=window.FTTRArt.front(aid);if(q&&viewMode!=='chase'){destination=new THREE.Vector3(q.x,0,q.z);tapBurst(destination.x,destination.z);}return;}if(obj.userData.action==='merch'){showNotice('✦','FVCKTHERULES MERCH WALL','Pilih koleksi melalui katalog toko asli. Model rak ini menjadi titik interaksi merchandise di interior. ',[{label:'BUKA KATALOG',acid:true,run:openShop}]);return;}}
  if(viewMode==='chase')return;let floor=raycaster.intersectObject(isInside?groundInterior:ground,false)[0];if(!floor&&!isInside){const pt=new THREE.Vector3();if(raycaster.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0,1,0),0),pt))floor={point:pt};}if(floor){const point=floor.point;destination=new THREE.Vector3(point.x,0,point.z);if(isInside){destination.x=Math.max(-6.5,Math.min(6.5,destination.x));destination.z=Math.max(-4.8,Math.min(4.8,destination.z));}else{destination.x=Math.max(-148,Math.min(286,destination.x));destination.z=Math.max(-262,Math.min(WLD.coastLimit(destination.x),destination.z));if(!WLD.inLand(destination.x,destination.z)){const ox=player.position.x,oz=player.position.z;let t=0;while(t<1&&!WLD.inLand(destination.x+(ox-destination.x)*t,destination.z+(oz-destination.z)*t))t+=.04;destination.x+=(ox-destination.x)*t;destination.z+=(oz-destination.z)*t;}}tapBurst(destination.x,destination.z);closePlace();}}
function makeBuildingProxyClick(p){return p;}
const keys=new Set();let joyVec=null;
/* ===== v87: CARA GERAK (tombol di samping peta): Analog (joystick) atau Gerak HP (putar HP = menoleh, melangkah sungguhan = jalan;
   AR/WebXR bila didukung, selain itu sensor orientasi + deteksi langkah). Sama dengan game (motion.js). Hanya di luar ruangan & berjalan kaki;
   di dalam ruangan / kendaraan / 2.5D joystick tetap dipakai. Mode grafiti mengikuti mode ini saat dibuka, tapi menggantinya di dalam grafiti
   tidak mengubah mode di luar. ===== */
let moveMode=savedMove(),motion=null,MV=null,hpPrev=null;
const getMotion=()=>{if(!motion&&renderer)motion=createMotion({THREE,renderer,canvas,toast});return motion;};
const hpOn=()=>isHP(moveMode)&&!!(motion&&motion.running);
const hpGo=()=>hpOn()&&charMode&&!ride&&!isInside&&viewMode==='chase'&&!window.FTTRLock;
const fpNow=()=>fpView||hpGo();
async function motionOn(want){want=want||(moveMode==='ar'?'ar':'sensor');const m=getMotion();if(!m)return false;if(m.running&&(m.want===want||(want==='sensor'&&m.kind==='sensor')))return true;if(m.running)await m.stop();m.want=want;return m.start(()=>{toast('Gerak HP berhenti.');if(isHP(moveMode))setMove('analog');},want);}
function motionRestore(){if(!motion||!motion.running)return;if(!isHP(moveMode))motion.stop();else motionOn();}
async function setMove(k){if(isHP(k)&&!(await motionOn(k==='ar'?'ar':'sensor')))k='analog';else if(k==='ar'&&motion&&motion.kind==='sensor')k='hp';if(!isHP(k)&&motion&&motion.running&&!window.FTTRArt?.on)await motion.stop();moveMode=k;saveMove(k);if(isHP(k)&&viewMode!=='chase')setViewMode('chase');drawMovePop();}
function drawMovePop(){const p=$('#movePop');if(p)p.innerHTML='<div class="mp-h">cara gerak</div>'+Object.keys(MOVES).map(k=>`<button class="mp-c${moveMode===k?' on':''}" data-m="${k}"><b>${MOVES[k].title}</b><small>${MOVES[k].sub}</small></button>`).join('')+'<div class="mp-h">jarak per langkah (AR)</div><div class="mp-g">'+GAINS.map(g=>`<button class="mp-gb${savedGain()===g?' on':''}" data-g="${g}">${g}×</button>`).join('')+'</div><small class="mp-n">1× = sama dengan jalan sungguhan. Makin besar = makin jauh tiap langkah.</small>';$('#moveBtn')?.classList.toggle('on',isHP(moveMode));}
function buildMoveUI(){if($('#movePop'))return;   /* tombol #moveBtn ada di bilah atas city-gamehud.js (samping ☰) */
  const pop=document.createElement('div');pop.id='movePop';pop.hidden=true;document.body.appendChild(pop);
  pop.addEventListener('click',async e=>{const g=e.target.closest('[data-g]');if(g){e.stopPropagation();saveGain(+g.dataset.g);drawMovePop();toast('Jarak per langkah: '+g.dataset.g+'×');return;}const c=e.target.closest('[data-m]');if(!c)return;const k=c.dataset.m;await setMove(k);pop.hidden=true;toast(isHP(k)&&!isHP(moveMode)?'Gerak HP tidak tersedia di HP ini':'Cara gerak: '+MOVES[moveMode].title);});
  document.addEventListener('click',e=>{if(!e.target.closest('#moveBtn'))return;e.stopPropagation();drawMovePop();pop.hidden=!pop.hidden;});
  document.addEventListener('pointerdown',e=>{if(!pop.hidden&&!pop.contains(e.target)&&!e.target.closest('#moveBtn'))pop.hidden=true;});
  drawMovePop();
  if(isHP(moveMode)){const go=()=>{removeEventListener('pointerup',go,true);if(isHP(moveMode)&&!hpOn())setMove(moveMode);};addEventListener('pointerup',go,true);}}   /* AR/sensor HP butuh sentuhan pengguna untuk mulai */
function hpWalk(dt,mv){   /* yaw game = -_vy, pitch game = -_vp; maju = (-sin _vy, -cos _vy), kanan = (cos _vy, -sin _vy) */
  const sy=Math.sin(_vy),cy=Math.cos(_vy),dx=-sy*mv.fwd+cy*mv.right,dz=-cy*mv.fwd-sy*mv.right,px=player.position.x,pz=player.position.z;
  if(!blocked(px+dx,pz))player.position.x+=dx;if(!blocked(player.position.x,pz+dz))player.position.z+=dz;
  const v=Math.hypot(dx,dz)/Math.max(dt,1e-3);pvx=approachV(pvx,dx/Math.max(dt,1e-3),10,dt);pvz=approachV(pvz,dz/Math.max(dt,1e-3),10,dt);
  if(v>.35){const w0=walkPh;walkPh+=dt*2.2*Math.min(v,3);if(Math.floor(w0/Math.PI)!==Math.floor(walkPh/Math.PI))stepBeep();}
  player.rotation.y=Math.atan2(-sy,-cy);if(cameraTarget)cameraTarget.set(player.position.x,0,player.position.z);destination=null;}
function moveInput(dt){MV=motion&&motion.running?motion.read():null;{const h=hpGo();if(h!==hpPrev){hpPrev=h;document.body.classList.toggle('move-hp',h);}}
  if(window.FTTRLock){pvx=pvz=0;destination=null;return;}if(window.FTTRArt?.on){window.FTTRArt.move?.(dt);pvx=pvz=0;return;}if(!charMode){pvx=pvz=0;return;}
  if(hpGo()&&MV){_vy-=MV.dyaw;_ty=_vy;_vp=_tp=Math.max(-1.2,Math.min(1.2,-MV.pitch));if(Math.abs(MV.fwd)+Math.abs(MV.right)>1e-5)hpWalk(dt,MV);}   /* v72: putar HP = menoleh; analog/joystick tetap untuk jalan (lanjut di bawah); AR = langkah sungguhan juga */let ix=0,iz=0;const B=camBasis(),gw=!ride&&!isInside,R2=gw?1:1.4142;let fw=0,rt=0;const ch=gw&&viewMode==='chase';if(ch&&keys.has('arrowleft')){_vy+=dt*2;_ty=_vy;}if(ch&&keys.has('arrowright')){_vy-=dt*2;_ty=_vy;}if(keys.has('w')||keys.has('arrowup'))fw++;if(keys.has('s')||keys.has('arrowdown'))fw--;if(keys.has('a')||(!ch&&keys.has('arrowleft')))rt--;if(keys.has('d')||(!ch&&keys.has('arrowright')))rt++;ix+=(B.fx*fw+B.rx*rt)*R2;iz+=(B.fz*fw+B.rz*rt)*R2;if(joyVec){ix+=(B.rx*joyVec.x-B.fx*joyVec.y)*R2;iz+=(B.rz*joyVec.x-B.fz*joyVec.y)*R2;}const m=Math.hypot(ix,iz);if(gw){if(m)destination=null;if(destination){pvx=pvz=0;return;}gameWalk(dt,ix,iz);return;}pvx=pvz=0;if(!m)return;destination=null;const speed=moveBase()*(needs.energy<20?.6:1)*Math.min(1,m);player.position.x+=ix/m*speed*dt;player.position.z+=iz/m*speed*dt;player.rotation.y=Math.atan2(ix,iz);}
const inRect=(p,x,z,m)=>{if(!p.rot)return Math.abs(x-p.x)<p.w/2+m&&Math.abs(z-p.z)<p.d/2+m;const dx=x-p.x,dz=z-p.z,c=Math.cos(p.rot),sn=Math.sin(p.rot),lx=dx*c-dz*sn,lz=dx*sn+dz*c;return Math.abs(lx)<p.w/2+m&&Math.abs(lz)<p.d/2+m;};
let ROADW=[],CANALW=[],BASINW=null;
const segDistW=(arr,x,z)=>{let d=99;for(let i=0;i<arr.length-1;i++){const a=arr[i],b=arr[i+1];if(a.cut)continue;const v=dSeg(x,z,a.x,a.z,b.x,b.z);if(v<d)d=v;}return d;};
let destAge=0,destRef=null,detSign=0,detFree=0,HOUSING=null,STORE=null,PROG=null,GAL=null;
const blocked=(x,z,m=.35)=>{if(isInside)return false;if(STAD&&STAD.mode==='pitch')return !stadIn(x,z,m);if(z>WLD.coastLimit(x)||!WLD.inLand(x,z))return true;if(CANALW.length&&segDistW(CANALW,x,z)<RIVER_HW-.4&&segDistW(ROADW,x,z)>3.2)return true;if(LAYC.lakeIn(x,z,-.4))return true;const f=p=>inRect(p,x,z,m);return places.some(f)||solids.some(f);};
const wallNormal=(x,z,m)=>{let ax=0,az=0;for(let k=0;k<8;k++){const a=k*Math.PI/4;if(blocked(x+Math.cos(a)*.7,z+Math.sin(a)*.7,m)){ax+=Math.cos(a);az+=Math.sin(a);}}const l=Math.hypot(ax,az);return l>.01?[ax/l,az/l]:null;};

/* ===== 3D proximity entry prompt ===== */
let nearbyEntry=null,nearbyEntryEl=null;
function mountNearbyEntry(){
 if(nearbyEntryEl)return;
 nearbyEntryEl=document.createElement('button');
 nearbyEntryEl.type='button';nearbyEntryEl.id='nearbyEntryPrompt';nearbyEntryEl.className='nearby-entry-prompt';
 nearbyEntryEl.innerHTML='<span class="nearby-entry-kicker">LOKASI TERDEKAT</span><strong>MASUK</strong><span class="nearby-entry-arrow">↗</span>';
 nearbyEntryEl.hidden=true;
 nearbyEntryEl.addEventListener('click',()=>{if(!nearbyEntry)return;selectedPlace=nearbyEntry;nearbyEntryEl.hidden=true;enterPlace();});
 document.body.appendChild(nearbyEntryEl);
}
function updateNearbyEntry(){
 mountNearbyEntry();
 /* v54 seperti game: dekat pintu ATAU dekat dinding bangunan mana pun (semua mode kamera) -> prompt kecil "MASUK ..." di bawah;
    ketuk bangunannya -> kartu besar. Dulu jarak diukur ke pusat bangunan (maks 6,2 m) dan hanya di TPV, jadi 2/3 bangunan tak pernah muncul. */
 if(isInside||!charMode||ride||STAD||window.FTTRLock){nearbyEntry=null;nearbyEntryEl.hidden=true;return;}
 const px=player.position.x,pz=player.position.z;let best=null,score=Infinity;
 for(const p of places){
  if(!p||p.kind!=='building'||['billboard','busstop'].includes(p.id))continue;
  const dDoor=p.fx!=null?Math.hypot(px-p.fx,pz-p.fz):Infinity;
  let lx=px-p.x,lz=pz-p.z;if(p.rot){const c=Math.cos(p.rot),sn=Math.sin(p.rot),a=lx*c-lz*sn;lz=lx*sn+lz*c;lx=a;}
  const dEdge=Math.hypot(Math.max(0,Math.abs(lx)-(p.w||0)/2),Math.max(0,Math.abs(lz)-(p.d||0)/2));
  if(dDoor>3.4&&dEdge>1.7)continue;const sc=Math.min(dDoor,dEdge+.8);if(sc<score){best=p;score=sc;}
 }
 if(!best){nearbyEntry=null;nearbyEntryEl.hidden=true;return;}
 if(nearbyEntry?.id!==best.id){nearbyEntry=best;nearbyEntryEl.querySelector('strong').textContent=best.name||'MASUK';}
 nearbyEntryEl.dataset.near=score<2.4?'door':'wall';nearbyEntryEl.hidden=false;
}

function update(dt){if(player)updateNearbyEntry();if(!charMode){if(destination)destination=null;cameraFollow=false;if(player&&player.visible)player.visible=false;if(!cameraTarget&&camera){cameraTarget=new THREE.Vector3(player?player.position.x:0,0,player?player.position.z:0);camera.position.set(cameraTarget.x+CAM_OFF[0],CAM_OFF[1],cameraTarget.z+CAM_OFF[2]);camera.lookAt(cameraTarget);}}else if(player){const artOn=!!window.FTTRArt?.on,fpHide=artOn||(fpNow()&&viewMode==='chase'&&!isInside);if(player.visible===fpHide)player.visible=!fpHide;}   /* v59: selama mode grafiti/stiker karakter tetap disembunyikan (dulu dimunculkan lagi tiap frame -> kepala tembus kamera saat maju) */if(window.FTTRArt)window.FTTRArt.update(dt);const px0=player.position.x,pz0=player.position.z;moveInput(dt);if(destination){const dx=destination.x-player.position.x,dz=destination.z-player.position.z,dist=Math.hypot(dx,dz);if(dist<.12)destination=null;else{const speed=moveBase()*(needs.energy<20?.6:1);const step=Math.min(dist,speed*dt);player.position.x+=dx/dist*step;player.position.z+=dz/dist*step;player.rotation.y=Math.atan2(dx,dz);}}
  const bm=ride?ride.margin:.35;if(blocked(player.position.x,player.position.z,bm)){const nx=player.position.x,nz=player.position.z;detFree=0;if(!destination){if(blocked(nx,pz0,bm))pvx=0;if(blocked(px0,nz,bm))pvz=0;}if(detSign){player.position.x=px0;player.position.z=pz0;}else if(!blocked(nx,pz0,bm))player.position.z=pz0;else if(!blocked(px0,nz,bm))player.position.x=px0;else{player.position.x=px0;player.position.z=pz0;}const want=Math.hypot(nx-px0,nz-pz0),adv=Math.hypot(player.position.x-px0,player.position.z-pz0);if(destination&&(detSign||adv<want*.35)&&Math.hypot(destination.x-px0,destination.z-pz0)>.5){let ok=false;const st=Math.max(.04,want),nn=wallNormal(px0,pz0,bm);if(nn){if(!detSign)detSign=(-nn[1]*(destination.x-px0)+nn[0]*(destination.z-pz0))>=0?1:-1;for(const [s,k] of [[1,.35],[1,0],[1,-.3],[-1,.35],[-1,0],[-1,-.3]]){const sg=detSign*s,tx=-nn[1]*sg-nn[0]*k,tz=nn[0]*sg-nn[1]*k,m=Math.hypot(tx,tz)||1,cx=px0+tx/m*st,cz=pz0+tz/m*st;if(!blocked(cx,cz,bm)){player.position.x=cx;player.position.z=cz;player.rotation.y=Math.atan2(tx/m,tz/m);if(s<0)detSign=-detSign;ok=true;break;}}}else{const base=Math.atan2(destination.z-pz0,destination.x-px0);for(const da of [.7,-.7,1.2,-1.2]){const cx=px0+Math.cos(base+da)*st,cz=pz0+Math.sin(base+da)*st;if(!blocked(cx,cz,bm)){player.position.x=cx;player.position.z=cz;player.rotation.y=Math.atan2(Math.cos(base+da),Math.sin(base+da));ok=true;break;}}}if(!ok&&adv<1e-6)destination=null;}}else if(detSign){detFree+=dt;if(detFree>.6){detSign=0;detFree=0;}}
  const tt=performance.now()/1000;{const ps=isInside?1:CITIZEN_S;if(player.scale.x!==ps)player.scale.setScalar(ps);}const mv=dt>0?Math.hypot(player.position.x-px0,player.position.z-pz0)/dt:0;animCitizen(player,dt,mv,tt);updateGameV38Avatar(dt,mv);if(destination!==destRef){destRef=destination;destAge=0;detSign=0;}if(destination){destAge+=dt;if(destAge>25){destination=null;destAge=0;}stuckT=mv<.2?stuckT+dt:0;if(stuckT>.45){destination=null;stuckT=0;}}else stuckT=0;updateTapMarker(dt);if(ride){ride.g.position.set(player.position.x,0,player.position.z);ride.g.rotation.y=player.rotation.y;ride.wheels.forEach(w=>{w.rotation.x+=mv*dt/.32;});}JOBSYS?.update(dt);
  if(pendingAct){if(destination!==pendingAct.dest&&destination!==null){pendingAct=null;}else{const dd=Math.hypot(player.position.x-pendingAct.x,player.position.z-pendingAct.z);if(dd<2.5){const pa=pendingAct;pendingAct=null;destination=null;roomAction(pa.act,pa.x,pa.z);}else if(!destination)pendingAct=null;}}
  if(isInside&&topView&&!window.FTTRArt?.on){cameraTarget ||= new THREE.Vector3();cameraTarget.set(0,0,0);camera.position.lerp(_topPos||=new THREE.Vector3(0,60,0),Math.min(1,dt*6));camera.lookAt(cameraTarget);}
  else if(cameraFollow&&!window.FTTRArt?.on){cameraTarget ||= new THREE.Vector3();cameraTarget.lerp(new THREE.Vector3(player.position.x,0,player.position.z),Math.min(1,dt*2.6));const offset=isInside?new THREE.Vector3(13,19,13):new THREE.Vector3(CAM_OFF[0],CAM_OFF[1],CAM_OFF[2]);camera.position.lerp(cameraTarget.clone().add(offset),Math.min(1,dt*2.6));camera.lookAt(cameraTarget);}
  if(quality==='ringan'&&sunLight&&sunLight.castShadow)sunLight.castShadow=false;
  if(!window.FTTRArt?.on){const want=(!isInside&&viewMode==='chase'&&camP)?camP:camO;if(want&&camera!==want){camera=want;camera.up.set(0,1,0);camera.zoom=want===camO?cameraZoom*(isInside?1:BASE_ZOOM):1;camera.updateProjectionMatrix();}}
  if(!isInside&&cameraTarget&&!window.FTTRArt?.on){const dy=_ty-_vy,dp=_tp-_vp;if(Math.abs(dy)>.0005||Math.abs(dp)>.0005){const kk=Math.min(1,dt*6);_vy+=dy*kk;_vp+=dp*kk;vTrans=true;}else{_vy=_ty;_vp=_tp;vTrans=false;}
   if(viewMode==='chase'){gameCam(dt);}
   else if(viewMode!=='iso'||vTrans||Math.abs(_vy-VIEWS.iso.y)>.002){const cp=Math.cos(_vp);camera.position.set(cameraTarget.x+cp*Math.sin(_vy)*CAM_D,cameraTarget.y+Math.sin(_vp)*CAM_D,cameraTarget.z+cp*Math.cos(_vy)*CAM_D);camera.lookAt(cameraTarget);}}
  if(sunLight&&cameraTarget)sunFollow(cameraTarget.x,cameraTarget.z);
  const zt=cameraZoom*(isInside?1:BASE_ZOOM);if(camera&&!camera.isPerspectiveCamera&&!window.FTTRArt?.on&&Math.abs(camera.zoom-zt)>.001){camera.zoom+=(zt-camera.zoom)*Math.min(1,dt*9);camera.updateProjectionMatrix();}
  fitView();if(!isInside){WLD?.update(dt,performance.now()/1000);FARM?.update(dt,performance.now()/1000);cars.forEach(c=>{const u=c.userData;u.t+=u.s*dt;if(u.t>u.route.len){u.t=u.route.len;u.s=-Math.abs(u.s);}else if(u.t<0){u.t=0;u.s=Math.abs(u.s);}const q=routeAt(u.route,u.t),sg=u.s<0?-1:1,hx=q.hx*sg,hz=q.hz*sg;c.position.set(q.x-hz*1.25,0,q.z+hx*1.25);c.rotation.y=-Math.atan2(hz,hx);});walkers.forEach(w=>{const u=w.userData;u.t+=u.s*dt;if(Math.abs(u.t)>u.r){u.s*=-1;u.t=Math.sign(u.t)*u.r;}const q=routeAt(u.route,u.c+u.t),sg=u.s<0?-1:1,o=walkOff(u,q);w.position.set(q.x-q.hz*o,0,q.z+q.hx*o);w.rotation.y=Math.atan2(q.hx*sg,q.hz*sg);animCitizen(w,dt,Math.abs(u.s),tt);});}
  if(player?.userData.arrow){player.userData.arrow.position.y=2.25+Math.sin(performance.now()*.006)*.1;const markerVisible=viewMode!=='chase';if(ring)ring.visible=markerVisible;player.userData.arrow.visible=markerVisible;}
  botWorkers.forEach(n=>animCitizen(n,dt,0,tt));
  remoteAvatars.forEach(g=>{const T=g.userData.target;if(!T||!(dt>0))return;const dx=T.x-g.position.x,dz=T.z-g.position.z,d=Math.hypot(dx,dz);let v=0;if(d>.04){v=Math.min(4.2,Math.max(1.2,d*3));const st=Math.min(d,v*dt);g.position.x+=dx/d*st;g.position.z+=dz/d*st;g.rotation.y=Math.atan2(dx,dz);}animCitizen(g,dt,v,tt);updRemoteGLB(g,dt,v);});
  if(performance.now()-lastNeedsTick>12000){lastNeedsTick=performance.now();needs.hunger=Math.max(0,needs.hunger-.35);needs.thirst=Math.max(0,needs.thirst-.55);needs.energy=Math.max(0,needs.energy-.22);if(needs.hunger<15||needs.thirst<12)needs.health=Math.max(1,needs.health-.4);needs.mood=Math.max(0,Math.min(100,needs.mood+((needs.hunger+needs.thirst+needs.health+needs.energy)/4-needs.mood)*.08));saveNeeds();updateNeedsUI();}
}
let gfxScale=1,perfN=0,perfSum=0,perfLvl=0,MERGER=null,adaptT=0,adaptF=0,adaptS=0,shadowF=0;
/* v53 resolusi adaptif DUA ARAH: tiap ~1,5 dtk rata-rata fps diukur; <30 fps -> skala turun (min .55), >55 fps -> naik lagi (maks 1, atau .65 di mode ringan).
   Tidak mengukur saat di dalam ruangan / tab tersembunyi / ada jeda besar (dt dibatasi .05 dtk sehingga jeda tidak ikut). */
let adaptBad=0,adaptGood=0;
/* v57: dengan jeda (hysteresis): turun bila 2 kali berturut-turut < 28 fps, naik bila 4 kali berturut-turut > 56 fps, supaya resolusi tidak naik-turun terus (tiap ganti = layar tersentak) */
function adaptRes(dt){if(window.__cityNoAdapt||isInside||document.hidden)return;adaptF++;if(adaptF<20){adaptT=0;adaptS=0;return;}adaptT+=dt;adaptS++;if(adaptT<2)return;const fps=adaptS/adaptT,max=quality==='ringan'?.65:1;adaptT=0;adaptS=0;
  if(fps<28){adaptGood=0;if(++adaptBad<2)return;adaptBad=0;}else if(fps>56){adaptBad=0;if(++adaptGood<4)return;adaptGood=0;}else{adaptBad=adaptGood=0;return;}
  let n=fps<28?Math.max(.55,gfxScale-(fps<18?.15:.08)):Math.min(max,gfxScale+.05);if(Math.abs(n-gfxScale)>.001){gfxScale=+n.toFixed(2);resize();}}
/* v53 bayangan hemat: di HP peta bayangan digambar ulang tiap 2 frame (bila resolusi sudah di batas bawah: tiap 3 frame); di desktop tiap frame */
const COARSE=matchMedia('(pointer:coarse)').matches;
/* v57: selama pemain/kamera bergerak bayangan digambar ulang TIAP frame (dulu tiap 2-3 frame di HP: bayangan karakter tertinggal = terlihat bergetar).
   Saat diam baru dihemat. Matahari mengikuti pemain dengan posisi dikunci ke grid texel peta bayangan, jadi tepi bayangan tidak "berenang"/berkedip saat berjalan. */
const _shLast={x:0,y:0,z:0,px:0,pz:0};
function shadowTick(){if(!renderer||!renderer.shadowMap.enabled)return;let moving=false;if(camera){const c=camera.position,pp=player?player.position:c;moving=Math.abs(c.x-_shLast.x)+Math.abs(c.y-_shLast.y)+Math.abs(c.z-_shLast.z)+Math.abs(pp.x-_shLast.px)+Math.abs(pp.z-_shLast.pz)>.002;_shLast.x=c.x;_shLast.y=c.y;_shLast.z=c.z;_shLast.px=pp.x;_shLast.pz=pp.z;}
  const every=(!COARSE||moving)?1:(gfxScale<=.56?3:2);shadowF=(shadowF+1)%every;renderer.shadowMap.needsUpdate=shadowF===0;}
let _sunM=null,_sunV=null;
let _sunD=null;
function sunFollow(x,z){const D=window.FTR_SUN||[-12,24,12];if(!_sunM||_sunD!==D){_sunD=D;_sunM=new THREE.Matrix4().lookAt(new THREE.Vector3(D[0],D[1],D[2]),new THREE.Vector3(0,0,0),new THREE.Vector3(0,1,0));_sunV=new THREE.Vector3();}
  const cam=sunLight.shadow.camera,tex=(cam.right-cam.left)/sunLight.shadow.mapSize.x,v=_sunV.set(x,0,z);
  // ke ruang cahaya (rotasi saja), bulatkan ke kelipatan 1 texel, kembali ke dunia
  const inv=_sunM.clone().invert();v.applyMatrix4(inv);v.x=Math.round(v.x/tex)*tex;v.y=Math.round(v.y/tex)*tex;v.applyMatrix4(_sunM);
  sunLight.target.position.copy(v);sunLight.position.set(v.x+D[0],v.y+D[1],v.z+D[2]);sunLight.target.updateMatrixWorld();}
function animate(t,xf){if(motion)motion.frame(xf);if(window.__cityPaused&&!(motion&&motion.presenting())){lastTime=t;return;};const dt=Math.min(.05,(t-(lastTime||t))/1000||0);if(dt>0)adaptRes(dt);if(MERGER&&!isInside){MERGER.update(dt);if(player){const R=nearRadius();if(R)MERGER.movers(dt,player.position.x,player.position.z,R,!!camera.isPerspectiveCamera);}}shadowTick();lastTime=t;if(player)update(dt);if(player&&NEAR.on){nearApply(dt);nearView();}if(window.FTTRPitch)window.FTTRPitch.update(dt);if(window.FTTRStands&&player&&!isInside)window.FTTRStands.update(dt,player.position.x,player.position.z);if(player){const nextDistrict=player.position.z < -72 ? ((player.position.x<-76||player.position.x>74||player.position.z<-198)?'Pedesaan':'Farmland') : player.position.x < -20 ? 'Northside' : player.position.x > 20 ? 'Eastbank' : 'Central City';if(nextDistrict!==activeDistrict){activeDistrict=nextDistrict;$('#districtName').textContent=activeDistrict.toUpperCase();window.FTTROnline?.sendRoom(activeDistrict.toLowerCase().replace(/\s+/g,'-'));}if(t-lastOnlineSync>450){lastOnlineSync=t;window.FTTROnline?.sendPosition(player.position.x,player.position.z,activeDistrict);}}if(!stadCamHook(camera)&&window.FTTRCamHook)window.FTTRCamHook(camera);renderer.render(scene,camera);renderFPH();}
if(/[?&]debug\b/.test(location.search)){window.__cityDbgN=v=>{if(v!=null){NEAR.on=!!v;if(!v){for(const o of NEAR.list){const d=o.userData.nearReg;o.instanceMatrix.array.set(d.M);if(o.instanceColor)o.instanceColor.array.set(d.C);o.count=d.n;o.visible=true;o.instanceMatrix.needsUpdate=true;if(o.instanceColor)o.instanceColor.needsUpdate=true;o.boundingSphere=null;}NEAR.last.r=-1;if(scene.fog){scene.fog.near=105;scene.fog.far=200;}if(camP){camP.far=900;camP.updateProjectionMatrix();}}}return {on:NEAR.on,list:NEAR.list.length,drawn:NEAR.list.reduce((a,o)=>a+o.count,0),total:NEAR.list.reduce((a,o)=>a+o.userData.nearReg.n,0)};};window.__cityPlayerVis=()=>player?player.visible:null;window.__cityG=()=>({cityGroup,camera,renderer,MERGER});window.__cityPerf=()=>({merge:MERGER?MERGER.stats():null,scale:gfxScale,pr:renderer.getPixelRatio()});window.__cityDbgR=()=>({calls:renderer.info.render.calls,tris:renderer.info.render.triangles,geos:renderer.info.memory.geometries,tex:renderer.info.memory.textures,far:camera.far,fog:scene.fog?[scene.fog.near||0,scene.fog.far||0,scene.fog.density||0]:null});window.__cityScene=()=>{const out=[];const v=new THREE.Vector3(),sp=new THREE.Sphere();scene.traverse(o=>{if(!o.isMesh&&!o.isInstancedMesh&&!o.isPoints&&!o.isLine)return;if(!o.geometry)return;if(!o.geometry.boundingSphere)o.geometry.computeBoundingSphere();sp.copy(o.geometry.boundingSphere).applyMatrix4(o.matrixWorld);out.push([o.type,+sp.center.x.toFixed(1),+sp.center.z.toFixed(1),+sp.radius.toFixed(1),o.isInstancedMesh?o.count:1,(o.geometry.index?o.geometry.index.count:o.geometry.attributes.position.count)/3|0,o.parent===scene?'scene':(o.parent&&o.parent.parent===scene?'g1':'deep'),o.visible,o.frustumCulled]);});return out;};window.__cityDbgT={stad:(id,m)=>{const p=places.find(q=>q.id===id);if(m)enterStadium(p,m);else exitStadium();return STAD?{mode:STAD.mode,seat:STAD.seat?[STAD.seat.pos.x,STAD.seat.pos.y,STAD.seat.pos.z]:null}:null;},room:k=>{enterRoom(k);return Object.keys(ROOMS);},ins:()=>({isInside,room:currentRoom,x:player.position.x,z:player.position.z,cam:camera.type,vy:_vy,view:viewMode}),solids:()=>solids.map(q=>[q.x,q.z,q.w,q.d,q.rot||0]),blocked:(x,z,m)=>blocked(x,z,m),roadDist:(x,z)=>LAYC.roadDist(x,z),places:()=>places.map(p=>({id:p.id,kind:p.kind,x:p.x,z:p.z,w:p.w,d:p.d,rot:p.rot||0,fx:p.fx,fz:p.fz,face:p.face})),lots:()=>LAYC.lots.map(l=>({kind:l.kind,x:l.x,z:l.z,w:l.w,d:l.d,rot:l.rot||0,face:l.face,fx:l.fx,fz:l.fz})),free:(x,y,z)=>camFree(x,y,z),yaw:v=>{_vy=_ty=v;},walkers:()=>walkers.map(w=>[w.position.x,w.position.z]),near:()=>{const px=player.position.x,pz=player.position.z;let b=null,bd=1e9;for(const q of places){if(q.rot)continue;const d=Math.hypot(q.x-px,q.z-pz);if(q.w>4&&q.d>4&&d<bd){bd=d;b={x:q.x,z:q.z,w:q.w,d:q.d,id:q.id};}}return b;}};}
if(/[?&]debug\b/.test(location.search))window.__cityDbg=()=>({mode:viewMode,fp:fpView,vy:+_vy.toFixed(3),vp:+_vp.toFixed(3),cam:camera?[+camera.position.x.toFixed(2),+camera.position.y.toFixed(2),+camera.position.z.toFixed(2)]:null,pl:player?[+player.position.x.toFixed(2),+player.position.z.toFixed(2),+player.rotation.y.toFixed(2)]:null,v:+Math.hypot(pvx,pvz).toFixed(2),fov:camera&&camera.fov?+camera.fov.toFixed(1):null,persp:!!(camera&&camera.isPerspectiveCamera),hands:!!(FPH&&FPH.visible),plVis:!!(player&&player.visible)});
window.FTTRCity={pos:()=>player?{x:player.position.x,z:player.position.z}:null,
 canRun:()=>charMode&&!ride,running:()=>runOn,setRun(on){runOn=!!on;return runOn;},
 teleportSafe(x,z){if(!player)return 'none';if(isInside)return 'inside';for(let r=0;r<=30;r+=1){const n=r?Math.max(8,Math.round(r*6)):1;for(let i=0;i<n;i++){const a=i/n*6.283,tx=x+Math.cos(a)*r,tz=z+Math.sin(a)*r;if(!blocked(tx,tz,.45)){player.position.x=tx;player.position.z=tz;destination=null;pvx=pvz=0;camInit=false;if(cameraTarget)cameraTarget.set(tx,0,tz);if(viewMode!=='chase'){cameraFollow=true;camera.position.set(tx+CAM_OFF[0],CAM_OFF[1],tz+CAM_OFF[2]);}return 'ok';}}}return 'none';},
 name:()=>profile.name,look:()=>({shirt:profile.shirt,skin:profile.skin,hair:profile.hair}),toast:m=>toast(m),teleport(x,z){if(player){player.position.x=x;player.position.z=z;destination=null;}},clearRemotes(){remoteAvatars.forEach((g,id)=>{g.parent?.remove(g);});remoteAvatars.clear();},district:()=>activeDistrict,remoteMove(p){if(!THREE||!scene||p.district!==activeDistrict)return;let g=remoteAvatars.get(p.id);const av=p.avatar||{},hx=v=>/^#[0-9a-f]{6}$/i.test(v||'')?v:null,lk=[hx(av.shirt),hx(av.skin),hx(av.hair)].join('|');if(g&&g.userData.lk!==lk){scene.remove(g);remoteAvatars.delete(p.id);g=null;}if(!g){let h=0;for(const ch of String(p.id))h=(h*31+ch.charCodeAt(0))>>>0;const cols=['#536fbd','#c4533f','#2f8f5b','#d9a441','#8a5ac8','#d95a8a'],sk=['#d5a07b','#b87d58','#8d5a3c','#f1c7a0'],sh=hx(av.shirt)||cols[h%6],sn=hx(av.skin)||sk[h%4],hr=hx(av.hair)||'#29231f';g=makeCitizen({key:'rm'+sh+sn+hr,shirt:sh,skin:sn,hair:hr,pants:'#2e3138'});g.scale.setScalar(CITIZEN_S);g.position.set(Number(p.x)||0,0,Number(p.z)||0);g.userData.lk=lk;scene.add(g);remoteAvatars.set(p.id,g);remoteGLB(g,sh);}if(g.userData.nm!==p.name){g.userData.nm=p.name;if(g.userData.tag){g.remove(g.userData.tag);g.userData.tag.material.map.dispose();g.userData.tag.material.dispose();}g.userData.tag=nameTag(p.name);g.add(g.userData.tag);}g.userData.target={x:Number(p.x)||0,z:Number(p.z)||0};},removeRemote(id){const g=remoteAvatars.get(id);if(g){scene.remove(g);remoteAvatars.delete(id);}}};
function appHome(){return `<button class="app-hero" data-open-app="store" aria-label="Buka FVCKTHERULES App"><img src="logo.png" alt="" width="42" height="56"><span class="ah-t"><small>APLIKASI UTAMA</small><b>FVCKTHERULES App</b><em>Website · Berita · Diskusi · Lacak · Cek Resi · Pelunasan · Jurnal</em></span><i>›</i></button><div class="balance-card"><small>VIRTUAL WALLET</small><strong>₡ ${money.toLocaleString('id-ID')}</strong><small>DEMO CURRENCY · NOT REAL MONEY</small></div><div class="phone-section-title">APLIKASI KOTA <small>4G+</small></div><div class="app-grid">${[['messages','✉','Messages'],['map','⌖','City Map'],['ride','↗','Ride'],['food','🍔','Food & Drink'],['health','✚','Health'],['travel','⇄','Travel'],['football','◉','Football'],['jobs','▤','Jobs'],['wallet','₡','Wallet'],['housing','🏠','Housing'],['profile','🧑','Profile']].map(([id,ico,label])=>`<button class="app-icon" data-open-app="${id}"><span>${ico}</span><small>${label}</small></button>`).join('')}</div><p class="fineprint">Prototype mode: layanan kota belum tersambung ke server multiplayer atau pembayaran sungguhan.</p>`;}
function row(icon,title,desc,action,label='OPEN'){return `<button class="service-row" data-action="${action}"><span class="service-icon">${icon}</span><span><b>${title}</b><small>${desc}</small></span><span class="arrow">${label==='OPEN'?'›':'↗'}</span></button>`;}
function renderPhone(app='home'){
  const title={home:'FVCKTHERULES',messages:'MESSAGES',map:'CITY MAP',ride:'RIDE',food:'FOOD & DRINK',housing:'HOUSING',profile:'PROFILE',health:'HEALTH & HOSPITAL',travel:'TRAVEL & TICKETS',football:'FOOTBALL',jobs:'CITY JOBS',wallet:'WALLET',store:'FVCKTHERULES APP'}[app]||'FVCKTHERULES';$('#phoneTitle').textContent=title;const body=$('#phoneBody');
  if(app==='home'){body.innerHTML=appHome();return;}
  if(app==='messages'){body.innerHTML=`<div class="phone-widget"><small>INBOX</small><h3>Stay connected.</h3><p>Obrolan multiplayer akan tersambung saat backend chat diaktifkan.</p></div><div class="message"><b>FVCKTHERULES CITY SYSTEM · 09:30</b>Welcome to Central City. Jelajahi kota dan kunjungi FVCKTHERULES Store.</div><div class="message"><b>NORTHSIDE SUPPORTERS</b>Matchday berikutnya segera diumumkan. Siapkan scarf dan rencana away-day.</div><label class="mini-label" for="chatDraft">QUICK MESSAGE (LOCAL DEMO)</label><input class="input" id="chatDraft" placeholder="Tulis pesan..." maxlength="160"><button class="solid-btn" data-action="send-chat">SEND MESSAGE</button><p class="fineprint">Pesan hanya ditampilkan sebagai demo lokal; belum dikirim ke pemain lain.</p>`;return;}
  if(app==='map'){body.innerHTML=`<div class="phone-widget"><small>YOU ARE HERE</small><h3>Central City</h3><p>Jantung kota: retail, transportasi, tempat berkumpul, dan billboard.</p></div><div class="service-list">${places.map(p=>row('⌖',p.name,p.type,`goto:${p.id}`,'GO')).join('')}${row('⇄','Northside','2 clubs · 2 stadiums','district:northside','TRAVEL')}${row('⇄','Eastbank','2 clubs · 2 stadiums','district:eastbank','TRAVEL')}</div>`;return;}
  if(app==='ride'){body.innerHTML=`<div class="phone-widget"><small>ON-DEMAND TRANSPORT</small><h3>Where to?</h3><p>Pesan taksi untuk berpindah ke lokasi di Central City. Versi ini menggunakan tarif demo.</p></div><label class="mini-label" for="rideDestination">DESTINATION</label><select class="select" id="rideDestination">${places.map(p=>`<option value="${p.id}">${p.name}</option>`).join('')}</select><div class="balance-card"><small>ESTIMATED FARE</small><strong>₡ 80–140</strong></div><button class="solid-btn acid" data-action="book-ride">BOOK A RIDE</button><p class="fineprint">Taksi belum memakai pengemudi multiplayer; pemesanan hanya mensimulasikan perjalanan.</p>`;return;}
  if(app==='food'){body.innerHTML=`<div class="phone-widget"><small>FOOD, DRINK & GROCERIES</small><h3>Keep your citizen going.</h3><p>Hunger dan thirst turun perlahan. Makan/minum memulihkan bar kebutuhan.</p>${needsSummary()}</div><div class="service-list">${row('🍗','Rajawali Chicken','Chicken rice · ₡120 · Hunger +30','food:chicken','₡120')}${row('🍚','Corner Kitchen','Nasi ikan · ₡180 · Hunger +45','food:fish','₡180')}${row('🍎','Market fruit pack','Buah segar · ₡80 · Hunger +20','food:fruit','₡80')}${row('🥤','Bottled water','Air mineral · ₡35 · Thirst +35','food:water','₡35')}${row('☕','High Street Café','Coffee · ₡60 · Thirst +15, Energy +10','food:drink','₡60')}${row('🥪','Corner deli sandwich','Sandwich · ₡95 · Hunger +25','food:sandwich','₡95')}</div><p class="fineprint">Virtual currency only. No real-money purchases here.</p>`;return;}
  if(app==='health'){body.innerHTML=`<div class="phone-widget"><small>CENTRAL CITY HEALTH SERVICE</small><h3>Take care of yourself.</h3><p>Jika kesehatan rendah, kunjungi rumah sakit. Kondisi warga dipantau selama bermain.</p>${needsSummary()}</div><div class="service-list">${row('🏥','Hospital check-up','₡180 · Health +45, Energy +15','health:check','₡180')}${row('💊','First-aid kit','₡90 · Health +20','health:kit','₡90')}${row('🛏️','Rest at home','Free · Energy +25','health:rest','FREE')}${row('🚑','Emergency treatment','₡350 · Restore health to 100','health:emergency','₡350')}</div><p class="fineprint">Layanan kesehatan merupakan simulasi gameplay, bukan layanan medis nyata.</p>`;return;}
  if(app==='travel'){body.innerHTML=`<div class="phone-widget"><small>CENTRAL STATION</small><h3>Next stop: elsewhere.</h3><p>Jaringan antarkota akan menghubungkan Central City dengan kota klub.</p></div><div class="service-list">${row('🚆','Northside','Train ticket · ₡100 · 2 clubs','ticket:north','₡100')}${row('🚆','Eastbank','Train ticket · ₡100 · 2 clubs','ticket:east','₡100')}${row('🏟️','Old Trafford','Stadion sudut barat laut · ₡100','ticket:stadium-ot','₡100')}${row('🏟️','GBK','Stadion sudut timur laut · ₡100','ticket:stadium','₡100')}${row('🏟️','Stadion Maguwo','Stadion sudut tenggara · ₡100','ticket:stadium-maguwo','₡100')}${row('🌾','Farmland','Ladang · peternakan · pekerjaan tani · ₡100','ticket:farm','₡100')}${row('🚆','Central City','Kembali ke pusat · ₡100','ticket:central','₡100')}${row('🚌','Away-day coach','Matchday supporter trip · ₡60','ticket:away','₡60')}${row('🎟','Central Ground','Automatic league match · ₡80','ticket:match','₡80')}</div><p class="fineprint">Tarif langsung dibayar dengan uang virtual lalu kamu tiba di tujuan. Mode solo: data tersimpan di perangkat ini.</p>`;return;}
  if(app==='football'){body.innerHTML=window.FTTRFootball?window.FTTRFootball.render(window.FTTRFootballTab||'league'):'<div class="message">Football engine is loading…</div><button class="solid-btn" data-action="stadium">GO TO CENTRAL GROUND</button>';return;}
  if(app==='jobs'){body.innerHTML=JOBSYS?JOBSYS.renderApp():'<div class="message">Memuat pekerjaan…</div>';return;}
  if(app==='housing'){body.innerHTML=housingHTML();return;}
  if(app==='profile'){body.innerHTML=profileHTML();return;}
  if(app==='wallet'){body.innerHTML=`<div class="balance-card"><small>AVAILABLE BALANCE</small><strong>₡ ${money.toLocaleString('id-ID')}</strong><small>VIRTUAL CURRENCY · NO CASH OUT</small></div><div class="phone-section-title">RECENT ACTIVITY</div><div class="message">Welcome bonus <b>+ ₡1.250</b></div><p class="fineprint">Saldo disimpan lokal di browser perangkat ini untuk prototype. Belum tersinkron antarperangkat.</p>`;return;}
  if(app==='store'){body.innerHTML=`<div class="phone-widget"><small>FVCKTHERULES ONLINE</small><h3>Website, berita,<br>diskusi, dan pesananmu.</h3><p>Semuanya dari web utama, dalam satu aplikasi.</p></div><div class="phone-section-title">APLIKASI <small>${STORE_LINKS.length}</small></div><div class="app-grid">${STORE_LINKS.map(([k,i,l],n)=>`<button class="app-icon${n===0?' hot':''}" data-action="store-link:${k}"><span>${i}</span><small>${l}</small></button>`).join('')}</div><div class="phone-section-title">DI DALAM KOTA</div>${row('↗','Masuk toko','Buka toko 3D (game) dan belanja langsung','enter-store','ENTER')}<p class="fineprint">Halaman dibuka dari website asli. Checkout, pelunasan, dan data pesanan tetap diproses oleh toko.</p>`;return;}
}
function openPhone(app='home'){trk('hp',app);try{localStorage.setItem('ftr.city.phoneSeen','1');}catch{}document.querySelector('.hud-actions .hbtn-gold')?.classList.remove('pulse');closePlace();$('#phoneOverlay').hidden=false;renderPhone(app);}
function closePhone(){$('#phoneOverlay').hidden=true;}
function openShop(url,title){const u=typeof url==='string'?url:'https://game.fucktherules.my.id/index.html';$('#shopOverlay').hidden=false;$('#shopTitle').textContent=(title||'FVCKTHERULES STORE').toUpperCase();$('#shopExternal').href=u;$('#shopFrame').src=u;}
function closeShop(){$('#shopOverlay').hidden=true;$('#shopFrame').src='about:blank';}
function openMap(){trk('peta','');
  const list=$('#mapList'),B={x1:-112,x2:258,z1:-66,z2:55.4},H=300,K=(H-16)/(B.z2-B.z1),Wc=Math.round((B.x2-B.x1)*K+16);
  const px=player?player.position.x:0,pz=player?player.position.z:0;
  const sorted=[...places].map(p=>({p,d:Math.hypot((p.fx??p.x)-px,(p.fz??p.z)-pz)})).sort((a,b)=>a.d-b.d);
  list.innerHTML='<div class="mm-wrap" id="mmWrap"><canvas id="mmCv" class="mm-cv"></canvas></div><div class="mm-hint">Geser peta · ketuk pin untuk ke sana · ketuk tanah kosong untuk berjalan</div><div class="mm-rows">'+sorted.map(({p,d})=>`<button class="map-row" data-map-place="${p.id}"><span class="pin">${String(p.name||'?').trim().charAt(0).toUpperCase()}</span><span><b>${p.name}</b><small>${p.type} · ${d<1000?Math.round(d)+' m':(d/1000).toFixed(1)+' km'}</small></span></button>`).join('')+'</div>';
  $('#mapOverlay').hidden=false;
  const cv=$('#mmCv'),dpr=Math.min(2,window.devicePixelRatio||1);cv.width=Wc*dpr;cv.height=H*dpr;cv.style.width=Wc+'px';cv.style.height=H+'px';
  const g=cv.getContext('2d');g.scale(dpr,dpr);
  const X=x=>8+(x-B.x1)*K,Z=z=>8+(z-B.z1)*K;
  g.fillStyle='#ece8d8';g.fillRect(0,0,Wc,H);
  g.fillStyle='#dcd8c6';g.fillRect(X(B.x1),Z(B.z1),(B.x2-B.x1)*K,(B.z2-B.z1)*K);
  g.fillStyle='#bfdcec';g.beginPath();g.ellipse(X(LAKE.x),Z(LAKE.z),LAKE.rx*K,LAKE.rz*K,0,0,7);g.fill();
  g.strokeStyle='#8c8a7e';g.setLineDash([6,4]);g.lineWidth=2;g.beginPath();g.moveTo(X(RAIL.x1),Z(RAIL.z));g.lineTo(X(RAIL.x2),Z(RAIL.z));g.stroke();g.setLineDash([]);
  g.lineCap=g.lineJoin='round';
  const road=(w,c)=>{g.strokeStyle=c;g.lineWidth=w;(LAYC.allEdges||LAYC.edges||[]).forEach(e=>{if(!e.pts||e.pts.length<2||e.lane)return;g.beginPath();e.pts.forEach((q,i)=>i?g.lineTo(X(q.x),Z(q.z)):g.moveTo(X(q.x),Z(q.z)));g.stroke();});};
  road(Math.max(4,6*K/2.3),'#a9a597');road(Math.max(2.6,4*K/2.3),'#fffdf3');
  g.fillStyle='rgba(17,17,17,.16)';(LAYC.lots||[]).forEach(l=>g.fillRect(X(l.x)-1,Z(l.z)-1,2,2));
  [[-69,-27,-66,-29],[160,202,-60.5,-23.5],[160,202,5,42]].forEach(r=>{g.fillStyle='rgba(17,17,17,.12)';g.fillRect(X(r[0]),Z(r[2]),(r[1]-r[0])*K,(r[3]-r[2])*K);});
  const pins=sorted.map(({p})=>({p,x:X(p.fx??p.x),y:Z(p.fz??p.z)}));
  g.font='800 9px Inter,sans-serif';g.textAlign='center';
  pins.forEach(({p,x,y})=>{g.fillStyle='#111';g.beginPath();g.arc(x,y,7,0,7);g.fill();g.strokeStyle='#fffdf3';g.lineWidth=1.5;g.stroke();g.fillStyle='#fffdf3';g.fillText(String(p.name||'?').trim().charAt(0).toUpperCase(),x,y+3);});
  const ux=X(px),uy=Z(pz);g.fillStyle='rgba(255,95,31,.28)';g.beginPath();g.arc(ux,uy,13,0,7);g.fill();g.fillStyle='#ff5f1f';g.strokeStyle='#fff';g.lineWidth=2.5;g.beginPath();g.arc(ux,uy,6,0,7);g.fill();g.stroke();
  const wrap=$('#mmWrap');requestAnimationFrame(()=>{wrap.scrollLeft=Math.max(0,ux-wrap.clientWidth/2);});
  cv.onclick=e=>{const r=cv.getBoundingClientRect(),cx=(e.clientX-r.left)*(Wc/r.width),cy=(e.clientY-r.top)*(H/r.height);let best=null,bd=18;pins.forEach(q=>{const d=Math.hypot(q.x-cx,q.y-cy);if(d<bd){bd=d;best=q;}});
    if(best){const p=best.p;$('#mapOverlay').hidden=true;flyOrWalk(p.fx??p.x,p.fz??p.z);openPlace(p);}else{const wx=(cx-8)/K+B.x1,wz=(cy-8)/K+B.z1;$('#mapOverlay').hidden=true;flyOrWalk(wx,wz);}};
}
const STORE_BASE='https://fucktherules.my.id';
const STORE_LINKS=[['web','🌐','Website','/'],['berita','📰','Berita','/berita'],['diskusi','💬','Diskusi','/diskusi'],['pantau','📍','Lacak','/pantau'],['resi','🧾','Cek Resi','/resi'],['pelunasan','💳','Pelunasan','/pelunasan'],['jurnal','📓','Jurnal','https://jurnal-fucktherules.my.id']];
const CLUBS=[['northside-fc','Northside FC'],['northside-athletic','Northside Athletic'],['eastbank-united','Eastbank United'],['eastbank-rovers','Eastbank Rovers']];
const GUESTNAME='WARGA_'+String(localStorage.getItem('fttr.city.guest')||'0000').replace(/[^0-9a-z]/gi,'').slice(-4).toUpperCase();
const profile=(()=>{try{return {name:GUESTNAME,club:'northside-fc',hair:'#29231f',shirt:'#fffdf3',skin:'#c98f68',...JSON.parse(localStorage.getItem('fttr.city.profile')||'{}')}}catch{return {name:GUESTNAME,club:'northside-fc',hair:'#29231f',shirt:'#fffdf3',skin:'#c98f68'}}})();
let home=(()=>{try{return JSON.parse(localStorage.getItem('fttr.city.home')||'null')}catch{return null}})();let tickets=Number(localStorage.getItem('fttr.city.tickets')||0),lastRest=0;
const RENT={room:['🛏','Kamar sewa',300,50,10],apt:['🏢','Apartemen',700,100,18]};
const clean=s=>String(s).replace(/[^\w .-]/g,'').slice(0,14)||'CITIZEN';
function saveProfile(){localStorage.setItem('fttr.city.profile',JSON.stringify(profile));}
function applyProfile(){if(!player)return;M['citizen-skin']?.color.set(profile.skin);M['citizen-shirt']?.color.set(profile.shirt);M['citizen-hair']?.color.set(profile.hair);const n=document.querySelector('#hudName');if(n)n.textContent=profile.name;}
const homeActive=()=>home&&home.until>Date.now();
const swatch=(k,list)=>`<div style="display:flex;gap:8px;margin:0 0 12px">${list.map(c=>`<button class="subtle-btn" style="background:${c};width:36px;min-height:36px;padding:0;${profile[k]===c?'outline:3px solid #111111':''}" data-action="style:${k}:${c}" aria-label="${k} ${c}"></button>`).join('')}</div>`;
function housingHTML(){return housingHTML0()+(HOUSING?HOUSING.phoneHTML(row):'');}
function housingHTML0(){return `<div class="phone-widget"><small>HOUSING</small><h3>${homeActive()?RENT[home.type][1]:'Belum punya tempat tinggal'}</h3><p>${homeActive()?'Sewa aktif sampai '+new Date(home.until).toLocaleDateString('id-ID')+'. Tidur memulihkan Energy dan Mood.':'Gunakan tempat istirahat publik gratis atau sewa tempat tinggal dengan uang virtual.'}</p>${needsSummary()}</div><div class="service-list">${row('🪑','Tempat istirahat publik','Gratis · Energy +15 · jeda 1 menit','house-rest','OPEN')}${homeActive()?row('😴','Tidur',`Energy +${RENT[home.type][3]} · Mood +${RENT[home.type][4]} · Hunger/Thirst −10`,'house-sleep','OPEN'):''}${Object.entries(RENT).map(([k,v])=>row(v[0],v[1],`₡${v[2]} / 7 hari · Energy +${v[3]} saat tidur`,'house-rent:'+k,'₡'+v[2])).join('')}</div><p class="fineprint">Uang virtual, tidak bisa ditarik. Sewa dan tidur masih tersimpan lokal di browser.</p>`;}
function profileHTML(){return `<div class="phone-widget"><small>CITIZEN PROFILE</small><h3>${profile.name}</h3><p>Klub: ${CLUBS.find(c=>c[0]===profile.club)?.[1]} · Tiket stadion: ${tickets}</p>${needsSummary()}</div><label class="mini-label" for="profName">NAMA TAMPILAN</label><input class="input" id="profName" maxlength="14" value="${profile.name}"><label class="mini-label" for="profClub">KLUB FAVORIT</label><select class="select" id="profClub">${CLUBS.map(c=>`<option value="${c[0]}" ${c[0]===profile.club?'selected':''}>${c[1]}</option>`).join('')}</select><span class="mini-label">RAMBUT</span>${swatch('hair',['#29231f','#7a4b2a','#d9b25f','#e8e2cc','#c4533f'])}<span class="mini-label">KAOS</span>${swatch('shirt',['#fffdf3','#c4533f','#4a6fa5','#e8e2cc','#2f3a34'])}<span class="mini-label">KULIT</span>${swatch('skin',['#f1c7a0','#d5a07b','#c98f68','#8d5a3c','#5a3a28'])}<button class="solid-btn acid" data-action="profile-save">SIMPAN PROFIL</button>`;}
function handleAction(action){if(!charMode&&/^(job-apply:|job-resign:|mission:|mission-cancel)/.test(action)){needChar('kerja');return;}if(action==='profile-save'){profile.name=clean($('#profName').value);profile.club=$('#profClub').value;saveProfile();applyProfile();window.FTTROnline?.hello?.();toast('Profil disimpan');renderPhone('profile');return;}
if(action.startsWith('style:')){const [,k,c]=action.split(':');profile[k]=c;saveProfile();applyProfile();renderPhone('profile');return;}
if(action==='house-rest'){if(Date.now()-lastRest<60000){toast('Tunggu sebentar sebelum istirahat lagi');return;}lastRest=Date.now();recoverNeed('energy',15);toast('Istirahat sebentar · Energy +15');renderPhone('housing');return;}
if(action==='house-sleep'&&homeActive()){const r=RENT[home.type];needs.energy=Math.min(100,needs.energy+r[3]);needs.mood=Math.min(100,needs.mood+r[4]);needs.hunger=Math.max(0,needs.hunger-10);needs.thirst=Math.max(0,needs.thirst-10);saveNeeds();updateNeedsUI();toast('Tidur nyenyak · Energy dan Mood naik');renderPhone('housing');return;}
if(action.startsWith('house-buy:')){const h=HOUSING&&HOUSING.byId.get(action.slice(10));if(h){const r=HOUSING.buy(h,{money,setMoney,toast});if(r.ok)renderPhone('housing');}return;}
if(action.startsWith('house-view:')){const p=places.find(q=>q.id===action.slice(11));if(p){closePhone();destination=new THREE.Vector3(p.fx,0,p.fz);openPlace(p);}return;}
if(action.startsWith('house-rent:')){const r=RENT[action.slice(11)];if(!r)return;if(money<r[2]){toast('Saldo tidak cukup');return;}setMoney(money-r[2]);home={type:action.slice(11),until:Date.now()+7*864e5};localStorage.setItem('fttr.city.home',JSON.stringify(home));toast('Sewa '+r[1]+' aktif 7 hari');renderPhone('housing');return;}if(action.startsWith('store-link:')){const l=STORE_LINKS.find(x=>x[0]===action.slice(11));if(l){closePhone();openShop(l[3].startsWith('http')?l[3]:STORE_BASE+l[3],l[2]);}return;}if(action.startsWith('football-')){const result=window.FTTRFootball?.handle(action);if(result?.msg)toast(result.msg);if(result?.rerender)renderPhone('football');return;}if(action==='send-chat'){const val=$('#chatDraft')?.value.trim();if(!val){toast('Tulis pesan terlebih dahulu');return;}const msg=document.createElement('div');msg.className='message';msg.innerHTML=`<b>YOU · JUST NOW</b>`;msg.append(document.createTextNode(val));$('#phoneBody').insertBefore(msg,$('#phoneBody').querySelector('.fineprint'));toast('Pesan tersimpan sebagai demo lokal');return;}
  if(action.startsWith('goto:')){const id=action.split(':')[1];const p=places.find(q=>q.id===id);closePhone();$('#mapOverlay').hidden=true;if(p){flyOrWalk(p.fx,p.fz);openPlace(p);}return;}
  if(action.startsWith('coming:')){showNotice('⇄',action.split(':')[1],'Kota ini sudah masuk dalam rancangan dunia, tetapi belum tersedia di prototype pertama.');return;}
  if(action.startsWith('food:')){const key=action.split(':')[1],items=FOOD_ITEMS;const item=items[key];if(!item)return;if(money<item.cost){toast('Saldo virtual tidak cukup');return;}setMoney(money-item.cost);recoverNeed(item.need,item.value);if(item.extra)Object.entries(item.extra).forEach(([k,v])=>recoverNeed(k,v));showNotice('＋','ORDER CONFIRMED',`${item.name}: ${item.need==='hunger'?'Hunger':'Thirst'} +${item.value}. Sisa saldo ₡${money.toLocaleString('id-ID')}.`);renderPhone('food');return;}
  if(action.startsWith('health:')){const key=action.split(':')[1],items={check:{name:'Hospital check-up',cost:180,health:45,energy:15},kit:{name:'First-aid kit',cost:90,health:20},rest:{name:'Rest at home',cost:0,energy:25},emergency:{name:'Emergency treatment',cost:350,health:100},ward:{name:'Ward bed rest',cost:60,health:25,energy:40}};const item=items[key];if(!item)return;if(money<item.cost){toast('Saldo virtual tidak cukup');return;}setMoney(money-item.cost);if(item.health===100)needs.health=100;else if(item.health)recoverNeed('health',item.health);if(item.energy)recoverNeed('energy',item.energy);saveNeeds();updateNeedsUI();showNotice('✚','HEALTH SERVICE',`${item.name} selesai. Health ${Math.round(needs.health)}/100 · Energy ${Math.round(needs.energy)}/100.`);renderPhone('health');return;}
  if(action.startsWith('ticket:')){const key=action.split(':')[1];if(key in DEST||key.startsWith('stadium')){closePhone();rideTo(key,100);return;}if(key==='away'){closePhone();rideTo('east',60);return;}if(key==='match'){if(money<80){toast('Saldo virtual tidak cukup');return;}setMoney(money-80);tickets++;localStorage.setItem('fttr.city.tickets',tickets);recoverNeed('mood',8);showNotice('🎟','TIKET PERTANDINGAN','Tiket Central Ground ditambahkan. Total tiketmu: '+tickets);return;}return;}
  if(action==='book-ride'){const sel=$('#rideDestination');const p=places.find(q=>q.id===sel?.value);if(money<100){toast('Saldo virtual tidak cukup');return;}setMoney(money-100);closePhone();if(p){destination=new THREE.Vector3(p.fx,0,p.fz);openPlace(p);}toast('Ride booked · tarif demo ₡100');return;}
  if(action.startsWith('job-apply:')){JOBSYS?.apply(action.split(':')[1]);return;}if(action.startsWith('job-resign:')){JOBSYS?.resign(action.split(':')[1]);return;}if(action.startsWith('mission:')){JOBSYS?.start(action.split(':')[1]);return;}if(action==='mission-cancel'){JOBSYS?.cancel();return;}
  if(action==='enter-store'){closePhone();if(isInside){toast('Kamu sudah berada di dalam store');return;}const p=places.find(q=>q.id==='fttr');destination=new THREE.Vector3(p.x,0,p.z+2.5);openPlace(p);return;}
  if(action==='open-shop'){openShop();return;}if(action==='stadium'){closePhone();const p=places.find(q=>q.id==='stadium');destination=new THREE.Vector3(p.x,0,p.z+4);openPlace(p);return;}
}
function bindUI(){ {let tries=0;const boot=()=>{if(++tries>60)return;if(!cityGroup||!player)return setTimeout(boot,1000);import('./city-stands.js?v=8').then(m=>{const ST=m.createStands({THREE,cityGroup,camera,solids,places,pickables,blocked:(x,z,mm)=>blocked(x,z,mm),roadDist:(x,z)=>LAYC.roadDist(x,z),toast,shop:()=>window.FTTRShopEnsure?window.FTTRShopEnsure():import('./fttr-shop.js?v=33')});ST.build();window.FTTRStands=ST;}).catch(e=>console.warn('stand gagal',e));import('./city-pitch.js?v=2').then(m=>{const P=m.createPitch({THREE,cityGroup,solids,getPlayer:()=>player,getCamera:()=>camera,toast,roadDist:(x,z)=>LAYC.roadDist(x,z),center:PITCH_C});window.FTTRPenalty=P;window.FTTRPitch=P;}).catch(e=>console.warn('lapangan gagal',e));};setTimeout(boot,1500);} try{const tb=document.querySelector('[data-tryon]');if(tb)tb.onclick=()=>loadTryOn().then(t=>t.open()).catch(e=>console.warn('kaos',e));}catch(e){} $('#phoneBtn').onclick=()=>openPhone();$('#phoneClose').onclick=closePhone;$('#phoneHome').onclick=()=>renderPhone('home');$('#phoneHome').ondblclick=closePhone;$('#phoneOverlay').addEventListener('click',e=>{if(e.target.id==='phoneOverlay')closePhone();});$('#phoneBody').addEventListener('click',e=>{const app=e.target.closest('[data-open-app]');if(app){renderPhone(app.dataset.openApp);return;}const a=e.target.closest('[data-action]');if(a)handleAction(a.dataset.action);});$('#mapBtn').onclick=openMap;$('#zoomIn').onclick=()=>applyZoom(cameraZoom+.15);$('#zoomOut').onclick=()=>applyZoom(cameraZoom-.15);$('#cameraReset').onclick=resetCamera;$('#cameraFollow').onclick=()=>{cameraFollow=!cameraFollow;if(cameraFollow)resetCamera();else{$('#cameraFollow').classList.remove('active');toast('Kamera bebas · geser untuk melihat kota');}};$('#needsAction').onclick=()=>openPhone(needs.health<35?'health':'food');$('#mapClose').onclick=()=>$('#mapOverlay').hidden=true;$('#mapOverlay').addEventListener('click',e=>{if(e.target.id==='mapOverlay')$('#mapOverlay').hidden=true;});$('#mapList').addEventListener('click',e=>{const b=e.target.closest('[data-map-place]');if(!b)return;const p=places.find(q=>q.id===b.dataset.mapPlace);if(!p){$('#mapOverlay').hidden=true;showNotice('⇄',b.dataset.mapPlace,'Kota ini belum tersedia di prototype.');return;}$('#mapOverlay').hidden=true;destination=new THREE.Vector3(p.fx,0,p.fz);openPlace(p);});$('#placeClose').onclick=closePlace;$('#placeEnter').onclick=enterPlace;$('#exitBuilding').onclick=exitStore;$('#viewTop')?.addEventListener('click',()=>setTopView(!topView));$('#shopClose').onclick=closeShop;$('#noticeClose').onclick=()=>$('#noticeModal').hidden=true;$('#noticeModal').addEventListener('click',e=>{if(e.target.id==='noticeModal')$('#noticeModal').hidden=true;});document.querySelectorAll('.quickbar [data-app]').forEach(b=>b.onclick=()=>{if(b.dataset.app==='map')openMap();else if(b.dataset.app==='phone')openPhone();else openPhone(b.dataset.app);});document.addEventListener('keydown',e=>{if(e.key==='Escape'){closePhone();closePlace();$('#mapOverlay').hidden=true;$('#noticeModal').hidden=true;closeShop();}});
  $('#gfxBtn')?.addEventListener('click',()=>{gfxMode=gfxMode==='pixel'?'hd':'pixel';try{localStorage.setItem('fttr.city.gfx2',gfxMode);}catch{}resize();toast(gfxMode==='pixel'?'Gambar: semi-pixel':'Gambar: HD halus (aktif penuh setelah muat ulang)');});
}
async function init(){setMoney(money);bindUI();try{THREE=await import('https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.min.js');}catch(e){$('#toast').textContent='3D engine gagal dimuat. Periksa koneksi internet.';$('#toast').classList.add('show');const bs=$('#boot small');if(bs)bs.textContent='3D engine gagal dimuat. Periksa koneksi internet lalu muat ulang.';return;}
  /* GRAFIS BARU (percobaan, bisa dicabut: KEMBALIKAN-GRAFIS.md) */
  let GM=null,GRF=null;try{GM=await import('./grafis.js?v=2');if(GM.grafisBaru())GRF=GM.createGrafis(THREE,{warna:'.86'});}catch(e){console.warn('grafis baru gagal, memakai tampilan lama',e);GRF=null;}
  WLD=createWorld({THREE,group:()=>cityGroup,RND,solids,VR:LAYC.nodes.filter((n,i)=>LAYC.deg(i)===1&&n.z>50).map(n=>n.x),layout:LAYC,RIVER_HW,LAKE,SITES,boundary:(x,z)=>{let b=null,bd=1e9;LAYC.nodes.forEach((n,i)=>{if(LAYC.deg(i)!==1||!LAYC.onB(n))return;const d=Math.hypot(n.x-x,n.z-z);if(d<bd){bd=d;b=n;}});return b&&bd<90?[b.x,b.z]:null;},gable,sign,faceRot,warp:WARPF,regPlace,addPick:h=>pickables.push(h)});
  scene=new THREE.Scene();scene.background=new THREE.Color('#9fdcf6');scene.fog=new THREE.Fog('#9fdcf6',105,200);camera=camO=new THREE.OrthographicCamera(-18,18,18,-18,.1,200),camP=new THREE.PerspectiveCamera(60,1,.2,900);camera.position.set(CAM_OFF[0],CAM_OFF[1],CAM_OFF[2]);camera.zoom=BASE_ZOOM;cameraTarget=new THREE.Vector3(0,0,0);camera.lookAt(cameraTarget);raycaster=new THREE.Raycaster();pointer=new THREE.Vector2();renderer=new THREE.WebGLRenderer({canvas,antialias:gfxMode!=='pixel'&&Math.min(devicePixelRatio||1,2)<1.8,alpha:false,powerPreference:'high-performance'});renderer.setPixelRatio(1);renderer.setSize(innerWidth,innerHeight,false);renderer.shadowMap.enabled=true;renderer.shadowMap.type=matchMedia('(pointer:coarse)').matches?THREE.PCFShadowMap:THREE.PCFSoftShadowMap;renderer.shadowMap.autoUpdate=false;renderer.shadowMap.needsUpdate=true;renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.2;
  scene.add(new THREE.HemisphereLight('#fff6e2','#86b07a',2.3));sunLight=new THREE.DirectionalLight('#fff1cf',2.6);sunLight.position.set(-12,24,12);sunLight.castShadow=true;sunLight.shadow.mapSize.set(matchMedia('(pointer:coarse)').matches?1024:2048,matchMedia('(pointer:coarse)').matches?1024:2048);{const SR=matchMedia('(pointer:coarse)').matches?26:32;sunLight.shadow.camera.left=-SR;sunLight.shadow.camera.right=SR;sunLight.shadow.camera.top=SR;sunLight.shadow.camera.bottom=-SR;}sunLight.shadow.camera.far=120;scene.add(sunLight,sunLight.target);
  if(GRF)try{GM.pasangCity(THREE,GRF,{renderer,scene,sun:sunLight,hemi:scene.children.find(o=>o.isHemisphereLight),mobile:COARSE,inside:()=>isInside,light:()=>quality==='ringan',pos:()=>player?player.position:cameraTarget});const r0=renderer.render.bind(renderer);renderer.render=(s,c)=>{if(s===scene)GRF.frame(c);return r0(s,c);};}catch(e){console.warn('grafis baru',e);}
  if(GM)GM.panelGrafis(GRF);
  buildViewUI();if(/[?&](exportmap|mapmsg)/.test(location.search)){let n=0;const iv=setInterval(()=>{n++;if(places.length&&renderer&&scene&&cityGroup){clearInterval(iv);setTimeout(()=>{try{/[?&]mapmsg/.test(location.search)?sendMapToParent():exportMap();}catch(e){console.error(e);}},1500);}else if(n>60)clearInterval(iv);},800);}createCity();if(!/[?&]nomerge\b/.test(location.search)){try{MERGER=createMerger({THREE,root:cityGroup,pickables});}catch(e){console.warn('merger',e);}}PROG=createProgress({THREE,places,group:()=>cityGroup,toast,enterStore:()=>enterStore(),lookup:m=>import('./city-orders.js?v=1').then(x=>x.openOrderLookup(m,{toast})).catch(e=>{console.warn(e);toast('Belum bisa dibuka');}),goto:p=>{flyOrWalk(p.fx,p.fz);openPlace(p);}});window.FTRProgress=PROG;if(!(window.FTR_CITY_FIREBASE&&window.FTR_CITY_FIREBASE.projectId))PROG.init();import('./city-feed.js?v=3').then(m=>m.startFeed(PROG)).catch(e=>console.warn('feed',e));import('./city-gallery.js?v=8').then(m=>{GAL=m.createGallery({THREE,places,group:()=>cityGroup,toast,focus:(x,z)=>{if(typeof x!=='number'||typeof z!=='number')return;cameraTarget||=new THREE.Vector3();cameraFollow=false;cameraTarget.set(x,0,z);}});return GAL.start();}).catch(e=>console.warn('gallery',e));createBotWorkers();createInterior();createPlayer();loadGameV38Avatar();syncKaos();safeSpawn();createTapMarker();
  JOBSYS=createJobs({THREE,scene,player:()=>player,places:()=>places,houseSpots,blocked,toast,showNotice,closePhone,cancelDest:()=>{destination=null;},isInside:()=>isInside,needs,saveNeeds,updateNeedsUI,getMoney:()=>money,setMoney,online:()=>window.FTTROnline,rerender:()=>{if(!$('#phoneOverlay').hidden)renderPhone('jobs');},setRide,setHeld,farm:farmPtsWorld,warp:WARPF,streetPts:jobStreetPts,corners:jobCorners,makeVehicleModel,project:projectToScreen});
  $('#mCancel')?.addEventListener('click',()=>JOBSYS.cancel());
  resize();window.FTTRArt?.init({THREE,scene,camera,cityGroup,pickables,solids,surfaces:warpSurf(),lots:LAYC.lots,places:places.filter(p=>p.kind==='building'&&!p.id.startsWith('stadium')),canvas,getPlayer:()=>player,getCamera:()=>camera,getPerspectiveCamera:()=>camP,setCamera:c=>{camera=c;camera.up.set(0,1,0);camera.updateProjectionMatrix();cameraFollow=false;},getInput:()=>({keys:[...keys],joyVec,mv:MV}),moveMode:()=>moveMode,motionOn,motionRestore,getViewH:()=>viewH,raycastFrom:e=>{worldFromEvent(e);return raycaster;},blocked,roadDist:(x,z)=>LAYC.roadDist(x,z),edges:LAYC.edges,water:(x,z)=>LAYC.riverDist(x,z)<RIVER_HW+1.6||LAYC.lakeIn(x,z,2.5),keepOut:[[RAIL.x1,RAIL.x2,RAIL.z-RAIL.hz,RAIL.z+RAIL.hz],[PITCH_C.x-9.6,PITCH_C.x+9.6,PITCH_C.z-5.6,PITCH_C.z+5.6],SITES.plaza.r,SITES.court.r,...SITES.ponds.map(p=>[p.x-p.rx-2,p.x+p.rx+2,p.z-p.rz-2,p.z+p.rz+2]),...WLD.reserved],cancelDest:()=>{destination=null;},api:()=>window.FTTROnline?.api||'',profile,guest:localStorage.getItem('fttr.city.guest')||'',toast,getFollow:()=>cameraFollow,setFollow:v=>{cameraFollow=v;},isInside:()=>isInside});canvas.addEventListener('pointerdown',pointerDown);canvas.addEventListener('pointermove',pointerMove);canvas.addEventListener('pointerup',pointerUp);canvas.addEventListener('pointercancel',()=>{dragState=null;});canvas.addEventListener('wheel',e=>{e.preventDefault();applyZoom(cameraZoom+(e.deltaY<0?.1:-.1));},{passive:false});canvas.addEventListener('touchmove',touchPinch,{passive:false});window.addEventListener('resize',resize);addEventListener('keydown',e=>{if(/INPUT|SELECT|TEXTAREA/.test(e.target.tagName))return;const k=e.key.toLowerCase();if(k==='shift')shiftHeld=true;if('wasd'.includes(k)&&k.length===1||k.startsWith('arrow')){keys.add(k);e.preventDefault();}});addEventListener('keyup',e=>{const k=e.key.toLowerCase();if(k==='shift')shiftHeld=false;keys.delete(k);});addEventListener('blur',()=>{keys.clear();shiftHeld=false;});
  {const joy=$('#joy'),knob=$('#joyKnob');let act=null;const mv=e=>{const r=joy.getBoundingClientRect();let x=(e.clientX-r.left-r.width/2)/(r.width/2),y=(e.clientY-r.top-r.height/2)/(r.height/2);const m=Math.hypot(x,y);if(m>1){x/=m;y/=m;}joyVec=m>.2?{x,y}:null;{const R=Math.max(30,r.width/2-10);knob.style.transform=`translate(${x*R}px,${y*R}px)`;};};const end=()=>{act=null;joyVec=null;knob.style.transform='';};joy.addEventListener('pointerdown',e=>{act=e.pointerId;joy.setPointerCapture(act);mv(e);});joy.addEventListener('pointermove',e=>{if(act===e.pointerId)mv(e);});joy.addEventListener('pointerup',end);joy.addEventListener('pointercancel',end);}
  try{HOUSING=createHousing({lots:LAYC.lots,village:WLD.villageHouses||[],layout:LAYC,regPlace});}catch(e){console.error('hunian gagal',e);}
  {const seen=new Set();scene.traverse(o=>{[].concat(o.material||[]).forEach(m=>{if(m&&m.polygonOffset&&m.polygonOffsetFactor&&!seen.has(m)){seen.add(m);POMATS.push([m,m.polygonOffsetFactor]);}});});POBASE=Math.max(1,BASE_ZOOM*renderer.domElement.height);fitView();}
  applyProfile();updateNeedsUI();$('#cameraFollow')?.classList.add('active');buildMoveUI();renderer.setAnimationLoop(animate);setTimeout(()=>$('#hint')?.classList.add('hide'),9000);setTimeout(()=>$('#boot')?.classList.add('done'),250);toast('Selamat datang di FVCKTHERULES CITY');}
init();
