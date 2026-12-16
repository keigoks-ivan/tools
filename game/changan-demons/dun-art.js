import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// Props and effects for the Dunhuang battle: ink drawing and scribes, stone lamps and the carried flame,
// bronze mirrors with light beams and cave mouths, mural walls with missing patches and pigment bowls,
// the ink-wash double, sun shafts and fold lines, the walking brush stroke and the boss mirror medallions.
// Every part is built the first time its field shows up in the battle object, so other battles pay nothing.
const {PI,sin,cos,hypot,min,max,abs,floor,sqrt,atan2}=Math;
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
const hexOf=v=>typeof v==='number'?v:new T.Color(v).getHex();
const rgba=(h,a=1)=>`rgba(${h>>16&255},${h>>8&255},${h&255},${a})`;
function painted(w,h,draw,srgb=true){
  const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;
  draw(canvas.getContext('2d'),w,h);
  const map=new T.CanvasTexture(canvas);if(srgb)map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;return map;
}
const seeded=n=>()=>(n=(n*16807)%2147483647)/2147483647;
const hash=n=>{const s=sin(n*127.1+311.7)*43758.5453;return s-floor(s)};
const angEase=(a,b,k)=>{const d=((b-a+PI)%(2*PI)+3*PI)%(2*PI)-PI;return a+d*k};

// mineral pigments of the Mogao murals
const AZ=0x2f6f9f,MAL=0x4f9f7c,CIN=0xb8412c,GOLD=0xe2ad4d,INK=0x1c1715;

const _m=new T.Matrix4(),_q=new T.Quaternion(),_v=new T.Vector3(),_s=new T.Vector3(),_e=new T.Euler(),_c=new T.Color();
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
// A flat disc or ring, hung on the ground: positions are re-sampled from w.floor around (cx,cz).
function fit(geo,w,cx,cz,lift){
  const p=geo.attributes.position,y0=w.floor(cx,cz);
  for(let i=0;i<p.count;i++)p.setY(i,w.floor(cx+p.getX(i),cz+p.getZ(i))-y0+lift);
  p.needsUpdate=true;
}

/* ---- painting helpers ---- */
const bezPts=(a,b,c2,d,n=22)=>{
  const o=[];
  for(let i=0;i<=n;i++){const u=i/n,v=1-u;o.push([v*v*v*a[0]+3*v*v*u*b[0]+3*v*u*u*c2[0]+u*u*u*d[0],v*v*v*a[1]+3*v*v*u*b[1]+3*v*u*u*c2[1]+u*u*u*d[1]])}
  return o;
};
// a flowing ribbon of varying width along a sampled centre line, filled and outlined in ink
function ribbonFill(c,pts,w0,w1,fill,ink=INK,lw=2){
  const L=[],R=[],n=pts.length;
  for(let i=0;i<n;i++){
    const p=pts[i],q=pts[min(n-1,i+1)],o=pts[max(0,i-1)];
    let dx=q[0]-o[0],dy=q[1]-o[1];const l=hypot(dx,dy)||1;dx/=l;dy/=l;
    const u=i/(n-1),wd=(w0+(w1-w0)*u)*(.78+.22*sin(u*PI*3+1));
    L.push([p[0]-dy*wd/2,p[1]+dx*wd/2]);R.push([p[0]+dy*wd/2,p[1]-dx*wd/2]);
  }
  c.beginPath();c.moveTo(L[0][0],L[0][1]);
  for(let i=1;i<n;i++)c.lineTo(L[i][0],L[i][1]);
  for(let i=n-1;i>=0;i--)c.lineTo(R[i][0],R[i][1]);
  c.closePath();c.fillStyle=fill;c.fill();
  if(lw>0){c.strokeStyle=rgba(ink,.85);c.lineWidth=lw;c.lineJoin='round';c.stroke()}
}
function ell(c,x,y,rx,ry,fill,stroke,lw=2,rot=0){
  c.beginPath();c.ellipse(x,y,rx,ry,rot,0,PI*2);
  if(fill){c.fillStyle=fill;c.fill()}
  if(stroke){c.strokeStyle=stroke;c.lineWidth=lw;c.stroke()}
}
function blobPath(c,pts,fill,stroke,lw=2){
  c.beginPath();
  const n=pts.length;c.moveTo((pts[0][0]+pts[n-1][0])/2,(pts[0][1]+pts[n-1][1])/2);
  for(let i=0;i<n;i++){const p=pts[i],q=pts[(i+1)%n];c.quadraticCurveTo(p[0],p[1],(p[0]+q[0])/2,(p[1]+q[1])/2)}
  c.closePath();
  if(fill){c.fillStyle=fill;c.fill()}
  if(stroke){c.strokeStyle=stroke;c.lineWidth=lw;c.lineJoin='round';c.stroke()}
}
// the eight-petal baoxianghua rosette, shared by the medallions and the bronze mirror backs
const PAL_MED={bg0:'#1f3a50',bg1:'#0c131b',rim:'#e2ad4d',line:'#e2ad4d',pa:'#2f6f9f',pb:'#b8412c',ia:'#4f9f7c',ib:'#e2ad4d',dot:'#b8412c',sprig:'#4f9f7c',socket:'#05080c'};
const PAL_BRONZE={bg0:'#8a6a30',bg1:'#6b4f22',rim:'#d9b663',line:'#3d2a0e',pa:'#c39a4c',pb:'#b08840',ia:'#dcc079',ib:'#caa65a',dot:'#7a5a26',sprig:'#a8803a',socket:'#4e3a18'};
function petalPath(c,r0,r1,wd){c.beginPath();c.moveTo(r0,0);c.bezierCurveTo(r0+(r1-r0)*.35,-wd,r0+(r1-r0)*.8,-wd*.85,r1,0);c.bezierCurveTo(r0+(r1-r0)*.8,wd*.85,r0+(r1-r0)*.35,wd,r0,0);c.closePath()}
function rosette(c,S,missing,P){
  const R=S/2,k=R/128;
  c.save();c.translate(R,R);c.scale(k,k);
  const g=c.createRadialGradient(0,0,10,0,0,126);g.addColorStop(0,P.bg0);g.addColorStop(1,P.bg1);
  ell(c,0,0,126,126,g);
  c.strokeStyle=P.rim;c.lineWidth=8;c.beginPath();c.arc(0,0,122,0,PI*2);c.stroke();
  c.lineWidth=2.5;c.beginPath();c.arc(0,0,106,0,PI*2);c.stroke();
  c.fillStyle=P.rim;for(let i=0;i<36;i++){const a=i/36*PI*2;c.beginPath();c.arc(cos(a)*114,sin(a)*114,2.6,0,PI*2);c.fill()}
  for(let i=0;i<8;i++){
    const th=-PI/2+i*PI/4;
    c.save();c.rotate(th);
    if(i===missing){
      petalPath(c,22,100,27);c.fillStyle=P.socket;c.fill();
      c.setLineDash([7,6]);c.strokeStyle='rgba(226,173,77,.4)';c.lineWidth=2.5;c.stroke();c.setLineDash([]);
    }else{
      const a=i%2===0;
      petalPath(c,22,98,25);c.fillStyle=a?P.pa:P.pb;c.fill();c.strokeStyle=P.rim;c.lineWidth=5;c.lineJoin='round';c.stroke();
      petalPath(c,34,82,14);c.fillStyle=a?P.ia:P.ib;c.fill();c.strokeStyle=P.line;c.lineWidth=2;c.stroke();
      ell(c,66,0,5,5,a?P.pb:P.pa,P.line,1.5);
    }
    c.restore();
    c.save();c.rotate(th+PI/8);
    c.beginPath();c.moveTo(70,0);c.quadraticCurveTo(88,-10,106,0);c.quadraticCurveTo(88,10,70,0);c.fillStyle=P.sprig;c.fill();c.strokeStyle=P.rim;c.lineWidth=2;c.stroke();
    c.restore();
  }
  ell(c,0,0,22,22,P.rim,P.line,2);ell(c,0,0,14,14,P.dot,null);ell(c,0,0,6,6,'#f3e3b8',null);
  c.fillStyle='#f3e3b8';for(let i=0;i<8;i++){const a=i/8*PI*2+PI/8;c.beginPath();c.arc(cos(a)*28,sin(a)*28,2.4,0,PI*2);c.fill()}
  c.restore();
}

/* ---- shader snippets ---- */
const NOISE=`float h21(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1.,0.)),f.x),mix(h21(i+vec2(0.,1.)),h21(i+vec2(1.,1.)),f.x),f.y);}
float fbm(vec2 p){return vn(p)*.5+vn(p*2.1+7.)*.3+vn(p*4.3+3.)*.2;}
vec3 lin(vec3 c){return pow(c,vec3(2.2));}
`;
const TAIL=`
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`;
const VERT_UV='varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}';
const VERT_NV='varying vec2 vUv;varying vec3 vN,vV;void main(){vUv=uv;vec4 m=modelViewMatrix*vec4(position,1.);vN=normalMatrix*normal;vV=-m.xyz;gl_Position=projectionMatrix*m;}';
// `frag` is everything up to (not including) the closing brace of main()
function shade(frag,uniforms,o={}){
  return new T.ShaderMaterial({
    transparent:true,depthWrite:!!o.depthWrite,side:o.side??T.DoubleSide,fog:false,
    blending:o.add?T.AdditiveBlending:T.NormalBlending,polygonOffset:true,polygonOffsetFactor:o.po??-3,polygonOffsetUnits:o.po??-3,
    uniforms,vertexShader:o.vert||VERT_UV,fragmentShader:NOISE+frag+TAIL});
}

