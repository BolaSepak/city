/* FVCKTHERULES CITY street art: Sticker Zone (tiang + papan komunitas) dan Graffiti Zone (tembok khusus).
   v62: karya disimpan di server dinding bersama (fvck-wall, sama dengan game; id dinding "k-<id permukaan>") sehingga terlihat semua pemain.
   Bila server tak terjangkau, karya tersimpan lokal di perangkat (seperti sebelumnya). */
(()=>{
'use strict';
const $=s=>document.querySelector(s);
const LS=(k,d)=>{try{return JSON.parse(localStorage.getItem(k)||'null')??d;}catch{return d;}};
const SV=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v));return true;}catch{return false;}};
/* v54: karya grafiti/stiker lokal disimpan di IndexedDB (ratusan MB), bukan localStorage (~5 MB: dulu karya lama terhapus diam-diam saat penuh).
   Data lama di localStorage dipindah sekali ke IndexedDB. */
const ADB=(()=>{let dbp=null;const open=()=>dbp||(dbp=new Promise((ok,no)=>{try{const r=indexedDB.open('fttr-city-art',1);r.onupgradeneeded=()=>{const st=r.result.createObjectStore('works',{keyPath:'id'});st.createIndex('surface','surface');};r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error);}catch(e){no(e);}}));
  const tx=async(mode,f)=>{const db=await open();return new Promise((ok,no)=>{const t=db.transaction('works',mode),st=t.objectStore('works');const res=f(st);t.oncomplete=()=>ok(res&&res.result!==undefined?res.result:res);t.onerror=()=>no(t.error);t.onabort=()=>no(t.error);});};
  let mig=null;const migrate=()=>mig||(mig=(async()=>{const old=LS('fttr.city.art.v38.local',null);if(!old||!old.length)return;try{await tx('readwrite',st=>{old.forEach(w=>st.put(w));});localStorage.removeItem('fttr.city.art.v38.local');}catch(e){}})());
  return {
    async put(w){await migrate();try{await tx('readwrite',st=>st.put(w));return true;}catch(e){console.warn('simpan karya lokal gagal',e);return false;}},
    async bySurface(id){try{await migrate();return await tx('readonly',st=>st.index('surface').getAll(id))||[];}catch(e){return LS('fttr.city.art.v38.local',[]).filter(w=>w.surface===id);}}
  };})();
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
/* ---------- v62: server dinding bersama ---------- */
const WALL_API='https://fvck-wall.gooletok.workers.dev';
const wid=s=>'k-'+String(s.id).toLowerCase().replace(/[^a-z0-9_-]/g,'_').slice(0,60);
const devId=()=>{let d='';try{d=localStorage.getItem('fvck.dev')||'';}catch{}if(!/^[A-Za-z0-9-]{8,48}$/.test(d)){d=crypto.randomUUID?crypto.randomUUID():Math.random().toString(36).slice(2)+Date.now().toString(36);try{localStorage.setItem('fvck.dev',d);}catch{}}return d;};
const WERR={400:'Gambar tidak valid.',403:'Perangkat diblokir.',404:'Dinding tidak dikenal.',409:'Dinding penuh.',413:'Gambar terlalu besar.',415:'Format harus PNG/WEBP.',423:'Dinding sedang dikunci admin.',429:'Terlalu sering, tunggu sebentar.'};
/* kirim satu lapisan (satuan = piksel kanvas permukaan). Hasil {id,seq,status}; null = server tak terjangkau (simpan lokal); galat = ditolak server */
async function shareSubmit(s,kind,box,blob){
  const png=await new Promise((ok,no)=>{const f=new FileReader();f.onload=()=>ok(String(f.result).split(',')[1]);f.onerror=no;f.readAsDataURL(blob);});
  let r,j;
  try{r=await fetch(WALL_API+'/v1/walls/'+wid(s)+'/pieces',{method:'POST',headers:{'Content-Type':'application/json','X-Device':devId()},body:JSON.stringify({kind,x:+box.x.toFixed(2),y:+box.y.toFixed(2),w:+box.w.toFixed(2),h:+box.h.toFixed(2),rot:Math.round(box.rot||0),png})});j=await r.json().catch(()=>({}));}
  catch{return null;}
  if(!r.ok){const e=new Error(WERR[r.status]||j.error||('Ditolak server: '+r.status));e.status=r.status;e.retryMs=j.retryMs||(r.status===429?10000:0);throw e;}
  setTimeout(()=>syncSurf(s,true),1500);
  return j;
}
/* ambil daftar lapisan server sebuah permukaan; lapisan yang dibuang server (dihapus admin / tertutup total) ikut dilepas */
async function syncSurf(s,fresh){
  if(s.syncing)return;s.syncing=true;
  try{
    const r=await fetch(WALL_API+'/v1/walls/'+wid(s)+'/manifest?rev='+(fresh?0:(s.rev||0))+(fresh?'&_='+Date.now():''));if(!r.ok)return;
    const j=await r.json();if(j.same&&!fresh)return;s.rev=j.rev;
    const have=new Set();
    for(const a of j.pieces||[]){const id=a[1];have.add(id);
      addV38Work(s,{id,seq:a[0],kind:a[2],x:a[3],y:a[4],w:a[5],h:a[6],rot:a[7],at:new Date(a[8]||0).toISOString(),editor:'v38',surface:s.id,surfaceW:s.cw,surfaceH:s.ch,srv:1},WALL_API+'/v1/img/'+id);}
    const now=Date.now(),before=s.v38Works.length;
    s.v38Works=s.v38Works.filter(w=>!w.srv||have.has(w.id)||(w.mine&&now-w.mine<45000));
    if(s.v38Works.length!==before){s.v38Dirty=true;paint(s);}
  }catch{}finally{s.syncing=false;}
}
let lastSync=0;
const guest=(()=>{let g=localStorage.getItem('fttr.city.guest');if(!g){g=(crypto.randomUUID?crypto.randomUUID():String(Math.random()).slice(2)+Date.now());localStorage.setItem('fttr.city.guest',g);}return g;})();
let sAcc=0,C=null,T=null,cur=null,sel=null,pend=null,lastPost=0,acc=0,prompt=null,ui=null,crop=null,gr=null,vr=null,stkOpen=false;
const SURF=new Map(),IMG=new Map(),street={on:false,p:0,dir:0,from:null,to:null};
const api=()=>(window.FTTROnline&&window.FTTROnline.api)||'';
const mkCanvas=(w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return c;};
const RND=seed=>{let s=(seed*7919+13)%2147483647;return()=>(s=(s*16807+11)%2147483647)/2147483647;};
function tag(c,t,x,y,s,col,out,rot){c.save();c.translate(x,y);c.rotate(rot||0);c.font='italic 900 '+s+'px Impact,"Arial Black",sans-serif';c.textAlign='center';c.textBaseline='middle';c.lineWidth=s/7;c.strokeStyle=out;c.lineJoin='round';c.strokeText(t,0,0);c.fillStyle=col;c.fillText(t,0,0);c.restore();}
function stickerArt(c,t,x,y,w,h,bg,fg,rot){c.save();c.translate(x,y);c.rotate(rot);c.shadowColor='rgba(0,0,0,.35)';c.shadowBlur=3;c.fillStyle='#fff';c.fillRect(-w/2-3,-h/2-3,w+6,h+6);c.shadowBlur=0;c.fillStyle=bg;c.fillRect(-w/2,-h/2,w,h);c.fillStyle=fg;c.font='900 '+Math.round(h*.5)+'px Arial Black,Impact,sans-serif';c.textAlign='center';c.textBaseline='middle';c.fillText(t,0,1,w-6);c.restore();}
const STK=[['FVCKTHERULES','#fffdf3','#111111'],['LIVE WILD','#111111','#fffdf3'],['DERBY','#c4533f','#fff'],['NSFC','#2a5fa8','#fff'],['EBU','#d9a441','#111111'],['ERFC','#2f8f5b','#fff'],['ULTRAS','#111111','#fff'],['⚽ LOVE','#fff','#111111'],['NO RULES','#e86ab0','#111111'],['AWAY DAY','#5875a6','#fff']];

