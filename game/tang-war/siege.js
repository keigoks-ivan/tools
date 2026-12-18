import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { breeze } from './forge.js';
import { box, rod, tone, solidMat, height } from './land.js';
import { load, stone, smokes } from './gorge.js';
import { wallZ, fenceZ, gaps, tents, engines, towers, hearths, ladders } from './siege-plan.js';

// 雍丘 on the fortieth night: the town wall with straw men hanging down it and the ground under it
// full of arrows, 令狐潮's stockade, his camp, and the fires of forty thousand men on every hill.
// siege-plan.js says where everything stands. Everything here only draws it.
const {sin,cos,PI,abs,max,min,floor,hypot,sqrt}=Math;
const hash=(x,z)=>{const s=sin(x*127.1+z*311.7)*43758.5453;return s-floor(s)};
const wood=0x5a3c26,old=0x6b4a2e,pale=0x9a7a52,red=0x7c2a1c,dark=0x2a1c14,black=0x1c1e24,straw=0xb09454,rope=0x8a7656;
const H=9.6,D=10;// the wall: how high, how deep
const glow={value:1};
const shade=(g,f)=>{const p=g.attributes.position,n=p.count,a=new Float32Array(n*3);for(let i=0;i<n;i++){const k=f(p,i);a[i*3]=a[i*3+1]=a[i*3+2]=k}g.setAttribute('color',new T.BufferAttribute(a,3));return g};

