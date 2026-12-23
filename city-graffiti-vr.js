import {PPM,createSpray,sprayBar,rayDir,hitSurf,camDir,drawStroke,distK,solidify,strokeBox} from './city-v38-spray.js?v=36';
import {createGuide} from './city-v38-guide.js?v=4';

const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const approach=(a,b,k,dt)=>a+(b-a)*Math.min(1,k*dt);
const toDataURL=blob=>new Promise((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(String(r.result));r.onerror=()=>reject(r.error||new Error('Gagal membaca gambar'));r.readAsDataURL(blob);});

export function createGraffitiVR(C,surfaces){
  let active=null,ctl=null,ui=null,guide=null,camera=null,oldCamera=null,oldFollow=true,oldVisible=true;
  let ptrs=new Map(),two=false,camH=1.6,camY=1.6,hdir=0,yaw=0,pitch=.2,pointer=null,look=null,closeArmed=false,uiOptions=null,vx=0,vz=0,liveSnapshot=null,cpos=null,fx=null,lastT=0;
  const canvas=C.canvas,player=C.getPlayer();
  const listAll=()=>C.getSurfaces?C.getSurfaces():surfaces;
  const wallsNow=()=>{const l=listAll().filter(s=>s.kind==='graffiti'&&s.W&&s.H&&s.len&&s.h&&s.ux!==undefined);l.forEach(s=>{if(!s.wall)s.wall=adapterFor(s);});return l;};
  /* v45: kamera = mata orang pertama (tinggi 1,6 m, karakter disembunyikan) PERSIS seperti game (outdoor.js mode lukis). */
  function setAim(){
    if(!camera||!player)return;
    const now=performance.now(),dt=lastT?Math.min(.1,(now-lastT)/1000):.016;lastT=now;
    if(!cpos)cpos={x:player.position.x,z:player.position.z};
    else{cpos.x=approach(cpos.x,player.position.x,10,dt);cpos.z=approach(cpos.z,player.position.z,10,dt);}
    const fov=clamp(2*Math.atan(Math.tan(75*Math.PI/360)/Math.max(.2,camera.aspect))*180/Math.PI,62,95);
    if(Math.abs(camera.fov-fov)>.02){camera.fov=fov;camera.updateProjectionMatrix();}
    const d=camDir(yaw,pitch);
    if(hdir)camH=clamp(camH+hdir*1.3*dt,.25,Math.max(1.6,(active&&active.h)||1.6));camY=approach(camY,camH,10,dt);   // v75: naik/turun kamera saja (karakter tetap di tanah)
    camera.position.set(cpos.x,camY,cpos.z);
    camera.lookAt(cpos.x+d[0],camY+d[1],cpos.z+d[2]);
    camera.updateMatrixWorld();
  }
  /* kaleng pilox / kuas / pena / penghapus di depan kamera + cincin kursor di tembok (sama dengan game) */
  function buildFx(){
    const T=C.THREE,grp=C.cityGroup,basic=o=>new T.MeshBasicMaterial(o);
    const cyl=(rt,rb,len,col,x,y,z,g,seg)=>{const m=new T.Mesh(new T.CylinderGeometry(rt,rb,len,seg||10),basic({color:col}));m.position.set(x,y,z);g.add(m);return m;};
    const bx=(w,h,d,col,x,y,z,g)=>{const m=new T.Mesh(new T.BoxGeometry(w,h,d),basic({color:col}));m.position.set(x,y,z);g.add(m);return m;};
    const ring=new T.Mesh(new T.RingGeometry(.85,1,28),basic({color:0xffffff,transparent:true,opacity:.85,depthTest:false,side:T.DoubleSide}));ring.visible=false;ring.renderOrder=20;grp.add(ring);
    const can=new T.Group();cyl(.035,.035,.17,0xd8282b,0,0,0,can,12).rotation.x=Math.PI/2;cyl(.03,.03,.045,0x2b2b2b,0,0,.1,can,12).rotation.x=Math.PI/2;bx(.02,.02,.03,0xdddddd,0,0,.13,can);can.visible=false;grp.add(can);
    const held=()=>{const g=new T.Group();g.visible=false;grp.add(g);return g;},rod=(g,r,len,col,z)=>{const m=cyl(r,r,len,col,0,0,z,g,10);m.rotation.x=Math.PI/2;return m;};
    const tools={kuas:held(),pena:held(),hapus:held()},paint=[];
    rod(tools.kuas,.016,.15,0xb07a3f,-.1);bx(.1,.028,.035,0xc9ced3,0,0,-.01,tools.kuas);paint.push(bx(.095,.024,.06,0x111111,0,0,.037,tools.kuas));
    paint.push(rod(tools.pena,.028,.15,0x111111,-.06));rod(tools.pena,.031,.035,0xf2f2ea,.03);paint.push(bx(.03,.018,.045,0x111111,0,0,.07,tools.pena));
    bx(.15,.11,.035,0xe9e4d8,0,0,0,tools.hapus);bx(.09,.075,.05,0xd6cdb8,.025,-.012,-.01,tools.hapus).rotation.z=.5;bx(.05,.05,.045,0xf5f1e6,-.06,.045,-.005,tools.hapus).rotation.z=-.4;
    /* v62: kabut semprot di ujung kaleng saat menyemprot (seperti grafiti VR); warnanya = warna cat */
    const mc=document.createElement('canvas');mc.width=mc.height=64;const mg=mc.getContext('2d'),gr=mg.createRadialGradient(32,32,0,32,32,32);
    gr.addColorStop(0,'rgba(255,255,255,.9)');gr.addColorStop(.45,'rgba(255,255,255,.35)');gr.addColorStop(1,'rgba(255,255,255,0)');mg.fillStyle=gr;mg.fillRect(0,0,64,64);
    const mt=new T.CanvasTexture(mc),mist=new T.Mesh(new T.PlaneGeometry(1,1),basic({map:mt,transparent:true,depthWrite:false,opacity:.3}));mist.visible=false;mist.renderOrder=19;grp.add(mist);
    return {ring,can,tools,paint,mist,mt,canCol:null,paintCol:null};
  }
  function updateFx(){
    if(!fx||!ctl||!camera||!active)return;
    const sf=active,h=pointer&&pointer.drawing?pointer.hit:null,tl=ctl.tool,col=tl==='hapus'?'#ffffff':ctl.color;
    if(fx.canCol!==col){const m=fx.can.children[0]&&fx.can.children[0].material;if(m&&m.color&&m.color.set)m.color.set(col);fx.canCol=col;}
    fx.ring.visible=!!h;fx.can.visible=!!h&&tl==='pilox';fx.mist.visible=false;Object.keys(fx.tools).forEach(k=>{fx.tools[k].visible=!!h&&tl===k;});
    if(!h)return;
    const dk=tl==='pilox'?(ctl.dk||1):1,cp=camera.position,f=camDir(yaw,pitch),rg=[Math.cos(yaw),0,Math.sin(yaw)],r=Math.max(.02,ctl.size/2/PPM*dk),reach=clamp(h.t-.3,.22,.6);
    fx.ring.scale.set(r,r,1);fx.ring.rotation.y=Math.atan2(sf.nx,sf.nz);fx.ring.position.set(h.x+sf.nx*.05,h.y,h.z+sf.nz*.05);
    fx.can.position.set(cp.x+f[0]*reach+rg[0]*.1,cp.y+f[1]*reach-.12*reach/.6,cp.z+f[2]*reach+rg[2]*.1);fx.can.lookAt(h.x,h.y,h.z);fx.can.scale.setScalar(reach/.6);Object.values(fx.tools).forEach(g=>g.scale.setScalar(reach/.6));   // kaleng sejauh jangkauan tangan (tak menembus tembok), ukuran di layar tetap
    if(tl==='pilox'){const m=fx.mist,j=.85+Math.random()*.4;m.visible=true;m.material.color.set(ctl.color);m.material.opacity=.18+Math.random()*.14;m.position.set(h.x+sf.nx*.07,h.y,h.z+sf.nz*.07);m.scale.set(r*2.6*j,r*2.6*j,1);m.lookAt(cp.x,cp.y,cp.z);}
    const g=fx.tools[tl];
    if(g){const t=Date.now(),rub=tl==='hapus'?Math.cos(t*.018)*.045:0,up=tl==='hapus'?Math.sin(t*.018)*.03:0;
      g.position.copy(fx.can.position);g.position.x+=rg[0]*rub;g.position.y+=up+.015;g.position.z+=rg[2]*rub;g.lookAt(h.x,h.y,h.z);g.rotateX(tl==='hapus'?-.25:-.75);
      if(fx.paintCol!==ctl.color){fx.paintCol=ctl.color;fx.paint.forEach(m=>m.material&&m.material.color&&m.material.color.set&&m.material.color.set(ctl.color));}}
  }
  function killFx(){
    if(!fx)return;const grp=C.cityGroup;
    if(fx.mt)fx.mt.dispose();
    [fx.ring,fx.can,fx.mist,...Object.values(fx.tools)].forEach(o=>{if(grp&&grp.remove)grp.remove(o);o.traverse&&o.traverse(m=>{if(m.geometry&&m.geometry.dispose)m.geometry.dispose();if(m.material&&m.material.dispose)m.material.dispose();});});
    fx=null;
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
  /* v62: goresan yang sedang digambar tidak lagi digabung ke kanvas tembok (bisa 4096 px) lalu diunggah utuh tiap frame.
     Goresan digambar di lapisan TERSENDIRI berupa potongan selebar TW px di depan tembok; tiap frame hanya potongan yang
     tersentuh goresan yang diunggah ke GPU (sama dengan game). Tembok baru digambar ulang setelah karya ditempel. */
  const TW=512;let live=null;
  function liveFor(sf){
    if(live&&live.sf===sf)return live;
    freeLive();
    const T=C.THREE,m=sf.mesh,gp=m&&m.geometry&&m.geometry.parameters;if(!T||!gp)return null;
    const L=gp.width,Hm=gp.height,tiles=[];
    /* bahan sama dengan tembok (bercahaya, kekasaran sama) -> warna goresan aktif = warna setelah disimpan (dulu tanpa cahaya: lebih terang, lalu meloncat gelap saat Simpan) */
    const wm=m.material||{},lit=!!T.MeshStandardMaterial&&wm.isMeshStandardMaterial;
    const mat=o=>lit?new T.MeshStandardMaterial({...o,roughness:wm.roughness,metalness:wm.metalness}):new T.MeshBasicMaterial(o);
    for(let x0=0;x0<sf.cw;x0+=TW){
      const tw=Math.min(TW,sf.cw-x0),cv=document.createElement('canvas');cv.width=tw;cv.height=sf.ch;
      const tx=new T.CanvasTexture(cv);tx.colorSpace=T.SRGBColorSpace;tx.anisotropy=4;
      const me=new T.Mesh(new T.PlaneGeometry(L*tw/sf.cw,Hm),mat({map:tx,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2,side:m.material.side}));
      me.position.set(-L/2+(x0+tw/2)/sf.cw*L,0,.004);me.renderOrder=5;me.visible=false;m.add(me);
      tiles.push({x0,tw,cv,ctx:cv.getContext('2d'),tx,me,dirty:false,used:false,snap:null});
    }
    live={sf,tiles};return live;
  }
  function freeLive(){
    if(!live)return;
    live.tiles.forEach(t=>{t.me.parent&&t.me.parent.remove(t.me);t.me.geometry.dispose();t.me.material.dispose();t.tx.dispose();});
    live=null;liveSnapshot=null;
  }
  let livePending=false;
  function drawLive(){
    if(livePending)return;livePending=true;
    requestAnimationFrame(()=>{livePending=false;if(!live)return;live.tiles.forEach(t=>{if(t.dirty){t.dirty=false;t.tx.needsUpdate=true;t.me.visible=t.used;}});});
  }
  /* jalankan fn(ctx) pada setiap potongan yang beririsan dengan rentang x [a,b] (satuan permukaan) */
  function onTiles(a,b,fn){
    const lv=active&&liveFor(active);if(!lv)return;
    lv.tiles.forEach(t=>{if(b<t.x0||a>t.x0+t.tw)return;const g=t.ctx;g.setTransform(1,0,0,1,0,0);fn(g,t);t.used=true;t.dirty=true;});
    drawLive();
  }
  const xRange=(stk,from)=>{let a=1e9,b=-1e9;for(let i=from;i<stk.pts.length;i++){const x=stk.pts[i][0];if(x<a)a=x;if(x>b)b=x;}const m=stk.size*3+4;return [a-m,b+m];};
  function adapterFor(sf){
    const imgs=new Map();
    return {
      imgs,
      preview:null,
      touch:()=>{if(C.repaintArtwork)C.repaintArtwork(sf);},
      async submit(kind,box,blob){
        /* v62: server dinding bersama (terlihat semua pemain); ditolak server = galat, tak terjangkau = simpan lokal */
        if(C.share){const j=await C.share(sf,kind,box,blob);if(j)return {...j,editor:'v38',x:box.x,y:box.y,w:box.w,h:box.h};if(C.toast)C.toast('Server grafiti tidak terjangkau; disimpan lokal.');return {id:'L'+Date.now().toString(36)+Math.random().toString(36).slice(2,7),seq:Date.now(),kind,editor:'v38',x:box.x,y:box.y,w:box.w,h:box.h};}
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
        const srv=!String(meta.id).startsWith('L');
        const work={...meta,...(srv&&C.share?{srv:1,mine:Date.now(),surfaceW:sf.cw,surfaceH:sf.ch}:{}),editor:'v38',surface:sf.id,owner:(C.profile&&C.profile.name)||'Visitor',at:new Date().toISOString()};
        if(C.addV38Work)C.addV38Work(sf,work,data,imgs);
      },
      async sync(){return true;}
    };
  }

  const sink={
    reset(){
      liveSnapshot=null;if(!live)return;
      live.tiles.forEach(t=>{t.ctx.setTransform(1,0,0,1,0,0);t.ctx.clearRect(0,0,t.tw,t.cv.height);t.snap=null;if(t.used){t.used=false;t.dirty=true;}});drawLive();
    },
    begin(stk){
      const lv=active&&liveFor(active);if(!lv)return;
      if(stk.tool!=='pilox'){   // alat jalur digambar ulang utuh tiap gerak (opasitas rata): simpan salinan potongan yang sudah terpakai
        lv.tiles.forEach(t=>{if(!t.used){t.snap=null;return;}if(!t.snap||t.snap.width!==t.tw){t.snap=document.createElement('canvas');t.snap.width=t.tw;t.snap.height=t.cv.height;}const g=t.snap.getContext('2d');g.clearRect(0,0,t.tw,t.cv.height);g.drawImage(t.cv,0,0);});
        liveSnapshot=true;
      }else liveSnapshot=null;
    },
    seg(stk,from){
      if(!active)return;
      if(stk.tool==='pilox'){const [a,b]=xRange(stk,from);onTiles(a,b,(g,t)=>{g.translate(-t.x0,0);drawStroke(g,stk,from);});}
      else{const [a,b]=xRange(stk,0);onTiles(a,b,(g,t)=>{g.clearRect(0,0,t.tw,t.cv.height);if(liveSnapshot&&t.snap)g.drawImage(t.snap,0,0);g.translate(-t.x0,0);drawStroke(g,stk,0);});}
    },
    full(stk){
      if(!active)return;const [a,b]=xRange(stk,0);onTiles(a,b,(g,t)=>{g.translate(-t.x0,0);drawStroke(g,stk,0);});
    },
    doneAll(){if(live)live.tiles.forEach(t=>{if(t.used)solidify(t.ctx);});},   /* v73: undo/redo: sekali di akhir */
    snap(){const lv=active&&liveFor(active);if(!lv)return null;return lv.tiles.map(t=>{if(!t.used)return null;const c=document.createElement('canvas');c.width=t.tw;c.height=t.cv.height;c.getContext('2d').drawImage(t.cv,0,0);return c;});},   /* v73: undo instan */
    restore(h){if(!live)return;live.tiles.forEach((t,i)=>{const g=t.ctx;g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,t.tw,t.cv.height);if(h[i])g.drawImage(h[i],0,0);const u=!!h[i];if(u!==t.used||u)t.dirty=true;t.used=u;});drawLive();},
    done(stk){   /* v71: cat menutup penuh (lihat solidify di city-v38-spray.js) */
      if(!active||stk.tool==='hapus')return;const bx=strokeBox([stk],active.W,active.H);if(!bx)return;
      onTiles(bx.x,bx.x+bx.w,(g,t)=>solidify(g,bx.x-t.x0-1,bx.y-1,bx.w+2,bx.h+2));
    }
  };

  /* v51: pindah ke tembok lain/samping SELALU bisa. Bila masih ada goresan di tembok lama, goresan itu ditempel otomatis dulu
     (dulu ditolak: "Tempel dulu sebelum pindah tembok"). */
  function selectWall(sf){
    if(!sf||sf===active)return true;
    if(ctl&&(ctl.dirty()||ctl.busy))return false;
    active=sf;ctl.retarget(sf);ui&&ui.redraw&&ui.redraw();return true;
  }
  function requestClose(){
    if(!ctl||!ui)return;
    if(ctl.busy){ui.say('Tunggu proses simpan selesai.');return;}
    if(ctl.dirty()&&!closeArmed){closeArmed=true;if(uiOptions)uiOptions.closeArmed=true;ui.say('Ada gambar belum disimpan. Tekan ✕ sekali lagi untuk membuang.');ui.redraw();return;}
    finish();
  }
  function finish(){
    if(ctl){ctl.end();ctl.discard();}
    freeLive();
    if(guide)guide.destroy();
    if(ui)ui.destroy();
    killFx();
    if(player)player.visible=oldVisible;
    if(camera&&oldCamera){
      camera.fov=oldFov;camera.near=oldNear;camera.far=oldFar;camera.updateProjectionMatrix();
      C.setCamera(oldCamera);
    }
    C.setFollow(oldFollow);
    active=null;ctl=null;ui=null;guide=null;camera=null;uiOptions=null;pointer=null;look=null;vx=vz=0;cpos=null;lastT=0;
    document.body.classList.remove('street-art');
    C.motionRestore&&C.motionRestore();   // v68: mode kamera grafiti tidak mengubah cara gerak di luar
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
    yaw=Math.atan2(-sf.nx,sf.nz);pitch=.2;ptrs.clear();two=false;camH=camY=1.6;hdir=0;vx=vz=0;closeArmed=false;cpos=null;lastT=0;pointer=null;look=null;
    if(player){player.visible=false;player.rotation.y=Math.atan2(-sf.nx,-sf.nz);}
    fx=buildFx();setAim();document.body.classList.add('street-art');
    ctl=createSpray({W:sf.W,H:sf.H,wall:sf.wall,sink,settleMs:150});
    /* v68: kamera grafiti ikut cara gerak di luar (Gerak HP -> 'hp'); diganti di dalam grafiti tidak mengubah yang di luar */
    ctl.cmode=C.moveMode&&/^(hp|ar)$/.test(C.moveMode())?'hp':'tetap';ctl.onCmode=async k=>k!=='hp'||!C.motionOn||await C.motionOn();
    const options={onHeight:v=>{if(v==='reset'){hdir=0;camH=1.6;}else hdir=v;},onSpray:v=>sprayBtn(v),closeArmed:false,onClose:requestClose,onPaste:()=>{closeArmed=false;options.closeArmed=false;options.redraw&&options.redraw();}};uiOptions=options;
    ui=sprayBar(ctl,options);
    options.redraw=ui.redraw;
    guide=createGuide({
      T:C.THREE,group:C.cityGroup,surfs:wallsNow(),el:ui.el,
      hit:(e,s)=>hitOn(e,s),
      centre:()=>{
        const r=canvas.getBoundingClientRect(),h=closestHit({clientX:r.left+r.width/2,clientY:r.top+r.height/2});
        return {sf:active,s:h?h.h.s:active.len/2,y:h?h.h.y:camY};
      },
      say:t=>ui.say(t),
      onEdit:()=>{ctl.end();pointer=null;look=null;ui.closePanel();},
      look:e=>{look=e?{id:e.pointerId,x:e.clientX,y:e.clientY}:null;}
    });
    options.guide=guide;
    ui.say('Geser di tembok = melukis · geser di luar tembok = menoleh · joystick = jalan');
    return true;
  }
  /* v41: tembok-tembok satu halaman (courtyard-N-*) menyambung. Saat goresan melewati sudut, goresan di tembok lama
     otomatis ditempel, lalu dilanjutkan seketika di tembok sebelahnya (tanpa jari diangkat). */
  let hopping=false;
  const idle=()=>new Promise(r=>{const f=()=>ctl&&ctl.busy?setTimeout(f,60):r();f();});
  function hop(next){
    if(hopping||!ctl)return;hopping=true;ctl.end();
    idle().then(()=>ctl&&ctl.dirty()?ctl.paste():null).catch(()=>{}).then(()=>{
      if(!ctl)return;
      if(ctl.dirty()){ui&&ui.say('Gagal menempel; tetap di tembok ini.');return;}
      if(!ctl)return;active=next;ctl.retarget(next);ui&&ui.redraw&&ui.redraw();
      const h=pointer&&pointer.drawing&&pointer.ev?hitOn(pointer.ev,next):null;if(!h)return;
      ctl.begin(h.px,h.py,h.t);pointer.hit=h;pointer.off=false;
    }).finally(()=>{hopping=false;});
  }
  /* v45: sama dengan game. Jari mulai DI tembok = melukis; di luar tembok (atau mode tangan) = menoleh. */
  function pointerDown(e){
    if(!ctl)return false;
    canvas.setPointerCapture&&canvas.setPointerCapture(e.pointerId);
    if(guide&&guide.down(e))return true;
    ptrs.set(e.pointerId,{x:e.clientX,y:e.clientY});
    if(ptrs.size>=2){   // v76: 2 jari = mode tangan (geser kamera); goresan yang baru dimulai jari pertama dibatalkan
      if(pointer&&pointer.id!=='btn'){if(pointer.drawing&&pointer.hit)ctl.end();if(performance.now()-(pointer.t0||0)<450&&ctl.strokes.length>(pointer.n0||0))ctl.undo();pointer=null;}
      look=null;two=true;return true;}
    if(two)return true;
    if(!pointer){
      if(ui&&ui.closePanel)ui.closePanel();
      const hit=ctl.mode==='hand'?null:closestHit(e);
      const ev={clientX:e.clientX,clientY:e.clientY},fp={x:e.clientX,y:e.clientY};
      if(hit&&hit.sf!==active&&(ctl.dirty()||ctl.busy||hopping)){pointer={id:e.pointerId,drawing:true,ev,fp,hit:hit.h};hop(hit.sf);return true;}
      if(hit&&selectWall(hit.sf)){
        const n0=ctl.strokes.length;ctl.begin(hit.h.px,hit.h.py,hit.h.t);pointer={id:e.pointerId,drawing:true,ev,fp,hit:hit.h,t0:performance.now(),n0};
        return true;
      }
      look={id:e.pointerId,x:e.clientX,y:e.clientY};
    }
    return true;
  }
  function pointerMove(e){
    if(!ctl)return false;
    if(guide&&guide.move(e))return true;
    const pp=ptrs.get(e.pointerId);
    if(two&&pp){const n=Math.max(1,ptrs.size);yaw+=(e.clientX-pp.x)*.006/n;pitch=clamp(pitch-(e.clientY-pp.y)*.004/n,-.9,.9);pp.x=e.clientX;pp.y=e.clientY;setAim();return true;}
    if(pp){pp.x=e.clientX;pp.y=e.clientY;}
    if(look&&look.id===e.pointerId){
      yaw+=(e.clientX-look.x)*.006;pitch=clamp(pitch-(e.clientY-look.y)*.004,-.9,.9);
      look.x=e.clientX;look.y=e.clientY;setAim();return true;
    }
    if(pointer&&pointer.id===e.pointerId&&pointer.drawing){
      pointer.fp={x:e.clientX,y:e.clientY};pointer.ev={clientX:e.clientX,clientY:e.clientY};
      track(pointer.ev);}
    return true;
  }
  /* v63: jari menyemprot -> sinar ke tembok. Kena tembok = cat keluar; lepas dari tembok = kaleng berhenti (garis tak menyambung saat kembali);
     masuk tembok sebelah = goresan pindah ke sana (hop). */
  function track(e){
    if(hopping||!pointer)return;
    const hit=closestHit(e);
    if(hit&&hit.sf!==active){hop(hit.sf);return;}   // goresan terus ke tembok sebelah (sudut/panel lain)
    if(!hit){if(pointer.hit){ctl.end();pointer.hit=null;pointer.off=true;}return;}
    if(!selectWall(hit.sf))return;
    if(pointer.off){pointer.off=false;pointer.hit=hit.h;ctl.begin(hit.h.px,hit.h.py,hit.h.t);return;}
    pointer.hit=hit.h;ctl.move(hit.h.px,hit.h.py,e.clientX,e.clientY,hit.h.t);
  }
  /* v68: tombol SEMPROT (mode Gerak HP): kuas = titik tengah layar; bidik dengan memutar HP / melangkah */
  function centerEv(){const r=canvas.getBoundingClientRect();return {clientX:r.left+r.width/2,clientY:r.top+r.height/2};}
  function sprayBtn(on){
    if(!ctl)return;
    if(on){if(pointer)return;if(ui&&ui.closePanel)ui.closePanel();const ev=centerEv();pointer={id:'btn',drawing:true,ev,fp:null,hit:null,off:true};track(ev);return;}
    if(pointer&&pointer.id==='btn'){if(pointer.hit)ctl.end();pointer=null;closeArmed=false;if(uiOptions)uiOptions.closeArmed=false;}
  }
  function pointerUp(e){
    if(!ctl)return false;
    if(guide)guide.up(e);
    ptrs.delete(e.pointerId);if(two){if(!ptrs.size)two=false;return true;}
    if(look&&look.id===e.pointerId)look=null;
    if(pointer&&pointer.id===e.pointerId){
      if(pointer.drawing)ctl.end();
      pointer=null;closeArmed=false;if(uiOptions)uiOptions.closeArmed=false;
    }
    return true;
  }
  function move(dt){
    if(!ctl||!player)return;
    const inp=C.getInput?C.getInput():{},keys=new Set(inp.keys||[]),j=inp.joyVec||null;
    const k={w:keys.has('w'),a:keys.has('a'),s:keys.has('s'),d:keys.has('d'),
      arrowup:keys.has('arrowup'),arrowdown:keys.has('arrowdown'),
      arrowleft:keys.has('arrowleft'),arrowright:keys.has('arrowright')};
    if(k.arrowleft)yaw-=dt*2;if(k.arrowright)yaw+=dt*2;
    const mv=inp.mv&&ctl.cmode==='hp'?inp.mv:null;   // v68: Gerak HP: putar HP = membidik, melangkah sungguhan = mendekat/menjauh
    if(mv){yaw+=mv.dyaw;pitch=clamp(mv.pitch,-.9,.9);const sp_=pointer&&pointer.drawing?0:1,sy=Math.sin(yaw),cy=Math.cos(yaw),dx=(sy*mv.fwd+cy*mv.right)*sp_,dz=(-cy*mv.fwd+sy*mv.right)*sp_;   /* v71: saat menyemprot posisi dikunci */
      if(!C.blocked||!C.blocked(player.position.x+dx,player.position.z,.34))player.position.x+=dx;if(!C.blocked||!C.blocked(player.position.x,player.position.z+dz,.34))player.position.z+=dz;}
    const ix=(k.d?1:0)-(k.a?1:0)+(j?j.x:0);
    const iz=(k.w||k.arrowup?1:0)-(k.s||k.arrowdown?1:0)-(j?j.y:0);
    const fx_=Math.sin(yaw),fz=-Math.cos(yaw),rx=Math.cos(yaw),rz=Math.sin(yaw);
    let dx=fx_*iz+rx*ix,dz=fz*iz+rz*ix,m=Math.hypot(dx,dz);
    if(m>1){dx/=m;dz/=m;m=1;}
    vx=approach(vx,dx*3.6,m>.08?9:13,dt);
    vz=approach(vz,dz*3.6,m>.08?9:13,dt);
    const nx=player.position.x+vx*dt,nz=player.position.z+vz*dt;
    if(!C.blocked||!C.blocked(nx,player.position.z,.34))player.position.x=nx;else vx=0;
    if(!C.blocked||!C.blocked(player.position.x,nz,.34))player.position.z=nz;else vz=0;
    player.rotation.y=Math.atan2(Math.sin(yaw),-Math.cos(yaw));
    setAim();
    if((Math.hypot(vx,vz)>.1||mv)&&pointer&&pointer.drawing&&pointer.ev)track(pointer.id==='btn'?(pointer.ev=centerEv()):pointer.ev);   // jalan / kamera berputar sambil menyemprot (kuas tetap di bawah jari)
  }
  function update(){if(ctl){setAim();updateFx();}}
  return {
    get on(){return !!ctl;},
    enter,update,move,pointerDown,pointerMove,pointerUp,
    close:requestClose,
    get activeSurface(){return active;},
    get strokes(){return ctl?ctl.strokes:null;},get busy(){return !!(ctl&&ctl.busy);},   /* v101: untuk coretan live multiplayer (art.js) */
    get view(){return {yaw,pitch,cmode:ctl&&ctl.cmode,drawing:!!(pointer&&pointer.drawing),hit:!!(pointer&&pointer.hit),strokes:ctl?ctl.strokes.length:0};}
  };
}