function reg(s){s.works=[];s.v38Works=[];s.loaded=false;SURF.set(s.id,s);s.mesh.userData.artId=s.id;C.pickables.push(s.mesh);s.tex=new T.CanvasTexture(s.cv);s.tex.colorSpace=T.SRGBColorSpace;s.tex.anisotropy=4;s.mesh.material.map=s.tex;s.mesh.material.needsUpdate=true;paint(s);}
function addPole(x,z,id,seed){
  /* v54: kanvas 276 x 1024 = keliling tiang (2pi x 0,18 m = 1,13 m) : tinggi 4,2 m, jadi stiker tidak melar. Area tempel = sisi depan selebar
     diameter tiang (1/pi keliling) dari bawah sampai atas; lebar stiker maksimal = lebar tiang. */
  const PW=276,PH=1024,cv=mkCanvas(PW,PH),base=mkCanvas(PW,PH),b=base.getContext('2d'),r=RND(seed);
  b.fillStyle='#6b5239';b.fillRect(0,0,PW,PH);for(let i=0;i<40;i++){b.fillStyle='rgba(0,0,0,'+(.05+r()*.1)+')';b.fillRect(r()*PW,0,1+r()*3,PH);}b.fillStyle='#3a3c36';b.fillRect(0,1000,PW,24);b.fillStyle='#f2c200';b.fillRect(0,420-16,PW,10);
  for(let i=0;i<5;i++){const t=STK[(seed+i)%STK.length];stickerArt(b,t[0],PW*(.36+r()*.28),PH*(.5+r()*.3),40+r()*22,22+r()*10,t[1],t[2],(r()-.5)*.6);}
  const geo=new T.CylinderGeometry(.17,.19,4.2,24,1,true);geo.rotateY(Math.PI);const mesh=new T.Mesh(geo,new T.MeshStandardMaterial({roughness:.9}));mesh.position.set(x,2.1,z);mesh.castShadow=true;
  const arm=new T.Mesh(new T.BoxGeometry(1.4,.12,.12),new T.MeshStandardMaterial({color:'#4a3a28'}));arm.position.set(x,3.95,z);C.cityGroup.add(mesh,arm);
  const R=[.5-.5/Math.PI,.5+.5/Math.PI,.02,.975];
  reg({id,kind:'sticker',name:'TIANG STIKER',x,z,nx:0,nz:1,cy:1.6,cv,ctx:cv.getContext('2d'),base,cw:PW,ch:PH,region:R,vw:.9,vh:3.4,mesh,ruler:{top:+(4.2*(1-R[2])).toFixed(2),bottom:+(4.2*(1-R[3])).toFixed(2)},startY:.66});}
function addBoard(x,z,id){const cv=mkCanvas(640,380),base=mkCanvas(640,380),b=base.getContext('2d'),r=RND(9);b.fillStyle='#b98b5a';b.fillRect(0,0,640,380);for(let i=0;i<500;i++){b.fillStyle='rgba(80,50,20,'+r()*.25+')';b.fillRect(r()*640,r()*380,2,2);}
  [['MATCHDAY','#fff','#111111'],['JOBS','#fffdf3','#111111'],['LOST CAT','#f2efdf','#c4533f'],['BAND NIGHT','#111111','#fffdf3'],['FREE KICKS','#2a5fa8','#fff']].forEach((p,i)=>stickerArt(b,p[0],90+i*115,90+(i%2)*150,100,70,p[1],p[2],(r()-.5)*.25));
  const grp=new T.Group(),frame=new T.Mesh(new T.BoxGeometry(3.4,2.1,.12),new T.MeshStandardMaterial({color:'#3a3c36'}));frame.position.set(x,1.9,z);grp.add(frame);
  [-1.5,1.5].forEach(s=>{const p=new T.Mesh(new T.CylinderGeometry(.06,.06,2.4,6),new T.MeshStandardMaterial({color:'#3a3c36'}));p.position.set(x+s,1.2,z);grp.add(p);});
  const mesh=new T.Mesh(new T.PlaneGeometry(3.2,1.9),new T.MeshStandardMaterial({roughness:.9}));mesh.position.set(x,1.9,z+.07);C.cityGroup.add(grp,mesh);
  reg({id,kind:'sticker',name:'PAPAN KOMUNITAS',x,z,nx:0,nz:1,cy:1.9,cv,ctx:cv.getContext('2d'),base,cw:640,ch:380,region:[.04,.96,.06,.94],vw:3.8,vh:2.4,mesh});}
const TILES={};
function brickTile(seed=1){
  const cv=mkCanvas(256,256),g=cv.getContext('2d'),r=RND(seed);
  g.fillStyle='#b7aa9b';g.fillRect(0,0,256,256);
  for(let row=0;row<8;row++)for(let x=-64;x<320;x+=64){
    const hue=10+r()*8,sat=40+r()*14,light=40+r()*12;
    g.fillStyle='hsl('+hue+','+sat+'%,'+light+'%)';
    g.fillRect(x+(row%2)*32+2,row*32+2,60,28);
    g.fillStyle='rgba(30,25,22,.16)';g.fillRect(x+(row%2)*32+2,row*32+27,60,3);
  }
  return cv;
}
function addBrickSegment(p0,p1,id,seed=1,h=4.6,thick=.42,faceOnly=false){
  const dx=p1.x-p0.x,dz=p1.z-p0.z,len=Math.hypot(dx,dz);
  if(len<1)return null;
  const ux=dx/len,uz=dz/len,nx=-uz,nz=ux,rot=Math.atan2(nx,nz);
  const cx=(p0.x+p1.x)/2,cz=(p0.z+p1.z)/2,W=Math.max(2,Math.ceil(len*170.6667)),H=Math.max(2,Math.ceil(h*170.6667));
  const cv=mkCanvas(W,H),tile=TILES[seed]||(TILES[seed]=brickTile(seed)),ctx=cv.getContext('2d'),base={pat:ctx.createPattern(tile,'repeat'),tile};
  const group=new T.Group();group.position.set(cx,0,cz);group.rotation.y=rot;
  if(!faceOnly){
  const tex=new T.CanvasTexture(tile);tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.repeat.set(len/1.5,h/1.5);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4;
  const body=new T.Mesh(new T.BoxGeometry(len,h,thick),new T.MeshStandardMaterial({map:tex,roughness:1}));body.position.y=h/2;body.castShadow=body.receiveShadow=true;group.add(body);
  const cap=new T.Mesh(new T.BoxGeometry(len+.12,.14,thick+.16),new T.MeshStandardMaterial({color:'#77776f',roughness:1}));
  cap.position.set(0,h+.01,0);cap.castShadow=true;group.add(cap);
  }
  const mesh=new T.Mesh(new T.PlaneGeometry(len-.04,h-.04),new T.MeshStandardMaterial({roughness:.94,side:faceOnly?T.FrontSide:T.DoubleSide}));
  mesh.position.set(0,h/2,thick/2+.014);group.add(mesh);C.cityGroup.add(group);
  const sx=cx+nx*(thick/2+.014),sz=cz+nz*(thick/2+.014);
  if(!faceOnly)C.solids.push({x:cx,z:cz,w:len,d:thick,rot});
  reg({group,id,kind:'graffiti',name:'GRAFFITI ZONE',x:sx,z:sz,nx,nz,ox:p0.x+nx*(thick/2+.014),oz:p0.z+nz*(thick/2+.014),ux,uz,cy:h/2,cv,ctx,base,cw:W,ch:H,vw:len,vh:h,W,H,len,h,mesh});
  return {x:cx,z:cz,len};
}
function addLintel(p0,p1,seed,y0,y1,thick){
  const dx=p1.x-p0.x,dz=p1.z-p0.z,len=Math.hypot(dx,dz);if(len<.5)return;
  const nx=-dz/len,nz=dx/len,rot=Math.atan2(nx,nz),h=y1-y0,tile=brickTile(seed);
  const tex=new T.CanvasTexture(tile);tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.repeat.set(len/1.5,h/1.5);tex.colorSpace=T.SRGBColorSpace;
  const g=new T.Group();g.position.set((p0.x+p1.x)/2,0,(p0.z+p1.z)/2);g.rotation.y=rot;
  const b=new T.Mesh(new T.BoxGeometry(len+.46,h,thick),new T.MeshStandardMaterial({map:tex,roughness:1}));b.position.y=y0+h/2;b.castShadow=b.receiveShadow=true;g.add(b);
  const cap=new T.Mesh(new T.BoxGeometry(len+.58,.14,thick+.16),new T.MeshStandardMaterial({color:'#77776f',roughness:1}));cap.position.set(0,y1+.01,0);g.add(cap);
  C.cityGroup.add(g);
}
function addWall(x,z,id,seed){
  return addBrickSegment({x:x-4.1,z:z+.22},{x:x+4.1,z:z+.22},id,seed,2.8,.42);
}
/* v47: pagar bata 2,8 m HANYA memanjang di tepi jalan (tidak lagi melingkari rumah/taman/pohon). InstancedMesh; tiap muka = kanvas mural (addPanel). */
function addFences(){
  const H=2.8,TH=.3,M=1.3;
  const list=[...(C.lots||[]),...(C.places||[]).filter(p=>!['billboard','busstop'].includes(p.id))].filter(b=>Number.isFinite(b.x)&&b.w>2);
  const P=(b,u,v)=>{const r=b.rot||0;return {x:b.x+Math.cos(r)*u+Math.sin(r)*v,z:b.z-Math.sin(r)*u+Math.cos(r)*v};};
  const local=(b,q)=>{const r=b.rot||0,dx=q.x-b.x,dz=q.z-b.z;return [dx*Math.cos(r)-dz*Math.sin(r),dx*Math.sin(r)+dz*Math.cos(r)];};
  const free=q=>!(C.roadDist&&C.roadDist(q.x,q.z)<3)&&!list.some(b=>Math.abs(b.x-q.x)<25&&Math.abs(b.z-q.z)<25&&(([u,v])=>Math.abs(u)<b.w/2-.12&&Math.abs(v)<b.d/2-.12)(local(b,q)));
  const pieces=[];
  /* v51: satu ruas lurus menerus = SATU panel/kanvas (dulu dipotong tiap 3 balok ±6 m -> tembok tampak terpotong-potong dan
     pindah tembok tertahan). Panjang panel dibatasi MAXP m (= 4096 px kanvas, batas tekstur HP). */
  const makeLine=(sink,maxPieces)=>{let run=[];const done=new Set();
    const flush=()=>{if(run.length){const a=run[0],b=run[run.length-1],ux=Math.cos(a.ry),uz=-Math.sin(a.ry);
      sink({x:a.x-ux*(a.len-TH)/2,z:a.z-uz*(a.len-TH)/2},{x:b.x+ux*(b.len-TH)/2,z:b.z+uz*(b.len-TH)/2},run);run=[];}};
    return (a,b)=>{const L=Math.hypot(b.x-a.x,b.z-a.z);if(L<.2)return;const n=Math.ceil(L/2),ux=(b.x-a.x)/L,uz=(b.z-a.z)/L,s=L/n,ry=Math.atan2(-uz,ux);
      for(let i=0;i<n;i++){const t=(i+.5)*s,q={x:a.x+ux*t,z:a.z+uz*t};
        if(![-.5,0,.5].every(k=>free({x:q.x+ux*s*k,z:q.z+uz*s*k}))){flush();continue;}
        const key=Math.round(q.x)+','+Math.round(q.z)+','+Math.round(ry*2);if(done.has(key)){flush();continue;}done.add(key);
        if(maxPieces?run.length>=maxPieces:(run.length+1)*s>MAXP)flush();
        run.push({x:q.x,z:q.z,len:s+TH,ry});}flush();};};
  const line=makeLine((p0,p1,run)=>{run.forEach(o=>pieces.push(o));
    C.solids.push({x:(p0.x+p1.x)/2,z:(p0.z+p1.z)/2,w:Math.hypot(p1.x-p0.x,p1.z-p0.z)+TH,d:TH,rot:Math.atan2(-(p1.z-p0.z),p1.x-p0.x)});
    if(Math.hypot(p1.x-p0.x,p1.z-p0.z)>=1.2)addPanel(p0,p1,H,TH);},0);
  /* tata letak v47-v50 (dihitung saja, tanpa geometri) agar grafiti yang sudah tersimpan di panel lama ikut tampil di panel baru */
  const old=[];addStreetWalls(makeLine((p0,p1)=>{if(Math.hypot(p1.x-p0.x,p1.z-p0.z)>=1.2)old.push([p0,p1]);},3),list,true);
  addStreetWalls(line,list);
  linkLegacy(old);
  const tex=new T.CanvasTexture(brickTile(7));tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.repeat.set(1.5,2);tex.colorSpace=T.SRGBColorSpace;
  const d=new T.Object3D();
  for(const [geo,mat,y] of [[new T.BoxGeometry(1,H,TH),new T.MeshStandardMaterial({map:tex,roughness:1}),H/2],[new T.BoxGeometry(1,.14,TH+.14),new T.MeshStandardMaterial({color:'#77776f',roughness:1}),H+.05]]){
    const m=new T.InstancedMesh(geo,mat,Math.max(1,pieces.length));m.count=pieces.length;m.castShadow=m.receiveShadow=true;m.frustumCulled=false;
    pieces.forEach((p,i)=>{d.position.set(p.x,y,p.z);d.rotation.set(0,p.ry,0);d.scale.set(p.len,1,1);d.updateMatrix();m.setMatrixAt(i,d.matrix);});C.cityGroup.add(m);}
  console.info('FVCKTHERULES fences:',pieces.length);
}
/* v43: tembok di tepi trotoar menutup lahan kosong antar bangunan. Muka bangunan, situs, air, rel,
   tiang/papan stiker dibiarkan terbuka; tiap ~16 m ada celah masuk supaya lahan di belakang tetap bisa didatangi. */
