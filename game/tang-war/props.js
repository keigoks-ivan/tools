import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { tone, box, rod, solidMat, height } from './land.js';
import { breeze } from './forge.js';

// Things that can be broken, burnt, rolled or shot. Each shape is drawn once and copied.
const {sin,cos,PI,min,max,random}=Math;
const wood=0x5b3d25,old=0x7a5a3a,red=0x8a2419,iron=0x3c4048;
const wheel=(x,y,z,r=.55,ry=0)=>[tone(new T.TorusGeometry(r,.06,6,18).rotateY(PI/2+ry).translate(x,y,z),wood),...[0,1,2,3].map(k=>box(.05,r*2,.05,x,y,z,wood,0,0,k*PI/4))];
const makers={
  // 囚車: a cage on two wheels.
  cage(){const L=[box(2.2,.16,2.8,0,.8,0,old),box(2.2,.14,2.8,0,2.5,0,wood),...wheel(-1.25,.6,0,.62),...wheel(1.25,.6,0,.62),rod(.05,2.4,-.6,.8,1.3,wood,{rx:PI/2}),rod(.05,2.4,.6,.8,1.3,wood,{rx:PI/2})];
    for(let i=0;i<6;i++)for(const s of [-1,1]){L.push(rod(.05,1.7,-1+i*.4,.85,s*1.32,old),rod(.05,1.7,s*1.04,.85,-1.2+i*.48,old))}L.push(box(.34,.34,.16,0,1.6,1.4,iron));return L},
  grain(){const L=[box(4,.2,3,0,.3,0,old)];for(let i=0;i<22;i++)L.push(tone(new T.CapsuleGeometry(.36,.5,3,8).rotateZ(PI/2).rotateY(i*.7).translate(-1.4+.95*(i%4),.62+.55*Math.floor(i/8),-.9+.9*(Math.floor(i/4)%2===0?0:1)+.2*sin(i)),i%3?0xb79a66:0x9c8252));L.push(box(.1,3,.1,2.2,1.5,0,wood),box(1,.6,.05,2.7,2.7,0,0x20252e));return L},
  // 攻城車: a tower on wheels, hides on the front.
  tower(){const L=[box(3.6,.3,3.6,0,.9,0,old)];for(const x of [-1.6,1.6])for(const z of [-1.5,1.5])L.push(rod(.14,7,x,.8,z,wood,{top:.1}),...wheel(x*1.12,.6,z,.62));
    for(let i=0;i<4;i++)L.push(box(3.4,.14,3.2,0,2.3+i*1.6,0,old));L.push(box(3.5,5.6,.16,0,4,1.66,0x6b4630),box(.16,5.6,3.2,-1.74,4,0,0x7a5236),box(.16,5.6,3.2,1.74,4,0,0x7a5236));for(let i=-2;i<=2;i++)L.push(box(.5,.9,.2,i*.78,7.6,1.6,wood));for(let i=0;i<5;i++)L.push(box(.9,.7,.08,-1.2+i*.6,2.4+i*.95,1.78,red));return L},
  // 火船: dry reeds piled on an old hull.
  ship(){const L=[];for(let i=0;i<9;i++){const k=(i-4)/4,w=1.7*Math.sqrt(1-k*k*.82);L.push(box(.95,.9,w*2,i*.95-3.8,-.5,0,i%2?0x4a3222:0x3c281a))}L.push(box(8,.12,2.2,0,0,0,old),rod(.12,5,0,0,0,wood,{top:.06}));for(let i=0;i<26;i++)L.push(rod(.22,1.6,-3+i*.24,.1,sin(i*4)*.8,i%2?0xa08040:0x8a6a30,{rz:sin(i*3)*.9,rx:cos(i*5)*.6,n:5}));return L},
  flag(){const L=[rod(.12,8.4,0,0,0,wood,{top:.07}),box(2.6,.1,.1,1.2,7.9,0,wood),tone(new T.ConeGeometry(.16,.6,7).translate(0,8.7,0),0xc79a3c)];for(const r of [0,2.1,4.2])L.push(rod(.06,2,sin(r)*1.1,0,cos(r)*1.1,old,{rx:-.55*cos(r),rz:.55*sin(r)}));return L},
  // 草堆: dry reeds stacked round a pole, waiting for a spark.
  pyre(){const L=[rod(.07,2.6,0,0,0,wood)];for(let i=0;i<34;i++){const a=i*2.4,r=.35+.5*((i*7)%5)/5;L.push(rod(.085,1.9,sin(a)*r*1.5,0,cos(a)*r*1.5,i%3?0xb0924e:0x8f7238,{rx:-cos(a)*.42,rz:sin(a)*.42,n:5,top:.04}))}L.push(tone(new T.TorusGeometry(.62,.06,5,14).rotateX(PI/2).translate(0,1.1,0),0x6a4a2a));return L},
  // 大鼓
  drum(){const L=[tone(new T.CylinderGeometry(1.12,1.12,1.25,22).rotateX(PI/2).translate(0,1.95,0),red),tone(new T.CylinderGeometry(1.02,1.02,1.3,22).rotateX(PI/2).translate(0,1.95,0),0xe0cda2)];
    for(const z of [-.6,.6])for(let i=0;i<14;i++){const a=i*PI/7;L.push(tone(new T.SphereGeometry(.055,6,5).translate(sin(a)*1.13,1.95+cos(a)*1.13,z*.86),0xd9a441))}
    for(const s of [-1,1])L.push(box(.16,2.1,.2,s*1.28,1.05,0,wood),box(.2,.18,1.7,s*1.28,.1,0,wood));L.push(box(2.7,.14,.16,0,.62,0,wood));return L},
  mark(){return [rod(.05,3,0,0,0,wood),box(1,.7,.04,.5,2.6,0,0xc9241a)]}
};
const drum=()=>{const g=new T.IcosahedronGeometry(1,1),p=g.attributes.position;for(let i=0;i<p.count;i++){const k=.82+.3*Math.abs(sin(p.getX(i)*5+p.getY(i)*7+p.getZ(i)*3));p.setXYZ(i,p.getX(i)*k,p.getY(i)*k,p.getZ(i)*k)}g.computeVertexNormals();return g};

