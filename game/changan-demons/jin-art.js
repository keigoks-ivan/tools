import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// Props and effects for the Taiyuan battle (and anything that reuses its fields): signal
// beacons, burning tents, the hand torch, cavalry lanes, ghost horses, speech slips,
// Pei's banner and the three white masks. Every part is built the first time its field
// shows up in the battle object, so other battles pay nothing.
const {PI,sin,cos,hypot,min,max,abs,atan2,floor,ceil}=Math;
const FONT='Brush, "Kaiti TC", "STKaiti", serif';
const X=x=>(x-640)/60,Z=y=>(y-500)/60;
const UP=new T.Vector3(0,1,0);
const clamp01=v=>v<0?0:v>1?1:v;
const smooth=(a,b,v)=>{const k=clamp01((v-a)/(b-a));return k*k*(3-2*k)};
const fract=v=>v-floor(v);
const LIN=new Float32Array(256);for(let i=0;i<256;i++)LIN[i]=(i/255)**2.2;
const mixHex=(a,b,k)=>{
  const r=(a>>16&255)+((b>>16&255)-(a>>16&255))*k,g=(a>>8&255)+((b>>8&255)-(a>>8&255))*k,l=(a&255)+((b&255)-(a&255))*k;
  return (r&255)<<16|(g&255)<<8|(l&255);
};

function painted(w,h,draw,srgb=true){
  const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;
  draw(canvas.getContext('2d'),w,h);
  const map=new T.CanvasTexture(canvas);if(srgb)map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;return map;
}
const seeded=n=>()=>(n=(n*16807)%2147483647)/2147483647;

// scratch objects, so the per-frame code allocates nothing
const _m=new T.Matrix4(),_q=new T.Quaternion(),_v=new T.Vector3(),_s=new T.Vector3(),_e=new T.Euler();
const mH=new T.Matrix4(),mJ=new T.Matrix4(),mK=new T.Matrix4(),mA=new T.Matrix4(),mB=new T.Matrix4(),mR=new T.Matrix4(),mS=new T.Matrix4();
const ZERO=new T.Matrix4().makeScale(0,0,0);