/* v47: pagar panjang di tepi trotoar, menyusuri setiap jalan. Berhenti di persimpangan (jalan lain terlalu dekat), di depan muka
   bangunan (+ lorong pintu), di air, rel/situs khusus, tiang/papan stiker. Celah gerbang 3 m tiap ~36 m pagar menerus. */
function addStreetWalls(line,list,legacy){
  const P=C.surfaces.poles.concat(C.surfaces.boards),rects=C.keepOut||[];
  const doors=(C.places||[]).filter(q=>Number.isFinite(q.fx)&&Number.isFinite(q.fz));
  const nearBuilding=q=>list.some(b=>{if(Math.abs(b.x-q.x)>25||Math.abs(b.z-q.z)>25)return false;const r=b.rot||0,dx=q.x-b.x,dz=q.z-b.z,u=dx*Math.cos(r)-dz*Math.sin(r),v=dx*Math.sin(r)+dz*Math.cos(r);
    return Math.abs(u)<b.w/2+.45&&v>-b.d/2-.45&&v<b.d/2+3.4;})||doors.some(d=>Math.hypot(d.fx-q.x,d.fz-q.z)<2.4);
  const open=q=>!nearBuilding(q)&&!rects.some(r=>q.x>r[0]-1&&q.x<r[1]+1&&q.z>r[2]-1&&q.z<r[3]+1)&&!(C.water&&C.water(q.x,q.z))&&!P.some(p=>Math.hypot(p[0]-q.x,p[1]-q.z)<1.8);
  const RUN=legacy?36:22.5,GATE=3,MIN=6;
  for(const e of C.edges||[]){
    if(e.bridge||!e.pts||e.pts.length<2)continue;
    const off=(e.hw||3)+1.35;
    for(const side of [-1,1]){
      const o=e.pts.map((p,i)=>{const a=e.pts[Math.max(0,i-1)],b=e.pts[Math.min(e.pts.length-1,i+1)],L=Math.hypot(b.x-a.x,b.z-a.z)||1;return {x:p.x-(b.z-a.z)/L*off*side,z:p.z+(b.x-a.x)/L*off*side};});
      const pts=[o[0]];for(let i=1;i<o.length;i++){const last=pts[pts.length-1];if(Math.hypot(o[i].x-last.x,o[i].z-last.z)>=4||i===o.length-1)pts.push(o[i]);}
      /* ruas pagar dikumpulkan lintas segmen jalan; dibuat hanya bila panjang totalnya >= MIN (tanpa potongan pendek acak) */
      let run=0,gap=0,segs=[],tot=0,segI=-1;
      const out=()=>{if(tot>=MIN)segs.forEach(([p0,p1])=>line(p0,p1));segs=[];tot=0;segI=-1;};
      for(let i=1;i<pts.length;i++){
        const a=pts[i-1],b=pts[i],L=Math.hypot(b.x-a.x,b.z-a.z);if(L<.6)continue;
        const n=Math.ceil(L/1.4),st=L/n;
        for(let k=0;k<n;k++){
          const at=t=>({x:a.x+(b.x-a.x)*t,z:a.z+(b.z-a.z)*t}),p=at(k/n),q=at((k+1)/n),m=at((k+.5)/n);
          if(!open(p)||!open(m)||!open(q)||(C.roadDist(m.x,m.z)<off-.25)){out();run=0;gap=0;continue;}
          if(gap>0){gap-=st;continue;}
          if(run>=RUN){out();run=0;gap=GATE-st;continue;}
          run+=st;tot+=st;
          if(legacy){if(segI===i&&segs.length)segs[segs.length-1][1]=q;else{segs.push([p,q]);segI=i;}continue;}
          /* v51: langkah yang hampir segaris (simpangan <= 6 cm dari tali busur) digabung jadi satu ruas lurus, juga lintas titik jalan */
          const g=segs[segs.length-1];
          if(g&&Math.hypot(g.last.x-p.x,g.last.z-p.z)<1e-3){const pts=g.pts.concat([q]),a0=g[0],L2=Math.hypot(q.x-a0.x,q.z-a0.z)||1,ok=pts.every(o=>Math.abs((o.x-a0.x)*(q.z-a0.z)-(o.z-a0.z)*(q.x-a0.x))/L2<=.06);
            if(ok){g[1]=q;g.pts=pts;g.last=q;continue;}}
          const ns=[p,q];ns.pts=[q];ns.last=q;segs.push(ns);
        }
      }
      out();
    }
  }
}
/* v43: muka tembok yang bisa dimural. Kanvas baru dibuat saat pemain mendekat (hemat memori HP). */
const PANELS=[],MAXP=23.9,PXM=4096/24;
const segD=(px,pz,a,b)=>{const dx=b.x-a.x,dz=b.z-a.z,L2=dx*dx+dz*dz||1,t=Math.max(0,Math.min(1,((px-a.x)*dx+(pz-a.z)*dz)/L2));return Math.hypot(px-a.x-dx*t,pz-a.z-dz*t);};
/* v51: panel lama (v47-v50, ±4-6 m) yang segaris dengan panel baru: grafiti tersimpan di id lama digambar ulang di panel baru pada posisinya */
function linkLegacy(old){
  const L=[];
  for(const [p0,p1] of old)for(const [a,b,f] of [[p0,p1,'a'],[p1,p0,'b']]){const len=Math.hypot(b.x-a.x,b.z-a.z),x=(a.x+b.x)/2,z=(a.z+b.z)/2;
    L.push({a,len,x,z,nx:-(b.z-a.z)/len,nz:(b.x-a.x)/len,id:'f-'+Math.round(x*10)+'_'+Math.round(z*10)+'-'+f});}
  for(const q of PANELS){
    const len=Math.hypot(q.b.x-q.a.x,q.b.z-q.a.z),ux=(q.b.x-q.a.x)/len,uz=(q.b.z-q.a.z)/len;q.legacy=[];
    for(const o of L){
      if(Math.abs(o.x-q.x)>len/2+o.len||Math.abs(o.z-q.z)>len/2+o.len||q.nx*o.nx+q.nz*o.nz<.998||o.id===q.id)continue;
      const dx=o.a.x-q.a.x,dz=o.a.z-q.a.z;if(Math.abs(dx*q.nx+dz*q.nz)>.12)continue;
      const off=dx*ux+dz*uz;if(off>len-.3||off+o.len<.3)continue;
      q.legacy.push({id:o.id,off,W:Math.max(2,Math.ceil(o.len*170.6667))});
    }
  }
}
function addPanel(p0,p1,h,thick){
  for(const [a,b,f] of [[p0,p1,'a'],[p1,p0,'b']]){
    const x=(a.x+b.x)/2,z=(a.z+b.z)/2,L=Math.hypot(b.x-a.x,b.z-a.z);
    PANELS.push({a,b,h,thick,x,z,nx:-(b.z-a.z)/L,nz:(b.x-a.x)/L,id:'f-'+Math.round(x*10)+'_'+Math.round(z*10)+'-'+f});
  }
}
function streamPanels(p,R=14,cap=8,keep=null){
  const px=p.position.x,pz=p.position.z;
  const near=PANELS.map(q=>({q,d:segD(px,pz,q.a,q.b),front:(px-q.x)*q.nx+(pz-q.z)*q.nz})).filter(o=>o.front>0&&o.d<R).sort((i,j)=>i.d-j.d).slice(0,cap);
  const want=new Set(near.map(o=>o.q.id));
  for(const q of PANELS){
    const s=SURF.get(q.id);
    if(s&&!want.has(q.id)&&s!==cur&&s!==keep){SURF.delete(q.id);const i=C.pickables.indexOf(s.mesh);if(i>=0)C.pickables.splice(i,1);
      C.cityGroup.remove(s.group);s.tex.dispose();s.mesh.geometry.dispose();s.mesh.material.dispose();}
  }
  for(const o of near)if(!SURF.has(o.q.id)){addBrickSegment(o.q.a,o.q.b,o.q.id,7,o.q.h,o.q.thick,true);const s=SURF.get(o.q.id);if(s){s.legacy=o.q.legacy||[];if(!s.loaded)loadSurf(s);}}
}
function addCourtyards(){
  const lots=(C.lots||[]).filter(l=>l.kind==='house'&&Number.isFinite(l.x)&&Number.isFinite(l.z)&&l.w>3.8&&l.d>3.4);
  lots.sort((a,b)=>Math.hypot(a.x+7,a.z+7)-Math.hypot(b.x+7,b.z+7));
  const chosen=[];
  const world=(lot,u,v)=>({x:lot.x+Math.cos(lot.rot||0)*u+Math.sin(lot.rot||0)*v,z:lot.z-Math.sin(lot.rot||0)*u+Math.cos(lot.rot||0)*v});
  const segmentsFor=lot=>{
    const hw=lot.w/2+1.45,hd=lot.d/2+1.45,gate=2.3,p=world.bind(null,lot);
    /* v41: tembok melingkar TERTUTUP & menyambung. Tiap ujung yang bertemu sudut diperpanjang setengah tebal tembok
       (tidak ada celah/ujung menggantung di pojok). Celah gerbang dijembatani balok tembok (lintel) di atas pintu. */
    const T2=.23,ext=(a,b,ea,eb)=>{const L=Math.hypot(b.x-a.x,b.z-a.z)||1,ux=(b.x-a.x)/L,uz=(b.z-a.z)/L;return [{x:a.x-ux*T2*ea,z:a.z-uz*T2*ea},{x:b.x+ux*T2*eb,z:b.z+uz*T2*eb}];};
    return [ext(p(-hw,-hd),p(hw,-hd),1,1),ext(p(hw,-hd),p(hw,hd),0,1),ext(p(hw,hd),p(gate/2,hd),0,0),ext(p(-gate/2,hd),p(-hw,hd),0,1),ext(p(-hw,hd),p(-hw,-hd),0,0)];
  };
  const gateOf=lot=>{const hd=lot.d/2+1.45,g=2.3,pp=(u,v)=>({x:lot.x+Math.cos(lot.rot||0)*u+Math.sin(lot.rot||0)*v,z:lot.z-Math.sin(lot.rot||0)*u+Math.cos(lot.rot||0)*v});return [pp(g/2,hd),pp(-g/2,hd)];};
  const valid=segments=>{
    for(const [a,b] of segments){
      const n=Math.ceil(Math.hypot(b.x-a.x,b.z-a.z)/.8);
      for(let i=0;i<=n;i++){
        const t=n?i/n:0,x=a.x+(b.x-a.x)*t,z=a.z+(b.z-a.z)*t;
        if(C.blocked&&C.blocked(x,z,.24))return false;
        if(C.roadDist&&C.roadDist(x,z)<2.65)return false;
      }
    }
    return true;
  };
  let made=0;
  for(const lot of lots){
    if(made>=6)break;
    if(chosen.some(p=>Math.hypot(p.x-lot.x,p.z-lot.z)<15))continue;
    const segs=segmentsFor(lot);if(!valid(segs))continue;
    const base='courtyard-'+(made+1),seed=31+made*13;
    segs.forEach((q,i)=>addBrickSegment(q[0],q[1],base+'-'+['back','right','front-a','front-b','left'][i],seed+i,2.8,.46));
    {const [ga,gb]=gateOf(lot);addLintel(ga,gb,seed+9,2.35,2.8,.46);}   // balok tembok di atas gerbang: keliling jadi satu bidang tembok yang nyambung
    lot._court=true;chosen.push(lot);made++;
  }
  console.info('FVCKTHERULES brick graffiti courtyards:',made);
}

