import {PPM,createSpray,sprayBar,rayDir,hitSurf,camDir,drawStroke} from './city-v38-spray.js?v=3';
import {createGuide} from './city-v38-guide.js?v=1';

const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const approach=(a,b,k,dt)=>a+(b-a)*Math.min(1,k*dt);
const toDataURL=blob=>new Promise((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(String(r.result));r.onerror=()=>reject(r.error||new Error('Gagal membaca gambar'));r.readAsDataURL(blob);});

export function createGraffitiVR(C,surfaces){
  let active=null,ctl=null,ui=null,guide=null,camera=null,oldCamera=null,oldFollow=true,oldVisible=true;
  let yaw=0,pitch=.2,pointer=null,look=null,closeArmed=false,uiOptions=null,vx=0,vz=0,liveSnapshot=null;
  const canvas=C.canvas,player=C.getPlayer();
  const listAll=()=>C.getSurfaces?C.getSurfaces():surfaces;
  const wallsNow=()=>{const l=listAll().filter(s=>s.kind==='graffiti'&&s.W&&s.H&&s.len&&s.h&&s.ux!==undefined);l.forEach(s=>{if(!s.wall)s.wall=adapterFor(s);});return l;};
  let camD=2.8;
  const FWD=()=>[Math.sin(yaw),-Math.cos(yaw)],RGT=()=>[Math.cos(yaw),Math.sin(yaw)];

  function setAim(){
    if(!camera||!player)return;
    const f=FWD(),r=RGT(),px=player.position.x,pz=player.position.z,off=.5,h=1.95;
    let want=2.8;
    for(;want>.9;want-=.1){if(!C.blocked||!C.blocked(px-f[0]*want+r[0]*off,pz-f[1]*want+r[1]*off,.2))break;}
    camD+=(want-camD)*(want<camD?1:.12);
    camera.position.set(px-f[0]*camD+r[0]*off,h,pz-f[1]*camD+r[1]*off);
    const d=camDir(yaw,pitch);
    camera.lookAt(camera.position.x+d[0],camera.position.y+d[1],camera.position.z+d[2]);
    camera.updateMatrixWorld();
  }
  function hitOn(e,sf){
    if(!camera||!sf)return null;
    const r=canvas.getBoundingClientRect();
    const nx=((e.clientX-r.left)/Math.max(1,r.width))*2-1;
    const ny=1-((e.clientY-r.top)/Math.max(1,r.height))*2;
    const dir=rayDir(yaw,pitch,camera.fov,camera.aspect,nx,ny);
    return hitSurf(sf,{x:camera.position.x,y:camera.position.y,z:camera.position.z},dir);
  }
  function closestHit(e){
    let best=null;
    for(const sf of wallsNow()){
      const h=hitOn(e,sf);
      if(h&&h.t<7&&(!best||h.t<best.h.t))best={sf,h};
    }
    return best;
  }
  function drawLive(){
    if(active&&active.tex)active.tex.needsUpdate=true;
    if(active&&C.repaintArtwork)C.repaintArtwork(active);
  }
  function ensureLive(sf){
    if(!sf.liveCanvas){
      sf.liveCanvas=document.createElement('canvas');
      sf.liveCanvas.width=sf.cw;sf.liveCanvas.height=sf.ch;
      sf.liveCtx=sf.liveCanvas.getContext('2d');
    }
    return sf.liveCtx;
  }
  function adapterFor(sf){
    const imgs=new Map();
    return {
      imgs,
      preview:null,
      touch:()=>{if(C.repaintArtwork)C.repaintArtwork(sf);},
      async submit(kind,box,blob){
        const img=await toDataURL(blob);
        const base=C.api&&C.api();
        if(base){
          try{
            const r=await fetch(base+'/api/art',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({
              guest:C.guest,name:(C.profile&&C.profile.name)||'Visitor',surface:sf.id,
              kind,editor:'v38',x:Math.round(box.x),y:Math.round(box.y),
              w:Math.round(box.w),h:Math.round(box.h),surfaceW:sf.W,surfaceH:sf.H,img
            })});
            const j=await r.json();
            if(!r.ok||!j.work||!j.work.id)throw new Error(j.error||('HTTP '+r.status));
            return {...j.work,seq:Date.now(),editor:'v38',x:box.x,y:box.y,w:box.w,h:box.h};
          }catch(e){if(C.toast)C.toast('Server grafiti tidak terjangkau; disimpan lokal.');}
        }
        return {id:'L'+Date.now().toString(36)+Math.random().toString(36).slice(2,7),seq:Date.now(),kind,editor:'v38',x:box.x,y:box.y,w:box.w,h:box.h};
      },
      async addLocal(meta,blob){
        const data=await toDataURL(blob);
        const work={...meta,editor:'v38',surface:sf.id,owner:(C.profile&&C.profile.name)||'Visitor',at:new Date().toISOString()};
        if(C.addV38Work)C.addV38Work(sf,work,data,imgs);
      },
      async sync(){return true;}
    };
  }

  const sink={
    reset(){
      if(!active)return;
      const g=ensureLive(active);g.clearRect(0,0,active.cw,active.ch);liveSnapshot=null;drawLive();
    },
    begin(stk){
      if(!active)return;
      if(stk.tool!=='pilox'){
        const cv=document.createElement('canvas');cv.width=active.cw;cv.height=active.ch;
        cv.getContext('2d').drawImage(active.liveCanvas,0,0);liveSnapshot=cv;
      }else liveSnapshot=null;
    },
    seg(stk,from){
      if(!active)return;
      const g=ensureLive(active);
      if(stk.tool==='pilox')drawStroke(g,stk,from);
      else{
        g.clearRect(0,0,active.cw,active.ch);
        if(liveSnapshot)g.drawImage(liveSnapshot,0,0);
        drawStroke(g,stk,0);
      }
      drawLive();
    },
    full(stk){
      if(!active)return;
      drawStroke(ensureLive(active),stk,0);drawLive();
    }
  };

  function selectWall(sf){
    if(!sf||sf===active)return true;
    if(ctl&&(ctl.dirty()||ctl.busy)){ui&&ui.say('Tempel dulu sebelum pindah tembok.');return false;}
    active=sf;ctl.retarget(sf);ui&&ui.say('Sekarang: '+sf.name);return true;
  }
  function requestClose(){
    if(!ctl||!ui)return;
    if(ctl.busy){ui.say('Tunggu proses simpan selesai.');return;}
    if(ctl.dirty()&&!closeArmed){closeArmed=true;if(uiOptions)uiOptions.closeArmed=true;ui.say('Ada gambar belum disimpan. Tekan ✕ sekali lagi untuk membuang.');ui.redraw();return;}
    finish();
  }
  function finish(){
    if(ctl){ctl.end();ctl.discard();}
    if(guide)guide.destroy();
    if(ui)ui.destroy();
    if(player)player.visible=oldVisible;
    if(camera&&oldCamera){
      camera.fov=oldFov;camera.near=oldNear;camera.far=oldFar;camera.updateProjectionMatrix();
      C.setCamera(oldCamera);
    }
    C.setFollow(oldFollow);
    active=null;ctl=null;ui=null;guide=null;camera=null;uiOptions=null;pointer=null;look=null;vx=vz=0;
    document.body.classList.remove('street-art');
    C.onClosed&&C.onClosed();
  }
  let oldFov=60,oldNear=.2,oldFar=900;
  function enter(sf){
    if(!sf||!wallsNow().includes(sf)||ctl)return false;
    active=sf;oldCamera=C.getCamera();oldFollow=C.getFollow?C.getFollow():true;oldVisible=player.visible;
    camera=C.getPerspectiveCamera()||oldCamera;
    oldFov=camera.fov;oldNear=camera.near;oldFar=camera.far;
    C.cancelDest&&C.cancelDest();C.setFollow(false);C.setCamera(camera);
    camera.near=.15;camera.far=260;camera.updateProjectionMatrix();
    yaw=Math.atan2(-sf.nx,sf.nz);pitch=-.06;vx=vz=0;closeArmed=false;camD=2.8;
    if(player){player.visible=true;player.rotation.y=Math.atan2(-sf.nx,-sf.nz);}
    setAim();document.body.classList.add('street-art');
    ctl=createSpray({W:sf.W,H:sf.H,wall:sf.wall,sink,settleMs:150});
    const options={closeArmed:false,onClose:requestClose,onPaste:()=>{closeArmed=false;options.closeArmed=false;options.redraw&&options.redraw();}};uiOptions=options;
    options.noHand=true;ui=sprayBar(ctl,options);
    options.redraw=ui.redraw;
    guide=createGuide({
      T:C.THREE,group:C.cityGroup,surfs:wallsNow(),el:ui.el,
      hit:(e,s)=>hitOn(e,s),
      centre:()=>{
        const r=canvas.getBoundingClientRect(),h=closestHit({clientX:r.left+r.width/2,clientY:r.top+r.height/2});
        return {sf:active,s:h?h.h.s:active.len/2,y:h?h.h.y:1.6};
      },
      say:t=>ui.say(t),
      onEdit:()=>{ctl.end();pointer=null;look=null;ui.closePanel();},
      look:()=>{}
    });
    options.guide=guide;
    ui.say('Kamera terkunci menghadap tembok. Geser di tembok untuk melukis. Joystick untuk melangkah ke samping/maju-mundur.');
    return true;
  }
  /* v41: tembok-tembok satu halaman (courtyard-N-*) menyambung. Saat goresan melewati sudut, goresan di tembok lama
     otomatis ditempel, lalu dilanjutkan seketika di tembok sebelahnya (tanpa jari diangkat). */
  const courtOf=sf=>{const m=/^(courtyard-\d+|f(?=-))-/.exec(sf&&sf.id||'');return m?m[1]:null;};
  const sameCourt=(a,b)=>!!a&&!!b&&courtOf(a)&&courtOf(a)===courtOf(b);
  let hopping=false;
  function hop(next){
    if(hopping||!ctl)return;hopping=true;ctl.end();
    Promise.resolve(ctl.dirty()?ctl.paste():null).catch(()=>{}).then(()=>{
      if(!ctl||!pointer||!pointer.drawing)return;
      if(ctl.dirty()){ui&&ui.say('Gagal menempel; goresan berhenti di sudut.');return;}
      const h=pointer.ev?hitOn(pointer.ev,next):null;if(!h)return;
      active=next;ctl.retarget(next);ctl.begin(h.px,h.py);ui&&ui.redraw&&ui.redraw();
    }).finally(()=>{hopping=false;});
  }
  function pointerDown(e){
    if(!ctl)return false;
    canvas.setPointerCapture&&canvas.setPointerCapture(e.pointerId);
    if(guide&&guide.down(e)){pointer={id:e.pointerId,guide:true};return true;}
    if(ctl.mode!=='hand'){
      const hit=closestHit(e);
      if(hit&&selectWall(hit.sf)){
        ctl.begin(hit.h.px,hit.h.py);pointer={id:e.pointerId,drawing:true,ev:e};return true;
      }
    }
    pointer={id:e.pointerId,idle:true};return true;
  }
  function pointerMove(e){
    if(!ctl)return false;
    if(guide&&guide.move(e))return true;
    if(look&&look.id===e.pointerId){
      const dx=e.clientX-look.x,dy=e.clientY-look.y;
      yaw-=dx*.006;pitch=clamp(pitch+dy*.004,-.85,.85);
      look.x=e.clientX;look.y=e.clientY;setAim();return true;
    }
    if(pointer&&pointer.id===e.pointerId&&pointer.drawing&&ctl.mode!=='hand'){
      pointer.ev=e;
      if(hopping)return true;
      const hit=closestHit(e);
      if(hit&&hit.sf!==active&&sameCourt(active,hit.sf)){hop(hit.sf);return true;}   // v41: goresan terus melewati sudut tembok
      if(hit&&selectWall(hit.sf)){ctl.move(hit.h.px,hit.h.py,e.clientX,e.clientY);}
      return true;
    }
    return false;
  }
  function pointerUp(e){
    if(!ctl)return false;
    if(guide&&guide.up(e)){pointer=null;return true;}
    if(pointer&&pointer.id===e.pointerId){
      if(pointer.drawing)ctl.end();
      if(look&&look.id===e.pointerId)look=null;
      pointer=null;return true;
    }
    return false;
  }
  function move(dt){
    if(!ctl||!player)return;
    const inp=C.getInput?C.getInput():{},keys=new Set(inp.keys||[]),j=inp.joyVec||null;
    const k={w:keys.has('w'),a:keys.has('a'),s:keys.has('s'),d:keys.has('d'),
      arrowup:keys.has('arrowup'),arrowdown:keys.has('arrowdown'),
      arrowleft:keys.has('arrowleft'),arrowright:keys.has('arrowright')};
    const ix=(k.d?1:0)-(k.a?1:0)+(j?j.x:0);
    const iz=(k.w||k.arrowup?1:0)-(k.s||k.arrowdown?1:0)-(j?j.y:0);
    const fx=Math.sin(yaw),fz=-Math.cos(yaw),rx=Math.cos(yaw),rz=Math.sin(yaw);
    let dx=fx*iz+rx*ix,dz=fz*iz+rz*ix,m=Math.hypot(dx,dz);
    if(m>1){dx/=m;dz/=m;m=1;}
    vx=approach(vx,dx*3.6,m>.08?9:13,dt);
    vz=approach(vz,dz*3.6,m>.08?9:13,dt);
    const nx=player.position.x+vx*dt,nz=player.position.z+vz*dt;
    if(!C.blocked||!C.blocked(nx,player.position.z,.34))player.position.x=nx;else vx=0;
    if(!C.blocked||!C.blocked(player.position.x,nz,.34))player.position.z=nz;else vz=0;
    if(Math.hypot(vx,vz)>.1&&pointer&&pointer.drawing&&pointer.ev){
      const hit=closestHit(pointer.ev);
      if(hit){selectWall(hit.sf);ctl.move(hit.h.px,hit.h.py,pointer.ev.clientX,pointer.ev.clientY);}
    }
    if(player)player.rotation.y=Math.atan2(Math.sin(yaw),-Math.cos(yaw));
    setAim();
  }
  function update(){if(ctl)setAim();}
  return {
    get on(){return !!ctl;},
    enter,update,move,pointerDown,pointerMove,pointerUp,
    close:requestClose,
    get activeSurface(){return active;}
  };
}