export function createProps(stage,fx){
  const mat=solidMat(),shapes=new Map(),live=new Map(),q=new T.Object3D();
  const flash=new T.Color(0xff9a5a),plain=new T.Color(0);
  const shape=k=>{if(!shapes.has(k))shapes.set(k,mergeGeometries(makers[k]()));return shapes.get(k)};
  const cloth=new T.Mesh(new T.PlaneGeometry(2.4,5,10,10).translate(1.3,5.3,0));
  const silk=new T.MeshStandardMaterial({color:0x15181f,side:T.DoubleSide,roughness:.85});
  silk.onBeforeCompile=s=>{s.uniforms.wind=breeze;s.vertexShader='uniform float wind;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nfloat k=uv.x;transformed.z+=k*(.5*sin(wind*4.-k*5.)+.16*sin(wind*9.-k*9.+uv.y*3.));')};
  const stones=new T.InstancedMesh(drum(),new T.MeshStandardMaterial({color:0x8d7150,roughness:1}),24);stones.castShadow=true;stones.count=0;stones.frustumCulled=false;stage.add(stones);
  const shafts=new T.InstancedMesh(new T.CylinderGeometry(.016,.016,.95,4).rotateX(PI/2),new T.MeshStandardMaterial({color:0x4a3524}),320);shafts.frustumCulled=false;shafts.count=0;
  const loaves=new T.InstancedMesh(new T.TorusGeometry(.17,.1,8,16).rotateX(PI/2),new T.MeshStandardMaterial({color:0xe0a040,roughness:.6,emissive:0x5a3000}),24);loaves.frustumCulled=false;loaves.count=0;loaves.castShadow=true;stage.add(shafts,loaves);
  const pit=new T.Mesh(new T.CircleGeometry(1,40).rotateX(-PI/2),new T.ShaderMaterial({transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-4,vertexShader:'varying vec2 p;void main(){p=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'varying vec2 p;void main(){float a=atan(p.y,p.x),r=length(p)+.06*sin(a*7.)+.04*sin(a*13.+2.);gl_FragColor=vec4(mix(vec3(.02,.015,.01),vec3(.14,.10,.06),smoothstep(.5,.95,r)),smoothstep(1.,.86,r));}'}));pit.visible=false;stage.add(pit);
  // What a lookout can see, laid on the ground in lamplight. It reddens as he makes up his mind.
  const fan=new T.CircleGeometry(1,20,PI/2-.62,1.24).rotateX(-PI/2).rotateY(PI),lamps=[];
  const cone=()=>{const m=new T.Mesh(fan,new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide,uniforms:{see:{value:0},t:{value:0}},polygonOffset:true,polygonOffsetFactor:-6,
    vertexShader:'varying vec2 p;void main(){p=position.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:'varying vec2 p;uniform float see,t;void main(){float r=length(p);vec3 c=mix(vec3(1.,.74,.30),vec3(1.,.10,.04),see);float a=(1.-r)*.55+.30*smoothstep(.90,.97,r)+see*.35*step(r,see);gl_FragColor=vec4(c*a*(.92+.08*sin(t*9.)),1.);}'}));m.frustumCulled=false;m.visible=false;stage.add(m);return m};
  // The light an arrow drags behind it: a long thin needle, bright at the head.
  const needle=new T.CylinderGeometry(.045,.004,1,6,4,true).rotateX(PI/2).translate(0,0,-.5);{const p=needle.attributes.position,c=[];for(let i=0;i<p.count;i++){const k=Math.pow(1+p.getZ(i),1.6);c.push(k,k,k)}needle.setAttribute('color',new T.Float32BufferAttribute(c,3))}
  const trails=new T.InstancedMesh(needle,new T.MeshBasicMaterial({vertexColors:true,transparent:true,depthWrite:false,blending:T.AdditiveBlending,fog:false}),120);trails.frustumCulled=false;trails.count=0;trails.setColorAt(0,new T.Color(1,1,1));stage.add(trails);
  const hotArrow=new T.Color(1.3,2.6,1.5),coolArrow=new T.Color(.8,1.5,1);
  let shots=[];
  const fire=(x,y,z,r,n=1)=>{for(let i=0;i<n;i++){const a=random()*PI*2,d=random()*r;fx.flash(x+sin(a)*d,y+.3+random()*1.1,z+cos(a)*d,.5+random()*.5,[.8,.30+random()*.1,.05],.3);if(random()<.4)fx.ember(x+sin(a)*d,y+.6,z+cos(a)*d);if(random()<.10)fx.smoke(x,y+1.4,z)}};
  return {
    reset(){for(const v of live.values())v.root.removeFromParent();live.clear();shots=[];pit.visible=false},
    pit(h){pit.visible=true;pit.position.set(h.x,.04,h.z);pit.scale.setScalar(h.r)},
    // Arrows seen but not simulated: the blow has already landed.
    volley(e,y=1.35){for(let i=0;i<e.n;i++){const off=e.n>1?(i/(e.n-1)-.5)*min(6.28,e.arc)*(e.arc>6?1:.9):0,a=e.yaw+off,x=sin(a),z=cos(a),v=e.heavy?58:46;shots.push({x:e.x+x*.8,y:y+(random()-.5)*.2,z:e.z+z*.8,vx:x*v,vz:z*v,yaw:a,t:0,life:(e.reach||12)/v*1.15,hot:e.heavy})}},
    update(war,dt){
      const seen=new Set();
      for(const g of war.targets){
        let v=live.get(g.id);seen.add(g.id);
        if(!v){const m=mat.clone(),root=new T.Group(),mesh=new T.Mesh(shape(g.kind),m);mesh.castShadow=mesh.receiveShadow=true;root.add(mesh);if(g.kind==='flag')root.add(new T.Mesh(cloth.geometry,silk));root.rotation.y=g.kind==='ship'?0:g.kind==='tower'?0:(g.id*1.7)%1-.5;stage.add(root);live.set(g.id,v={root,m})}
        const y=g.kind==='ship'?-1.15+.12*sin(war.time*2+g.id):height(g.x,g.z);
        v.root.position.set(g.x+g.flash*(random()-.5)*.14,y,g.z);v.m.emissive.copy(plain).lerp(flash,g.flash*.5);
        if(g.broken){const k=min(1,g.t*1.6);v.root.visible=g.t<(g.kind==='grain'||g.kind==='ship'?9:2.2);
          if(g.kind==='flag')v.root.rotation.x=-k*k*1.5;else if(g.kind==='tower'){v.root.rotation.x=-k*k*1.45}else if(g.kind==='ship'){v.root.position.y-=g.t*.32;v.root.rotation.z=k*.4}else if(g.kind==='grain')v.root.scale.y=max(.3,1-g.t*.14);else v.root.scale.set(1+k*.25,max(.05,1-k),1+k*.25)}
        if(g.kind==='pyre'&&g.fire&&!g.broken){if(random()<dt*46)fire(g.x,.6,g.z,1,2);if(random()<dt*9)fx.flash(g.x,2.3,g.z,2.2,[1,.36,.08],.4);if(random()<dt*5)fx.smoke(g.x,2.4,g.z)}
        else if(g.fire&&v.root.visible&&random()<dt*34)fire(g.x+(random()-.5)*5,.4,g.z,.8);
      }
      for(const [id,v] of live)if(!seen.has(id)){v.root.removeFromParent();live.delete(id)}
      let c=0;for(const u of war.units)if(u.watch&&u.alive){const m=lamps[c]||=cone(),R=war.hero.mounted?13:9.5;c++;m.visible=true;m.position.set(u.x,.07,u.z);m.rotation.y=u.yaw;m.scale.set(R,1,R);m.material.uniforms.see.value=u.watch.see;m.material.uniforms.t.value=war.time+u.seed;
        const x=u.x+sin(u.yaw+.5)*.55,z=u.z+cos(u.yaw+.5)*.55;if(dt)fx.flash(x,1.28,z,.5,[1,.62,.2],.05)}
      for(;c<lamps.length;c++)lamps[c].visible=false;
      let n=0;for(const s of war.rollers){if(n>=24)break;q.position.set(s.x,height(s.x,s.z)+s.r*.85,s.z);q.rotation.set(s.spin*(s.vz?.3:0),0,-s.spin*Math.sign(s.vx||1));q.scale.setScalar(s.r);q.updateMatrix();stones.setMatrixAt(n++,q.matrix);if(random()<dt*22)fx.dust(s.x,s.z,1,{size:.7,grow:2.6,life:1})}
      stones.count=n;stones.instanceMatrix.needsUpdate=true;
      for(const f of war.fires)if(random()<dt*16*f.r*.5)fire(f.x,height(f.x,f.z),f.z,f.r*.75);
      n=0;const put=(x,y,z,X,Y,Z)=>{if(n>=320)return;q.position.set(x,y,z);q.lookAt(X,Y,Z);q.scale.setScalar(1);q.updateMatrix();shafts.setMatrixAt(n++,q.matrix)};
      for(const a of war.arrows){const f=a.t/a.dur,g=min(1,f+.03),end=a.wall||.2,y=t=>1.5+(a.high*4)*t*(1-t)+(end-1.5)*t;put(a.x0+(a.x1-a.x0)*f,y(f),a.z0+(a.z1-a.z0)*f,a.x0+(a.x1-a.x0)*g+.0001,y(g),a.z0+(a.z1-a.z0)*g)}
      let tn=0;for(const s of shots){s.t+=dt;s.x+=s.vx*dt;s.z+=s.vz*dt;s.y-=dt*.8;put(s.x,s.y,s.z,s.x+s.vx,s.y-.8,s.z+s.vz);if(tn<120){const L=min(s.hot?4.6:3.2,s.t*58+.3);q.scale.set(s.hot?1.7:1.1,s.hot?1.7:1.1,L);q.updateMatrix();trails.setMatrixAt(tn,q.matrix);trails.setColorAt(tn++,s.hot?hotArrow:coolArrow)}if(dt&&random()<.5)fx.flash(s.x,s.y,s.z,s.hot?.3:.2,s.hot?[.6,1,.7]:[.55,.95,.65],.08)}
      shots=shots.filter(s=>s.t<s.life);
      trails.count=tn;trails.instanceMatrix.needsUpdate=trails.instanceColor.needsUpdate=true;q.scale.setScalar(1);
      shafts.count=n;shafts.instanceMatrix.needsUpdate=true;n=0;q.rotation.set(0,0,0);
      for(const d of war.drops){if(n>=24)break;q.position.set(d.x,.5+.1*sin(d.t*3),d.z);q.rotation.set(.5,d.t*2,0);q.scale.setScalar(d.kind==='feast'?1.6:1);q.updateMatrix();loaves.setMatrixAt(n++,q.matrix);if(random()<.12)fx.aura(d.x,.2,d.z,[.5,1,.4])}
      loaves.count=n;loaves.instanceMatrix.needsUpdate=true;q.rotation.set(0,0,0);
    }
  };
}