// ---- baked geometry helpers (one merged mesh per material) ----
function bake(geo,hex,px=0,py=0,pz=0,sx=1,sy=1,sz=1,rx=0,ry=0,rz=0){
  const g=geo.clone();
  _e.set(rx,ry,rz);_q.setFromEuler(_e);_m.compose(_v.set(px,py,pz),_q,_s.set(sx,sy,sz));g.applyMatrix4(_m);
  const n=g.attributes.position.count,c=new Float32Array(n*3),col=new T.Color(hex);
  for(let i=0;i<n;i++){c[i*3]=col.r;c[i*3+1]=col.g;c[i*3+2]=col.b}
  g.setAttribute('color',new T.BufferAttribute(c,3));
  if(g.attributes.uv===undefined)g.setAttribute('uv',new T.BufferAttribute(new Float32Array(n*2),2));
  return g;
}
const CUBE=new T.BoxGeometry(1,1,1),BALL=new T.SphereGeometry(1,12,9);
function rodBake(a,b,r0,r1,hex,seg=6){
  const d=new T.Vector3(b[0]-a[0],b[1]-a[1],b[2]-a[2]),len=d.length();
  const g=new T.CylinderGeometry(r1,r0,1,seg,1);
  _q.setFromUnitVectors(UP,d.normalize());
  _m.compose(_v.set((a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2),_q,_s.set(1,len,1));
  g.applyMatrix4(_m);
  const n=g.attributes.position.count,c=new Float32Array(n*3),col=new T.Color(hex);
  for(let i=0;i<n;i++){c[i*3]=col.r;c[i*3+1]=col.g;c[i*3+2]=col.b}
  g.setAttribute('color',new T.BufferAttribute(c,3));
  return g;
}
const merge=list=>{const g=mergeGeometries(list,false);list.forEach(x=>x.dispose());return g};

export function jinArt(small){
  const root=new T.Group();root.name='jin-art';
  const parts={};
  const standard=(color,extra={})=>new T.MeshStandardMaterial({color,roughness:.85,...extra});
  const shadowed=(m)=>{if(!small){m.castShadow=true}m.receiveShadow=true;return m};

  /* ---- shared billboard particle pools: all flame, ember, smoke and glow sprites ---- */
  const atlas=painted(256,128,(c)=>{
    const g=c.createRadialGradient(64,64,0,64,64,64);
    g.addColorStop(0,'rgba(255,255,255,1)');g.addColorStop(.25,'rgba(255,255,255,.55)');g.addColorStop(.6,'rgba(255,255,255,.15)');g.addColorStop(1,'rgba(255,255,255,0)');
    c.fillStyle=g;c.fillRect(0,0,128,128);
    c.save();c.translate(128,0);
    const f=c.createLinearGradient(0,4,0,124);
    f.addColorStop(0,'rgba(255,255,255,0)');f.addColorStop(.28,'rgba(255,255,255,.5)');f.addColorStop(.62,'rgba(255,255,255,1)');f.addColorStop(.9,'rgba(255,255,255,.75)');f.addColorStop(1,'rgba(255,255,255,0)');
    c.fillStyle=f;c.shadowColor='#fff';c.shadowBlur=9;
    for(const k of [1,.78]){
      c.save();c.translate(64,124);c.scale(k,1);c.translate(-64,-124);
      c.beginPath();c.moveTo(64,118);c.bezierCurveTo(22,114,20,74,44,50);c.bezierCurveTo(54,38,52,24,66,6);c.bezierCurveTo(70,26,78,38,86,50);c.bezierCurveTo(110,74,106,114,64,118);c.fill();c.restore();
    }
    c.restore();
  });
  const poolMat=(additive)=>new T.ShaderMaterial({
    transparent:true,depthWrite:false,blending:additive?T.AdditiveBlending:T.NormalBlending,uniforms:{map:{value:atlas}},
    vertexShader:`attribute vec3 aPos;attribute vec3 aSize;attribute vec4 aCol;attribute float aCell;varying vec2 vUv;varying vec4 vCol;
      void main(){vec4 mv=modelViewMatrix*vec4(aPos,1.);float c=cos(aSize.z),s=sin(aSize.z);vec2 p=position.xy*aSize.xy;
      mv.xy+=vec2(c*p.x-s*p.y,s*p.x+c*p.y);vUv=vec2((uv.x+aCell)*.5,uv.y);vCol=aCol;gl_Position=projectionMatrix*mv;}`,
    fragmentShader:`uniform sampler2D map;varying vec2 vUv;varying vec4 vCol;
      void main(){vec4 t=texture2D(map,vUv);gl_FragColor=vec4(t.rgb*vCol.rgb,t.a*vCol.a);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      }`});
  function makePool(cap,additive,order){
    const geo=new T.InstancedBufferGeometry(),q=new T.PlaneGeometry(1,1);
    geo.index=q.index;geo.setAttribute('position',q.attributes.position);geo.setAttribute('uv',q.attributes.uv);
    const mk=(n,k)=>new T.InstancedBufferAttribute(new Float32Array(cap*k),k).setUsage(T.DynamicDrawUsage);
    const aPos=mk('p',3),aSize=mk('s',3),aCol=mk('c',4),aCell=mk('l',1);
    geo.setAttribute('aPos',aPos);geo.setAttribute('aSize',aSize);geo.setAttribute('aCol',aCol);geo.setAttribute('aCell',aCell);
    geo.instanceCount=0;
    const mesh=new T.Mesh(geo,poolMat(additive));mesh.frustumCulled=false;mesh.renderOrder=order;mesh.visible=false;root.add(mesh);
    const pl={mesh,n:0,cap,
      push(x,y,z,w,h,rot,hex,a,cell){
        const i=pl.n;if(i>=cap||a<=.004)return;
        const p=aPos.array,s=aSize.array,c=aCol.array;
        p[i*3]=x;p[i*3+1]=y;p[i*3+2]=z;s[i*3]=w;s[i*3+1]=h;s[i*3+2]=rot;
        c[i*4]=LIN[hex>>16&255];c[i*4+1]=LIN[hex>>8&255];c[i*4+2]=LIN[hex&255];c[i*4+3]=a;aCell.array[i]=cell;pl.n=i+1;
      },
      flush(){
        geo.instanceCount=pl.n;mesh.visible=pl.n>0;
        if(pl.n){aPos.needsUpdate=aSize.needsUpdate=aCol.needsUpdate=aCell.needsUpdate=true}
      }};
    return pl;
  }
  let glow=null,dull=null;
  const GL=()=>glow??=makePool(small?700:1500,true,6);
  const SM=()=>dull??=makePool(small?260:600,false,5);
  // every effect fits the pools; the cell argument is 0 for a soft puff and 1 for a flame tongue

  const WINDX=.4,WINDZ=.15;
  // a stack of flame tongues. r is roughly the flame's radius; (x,y,z) the base centre.
  function flame(x,y,z,r,a,t,seed){
    const gl=GL(),N=small?3:5;
    for(let i=0;i<N;i++){
      const ang=i*2.4+seed,off=r*.3*(i?1:0),ph=t*(8+i*1.7)+seed*3+i*2.1;
      const h=r*(2.0+.55*sin(ph)+.3*sin(ph*1.9+1.3))*(1-.06*i),w=r*(1.25-.13*i);
      const bx=x+cos(ang+t*.8)*off+sin(ph*.7)*r*.1,bz=z+sin(ang+t*.8)*off;
      gl.push(bx,y+h*.46,bz,w,h,.07*sin(ph*.8+i),mixHex(0xff5a1c,0xff8a2c,i/N),.56*a,1);
    }
    const ph=t*11+seed;
    gl.push(x,y+r*.62,z,r*.78,r*1.5*(1+.14*sin(ph)),.03*sin(ph*.6),0xffc460,.8*a,1);
    gl.push(x,y+r*.34,z,r*.46,r*.82*(1+.1*sin(ph*1.3)),0,0xfff0b8,.85*a,1);
    gl.push(x,y+r*.9,z,r*5.2,r*4.2,0,0xff7a24,.13*a,0);
  }
  function embers(x,y,z,r,a,t,seed,n,rise){
    const gl=GL();
    for(let i=0;i<n;i++){
      const ph=fract(t*(.28+.05*(i%3))+i/n+seed*.37),ang=i*12.9+seed*5;
      const sp=r*(.3+.8*ph);
      gl.push(x+cos(ang)*sp+WINDX*ph*ph*r*1.2,y+r*.5+ph*rise,z+sin(ang)*sp+WINDZ*ph*ph*r*.5,.07+.045*r,.07+.045*r,0,mixHex(0xffd27a,0xff5a1c,ph),a*(1-ph)*(.6+.4*sin(t*20+i*3)),0);
    }
  }
  function smoke(x,y,z,r,a,t,seed,n,rise,dark,tint){
    const sm=SM();
    for(let i=0;i<n;i++){
      const ph=fract(t*.1+i/n+seed*.31),k=min(1,ph*5);
      sm.push(x+WINDX*ph*ph*rise*.55+sin(ph*5+i+seed)*r*.3,y+ph*rise,z+WINDZ*ph*ph*rise*.55+cos(ph*4+i)*r*.25,r*2.3*(1.0+2.6*ph),r*2.3*(1.0+2.6*ph),i*1.7+ph*.8,mixHex(tint,dark,min(1,ph*1.8)),a*k*(1-ph)*(1-ph*.4),0);
    }
  }

  /* ---- 1. signal beacons ---- */
  const earthTex=painted(128,256,(c,w,h)=>{
    c.fillStyle='#8f7352';c.fillRect(0,0,w,h);
    const r=seeded(31);
    for(let y=0;y<h;y+=15){c.fillStyle=y%30?'#7c6244':'#9d805c';c.fillRect(0,y,w,13);c.fillStyle='#4a36228a';c.fillRect(0,y+13,w,2)}
    for(let i=0;i<220;i++){c.fillStyle=r()>.5?'#5c452e66':'#b4966c55';c.fillRect(r()*w,r()*h,2+r()*8,1+r()*2)}
    for(let i=0;i<46;i++){c.fillStyle='#d3b57a';c.fillRect(r()*w,r()*h,1,5+r()*6)}
    for(let i=0;i<5;i++){c.strokeStyle='#3a2a1a99';c.lineWidth=1.4;c.beginPath();let x=r()*w,y=r()*h;c.moveTo(x,y);for(let k=0;k<5;k++)c.lineTo(x+=(r()-.5)*10,y+=6+r()*10);c.stroke()}
    const g=c.createLinearGradient(0,0,0,h);g.addColorStop(0,'#00000000');g.addColorStop(1,'#1a110a66');c.fillStyle=g;c.fillRect(0,0,w,h);
  });
  earthTex.wrapS=earthTex.wrapT=T.RepeatWrapping;earthTex.repeat.set(2,1);
  let bGeo=null;
  function beaconGeos(){
    if(bGeo)return bGeo;
    const earth=new T.CylinderGeometry(2.05,2.97,2.6,4,1,false).rotateY(PI/4).translate(0,1.3,0);
    const wood=[],iron=[],stone=[];
    wood.push(bake(CUBE,0x6a4a30,0,2.72,0,3.5,.22,3.5));
    for(const k of [-1,1]){wood.push(bake(CUBE,0x4f3623,k*1.2,2.58,0,.18,.18,3.4),bake(CUBE,0x5a3d28,0,2.58,k*1.2,3.4,.18,.18))}
    const pc=[[-1.55,-1.55],[1.55,-1.55],[1.55,1.55],[-1.55,1.55]];
    for(const [x,z] of pc)wood.push(rodBake([x,2.8,z],[x,3.55,z],.075,.07,0x4a3222));
    for(let i=0;i<4;i++){const a=pc[i],b=pc[(i+1)%4];for(const y of [3.2,3.5])wood.push(rodBake([a[0],y,a[1]],[b[0],y,b[1]],.04,.04,0x5a3d28))}
    // ladder
    for(const x of [-.32,.32])wood.push(rodBake([x,0,2.9],[x,2.75,2.0],.055,.055,0x6e4c30));
    for(let i=0;i<6;i++){const f=(i+.7)/6.6;wood.push(rodBake([-.32,2.75*f,2.9-.9*f],[.32,2.75*f,2.9-.9*f],.04,.04,0x6e4c30))}
    // a red field pennant on the south-east post
    wood.push(rodBake([1.55,3.55,1.55],[1.55,4.7,1.55],.04,.035,0x3b2a1c));
    wood.push(bake(CUBE,0xa6261c,1.55,4.42,1.2,.03,.62,.62,0,0,0));
    wood.push(bake(CUBE,0xe0ad5b,1.55,4.42,1.2,.035,.06,.62));
    wood.push(bake(CUBE,0xe0ad5b,1.55,4.12,1.2,.035,.05,.62));
    // rubble and drive stakes
    const r=seeded(5);
    for(let i=0;i<9;i++){const a=i/9*PI*2+.3,d=2.5+r()*.5;stone.push(bake(CUBE,i%2?0x6b6154:0x7a6e5e,cos(a)*d,.18,sin(a)*d,.5+r()*.5,.3+r()*.25,.5+r()*.5,0,r()*3,0))}
    for(let i=0;i<6;i++){const a=i/6*PI*2+.6;wood.push(rodBake([cos(a)*2.9,0,sin(a)*2.9],[cos(a)*2.75,.9,sin(a)*2.75],.07,.04,0x4f3623))}
    // the iron basket on four legs
    const by=3.55,ty=4.5;
    for(const [x,z] of [[-.55,-.55],[.55,-.55],[.55,.55],[-.55,.55]])iron.push(rodBake([x,2.8,z],[x*.58,by,z*.58],.06,.05,0x2c2b2e));
    iron.push(bake(new T.TorusGeometry(.33,.04,5,14).rotateX(PI/2),0x37363a,0,by,0));
    iron.push(bake(new T.TorusGeometry(.64,.045,5,18).rotateX(PI/2),0x37363a,0,ty,0));
    iron.push(bake(new T.TorusGeometry(.5,.035,5,16).rotateX(PI/2),0x37363a,0,(by+ty)/2+.1,0));
    for(let i=0;i<8;i++){const a=i/8*PI*2;iron.push(rodBake([cos(a)*.33,by,sin(a)*.33],[cos(a)*.64,ty,sin(a)*.64],.032,.032,0x34333a))}
    iron.push(bake(new T.CylinderGeometry(.34,.34,.05,12),0x2a292c,0,by,0));
    // kindling: brushwood and split logs heaped in the basket
    for(let i=0;i<22;i++){
      const a=r()*PI*2,d=r()*.42,x=cos(a)*d,z=sin(a)*d,tilt=(r()-.5)*1.2,ta=r()*PI*2;
      const ox=cos(ta)*tilt*.6,oz=sin(ta)*tilt*.6,y0=by+.05+r()*.3;
      wood.push(rodBake([x-ox,y0,z-oz],[x+ox,y0+.65+r()*.3,z+oz],.03+r()*.025,.025,i%3?0x5b4128:0x3a2a1c,5));
    }
    bGeo={earth,wood:merge(wood),iron:merge(iron),stone:merge(stone)};
    return bGeo;
  }
  const bMats=(()=>{let m=null;return ()=>m??=({
    earth:standard(0xffffff,{map:earthTex,roughness:.97}),
    wood:standard(0xffffff,{vertexColors:true,roughness:.85}),
    iron:standard(0xffffff,{vertexColors:true,roughness:.5,metalness:.55}),
    stone:standard(0xffffff,{vertexColors:true,roughness:.95})});})();
  function buildBeacon(){
    const g=new T.Group(),G=beaconGeos(),M=bMats();
    g.add(shadowed(new T.Mesh(G.earth,M.earth)),shadowed(new T.Mesh(G.wood,M.wood)),shadowed(new T.Mesh(G.iron,M.iron)),shadowed(new T.Mesh(G.stone,M.stone)));
    const coalMat=new T.MeshBasicMaterial({color:0x3a1a10,fog:false});
    const coal=new T.Mesh(new T.CircleGeometry(.5,12).rotateX(-PI/2),coalMat);coal.position.y=3.6;g.add(coal);
    root.add(g);
    return {g,coalMat,k:0,seed:Math.random()*10};
  }
  const COAL_OFF=new T.Color(0x3a1a10),COAL_ON=new T.Color(0xffa23c);
  function updateBeacons(a,t,w,warn,dt){
    const list=a.beacons;
    if(!list||!list.length){for(const b of parts.beacons||[])b.g.visible=false;return}
    const set=parts.beacons??=[];
    for(let i=0;i<list.length&&i<8;i++){
      const d=list[i],b=set[i]??=buildBeacon(),gy=w.floor(d.x,d.z),pr=clamp01(d.progress||0);
      b.g.visible=true;b.g.position.set(d.x,gy,d.z);b.g.rotation.y=i*.7;
      b.k+=((d.lit?1:0)-b.k)*min(1,dt*(d.lit?2.4:6));
      const k=b.k,top=gy+4.2,sd=b.seed;
      b.coalMat.color.lerpColors(COAL_OFF,COAL_ON,max(pr,k));
      if(k>.03){
        // the lit fire: tall flame, a pillar of dark smoke that stays readable at 40 m
        const fl=.8+.2*sin(t*13+sd);
        flame(d.x,top,d.z,(.6+1.5*k),fl*clamp01(k*1.6),t,sd);
        flame(d.x+.3,top-.1,d.z-.25,(.5+.9*k),.8*k,t+.7,sd+3);
        embers(d.x,top,d.z,1.4*k,k,t,sd,small?6:12,9);
        smoke(d.x,top+2.2,d.z,1.0,.7*k,t,sd,small?14:24,28,0x241f1d,0x5c2d1c);
        GL().push(d.x,top+2.6,d.z,12*k,12*k,0,0xff8a30,.24*k,0);
      }
      if(k<.97&&pr>0){
        // progress: a spark first, then a small fire that begins to smoke
        const u=(1-k)*pr,fl=pr<.25?(sin(t*23+sd)>-.2?1:.25)*(.5+.5*sin(t*7.3)):1;
        flame(d.x,top-.05,d.z,.12+.75*u*u+.1*pr,(.45+.55*pr)*fl*(1-k),t,sd+1);
        if(pr>.2)smoke(d.x,top+.6,d.z,.5,.3*pr*(1-k),t,sd,small?3:5,6+pr*5,0x4a423d,0x6a4a3a);
        if(pr>.1)embers(d.x,top,d.z,.5,pr*(1-k),t,sd,small?2:4,3);
      }
      if(!d.lit){warn(d.x,gy,d.z,4.2,0xff7a2a);if(pr>0)warn(d.x,gy,d.z,max(.2,4.2*pr),0xffe29a)}
      else warn(d.x,gy,d.z,4.2,0xffcf6a);
    }
    for(let i=list.length;i<set.length;i++)set[i].g.visible=false;
  }

  /* ---- 2. fires on tents ---- */
  function updateFires(a,t){
    const list=a.fires;
    if(!list||!list.length)return;
    for(let i=0;i<list.length&&i<8;i++){
      const f=list[i],heat=f.heat===undefined?1:clamp01(f.heat);
      if(heat<.02)continue;
      const r=max(.2,(f.size||2)*(.35+.65*heat)),sd=i*1.37+(f.x*.13+f.z*.29)%5;
      const grow=min(1,.35+(t*0+1)*.65);
      flame(f.x,f.y,f.z,r*.78*grow,min(1,.55+heat*.6),t,sd);
      flame(f.x+r*.45,f.y-.1,f.z-r*.3,r*.5,.75*heat,t+1.1,sd+2);
      flame(f.x-r*.4,f.y-.1,f.z+r*.35,r*.42,.7*heat,t+2.3,sd+4);
      embers(f.x,f.y,f.z,r,heat,t,sd,small?6:12,r*5);
      smoke(f.x,f.y+r*1.3,f.z,r*.9,.55*heat,t,sd,small?3:5,r*5.5,0x28221f,0x4c2a1e);
    }
  }

  /* ---- 3. the hand torch ---- */
  function updateTorch(a,t){
    const h=a.hero;
    if(!a.tents||!(a.torch>0)||!h){if(parts.torch)parts.torch.g.visible=false;return}
    const tc=parts.torch??=(()=>{
      const g=new T.Group(),m=merge([rodBake([0,0,0],[0,.95,0],.03,.026,0x4a3220,6),rodBake([0,.84,0],[0,1.04,0],.05,.042,0x241812,7),bake(BALL,0xbc8f55,0,.96,0,.065,.04,.065)]);
      g.add(new T.Mesh(m,standard(0xffffff,{vertexColors:true})));root.add(g);return {g};
    })();
    tc.g.visible=true;
    const hx=X(h.x),hz=Z(h.y),f=h.facing||0,hy=(h.ground||0)+(a.mounted?.75:0);
    const px=hx-sin(f)*.55+cos(f)*.2,pz=hz+cos(f)*.55+sin(f)*.2;
    tc.g.position.set(px,hy+(h.height||1.7)*.52,pz);tc.g.rotation.z=-.1;
    const k=clamp01(a.torch/16),low=a.torch<3?(sin(t*31)>-.3?1:.35):1;
    const r=.1+.2*k,top=tc.g.position.y+1.02;
    flame(px,top,pz,r,low*(.55+.45*k),t,5.5);
    embers(px,top,pz,.2+.2*k,low*(.4+.6*k),t,2.2,small?2:5,1.4);
    GL().push(px,top+.3,pz,1.2+2.4*k,1.2+2.4*k,0,0xff8a30,.16*low*k,0);
    if(a.torch<8)smoke(px,top+.2,pz,.18,.25*(1-a.torch/8),t,1.7,3,1.6,0x4a423d,0x6a4a3a);
  }

  /* ---- 4. cavalry lanes ---- */
  const laneTex=painted(128,128,(c,W,H)=>{
    const g=c.createLinearGradient(0,0,W,0);
    g.addColorStop(0,'rgba(255,80,20,1)');g.addColorStop(.1,'rgba(255,100,30,.85)');g.addColorStop(.5,'rgba(235,60,15,.72)');g.addColorStop(.9,'rgba(255,100,30,.85)');g.addColorStop(1,'rgba(255,80,20,1)');
    c.fillStyle=g;c.fillRect(0,0,W,H);
    c.lineCap='round';c.lineJoin='round';
    for(const [y,lw,col] of [[24,13,'#ffe29a'],[78,13,'#ffb056']]){
      c.strokeStyle=col;c.lineWidth=lw;c.beginPath();c.moveTo(18,y+34);c.lineTo(W/2,y);c.lineTo(W-18,y+34);c.stroke();
    }
    // hoof marks between the chevrons
    c.fillStyle='#ffd080';
    for(const [x,y] of [[40,108],[88,108],[40,58],[88,58]]){c.beginPath();c.ellipse(x,y,6.5,8,0,0,7);c.fill();c.clearRect(x-1.2,y-9,2.4,8)}
  },true);
  laneTex.wrapS=laneTex.wrapT=T.RepeatWrapping;
  const LMAX=44,LTILE=3.4,lanes=new WeakMap();
  function buildLane(){
    const geo=new T.BufferGeometry(),n=(LMAX+1)*2,idx=[];
    geo.setAttribute('position',new T.BufferAttribute(new Float32Array(n*3),3));
    geo.setAttribute('uv',new T.BufferAttribute(new Float32Array(n*2),2));
    geo.setAttribute('color',new T.BufferAttribute(new Float32Array(n*4),4));
    for(let i=0;i<LMAX;i++){const k=i*2;idx.push(k,k+1,k+2,k+1,k+3,k+2)}
    geo.setIndex(idx);
    const mat=new T.MeshBasicMaterial({map:laneTex,vertexColors:true,transparent:true,depthWrite:false,fog:false,toneMapped:false,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-4,polygonOffsetUnits:-4});
    const mesh=new T.Mesh(geo,mat);mesh.frustumCulled=false;mesh.renderOrder=3;root.add(mesh);
    return {mesh,owner:null,mat,geo};
  }
  function shapeLane(s,l,w){
    const dx=l.to.x-l.x,dz=l.to.z-l.z,len=hypot(dx,dz)||1,ux=dx/len,uz=dz/len,nx=-uz*1.1,nz=ux*1.1;
    const n=max(2,min(LMAX,ceil(len/1.15)));
    const pos=s.geo.attributes.position,uv=s.geo.attributes.uv,col=s.geo.attributes.color;
    for(let i=0;i<=n;i++){
      const u=i/n,x=l.x+dx*u,z=l.z+dz*u;
      pos.setXYZ(i*2,x+nx,w.floor(x+nx,z+nz)+.12,z+nz);pos.setXYZ(i*2+1,x-nx,w.floor(x-nx,z-nz)+.12,z-nz);
      const v=u*len/LTILE;uv.setXY(i*2,0,v);uv.setXY(i*2+1,1,v);
      const al=min(1,u*len/2.5)*(.55+.45*smooth(.5,1,u));
      col.setXYZ(i*2,1,1,1);col.setW(i*2,al);col.setXYZ(i*2+1,1,1,1);col.setW(i*2+1,al);
    }
    pos.needsUpdate=uv.needsUpdate=col.needsUpdate=true;
    s.geo.setDrawRange(0,n*6);
  }
  function updateLanes(a,t,w){
    const list=a.lanes,set=parts.lanes;
    if(!list||!list.length){if(set)for(const s of set){s.mesh.visible=false;s.owner=null}return}
    const S=parts.lanes??=[];
    for(const s of S)s.live=false;
    for(let i=0;i<list.length&&i<6;i++){
      const l=list[i];
      let s=null;
      for(const o of S)if(o.owner===l){s=o;break}
      if(!s){
        for(const o of S)if(!o.owner||!o.mesh.visible){s=o;break}
        if(!s&&S.length<6){s=buildLane();S.push(s)}
        if(!s)continue;
        s.owner=l;s.t0=t;shapeLane(s,l,w);
      }
      s.live=true;
      const left=l.until-t,dur=max(.8,l.until-s.t0);
      const rise=clamp01(1-left/dur),fade=left<0?clamp01(1+left/1.2):1;
      const pulse=.88+.12*sin(t*(10+14*rise));
      s.mesh.visible=fade>.01;
      s.mat.opacity=(.38+.62*rise)*fade*pulse;
      s.mat.color.setScalar(.7+.45*rise);
    }
    for(const s of S)if(!s.live){s.mesh.visible=false;s.owner=null}
    laneTex.offset.y=-t*(1.6+.5)/LTILE;
  }

  /* ---- 5. ghost horses under the riders ---- */
  const K=1.2,HMAX=12;
  const L1=.4,L2=.4;
  let hGeo=null;
  function horseGeos(){
    if(hGeo)return hGeo;
    const sph=new T.SphereGeometry(1,small?9:12,small?6:8),body=[];
    const D=0x1b1b24,D2=0x24232d,L=0x2f2e3a;
    body.push(bake(sph,D,0,.98,0,.33,.34,.80),bake(sph,D2,0,.99,.5,.33,.37,.36),bake(sph,D2,0,1.0,-.52,.35,.37,.37));
    body.push(bake(sph,L,0,.82,.1,.26,.2,.6));
    body.push(rodBake([0,1.08,.62],[0,1.64,1.0],.19,.11,D2,8));
    body.push(bake(sph,D,0,1.68,1.2,.13,.15,.28,.6,0,0),bake(sph,L,0,1.53,1.42,.115,.105,.15,.6,0,0));
    body.push(bake(new T.ConeGeometry(.045,.16,5),D,.075,1.9,1.1,1,1,1,-.2,0,-.2),bake(new T.ConeGeometry(.045,.16,5),D,-.075,1.9,1.1,1,1,1,-.2,0,.2));
    body.push(rodBake([0,1.08,-.84],[0,.62,-1.22],.07,.03,D2,6));
    // saddle cloth: red with a gold hem, and a flat saddle
    body.push(bake(CUBE,0x6a1a14,0,1.19,-.02,.4,.05,.62),bake(CUBE,0xd2a050,0,1.165,-.02,.42,.02,.64),bake(CUBE,0x3a2418,0,1.23,-.02,.26,.05,.34));
    // bridle
    body.push(bake(new T.TorusGeometry(.125,.012,4,10),0xd2a050,0,1.46,1.38,1,1,1,PI/2-.6,0,0));
    // chest strap and gold roundels
    body.push(bake(new T.TorusGeometry(.35,.015,4,14),0xd2a050,0,.98,.62,1,1,1,0,PI/2,0));
    const upper=new T.CylinderGeometry(.115,.075,1,6,1).translate(0,-.5,0);
    const lower=merge([bake(new T.CylinderGeometry(.065,.05,1,6,1).translate(0,-.5,0),0x1d1d26),bake(BALL,0x2f2e3a,0,-.02,0,.08,.19,.08),bake(CUBE,0x16161c,0,-.97,.012,.1,.22,.14)]);
    const upperC=bake(upper,0x1f1f28);
    hGeo={body:merge(body),upper:upperC,lower};
    return hGeo;
  }
  const horseMat=()=>{
    const m=standard(0xffffff,{vertexColors:true,roughness:.62,metalness:.15,emissive:0x1a0603});
    m.onBeforeCompile=sh=>{
      sh.fragmentShader=sh.fragmentShader.replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
        totalEmissiveRadiance+=vec3(1.,.34,.09)*pow(1.-abs(dot(normalize(vNormal),normalize(vViewPosition))),3.)*.85;`);
    };
    return m;
  };
  function buildHorses(){
    const G=horseGeos(),M=horseMat(),g=new T.Group();
    const body=new T.InstancedMesh(G.body,M,HMAX),up=new T.InstancedMesh(G.upper,M,HMAX*4),lo=new T.InstancedMesh(G.lower,M,HMAX*4);
    for(const m of [body,up,lo]){m.frustumCulled=false;m.castShadow=!small;m.receiveShadow=true;m.instanceMatrix.setUsage(T.DynamicDrawUsage);g.add(m);for(let i=0;i<m.count;i++)m.setMatrixAt(i,ZERO)}
    root.add(g);
    const slots=[];
    for(let i=0;i<HMAX;i++)slots.push({owner:null,dying:false,age:0,x:0,y:0,z:0,rot:0,phase:i*1.7,speed:0,vx:0,vz:0,stamp:0,seed:i*2.3+.7,init:false,live:false});
    return {g,body,up,lo,slots,frame:0};
  }
  // local-to-world helper for effects on the horse; results land in WX/WY/WZ
  let WX=0,WY=0,WZ=0;
  const lw=(s,lx,ly,lz)=>{const sr=sin(s.rot),cr=cos(s.rot);WX=s.x+(lz*sr+lx*cr)*K;WY=s.y+ly*K;WZ=s.z+(lz*cr-lx*sr)*K};
  const LEGS=[[-.17,.78,.58,0.55,.55],[.17,.78,.58,.62,.55],[-.18,.8,-.6,0,.62],[.18,.8,-.6,.12,.62]];
  function poseHorse(H,i,s,sc,t,w){
    const run=s.run,ph=s.phase,bob=run*.05*(.5+.5*sin(ph*2+.6));
    const pitch=run*.045*sin(ph+.4);
    mH.makeRotationY(s.rot);mH.setPosition(s.x,s.y+bob*K,s.z);
    mS.makeScale(K*sc,K*sc,K*sc);mH.multiply(mS);
    mR.makeRotationX(pitch);mH.multiply(mR);
    H.body.setMatrixAt(i,mH);
    for(let k=0;k<4;k++){
      const LG=LEGS[k],lx=LG[0],ly=LG[1],lz=LG[2],del=LG[3],amp=LG[4],c=ph+del*6.283;
      const a=run*amp*sin(c)+(1-run)*.04*sin(t*1.3+k),bend=run*(.25+.95*max(0,cos(c))**1.3)*(k<2?1.0:.85)+.02;
      mJ.copy(mH).multiply(mA.makeTranslation(lx,ly,lz));
      mK.copy(mJ).multiply(mB.makeRotationX(-a));
      mA.makeScale(1,L1,1);_m.copy(mK).multiply(mA);H.up.setMatrixAt(i*4+k,_m);
      mK.multiply(mA.makeTranslation(0,-L1,0)).multiply(mB.makeRotationX(bend));
      mA.makeScale(1,L2,1);_m.copy(mK).multiply(mA);H.lo.setMatrixAt(i*4+k,_m);
    }
  }
  function hideHorse(H,i){H.body.setMatrixAt(i,ZERO);for(let k=0;k<4;k++){H.up.setMatrixAt(i*4+k,ZERO);H.lo.setMatrixAt(i*4+k,ZERO)}}
  function horseEffects(s,t,sc){
    const gl=GL(),sd=s.seed,run=s.run;
    // ember mane running down the neck, burning tail, eyes
    const M=small?4:7;
    for(let k=0;k<M;k++){
      const u=k/(M-1),ph=t*10+k*1.9+sd;
      lw(s,0,1.2+.5*u+.12,.62+.38*u);
      const h=(.62-.18*u)*K*sc*(.85+.2*sin(ph)+.1*sin(ph*2.3)),wd=.36*K*sc;
      gl.push(WX,WY+h*.4,WZ,wd,h,.1*sin(ph*.7),mixHex(0xff5a1c,0xffa23c,u*.7),.62*sc,1);
      if(k%2===0)gl.push(WX,WY+h*.25,WZ,wd*.5,h*.6,0,0xffe2a0,.7*sc,1);
    }
    lw(s,0,.95,-1.0);gl.push(WX,WY+.2*K,WZ,.42*K,.75*K*(.85+.2*sin(t*12+sd)),.1*sin(t*5+sd),0xff6a22,.55*sc,1);
    lw(s,0,.8,-1.15);gl.push(WX,WY,WZ,1.3,1.3,0,0xff7a24,.12*sc,0);
    for(const side of [-1,1]){
      lw(s,side*.115,1.73,1.3);
      gl.push(WX,WY,WZ,.14*K,.14*K,0,0xffe0a0,.95*sc,0);
      gl.push(WX,WY,WZ,.42*K,.42*K,0,0xff6a1c,.45*sc,0);
    }
    // dust and hoof embers behind
    const sm=SM(),nd=small?3:6,ne=small?2:4,vx=s.vx,vz=s.vz;
    for(let i=0;i<nd;i++){
      const age=fract(t*1.1+i/nd+sd*.17);
      sm.push(s.x-vx*age*.55+sin(i*5+sd)*.35,s.y+.12+age*.6,s.z-vz*age*.55+cos(i*4+sd)*.35,.55+age*1.9,.55+age*1.9,i,0xa68058,.26*(1-age)*run*sc,0);
    }
    for(let i=0;i<ne;i++){
      const age=fract(t*1.7+i/ne+sd*.31);
      gl.push(s.x-vx*age*.35+sin(i*7+sd)*.3,s.y+.15+age*.9,s.z-vz*age*.35+cos(i*3+sd)*.3,.1,.1,0,mixHex(0xffd27a,0xff5a1c,age),(1-age)*run*sc,0);
    }
  }
  function updateRiders(a,t,w,dt){
    const list=a.enemies;
    let any=false;
    if(list)for(let i=0;i<list.length;i++){const e=list[i];if(e.rider&&e.hp>0){any=true;break}}
    const H=parts.horses;
    if(!any&&(!H||!H.g.visible))return;
    const P=parts.horses??=buildHorses();
    if(!any&&!P.slots.some(s=>s.owner||s.dying)){P.g.visible=false;return}
    P.g.visible=true;P.frame++;
    if(any)for(let i=0;i<list.length;i++){
      const e=list[i];
      if(!e.rider||e.hp<=0)continue;
      let s=null;
      for(let k=0;k<HMAX;k++)if(P.slots[k].owner===e){s=P.slots[k];break}
      if(!s){
        for(let k=0;k<HMAX;k++)if(!P.slots[k].owner&&!P.slots[k].dying){s=P.slots[k];break}
        if(!s)for(let k=0;k<HMAX;k++)if(!P.slots[k].owner){s=P.slots[k];break}
        if(!s)continue;
        s.owner=e;s.dying=false;s.init=false;
      }
      s.stamp=P.frame;
      const x=X(e.x),z=Z(e.y),gy=e.ground??w.floor(x,z),target=PI/2-(e.facing||0);
      if(!s.init){s.x=x;s.z=z;s.y=gy;s.rot=target;s.speed=0;s.vx=s.vz=0;s.init=true}
      else if(dt>0){
        const sp=min(14,hypot(x-s.x,z-s.z)/dt);
        s.vx+=((x-s.x)/dt-s.vx)*min(1,dt*8);s.vz+=((z-s.z)/dt-s.vz)*min(1,dt*8);
        s.speed+=(sp-s.speed)*min(1,dt*8);
        s.x=x;s.z=z;s.y=gy;
        s.rot+=atan2(sin(target-s.rot),cos(target-s.rot))*min(1,dt*12);
      }
    }
    for(let k=0;k<HMAX;k++){
      const s=P.slots[k];
      if(s.owner&&s.stamp!==P.frame){s.owner=null;s.dying=true;s.age=0}
      if(!s.owner&&!s.dying){if(s.live){hideHorse(P,k);s.live=false}continue}
      s.live=true;
      let sc=1;
      if(s.dying){
        s.age+=dt;sc=1-s.age/.45;
        if(sc<=0){s.dying=false;hideHorse(P,k);s.live=false;continue}
        s.speed*=.9;
      }
      s.run=clamp01(s.speed/2.5);
      s.phase+=dt*(.9+.17*s.speed)*PI*2;
      poseHorse(P,k,s,max(.001,sc),t,w);
      horseEffects(s,t,max(0,sc));
      if(s.dying){
        const gl=GL();
        for(let q=0;q<(small?5:10);q++){const ang=q*2.4+s.seed,r=s.age*3.2;gl.push(s.x+cos(ang)*r*.6,s.y+1+s.age*1.8+sin(q*3)*.3,s.z+sin(ang)*r*.6,.18,.18,0,0xffa040,(1-s.age/.45)*.9,0)}
      }
    }
    P.body.instanceMatrix.needsUpdate=P.up.instanceMatrix.needsUpdate=P.lo.instanceMatrix.needsUpdate=true;
  }

  /* ---- 6. speech slips ---- */
  const slipCache=new Map(),gold={value:0};
  function slipFor(text){
    let s=slipCache.get(text);
    if(s)return s;
    const chars=[...text].slice(0,12),n=max(2,chars.length),W=64*n+110,H=116;
    const draw=(c)=>{
      c.clearRect(0,0,W,H);
      c.save();c.shadowColor='#00000088';c.shadowBlur=8;c.shadowOffsetY=3;
      const r=seeded(chars.length*13+text.charCodeAt(0));
      c.fillStyle='#ecdcae';c.beginPath();c.moveTo(10,12);
      for(let x=10;x<=W-10;x+=9)c.lineTo(x,10+r()*5);
      for(let y=12;y<=H-14;y+=9)c.lineTo(W-10-r()*4,y);
      for(let x=W-10;x>=10;x-=9)c.lineTo(x,H-12-r()*3);
      for(let y=H-14;y>=12;y-=9)c.lineTo(10+r()*4,y);
      c.closePath();c.fill();c.restore();
      c.save();c.clip();
      const g=c.createLinearGradient(0,0,0,H);g.addColorStop(0,'#fff6d8');g.addColorStop(1,'#d2b878');c.fillStyle=g;c.globalAlpha=.7;c.fillRect(0,0,W,H);c.globalAlpha=1;
      for(let i=0;i<90;i++){c.fillStyle=r()>.5?'#a7864a30':'#fff4cc30';c.fillRect(r()*W,r()*H,2+r()*9,1)}
      c.restore();
      c.strokeStyle='#9c2b1c';c.lineWidth=3;c.strokeRect(20,20,W-40,H-52);
      c.font='bold 62px '+FONT;c.textAlign='center';c.textBaseline='middle';
      c.fillStyle='#2a1a10';c.shadowColor='#ffffff55';c.shadowBlur=2;
      chars.forEach((ch,i)=>c.fillText(ch,W/2+(i-(chars.length-1)/2)*64,53));
      c.shadowBlur=0;
      c.fillStyle='#8a3a1a';c.beginPath();c.arc(W/2,4,5,0,7);c.fill();
    };
    const tex=painted(W,H,draw);
    const mat=new T.SpriteMaterial({map:tex,transparent:true,depthTest:false,depthWrite:false,fog:false,toneMapped:false});
    mat.onBeforeCompile=sh=>{
      sh.uniforms.uLeft=gold;
      sh.fragmentShader=sh.fragmentShader.replace('void main()','uniform float uLeft;\nvoid main()').replace('#include <map_fragment>',`#include <map_fragment>
        if(diffuseColor.a>.4&&vMapUv.y<.22&&vMapUv.y>.09&&vMapUv.x>.09&&vMapUv.x<.91){
          float f=step((vMapUv.x-.09)/.82,uLeft);
          diffuseColor.rgb=mix(vec3(.3,.2,.1),vec3(1.,.62,.08),f);}`);
    };
    const sprite=new T.Sprite(mat);sprite.renderOrder=20;sprite.center.set(.5,.5);
    s={sprite,aspect:W/H};slipCache.set(text,s);
    if(document.fonts?.load)document.fonts.load('bold 62px Brush',text).then(()=>{tex.image.getContext('2d');draw(tex.image.getContext('2d'));tex.needsUpdate=true}).catch(()=>{});
    return s;
  }
  function updateSpeech(a,t){
    const sp=a.speech,cur=parts.speech;
    if(!sp||!sp.text){if(cur)cur.visible=false;return}
    const s=slipFor(sp.text);
    if(cur&&cur!==s.sprite)cur.visible=false;
    parts.speech=s.sprite;
    if(!s.sprite.parent)root.add(s.sprite);
    s.sprite.visible=true;
    const H=.95;
    s.sprite.scale.set(H*s.aspect,H,1);
    s.sprite.position.set(sp.x,sp.y+.06*sin(t*2.2),sp.z);
    gold.value=clamp01(sp.left);
  }

  /* ---- 7. the true colours of Pei ---- */
  const clothCache=[];
  function banner(stage){
    return clothCache[stage]??=painted(256,420,(c,W,H)=>{
      const r=seeded(40+stage);
      const g=c.createLinearGradient(0,0,0,H);g.addColorStop(0,'#b8281e');g.addColorStop(1,'#8e1a14');
      c.fillStyle=g;c.fillRect(0,0,W,H);
      // silk weave
      c.fillStyle='#00000012';for(let y=0;y<H;y+=3)c.fillRect(0,y,W,1);
      c.strokeStyle='#e5b35a';c.lineWidth=11;c.strokeRect(9,9,W-18,H-40);c.lineWidth=3;c.strokeRect(26,26,W-52,H-74);
      // cloud scrolls at the head
      c.lineWidth=4;for(const x of [W*.3,W*.7]){c.beginPath();c.arc(x,62,16,PI,PI*2.5);c.stroke()}
      c.fillStyle='#e5b35a';c.font='bold 205px '+FONT;c.textAlign='center';c.textBaseline='middle';
      c.shadowColor='#3a0a06';c.shadowBlur=6;c.fillText('裴',W/2,H*.47);c.shadowBlur=0;
      c.font='30px '+FONT;c.fillStyle='#f0cf86';c.fillText('河東',W/2,H*.78);
      c.beginPath();c.arc(W/2,H*.9-14,8,0,7);c.fill();
      if(stage>0){
        // soot creeping up from the hem, scorch marks and holes
        const s=c.createLinearGradient(0,H*(stage>1?.2:.55),0,H);s.addColorStop(0,'#00000000');s.addColorStop(1,stage>1?'#0c0604f0':'#0c060499');
        c.fillStyle=s;c.fillRect(0,0,W,H);
        c.globalCompositeOperation='destination-out';
        const holes=stage>1?9:3;
        for(let i=0;i<holes;i++){
          const x=20+r()*(W-40),y=H*(stage>1?.18:.45)+r()*H*.4,rad=(stage>1?14:9)+r()*(stage>1?30:14);
          c.beginPath();c.ellipse(x,y,rad,rad*(.6+r()*.6),r()*3,0,7);c.fill();
        }
        // ragged hem and side tears
        for(let x=0;x<W;x+=14){c.beginPath();c.moveTo(x,H);c.lineTo(x+7,H-(stage>1?60:20)-r()*(stage>1?110:40));c.lineTo(x+14,H);c.fill()}
        if(stage>1){for(let y=0;y<H*.8;y+=26){c.fillRect(W-r()*30,y,40,12+r()*18)}c.beginPath();c.moveTo(W,0);c.lineTo(W-90,0);c.lineTo(W,H*.28);c.fill()}
        c.globalCompositeOperation='source-over';
      }else{
        // swallow-tail hem
        c.globalCompositeOperation='destination-out';
        c.beginPath();c.moveTo(W/2-40,H);c.lineTo(W/2,H-50);c.lineTo(W/2+40,H);c.fill();
        c.globalCompositeOperation='source-over';
        c.fillStyle='#e5b35a';for(let x=14;x<W-10;x+=10)c.fillRect(x,H-12,3,12);
      }
    });
  }
  let pGeo=null;
  function banGeo(){
    if(pGeo)return pGeo;
    const lac=[],gold=[],stone=[];
    lac.push(rodBake([0,0,0],[0,5.5,0],.075,.055,0x2b1812,8));
    lac.push(rodBake([-.35,5.05,0],[1.35,5.05,0],.04,.04,0x2b1812,6));
    for(const x of [-.34,1.34])gold.push(bake(BALL,0xe0b25c,x,5.05,0,.07,.07,.07));
    gold.push(bake(new T.ConeGeometry(.09,.5,6),0xe0b25c,0,5.78,0,1,1,1),bake(BALL,0xe0b25c,0,5.52,0,.1,.1,.1));
    for(const y of [.9,1.0,3.9,4.0,5.1])gold.push(bake(new T.CylinderGeometry(.092,.092,.05,8),0xd2a050,0,y,0));
    lac.push(rodBake([0,5.58,0],[0,5.9,0],.012,.012,0xa6261c,4));
    // tassel under the crossbar
    gold.push(bake(new T.ConeGeometry(.06,.3,6),0xa6261c,.5,4.85,0,1,-1,1));
    stone.push(bake(new T.CylinderGeometry(.5,.62,.5,10),0x5d554a,0,.25,0),bake(new T.CylinderGeometry(.34,.4,.12,10),0x6b6256,0,.55,0));
    const r=seeded(2);
    for(let i=0;i<6;i++){const a=i/6*PI*2;stone.push(bake(CUBE,0x7a6e5e,cos(a)*.78,.17,sin(a)*.78,.38+r()*.15,.3,.34,0,a,0))}
    pGeo={lac:merge(lac),gold:merge(gold),stone:merge(stone)};
    return pGeo;
  }
  function buildBanner(){
    const g=new T.Group(),G=banGeo();
    const lm=standard(0xffffff,{vertexColors:true,roughness:.55}),gm=standard(0xffffff,{vertexColors:true,roughness:.35,metalness:.6}),sm=standard(0xffffff,{vertexColors:true,roughness:.95});
    g.add(shadowed(new T.Mesh(G.lac,lm)),shadowed(new T.Mesh(G.gold,gm)),shadowed(new T.Mesh(G.stone,sm)));
    const geo=new T.PlaneGeometry(1.8,2.9,8,14).translate(0,-1.45,0);
    const mat=new T.MeshStandardMaterial({map:banner(0),side:T.DoubleSide,alphaTest:.5,roughness:.85,emissive:0x2a0a05,emissiveMap:banner(0),emissiveIntensity:.35});
    const flag=new T.Mesh(geo,mat);flag.position.set(.5,5.0,0);flag.castShadow=!small;g.add(flag);
    const base=Float32Array.from(geo.attributes.position.array);
    // the gold ring on the ground
    const segs=small?48:84,rg=new T.BufferGeometry(),n=(segs+1)*2,idx=[];
    rg.setAttribute('position',new T.BufferAttribute(new Float32Array(n*3),3));
    rg.setAttribute('uv',new T.BufferAttribute(new Float32Array(n*2),2));
    for(let i=0;i<segs;i++){const k=i*2;idx.push(k,k+1,k+2,k+1,k+3,k+2)}
    rg.setIndex(idx);
    const dash=painted(64,8,(c,W,H)=>{c.fillStyle='#fff';c.fillRect(0,0,W*.72,H);c.clearRect(W*.72,0,W*.28,H)});
    dash.wrapS=T.RepeatWrapping;
    const rmat=new T.MeshBasicMaterial({map:dash,color:0xf6c969,transparent:true,opacity:.85,depthWrite:false,fog:false,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-3,polygonOffsetUnits:-3});
    const ring=new T.Mesh(rg,rmat);ring.frustumCulled=false;ring.renderOrder=3;root.add(ring);
    root.add(g);
    return {g,flag,mat,base,ring,rmat,segs,stage:0,cx:NaN,cz:NaN,cr:NaN};
  }
  function updateBanner(a,t,w){
    const d=a.banner;
    if(!d){if(parts.banner){parts.banner.g.visible=false;parts.banner.ring.visible=false}return}
    const b=parts.banner??=buildBanner();
    b.g.visible=true;b.ring.visible=true;
    const gy=w.floor(d.x,d.z),hp=clamp01((d.hp===undefined?100:d.hp)/100),stage=hp>.66?0:hp>.33?1:2;
    b.g.position.set(d.x,gy,d.z);
    if(stage!==b.stage){b.stage=stage;b.mat.map=b.mat.emissiveMap=banner(stage);b.mat.needsUpdate=true}
    b.mat.color.setScalar(.55+.45*hp);
    b.mat.emissiveIntensity=.12+.3*hp;
    const v=b.flag.geometry.attributes.position,shape=1-.1*stage;
    for(let n=0;n<v.count;n++){
      const bx=b.base[n*3],by=b.base[n*3+1],tail=-by/2.9,sway=.75-.2*stage;
      const gust=.5+.5*sin(t*.6+d.x);
      v.setXYZ(n,bx+tail*.14*sway*(1+gust),by*shape,tail*(.34*sway*sin(t*3.6-bx*2.2+by*2.4)*(1+.4*gust)+.1*cos(t*7.1+by*5))+tail*tail*.12*sway);
    }
    v.needsUpdate=true;
    b.flag.rotation.y=.12*sin(t*.7);
    // the ring on the ground, fitted to the terrain
    const r=d.radius||4.5;
    if(b.cx!==d.x||b.cz!==d.z||b.cr!==r){
      b.cx=d.x;b.cz=d.z;b.cr=r;
      const p=b.ring.geometry.attributes.position,uv=b.ring.geometry.attributes.uv;
      for(let i=0;i<=b.segs;i++){
        const an=i/b.segs*PI*2,c=cos(an),s=sin(an);
        for(let k=0;k<2;k++){
          const rr=r+(k?.07:-.07),x=d.x+c*rr,z=d.z+s*rr;
          p.setXYZ(i*2+k,x,w.floor(x,z)+.1,z);uv.setXY(i*2+k,i/b.segs*r*1.6,k);
        }
      }
      p.needsUpdate=uv.needsUpdate=true;
    }
    b.rmat.opacity=.62+.2*sin(t*2.4);
    // a banner in trouble throws sparks and smoke
    if(stage>0){
      embers(d.x+.5,gy+4.3,d.z,.9,.5*stage,t,3.3,small?2:5,3);
      if(stage>1)smoke(d.x+.5,gy+4.3,d.z,.45,.35,t,1.2,small?2:4,5,0x2a2522,0x5c2d1c);
    }
  }

  /* ---- 8. three masks ---- */
  const maskTex=painted(128,176,(c,W,H)=>{
    c.fillStyle='#0000';c.clearRect(0,0,W,H);
    c.save();
    const path=()=>{c.beginPath();c.moveTo(W/2,6);c.bezierCurveTo(W-6,8,W-8,60,W-22,104);c.bezierCurveTo(W-34,140,W/2+16,172,W/2,172);c.bezierCurveTo(W/2-16,172,34,140,22,104);c.bezierCurveTo(8,60,6,8,W/2,6);c.closePath()};
    c.shadowColor='#bcd0ff';c.shadowBlur=14;path();c.fillStyle='#f2efe4';c.fill();c.shadowBlur=0;
    const g=c.createLinearGradient(0,0,W,0);g.addColorStop(0,'#c9c6bb');g.addColorStop(.35,'#ffffff00');g.addColorStop(.7,'#ffffff00');g.addColorStop(1,'#bcb9ae');
    path();c.fillStyle=g;c.fill();c.strokeStyle='#4a4048';c.lineWidth=3;c.stroke();
    c.restore();
    c.strokeStyle='#1c161c';c.lineCap='round';c.lineWidth=5;
    for(const k of [-1,1]){c.beginPath();c.moveTo(W/2+k*14,54);c.quadraticCurveTo(W/2+k*34,36,W/2+k*50,48);c.stroke()}
    c.fillStyle='#1a1318';
    for(const k of [-1,1]){c.beginPath();c.moveTo(W/2+k*14,76);c.quadraticCurveTo(W/2+k*32,66,W/2+k*46,78);c.quadraticCurveTo(W/2+k*32,86,W/2+k*14,76);c.fill()}
    c.fillStyle='#ff6a4a';for(const k of [-1,1]){c.beginPath();c.arc(W/2+k*32,77,2.6,0,7);c.fill()}
    c.strokeStyle='#9a2c28';c.lineWidth=3;c.beginPath();c.moveTo(W/2-12,128);c.quadraticCurveTo(W/2,134,W/2+12,128);c.stroke();
    c.fillStyle='#b8302a';c.beginPath();c.arc(W/2,32,5,0,7);c.fill();
    c.strokeStyle='#1c161c55';c.lineWidth=2;c.beginPath();c.moveTo(W/2,86);c.lineTo(W/2+4,108);c.stroke();
  });
  const thread=painted(128,16,(c,W,H)=>{
    const img=c.createImageData(W,H);
    for(let x=0;x<W;x++)for(let y=0;y<H;y++){
      const across=1-abs(y-(H-1)/2)/(H/2),core=across**2.2,pulse=.35+.65*max(0,cos((x/W-.5)*PI*2))**4,i=(y*W+x)*4;
      img.data[i]=img.data[i+1]=img.data[i+2]=255;img.data[i+3]=Math.round(255*core*pulse);
    }
    c.putImageData(img,0,0);
  });
  thread.wrapS=T.RepeatWrapping;
  const TSEG=small?10:16;
  function buildTrio(){
    const g=new T.Group(),threads=[],masks=[];
    for(let i=0;i<3;i++){
      const geo=new T.BufferGeometry(),n=(TSEG+1)*4,idx=[];
      geo.setAttribute('position',new T.BufferAttribute(new Float32Array(n*3),3).setUsage(T.DynamicDrawUsage));
      geo.setAttribute('uv',new T.BufferAttribute(new Float32Array(n*2),2));
      for(let s=0;s<TSEG;s++)for(const o of [0,2]){const k=s*4+o;idx.push(k,k+1,k+4,k+1,k+5,k+4)}
      geo.setIndex(idx);
      const mat=new T.MeshBasicMaterial({map:thread,color:0xffffff,transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide,fog:false});
      const m=new T.Mesh(geo,mat);m.frustumCulled=false;m.renderOrder=7;g.add(m);threads.push(m);
      const face=new T.Group(),mm=new T.Mesh(new T.PlaneGeometry(1,1.375),new T.MeshBasicMaterial({map:maskTex,transparent:true,alphaTest:.15,side:T.DoubleSide,fog:false,depthWrite:false}));
      mm.renderOrder=8;face.add(mm);g.add(face);masks.push({face,mesh:mm,tilt:0});
    }
    root.add(g);
    return {g,threads,masks,lastT:0};
  }
  function updateTrio(a,t,w,warn,dt,yaw){
    const list=a.trio;
    if(!list||list.length<3){if(parts.trio)parts.trio.g.visible=false;return}
    const R=parts.trio??=buildTrio();R.g.visible=true;
    for(let i=0;i<3;i++){
      const e=list[i],ex=X(e.x),ez=Z(e.y),gy=e.ground??w.floor(ex,ez),m=R.masks[i],down=e.down>0;
      m.face.visible=true;
      m.tilt+=((down?1:0)-m.tilt)*min(1,dt*6);
      const left=down?max(0,e.down-t):0,lift=down?smooth(1.5,0,left)*.5:0;
      const yy=down?gy+.2+lift+.04*sin(t*3+i):gy+2.45+.1*sin(t*1.9+i*2);
      m.face.position.set(ex,yy,ez);m.face.rotation.set(0,-yaw,0);
      m.mesh.rotation.x=-m.tilt*(PI/2-.05);
      m.mesh.scale.setScalar(down?1.0:1.3);
      m.mesh.position.set(0,down?.0:0,0);
      GL().push(ex,yy,ez,2.1,2.1,0,0xc8d6ff,down?.16:.2+.05*sin(t*2.7+i),0);
      if(down&&left>0){
        const k=clamp01(left/9);
        warn(ex,gy,ez,3.4,0xcfd9ff);
        warn(ex,gy,ez,max(.25,3.4*k),left<1.5?0xffffff:0x9fb8ff);
      }
    }
    // the threads: a triangle at chest height
    for(let i=0;i<3;i++){
      const A=list[i],B=list[(i+1)%3],ax=X(A.x),az=Z(A.y),bx=X(B.x),bz=Z(B.y);
      const ay=(A.ground??w.floor(ax,az))+1.25,by=(B.ground??w.floor(bx,bz))+1.25;
      const dx=bx-ax,dz=bz-az,len=hypot(dx,dz)||1,px=-dz/len*.3,pz=dx/len*.3;
      const m=R.threads[i],pos=m.geometry.attributes.position,uv=m.geometry.attributes.uv,rep=len/4;
      for(let n=0;n<=TSEG;n++){
        const u=n/TSEG,x=ax+dx*u,z=az+dz*u,sag=sin(u*PI)*(-.35+.12*sin(t*2+i*2+u*7)),y=ay+(by-ay)*u+sag,tw=sin(t*3.1+u*9+i)*.05;
        pos.setXYZ(n*4,x+px,y+tw,z+pz);pos.setXYZ(n*4+1,x-px,y+tw,z-pz);
        pos.setXYZ(n*4+2,x,y+.3+tw,z);pos.setXYZ(n*4+3,x,y-.3+tw,z);
        uv.setXY(n*4,u*rep,0);uv.setXY(n*4+1,u*rep,1);uv.setXY(n*4+2,u*rep,0);uv.setXY(n*4+3,u*rep,1);
      }
      pos.needsUpdate=uv.needsUpdate=true;
      const dim=(A.down>0||B.down>0)?.28:1;
      m.material.opacity=dim*(.8+.2*sin(t*2.3+i*2));
    }
    thread.offset.x=-t*.5;
  }

  let lastT=0;
  function update(a,t,w,warn=()=>{},dt,yaw=0){
    if(dt===undefined)dt=max(0,min(.1,t-lastT));
    lastT=t;
    if(glow)glow.n=0;if(dull)dull.n=0;
    updateBeacons(a,t,w,warn,dt);
    updateFires(a,t);
    updateTorch(a,t);
    updateLanes(a,t,w);
    updateRiders(a,t,w,dt);
    updateSpeech(a,t);
    updateBanner(a,t,w);
    updateTrio(a,t,w,warn,dt,yaw);
    if(glow)glow.flush();if(dull)dull.flush();
  }
  return {root,update};
}