function paint(s){const c=s.ctx;c.clearRect(0,0,s.cw,s.ch);if(s.base.pat){c.fillStyle=s.base.pat;c.fillRect(0,0,s.cw,s.ch);}else c.drawImage(s.base,0,0);
  for(const w of s.works){if(w.kind==='graffiti'&&s.live&&w.slot===s.live.slot)continue;const im=IMG.get(w.id);if(!im||!im.complete||!im.naturalWidth)continue;
    if(w.kind==='graffiti')c.drawImage(im,w.slot*320,0,320,300);else{c.save();c.translate(w.u*s.cw,w.v*s.ch);c.rotate(w.rot||0);c.shadowColor='rgba(0,0,0,.35)';c.shadowBlur=4;const h=w.w*im.naturalHeight/im.naturalWidth;c.drawImage(im,-w.w/2,-h/2,w.w,h);c.restore();}}
  if(s.v38Works&&s.v38Works.length){
    /* v59: lapisan karya v38 di-cache; hanya disusun ulang bila ada karya baru / gambar selesai dimuat (s.v38Dirty), bukan tiap goresan */
    if(!s.v38Overlay){s.v38Overlay=mkCanvas(s.cw,s.ch);s.v38OverlayCtx=s.v38Overlay.getContext('2d');s.v38Dirty=true;}
    if(s.v38Dirty){s.v38Dirty=false;const v=s.v38OverlayCtx;v.clearRect(0,0,s.cw,s.ch);
      const items=[...s.v38Works].sort((a,b)=>String(a.at||a.seq||'').localeCompare(String(b.at||b.seq||'')));
      for(const w of items){const im=IMG.get(w.id);if(!im||!im.complete||!im.naturalWidth)continue;
        const sw=Number(w.surfaceW)||s.W||s.cw,sh=Number(w.surfaceH)||s.H||s.ch;
        const x=(Number(w.x)||0)*s.cw/sw,y=(Number(w.y)||0)*s.ch/sh,ww=(Number(w.w)||im.naturalWidth)*s.cw/sw,hh=(Number(w.h)||im.naturalHeight)*s.ch/sh;
        v.save();v.globalCompositeOperation=w.kind==='erase'?'destination-out':'source-over';
        if(w.rot){v.translate(x+ww/2,y+hh/2);v.rotate(w.rot*Math.PI/180);v.drawImage(im,-ww/2,-hh/2,ww,hh);}else v.drawImage(im,x,y,ww,hh);v.restore();
      }
      /* v63: relief bata di bawah cat (hanya di bagian yang bercat: source-atop) */
}
    /* penghapus yang sedang dipakai langsung terlihat menghapus karya lama (pada salinan, cache tetap utuh) */
    if(s.wall&&s.wall.preview&&s.wall.previewHas&&s.wall.previewHas()){if(!s.v38Prev){s.v38Prev=mkCanvas(s.cw,s.ch);s.v38PrevCtx=s.v38Prev.getContext('2d');}
      const pv=s.v38PrevCtx;pv.clearRect(0,0,s.cw,s.ch);pv.drawImage(s.v38Overlay,0,0);pv.save();pv.scale(s.cw/(s.W||s.cw),s.ch/(s.H||s.ch));try{s.wall.preview(pv);}catch(e){}pv.restore();c.drawImage(s.v38Prev,0,0);}
    else c.drawImage(s.v38Overlay,0,0);
  }
  if(s.liveCanvas)c.drawImage(s.liveCanvas,0,0);
  if(s.mpCanvas)c.drawImage(s.mpCanvas,0,0);   /* v101: goresan live pemain lain */
  if(pend&&pend.s===s&&sel&&sel.img.naturalWidth){c.save();c.globalAlpha=.85;c.translate(pend.u*s.cw,pend.v*s.ch);c.rotate(pend.rot);const h=pend.w*sel.img.naturalHeight/sel.img.naturalWidth;c.drawImage(sel.img,-pend.w/2,-h/2,pend.w,h);c.globalAlpha=1;c.strokeStyle='#fffdf3';c.lineWidth=2;c.strokeRect(-pend.w/2,-h/2,pend.w,h);c.restore();}
  s.tex.needsUpdate=true;}
