import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// Props and effects for the Liangzhou battle: bell ripples, sand wind and windbreaks, wind eyes,
// dyer's vats, shimmering ghosts, market stalls and the camel-bell chimes. Every part is built
// the first time its field shows up in the battle object, so other battles pay nothing.
const {PI,sin,cos,hypot,min,max,abs,floor,ceil,sqrt,pow}=Math;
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
const hexOf=v=>typeof v==='number'?v:new T.Color(v).getHex();
function painted(w,h,draw,srgb=true){
  const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;
  draw(canvas.getContext('2d'),w,h);
  const map=new T.CanvasTexture(canvas);if(srgb)map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;return map;
}
const seeded=n=>()=>(n=(n*16807)%2147483647)/2147483647;
const hash=n=>{const s=sin(n*127.1+311.7)*43758.5453;return s-floor(s)};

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

export function liangArt(small){
  const root=new T.Group();root.name='liang-art';
  const parts={};
  const standard=(color,extra={})=>new T.MeshStandardMaterial({color,roughness:.85,...extra});
  const shadowed=m=>{if(!small)m.castShadow=true;m.receiveShadow=true;return m};

  /* ---- shared soft-puff pools ---- */
  const puffTex=painted(128,128,c=>{
    const g=c.createRadialGradient(64,64,0,64,64,64);
    g.addColorStop(0,'rgba(255,255,255,1)');g.addColorStop(.25,'rgba(255,255,255,.55)');g.addColorStop(.6,'rgba(255,255,255,.15)');g.addColorStop(1,'rgba(255,255,255,0)');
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
  const GL=()=>glow??=makePool(small?500:1100,true,6);
  const SM=()=>dull??=makePool(small?420:900,false,5);

  /* ---- 1. bell ripples ---- */
  const GOLD=0xffcf5a;
  const rippleMat=()=>new T.ShaderMaterial({
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide,fog:false,polygonOffset:true,polygonOffsetFactor:-4,polygonOffsetUnits:-4,
    uniforms:{uAge:{value:0}},
    vertexShader:'varying vec2 vP;void main(){vP=position.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`uniform float uAge;varying vec2 vP;
      void main(){float d=length(vP),a=0.;
        for(int k=0;k<3;k++){
          float ag=uAge-.17*float(k),u=clamp(ag/1.8,0.,1.);
          float r=4.3*(1.-pow(1.-u,2.2)),w=.15+.1*u;
          float ring=exp(-pow((d-r)/w,2.))+.22*exp(-pow((d-r)/(w*3.),2.));
          a+=ring*pow(1.-u,1.1)*step(0.,ag);
        }
        a+=.35*exp(-d*d*.7)*clamp(1.-uAge/.5,0.,1.);
        gl_FragColor=vec4(vec3(1.,.74,.28)*(.95+.4*a),clamp(a,0.,1.));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`});
  function updateRipples(a,t,w){
    const list=a.ripples;
    const set=parts.ripples;
    if(!list||!list.length){if(set)for(const s of set)s.mesh.visible=false;return}
    const S=parts.ripples??=[];
    for(const s of S)s.live=false;
    for(let i=0;i<list.length&&i<10;i++){
      const r=list[i],age=t-r.from;
      if(age<0||age>2.3)continue;
      let s=null;
      for(const o of S)if(o.live===false&&o.x===r.x&&o.z===r.z&&o.from===r.from){s=o;break}
      if(!s){
        for(const o of S)if(!o.live&&!o.mesh.visible){s=o;break}
        if(!s){
          const geo=new T.PlaneGeometry(11,11,small?10:16,small?10:16).rotateX(-PI/2);
          s={mesh:new T.Mesh(geo,rippleMat()),geo};s.mesh.frustumCulled=false;s.mesh.renderOrder=4;root.add(s.mesh);S.push(s);
        }
        s.x=r.x;s.z=r.z;s.from=r.from;
        const gy=w.floor(r.x,r.z);fit(s.geo,w,r.x,r.z,.1);s.mesh.position.set(r.x,gy,r.z);
      }
      s.live=true;s.mesh.visible=true;s.mesh.material.uniforms.uAge.value=age;
      // a thin gold pillar of light, so it can be spotted across the field, and grains thrown up
      const gl=GL(),sm=SM(),gy=s.mesh.position.y;
      const beam=clamp01(1-age/.9);
      gl.push(r.x,gy+2.4,r.z,.8+.8*age,5.2,0,GOLD,.55*beam,0*1);
      gl.push(r.x,gy+.25,r.z,3.2*(1-beam*.4),3.2*(1-beam*.4),0,0xffe6a0,.45*beam);
      const n=small?7:14;
      for(let k=0;k<n;k++){
        const ang=k*2.4+hash(k)*3,sp=.9+1.6*hash(k+9),v=2.6+2.2*hash(k+31),ag=age*(1+hash(k+3)*.2);
        if(ag>1.4)continue;
        const hh=v*ag-4.9*ag*ag;if(hh<0)continue;
        sm.push(r.x+cos(ang)*sp*ag,gy+.2+hh,r.z+sin(ang)*sp*ag,.14,.14,0,0xe8c88c,.9*(1-ag/1.4));
        if(k%2===0)gl.push(r.x+cos(ang)*sp*ag,gy+.2+hh,r.z+sin(ang)*sp*ag,.1,.1,0,GOLD,.9*(1-ag/1.4));
      }
    }
    for(const s of S)if(!s.live)s.mesh.visible=false;
  }

  /* ---- 2. sand wind ---- */
  const ws={k:0,built:false,lines:null,seed:null};
  const NS=small?110:260,NSH=small?16:34,NGR=small?30:70,SPAN=54;
  function buildWind(){
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.BufferAttribute(new Float32Array(NS*6),3).setUsage(T.DynamicDrawUsage));
    geo.setAttribute('color',new T.BufferAttribute(new Float32Array(NS*8),4).setUsage(T.DynamicDrawUsage));
    const mat=new T.LineBasicMaterial({vertexColors:true,transparent:true,depthWrite:false,fog:false,toneMapped:false});
    const lines=new T.LineSegments(geo,mat);lines.frustumCulled=false;lines.renderOrder=6;root.add(lines);
    ws.lines=lines;ws.built=true;
  }
  let wdx=0,wdz=1;
  function updateWind(a,t,w,dt){
    const wd=a.wind,h=a.hero;
    const target=!wd||!h?0:wd.phase==='blow'?1:wd.phase==='warn'?.38:0;
    if(!ws.built&&target===0)return;
    ws.k+=(target-ws.k)*min(1,dt*(target>ws.k?1.3:.9));
    if(!ws.built)buildWind();
    const k=ws.k;
    if(k<.012||!h){ws.lines.visible=false;return}
    if(wd){const l=hypot(wd.x,wd.z);if(l>1e-4){wdx=wd.x/l;wdz=wd.z/l}}
    const hx=X(h.x),hz=Z(h.y),gy=w.floor(hx,hz),px=-wdz,pz=wdx;
    ws.lines.visible=true;
    const P=ws.lines.geometry.attributes.position,C=ws.lines.geometry.attributes.color;
    const n=max(2,floor(NS*(.12+.88*min(1,k*1.15))));
    const speed=6+26*k;
    for(let i=0;i<n;i++){
      const s1=hash(i*1.7),s2=hash(i*3.1+5),s3=hash(i*5.3+11),s4=hash(i*7.9+2);
      const u=fract(s1+t*speed*(.7+.6*s4)/SPAN),along=(u-.5)*SPAN,lat=(s2-.5)*50;
      const y=gy+.08+s3*s3*(1.2+1.8*k),len=(1.3+s4*3.6)*(.5+k);
      const x0=hx+wdx*along+px*lat,z0=hz+wdz*along+pz*lat;
      P.setXYZ(i*2,x0,y,z0);P.setXYZ(i*2+1,x0-wdx*len,y,z0-wdz*len);
      const edge=smooth(0,.12,u)*smooth(1,.88,u),near=smooth(2,9,hypot(along,lat)),al=(.3+.5*k)*edge*(.4+.6*near);
      C.setXYZW(i*2,.93,.78,.55,al);C.setXYZW(i*2+1,.93,.78,.55,0);
    }
    P.needsUpdate=C.needsUpdate=true;ws.lines.geometry.setDrawRange(0,n*2);
    const sm=SM();
    // flying grains and low dust sheets, kept clear of the player's own 8 m
    for(let i=0;i<NGR*k;i++){
      const s1=hash(i*2.3+1),s2=hash(i*4.7+3),s3=hash(i*6.1+7),u=fract(s1+t*(10+30*k)*(.6+.8*s3)/SPAN);
      const along=(u-.5)*SPAN,lat=(s2-.5)*46,x0=hx+wdx*along+px*lat,z0=hz+wdz*along+pz*lat;
      sm.push(x0,gy+.15+s3*s3*2.4,z0,.09+.08*s1,.09+.08*s1,0,0xdcb682,(.5+.3*k)*smooth(0,.1,u)*smooth(1,.9,u)*smooth(3,8,hypot(along,lat)));
    }
    for(let i=0;i<NSH;i++){
      const s1=hash(i*9.1+4),s2=hash(i*3.9+8),s3=hash(i*1.3+2),u=fract(s1+t*(2.5+7*k)/SPAN),along=(u-.5)*SPAN,lat=(s2-.5)*48;
      const d=hypot(along,lat),sz=6+7*s3;
      sm.push(hx+wdx*along+px*lat,gy+.7+s3*2.2,hz+wdz*along+pz*lat,sz*1.9,sz,0,(i%2?0xefd8b0:0x9a7448),.4*k*smooth(0,.12,u)*smooth(1,.88,u)*smooth(7,15,d));
    }
    // the air goes dim on the side the wind comes from
    for(let i=0;i<3;i++){
      const o=(i-1)*18;
      sm.push(hx-wdx*30+px*o,gy+6,hz-wdz*30+pz*o,34,20,0,0x6b4a2e,.1*k);
    }
  }

  /* ---- 3. windbreak walls ---- */
  let wallGeo=null;
  const wallMat=()=>wallMat.m??=standard(0xffffff,{vertexColors:true,roughness:.97});
  function wallGeometry(){
    if(wallGeo)return wallGeo;
    const r=seeded(17),list=[],N=8,cw=3/N,hs=[1.25,1.7,1.9,1.55,1.9,1.4,1.1,.85];
    const cols=[0xb09468,0xa28860];
    for(let y=0,li=0;y<1.9;y+=.3,li++){
      let i=0;
      while(i<N){
        if(hs[i]<=y+.01){i++;continue}
        let j=i;while(j+1<N&&hs[j+1]>y+.01)j++;
        const x0=-1.5+cw*i,x1=-1.5+cw*(j+1),top=min(.3,hs[i]-y);
        list.push(bake(CUBE,cols[li%2],(x0+x1)/2,y+.15,(r()-.5)*.03,x1-x0,.29,.6+(r()-.5)*.04,0,(r()-.5)*.02,0));
        i=j+1;
      }
    }
    // broken-off rubble at the foot and a few straw ends in the layers
    for(let i=0;i<9;i++)list.push(bake(CUBE,i%2?0x8a6e4c:0x7a6444,(r()-.5)*3.6,.12,(r()>.5?1:-1)*(.45+r()*.4),.25+r()*.3,.2+r()*.15,.25+r()*.3,r(),r()*3,r()));
    for(let i=0;i<14;i++)list.push(bake(CUBE,0xd4b676,(r()-.5)*2.8,.3+r()*1.3,.31,.2+r()*.3,.02,.02,0,0,(r()-.5)));
    wallGeo=merge(list);
    return wallGeo;
  }
  function updateShelters(a,t,w,dt){
    const list=a.shelters;
    if(!list||!list.length){for(const s of parts.shelters||[]){s.wall.visible=s.ring.visible=s.fill.visible=false}return}
    const S=parts.shelters??=[],blowing=a.wind&&(a.wind.phase==='warn'||a.wind.phase==='blow');
    for(let i=0;i<list.length&&i<8;i++){
      const d=list[i];
      const s=S[i]??=(()=>{
        const wall=shadowed(new T.Mesh(wallGeometry(),wallMat()));root.add(wall);
        const mat=c=>new T.MeshBasicMaterial({color:c,transparent:true,depthWrite:false,fog:false,toneMapped:false,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-3,polygonOffsetUnits:-3});
        const ring=new T.Mesh(new T.BufferGeometry(),mat(0x7ff0ff)),fill=new T.Mesh(new T.BufferGeometry(),mat(0x4fd6ee));
        ring.frustumCulled=fill.frustumCulled=false;ring.renderOrder=4;fill.renderOrder=3;root.add(ring,fill);
        return {wall,ring,fill,r:NaN,x:NaN,z:NaN,k:0};
      })();
      const rad=d.radius||2.5;
      s.wall.visible=true;s.wall.position.set(d.x,w.floor(d.x,d.z-1.1)-.02,d.z-1.1);
      if(s.r!==rad||s.x!==d.x||s.z!==d.z){
        s.r=rad;s.x=d.x;s.z=d.z;
        s.ring.geometry.dispose();s.fill.geometry.dispose();
        s.ring.geometry=new T.RingGeometry(rad*.9,rad,32,1,0,PI).rotateX(PI/2);
        s.fill.geometry=new T.RingGeometry(0,rad*.9,32,3,0,PI).rotateX(PI/2);
        fit(s.ring.geometry,w,d.x,d.z,.1);fit(s.fill.geometry,w,d.x,d.z,.09);
        s.ring.position.set(d.x,w.floor(d.x,d.z),d.z);s.fill.position.copy(s.ring.position);
      }
      s.k+=((blowing?1:0)-s.k)*min(1,dt*4);
      const on=s.k>.02;
      s.ring.visible=s.fill.visible=on;
      if(on){s.ring.material.opacity=s.k*(.75+.25*sin(t*4));s.fill.material.opacity=s.k*(.13+.05*sin(t*4+1))}
    }
    for(let i=list.length;i<S.length;i++)S[i].wall.visible=S[i].ring.visible=S[i].fill.visible=false;
  }

  /* ---- 4. wind eyes ---- */
  const funnelMat=(speed,seed,alpha)=>new T.ShaderMaterial({
    transparent:true,depthWrite:false,side:T.DoubleSide,fog:false,uniforms:{uT:{value:0},uThin:{value:1}},
    vertexShader:'varying vec2 vUv;varying vec3 vN,vV;void main(){vUv=uv;vec4 m=modelViewMatrix*vec4(position,1.);vN=normalMatrix*normal;vV=-m.xyz;gl_Position=projectionMatrix*m;}',
    fragmentShader:`uniform float uT,uThin;varying vec2 vUv;varying vec3 vN,vV;
      float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
      float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
      void main(){
        float y=vUv.y,a=vUv.x*6.2832;
        float sw=a*3.+y*7.*${speed.toFixed(1)}-uT*${(2.2).toFixed(1)}*${speed.toFixed(1)};
        float s=n(vec2(sw*1.3,y*9.+${seed.toFixed(1)}))*.65+n(vec2(sw*3.1,y*21.-uT*.6))*.35;
        float streak=smoothstep(.38,.8,s);
        float f=pow(1.-abs(dot(normalize(vN),normalize(vV))),1.2);
        float dens=(.62+.38*streak)*(.75+.25*f)*uThin;
        float fade=smoothstep(0.,.06,y)*(1.-smoothstep(.86,1.,y));
        vec3 col=mix(vec3(.5,.34,.18),vec3(.86,.66,.4),streak);
        gl_FragColor=vec4(col,min(1.,dens*fade*${alpha.toFixed(2)}));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`});
  let pillarGeo=null;
  function pillarGeos(){
    if(pillarGeo)return pillarGeo;
    const r=seeded(23),whole=[],broken=[],D=0x2c2b30,D2=0x3a383d;
    whole.push(bake(new T.CylinderGeometry(.5,.66,3.1,8),D,0,1.55,0),bake(new T.CylinderGeometry(.66,.7,.3,8),D2,0,.15,0),bake(new T.CylinderGeometry(.62,.55,.28,8),D2,0,3.25,0));
    for(let i=0;i<9;i++){const y=.4+r()*2.5,a=r()*PI*2;whole.push(bake(CUBE,0x121115,cos(a)*.56*(1-y*.04),y,sin(a)*.56*(1-y*.04),.05,.28+r()*.3,.05,0,-a,(r()-.5)*.8))}
    broken.push(bake(new T.CylinderGeometry(.5,.68,1.1,8),D,0,.55,0),bake(new T.CylinderGeometry(.66,.7,.3,8),D2,0,.15,0));
    for(let i=0;i<5;i++){const a=i/5*PI*2;broken.push(bake(new T.ConeGeometry(.17,.5,4),D,cos(a)*.34,1.2+r()*.1,sin(a)*.34,1,1,1,0,a,(r()-.5)*.4))}
    broken.push(bake(new T.CylinderGeometry(.46,.5,1.3,8),D,1.5,.45,.55,1,1,1,0,0,PI/2-.15),bake(new T.CylinderGeometry(.4,.45,.7,8),D2,-1.3,.35,-.8,1,1,1,.2,0,1.3));
    for(let i=0;i<7;i++)broken.push(bake(CUBE,D2,(r()-.5)*3,.12,(r()-.5)*3,.2+r()*.25,.2,.2+r()*.2,r(),r()*3,r()));
    pillarGeo={whole:merge(whole),broken:merge(broken)};
    return pillarGeo;
  }
  const amber=new T.MeshBasicMaterial({color:0xffa42e,toneMapped:false,fog:false});
  function buildVortex(){
    const g=new T.Group(),G=pillarGeos(),pm=standard(0xffffff,{vertexColors:true,roughness:.9});
    const whole=new T.Group(),brk=new T.Group();
    whole.add(shadowed(new T.Mesh(G.whole,pm)));
    for(const side of [1,-1]){
      const slit=new T.Mesh(new T.BoxGeometry(.09,.9,.04),amber);slit.position.set(0,1.9,side*.545);whole.add(slit);
    }
    brk.add(shadowed(new T.Mesh(G.broken,pm)));
    const seg=small?14:24,outer=new T.Mesh(new T.CylinderGeometry(2.25,.7,6.4,seg,small?5:9,true).translate(0,3.2,0),funnelMat(1,3,1.15));
    const inner=new T.Mesh(new T.CylinderGeometry(1.5,.55,6.0,seg,small?5:9,true).translate(0,3.0,0),funnelMat(1.6,9,.95));
    inner.rotation.y=1.3;
    outer.renderOrder=inner.renderOrder=5;outer.frustumCulled=inner.frustumCulled=false;
    g.add(whole,brk,outer,inner);root.add(g);
    return {g,whole,brk,outer,inner,k:1};
  }
  function updateVortices(a,t,w,dt){
    const list=a.vortices;
    if(!list||!list.length){for(const v of parts.vortices||[])v.g.visible=false;return}
    const S=parts.vortices??=[];
    for(let i=0;i<list.length&&i<4;i++){
      const e=list[i],v=S[i]??=buildVortex(),x=X(e.x),z=Z(e.y),gy=e.ground??w.floor(x,z);
      const alive=e.hp>0,f=alive?clamp01(e.hp/(e.maxHp||1)):0;
      v.g.visible=true;v.g.position.set(x,gy,z);
      v.whole.visible=alive;v.brk.visible=!alive;
      v.k+=(f-v.k)*min(1,dt*3);
      const k=v.k,on=k>.02;
      v.outer.visible=v.inner.visible=on;
      if(on){
        const sc=.45+.55*k;
        v.outer.scale.set(sc,1,sc);v.inner.scale.set(sc*.95,1,sc*.95);
        v.outer.material.uniforms.uT.value=v.inner.material.uniforms.uT.value=t+i*3;
        v.outer.material.uniforms.uThin.value=.35+.65*k;v.inner.material.uniforms.uThin.value=.3+.7*k;
        v.outer.rotation.y=t*.9+i;v.inner.rotation.y=-t*1.3;
        // grains circling the funnel
        const sm=SM(),n=small?8:16;
        for(let q=0;q<n;q++){
          const hh=fract(t*.25+q/n)*5.8,ang=t*(2.6-hh*.2)+q*2.4+i,rr=(.8+hh*.23)*sc*1.25;
          sm.push(x+cos(ang)*rr,gy+.3+hh,z+sin(ang)*rr,.2,.2,0,0xe0bb84,.55*k);
        }
        sm.push(x,gy+.3,z,5.2*sc,2.6*sc,0,0xcaa06a,.32*k);
      }
      if(alive){
        const pulse=.75+.25*sin(t*3.2+i*2);
        amber.color.setHex(0xffa42e);
        GL().push(x,gy+1.9,z+.0,1.3,1.8,0,0xff9a24,.38*pulse*(.5+.5*k));
      }
    }
    for(let i=list.length;i<S.length;i++)S[i].g.visible=false;
  }

  /* ---- 5. dyer's vats ---- */
  const splat=painted(128,128,(c,W,H)=>{
    const r=seeded(7);c.fillStyle='#fff';
    c.beginPath();
    for(let i=0;i<=36;i++){const a=i/36*PI*2,rad=50+14*sin(a*5+1)+9*sin(a*9)+r()*6;c.lineTo(64+cos(a)*rad,64+sin(a)*rad)}
    c.closePath();c.fill();
    for(let i=0;i<26;i++){const a=r()*PI*2,d=48+r()*12;c.beginPath();c.arc(64+cos(a)*d,64+sin(a)*d,2+r()*5,0,7);c.fill()}
    c.globalCompositeOperation='destination-out';
    for(let i=0;i<12;i++){c.beginPath();c.arc(30+r()*68,30+r()*68,2+r()*5,0,7);c.fill()}
  });
  let vatGeo=null;
  function vatGeos(){
    if(vatGeo)return vatGeo;
    const tub=[],rack=[],stave=0x7b5233,stave2=0x6a4429;
    tub.push(bake(new T.CylinderGeometry(.8,.68,1,18,1,true),stave,0,.5,0),bake(new T.CylinderGeometry(.68,.68,.06,18),stave2,0,.03,0));
    for(const y of [.18,.52,.86])tub.push(bake(new T.TorusGeometry(y>.8?.79:.73-(.5-y)*.1,.03,5,20).rotateX(PI/2),0x2c2b2e,0,y,0));
    tub.push(bake(new T.TorusGeometry(.79,.045,5,20).rotateX(PI/2),0x8a6240,0,1.0,0));
    // inner wall, so the open tub is not hollow from above
    tub.push(bake(new T.CylinderGeometry(.74,.62,.94,18,1,true),0x4a301c,0,.5,0));
    for(const x of [-.95,.95])rack.push(rodBake([x,0,0],[x,2.1,0],.055,.045,0x5a3b24));
    rack.push(rodBake([-1.0,2.05,0],[1.0,2.05,0],.04,.04,0x5a3b24));
    vatGeo={tub:merge(tub),rack:merge(rack)};
    return vatGeo;
  }
  const clothGeo=new T.PlaneGeometry(.62,1.5,2,5).translate(0,-.75,0);
  {
    const p=clothGeo.attributes.position;
    for(let i=0;i<p.count;i++)p.setZ(i,.07*sin(p.getY(i)*5+p.getX(i)*6));
  }
  function buildVat(){
    const g=new T.Group(),G=vatGeos(),wood=standard(0xffffff,{vertexColors:true,roughness:.8,side:T.DoubleSide});
    const pivot=new T.Group(),tubG=new T.Group();pivot.position.set(.8,0,0);tubG.position.set(-.8,0,0);pivot.add(tubG);g.add(pivot);
    tubG.add(shadowed(new T.Mesh(G.tub,wood)));
    const liquid=new T.Mesh(new T.CircleGeometry(.74,18).rotateX(-PI/2),new T.MeshStandardMaterial({color:0xffffff,emissive:0xffffff,emissiveIntensity:.35,roughness:.25,metalness:0}));
    liquid.position.y=.9;tubG.add(liquid);
    const rack=new T.Group();rack.position.set(0,0,-1.25);rack.add(shadowed(new T.Mesh(G.rack,wood)));g.add(rack);
    const cloths=[];
    for(let i=0;i<3;i++){
      const m=new T.Mesh(clothGeo,new T.MeshStandardMaterial({color:0xffffff,side:T.DoubleSide,roughness:.9}));
      m.position.set(-.65+i*.65,2.0,0);m.rotation.y=(i-1)*.08;m.castShadow=!small;rack.add(m);cloths.push(m);
    }
    const stain=new T.Mesh(new T.PlaneGeometry(6.4,6.4,8,8).rotateX(-PI/2),new T.MeshBasicMaterial({map:splat,color:0xffffff,transparent:true,depthWrite:false,fog:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2}));
    stain.renderOrder=2;stain.visible=false;root.add(stain);
    root.add(g);
    return {g,pivot,liquid,cloths,stain,k:0,spiltAt:-1,color:-1};
  }
  function updateVats(a,t,w,dt){
    const list=a.vats;
    if(!list||!list.length){for(const v of parts.vats||[]){v.g.visible=false;v.stain.visible=false}return}
    const S=parts.vats??=[];
    for(let i=0;i<list.length&&i<8;i++){
      const d=list[i],v=S[i]??=buildVat(),gy=w.floor(d.x,d.z),col=hexOf(d.color);
      v.g.visible=true;v.g.position.set(d.x,gy,d.z);
      if(v.color!==col){
        v.color=col;
        v.liquid.material.color.setHex(col);v.liquid.material.emissive.setHex(col);
        v.cloths[0].material.color.setHex(col);v.cloths[1].material.color.setHex(mixHex(col,0xf4ead6,.5));v.cloths[2].material.color.setHex(mixHex(col,0x1d3a55,.45));
        v.stain.material.color.setHex(col);
      }
      const tipped=t<(d.ready||0);
      v.k+=((tipped?1:0)-v.k)*min(1,dt*(tipped?9:4));
      v.pivot.rotation.z=-1.42*v.k;v.pivot.position.y=0;
      v.liquid.visible=v.k<.35;
      v.liquid.material.emissiveIntensity=.3+.08*sin(t*2.2+i);
      for(let c=0;c<3;c++){v.cloths[c].rotation.z=.05*sin(t*1.6+c*1.9+i);v.cloths[c].rotation.x=.04*sin(t*1.2+c)}
      if(!tipped){
        const sm=SM();
        for(let q=0;q<(small?3:5);q++){const ph=fract(t*.3+q/5+i*.2);sm.push(d.x+sin(q*3+i)*.3,gy+1.05+ph*1.6,d.z+cos(q*2)*.3,.4+ph*.7,.4+ph*.7,q,0xf2e9dc,.2*(1-ph)*smooth(0,.15,ph))}
      }
      // the spill: a burst of droplets and a stain of colour on the sand
      const age=t-(d.spilt??-99);
      if(age>=0&&age<7){
        if(v.spiltAt!==d.spilt){
          v.spiltAt=d.spilt;
          const gp=v.stain.geometry;fit(gp,w,d.x,d.z,.07);
          v.stain.position.set(d.x,gy,d.z);v.stain.rotation.y=hash(d.spilt*3)*6.28;
        }
        v.stain.visible=true;
        v.stain.material.opacity=.9*smooth(0,.25,age)*(1-smooth(2.5,7,age));
        if(age<1.6){
          const sm=SM(),n=small?14:28;
          for(let q=0;q<n;q++){
            const ang=q*2.4+hash(q+d.spilt)*2,sp=2+4*hash(q*1.3),vy=3+4*hash(q*2.1),ag=age*(.9+hash(q)*.3);
            const hh=vy*ag-6*ag*ag;if(hh<-.1)continue;
            const r=sp*ag*.8;
            sm.push(d.x+cos(ang)*r,gy+.5+hh,d.z+sin(ang)*r,.22+.2*hash(q+4),.22+.2*hash(q+4),0,col,.85*(1-age/1.6));
          }
          sm.push(d.x,gy+.8+age*1.4,d.z,2.6+age*3,1.8+age*2,0,col,.55*(1-age/1.6));
        }
      }else v.stain.visible=false;
    }
    for(let i=list.length;i<S.length;i++){S[i].g.visible=false;S[i].stain.visible=false}
  }

  /* ---- 6. ghosts: heat haze, or dyed ---- */
  const ghostGeo=(()=>{
    const g=new T.CapsuleGeometry(.52,.9,5,14).translate(0,.95,0);
    return g;
  })();
  const ghostVert=`attribute vec4 aTint;varying vec3 vN,vV;varying float vY,vA;varying vec4 vTint;
    void main(){vec4 m=modelViewMatrix*instanceMatrix*vec4(position,1.);vN=normalize(normalMatrix*mat3(instanceMatrix)*normal);vV=-m.xyz;vY=position.y;vA=atan(position.x,position.z);vTint=aTint;gl_Position=projectionMatrix*m;}`;
  const GMAX=12;
  function buildGhosts(){
    const tint=()=>new T.InstancedBufferAttribute(new Float32Array(GMAX*4),4).setUsage(T.DynamicDrawUsage);
    const hz=new T.InstancedMesh(ghostGeo.clone(),new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,fog:false,uniforms:{uT:{value:0}},vertexShader:ghostVert,
      fragmentShader:`uniform float uT;varying vec3 vN,vV;varying float vY,vA;varying vec4 vTint;
        void main(){float f=pow(1.-abs(dot(normalize(vN),normalize(vV))),1.7);
          float band=.5+.5*sin(vY*10.-uT*2.6+vA*2.);float band2=.5+.5*sin(vY*23.+uT*3.1-vA*3.);
          float a=(.035+.26*pow(f,1.6))*(.4+.6*band)*(.7+.3*band2)*vTint.a;
          gl_FragColor=vec4(vec3(.78,.92,1.)*(.7+f),a);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`}),GMAX);
    const dy=new T.InstancedMesh(ghostGeo.clone(),new T.ShaderMaterial({transparent:true,depthWrite:false,fog:false,uniforms:{uT:{value:0}},vertexShader:ghostVert,
      fragmentShader:`uniform float uT;varying vec3 vN,vV;varying float vY,vA;varying vec4 vTint;
        float h(float n){return fract(sin(n*127.1)*43758.5453);}
        void main(){
          float f=pow(1.-abs(dot(normalize(vN),normalize(vV))),1.4);
          float cu=(vA+3.1416)*2.4,cell=floor(cu),fx=abs(fract(cu)-.5)*2.;
          float yy=(1.9-vY)/1.9,len=(.3+.7*h(cell))*(.25+.95*vTint.a)+.04*sin(uT*3.+cell);
          float wd=.45+.35*h(cell+7.)-yy*.25;
          float drip=smoothstep(len,len-.06,yy)*smoothstep(wd,wd-.2,fx);
          float sp=smoothstep(.5,.72,sin(vA*6.+vY*2.7)*sin(vY*8.5+vA*2.3+1.)+.15*h(cell));
          float a=max(drip,sp*.85)*.9+f*.25*vTint.a;
          a*=.45+.55*vTint.a;
          if(a<.06)discard;
          gl_FragColor=vec4(vTint.rgb*(.82+.35*f),min(.9,a));
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`}),GMAX);
    for(const m of [hz,dy]){
      m.geometry.setAttribute('aTint',tint());m.frustumCulled=false;m.count=0;m.renderOrder=5;
      m.instanceMatrix.setUsage(T.DynamicDrawUsage);root.add(m);
    }
    return {hz,dy};
  }
  const gm=new T.Matrix4();
  function updateGhosts(a,t,w,warn){
    const list=a.ghosts;
    const G=parts.ghosts;
    if(!list||!list.length){if(G)G.hz.count=G.dy.count=0;return}
    const P=parts.ghosts??=buildGhosts();
    let nh=0,nd=0;
    P.hz.material.uniforms.uT.value=P.dy.material.uniforms.uT.value=t;
    const hT=P.hz.geometry.attributes.aTint,dT=P.dy.geometry.attributes.aTint;
    for(let i=0;i<list.length;i++){
      const e=list[i];
      if(!(e.hp>0))continue;
      const x=X(e.x),z=Z(e.y),gy=e.ground??w.floor(x,z),stained=e.stain>t;
      const pul=1+.03*sin(t*5+i);
      if(!stained){
        if(nh>=GMAX)continue;
        gm.makeScale(1.12*pul,1.12*pul,1.12*pul);gm.setPosition(x,gy,z);P.hz.setMatrixAt(nh,gm);
        hT.setXYZW(nh,1,1,1,.8+.2*sin(t*3.3+i*2));nh++;
        // a faint swirl of haze around the body
        const gl=GL(),n=small?3:6;
        for(let q=0;q<n;q++){
          const ph=fract(t*.45+q/n+i*.13),ang=t*2.1+q*2.1+i,rr=.62+.12*sin(ph*6);
          gl.push(x+cos(ang)*rr,gy+.1+ph*1.9,z+sin(ang)*rr,.34,.34,0,0xcfe8ff,.22*sin(ph*PI));
        }
      }else{
        if(nd>=GMAX)continue;
        const left=clamp01((e.stain-t)/13),col=hexOf(e.dye);
        gm.makeScale(1.1,1.08,1.1);gm.setPosition(x,gy,z);P.dy.setMatrixAt(nd,gm);
        _c.setHex(col);dT.setXYZW(nd,_c.r,_c.g,_c.b,left);nd++;
        const sm=SM(),n=small?4:8;
        for(let q=0;q<n;q++){
          const ph=fract(t*.8+q/n+hash(i*5+q)),ang=q*2.4+i;
          sm.push(x+cos(ang)*.5,gy+1.9-ph*1.8,z+sin(ang)*.5,.1,.16,0,col,.85*left*(1-ph*.3));
        }
        warn(x,gy,z,.5+3*left,col);warn(x,gy,z,.5+3*left-.12,col);
      }
    }
    P.hz.count=nh;P.dy.count=nd;
    P.hz.instanceMatrix.needsUpdate=P.dy.instanceMatrix.needsUpdate=true;
    hT.needsUpdate=dT.needsUpdate=true;
    P.hz.visible=nh>0;P.dy.visible=nd>0;
  }

  /* ---- 7. market stalls ---- */
  const awningTex=n=>painted(256,128,(c,W,H)=>{
    const r=seeded(60+n);
    for(let i=0;i<8;i++){c.fillStyle=i%2?'#efe3c4':'#a62f22';c.fillRect(i*W/8,0,W/8,H)}
    c.fillStyle='#00000012';for(let y=0;y<H;y+=3)c.fillRect(0,y,W,1);
    if(n>0){
      const g=c.createLinearGradient(0,0,0,H);g.addColorStop(0,'#0d090566');g.addColorStop(1,n>1?'#0d0905dd':'#0d090599');c.fillStyle=g;c.fillRect(0,0,W,H);
      for(let i=0;i<(n>1?18:6);i++){c.fillStyle='#16100a'+(n>1?'dd':'88');c.beginPath();c.ellipse(r()*W,r()*H,10+r()*26,6+r()*14,r()*3,0,7);c.fill()}
    }
    c.globalCompositeOperation='destination-out';
    for(let x=0;x<W;x+=32){c.beginPath();c.moveTo(x,H);c.lineTo(x+16,H-16);c.lineTo(x+32,H);c.fill()}
    if(n>0){for(let i=0;i<(n>1?9:3);i++){c.beginPath();c.ellipse(r()*W,10+r()*(H-30),8+r()*(n>1?30:12),6+r()*(n>1?18:8),r()*3,0,7);c.fill()}}
  });
  let stallGeo=null;
  function stallGeos(){
    if(stallGeo)return stallGeo;
    const back=[],front=[],fix=[],W=0x7a5334;
    for(const x of [-1.4,1.4]){back.push(rodBake([x,0,-.8],[x,2.6,-.8],.07,.06,W));front.push(rodBake([x,0,.85],[x,2.1,.85],.07,.06,W))}
    fix.push(bake(CUBE,0x8a6240,0,.45,.35,2.8,.9,.7),bake(CUBE,0xa57e52,0,.92,.35,2.9,.06,.8));
    fix.push(bake(CUBE,0x7a6040,-1.9,.3,.5,.6,.6,.6),bake(CUBE,0x8a6a48,-1.85,.85,.5,.5,.5,.5,0,.3,0),bake(CUBE,0x6e5436,1.9,.25,.2,.55,.5,.55,0,.2,0));
    const jar=new T.SphereGeometry(1,10,8);
    const jc=[0xb5502f,0x3d6b87,0xc9a36b,0x6f8a56,0xb5502f];
    for(let i=0;i<5;i++){const x=-1.1+i*.55,s=.17+.04*(i%2);fix.push(bake(jar,jc[i],x,.95+s*1.1,.3,s,s*1.15,s),bake(new T.CylinderGeometry(.5,.7,1,8),jc[i],x,.95+s*2.3,.3,s*.5,s*.4,s*.5))}
    fix.push(rodBake([-1.4,1.3,-.8],[1.4,1.3,-.8],.035,.035,W),rodBake([-1.4,.92,-.8],[-1.4,.92,.8],.035,.035,W));
    stallGeo={back:merge(back),front:merge(front),fix:merge(fix)};
    return stallGeo;
  }
  const awningGeo=new T.PlaneGeometry(3.4,2.15,4,2).rotateX(-PI/2).translate(0,0,1.075);
  const awningTexs=[null,null,null];
  function buildStall(){
    const g=new T.Group(),G=stallGeos();
    const mk=()=>standard(0xffffff,{vertexColors:true,roughness:.85});
    const fixM=mk(),bM=mk(),fM=mk();
    const fix=shadowed(new T.Mesh(G.fix,fixM)),back=shadowed(new T.Mesh(G.back,bM)),front=new T.Group();
    front.position.set(0,0,.85);const fm=shadowed(new T.Mesh(G.front,fM));fm.position.z=-.85;front.add(fm);
    g.add(fix,back,front);
    const awnG=new T.Group();awnG.position.set(0,2.62,-.95);g.add(awnG);
    for(let n=0;n<3;n++)awningTexs[n]??=awningTex(n);
    const am=new T.MeshStandardMaterial({map:awningTexs[0],side:T.DoubleSide,alphaTest:.5,roughness:.9});
    const awn=new T.Mesh(awningGeo,am);awn.castShadow=!small;awn.receiveShadow=true;awnG.add(awn);
    root.add(g);
    return {g,mats:[fixM,bM,fM,am],front,back,awnG,am,k:0,stage:0,lost:false};
  }
  function updateStalls(a,t,w,dt){
    const list=a.stalls;
    if(!list||!list.length){for(const s of parts.stalls||[])s.g.visible=false;return}
    const S=parts.stalls??=[],h=a.hero;
    const hx=h?X(h.x):0,hz=h?Z(h.y):0,hy=h?(h.ground??0)+1.4:0;
    for(let i=0;i<list.length&&i<8;i++){
      const d=list[i],s=S[i]??=buildStall(),gy=w.floor(d.x,d.z),heat=clamp01((d.heat||0)/100);
      s.g.visible=true;s.g.position.set(d.x,gy,d.z);
      s.k+=((d.lost?1:0)-s.k)*min(1,dt*3.2);
      const k=s.k;
      // scorch: the awning's cloth and posts blacken with heat
      const stage=d.lost?(heat>.5?2:2):heat>.65?2:heat>.25?1:0;
      if(stage!==s.stage){s.stage=stage;s.am.map=awningTexs[stage];s.am.needsUpdate=true}
      const dark=d.lost?.2:1-.55*heat;
      s.am.color.setScalar(dark);
      for(let m=0;m<3;m++)s.mats[m].color.setScalar(d.lost?.28:1-.45*heat);
      // collapse: front posts fall away, the awning drops onto the counter
      s.front.rotation.x=k*1.25;s.back.rotation.x=-k*.2;s.back.rotation.z=k*.08;
      s.awnG.rotation.x=.24+k*.4;s.awnG.position.y=2.62-k*.62;s.awnG.position.z=-.95+k*.2;
      s.g.rotation.y=0;
      const dx=hx-d.x,dz=hz-d.z;
      if(h&&!d.lost&&heat>0&&dx*dx+dz*dz<3.3*3.3){
        // fire motes flow from the stall into the raised hand
        const gl=GL(),n=small?8:16,sx=d.x,sy=gy+1.1,sz=d.z,mx=(sx+hx)/2,my=max(sy,hy)+.9,mz=(sz+hz)/2;
        for(let q=0;q<n;q++){
          const u=fract(t*.85+q/n+i*.2),v=1-u;
          const x=v*v*sx+2*u*v*mx+u*u*hx+sin(u*14+q)*.08,y=v*v*sy+2*u*v*my+u*u*hy,z=v*v*sz+2*u*v*mz+u*u*hz+cos(u*12+q)*.08;
          const sz2=(.1+.14*sin(u*PI))*(.6+.5*heat);
          gl.push(x,y,z,sz2,sz2,0,mixHex(0xffe3a0,0xff6a22,u),(.4+.6*heat)*smooth(0,.1,u)*(.5+.5*smooth(.1,.5,u)));
        }
        gl.push(hx,hy,hz,.9,.9,0,0xff8a30,.4*heat);
      }
    }
    for(let i=list.length;i<S.length;i++)S[i].g.visible=false;
  }

  /* ---- 8. camel-bell chimes ---- */
  const glyphTex=new Map();
  function glyph(sign){
    let tx=glyphTex.get(sign);
    if(tx)return tx;
    tx=painted(256,256,(c,W,H)=>{
      c.fillStyle='#0000';c.clearRect(0,0,W,H);
      c.strokeStyle='#fff';c.lineWidth=9;c.beginPath();c.arc(128,128,118,0,7);c.stroke();
      c.lineWidth=3;c.beginPath();c.arc(128,128,102,0,7);c.stroke();
      c.lineWidth=2;for(let i=0;i<24;i++){const a=i/24*PI*2;c.beginPath();c.moveTo(128+cos(a)*108,128+sin(a)*108);c.lineTo(128+cos(a)*116,128+sin(a)*116);c.stroke()}
      c.fillStyle='#fff';c.font='bold 150px '+FONT;c.textAlign='center';c.textBaseline='middle';c.shadowColor='#fff';c.shadowBlur=12;c.fillText(sign,128,136);
    });
    glyphTex.set(sign,tx);
    if(document.fonts?.load)document.fonts.load('bold 150px Brush',sign).then(()=>{tx.image.getContext('2d');tx.needsUpdate=false;const c=tx.image.getContext('2d');c.clearRect(0,0,256,256);c.strokeStyle='#fff';c.lineWidth=9;c.beginPath();c.arc(128,128,118,0,7);c.stroke();c.lineWidth=3;c.beginPath();c.arc(128,128,102,0,7);c.stroke();c.lineWidth=2;for(let i=0;i<24;i++){const a=i/24*PI*2;c.beginPath();c.moveTo(128+cos(a)*108,128+sin(a)*108);c.lineTo(128+cos(a)*116,128+sin(a)*116);c.stroke()}c.fillStyle='#fff';c.font='bold 150px '+FONT;c.textAlign='center';c.textBaseline='middle';c.shadowColor='#fff';c.shadowBlur=12;c.fillText(sign,128,136);tx.needsUpdate=true}).catch(()=>{});
    return tx;
  }
  let chimeGeo=null;
  function chimeGeos(){
    if(chimeGeo)return chimeGeo;
    const frame=[],W=0x6a4228,W2=0x7d5232;
    for(const x of [-.95,.95]){
      frame.push(rodBake([x,0,-.55],[x*.88,2.15,0],.09,.07,W),rodBake([x,0,.55],[x*.88,2.15,0],.09,.07,W),bake(CUBE,W2,x,.06,0,.3,.12,1.5));
    }
    frame.push(rodBake([-1.0,2.15,0],[1.0,2.15,0],.08,.08,W2),bake(CUBE,0xb9873b,0,2.15,0,.4,.14,.14),bake(BALL,0xb9873b,-1.02,2.15,0,.12,.12,.12),bake(BALL,0xb9873b,1.02,2.15,0,.12,.12,.12));
    const pts=[[.02,0],[.2,-.02],[.4,.06],[.5,.28],[.45,.56],[.34,.78],[.18,.9],[.05,.96]].map(p=>new T.Vector2(p[0],p[1]));
    const bell=new T.LatheGeometry(pts,18);
    chimeGeo={frame:merge(frame),bell};
    return chimeGeo;
  }
  const colGeo=new T.CylinderGeometry(.55,.8,16,small?14:24,1,true).translate(0,8,0);
  const colMat=()=>new T.ShaderMaterial({
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide,fog:false,uniforms:{uT:{value:0},uK:{value:0},uC:{value:new T.Color(1,1,1)}},
    vertexShader:'varying vec2 vUv;varying vec3 vN,vV;void main(){vUv=uv;vec4 m=modelViewMatrix*vec4(position,1.);vN=normalMatrix*normal;vV=-m.xyz;gl_Position=projectionMatrix*m;}',
    fragmentShader:`uniform float uT,uK;uniform vec3 uC;varying vec2 vUv;varying vec3 vN,vV;
      void main(){float y=vUv.y,a=vUv.x*6.2832;
        float st=.55+.45*sin(a*5.+y*3.-uT*3.)*sin(a*2.-uT*1.3);
        float f=.35+.65*pow(abs(dot(normalize(vN),normalize(vV))),.7);
        float al=pow(1.-y,1.25)*st*f*uK*.9+.5*uK*pow(1.-y,6.);
        gl_FragColor=vec4(uC*1.15,al*.5);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`});
  function buildChime(sign){
    const g=new T.Group(),G=chimeGeos(),metal=standard(0xc48d44,{metalness:.2,roughness:.4,side:T.DoubleSide,emissive:0x331a00,emissiveIntensity:0});
    const frame=shadowed(new T.Mesh(G.frame,standard(0xffffff,{vertexColors:true,roughness:.85})));
    const fg=new T.Group();fg.position.z=-1.65;fg.add(frame);g.add(fg);
    const pivot=new T.Group();pivot.position.set(0,2.1,0);fg.add(pivot);
    const bell=shadowed(new T.Mesh(G.bell,metal));bell.scale.set(1.2,1.2,1.2);bell.position.y=-1.2;pivot.add(bell);
    pivot.add(new T.Mesh(new T.CylinderGeometry(.03,.03,.22,5),metal));
    const clap=new T.Mesh(new T.SphereGeometry(.1,8,6),metal);clap.position.y=-1.15;pivot.add(clap);
    const dm=new T.MeshBasicMaterial({map:glyph(sign),transparent:true,depthWrite:false,blending:T.AdditiveBlending,fog:false,toneMapped:false,polygonOffset:true,polygonOffsetFactor:-3,polygonOffsetUnits:-3});
    const gp=new T.Mesh(new T.PlaneGeometry(2.8,2.8,8,8).rotateX(-PI/2),dm);gp.renderOrder=3;g.add(gp);
    const col=new T.Mesh(colGeo,colMat());col.renderOrder=6;col.frustumCulled=false;col.visible=false;g.add(col);
    root.add(g);
    return {g,fg,pivot,gp,dm,col,metal,k:0,x:NaN,z:NaN,sign};
  }
  function updateChimes(a,t,w,dt){
    const list=a.chimes;
    if(!list||!list.length){for(const c of parts.chimes||[])c.g.visible=false;return}
    const S=parts.chimes??=[];
    for(let i=0;i<list.length&&i<6;i++){
      const d=list[i],c=S[i]??=buildChime(d.sign),gy=w.floor(d.x,d.z),col=hexOf(d.color),lit=d.lit>t;
      if(c.sign!==d.sign){c.sign=d.sign;c.dm.map=glyph(d.sign);c.dm.needsUpdate=true}
      c.g.visible=true;c.g.position.set(d.x,gy,d.z);
      if(c.x!==d.x||c.z!==d.z){c.x=d.x;c.z=d.z;fit(c.gp.geometry,w,d.x,d.z,.1)}
      c.k+=((lit?1:0)-c.k)*min(1,dt*(lit?14:3));
      const k=c.k;
      c.fg.position.y=w.floor(d.x,d.z-1.65)-gy;
      c.dm.color.setHex(col).multiplyScalar(.22+1.5*k);
      c.dm.opacity=.4+.6*k;
      c.pivot.rotation.x=lit?.55*sin(t*7.5)*(.75+.25*sin(t*2.3)):.03*sin(t*1.1+i)*(1-k);
      c.metal.emissiveIntensity=k*.9;
      c.metal.emissive.setHex(mixHex(0x331a00,0xffa040,k));
      c.col.visible=k>.02;
      if(k>.02){
        const u=c.col.material.uniforms;u.uT.value=t+i;u.uK.value=k;u.uC.value.setHex(col);
        c.col.position.set(0,0,0);
        const gl=GL(),n=small?5:12;
        for(let q=0;q<n;q++){const ph=fract(t*.5+q/n+i*.3),ang=q*2.4+t;gl.push(cos(ang)*.7*(1-ph*.5)+d.x,gy+ph*10,sin(ang)*.7*(1-ph*.5)+d.z,.22,.22,0,mixHex(col,0xffffff,.5),.8*k*(1-ph))}
        gl.push(d.x,gy+.8,d.z,3.4,3.4,0,col,.45*k);
      }
    }
    for(let i=list.length;i<S.length;i++)S[i].g.visible=false;
  }

  let lastT=0;
  function update(a,t,w,warn=()=>{},dt,yaw=0){
    if(dt===undefined)dt=max(0,min(.1,t-lastT));
    lastT=t;
    if(glow)glow.n=0;if(dull)dull.n=0;
    updateRipples(a,t,w);
    updateWind(a,t,w,dt);
    updateShelters(a,t,w,dt);
    updateVortices(a,t,w,dt);
    updateVats(a,t,w,dt);
    updateGhosts(a,t,w,warn);
    updateStalls(a,t,w,dt);
    updateChimes(a,t,w,dt);
    if(glow)glow.flush();if(dull)dull.flush();
  }
  return {root,update};
}