export function dunArt(small){
  const root=new T.Group();root.name='dun-art';
  const parts={};
  const standard=(color,extra={})=>new T.MeshStandardMaterial({color,roughness:.85,...extra});
  const shadowed=m=>{if(!small)m.castShadow=true;m.receiveShadow=true;return m};
  let camYaw=0;
  const faceCam=m=>{m.rotation.y=-camYaw};

  /* ---- shared soft-puff pools ---- */
  const puffTex=painted(128,128,c=>{
    const g=c.createRadialGradient(64,64,0,64,64,64);
    g.addColorStop(0,'rgba(255,255,255,1)');g.addColorStop(.25,'rgba(255,255,255,.55)');g.addColorStop(.6,'rgba(255,255,255,.15)');g.addColorStop(1,'rgba(255,255,255,0)');
    c.fillStyle=g;c.fillRect(0,0,128,128);
  });
  const discTex=painted(128,128,c=>{
    const g=c.createRadialGradient(64,64,0,64,64,64);
    g.addColorStop(0,'rgba(255,255,255,.9)');g.addColorStop(.55,'rgba(255,255,255,.8)');g.addColorStop(.85,'rgba(255,255,255,.3)');g.addColorStop(1,'rgba(255,255,255,0)');
    c.fillStyle=g;c.fillRect(0,0,128,128);
  });
  const poolMat=additive=>new T.ShaderMaterial({
    transparent:true,depthWrite:false,blending:additive?T.AdditiveBlending:T.NormalBlending,uniforms:{map:{value:puffTex}},
    vertexShader:`attribute vec3 aPos;attribute vec3 aSize;attribute vec4 aCol;varying vec2 vUv;varying vec4 vCol;
      void main(){vec4 mv=modelViewMatrix*vec4(aPos,1.);float c=cos(aSize.z),s=sin(aSize.z);vec2 p=position.xy*aSize.xy;
      mv.xy+=vec2(c*p.x-s*p.y,s*p.x+c*p.y);vUv=uv;vCol=aCol;gl_Position=projectionMatrix*mv;}`,
    fragmentShader:`uniform sampler2D map;varying vec2 vUv;varying vec4 vCol;
      void main(){vec4 t=texture2D(map,vUv);gl_FragColor=vec4(t.rgb*vCol.rgb,t.a*vCol.a);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      }`});
  function makePool(cap,additive,order){
    const geo=new T.InstancedBufferGeometry(),q=new T.PlaneGeometry(1,1);
    geo.index=q.index;geo.setAttribute('position',q.attributes.position);geo.setAttribute('uv',q.attributes.uv);
    const mk=k=>new T.InstancedBufferAttribute(new Float32Array(cap*k),k).setUsage(T.DynamicDrawUsage);
    const aPos=mk(3),aSize=mk(3),aCol=mk(4);
    geo.setAttribute('aPos',aPos);geo.setAttribute('aSize',aSize);geo.setAttribute('aCol',aCol);
    geo.instanceCount=0;
    const mesh=new T.Mesh(geo,poolMat(additive));mesh.frustumCulled=false;mesh.renderOrder=order;mesh.visible=false;root.add(mesh);
    const pl={n:0,
      push(x,y,z,w,h,rot,hex,a){
        const i=pl.n;if(i>=cap||a<=.004)return;
        const p=aPos.array,s=aSize.array,c=aCol.array;
        p[i*3]=x;p[i*3+1]=y;p[i*3+2]=z;s[i*3]=w;s[i*3+1]=h;s[i*3+2]=rot;
        c[i*4]=LIN[hex>>16&255];c[i*4+1]=LIN[hex>>8&255];c[i*4+2]=LIN[hex&255];c[i*4+3]=a;pl.n=i+1;
      },
      flush(){geo.instanceCount=pl.n;mesh.visible=pl.n>0;if(pl.n)aPos.needsUpdate=aSize.needsUpdate=aCol.needsUpdate=true}};
    return pl;
  }
  let glow=null,dull=null;
  const GL=()=>glow??=makePool(small?600:1400,true,7);
  const SM=()=>dull??=makePool(small?500:1200,false,6);

  /* ---- ground-hung flat meshes ---- */
  const flatMat=(color,opacity=1,map=null)=>new T.MeshBasicMaterial({color,map,transparent:true,opacity,depthWrite:false,fog:false,toneMapped:false,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-3,polygonOffsetUnits:-3});
  function gring(mat,order){
    const m=new T.Mesh(new T.BufferGeometry(),mat);m.frustumCulled=false;m.renderOrder=order;m.visible=false;root.add(m);
    return {m,x:NaN,z:NaN,r:NaN,th:NaN};
  }
  // a ring (or, when th>=r, a soft disc) from r-th to r, laid on the ground at (x,z)
  function gset(o,w,x,z,r,th){
    if(o.x!==x||o.z!==z||o.r!==r||o.th!==th){
      o.x=x;o.z=z;o.r=r;o.th=th;o.m.geometry.dispose();
      const g=new T.RingGeometry(max(.001,r-th),r,r>2.5?56:36,th>=r?3:1).rotateX(-PI/2);
      fit(g,w,x,z,.07);o.m.geometry=g;o.m.position.set(x,w.floor(x,z),z);
    }
    o.m.visible=true;
  }
  // a ring with a dark outline, so it reads on pale sand
  function ringPair(color){
    const dark=gring(flatMat(0x2b1d0e,.7),2),gold=gring(flatMat(color,1),3);
    return {dark,gold,
      set(w,x,z,r,op,col){
        gset(dark,w,x,z,r+.07,.24);gset(gold,w,x,z,r,.11);
        dark.m.material.opacity=.7*op;gold.m.material.opacity=op;
        if(col!==undefined)gold.m.material.color.setHex(col);
      },
      hide(){dark.m.visible=gold.m.visible=false}};
  }
  const hideAll=list=>{if(list)for(const s of list)s.g.visible=false};

  /* ================= 1. ink drawing and scribes ================= */
  const inkMat=()=>shade(`uniform float uDrawn,uT;uniform vec3 uHue;varying vec4 vI;varying float vTorn;
    void main(){
      float pos=vI.x+vI.y,s=vI.z,ad=abs(s);
      if(pos>=uDrawn){
        float dots=step(fract(pos*4.),.5)*(1.-smoothstep(.12,.2,ad));
        if(dots<.01)discard;
        gl_FragColor=vec4(mix(vec3(.2,.16,.13),uHue,.35),.34*dots);
      }else if(vTorn>.5){
        float nn=fbm(vec2(pos*7.,s*2.5));
        float a=smoothstep(1.,.4,ad+(nn-.5)*.6)*(.18+.6*smoothstep(.35,.7,nn));
        if(a<.03)discard;
        gl_FragColor=vec4(mix(vec3(.38,.37,.37),vec3(.72,.7,.67),nn),a);
      }else{
        float e=ad+(fbm(vec2(pos*9.,s*3.))-.5)*.16;
        float body=1.-smoothstep(.74,.82,e);
        float rim=smoothstep(.62,.8,e)*(1.-smoothstep(.96,1.,e));
        float shine=exp(-pow((s+.38)/.13,2.))*(.55+.45*sin(pos*2.2));
        float head=smoothstep(1.4,0.,uDrawn-pos);
        vec3 ink=vec3(.055,.045,.04)+vec3(.24,.28,.36)*shine*(.7+.6*head);
        vec3 col=mix(uHue*1.1,ink,body);
        float a=max(body,rim*.95)*(1.-smoothstep(.97,1.,ad));
        gl_FragColor=vec4(col,a);
      }`,{uDrawn:{value:0},uT:{value:0},uHue:{value:new T.Color(0x3fa8ff)}},{vert:`attribute vec4 aInfo;attribute float aTorn;varying vec4 vI;varying float vTorn;
      void main(){vI=aInfo;vTorn=aTorn;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`});
  function buildInkGeo(path,closed,w){
    const N=path.length,M=closed?N:N-1,pos=new Float32Array(M*12),info=new Float32Array(M*16),tor=new Float32Array(M*4),idx=new Uint16Array(M*6);
    const nx=new Float32Array(N),nz=new Float32Array(N),hw=new Float32Array(N);
    for(let i=0;i<N;i++){
      const pr=path[closed?(i+N-1)%N:max(0,i-1)],nt=path[closed?(i+1)%N:min(N-1,i+1)];
      let dx=nt.x-pr.x,dz=nt.z-pr.z;const l=hypot(dx,dz)||1;dx/=l;dz/=l;
      nx[i]=-dz;nz[i]=dx;hw[i]=.34*(.8+.26*sin(i*1.7)+.12*hash(i));
    }
    for(let i=0;i<M;i++){
      const ia=i,ib=(i+1)%N;
      for(let k=0;k<4;k++){
        const j=k<2?ia:ib,side=k%2?1:-1,p=path[j],x=p.x+nx[j]*side*hw[j],z=p.z+nz[j]*side*hw[j];
        const o=(i*4+k);
        pos[o*3]=x;pos[o*3+1]=w.floor(x,z)+.06;pos[o*3+2]=z;
        info[o*4]=i;info[o*4+1]=k<2?0:1;info[o*4+2]=side;
      }
      const b=i*4;idx.set([b,b+1,b+2,b+1,b+3,b+2],i*6);
    }
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.BufferAttribute(pos,3));g.setAttribute('aInfo',new T.BufferAttribute(info,4));
    g.setAttribute('aTorn',new T.BufferAttribute(tor,1).setUsage(T.DynamicDrawUsage));g.setIndex(new T.BufferAttribute(idx,1));
    return g;
  }
  let brushG=null;
  function brushGeo(){
    if(brushG)return brushG;
    const L=[],pts=[[0,0],[.045,.1],[.09,.26],[.125,.46],[.115,.62],[.07,.72],[0,.74]].map(p=>new T.Vector2(p[0],p[1]));
    L.push(bake(new T.LatheGeometry(pts,10),0x15100e,0,0,0));
    L.push(bake(new T.CylinderGeometry(.075,.08,.16,8),GOLD,0,.8,0));
    L.push(bake(new T.CylinderGeometry(.045,.06,1.6,8),0x8c2a1c,0,1.66,0));
    for(const y of [1.25,2.1])L.push(bake(new T.CylinderGeometry(.068,.068,.05,8),GOLD,0,y,0));
    L.push(bake(BALL,GOLD,0,2.47,0,.075,.075,.075));
    brushG=merge(L);
    return brushG;
  }
  function updateInk(a,t,w,dt){
    const ink=a.ink,P=parts.ink;
    if(!ink||!ink.path||ink.path.length<3){if(P)P.mesh.visible=false}
    else{
      const S=parts.ink??=(()=>{
        const mesh=new T.Mesh(new T.BufferGeometry(),inkMat());mesh.frustumCulled=false;mesh.renderOrder=4;root.add(mesh);
        return {mesh,path:null,closed:null,sig:-1,M:0};
      })();
      if(S.path!==ink.path||S.closed!==!!ink.closed){
        S.path=ink.path;S.closed=!!ink.closed;S.mesh.geometry.dispose();
        S.mesh.geometry=buildInkGeo(ink.path,S.closed,w);S.M=S.closed?ink.path.length:ink.path.length-1;S.sig=-1;
      }
      S.mesh.visible=true;
      const u=S.mesh.material.uniforms;u.uDrawn.value=ink.drawn||0;u.uT.value=t;u.uHue.value.setHex(hexOf(ink.hue??0x3fa8ff));
      let sig=0;
      if(ink.torn)for(let i=0;i<S.M;i++)if(ink.torn.has(i))sig+=1+i*3;
      if(sig!==S.sig){
        S.sig=sig;const tA=S.mesh.geometry.attributes.aTorn;
        for(let i=0;i<S.M;i++){const v=ink.torn&&ink.torn.has(i)?1:0;tA.setX(i*4,v);tA.setX(i*4+1,v);tA.setX(i*4+2,v);tA.setX(i*4+3,v)}
        tA.needsUpdate=true;
      }
      const d=min(ink.drawn||0,S.M),si=min(S.M-1,floor(d)),f=d-si,p0=ink.path[si],p1=ink.path[(si+1)%ink.path.length];
      if(d>.05&&d<S.M-.001){
        const hx=p0.x+(p1.x-p0.x)*f,hz=p0.z+(p1.z-p0.z)*f,gy=w.floor(hx,hz);
        SM().push(hx,gy+.14,hz,.62,.62,0,0x0c0908,.9);
        GL().push(hx,gy+.2,hz,.9,.9,0,hexOf(ink.hue??0x3fa8ff),.5+.2*sin(t*8));
      }
    }
    const list=a.scribes;
    if(!list||!list.length){hideAll(parts.scribes);return}
    const B=parts.scribes??=[],h=a.hero,hx=h?X(h.x):0,hz=h?Z(h.y):0;
    let n=0;
    for(let i=0;i<list.length&&n<8;i++){
      const e=list[i];if(!(e.hp>0))continue;
      const b=B[n]??=(()=>{
        const g=new T.Group(),tilt=new T.Group();tilt.add(shadowed(new T.Mesh(brushGeo(),standard(0xffffff,{vertexColors:true,roughness:.6}))));
        g.add(tilt);root.add(g);return {g,tilt,x:NaN,z:NaN,yaw:0};
      })();
      const x=X(e.x),z=Z(e.y);
      if(b.x!==b.x){b.x=x;b.z=z}
      const k=min(1,dt*10);b.x+=(x-b.x)*k;b.z+=(z-b.z)*k;
      const want=atan2((b.x-hx)||.01,(b.z-hz)||.01);
      b.yaw=angEase(b.yaw,want,min(1,dt*6));
      b.g.visible=true;b.g.position.set(b.x+sin(b.yaw)*.15,w.floor(b.x,b.z),b.z+cos(b.yaw)*.15);b.g.rotation.y=b.yaw;
      b.tilt.rotation.x=.5+.07*sin(t*2.1+n*2);b.tilt.rotation.z=.04*sin(t*1.3+n);
      const tx=b.g.position.x,tz=b.g.position.z,ty=b.g.position.y,sm=SM();
      sm.push(tx,ty+.07,tz,.7,.7,0,0x0c0908,.7);
      for(let q=0;q<(small?2:3);q++){
        const ph=fract(t*.9+q/3+n*.31);
        sm.push(tx+sin(q*3.1+n)*.05,ty+.55-ph*.52,tz+cos(q*2.3)*.05,.07,.1+.05*ph,0,0x0c0908,.95*smooth(0,.1,ph));
      }
      n++;
    }
    for(let i=n;i<B.length;i++)B[i].g.visible=false;
  }

  /* ================= 2. lamps and flame ================= */
  let lampG=null;
  function lampGeos(){
    if(lampG)return lampG;
    const S=[],st=0xb4ad9f,st2=0x9d978a,st3=0x82796c;
    const oct=(r0,r1,h,y,col)=>bake(new T.CylinderGeometry(r1,r0,h,8),col,0,y,0,1,1,1,0,PI/8,0);
    S.push(oct(.37,.34,.1,.05,st3),oct(.3,.24,.16,.18,st2),oct(.2,.17,.05,.29,st2));
    for(let i=0;i<8;i++){const a=i/8*PI*2;S.push(bake(new T.ConeGeometry(.09,.13,6),st,cos(a)*.27,.27,sin(a)*.27,1,1,1,0,-a,0))}
    S.push(oct(.105,.085,.7,.65,st),oct(.15,.15,.06,.72,st2),oct(.36,.3,.1,1.0,st3));
    for(let i=0;i<8;i++){const a=i/8*PI*2;S.push(bake(new T.ConeGeometry(.085,.11,6),st,cos(a)*.29,1.09,sin(a)*.29,1,1,1,0,-a,0))}
    S.push(oct(.28,.28,.05,1.075,st2));
    for(let i=0;i<8;i++){const a=i/8*PI*2+PI/8;S.push(bake(CUBE,st2,cos(a)*.245,1.31,sin(a)*.245,.07,.44,.07,0,-a,0))}
    S.push(oct(.31,.31,.06,1.55,st2),bake(new T.ConeGeometry(.52,.3,8),0x6d675c,0,1.73,0,1,1,1,0,PI/8,0));
    for(let i=0;i<8;i++){const a=i/8*PI*2;S.push(bake(BALL,st2,cos(a)*.5,1.6,sin(a)*.5,.04,.04,.04))}
    S.push(bake(BALL,st,0,1.9,0,.075,.1,.075));
    lampG={stone:merge(S),win:new T.CylinderGeometry(.2,.2,.4,8).translate(0,1.31,0)};
    return lampG;
  }
  const flameIcon=()=>flameIcon.t??=painted(128,128,c=>{
    ell(c,64,64,58,58,'rgba(8,40,44,.8)','#8af2de',5);
    c.beginPath();c.moveTo(64,18);c.bezierCurveTo(98,52,100,82,64,104);c.bezierCurveTo(30,84,34,52,64,18);c.closePath();c.fillStyle='#37e0c0';c.fill();c.strokeStyle='#04302c';c.lineWidth=4;c.stroke();
    c.beginPath();c.moveTo(64,52);c.bezierCurveTo(80,70,78,88,64,98);c.bezierCurveTo(50,90,50,70,64,52);c.closePath();c.fillStyle='#e9fff8';c.fill();
  });
  function buildLamp(){
    const g=new T.Group(),G=lampGeos();
    const stone=standard(0xffffff,{vertexColors:true,roughness:.92,emissive:0x000000});
    g.add(shadowed(new T.Mesh(G.stone,stone)));
    const win=new T.MeshBasicMaterial({color:0x1b1a20,toneMapped:false,fog:false});g.add(new T.Mesh(G.win,win));
    const pool=gring(flatMat(0xffb22e,.4,discTex),1);
    const icon=new T.Sprite(new T.SpriteMaterial({map:flameIcon(),transparent:true,depthWrite:false,fog:false,toneMapped:false}));icon.scale.set(.62,.62,1);icon.visible=false;icon.renderOrder=9;
    g.add(icon);root.add(g);
    return {g,stone,win,pool,icon,ring:ringPair(0xffc545),next:ringPair(0x2fe0c0),wave:ringPair(0x2fe0c0),k:0,n:0};
  }
  const hideLamp=s=>{s.g.visible=false;s.pool.m.visible=false;s.ring.hide();s.next.hide();s.wave.hide();s.icon.visible=false};
  function updateLamps(a,t,w,dt){
    const list=a.lanterns;
    if(!list||!list.length){for(const s of parts.lamps||[])hideLamp(s)}
    else{
      const S=parts.lamps??=[];
      for(let i=0;i<list.length&&i<12;i++){
        const d=list[i],s=S[i]??=buildLamp(),gy=w.floor(d.x,d.z),rad=d.radius||4;
        s.g.visible=true;s.g.position.set(d.x,gy,d.z);
        s.k+=((d.lit?1:0)-s.k)*min(1,dt*(d.lit?7:4));
        s.n+=((d.next&&!d.lit?1:0)-s.n)*min(1,dt*8);
        const k=s.k;
        s.stone.color.setHex(mixHex(0xa9b4c4,0xfff0d8,k));
        s.stone.emissive.setHex(mixHex(0x050810,0x4a2c0c,k));
        s.win.color.setHex(mixHex(0x1b1d26,0xffd36a,k));
        const flick=.9+.1*sin(t*13+i*2.3)*sin(t*7.7+i);
        if(k>.02){
          const sm=SM(),gl=GL(),fy=gy+1.3;
          sm.push(d.x,fy+.05,d.z,.3,.62*flick,0,0xff6a14,.95*k);
          sm.push(d.x,fy,d.z,.2,.44*flick,0,0xffa526,.95*k);
          sm.push(d.x,fy-.02,d.z,.1,.24*flick,0,0xffee90,k);
          gl.push(d.x,fy,d.z,.9,.9,0,0xffb23a,.55*k*flick);
          gl.push(d.x,fy,d.z,2.6,2.6,0,0xffa020,.22*k);
          if(d.since!==undefined&&t>=d.since&&t-d.since<.7){
            const age=(t-d.since)/.7;gl.push(d.x,fy,d.z,1.5+age*4,1.5+age*4,0,0xfff0b0,.7*(1-age));
          }
          gset(s.pool,w,d.x,d.z,rad,rad);s.pool.m.material.opacity=.4*k*(.93+.07*sin(t*5+i));
          s.ring.set(w,d.x,d.z,rad,.95*k,0xffc545);
        }else{s.pool.m.visible=false;s.ring.hide()}
        if(s.n>.02){
          const pu=.5+.5*sin(t*4.2),n=s.n;
          s.next.set(w,d.x,d.z,rad*(.96+.04*pu),n*(.7+.3*pu),0x2fe0c0);
          const ph=fract(t*.8);s.wave.set(w,d.x,d.z,rad*(.5+.5*ph),n*(1-ph)*.9,0x7ff7e0);
          s.icon.visible=true;s.icon.position.set(0,2.75+.12*sin(t*3),0);s.icon.material.opacity=n;
          GL().push(d.x,gy+2.75+.12*sin(t*3),d.z,1.3,1.3,0,0x2fe0c0,.25*n*(.7+.3*pu));
        }else{s.next.hide();s.wave.hide();s.icon.visible=false}
      }
      for(let i=list.length;i<S.length;i++)hideLamp(S[i]);
    }
    // the flame carried in the hand
    const fl=a.flame,h=a.hero;
    if(!fl||!h||!(fl.until>t))return;
    const p=clamp01((fl.until-t)/(fl.span||1));if(p<=0)return;
    const f=h.facing||0,hxw=X(h.x),hzw=Z(h.y),gy=h.ground??w.floor(hxw,hzw);
    const fx=hxw+cos(f)*.3-sin(f)*.38,fz=hzw+sin(f)*.3+cos(f)*.38,fy=gy+1.2+.06*sin(t*5);
    const sc=.4+.6*p,fk=p<.25?.3+.7*hash(floor(t*26)):.93+.07*sin(t*17);
    const sm=SM(),gl=GL();
    sm.push(fx,fy+.05,fz,.36*sc,.7*sc*fk,0,0xff6414,.95);
    sm.push(fx,fy,fz,.24*sc,.48*sc*fk,0,0xffa526,.97);
    sm.push(fx,fy-.03,fz,.11*sc,.26*sc*fk,0,0xffee90,1);
    gl.push(fx,fy,fz,1.5*sc,1.5*sc,0,0xffa020,.42*fk);
    if(p<.5)sm.push(fx+.04*sin(t*3),fy+.5+.3*fract(t*.8),fz,.3,.3,0,0x403830,.28*(1-p*2));
    const n=small?4:8;
    for(let q=0;q<n;q++){
      const ph=fract(t*1.4+q/n+hash(q)),sx=fx+sin(q*5+ph*3)*.16*ph,sz=fz+cos(q*4+ph*2)*.16*ph;
      gl.push(sx,fy+.1+ph*.9*sc,sz,.05,.05,0,0xffd060,.9*(1-ph)*(p<.25?fk:1));
      sm.push(sx,fy+.1+ph*.9*sc,sz,.045,.045,0,0xff7a1a,.9*(1-ph));
    }
  }

  /* ================= 3. mirrors, rays and cave mouths ================= */
  let mirTex=null;
  function mirrorTex(){
    if(mirTex)return mirTex;
    const S=small?256:384;
    const front=painted(S,S,(c,W)=>{
      const R=W/2,g=c.createRadialGradient(R*.8,R*.7,W*.04,R,R,R);
      g.addColorStop(0,'#fff0b8');g.addColorStop(.35,'#e9c872');g.addColorStop(.8,'#c19a48');g.addColorStop(1,'#8d6a2c');
      ell(c,R,R,R,R,g);
      c.save();c.beginPath();c.arc(R,R,R*.96,0,PI*2);c.clip();
      const sk=c.createLinearGradient(0,0,W,W);sk.addColorStop(0,'rgba(120,180,230,.35)');sk.addColorStop(.45,'rgba(255,255,255,0)');sk.addColorStop(1,'rgba(60,40,10,.25)');
      c.fillStyle=sk;c.fillRect(0,0,W,W);
      c.strokeStyle='rgba(255,255,255,.55)';c.lineWidth=W*.05;c.beginPath();c.moveTo(W*.18,W*.55);c.quadraticCurveTo(W*.32,W*.2,W*.62,W*.14);c.stroke();
      c.strokeStyle='rgba(90,60,20,.12)';c.lineWidth=1;for(let r=8;r<R;r+=6){c.beginPath();c.arc(R,R,r,0,PI*2);c.stroke()}
      c.restore();
    });
    const back=painted(S,S,(c,W)=>{rosette(c,W,-1,PAL_BRONZE);
      c.save();c.translate(W/2,W/2);c.strokeStyle='#4a3512';c.lineWidth=W*.012;
      for(let i=0;i<16;i++){const a=i/16*PI*2;c.beginPath();c.arc(cos(a)*W*.36,sin(a)*W*.36,W*.018,0,PI*2);c.stroke()}
      c.restore()});
    mirTex={front,back};
    return mirTex;
  }
  let standG=null;
  function standGeo(){
    if(standG)return standG;
    const L=[],red=0x9c2a1d,red2=0x7d1f16;
    L.push(bake(CUBE,red,0,.06,0,2.2,.12,.6),bake(CUBE,GOLD,-1.05,.06,.31,.12,.14,.04),bake(CUBE,GOLD,1.05,.06,.31,.12,.14,.04));
    for(const x of [-1,1]){
      L.push(bake(CUBE,red,x*1.0,.8,0,.1,1.5,.1),bake(CUBE,GOLD,x*1.0,.25,.0,.12,.05,.12),bake(CUBE,GOLD,x*1.0,.9,0,.12,.05,.12),bake(BALL,GOLD,x*1.0,1.62,0,.075,.075,.075),
        bake(BALL,GOLD,x*.92,1.35,0,.06,.06,.06));
    }
    L.push(bake(CUBE,red2,0,.36,0,2.0,.08,.08),bake(CUBE,red2,0,.18,.18,.6,.3,.04));
    standG=merge(L);
    return standG;
  }
  const flashMat=()=>new T.MeshBasicMaterial({color:GOLD,transparent:true,opacity:0,blending:T.AdditiveBlending,depthWrite:false,fog:false,toneMapped:false,side:T.DoubleSide});
  function buildMirror(){
    const g=new T.Group(),tx=mirrorTex();
    g.add(shadowed(new T.Mesh(standGeo(),standard(0xffffff,{vertexColors:true,roughness:.5}))));
    const disc=new T.Group();disc.position.y=1.35;g.add(disc);
    const bronze=standard(0xb0883e,{metalness:.25,roughness:.4});
    disc.add(shadowed(new T.Mesh(new T.CylinderGeometry(.85,.85,.07,small?28:40).rotateX(PI/2),bronze)));
    disc.add(new T.Mesh(new T.TorusGeometry(.855,.04,6,small?28:44),bronze));
    const fm=new T.MeshStandardMaterial({map:tx.front,emissive:0xffffff,emissiveMap:tx.front,emissiveIntensity:.5,metalness:.2,roughness:.3});
    const front=new T.Mesh(new T.CircleGeometry(.84,small?28:44),fm);front.position.z=.037;disc.add(front);
    const bm=new T.MeshStandardMaterial({map:tx.back,emissive:0x2a1a06,emissiveIntensity:.25,metalness:.2,roughness:.55});
    const back=new T.Mesh(new T.CircleGeometry(.84,small?28:44),bm);back.rotation.y=PI;back.position.z=-.037;disc.add(back);
    const flash=new T.Mesh(new T.RingGeometry(.9,1.04,40),flashMat());flash.position.z=.09;flash.visible=false;flash.renderOrder=8;disc.add(flash);
    root.add(g);
    return {g,disc,flash,ang:NaN};
  }
  function updateMirrors(a,t,w,dt){
    const list=a.mirrors;
    if(!list||!list.length){hideAll(parts.mirrors);return}
    const S=parts.mirrors??=[];
    for(let i=0;i<list.length&&i<8;i++){
      const d=list[i],m=S[i]??=buildMirror(),gy=w.floor(d.x,d.z),want=PI/2-(d.face||0);
      m.g.visible=true;m.g.position.set(d.x,gy,d.z);
      if(m.ang!==m.ang)m.ang=want;else m.ang=angEase(m.ang,want,1-Math.exp(-dt*9));
      m.g.rotation.y=m.ang;
      const age=t-(d.turned??-99);
      if(age>=0&&age<.5){
        const u=age/.5;m.flash.visible=true;m.flash.scale.setScalar(.9+u*.9);m.flash.material.opacity=(1-u)*.95;
        const gl=GL(),fx=d.x+sin(m.ang)*.2,fz=d.z+cos(m.ang)*.2;
        gl.push(fx,gy+1.35,fz,1.2+u*1.6,1.2+u*1.6,0,0xffd060,.55*(1-u));
        for(let q=0;q<6;q++){const an=q/6*PI*2+.4;gl.push(fx+cos(an)*u*1.1,gy+1.35+sin(an)*u*1.1,fz,.08,.08,0,0xfff0b0,.9*(1-u))}
      }else m.flash.visible=false;
    }
    for(let i=list.length;i<S.length;i++)S[i].g.visible=false;
  }
  const beamMat=()=>shade(`uniform float uT,uLen;varying vec2 vUv;varying vec3 vN,vV;
    void main(){
      float f=abs(dot(normalize(vN),normalize(vV)));
      float y=vUv.y;
      float fade=smoothstep(0.,.05,y)*(1.-smoothstep(.93,1.,y));
      float band=.9+.1*sin(y*uLen*1.6-uT*5.);
      float core=pow(f,1.1);
      vec3 col=mix(lin(vec3(.78,.36,.02)),lin(vec3(1.,.97,.72)),smoothstep(.15,.9,core));
      float a=(.5+.45*core)*fade*band;
      gl_FragColor=vec4(col,a);`,{uT:{value:0},uLen:{value:1}},{vert:VERT_NV});
  const beamGeo=new T.CylinderGeometry(.3,.3,1,small?10:16,1,true);
  let stripTex=null;
  function buildRay(){
    const g=new T.Group();
    const beam=new T.Mesh(beamGeo,beamMat());beam.renderOrder=5;beam.frustumCulled=false;g.add(beam);
    stripTex??=painted(64,8,(c,W,H)=>{const gr=c.createLinearGradient(0,0,W,0);gr.addColorStop(0,'rgba(150,80,10,.7)');gr.addColorStop(.2,'rgba(255,205,70,.6)');gr.addColorStop(.5,'rgba(255,238,160,.65)');gr.addColorStop(.8,'rgba(255,205,70,.6)');gr.addColorStop(1,'rgba(150,80,10,.7)');c.fillStyle=gr;c.fillRect(0,0,W,H)});
    const SEG=16,strip=new T.Mesh(new T.PlaneGeometry(1,1,1,SEG),flatMat(0xffffff,.85,stripTex));strip.frustumCulled=false;strip.renderOrder=2;
    root.add(g,strip);
    return {g,beam,strip,key:'',SEG};
  }
  function updateRays(a,t,w){
    const list=a.rays;
    if(!list||!list.length){for(const r of parts.rays||[]){r.g.visible=false;r.strip.visible=false}return}
    const S=parts.rays??=[];
    for(let i=0;i<list.length&&i<6;i++){
      const d=list[i],r=S[i]??=buildRay();
      const y1=w.floor(d.x1,d.z1)+1.35,y2=w.floor(d.x2,d.z2)+1.35;
      const dx=d.x2-d.x1,dy=y2-y1,dz=d.z2-d.z1,len=sqrt(dx*dx+dy*dy+dz*dz);
      if(len<.05){r.g.visible=false;r.strip.visible=false;continue}
      r.g.visible=r.strip.visible=true;
      r.beam.position.set((d.x1+d.x2)/2,(y1+y2)/2,(d.z1+d.z2)/2);
      _v.set(dx,dy,dz).multiplyScalar(1/len);_q.setFromUnitVectors(UP,_v);r.beam.quaternion.copy(_q);
      r.beam.scale.set(1,len,1);
      r.beam.material.uniforms.uT.value=t+i;r.beam.material.uniforms.uLen.value=len;
      const key=d.x1+','+d.z1+','+d.x2+','+d.z2;
      if(key!==r.key){
        r.key=key;const p=r.strip.geometry.attributes.position,hl=hypot(dx,dz)||1,lx=dx/hl,lz=dz/hl,px=-lz*.42,pz=lx*.42;
        for(let k=0;k<=r.SEG;k++){
          const u=k/r.SEG,cx=d.x1+dx*u,cz=d.z1+dz*u;
          for(let sd=0;sd<2;sd++){
            const o=k*2+sd,sg=sd?1:-1,x=cx+px*sg,z=cz+pz*sg;
            p.setXYZ(o,x,w.floor(x,z)+.09,z);
          }
        }
        p.needsUpdate=true;r.strip.geometry.computeBoundingSphere();
      }
      const gl=GL(),sm=SM(),nm=small?5:11;
      for(let q=0;q<nm;q++){
        const ph=fract(t*.07*(.7+hash(q+i*9))+hash(q*3+i)),off=hash(q*7+i);
        const mx=d.x1+dx*ph+sin(t*.6+q*2)*.14,mz=d.z1+dz*ph+cos(t*.5+q*3)*.14,my=y1+dy*ph+(off-.5)*.5+sin(t*.8+q)*.1;
        const al=smooth(0,.1,ph)*(1-smooth(.9,1,ph));
        sm.push(mx,my,mz,.06,.06,0,0xd98a14,.7*al);
        gl.push(mx,my,mz,.08,.08,0,0xfff2b0,.9*al);
      }
      const pu=.85+.15*sin(t*7+i);
      sm.push(d.x2,y2,d.z2,.7*pu,.7*pu,0,0xffb81c,.85);
      gl.push(d.x2,y2,d.z2,1.5*pu,1.5*pu,0,0xffe08a,.8);
      sm.push(d.x2,y2,d.z2,.3,.3,0,0xfffbe0,1);
      gl.push(d.x1,y1,d.z1,.8,.8,0,0xffd060,.5);
    }
    for(let i=list.length;i<S.length;i++){S[i].g.visible=false;S[i].strip.visible=false}
  }
  const archMat=()=>shade(`uniform float uWarm,uOpen,uT;varying vec2 vUv;
    void main(){
      vec2 p=vec2((vUv.x-.5)*2.,vUv.y);
      float d;
      if(p.y<.64)d=1.-abs(p.x);else d=1.-length(vec2(p.x,(p.y-.64)/.36));
      if(d<0.)discard;
      float lvl=uOpen>.5?1.08:uWarm*1.02;
      float surf=lvl+.018*sin(p.x*11.+uT*3.)+.01*sin(p.x*23.-uT*4.);
      float filled=1.-smoothstep(surf-.008,surf+.008,p.y);
      float rimB=1.-smoothstep(.0,.075,d);
      float rimG=smoothstep(.075,.1,d)*(1.-smoothstep(.15,.19,d));
      vec3 hole=lin(vec3(.06,.22,.34))*(.8+.4*fbm(vec2(p.x*3.,p.y*5.-uT*.4)));
      vec3 gold=mix(lin(vec3(1.,.74,.2)),lin(vec3(1.,.95,.7)),smoothstep(.0,1.,p.y)*.5+.3*fbm(vec2(p.x*5.,p.y*6.+uT)));
      float edgeHot=smoothstep(.07,.0,abs(p.y-surf));
      vec3 col=mix(hole,gold,filled);
      col+=lin(vec3(1.,.9,.5))*edgeHot*.6*step(uOpen,.5)*step(.01,uWarm);
      float a=mix(.55,.9,filled);
      col=mix(col,lin(vec3(.08,.06,.05)),rimB);a=mix(a,.98,rimB);
      col=mix(col,lin(vec3(.89,.68,.25)),rimG);a=mix(a,1.,rimG);
      float pul=uOpen>.5?.88+.12*sin(uT*4.):1.;
      gl_FragColor=vec4(col*pul,a);`,{uWarm:{value:0},uOpen:{value:0},uT:{value:0}});
  function updateMouths(a,t,w,warn,dt){
    const list=a.mouths;
    if(!list||!list.length){hideAll(parts.mouths);return}
    const S=parts.mouths??=[];
    for(let i=0;i<list.length&&i<6;i++){
      const d=list[i],s=S[i]??=(()=>{
        const g=new T.Group(),m=new T.Mesh(new T.PlaneGeometry(2.3,3.3),archMat());m.position.y=1.65;m.renderOrder=5;g.add(m);root.add(g);
        return {g,m,k:0};
      })();
      const gy=w.floor(d.x,d.z),open=!!d.open;
      s.g.visible=true;s.g.position.set(d.x,gy,d.z);
      let dx=d.dx||0,dz=d.dz||0;if(!dx&&!dz)dz=1;
      s.g.rotation.y=atan2(dx,dz);
      const wm=open?1:clamp01(d.warm||0);
      s.k+=(wm-s.k)*min(1,dt*6);
      const u=s.m.material.uniforms;u.uWarm.value=s.k;u.uOpen.value=open?1:0;u.uT.value=t+i;
      warn(d.x,gy,d.z,1.6,wm>.5||open?GOLD:0x4fb8d8);warn(d.x,gy+.02,d.z,1.6*max(.05,s.k),GOLD);
      if(s.k>.05){
        const gl=GL();
        gl.push(d.x+dx*.4,gy+.4,d.z+dz*.4,2.4,1.4,0,0xffcf5a,.4*s.k);
        for(let q=0;q<(small?3:6);q++){const ph=fract(t*.5+q/6+i*.3);gl.push(d.x+dx*.3+sin(q*2.4)*.7,gy+.2+ph*(.4+2.6*s.k),d.z+dz*.3+cos(q*2.4)*.3,.1,.1,0,0xffe69a,.8*s.k*(1-ph))}
      }
    }
    for(let i=list.length;i<S.length;i++)S[i].g.visible=false;
  }

  /* ================= 4. murals, patches, pigment bowls, the loaded brush ================= */
  const muralTex=[];
  function muralPaint(n){
    return muralTex[n]??=painted(small?576:768,small?384:512,(c,W,H)=>{
      c.save();c.scale(W/768,H/512);
      const r=seeded(31+n*7),RW=768,RH=512;
      const frame=bg=>{
        c.fillStyle=bg;c.fillRect(0,0,RW,RH);
        for(let i=0;i<500;i++){c.fillStyle=`rgba(${r()>.5?'255,244,214':'90,60,30'},${.03+r()*.05})`;c.beginPath();c.ellipse(r()*RW,r()*RH,4+r()*22,3+r()*14,r()*3,0,7);c.fill()}
      };
      const border=(c1,c2)=>{
        c.fillStyle=c1;c.fillRect(0,0,RW,22);c.fillRect(0,RH-22,RW,22);c.fillRect(0,0,22,RH);c.fillRect(RW-22,0,22,RH);
        c.strokeStyle=rgba(GOLD,1);c.lineWidth=3;c.strokeRect(24,24,RW-48,RH-48);
        c.fillStyle=c2;for(let x=36;x<RW-30;x+=30){for(const y of [11,RH-11]){c.beginPath();c.moveTo(x,y-7);c.lineTo(x+8,y);c.lineTo(x,y+7);c.lineTo(x-8,y);c.fill()}}
        for(let y=36;y<RH-30;y+=30){for(const x of [11,RW-11]){c.beginPath();c.moveTo(x,y-7);c.lineTo(x+8,y);c.lineTo(x,y+7);c.lineTo(x-8,y);c.fill()}}
      };
      if(n===0){
        frame('#ead9b8');
        const g=c.createRadialGradient(RW/2,RH/2,40,RW/2,RH/2,460);g.addColorStop(0,'rgba(255,248,225,.7)');g.addColorStop(1,'rgba(150,100,50,.25)');c.fillStyle=g;c.fillRect(0,0,RW,RH);
        const cloud=(x,y,s,col)=>{
          c.save();c.translate(x,y);c.scale(s,s);
          c.beginPath();c.moveTo(-60,0);
          for(let i=0;i<4;i++){c.arc(-45+i*30,-6-(i%2)*8,16+(i%2)*6,PI,0)}
          c.bezierCurveTo(60,12,10,24,-60,18);c.closePath();c.fillStyle=col;c.fill();c.strokeStyle=rgba(INK,.8);c.lineWidth=2.2;c.stroke();
          c.beginPath();c.moveTo(-60,8);c.bezierCurveTo(-90,14,-120,2,-150,14);c.bezierCurveTo(-120,22,-80,24,-60,20);c.fillStyle=col;c.fill();c.stroke();
          c.restore();
        };
        cloud(150,120,1.3,rgba(AZ,.95));cloud(600,400,1.5,rgba(MAL,.95));cloud(420,440,1.0,rgba(AZ,.85));cloud(700,130,1.0,rgba(MAL,.9));cloud(80,370,1.1,rgba(MAL,.9));
        ribbonFill(c,bezPts([120,260],[260,120],[360,380],[520,230],40),30,12,rgba(CIN,.92));
        ribbonFill(c,bezPts([250,330],[330,430],[480,150],[680,300],40),26,10,rgba(GOLD,.95));
        ribbonFill(c,bezPts([100,180],[250,230],[420,90],[640,200],40),18,8,rgba(AZ,.95));
        const apsara=(x,y,s,flip)=>{
          c.save();c.translate(x,y);c.scale(s*(flip?-1:1),s);
          ell(c,0,-78,36,36,rgba(GOLD,.6),rgba(GOLD,1),2);
          ribbonFill(c,bezPts([10,10],[80,40],[100,-30],[170,10],24),30,6,rgba(CIN,.95));
          ribbonFill(c,bezPts([10,26],[70,70],[120,40],[190,70],24),26,6,rgba(MAL,.95));
          blobPath(c,[[-20,-20],[18,-22],[26,10],[14,36],[-10,36],[-24,10]],'#efd2ae',rgba(INK,.9),2.5);
          blobPath(c,[[-22,28],[22,26],[40,50],[10,70],[-30,58]],rgba(CIN,.95),rgba(INK,.9),2.5);
          ell(c,0,-52,19,22,'#f0d4b0',rgba(INK,.9),2.5);
          blobPath(c,[[-22,-62],[0,-82],[22,-62],[18,-50],[-18,-50]],'#17202c',rgba(INK,.9),2);
          ell(c,0,-86,10,12,'#17202c',rgba(INK,.9),2);ell(c,0,-95,7,4,GOLD,null);
          ell(c,-6,-50,2.2,1.4,INK);ell(c,6,-50,2.2,1.4,INK);ell(c,0,-42,3.5,1.8,CIN);
          ribbonFill(c,bezPts([-14,-10],[-50,-30],[-70,-50],[-96,-30],12),12,8,'#efd2ae',INK,2);
          ribbonFill(c,bezPts([14,-8],[50,-24],[80,-12],[104,-30],12),12,8,'#efd2ae',INK,2);
          ell(c,-100,-34,10,7,'#fbe9ee',rgba(INK,.9),2);ell(c,108,-34,10,7,'#fbe9ee',rgba(INK,.9),2);
          c.restore();
        };
        apsara(250,260,1.25,false);apsara(540,200,1.1,true);
        c.fillStyle=rgba(CIN,.9);for(let i=0;i<24;i++){c.beginPath();c.ellipse(60+r()*640,40+r()*430,6,3,r()*3,0,7);c.fill()}
        border(rgba(CIN,1),rgba(AZ,1));
      }else if(n===1){
        frame('#8a3524');
        const g=c.createLinearGradient(0,0,0,RH);g.addColorStop(0,'rgba(60,20,10,.5)');g.addColorStop(.6,'rgba(0,0,0,0)');g.addColorStop(1,'rgba(40,20,10,.5)');c.fillStyle=g;c.fillRect(0,0,RW,RH);
        ell(c,610,110,46,46,rgba(GOLD,.95),rgba(INK,.8),2.5);ell(c,610,110,64,64,null,rgba(GOLD,.5),3);
        const hills=(y0,col,col2,amp,sd)=>{
          const rr=seeded(sd);c.beginPath();c.moveTo(0,RH);c.lineTo(0,y0);
          for(let x=0;x<=RW;x+=60){c.quadraticCurveTo(x+30,y0-amp*(.5+rr()),x+60,y0)}
          c.lineTo(RW,RH);c.closePath();c.fillStyle=col;c.fill();c.strokeStyle=rgba(INK,.8);c.lineWidth=2.4;c.stroke();
          c.strokeStyle=col2;c.lineWidth=3;for(let x=20;x<RW;x+=60){c.beginPath();c.moveTo(x,y0-6);c.quadraticCurveTo(x+14,y0+16,x+6,y0+34);c.stroke()}
        };
        hills(180,rgba(AZ,.95),rgba(0x9fd0f0,.7),50,5);hills(250,rgba(MAL,.95),rgba(0xcfeedd,.7),44,9);hills(430,'#c2893f','#f1d08a',36,12);
        const tree=(x,y,s)=>{c.save();c.translate(x,y);c.scale(s,s);c.fillStyle='#4a2c18';c.fillRect(-4,0,8,50);ell(c,0,-6,30,24,rgba(MAL,.98),rgba(INK,.8),2);ell(c,-18,10,18,13,rgba(0x3a8a64,1),rgba(INK,.8),2);ell(c,18,8,18,13,rgba(0x3a8a64,1),rgba(INK,.8),2);c.restore()};
        tree(90,250,1.1);tree(690,300,1.3);tree(310,230,.8);
        const deer=(x,y,s,flip)=>{
          c.save();c.translate(x,y);c.scale(s*(flip?-1:1),s);
          c.strokeStyle='#f1e2c6';c.lineCap='round';
          for(const [lx,ph] of [[-46,0],[-30,1],[34,0],[50,1]]){c.lineWidth=11;c.beginPath();c.moveTo(lx,10);c.quadraticCurveTo(lx+ph*10,50,lx+ph*14,90);c.stroke();ell(c,lx+ph*15,92,7,4,'#3a2414',null)}
          ell(c,0,0,66,34,'#f4e7cc',rgba(INK,.9),3);
          const sp=[AZ,MAL,CIN,GOLD,AZ,MAL,CIN,GOLD];
          for(let i=0;i<14;i++){ell(c,-48+i%7*16,-14+floor(i/7)*22,5,5,rgba(sp[i%8],1),null)}
          ribbonFill(c,bezPts([40,-12],[60,-40],[70,-70],[82,-96],12),38,26,'#f4e7cc',INK,3);
          ell(c,96,-104,24,15,'#f4e7cc',rgba(INK,.9),3,-.4);ell(c,108,-108,3,2,INK);ell(c,114,-98,4,3,CIN);
          ell(c,76,-116,10,18,'#f4e7cc',rgba(INK,.9),2.5,.5);
          const tines=[[AZ,[80,-122],[70,-170],[40,-200]],[MAL,[84,-122],[96,-176],[88,-212]],[CIN,[88,-120],[120,-160],[140,-200]],[GOLD,[78,-130],[56,-150],[30,-150]]];
          for(const [col,a,b,d] of tines){c.strokeStyle=rgba(INK,.9);c.lineWidth=9;c.beginPath();c.moveTo(a[0],a[1]);c.quadraticCurveTo(b[0],b[1],d[0],d[1]);c.stroke();c.strokeStyle=rgba(col,1);c.lineWidth=5;c.stroke();ell(c,d[0],d[1],5,5,rgba(col,1),rgba(INK,.9),1.5)}
          c.beginPath();c.moveTo(-62,-8);c.lineTo(-84,-22);c.lineTo(-70,6);c.closePath();c.fillStyle='#f4e7cc';c.fill();c.strokeStyle=rgba(INK,.9);c.lineWidth=2;c.stroke();
          c.restore();
        };
        deer(300,330,1.7,false);deer(560,410,.95,true);
        for(let i=0;i<22;i++){const x=40+r()*690,y=300+r()*160;c.save();c.translate(x,y);for(let k=0;k<5;k++){c.rotate(PI*2/5);ell(c,0,6,3,5,rgba([GOLD,AZ,0xf4e7cc][i%3],1),null)}c.restore()}
        border('#5a2012',rgba(GOLD,1));
      }else{
        frame('#e6d2a8');
        c.fillStyle=rgba(AZ,.9);c.fillRect(24,24,RW-48,130);
        for(let x=24;x<RW-24;x+=48){c.beginPath();c.moveTo(x,154);c.lineTo(x+24,224);c.lineTo(x+48,154);c.closePath();c.fillStyle=((x/48)|0)%2?rgba(CIN,1):rgba(MAL,1);c.fill();c.strokeStyle=rgba(INK,.8);c.lineWidth=2;c.stroke();ell(c,x+24,170,4,4,GOLD,null)}
        const cx=RW/2,cy=250;
        ell(c,cx,cy,150,150,rgba(CIN,.95),rgba(INK,.9),3);ell(c,cx,cy,118,118,rgba(MAL,.98),rgba(GOLD,1),3);ell(c,cx,cy,86,86,rgba(AZ,1),rgba(INK,.9),2.5);
        for(let l=0;l<3;l++){
          const nn=[12,10,8][l],rr=[100,72,46][l],col=[rgba(0xf4e7cc,1),rgba(GOLD,1),rgba(CIN,1)][l];
          for(let i=0;i<nn;i++){c.save();c.translate(cx,cy);c.rotate(i/nn*PI*2+l*.2);c.beginPath();c.moveTo(0,0);c.quadraticCurveTo(rr*.34,-rr*.45,0,-rr);c.quadraticCurveTo(-rr*.34,-rr*.45,0,0);c.fillStyle=col;c.fill();c.strokeStyle=rgba(INK,.85);c.lineWidth=2.2;c.stroke();c.restore()}
        }
        ell(c,cx,cy,16,16,GOLD,rgba(INK,.9),2.5);
        for(const sg of [-1,1]){
          const pt=a=>{const rr=8+a*9;return [cx+sg*260+cos(a*sg+PI*.5)*rr*sg,320+sin(a+PI*.5)*rr]};
          c.lineCap='round';
          for(const [col,lw] of [[rgba(INK,.9),14],[rgba(MAL,1),8]]){c.strokeStyle=col;c.lineWidth=lw;c.beginPath();for(let a=0;a<=7.4;a+=.1){const p=pt(a);a?c.lineTo(p[0],p[1]):c.moveTo(p[0],p[1])}c.stroke()}
          for(let k=0;k<5;k++){const a=1.3+k*1.25,p=pt(a);c.save();c.translate(p[0],p[1]);c.rotate(a*sg*.7);ell(c,0,-16,8,17,rgba([CIN,GOLD,AZ,CIN,GOLD][k],1),rgba(INK,.85),2);c.restore()}
        }
        for(let x=70;x<RW-60;x+=70){c.save();c.translate(x,450);ell(c,0,0,13,24,rgba(CIN,1),rgba(INK,.85),2);ell(c,-13,6,9,17,rgba(MAL,1),rgba(INK,.85),2,.5);ell(c,13,6,9,17,rgba(AZ,1),rgba(INK,.85),2,-.5);c.restore()}
        border(rgba(MAL,1),rgba(CIN,1));
      }
      c.restore();
    });
  }
  const wallMat=()=>shade(`uniform sampler2D map;uniform float uKeep,uSeed;varying vec2 vUv;
    void main(){
      vec4 c=texture2D(map,vUv);
      float loss=1.-uKeep;
      float thr=loss*.88;
      float nn=fbm(vUv*vec2(6.,4.)+uSeed)+(vn(vUv*vec2(46.,32.))-.5)*.07;
      float bare=1.-smoothstep(thr-.012,thr+.012,nn);
      float lip=smoothstep(thr+.05,thr+.012,nn)*(1.-bare);
      vec3 clay=mix(lin(vec3(.6,.42,.29)),lin(vec3(.76,.6,.44)),vn(vUv*vec2(22.,15.)));
      clay=mix(clay,c.rgb,.1*vn(vUv*30.));
      vec3 col=mix(c.rgb,vec3(dot(c.rgb,vec3(.33))),loss*.35);
      col=mix(col,clay,bare);
      col*=1.-.5*lip;
      float ridge=abs(vn(vUv*vec2(9.,6.)+uSeed*2.)-.5);
      float crack=1.-smoothstep(0.,.012+.02*loss,ridge);
      col*=1.-crack*.85*smoothstep(.05,.4,loss)*(1.-bare*.5);
      gl_FragColor=vec4(col*.96,1.);`,{map:{value:null},uKeep:{value:1},uSeed:{value:0}},{depthWrite:true,po:-2,side:T.FrontSide});
  function wallParts(w_,h_){
    const L=[bake(CUBE,0xd9c6a0,0,h_/2,0,w_,h_,.35),bake(CUBE,0x4a3a30,0,h_+.07,0,w_+.28,.14,.6),bake(CUBE,0x5d4a3c,0,h_+.17,0,w_+.1,.06,.46),bake(CUBE,0x7a6a58,0,.05,.05,w_+.2,.1,.5)];
    for(let i=0;i<10;i++){const x=-w_/2+(i+.5)*w_/10;L.push(bake(CUBE,0x3a2c24,x,h_+.15,.26,w_/10*.84,.09,.04))}
    return merge(L);
  }
  function buildMural(d,i){
    const g=new T.Group(),body=shadowed(new T.Mesh(wallParts(d.w,d.h),standard(0xffffff,{vertexColors:true,roughness:.95})));g.add(body);
    const mat=wallMat();const front=new T.Mesh(new T.PlaneGeometry(d.w-.02,d.h),mat);front.position.set(0,d.h/2,.178);front.renderOrder=1;g.add(front);
    root.add(g);
    return {g,mat,front,w:d.w,h:d.h,body,design:-1,kept:-1,seed:hash(i*13)*20};
  }
  function updateMurals(a,t,w){
    const list=a.murals;
    if(!list||!list.length){hideAll(parts.murals);return}
    const S=parts.murals??=[];
    for(let i=0;i<list.length&&i<8;i++){
      const d=list[i];let m=S[i];
      if(!m||m.w!==d.w||m.h!==d.h){
        if(m){root.remove(m.g);m.g.traverse(o=>{if(o.geometry)o.geometry.dispose()})}
        m=S[i]=buildMural(d,i);
      }
      const des=(d.design??i)%3;
      if(m.design!==des){m.design=des;m.mat.uniforms.map.value=muralPaint(des)}
      const keep=clamp01(d.keep??1),gy=w.floor(d.x,d.z);
      m.g.visible=true;m.g.position.set(d.x,gy,d.z);m.g.rotation.y=d.yaw||0;
      m.mat.uniforms.uKeep.value=keep;m.mat.uniforms.uSeed.value=m.seed;
      if(keep<.97&&keep>.02){
        const sm=SM(),yaw=d.yaw||0,cx=cos(yaw),sx=sin(yaw);
        for(let q=0;q<(small?2:4);q++){
          const cyc=t*.9+q/4,ph=fract(cyc),lx=(hash(q+floor(cyc)*7)-.5)*d.w*.9,ly=d.h*(.3+.6*hash(q*3+floor(cyc)*5));
          sm.push(d.x+cx*lx+sx*.3,gy+ly-ph*ly*.9,d.z-sx*lx+cx*.3,.07,.1,0,0xb98a62,.9*(1-ph)*(1-keep)*2);
        }
      }
    }
    for(let i=list.length;i<S.length;i++)S[i].g.visible=false;
  }
  const gapMat=()=>shade(`uniform vec3 uHue;uniform float uFill,uT,uFade;varying vec2 vUv;
    void main(){
      vec2 p=(vUv-.5)*2.;
      vec2 q=abs(p)-vec2(.42);
      float ang=atan(p.y,p.x);
      float d=length(max(q,0.))+min(max(q.x,q.y),0.)-.16+.03*sin(ang*5.+1.)+.02*sin(ang*9.);
      float outline=1.-smoothstep(.0,.11,abs(d+.01));
      float glow=exp(-max(d,0.)*5.5)*step(0.,d);
      float ink=1.-smoothstep(.0,.035,abs(d-.115));
      float ink2=1.-smoothstep(.0,.03,abs(d+.115));
      float inside=1.-smoothstep(-.01,.01,d);
      float yy=(p.y+.62)/1.24;
      float surf=uFill*1.06+.02*sin(p.x*13.+uT*4.)-.01;
      float filled=(1.-smoothstep(surf-.01,surf+.01,yy))*inside;
      float hatch=.5+.5*sin((p.x+p.y)*38.);
      vec3 blank=lin(vec3(.95,.9,.8))*(.93+.07*hatch)*(.9+.1*fbm(p*7.));
      vec3 paint=uHue*(.85+.3*fbm(vec2(p.x*9.,p.y*3.+uT*.3)));
      vec3 col=mix(blank,paint,filled);
      float pul=.8+.2*sin(uT*4.);
      vec4 o=vec4(col,inside*.94);
      o=mix(o,vec4(uHue*1.15,.95*pul),outline);
      o=mix(o,vec4(lin(vec3(.07,.05,.04)),.95),max(ink*(1.-inside),ink2*inside));
      float gA=glow*.8*pul*(1.-uFill*.5);
      o=mix(vec4(uHue,gA),o,o.a);
      o.a=max(o.a,gA)*uFade;
      gl_FragColor=o;`,{uHue:{value:new T.Color(0x4fb8d8)},uFill:{value:0},uT:{value:0},uFade:{value:1}});
  // gap patches stick to the mural wall in front of them (found from a.murals); otherwise float .2 m ahead of the prop
  const _g={x:0,y:0,z:0,yaw:0};
  function gapSpot(e,a,w){
    const x=X(e.x),z=Z(e.y),gy=e.ground??w.floor(x,z);let yaw=e.yaw||0,px=x+sin(yaw)*.2,pz=z+cos(yaw)*.2;
    if(a.murals)for(const m of a.murals){
      const nx=sin(m.yaw||0),nz=cos(m.yaw||0),dx=x-m.x,dz=z-m.z,dist=dx*nx+dz*nz,lat=abs(dx*nz-dz*nx);
      if(dist>-.3&&dist<3.5&&lat<(m.w||4)/2+.6){px=x-nx*(dist-.205);pz=z-nz*(dist-.205);yaw=m.yaw||0;break}
    }
    _g.x=px;_g.z=pz;_g.y=gy+(e.up??1.4);_g.yaw=yaw;return _g;
  }
  function updateGaps(a,t,w){
    const list=a.gaps,S=parts.gaps;
    if(!list||!list.length){
      if(S){for(const s of S.slots)s.g.visible=false;S.track.clear()}
      return;
    }
    const P=parts.gaps??={slots:[],track:new Map(),bursts:[],frame:0};
    P.frame++;
    for(let i=0;i<list.length&&i<12;i++){
      const e=list[i],s=P.slots[i]??=(()=>{const g=new T.Group(),m=new T.Mesh(new T.PlaneGeometry(1.7,1.7),gapMat());m.renderOrder=6;g.add(m);root.add(g);return {g,m}})();
      if(!(e.hp>0)){s.g.visible=false;continue}
      const sp=gapSpot(e,a,w),hh=hexOf(e.hue??0x4fb8d8);
      s.g.visible=true;s.g.position.set(sp.x,sp.y,sp.z);s.g.rotation.y=sp.yaw;
      const u=s.m.material.uniforms;u.uHue.value.setHex(hh);u.uFill.value=clamp01(e.filled||0);u.uT.value=t+i;
      if((e.filled||0)>.02&&(e.filled||0)<1)GL().push(sp.x,sp.y-.6+1.1*e.filled,sp.z,.12,.12,0,hh,.8*(.5+.5*sin(t*9+i)));
      let tr=P.track.get(e);if(!tr){tr={x:0,y:0,z:0,yaw:0,hue:0,seen:0};P.track.set(e,tr)}
      tr.x=sp.x;tr.y=sp.y;tr.z=sp.z;tr.yaw=sp.yaw;tr.hue=hh;tr.seen=P.frame;
    }
    for(let i=min(list.length,12);i<P.slots.length;i++)P.slots[i].g.visible=false;
    // patches that vanished from the list (killed, or the wall peeled away) burst into sparks
    for(const [e,tr] of P.track){
      if(tr.seen===P.frame)continue;
      P.track.delete(e);
      let b=null;for(const q of P.bursts)if(q.t0<0){b=q;break}
      if(!b){if(P.bursts.length>=12)continue;b={};P.bursts.push(b)}
      b.t0=t;b.x=tr.x;b.y=tr.y;b.z=tr.z;b.yaw=tr.yaw;b.hue=tr.hue;
    }
    for(const b of P.bursts){
      if(b.t0<0)continue;
      const age=t-b.t0;if(age>.7){b.t0=-1;continue}
      const gl=GL(),sm=SM(),n=small?9:18,u=age/.7,ph=1-u,cy=cos(b.yaw),sy=sin(b.yaw);
      for(let q=0;q<n;q++){
        const an=q*2.4+hash(q)*2,r=(.8+1.6*hash(q+5))*u,lx=cos(an)*r;
        const sx=b.x+lx*cy,sz=b.z-lx*sy,sh=b.y+sin(an)*r+.4*u;
        gl.push(sx,sh,sz,.12,.12,0,0xfff0c0,.95*ph);sm.push(sx,sh,sz,.09,.09,0,b.hue,.9*ph);
      }
    }
  }
  let tableG=null;
  function tableGeo(){
    if(tableG)return tableG;
    const L=[],red=0x9c2a1d;
    L.push(bake(CUBE,red,0,.38,0,.96,.06,.56),bake(CUBE,GOLD,0,.35,.0,1.0,.02,.6));
    for(const sx of [-1,1])for(const sz of [-1,1])L.push(bake(CUBE,0x7d1f16,sx*.41,.17,sz*.22,.07,.34,.07));
    const bp=[[0,0],[.11,0],[.2,.05],[.255,.15],[.27,.22],[.25,.22],[.235,.14],[.18,.07],[0,.05]].map(p=>new T.Vector2(p[0],p[1]));
    L.push(bake(new T.LatheGeometry(bp,16),0xece2cc,-.12,.41,0));
    L.push(bake(new T.TorusGeometry(.26,.012,5,16).rotateX(PI/2),AZ,-.12,.6,0));
    for(const [x,z,c] of [[.26,.1,AZ],[.28,-.1,MAL],[.12,.0,GOLD]])L.push(bake(new T.CylinderGeometry(.07,.05,.04,10),c,x,.43,z));
    L.push(rodBake([-.45,.5,.05],[.18,.52,.13],.014,.014,0x2a1a12,5));
    tableG=merge(L);
    return tableG;
  }
  function updatePots(a,t,w,warn){
    const list=a.pots;
    if(!list||!list.length){hideAll(parts.pots);return}
    const S=parts.pots??=[];
    for(let i=0;i<list.length&&i<6;i++){
      const d=list[i],s=S[i]??=(()=>{
        const g=new T.Group();g.add(shadowed(new T.Mesh(tableGeo(),standard(0xffffff,{vertexColors:true,roughness:.6}))));
        const hm=new T.MeshStandardMaterial({color:0xffffff,emissive:0xffffff,emissiveIntensity:.45,roughness:.3});
        const liq=new T.Mesh(new T.CircleGeometry(.215,18).rotateX(-PI/2),hm);liq.position.set(-.12,.585,0);g.add(liq);
        const tip=new T.Mesh(BALL,hm);tip.scale.set(.03,.03,.07);tip.position.set(.2,.52,.14);tip.rotation.y=.4;g.add(tip);
        root.add(g);return {g,hm,col:-1};
      })();
      const gy=w.floor(d.x,d.z),col=hexOf(d.hue??0xb8412c);
      s.g.visible=true;s.g.position.set(d.x,gy,d.z);
      if(s.col!==col){s.col=col;s.hm.color.setHex(col);s.hm.emissive.setHex(col)}
      s.hm.emissiveIntensity=.4+.12*sin(t*3+i);
      warn(d.x,gy,d.z,1.35,col);
      const gl=GL();
      for(let q=0;q<(small?3:5);q++){const ph=fract(t*.5+q/5+i*.2);gl.push(d.x-.12+sin(q*2.4+i)*.12,gy+.7+ph*1.0,d.z+cos(q*2.4)*.1,.08,.08,0,col,.8*(1-ph)*smooth(0,.1,ph))}
      gl.push(d.x-.12,gy+.65,d.z,.9,.9,0,col,.28);
    }
    for(let i=list.length;i<S.length;i++)S[i].g.visible=false;
  }
  function updateBrush(a,t,w,warn){
    const b=a.brush,h=a.hero;
    if(!b||!h||!(b.until>t))return;
    const hx=X(h.x),hz=Z(h.y),gy=h.ground??w.floor(hx,hz),col=hexOf(b.hue??0xb8412c);
    warn(hx,gy,hz,1.0+.06*sin(t*5),col);warn(hx,gy+.02,hz,.7,col);
    const sm=SM(),gl=GL(),n=small?5:7;
    for(let q=0;q<n;q++){
      const an=t*3.1+q/n*PI*2,r=.85+.1*sin(t*2+q),y=gy+1.05+.3*sin(t*2.6+q*1.7)+.1*sin(q);
      const x=hx+cos(an)*r,z=hz+sin(an)*r;
      sm.push(x,y,z,.2,.26,0,0x15100e,.55);
      sm.push(x,y,z,.14,.2,0,col,.97);
      gl.push(x,y,z,.3,.3,0,col,.4);
    }
    gl.push(hx,gy+1.0,hz,2.2,1.6,0,col,.16);
  }

  /* ================= 5. the double, sun shafts, fold lines ================= */
  function paintArcher(S){
    const W=S,H=S*2,k=W/384;
    return painted(W,H,c=>{
      c.scale(k,k);c.lineCap='round';c.lineJoin='round';
      const ink=rgba(INK,.92);
      const wash=c.createRadialGradient(192,380,40,192,380,330);wash.addColorStop(0,'rgba(120,170,160,.28)');wash.addColorStop(1,'rgba(120,170,160,0)');c.fillStyle=wash;c.fillRect(0,0,384,768);
      c.strokeStyle='#3b2514';c.lineWidth=13;c.beginPath();c.moveTo(70,92);c.bezierCurveTo(24,300,24,520,74,712);c.stroke();
      c.strokeStyle=rgba(GOLD,.9);c.lineWidth=5;c.beginPath();c.moveTo(70,92);c.bezierCurveTo(24,300,24,520,74,712);c.stroke();
      ell(c,70,92,8,8,'#b8412c',ink,2);ell(c,74,712,8,8,'#b8412c',ink,2);
      c.strokeStyle='rgba(28,23,21,.8)';c.lineWidth=2;c.beginPath();c.moveTo(70,92);c.lineTo(74,712);c.stroke();
      c.save();c.translate(262,200);c.rotate(.28);c.fillStyle='#6a3a1e';c.fillRect(-12,-10,24,150);c.strokeStyle=ink;c.lineWidth=3;c.strokeRect(-12,-10,24,150);
      for(let i=-1;i<=1;i++){c.strokeStyle='#3a2a1c';c.lineWidth=3;c.beginPath();c.moveTo(i*7,-10);c.lineTo(i*7,-70);c.stroke();ell(c,i*7,-74,4,9,i?'#b8412c':'#2f6f9f',ink,1.5)}
      c.restore();
      const sk=c.createLinearGradient(0,260,0,750);sk.addColorStop(0,'#3d86b4');sk.addColorStop(.6,'#2f6f9f');sk.addColorStop(1,'#255a82');
      blobPath(c,[[148,262],[240,262],[300,500],[350,740],[190,760],[40,740],[96,500]],sk,ink,5);
      c.strokeStyle='rgba(28,23,21,.35)';c.lineWidth=3;for(let i=0;i<9;i++){const x=110+i*20;c.beginPath();c.moveTo(150+i*10,270);c.quadraticCurveTo(x+(i-4)*8,500,60+i*32,745);c.stroke()}
      c.fillStyle='rgba(80,160,140,.35)';for(let i=0;i<6;i++){c.beginPath();c.ellipse(120+i*30,420+i%2*80,16,60,.1*i,0,7);c.fill()}
      ribbonFill(c,[[60,738],[120,750],[190,756],[260,750],[340,738]],20,20,'#b8412c',INK,3);
      c.strokeStyle=rgba(GOLD,.95);c.lineWidth=3;c.beginPath();c.moveTo(60,730);c.quadraticCurveTo(190,748,340,730);c.stroke();
      ell(c,150,757,24,8,'#3a2a2c',ink,2.5);ell(c,238,757,24,8,'#3a2a2c',ink,2.5);
      ribbonFill(c,[[130,262],[190,272],[250,262]],18,18,'#b8412c',INK,3);
      blobPath(c,[[128,200],[256,200],[270,262],[190,274],[114,262]],'#4f9f7c',ink,5);
      c.strokeStyle='rgba(28,23,21,.5)';c.lineWidth=3;c.beginPath();c.moveTo(192,206);c.lineTo(190,270);c.stroke();
      ribbonFill(c,bezPts([252,210],[300,240],[250,300],[200,250],18),44,26,'#4f9f7c',INK,4);
      ell(c,200,250,12,10,'#f0d4b0',ink,2.5);
      ribbonFill(c,bezPts([134,210],[100,250],[84,300],[76,350],18),48,30,'#4f9f7c',INK,4);
      ribbonFill(c,bezPts([76,350],[72,380],[74,396],[72,410],6),30,22,'#d8f0e6',INK,3);
      ell(c,72,410,13,11,'#f0d4b0',ink,2.5);
      ribbonFill(c,bezPts([140,206],[40,330],[330,380],[230,620],30),24,10,rgba(CIN,.9),INK,3);
      ribbonFill(c,bezPts([248,206],[340,300],[300,480],[350,640],30),20,8,rgba(GOLD,.95),INK,3);
      c.fillStyle='#f0d4b0';c.fillRect(178,166,28,36);c.strokeStyle=ink;c.lineWidth=3;c.strokeRect(178,166,28,36);
      ell(c,192,128,40,48,'#f4dcc0',ink,4.5);
      blobPath(c,[[148,120],[160,76],[192,62],[226,78],[236,122],[216,100],[192,94],[168,100]],'#17202c',ink,4);
      ell(c,168,70,26,28,'#17202c',ink,4,-.4);ell(c,214,64,26,30,'#17202c',ink,4,.4);ell(c,192,50,18,18,'#17202c',ink,4);
      c.strokeStyle=rgba(GOLD,1);c.lineWidth=5;c.beginPath();c.moveTo(150,66);c.lineTo(240,44);c.stroke();ell(c,240,44,5,5,GOLD,ink,1.5);
      ell(c,190,44,9,9,'#b8412c',ink,2.5);ell(c,196,38,5,5,'#e2ad4d',null);
      c.strokeStyle=ink;c.lineWidth=3.5;c.beginPath();c.moveTo(170,120);c.quadraticCurveTo(178,114,186,120);c.moveTo(198,120);c.quadraticCurveTo(206,114,214,120);c.stroke();
      c.lineWidth=2.6;c.beginPath();c.moveTo(172,130);c.lineTo(184,130);c.moveTo(200,130);c.lineTo(212,130);c.stroke();
      ell(c,192,108,3.5,3.5,'#b8412c',null);ell(c,192,154,6,3.4,'#b8412c',ink,1.5);
      c.strokeStyle=ink;c.lineWidth=2;c.beginPath();c.moveTo(192,134);c.lineTo(190,146);c.stroke();
      c.fillStyle='rgba(28,23,21,.8)';
      for(let i=0;i<16;i++){const r=seeded(i*17+5);const x=30+r()*320,y=120+r()*600;c.beginPath();c.arc(x,y,1.5+r()*4,0,7);c.fill()}
      for(let i=0;i<6;i++){const x=100+i*40;c.fillRect(x,750,3,14+hash(i)*30)}
    });
  }
  function paintShade(){
    return painted(256,300,c=>{
      c.lineCap='round';
      const g=c.createRadialGradient(128,170,10,128,170,130);g.addColorStop(0,'rgba(10,8,10,.97)');g.addColorStop(.7,'rgba(22,20,28,.9)');g.addColorStop(1,'rgba(22,20,28,0)');
      c.fillStyle=g;
      c.beginPath();c.moveTo(60,290);c.bezierCurveTo(30,200,56,120,110,80);c.bezierCurveTo(150,40,210,70,206,140);c.bezierCurveTo(196,180,226,230,200,290);c.closePath();c.fill();
      ell(c,150,80,38,40,'rgba(8,6,9,.98)',null);
      c.strokeStyle='rgba(12,10,14,.85)';c.lineWidth=14;for(let i=0;i<6;i++){c.beginPath();c.moveTo(70+i*24,280);c.bezierCurveTo(60+i*26,300,84+i*20,310,70+i*22,300);c.stroke()}
      c.lineWidth=16;c.beginPath();c.moveTo(90,150);c.bezierCurveTo(40,190,36,240,60,280);c.stroke();
      c.beginPath();c.moveTo(200,150);c.bezierCurveTo(240,190,230,240,210,270);c.stroke();
      ell(c,138,88,12,8,'rgba(255,90,58,.25)',null);ell(c,162,88,12,8,'rgba(255,90,58,.25)',null);
      ell(c,138,88,6,4,'#ff5a3a',null);ell(c,162,88,6,4,'#ff5a3a',null);
      c.strokeStyle='rgba(40,40,60,.7)';c.lineWidth=3;for(let i=0;i<10;i++){const r=seeded(i+3);c.beginPath();c.moveTo(60+r()*140,60+r()*220);c.quadraticCurveTo(60+r()*140,60+r()*220,60+r()*140,60+r()*220);c.stroke()}
    });
  }
  const paperMat=()=>shade(`uniform sampler2D map;uniform float uBurn,uReveal;varying vec2 vUv;
    void main(){
      vec4 c=texture2D(map,vUv);
      float nn=fbm(vUv*vec2(5.,9.)+3.);
      if(nn>uReveal*1.25)discard;
      float edgeIn=smoothstep(uReveal*1.25-.07,uReveal*1.25,nn)*step(uReveal,.99);
      float bt=uBurn*1.1;
      if(uBurn>.001&&nn<bt)discard;
      float hot=1.-smoothstep(bt,bt+.045,nn);
      float charr=1.-smoothstep(bt+.045,bt+.1,nn);
      vec3 col=c.rgb;
      col=mix(col,lin(vec3(.06,.05,.04)),max(edgeIn*.8,charr*step(.001,uBurn)*.85));
      col=mix(col,lin(vec3(1.,.78,.25))*1.6,hot*step(.001,uBurn));
      gl_FragColor=vec4(col,c.a);`,{map:{value:null},uBurn:{value:0},uReveal:{value:1},uT:{value:0},uMove:{value:0}},{vert:`uniform float uT;uniform float uMove;varying vec2 vUv;
      void main(){vUv=uv;vec3 p=position;float k=uv.y;
        p.x+=sin(uT*2.3+k*4.)*.03*k*(.5+uMove);p.z+=sin(uT*1.7+k*5.+p.x*3.)*.04*k;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`});
  let archerTex=null,shadeTex=null;
  function buildDouble(){
    archerTex??=paintArcher(small?256:384);
    const geo=new T.PlaneGeometry(.925,1.85,4,10).translate(0,.925,0);
    const mat=paperMat();mat.uniforms.map.value=archerTex;
    const mesh=new T.Mesh(geo,mat);mesh.renderOrder=6;mesh.frustumCulled=false;
    const g=new T.Group();g.add(mesh);root.add(g);
    const N=small?24:44,sc=new T.InstancedMesh(new T.PlaneGeometry(.12,.09),new T.MeshBasicMaterial({side:T.DoubleSide,toneMapped:false,fog:false}),N);
    sc.frustumCulled=false;sc.count=0;sc.renderOrder=7;
    const cols=[0xead9b8,0xdcc79c,0x2f6f9f,0x4f9f7c,0x1c1715,0xe2ad4d];
    for(let i=0;i<N;i++)sc.setColorAt(i,_c.setHex(cols[i%cols.length]));
    sc.instanceColor.needsUpdate=true;sc.instanceMatrix.setUsage(T.DynamicDrawUsage);root.add(sc);
    return {g,mesh,mat,sc,N,x:NaN,z:NaN,sx:1,tx:new Float32Array(24),tz:new Float32Array(24),tt:new Float32Array(24).fill(-9),ti:0,lt:0,ox:0,oz:0,burstT:-1};
  }
  function updateDouble(a,t,w,dt){
    const d=a.double,S=parts.double;
    if(!d){if(S){S.g.visible=false;S.sc.visible=false}return}
    const D=parts.double??=buildDouble();
    const gy=w.floor(d.x,d.z);
    if(D.x!==D.x){D.x=d.x;D.z=d.z}
    const k=min(1,dt*12);D.x+=(d.x-D.x)*k;D.z+=(d.z-D.z)*k;
    const dead=d.dead>0&&t>=d.dead;
    const sm=SM(),gl=GL();
    if(dead){
      D.g.visible=false;
      const age=t-d.dead;
      if(D.burstT!==d.dead){D.burstT=d.dead;D.ox=D.x;D.oz=D.z}
      if(age<1){
        D.sc.visible=true;D.sc.count=D.N;
        for(let i=0;i<D.N;i++){
          const an=hash(i*3)*PI*2,sp=.8+2.2*hash(i*5+1),up=1+2.4*hash(i*7+2),ox=(hash(i*11)-.5)*.6,oy=.25+1.5*hash(i*13);
          _v.set(D.ox+ox+cos(an)*sp*age,w.floor(D.ox,D.oz)+oy+up*age-3.2*age*age,D.oz+sin(an)*sp*age);
          _e.set(age*(4+hash(i)*6),age*(3+hash(i+4)*5),age*(5*hash(i+9)));_q.setFromEuler(_e);
          const sz=(1-smooth(.6,1,age))*(.8+.8*hash(i+2));_m.compose(_v,_q,_s.set(sz,sz,sz));D.sc.setMatrixAt(i,_m);
        }
        D.sc.instanceMatrix.needsUpdate=true;
        gl.push(D.ox,gy+1,D.oz,2.6*age+.6,2.6*age+.6,0,0xe2ad4d,.6*(1-age));
      }else D.sc.visible=false;
      return;
    }
    D.sc.visible=false;D.burstT=-1;
    D.g.visible=true;D.g.position.set(D.x,gy,D.z);D.g.rotation.y=-camYaw;
    // the paper turns over when she faces the other way on screen
    const dot=cos((d.facing||0)-camYaw),tgt=dot>=0?1:-1;
    D.sx+=(tgt-D.sx)*min(1,dt*9);D.mesh.scale.x=abs(D.sx)<.06?.06:D.sx;
    const u=D.mat.uniforms;u.uT.value=t;u.uBurn.value=clamp01(d.burn||0);u.uMove.value=d.moving?1:0;
    u.uReveal.value=d.born!=null?clamp01((t-d.born)/.9):1;
    if(d.moving&&t-D.lt>.07){D.lt=t;D.tx[D.ti]=D.x;D.tz[D.ti]=D.z;D.tt[D.ti]=t;D.ti=(D.ti+1)%24}
    for(let i=0;i<24;i++){
      const ag=t-D.tt[i];if(ag<0||ag>1.3)continue;const f=1-ag/1.3;
      sm.push(D.tx[i]+sin(i*3)*.1,w.floor(D.tx[i],D.tz[i])+.16,D.tz[i]+cos(i*2)*.1,.3*f+.1,.18*f+.1,0,0x121012,.5*f);
    }
    sm.push(D.x,gy+.06,D.z,.9,.45,0,0x241c18,.22);
    const rv=u.uReveal.value;
    if(rv<1)for(let q=0;q<(small?4:8);q++){const an=q*2.4,r=1.4*(1-rv);sm.push(D.x+cos(an)*r,gy+.2+hash(q)*1.4,D.z+sin(an)*r,.3,.3,0,0x121012,.7*(1-rv))}
    if((d.burn||0)>.02){
      const n=floor((small?5:10)*d.burn)+2;
      for(let q=0;q<n;q++){
        const ph=fract(t*.9+q*.37),x=D.x+(hash(q*3)-.5)*.8,y=gy+.2+hash(q*5)*1.5+ph*.7;
        gl.push(x,y,D.z+.05,.12,.12,0,0xffd060,.9*(1-ph));sm.push(x,y,D.z+.05,.07,.07,0,0xe2ad4d,.9*(1-ph));
      }
    }
  }
  const shaftColMat=()=>shade(`uniform float uT;varying vec2 vUv;varying vec3 vN,vV;
    void main(){
      float f=abs(dot(normalize(vN),normalize(vV)));
      float y=vUv.y;
      float st=.7+.3*sin(vUv.x*70.+uT*.4)*sin(vUv.x*23.-uT*.3);
      float a=(.07+.28*pow(1.-f,1.6))*(1.-smoothstep(.15,1.,y))*st;
      gl_FragColor=vec4(lin(vec3(1.,.84,.38)),a);`,{uT:{value:0}},{vert:VERT_NV});
  function updateShafts(a,t,w,dt){
    const list=a.shafts;
    const off=s=>{s.col.visible=false;s.pool.m.visible=false;s.ring.hide();s.dim.hide()};
    if(!list||!list.length){for(const s of parts.shafts||[])off(s);return}
    const S=parts.shafts??=[];
    for(let i=0;i<list.length&&i<8;i++){
      const d=list[i],s=S[i]??=(()=>{
        const col=new T.Mesh(new T.CylinderGeometry(1,1,1,small?18:30,1,true).translate(0,.5,0),shaftColMat());col.frustumCulled=false;col.renderOrder=5;root.add(col);
        return {col,pool:gring(flatMat(0xffbe3a,.5,discTex),1),ring:ringPair(0xffc545),dim:ringPair(0x8c7a5a),k:0};
      })();
      const gy=w.floor(d.x,d.z),rad=d.radius||2.5;
      s.k+=((d.on?1:0)-s.k)*min(1,dt*5);const k=s.k;
      if(k>.02){
        s.col.visible=true;s.col.position.set(d.x,gy,d.z);s.col.scale.set(rad,13,rad);s.col.material.uniforms.uT.value=t+i;
        gset(s.pool,w,d.x,d.z,rad,rad);s.pool.m.material.opacity=.5*k*(.92+.08*sin(t*3+i));
        s.ring.set(w,d.x,d.z,rad,.95*k,0xffc545);
        const gl=GL();
        gl.push(d.x,gy+.3,d.z,rad*1.2,rad*.7,0,0xffd47a,.18*k);
        for(let q=0;q<(small?5:10);q++){const ph=fract(t*.12+q/10+hash(q+i)),an=q*2.4+i,rr=rad*.8*hash(q*3+i);gl.push(d.x+cos(an)*rr,gy+.3+ph*5,d.z+sin(an)*rr,.07,.07,0,0xfff2b0,.9*k*smooth(0,.1,ph)*(1-ph))}
      }else{s.col.visible=false;s.pool.m.visible=false;s.ring.hide()}
      if(k<.98)s.dim.set(w,d.x,d.z,rad,.45*(1-k),0x8c7a5a);else s.dim.hide();
    }
    for(let i=list.length;i<S.length;i++)off(S[i]);
  }
  const foldMat=()=>shade(`uniform float uT;varying vec2 vUv;
    void main(){
      float s=(vUv.x-.5)*2.,ad=abs(s),along=vUv.y*34.;
      float core=1.-smoothstep(.2,.3,ad);
      float flank=(1.-smoothstep(.35,1.,ad))*smoothstep(.25,.35,ad);
      float tick=step(fract(along*.5),.06)*(1.-smoothstep(.6,.9,ad));
      float run=.6+.4*sin(along*1.7-uT*3.);
      vec3 col=lin(vec3(.07,.05,.04));
      vec4 o=vec4(lin(vec3(1.,.74,.18)),flank*.95*run);
      o=mix(o,vec4(col,.95),max(core,tick*.85));
      float spark=step(.985,fract(sin(floor(along*3.)*12.9+floor(uT*6.))*43758.5))*(1.-core);
      o=mix(o,vec4(1.,.95,.7,1.),spark*.8);
      gl_FragColor=o;`,{uT:{value:0}});
  let yinTex=null;
  function buildFold(){
    const SEG=34,line=new T.Mesh(new T.PlaneGeometry(1.7,34,1,SEG),foldMat());
    line.frustumCulled=false;line.renderOrder=3;line.visible=false;root.add(line);
    yinTex??=painted(256,256,c=>{
      c.translate(128,128);
      ell(c,0,0,124,124,'#f4e7cc','#1c1715',6);
      c.fillStyle='#1c1715';c.beginPath();c.arc(0,0,114,-PI/2,PI/2);c.arc(0,57,57,PI/2,-PI/2,true);c.arc(0,-57,57,PI/2,-PI/2,false);c.fill();
      ell(c,0,-57,14,14,'#1c1715',null);ell(c,0,57,14,14,'#e2ad4d',null);
      c.strokeStyle='#e2ad4d';c.lineWidth=4;c.beginPath();c.arc(0,0,102,0,PI*2);c.stroke();
      for(let i=0;i<24;i++){const a=i/24*PI*2;c.strokeStyle='#1c1715';c.lineWidth=3;c.beginPath();c.moveTo(cos(a)*112,sin(a)*112);c.lineTo(cos(a)*122,sin(a)*122);c.stroke()}
    });
    const mk=new T.Mesh(new T.CircleGeometry(.95,36).rotateX(-PI/2),flatMat(0xffffff,1,yinTex));mk.renderOrder=3;mk.visible=false;root.add(mk);
    return {line,mk,halo:gring(flatMat(0xe2ad4d,.9),2),key:'',SEG};
  }
  function updateFold(a,t,w){
    const f=a.fold,S=parts.fold;
    if(!f){if(S){S.line.visible=false;S.mk.visible=false;S.halo.m.visible=false}return}
    const F=parts.fold??=buildFold();
    if(f.kind==='line'){
      F.mk.visible=false;F.halo.m.visible=false;F.line.visible=true;
      const key=f.x+','+f.z+','+f.angle;
      if(key!==F.key){
        F.key=key;const p=F.line.geometry.attributes.position,dx=cos(f.angle),dz=sin(f.angle),px=-dz*.85,pz=dx*.85;
        // plane rows run from +y to -y; map row r (top first) onto the line from far end to near end
        for(let r=0;r<=F.SEG;r++){
          const al=(.5-r/F.SEG)*34,cx=f.x+dx*al,cz=f.z+dz*al;
          for(let c=0;c<2;c++){const sg=c?1:-1,x=cx+px*sg,z=cz+pz*sg,o=r*2+c;p.setXYZ(o,x,w.floor(x,z)+.08,z)}
        }
        p.needsUpdate=true;F.line.geometry.computeBoundingSphere();
      }
      F.line.material.uniforms.uT.value=t;
    }else{
      F.line.visible=false;const gy=w.floor(f.x,f.z);
      F.mk.visible=true;F.mk.position.set(f.x,gy+.1,f.z);F.mk.rotation.y=-t*.9;
      gset(F.halo,w,f.x,f.z,1.25+.06*sin(t*3),.2);F.halo.m.material.opacity=.75+.2*sin(t*3);
      GL().push(f.x,gy+.4,f.z,2.2,2.2,0,0xe2ad4d,.25);
    }
  }

  /* ================= 6. walking brush stroke ================= */
  const strokeMat=()=>shade(`uniform float uAt,uShade,uT;varying vec4 vI;
    void main(){
      float idx=vI.x,s=vI.z,ad=abs(s);
      vec3 col;float a;
      if(idx<uAt){
        if(idx<uShade){
          float thin=1.-smoothstep(.08,.2,ad);
          float fl=step(.55,vn(vec2(idx*5.,s*8.)));
          if(thin*(.4+.6*fl)<.1)discard;
          col=lin(vec3(.45,.44,.43))*(.7+.5*fl);a=thin*.65;
        }else{
          float g=fract(idx*.07);
          vec3 a1=lin(vec3(.72,.25,.17)),a2=lin(vec3(.89,.68,.3)),a3=lin(vec3(.31,.62,.49)),a4=lin(vec3(.18,.44,.62));
          float q=g*4.;
          col=q<1.?mix(a1,a2,q):q<2.?mix(a2,a3,q-1.):q<3.?mix(a3,a4,q-2.):mix(a4,a1,q-3.);
          col*=.82+.18*sin(s*30.+vn(vec2(idx*2.,s*5.))*6.);
          col=mix(col,lin(vec3(1.,.82,.3)),smoothstep(.72,.86,ad));
          col=mix(col,lin(vec3(.2,.13,.05)),smoothstep(.93,.99,ad));
          a=(1.-smoothstep(.97,1.,ad))*.95;
        }
      }else{
        float dist=idx-uAt;
        float strong=1.-smoothstep(9.,11.,dist);
        float pul=.8+.2*sin(idx*.9-uT*5.);
        float x0=fract(idx)*.8-.08;
        float across=s*.62;
        float dotm=1.-smoothstep(.1,.13,length(vec2(x0,across)));
        float dotO=1.-smoothstep(.14,.19,length(vec2(x0,across)));
        float p2=fract(idx*.5)*1.6-.96;
        float chev=(1.-smoothstep(.07,.1,abs(p2+abs(across)*.9)))*(1.-smoothstep(.42,.54,abs(across)));
        float chevO=(1.-smoothstep(.12,.16,abs(p2+abs(across)*.9)))*(1.-smoothstep(.48,.6,abs(across)));
        float m=max(dotm,chev*strong),mo=max(dotO,chevO*strong);
        if(mo<.02)discard;
        vec3 gold=lin(vec3(1.,.82,.28))*pul*(.8+.4*strong);
        col=mix(lin(vec3(.07,.1,.16)),gold,m);
        a=mo*mix(.6,.97,strong);
      }
      gl_FragColor=vec4(col,a);`,{uAt:{value:0},uShade:{value:-1},uT:{value:0}},{vert:`attribute vec4 aInfo;varying vec4 vI;void main(){vI=aInfo;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`});
  function buildStrokeGeo(path,w){
    const N=path.length,pos=new Float32Array(N*6),info=new Float32Array(N*8),idx=new Uint16Array((N-1)*6);
    for(let i=0;i<N;i++){
      const pr=path[max(0,i-1)],nt=path[min(N-1,i+1)];let dx=nt.x-pr.x,dz=nt.z-pr.z;const l=hypot(dx,dz)||1;dx/=l;dz/=l;
      for(let k=0;k<2;k++){
        const sd=k?1:-1,x=path[i].x-dz*sd*.62,z=path[i].z+dx*sd*.62,o=i*2+k;
        pos[o*3]=x;pos[o*3+1]=w.floor(x,z)+.1;pos[o*3+2]=z;info[o*4]=i;info[o*4+2]=sd;
      }
      if(i<N-1){const b=i*2;idx.set([b,b+1,b+2,b+1,b+3,b+2],i*6)}
    }
    const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(pos,3));g.setAttribute('aInfo',new T.BufferAttribute(info,4));g.setIndex(new T.BufferAttribute(idx,1));
    return g;
  }
  const _pa={x:0,z:0};
  function pathAt(path,u){
    const i=max(0,min(path.length-2,floor(u))),f=clamp01(u-i),p=path[i],q=path[i+1];
    _pa.x=p.x+(q.x-p.x)*f;_pa.z=p.z+(q.z-p.z)*f;
  }
  function updateStroke(a,t,w,dt){
    const st=a.stroke,S=parts.stroke;
    if(!st||!st.path||st.path.length<3){if(S){S.mesh.visible=false;S.fig.visible=false;S.start.hide()}return}
    const P=parts.stroke??=(()=>{
      const mesh=new T.Mesh(new T.BufferGeometry(),strokeMat());mesh.frustumCulled=false;mesh.renderOrder=4;root.add(mesh);
      shadeTex??=paintShade();
      const fig=new T.Mesh(new T.PlaneGeometry(1.5,1.76).translate(0,.88,0),new T.MeshBasicMaterial({map:shadeTex,transparent:true,depthWrite:false,fog:false,toneMapped:false,side:T.DoubleSide}));
      fig.renderOrder=8;fig.visible=false;root.add(fig);
      return {mesh,path:null,fig,start:ringPair(0xe2ad4d),si:-1};
    })();
    if(P.path!==st.path){P.path=st.path;P.mesh.geometry.dispose();P.mesh.geometry=buildStrokeGeo(st.path,w);P.si=-1}
    P.mesh.visible=true;
    const u=P.mesh.material.uniforms,N=st.path.length;
    u.uAt.value=st.at||0;u.uShade.value=st.shade>=0?st.shade:-1;u.uT.value=t;
    const p0=st.path[0];
    if((st.at||0)===0){
      const gy=w.floor(p0.x,p0.z);P.start.set(w,p0.x,p0.z,1.0+.08*sin(t*4),.9);
      const gl=GL();gl.push(p0.x,gy+1.1,p0.z,.9,2.6,0,0xffd060,.35+.1*sin(t*4));
      for(let q=0;q<5;q++){const ph=fract(t*.6+q/5);gl.push(p0.x+sin(q*2.4)*.4,gy+.2+ph*2.2,p0.z+cos(q*2.4)*.4,.1,.1,0,0xfff2b0,.9*(1-ph))}
    }else P.start.hide();
    if((st.at||0)>0){pathAt(st.path,min(N-1,st.at));GL().push(_pa.x,w.floor(_pa.x,_pa.z)+.2,_pa.z,.5,.5,0,0xffd060,.4)}
    if(st.shade>=0){
      if(P.si<0)P.si=st.shade;
      P.si+=(st.shade-P.si)*min(1,dt*5);
      pathAt(st.path,min(N-1.001,P.si));
      const gy=w.floor(_pa.x,_pa.z);
      P.fig.visible=true;P.fig.position.set(_pa.x,gy+.05+.05*abs(sin(t*4)),_pa.z);faceCam(P.fig);
      P.fig.scale.set(1+.04*sin(t*3),1+.05*sin(t*4.4),1);
      const sm=SM();
      for(let q=0;q<(small?5:9);q++){
        const ph=fract(t*.5+q/9),an=q*2.4;
        sm.push(_pa.x+cos(an)*.5*(.4+ph),gy+.2+ph*1.7,_pa.z+sin(an)*.4*(.4+ph),.5+ph*.6,.5+ph*.6,an,0x1b1a22,.4*(1-ph));
      }
      sm.push(_pa.x,gy+.1,_pa.z,1.6,.7,0,0x0c0a0c,.35);
    }else P.fig.visible=false;
  }

  /* ================= 7. boss mirror medallions ================= */
  const medTex=new Map();
  function medTexture(f){
    let tx=medTex.get(f);
    if(!tx){tx=painted(small?192:256,small?192:256,(c,W)=>rosette(c,W,f,PAL_MED));medTex.set(f,tx)}
    return tx;
  }
  const haloMat=()=>new T.MeshBasicMaterial({map:puffTex,color:0xffc23a,transparent:true,opacity:0,depthWrite:false,fog:false,toneMapped:false});
  function updateImages(a,t,w){
    const list=a.images;
    if(!list||!list.length){hideAll(parts.images);return}
    const S=parts.images??=[],dusk=a.dusk||0;
    const fade=1-smooth(.35,.7,dusk),dim=smooth(.3,.55,dusk)*.5;
    let n=0;
    for(let i=0;i<list.length&&n<8;i++){
      const e=list[i];if(!(e.hp>0))continue;
      const s=S[n]??=(()=>{
        const g=new T.Group();
        const mat=new T.MeshBasicMaterial({map:medTexture(-1),transparent:true,depthWrite:false,fog:false,toneMapped:false,side:T.DoubleSide});
        const disc=new T.Mesh(new T.PlaneGeometry(1.9,1.9),mat);disc.renderOrder=8;
        const ring=new T.Mesh(new T.RingGeometry(.92,.98,48),new T.MeshBasicMaterial({color:0xe2ad4d,transparent:true,opacity:0,depthWrite:false,fog:false,toneMapped:false,side:T.DoubleSide}));ring.renderOrder=8;
        const h1=new T.Mesh(new T.PlaneGeometry(4.6,4.6),haloMat());h1.renderOrder=7;h1.position.z=-.03;
        const h2=new T.Mesh(new T.PlaneGeometry(3.4,3.4),haloMat());h2.renderOrder=7;h2.position.z=-.02;h2.material.blending=T.AdditiveBlending;h2.material.color.setHex(0xfff0b0);
        g.add(h1,h2,disc,ring);root.add(g);return {g,disc,ring,h1,h2,f:-99};
      })();
      const x=X(e.x),z=Z(e.y),gy=e.ground??w.floor(x,z),fl=(e.flaw??-1)|0;
      s.g.visible=true;s.g.position.set(x,gy+3.1+.1*sin(t*1.4+n*1.7),z);faceCam(s.g);
      if(s.f!==fl){s.f=fl;s.disc.material.map=medTexture(fl);s.disc.material.needsUpdate=true}
      s.disc.visible=fade>.01;s.disc.material.opacity=fade;
      s.ring.material.opacity=dim;s.ring.visible=dusk>.3;
      const proof=!!a.proof&&fl===-1&&fade>.01;
      s.h1.visible=s.h2.visible=proof;
      if(proof){const pu=.8+.2*sin(t*3);s.h1.material.opacity=.5*fade*pu;s.h2.material.opacity=.45*fade*pu}
      n++;
    }
    for(let i=n;i<S.length;i++)S[i].g.visible=false;
  }

  let lastT=0;
  function update(a,t,w,warn=()=>{},dt,yaw=0){
    if(dt===undefined)dt=max(0,min(.1,t-lastT));
    lastT=t;camYaw=yaw;
    if(glow)glow.n=0;if(dull)dull.n=0;
    updateInk(a,t,w,dt);
    updateLamps(a,t,w,dt);
    updateMirrors(a,t,w,dt);
    updateRays(a,t,w);
    updateMouths(a,t,w,warn,dt);
    updateMurals(a,t,w);
    updateGaps(a,t,w);
    updatePots(a,t,w,warn);
    updateBrush(a,t,w,warn);
    updateDouble(a,t,w,dt);
    updateShafts(a,t,w,dt);
    updateFold(a,t,w);
    updateStroke(a,t,w,dt);
    updateImages(a,t,w);
    if(glow)glow.flush();if(dull)dull.flush();
  }
  return {root,update};
}