function addV38Work(s,w,src,imgs){
  if(!s.v38Works)s.v38Works=[];
  if(s.v38Works.some(x=>x.id===w.id))return;
  const item={...w,editor:'v38',surface:s.id,surfaceW:Number(w.surfaceW)||s.W||s.cw,surfaceH:Number(w.surfaceH)||s.H||s.ch};
  s.v38Works.push(item);s.v38Dirty=true;
  const im=new Image();im.crossOrigin='anonymous';im.onload=()=>{s.v38Dirty=true;paint(s);};im.onerror=()=>{if(imgs)imgs.delete(item.id);};im.src=src||w.src||w.img||'';
  IMG.set(item.id,im);if(imgs)imgs.set(item.id,im);
  if(src&&src.startsWith('data:image/')&&!item.srv)ADB.put({...item,img:src}).then(ok=>{if(!ok&&C&&C.toast)C.toast('Penyimpanan HP penuh: karya hanya tampil sampai halaman ditutup.');});
}
function addWork(s,w){
  if(w.editor==='v38'||w.kind==='erase'){addV38Work(s,w,w.src);return;}
  if(s.works.some(x=>x.id===w.id))return;
  if(w.kind==='graffiti')s.works=s.works.filter(x=>x.kind!=='graffiti'||x.slot!==w.slot);
  s.works.push(w);const im=new Image();im.crossOrigin='anonymous';im.onload=()=>paint(s);im.src=w.src;IMG.set(w.id,im);
}
async function loadSurf(s){
  s.loaded=true;const a=api();let list=null;
  if(a){try{const r=await fetch(a+'/api/art?surface='+encodeURIComponent(s.id),{cache:'no-store'});if(r.ok){const j=await r.json();list=j.works||[];}}catch{}}
  if(!list)list=LS('fttr.city.art.local',[]).filter(w=>w.surface===s.id).map(w=>({...w,src:w.img}));
  const local=(await ADB.bySurface(s.id)).map(w=>({...w,src:w.img}));
  const seen=new Set((list||[]).map(w=>w.id));local.forEach(w=>{if(!seen.has(w.id))list.push(w);});
  /* v51: karya di panel lama yang kini menjadi bagian panel ini, digeser ke posisinya di panel panjang */
  for(const g of s.legacy||[]){
    let ws=null;if(a){try{const r=await fetch(a+'/api/art?surface='+encodeURIComponent(g.id),{cache:'no-store'});if(r.ok)ws=(await r.json()).works||[];}catch{}}
    ws=(ws||[]).concat((await ADB.bySurface(g.id)).map(w=>({...w,src:w.img})));
    for(const w of ws){if(seen.has(w.id)||!(w.editor==='v38'||w.kind==='erase'))continue;seen.add(w.id);
      const sw=Number(w.surfaceW)||g.W,k=g.W/sw;
      list.push({...w,x:(Number(w.x)||0)*k+g.off*PXM,w:(Number(w.w)||0)*k,surfaceW:s.W,src:w.src||(a&&w.url?a+w.url:w.img)});}
  }
  list.sort((p,q)=>String(p.at||p.seq||'').localeCompare(String(q.at||q.seq||''))).forEach(w=>addWork(s,{...w,src:w.src||(a&&w.url?a+w.url:w.img)}));paint(s);
  syncSurf(s);
}

/* ---------- kamera street-level ---------- */
function enter(s){
  if(street.on)return;cur=s;
  if(s.kind==='graffiti'){enterGraffiti(s);return;}
  if(s.kind==='sticker'){enterSticker(s);return;}
  const cam=C.camera,vh=C.getViewH(),asp=innerWidth/innerHeight,zoom=Math.max(.6,Math.min(vh/s.vh,vh*asp/s.vw)),visH=vh/zoom;
  const pos=new T.Vector3(s.x+s.nx*14,s.cy-.2*visH,s.z+s.nz*14),o=cam.clone();o.position.copy(pos);o.lookAt(pos.x-s.nx,pos.y,pos.z-s.nz);o.updateMatrixWorld();
  street.from={p:cam.position.clone(),q:cam.quaternion.clone(),z:cam.zoom};street.to={p:pos,q:o.quaternion.clone(),z:zoom};street.on=true;document.body.classList.add('street-art');street.dir=1;street.p=0;C.getPlayer().visible=false;openUI(s);}
async function enterGraffiti(s){
  if(street.on)return;try{window.ftrEvent&&window.ftrEvent('grafiti','kota');}catch{}street.on=true;cur=s;try{streamPanels(C.getPlayer(),18,10,s);}catch{}
  try{
    const m=await import('./city-graffiti-vr.js?v=46');
    vr=m.createGraffitiVR({...C,getSurfaces:()=>[...SURF.values()],api,share:shareSubmit,guest,profile:C.profile,repaintArtwork:paint,addV38Work,
      onClosed:()=>{street.on=false;document.body.classList.remove('street-art');vr=null;cur=null;}
    },[...SURF.values()]);
    if(!vr.enter(s)){street.on=false;vr=null;cur=null;}
  }catch(e){
    console.error('Mode grafiti v38 gagal dibuka',e);street.on=false;vr=null;cur=null;
    if(C&&C.toast)C.toast('Mode grafiti gagal dimuat. Muat ulang kota.');
  }
}
/* ---------- v45: STIKER = editor yang sama persis dengan game (city-sticker.js) ----------
   Papan editor = area tempel (region) permukaan, dibesarkan K kali supaya sisi panjangnya 1536 satuan seperti papan game (1024 x 1536).
   Satuan editor -> satuan permukaan: x = rx + x/K. Gambar dikirim PNG; rotasi dalam derajat. */