// The wall itself, faced with brick, a little battered at the foot, with gaps the stones made.
function wall(scene,o,fires,lampAt){
  const mat=stone(load('brick'),{scale:.25,fine:.012,tint:[1.6,1.48,1.36],top:[.34,.30,.26],k:1.3}),B=[];
  const lump=(x0,x1,y0,y1,z0,z1)=>{const w=x1-x0,h=y1-y0,g=new T.BoxGeometry(w,h,z1-z0,max(1,Math.ceil(w/3)),max(1,Math.ceil(h/2)),1).toNonIndexed(),p=g.attributes.position;
    for(let i=0;i<p.count;i++){const y=p.getY(i)+(y0+y1)/2,z=p.getZ(i)+(z0+z1)/2;p.setXYZ(i,p.getX(i)+(x0+x1)/2,y,z+(z<(z0+z1)/2?(H-y)*.06:0))}g.computeVertexNormals();g.deleteAttribute('uv');return shade(g,(q,i)=>.62+.38*min(1,(q.getY(i)+1)/6))};
  // Long wall each side of the gate, the bastion of the gate, and the arch.
  B.push(lump(-160,-9,-3,H,wallZ,wallZ+D),lump(9,160,-3,H,wallZ,wallZ+D),lump(-9,-3.2,-3,H+1.6,wallZ-2.4,wallZ+D),lump(3.2,9,-3,H+1.6,wallZ-2.4,wallZ+D),lump(-3.2,3.2,6.4,H+1.6,wallZ-2.4,wallZ+D));
  // Battlements: whole in some places, knocked away by the stones in others.
  for(let x=-150;x<=150;x+=2.2){if(abs(x)<9.5)continue;const k=hash(x,3);if(k<.28&&abs(x)<60)continue;const h=k<.42&&abs(x)<60?.5+k:1.25;B.push(lump(x-.62,x+.62,H,H+h,wallZ,wallZ+.9))}
  for(let x=-8.6;x<=8.6;x+=2.15)B.push(lump(x-.6,x+.6,H+1.6,H+2.8,wallZ-2.4,wallZ-1.6));
  const m=new T.Mesh(mergeGeometries(B),mat);m.castShadow=m.receiveShadow=true;scene.add(m);
  const L=o.plain;
  // Where the battlements are gone, 張巡's wooden stakes stand in their place.
  for(let x=-60;x<=60;x+=.42){if(abs(x)<9.5)continue;const k=hash(floor(x/2.2+.5)*2.2,3);if(k>=.42)continue;L.push(rod(.09,1.9+.3*hash(x,7),x,H-.3,wallZ+.35,hash(x,8)>.5?wood:old,{rx:-.12,n:5}))}
  for(const y of [H+.5,H+1.3])L.push(box(120,.1,.1,0,y,wallZ+.2,old));
  // The walk on top: a few defenders' things.
  for(let x=-40;x<=40;x+=10){if(abs(x)<9)continue;L.push(rod(.12,1.2,x,H,wallZ+2.2,dark),box(.9,.3,.9,x,H+1.2,wallZ+2.2,0x3a3632));fires.push({x,z:wallZ+2.2,y:H+1.45,r:.5,s:.8});lampAt.push([x,wallZ-1,4.2])}
  // Gate: dark wood doors, red beams, a two-storey tower over it.
  const f=wallZ-2.45;L.push(box(7.2,.6,.8,0,6.6,f,red),box(.5,6.6,.8,-3.4,3.2,f,red),box(.5,6.6,.8,3.4,3.2,f,red),box(6.4,.4,D+2,0,6.3,wallZ+D/2,dark));
  const Y=H+1.6;L.push(box(15,3.6,7,0,Y+1.8,wallZ+2,0x9a8a70));for(let i=-3;i<=3;i++)L.push(rod(.2,3.8,i*2.4,Y,wallZ-1.5,red),rod(.2,3.8,i*2.4,Y,wallZ+5.5,red));
  L.push(box(15.6,.3,.3,0,Y+3.5,wallZ-1.5,red),box(15.4,.12,.12,0,Y+1,wallZ-1.55,red));
  for(let i=0;i<4;i++){const k=i/3;L.push(box(18.5-k*7,.4,10.5-k*7,0,Y+3.9+k*1.7,wallZ+2,0x34363b))}
  L.push(box(9,.4,.5,0,Y+6.2,wallZ+2,0x26282c));for(const s of [-1,1])L.push(box(.5,1.1,.6,s*4.6,Y+6.5,wallZ+2,0x26282c,0,s*.25));
  for(const x of [-5,5])lampAt.push([x,f-.5,4.6],[x,f-.5,4.6]);
  const sign=board('雍丘');const s=new T.Mesh(new T.PlaneGeometry(4.4,1.9),new T.MeshStandardMaterial({map:sign,roughness:.7,emissive:0xffffff,emissiveIntensity:.25}));s.material.emissiveMap=sign;s.position.set(0,8.2,f-.45);s.rotation.y=PI;scene.add(s);
  const leaf=(w,k)=>{const l=[box(w,6.1,.24,k*w/2,3.05,0,0x4a2016)];for(let a=0;a<3;a++)for(let b=0;b<6;b++)l.push(tone(new T.SphereGeometry(.09,7,5).translate(k*w*(a+.5)/3,.7+b*.95,-.15),0xb98a3c));return mergeGeometries(l)},door=solidMat(),hinges=[];
  for(const k of [-1,1]){const d=new T.Mesh(leaf(3.15,-k),door);d.position.set(k*3.15,0,f+.4);d.castShadow=true;scene.add(d);hinges.push([d,k])}
  return {set(v){for(const [d,k] of hinges)d.rotation.y=k*v*1.4}};
}
function board(word){
  const c=document.createElement('canvas');c.width=256;c.height=112;const g=c.getContext('2d');g.fillStyle='#1d2430';g.fillRect(0,0,256,112);g.strokeStyle='#caa04a';g.lineWidth=8;g.strokeRect(5,5,246,102);
  g.fillStyle='#f0c868';g.font='bold 76px "Kaiti TC","BiauKai","STKaiti",serif';g.textAlign='center';g.textBaseline='middle';g.fillText(word,128,60);const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;return t;
}
// One arrow, point first. Shared by every arrow in the picture.
const arrowGeo=()=>mergeGeometries([tone(new T.CylinderGeometry(.02,.02,.9,4).translate(0,.45,0),0xa08050),tone(new T.BoxGeometry(.004,.16,.08).translate(0,.8,0),0xeee6d4),tone(new T.BoxGeometry(.08,.16,.004).translate(0,.8,0),0xeee6d4)]);
function arrows(scene,list){
  const mesh=new T.InstancedMesh(arrowGeo(),new T.MeshStandardMaterial({vertexColors:true,roughness:.85}),list.length),q=new T.Object3D();
  list.forEach(([x,y,z,rx,rz],i)=>{q.position.set(x,y,z);q.rotation.set(rx,0,rz);q.updateMatrix();mesh.setMatrixAt(i,q.matrix)});mesh.castShadow=false;mesh.receiveShadow=true;scene.add(mesh);
}
// Straw men in black, on ropes down the face of the wall, each full of arrows.
function dummies(o,shafts){
  const L=o.plain;
  for(let i=0;i<34;i++){const s=i<17?-1:1,x=s*(11+(i%17)*2.9+1.1*hash(i,1)),y=2.2+3.6*hash(i,7),z=wallZ-.45,tilt=(hash(i,9)-.5)*.3;
    L.push(rod(.018,H-y-.4,x,y+.95,z,rope,{n:4}));
    L.push(tone(new T.CylinderGeometry(.33,.46,1.8,8).rotateZ(tilt).translate(x,y,z),black),tone(new T.SphereGeometry(.29,9,7).translate(x+tilt*-.8,y+1.22,z),straw),box(1.7,.22,.22,x,y+.55,z,black,0,tilt),tone(new T.ConeGeometry(.42,.5,8).translate(x+tilt*-.8,y+1.5,z),0x6a5a3a));
    for(let k=0;k<5;k++)L.push(rod(.01,.35,x+(hash(i,k+20)-.5)*.6,y-.95,z,straw,{rz:(hash(k,i)-.5)*.8,n:3}));
    // Arrows stuck in it, all from the north.
    for(let k=0;k<40;k++){const a=hash(i,k)*PI*2,r=.28+.14*hash(k,i);shafts.push([x+cos(a)*r*.8,y-.8+hash(i,k+40)*2.1,z-.15-.12*sin(a),-PI/2-.25+(hash(i,k+60)-.5)*.6,(hash(i,k+80)-.5)*.5])}}
}
// What lies at the foot of the wall: burnt straw, rubble from the stones, the ladders.
function foot(o,shafts){
  const L=o.plain;
  for(let i=0;i<60;i++){const x=(hash(i,2)*2-1)*44,z=wallZ-1.2-hash(i,3)*4;if(abs(x)<6)continue;const k=i%3;
    if(k===0)L.push(tone(new T.CylinderGeometry(.35,.4,1.1,7).rotateZ(PI/2).rotateY(hash(i,4)*6).translate(x,.3,z),0x2a2218));
    else if(k===1)L.push(tone(new T.DodecahedronGeometry(.35+.4*hash(i,5),0).translate(x,.2,z),0x4f4a44));
    else L.push(box(1.4,.08,.9,x,.04,z,0x16120e,hash(i,6)*6))}
  for(const [x,z,r,lean] of ladders){const l=[],n=9,len=lean?10.6:7;for(const s of [-1,1])l.push(box(.12,.12,len,s*.42,0,len/2,old));for(let k=1;k<n;k++)l.push(box(.84,.07,.07,0,0,k*len/n,pale));
    const m=new T.Matrix4();if(lean)m.makeRotationX(-PI/2+.22).setPosition(x,0,z-2.3);else m.makeRotationY(r).setPosition(x,.12,z);for(const g of l)L.push(g.applyMatrix4(m))}
  // The ground under the wall is thick with arrows that missed; fewer the further out.
  for(let i=0;i<5200;i++){const z=wallZ-.8-38*Math.pow(hash(i,11),2.2),x=(hash(i,12)*2-1)*(z>20?58:44);if(abs(x)<2.5&&z>30)continue;const y=height(x,z);
    shafts.push([x,y-.25,z,-.55-.5*hash(i,13),(hash(i,14)-.5)*.7])}
}
// The stockade, with its stakes leaning out toward us, and its three ways in.
function stockade(o){
  const L=o.plain;
  for(let x=-70;x<=70;x+=.55){if(gaps.some(([a,b])=>x>a&&x<b))continue;const y=height(x,fenceZ);L.push(rod(.11,2.6+.5*hash(x,1),x,y-.2,fenceZ+(hash(x,2)-.5)*.2,hash(x,3)>.6?old:wood,{rx:.22,n:5}))}
  for(const yy of [.9,1.9])for(const [a,b] of [[-70,-25],[-15,-7.5],[7.5,15],[25,70]])L.push(box(b-a,.14,.14,(a+b)/2,yy,fenceZ+.3,old));
  // 拒馬 before the gaps.
  for(const [a,b] of gaps)for(const x of [a-1.2,b+1.2]){for(let k=0;k<4;k++)L.push(rod(.06,2.2,x,.1,fenceZ+3,pale,{rx:(k%2?1:-1)*.8,ry:k*.5}))}
  // Side fences, so the camp is a camp from every side we see.
  for(const s of [-1,1])for(let z=fenceZ;z>-120;z-=.6)L.push(rod(.1,2.4+.4*hash(z,s),s*38,height(s*38,z)-.2,z,wood,{rz:s*.2,n:5}));
}
function camp(o,fires,lampAt){
  const L=o.plain,cloth=[0x5a5450,0x4a4e56,0x6a5e4a,0x3c3a40];
  for(const [x,z,r] of tents){const s=r/2.1,y=height(x,z),c=cloth[floor(hash(x,z)*4)];
    L.push(tone(new T.CylinderGeometry(1.75*s,1.95*s,1.4*s,10,1,true).translate(x,y+.7*s,z),c),tone(new T.ConeGeometry(2.25*s,1.7*s,10,1,true).translate(x,y+2.2*s,z),0x2e3038),box(.95*s,1.15*s,.1,x,y+.58*s,z+1.92*s,0x120e0c),rod(.035,1.3,x,y+2.9*s,z,wood));
    for(let k=0;k<4;k++){const a=k*PI/2+.4;L.push(rod(.012,2.6*s,x+cos(a)*2*s,y,z+sin(a)*2*s,rope,{rx:sin(a)*.9,rz:-cos(a)*.9,n:3}))}}
  // 令狐潮's own tent at the back, with his flag.
  L.push(tone(new T.CylinderGeometry(4.2,4.5,2.6,14,1,true).translate(0,1.3,-106),0x6a2a22),tone(new T.ConeGeometry(5,3,14,1,true).translate(0,4.1,-106),0x2a2228));
  for(const [x,z] of towers){const y=height(x,z);for(const a of [-1,1])for(const b of [-1,1])L.push(rod(.13,7.6,x+a*1.1,y,z+b*1.1,wood,{rx:-b*.05,rz:a*.05}));L.push(box(3.2,.2,3.2,x,y+7.5,z,old),box(3.2,1,.1,x,y+8.1,z+1.55,wood),box(3.2,1,.1,x,y+8.1,z-1.55,wood),box(.1,1,3.2,x+1.55,y+8.1,z,wood),box(.1,1,3.2,x-1.55,y+8.1,z,wood),tone(new T.ConeGeometry(2.6,1.4,4).rotateY(PI/4).translate(x,y+9.4,z),0x2e3038));
    fires.push({x,z,y:y+8.7,r:.35,s:.6});lampAt.push([x,z,6])}
  for(const [x,z] of hearths){const y=height(x,z);for(let k=0;k<8;k++){const a=k*PI/4;L.push(tone(new T.DodecahedronGeometry(.22,0).translate(x+cos(a)*.8,y+.1,z+sin(a)*.8),0x4a4440))}
    for(let k=0;k<3;k++)L.push(rod(.06,1.1,x,y,z,0x2a1a10,{rz:PI/2,ry:k*1.05}).translate(0,.15,0));fires.push({x,z,y:y+.25,r:.7,s:1});lampAt.push([x,z,7.5])}
  // Racks of spears, jars, sacks: a camp lives here.
  for(let i=0;i<40;i++){const x=(hash(i,51)*2-1)*33,z=fenceZ-4-hash(i,52)*80;if(abs(x)<9||tents.some(([a,b,r])=>hypot(a-x,b-z)<r+1.5))continue;const y=height(x,z),t=i%3;
    if(t===0)for(let k=0;k<6;k++)L.push(rod(.025,2.8,x-.8+k*.32,y,z,pale,{rx:.18}));
    else if(t===1)for(let k=0;k<3;k++)L.push(tone(new T.SphereGeometry(.3,8,6).scale(1,1.3,1).translate(x+k*.55,y+.35,z),0x6b4530));
    else for(let k=0;k<4;k++)L.push(tone(new T.SphereGeometry(.38,8,6).scale(1.2,.7,1).translate(x+(k%2)*.7,y+.25+floor(k/2)*.45,z),0x9c8658))}
}
// 砲: a beam on a frame, a sling at one end, ropes at the other for the men who pull.
function engine(o){
  const L=o.plain;
  for(const [x,z,r] of engines){const l=[],y=0;
    for(const s of [-1,1]){l.push(rod(.18,4.6,s*1.3,0,0,wood,{rz:s*.26}),rod(.18,4.6,s*1.3,0,-1.6,wood,{rz:s*.26}),box(.2,.2,2.4,s*1.4,.2,-.8,old))}
    l.push(tone(new T.CylinderGeometry(.16,.16,3.1,8).rotateZ(PI/2).translate(0,4.3,-.8),dark));
    l.push(box(.22,.26,8.6,0,4.6,-.4,old,0,0,-.42));for(let k=0;k<8;k++)l.push(rod(.012,3.4,(k-3.5)*.14,.2,3.1,rope,{n:3}));
    l.push(tone(new T.SphereGeometry(.42,8,6).translate(0,1.4,-4.6),0x6a6660),tone(new T.DodecahedronGeometry(.55,0).translate(1.4,.35,1.8),0x6f6a62),tone(new T.DodecahedronGeometry(.45,0).translate(1.9,.3,2.6),0x6f6a62));
    const m=new T.Matrix4().makeRotationY(r).setPosition(x,height(x,z)+y,z);for(const g of l)L.push(g.applyMatrix4(m))}
}
// Light on the ground under each fire.
function pools(scene,list){
  const L=list.map(([x,z,r])=>{const g=new T.PlaneGeometry(r*2,r*2).rotateX(-PI/2).translate(x,height(x,z)+.05,z);return g});
  const pm=new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,uniforms:{glow,t:breeze},polygonOffset:true,polygonOffsetFactor:-2,
    vertexShader:'varying vec2 w;varying float far;void main(){w=uv*2.-1.;vec4 v=modelViewMatrix*vec4(position,1.);far=-v.z;gl_Position=projectionMatrix*v;}',
    fragmentShader:'uniform float glow,t;varying vec2 w;varying float far;void main(){float r=length(w),a=pow(max(0.,1.-r),1.8)*(.9+.1*sin(t*8.+w.x*3.));gl_FragColor=vec4(vec3(1.,.48,.16)*a*.30*glow*(1.-smoothstep(70.,150.,far)),1.);}'});
  const p=new T.Mesh(mergeGeometries(L),pm);p.frustumCulled=false;p.renderOrder=1;scene.add(p);
}
// Forty thousand men: their fires on every hill around, as far as we can see.
function host(scene,low){
  const n=low?700:2200,P=new Float32Array(n*3),S=new Float32Array(n);
  for(let i=0;i<n;i++){const a=hash(i,71)*PI*2,r=90+170*sqrt(hash(i,72)),x=sin(a)*r,z=-30+cos(a)*r*.9;if(z>wallZ-6&&abs(x)<170)continue;P[i*3]=x;P[i*3+1]=height(x,z)+.6;P[i*3+2]=z;S[i]=.6+1.4*hash(i,73)}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(P,3));g.setAttribute('size',new T.BufferAttribute(S,1));
  const m=new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,uniforms:{t:breeze,glow},
    vertexShader:'attribute float size;uniform float t;varying float k;void main(){vec4 v=modelViewMatrix*vec4(position,1.);k=.75+.25*sin(t*5.+position.x*.7+position.z);gl_PointSize=size*900./-v.z;gl_Position=projectionMatrix*v;}',
    fragmentShader:'uniform float glow;varying float k;void main(){vec2 q=gl_PointCoord*2.-1.;float r=dot(q,q),a=exp(-r*5.)*k;gl_FragColor=vec4(vec3(1.,.55,.2)*a*min(1.4,glow),1.);}'});
  const p=new T.Points(g,m);p.frustumCulled=false;scene.add(p);
}
export function createSiege(scene,{low=false}={}){
  const o={plain:[]},fires=[],lampAt=[],shafts=[];glow.value=1;
  const doors=wall(scene,o,fires,lampAt);dummies(o,shafts);foot(o,shafts);stockade(o);camp(o,fires,lampAt);engine(o);
  if(low)shafts.length=min(shafts.length,2600);arrows(scene,shafts);
  const mesh=new T.Mesh(mergeGeometries(o.plain.map(g=>{if(g.attributes.uv)g.deleteAttribute('uv');return g.index?g.toNonIndexed():g})),solidMat());mesh.castShadow=mesh.receiveShadow=true;scene.add(mesh);
  pools(scene,lampAt);host(scene,low);
  const smoke=smokes(scene,[[-60,3,-70,22,60,.9,.7],[70,3,-40,24,70,.8,.7],[-30,4,-140,30,80,.7,.6],[50,4,-130,26,70,1.1,.6]]);
  for(const m of smoke){m.material.uniforms.dark.value.set(.05,.045,.05);m.material.uniforms.pale.value.set(.22,.18,.2)}
  let open=0,want=0;doors.set(0);
  return {
    fires,
    doors(v,now){want=v;if(now){open=v;doors.set(v)}},
    mood(k){glow.value=1-.55*k},
    update(dt){if(open!==want){open+=Math.sign(want-open)*min(abs(want-open),dt*.42);doors.set(open*open*(3-2*open))}}
  };
}