function stickerWall(s,rx,ry,K){
  const rd=b=>new Promise((ok,no)=>{const f=new FileReader();f.onload=()=>ok(String(f.result));f.onerror=()=>no(f.error||new Error('Gagal membaca gambar'));f.readAsDataURL(b);});
  const conv=b=>({x:rx+b.x/K,y:ry+b.y/K,w:b.w/K,h:b.h/K,rot:b.rot||0});
  return {
    drawInto(ctx,x0,y0,ww,wh,cw,ch){ctx.drawImage(s.cv,rx,ry,ww/K,wh/K,0,0,cw,ch);},   // permukaan apa adanya: dasar + semua stiker yang sudah tertempel
    async submit(kind,box,blob){
      const c=conv(box),j=await shareSubmit(s,'sticker',c,blob);   // ditolak server = galat (ditampilkan editor)
      if(j)return j;
      C.toast&&C.toast('Server tidak terjangkau; stiker disimpan di perangkat ini.');
      return {id:'L'+Date.now().toString(36)+Math.random().toString(36).slice(2,7),seq:Date.now()};
    },
    async addLocal(meta,blob){
      const data=await rd(blob),c=conv(meta);
      const srv=!String(meta.id).startsWith('L');
      addV38Work(s,{id:meta.id,seq:meta.seq,kind:'sticker',editor:'v38',surface:s.id,surfaceW:s.cw,surfaceH:s.ch,x:c.x,y:c.y,w:c.w,h:c.h,rot:c.rot,...(srv?{srv:1,mine:Date.now()}:{}),owner:(C.profile&&C.profile.name)||'Visitor',at:new Date().toISOString()},data);
    },
    async sync(){return true;}
  };
}
async function enterSticker(s){
  if(stkOpen||street.on)return;try{window.ftrEvent&&window.ftrEvent('stiker','kota');}catch{}
  try{
    stkOpen=true;cur=s;if(prompt)prompt.hidden=true;
    if(!s.loaded)loadSurf(s);
    const r=s.region||[0,1,0,1],rx=Math.round(r[0]*s.cw),ry=Math.round(r[2]*s.ch),rw=Math.max(8,Math.round((r[1]-r[0])*s.cw)),rh=Math.max(8,Math.round((r[3]-r[2])*s.ch)),K=1536/Math.max(rw,rh);
    const m=await import('./city-sticker.js?v=2');
    m.openSticker({wall:stickerWall(s,rx,ry,K),BW:Math.round(rw*K),BH:Math.round(rh*K),toast:C.toast,ruler:s.ruler,startY:s.startY,hint:s.ruler?'Pilih gambar stiker · geser ruang kosong untuk naik/turun tiang':null,onClose:()=>{stkOpen=false;cur=null;}});
  }catch(e){
    console.error('Editor stiker gagal dibuka',e);stkOpen=false;cur=null;
    if(C&&C.toast)C.toast('Editor stiker gagal dimuat. Muat ulang kota.');
  }
}
function leave(){if(vr&&vr.on){vr.close();return;}if(!street.on||street.dir<0)return;if(cur){cur.live=null;pend=null;paint(cur);}street.dir=-1;if(ui)ui.hidden=true;}
function tick(dt){if(!street.on||vr&&vr.on||!street.from||cur&&cur.kind==='graffiti')return;const cam=C.camera;street.p=Math.max(0,Math.min(1,street.p+street.dir*dt/.75));const e=street.p*street.p*(3-2*street.p);
  cam.position.lerpVectors(street.from.p,street.to.p,e);cam.quaternion.copy(street.from.q).slerp(street.to.q,e);cam.zoom=street.from.z+(street.to.z-street.from.z)*e;cam.updateProjectionMatrix();
  if(street.dir<0&&street.p<=0){street.on=false;document.body.classList.remove('street-art');C.getPlayer().visible=true;C.setFollow(true);cur=null;}}

function update(dt){mpTick();if(stkOpen){if(prompt)prompt.hidden=true;return;}if(vr&&vr.on){vr.update(dt);sAcc+=dt;if(sAcc>.5){sAcc=0;const pl=C.getPlayer();if(pl)streamPanels(pl,18,10,vr.activeSurface);}if(prompt)prompt.hidden=true;return;}tick(dt);acc+=dt;if(acc<.3)return;acc=0;const p=C&&C.getPlayer();if(!p)return;if(!street.on)streamPanels(p);let best=null,bd=1e9;const doSync=performance.now()-lastSync>20000;if(doSync)lastSync=performance.now();
  for(const s of SURF.values()){const d=s.len?segD(p.position.x,p.position.z,{x:s.ox,z:s.oz},{x:s.ox+s.ux*s.len,z:s.oz+s.uz*s.len}):Math.hypot(p.position.x-s.x,p.position.z-s.z);if(!s.loaded&&d<45)loadSurf(s);else if(doSync&&s.loaded&&d<45)syncSurf(s);const front=(p.position.x-s.x)*s.nx+(p.position.z-s.z)*s.nz;if(front>0&&d<3.6&&d<bd){bd=d;best=s;}}
  if(!prompt){prompt=document.createElement('button');prompt.id='artPrompt';prompt.hidden=true;prompt.onclick=()=>prompt._s&&enter(prompt._s);document.body.appendChild(prompt);}
  const show=best&&!street.on&&!C.isInside();prompt.hidden=!show;if(show){prompt._s=best;prompt.textContent=best.kind==='graffiti'?'🎨 GRAFFITI ZONE · BUKA':'🏷 STICKER ZONE · TEMPEL';}}
function tap(e){if(vr&&vr.on)return;if(!cur||street.dir<0)return;if(cur.kind!=='sticker'||!sel)return;const rc=C.raycastFrom(e),h=rc.intersectObject(cur.mesh,false)[0];if(!h||!h.uv)return;const r=cur.region;
  pend={s:cur,u:Math.max(r[0],Math.min(r[1],h.uv.x)),v:Math.max(r[2],Math.min(r[3],1-h.uv.y)),w:+$('#artSize').value,rot:+$('#artRot').value*Math.PI/180};$('#artPlace').disabled=false;$('#artHint').textContent='Posisi dipilih. Atur ukuran/putar lalu tekan TEMPEL.';paint(cur);}

/* ---------- penyimpanan ---------- */
async function post(s,payload){if(Date.now()-lastPost<4000){C.toast('Tunggu beberapa detik');return null;}lastPost=Date.now();const a=api(),name=C.profile.name,body={guest,name,surface:s.id,...payload};
  if(a){try{const r=await fetch(a+'/api/art',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)}),j=await r.json();if(r.ok){addWork(s,{...j.work,src:a+j.work.url});paint(s);return j.work;}C.toast(j.error==='rate_limited'?'Terlalu cepat, coba lagi nanti':'Ditolak server: '+(j.error||r.status));return null;}catch{C.toast('Server tidak terjangkau. Karya disimpan di perangkat ini.');}}
  const w={id:'L'+Date.now().toString(36)+Math.random().toString(36).slice(2,6),owner:name,kind:payload.kind,surface:s.id,u:payload.u,v:payload.v,w:payload.w,rot:payload.rot,slot:payload.slot,at:new Date().toISOString(),likes:0,img:payload.img};
  const all=LS('fttr.city.art.local',[]);all.push(w);while(all.length>24)all.shift();let okSave=SV('fttr.city.art.local',all);while(!okSave&&all.length>1){all.shift();okSave=SV('fttr.city.art.local',all);}   // kuota penuh: buang karya lokal terlama sampai muat
  if(!okSave){C.toast('Penyimpanan perangkat penuh');return null;}addWork(s,{...w,src:w.img});paint(s);return w;}
async function react(kind,w){const a=api();if(a&&!String(w.id).startsWith('L')){try{await fetch(a+'/api/art/'+kind,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({id:w.id,guest})});}catch{}}
  if(kind==='report'){const s=cur;s.works=s.works.filter(x=>x.id!==w.id);paint(s);const all=LS('fttr.city.art.local',[]).filter(x=>x.id!==w.id);SV('fttr.city.art.local',all);C.toast('Laporan dikirim. Karya disembunyikan untukmu.');}else{w.likes=(w.likes||0)+1;C.toast('Disukai ♥');}renderList();}

/* ---------- UI ---------- */
function openUI(s){buildUI();ui.hidden=false;$('#artTitle').textContent=s.name;$('#artNote').textContent=api()?'Tersimpan di server kota':'Mode lokal: tersimpan di perangkat ini sampai server kota dikonfigurasi';
  $('#artSticker').hidden=s.kind!=='sticker';$('#artGraf').hidden=s.kind!=='graffiti';$('#artCrop').hidden=true;$('#artList').hidden=true;
  if(s.kind==='sticker'){renderColl();$('#artPlace').disabled=true;$('#artHint').textContent=sel?'Ketuk permukaan untuk menentukan posisi stiker.':'Pilih atau unggah stiker, lalu ketuk permukaan.';}else grafOpen(0);}
function buildUI(){if(ui)return;ui=document.createElement('div');ui.id='artUI';ui.hidden=true;
  ui.innerHTML=`<div class="art-top"><div><b id="artTitle"></b><small id="artNote"></small></div><button class="solid-btn" id="artClose">KELUAR</button></div>
<section id="artSticker" class="art-sheet" hidden><div class="art-row" id="artColl"></div><div class="art-row"><label class="solid-btn acid">＋ UNGGAH<input id="artFile" type="file" accept="image/png,image/jpeg,image/webp" hidden></label><button class="solid-btn" id="artWorks">KARYA</button></div>
<label class="art-range">UKURAN<input id="artSize" type="range" min="70" max="260" value="150"></label><label class="art-range">PUTAR<input id="artRot" type="range" min="-180" max="180" value="0"></label><p class="fineprint" id="artHint"></p><button class="solid-btn acid" id="artPlace" disabled>TEMPEL</button></section>
<section id="artCrop" class="art-sheet" hidden><canvas id="cropCv" width="240" height="240"></canvas><label class="art-range">ZOOM<input id="cropZ" type="range" min="1" max="3" step=".05" value="1"></label><label class="art-range">GESER X<input id="cropX" type="range" min="-120" max="120" value="0"></label><label class="art-range">GESER Y<input id="cropY" type="range" min="-120" max="120" value="0"></label><label class="art-range">PUTAR<input id="cropR" type="range" min="-180" max="180" value="0"></label><div class="art-row"><button class="solid-btn acid" id="cropOk">SIMPAN KE KOLEKSI</button><button class="solid-btn" id="cropNo">BATAL</button></div></section>
<section id="artGraf" class="art-sheet" hidden><div class="art-row" id="grSlots"></div><canvas id="grCv" width="320" height="300"></canvas><div class="art-row" id="grCols"></div><label class="art-range">KUAS<input id="grSize" type="range" min="2" max="36" value="8"></label>
<div class="art-row"><button class="solid-btn acid" data-g="pen">PEN</button><button class="solid-btn" data-g="eraser">HAPUS</button><button class="solid-btn" data-g="tag">TAG</button><label class="solid-btn">GAMBAR<input id="grFile" type="file" accept="image/png,image/jpeg,image/webp" hidden></label><button class="solid-btn" data-g="undo">UNDO</button><button class="solid-btn" data-g="clear">BERSIH</button></div><div class="art-row"><button class="solid-btn acid" id="grSave">SIMPAN KE TEMBOK</button><button class="solid-btn" id="artWorks2">KARYA</button></div></section>
<div id="artList" class="art-list" hidden></div>`;document.body.appendChild(ui);
  $('#artClose').onclick=leave;$('#artWorks').onclick=$('#artWorks2').onclick=()=>{const l=$('#artList');l.hidden=!l.hidden;renderList();};
  for(const id of ['artSize','artRot'])$('#'+id).oninput=()=>{if(pend&&pend.s===cur){pend.w=+$('#artSize').value;pend.rot=+$('#artRot').value*Math.PI/180;paint(cur);}};
  $('#artFile').onchange=e=>pickFile(e.target.files[0],e.target);$('#artPlace').onclick=placeSticker;
  for(const id of ['cropZ','cropX','cropY','cropR'])$('#'+id).oninput=drawCrop;$('#cropNo').onclick=()=>{$('#artCrop').hidden=true;$('#artSticker').hidden=false;};$('#cropOk').onclick=saveCrop;
  grInit();}
function renderColl(){const el=$('#artColl'),list=LS('fttr.city.stickers',[]);el.innerHTML=list.length?'':'<span class="fineprint">Koleksi kosong. Unggah stiker pertamamu.</span>';list.forEach(it=>{const b=document.createElement('button');b.className='art-thumb'+(sel&&sel.id===it.id?' on':'');const i=new Image();i.src=it.data;b.appendChild(i);b.onclick=()=>{const im=new Image();im.onload=()=>{sel={id:it.id,img:im,data:it.data};pend=null;$('#artPlace').disabled=true;$('#artHint').textContent='Ketuk permukaan untuk menentukan posisi stiker.';renderColl();paint(cur);};im.src=it.data;};el.appendChild(b);});}
function pickFile(f,input){if(!f)return;if(!/^image\/(png|jpeg|webp)$/.test(f.type)){C.toast('Gunakan PNG, JPG, atau WebP');return;}if(f.size>6e6){C.toast('Gambar terlalu besar (maks 6 MB)');return;}
  const im=new Image();im.onload=()=>{crop={im,type:f.type};$('#cropZ').value=1;$('#cropX').value=0;$('#cropY').value=0;$('#cropR').value=0;$('#artSticker').hidden=true;$('#artCrop').hidden=false;drawCrop();};im.onerror=()=>C.toast('Gambar tidak bisa dibaca');im.src=URL.createObjectURL(f);if(input)input.value='';}
function cropTo(cv,k){const c=cv.getContext('2d');c.clearRect(0,0,cv.width,cv.height);const im=crop.im,sc=Math.max(cv.width/im.naturalWidth,cv.height/im.naturalHeight)*(+$('#cropZ').value);c.save();c.translate(cv.width/2+(+$('#cropX').value)*k,cv.height/2+(+$('#cropY').value)*k);c.rotate(+$('#cropR').value*Math.PI/180);c.drawImage(im,-im.naturalWidth*sc/2,-im.naturalHeight*sc/2,im.naturalWidth*sc,im.naturalHeight*sc);c.restore();}
function drawCrop(){if(!crop)return;const cv=$('#cropCv');cv.style.background='repeating-conic-gradient(#ddd 0 25%,#fff 0 50%) 0 0/16px 16px';cropTo(cv,1);}
function enc(cv,pngOk){let d=pngOk?cv.toDataURL('image/png'):cv.toDataURL('image/webp',.85);if(d.length>200000)d=cv.toDataURL('image/webp',.7);return d;}
function saveCrop(){if(!crop)return;const cv=mkCanvas(256,256);cropTo(cv,256/240);const data=enc(cv,crop.type==='image/png'),list=LS('fttr.city.stickers',[]);list.unshift({id:'S'+Date.now().toString(36),data});while(list.length>20)list.pop();if(!SV('fttr.city.stickers',list)){C.toast('Penyimpanan perangkat penuh');return;}
  $('#artCrop').hidden=true;$('#artSticker').hidden=false;crop=null;const im=new Image();im.onload=()=>{sel={id:list[0].id,img:im,data};pend=null;$('#artPlace').disabled=true;renderColl();$('#artHint').textContent='Stiker masuk koleksi. Ketuk permukaan untuk menempel.';};im.src=data;}
async function placeSticker(){if(!pend||!sel||pend.s!==cur)return;const p=pend;$('#artPlace').disabled=true;const w=await post(cur,{kind:'sticker',u:+p.u.toFixed(4),v:+p.v.toFixed(4),w:Math.round(p.w),rot:+p.rot.toFixed(3),slot:0,img:sel.data});if(w){pend=null;paint(cur);C.toast('Stiker ditempel!');}else $('#artPlace').disabled=false;}
function renderList(){const l=$('#artList');if(!cur||l.hidden)return;const ws=[...cur.works].reverse().slice(0,12);l.innerHTML=ws.length?ws.map(w=>`<div class="art-item"><span><b>${esc(w.owner||'?')}</b> · ${w.kind==='graffiti'?'slot '+(w.slot+1):'stiker'} · ♥${w.likes||0}</span><button data-r="like" data-id="${esc(w.id)}">♥</button><button data-r="report" data-id="${esc(w.id)}">⚑</button></div>`).join(''):'<p class="fineprint">Belum ada karya pemain di sini.</p>';
  l.querySelectorAll('button').forEach(b=>b.onclick=()=>{const w=cur.works.find(x=>x.id===b.dataset.id);if(w)react(b.dataset.r,w);});}

/* ---------- editor graffiti ---------- */
function grInit(){const cv=$('#grCv');gr={cv,ctx:cv.getContext('2d'),color:'#fffdf3',tool:'pen',undo:[],slot:0,down:false,last:null,raf:0};
  cv.style.background='#8d8d85';$('#grCols').innerHTML=['#fffdf3','#ffffff','#111111','#c4533f','#2a5fa8','#d9a441','#2f8f5b','#e86ab0'].map(c=>`<button class="art-col" data-c="${c}" style="background:${c}"></button>`).join('');
  $('#grCols').onclick=e=>{const c=e.target.dataset.c;if(c){gr.color=c;gr.tool=gr.tool==='eraser'?'pen':gr.tool;markGr();}};
  $('#grSlots').innerHTML=[0,1,2].map(i=>`<button class="solid-btn" data-s="${i}">SLOT ${i+1}</button>`).join('');$('#grSlots').onclick=e=>{const s=e.target.dataset.s;if(s!==undefined)grafOpen(+s);};
  ui.querySelectorAll('[data-g]').forEach(b=>b.onclick=()=>grTool(b.dataset.g));
  const pt=e=>{const r=cv.getBoundingClientRect();return [(e.clientX-r.left)*cv.width/r.width,(e.clientY-r.top)*cv.height/r.height];};
  cv.addEventListener('pointerdown',e=>{e.preventDefault();cv.setPointerCapture(e.pointerId);snap();gr.down=true;gr.last=pt(e);stroke(gr.last,gr.last);});
  cv.addEventListener('pointermove',e=>{if(!gr.down)return;const p=pt(e);stroke(gr.last,p);gr.last=p;});
  const up=()=>{gr.down=false;};cv.addEventListener('pointerup',up);cv.addEventListener('pointercancel',up);
  $('#grFile').onchange=e=>{const f=e.target.files[0];e.target.value='';if(!f||!/^image\/(png|jpeg|webp)$/.test(f.type)||f.size>6e6){C.toast('Gunakan PNG/JPG/WebP maks 6 MB');return;}const im=new Image();im.onload=()=>{snap();const k=Math.min(320/im.naturalWidth,300/im.naturalHeight);gr.ctx.drawImage(im,(320-im.naturalWidth*k)/2,(300-im.naturalHeight*k)/2,im.naturalWidth*k,im.naturalHeight*k);live();};im.src=URL.createObjectURL(f);};
  $('#grSave').onclick=grSave;markGr();}
function markGr(){if(!ui||!gr)return;ui.querySelectorAll('#grCols .art-col').forEach(b=>{b.style.outline=b.dataset.c===gr.color?'3px solid #111111':'none';b.style.outlineOffset='2px';});ui.querySelectorAll('[data-g="pen"],[data-g="eraser"]').forEach(b=>b.classList.toggle('acid',b.dataset.g===gr.tool));}
function snap(){gr.undo.push(gr.ctx.getImageData(0,0,320,300));if(gr.undo.length>12)gr.undo.shift();}
function stroke(a,b){const c=gr.ctx;c.save();c.lineCap=c.lineJoin='round';c.lineWidth=+$('#grSize').value;c.globalCompositeOperation=gr.tool==='eraser'?'destination-out':'source-over';c.strokeStyle=gr.color;c.beginPath();c.moveTo(a[0],a[1]);c.lineTo(b[0]+.01,b[1]);c.stroke();c.restore();live();}
function live(){if(!cur||gr.raf)return;gr.raf=requestAnimationFrame(()=>{gr.raf=0;if(cur&&cur.live)paint(cur);});}
function grTool(t){if(t==='undo'){const d=gr.undo.pop();if(d){gr.ctx.putImageData(d,0,0);live();}return;}if(t==='clear'){snap();gr.ctx.clearRect(0,0,320,300);live();return;}
  if(t==='tag'){const txt=(prompt_('Tulis tag (maks 12 huruf)')||'').slice(0,12).toUpperCase();if(!txt)return;snap();tag(gr.ctx,txt,160,150,Math.min(90,300/txt.length*1.1),gr.color,'#111111',-.08);live();return;}gr.tool=t;markGr();}
function prompt_(m){try{return window.prompt(m);}catch{return '';}}
function grafOpen(slot){gr.slot=slot;gr.undo=[];const c=gr.ctx;c.clearRect(0,0,320,300);const w=cur.works.find(x=>x.kind==='graffiti'&&x.slot===slot),im=w&&IMG.get(w.id);if(im&&im.complete&&im.naturalWidth)c.drawImage(im,0,0,320,300);cur.live={slot,cv:gr.cv};paint(cur);}
async function grSave(){const empty=!gr.ctx.getImageData(0,0,320,300).data.some((v,i)=>i%4===3&&v>0);if(empty){C.toast('Karya masih kosong');return;}const img=enc(gr.cv,true);if(img.length>300000){C.toast('Karya terlalu besar');return;}
  $('#grSave').disabled=true;const w=await post(cur,{kind:'graffiti',slot:gr.slot,u:0,v:0,w:320,rot:0,img});$('#grSave').disabled=false;if(w){cur.live=null;paint(cur);cur.live={slot:gr.slot,cv:gr.cv};C.toast('Karya dipasang di tembok!');}}

if(/[?&]debug\b/.test(location.search))window.__artDbg={mp:()=>({remote:MP.remote.size,sent:MP.sent.size,canv:[...SURF.values()].filter(x=>x.mpCanvas).map(x=>x.id)}),panels:()=>PANELS.map(q=>({id:q.id,a:q.a,b:q.b,nx:q.nx,nz:q.nz,legacy:q.legacy,len:Math.hypot(q.b.x-q.a.x,q.b.z-q.a.z)})),active:()=>vr&&vr.activeSurface?vr.activeSurface.id:null,view:()=>vr&&vr.on?vr.view:null,stk:()=>[...SURF.values()].filter(s=>s.kind==='sticker').map(s=>({id:s.id,name:s.name,x:s.x,z:s.z})),surf:()=>[...SURF.values()].filter(s=>s.kind==='graffiti').map(s=>({id:s.id,len:s.len,W:s.W})),works:id=>{const s=SURF.get(id);return s?s.v38Works.map(w=>({id:w.id,kind:w.kind,srv:!!w.srv,x:w.x,y:w.y,w:w.w,h:w.h})):null},stkSubmit:async(id,box,blob)=>{const w=stickerWall(SURF.get(id),0,0,1),j=await w.submit('sticker',box,blob);await w.addLocal({id:j.id,seq:j.seq,...box},blob);return j;}};
/* v101: COREtan grafiti LIVE antar pemain lewat server kota (fvck-city): goresan yang sedang disemprot pemain lain langsung tampil
   di tembok (lapisan s.mpCanvas), hilang saat dia membuang / ~12 dtk setelah ditempel (karya tersimpan dimuat dari fvck-wall). */
const MP={remote:new Map(),sent:new Map(),busyAt:0,last:0,lastDraw:0,drawP:null,dirty:new Set(),hooked:false};
function mpDraw(){return MP.drawP||(MP.drawP=import('./city-v38-spray.js?v=35').then(m=>m.drawStroke));}
function mpRebuild(id){const s=SURF.get(id);if(!s||!s.ctx||!s.cw)return;const list=[...MP.remote.values()].filter(r=>r.w===id);
  if(!list.length){if(s.mpCanvas){s.mpCanvas=null;paint(s);}return;}
  mpDraw().then(draw=>{if(!s.ctx)return;if(!s.mpCanvas||s.mpCanvas.width!==s.cw||s.mpCanvas.height!==s.ch)s.mpCanvas=mkCanvas(s.cw,s.ch);const g=s.mpCanvas.getContext('2d');g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,s.cw,s.ch);
    g.setTransform(s.cw/(s.W||s.cw),0,0,s.ch/(s.H||s.ch),0,0);list.forEach(r=>{try{draw(g,r.st,0);}catch(e){}});g.setTransform(1,0,0,1,0,0);paint(s);}).catch(()=>{});}
function mpDrop(pred){for(const [k,r] of [...MP.remote])if(pred(r)){MP.remote.delete(k);MP.dirty.add(r.w);}}
function mpHook(){const O=window.FTTROnline;if(MP.hooked||!O||!O.on)return;MP.hooked=true;
  O.on('stroke',m=>{const key=m.from+':'+m.k;
    if(m.del){const r=MP.remote.get(key);if(r)setTimeout(()=>{if(MP.remote.get(key)===r){MP.remote.delete(key);MP.dirty.add(r.w);}},m.keep?12000:0);return;}
    let r=MP.remote.get(key);if(!r){if(!m.st||!SURF.has(m.w)||MP.remote.size>=200)return;r={w:m.w,from:m.from,st:{...m.st,pts:[]}};MP.remote.set(key,r);}
    if(Array.isArray(m.pts)&&r.st.pts.length<6000){r.st.pts.push(...m.pts);MP.dirty.add(r.w);}});
  O.on('leave',id=>mpDrop(r=>r.from===id));O.on('reset',()=>{mpDrop(()=>true);MP.sent.clear();});}
function mpTick(){mpHook();const O=window.FTTROnline,now=performance.now();
  if(MP.dirty.size&&now-MP.lastDraw>140){MP.lastDraw=now;const ids=[...MP.dirty];MP.dirty.clear();ids.forEach(mpRebuild);}
  if(!O||!O.connected||!O.send||now-MP.last<110)return;MP.last=now;
  const sf=vr&&vr.on?vr.activeSurface:null,st=sf?vr.strokes:null;if(vr&&vr.busy)MP.busyAt=now;
  const list=st?st.filter(s=>s.tool!=='hapus'):[],alive=new Set(list.map(s=>s.seed));
  for(const s of list){let q=MP.sent.get(s.seed);if(!q){q={n:0,w:sf.id};MP.sent.set(s.seed,q);}if(q.n>=s.pts.length)continue;
    const pts=s.pts.slice(q.n,q.n+80).map(p=>p.map((v,i)=>i<2?Math.round(v):+(+v||0).toFixed(3)));q.n+=pts.length;const meta={};for(const k in s)if(k!=='pts'&&(typeof s[k]==='number'||typeof s[k]==='string'))meta[k]=s[k];
    O.send({type:'stroke',k:s.seed,w:q.w,st:meta,pts});break;}
  for(const k of [...MP.sent.keys()])if(!alive.has(k)){MP.sent.delete(k);O.send({type:'stroke',k,del:1,keep:now-MP.busyAt<3000?1:0});}}
window.FTTRArt={get on(){return street.on||stkOpen;},update,tap,move(dt){if(vr&&vr.on)vr.move(dt);},pointerDown(e){return !!(vr&&vr.on&&vr.pointerDown(e));},pointerMove(e){return !!(vr&&vr.on&&vr.pointerMove(e));},pointerUp(e){return !!(vr&&vr.on&&vr.pointerUp(e));},front(id){const s=SURF.get(id);return s?{x:s.x+s.nx*1.6,z:s.z+s.nz*1.6}:null;},
  init(core){C=core;T=core.THREE;const S=core.surfaces;S.poles.forEach((p,i)=>addPole(p[0],p[1],p[2],i+3));S.boards.forEach(p=>addBoard(p[0],p[1],p[2]));addFences();}};   /* v47: 5 tembok grafiti lama (S.walls) tidak dipasang lagi: kanvas grafiti = pagar panjang tepi jalan */
})();
