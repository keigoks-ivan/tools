import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { breeze } from './forge.js';
import { box, rod, tone, solidMat } from './land.js';
import { load, triplanar, stone, smokes, birds } from './gorge.js';
import { plots, walls, trees as treeSpots, things, shut, gateZ } from './ward-plan.js';

// 長安 on the evening the city runs: shops, lamps, ward walls, and 開遠門 at the far end.
// ward-plan.js says where everything stands. Everything here only draws it.
const {sin,cos,PI,abs,max,min,hypot,floor,pow}=Math;
const hash=(x,z)=>{const s=sin(x*127.1+z*311.7)*43758.5453;return s-floor(s)};
const red=0x7c2a1c,dark=0x3a241a,old=0x6b4a2e,pale=0x9a7a52,tile=0x34363b,cloths=[0x9c3a26,0x2f5570,0xb98a3a,0x5b6f3c,0xb9a988,0x6a3350];

// Lamps grow brighter as the sky goes dark. 1 at dusk, more at night.
const glow={value:1};
function textured(map,{lit=0,k=1.1,tint=0xffffff,rough=.9,side=T.FrontSide,spec=.5}={}){
  const m=new T.MeshStandardMaterial({map,color:tint,roughness:rough,metalness:0,envMapIntensity:spec,vertexColors:true,side});
  m.onBeforeCompile=s=>{
    s.uniforms.glow=glow;
    s.fragmentShader='uniform float glow;\n'+triplanar+s.fragmentShader
      .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
        normal=relief(-vViewPosition,normal,dot(texture2D(map,vMapUv).rgb,vec3(.5)),${k.toFixed(2)}*.07*(1.-smoothstep(10.,38.,length(vViewPosition))));`)
      .replace('#include <emissivemap_fragment>',lit?`vec3 w0=texture2D(map,vMapUv).rgb;float l0=dot(w0,vec3(.4,.4,.2)),warm=smoothstep(.06,.30,w0.r-w0.b);
        totalEmissiveRadiance+=w0*vec3(1.,.74,.45)*(smoothstep(.30,.85,l0)*warm*${(lit*2.6).toFixed(2)}+.22*smoothstep(.05,.4,l0))*glow;`:'#include <emissivemap_fragment>');
  };
  m.customProgramCacheKey=()=>`ward${lit}/${k}`;return m;
}
const shade=(g,v=1)=>{const n=g.attributes.position.count,a=new Float32Array(n*3);for(let i=0;i<n;i++){const k=typeof v==='function'?v(g.attributes.position,i):v;a[i*3]=a[i*3+1]=a[i*3+2]=k}g.setAttribute('color',new T.BufferAttribute(a,3));return g.index?g.toNonIndexed():g};

// A sheet of roof from an edge a-b up to c-d: it sags like cloth and its corners lift.
function slope(a,b,c,d,{nx=10,ny=6,sag=.16,lift=.5,size=3.1}={}){
  const p=[],uv=[],idx=[],A=new T.Vector3(),B=new T.Vector3(),la=a.distanceTo(b),lc=c.distanceTo(d),L=a.clone().add(b).sub(c).sub(d).length()/2;
  for(let j=0;j<=ny;j++)for(let i=0;i<=nx;i++){const u=i/nx,v=j/ny;A.lerpVectors(a,b,u);B.lerpVectors(d,c,u);A.lerp(B,v);
    const e=abs(u*2-1);A.y+=-sag*L*.25*sin(PI*v)+lift*pow(e,7)*(1-v)*(1-v);p.push(A.x,A.y,A.z);const w=la+(lc-la)*v;uv.push((u-.5)*w/size,v*L/size);
    if(i&&j){const k=j*(nx+1)+i;idx.push(k-nx-2,k-nx-1,k,k-nx-2,k,k-1)}}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();
  return shade(g,(q,i)=>.72+.28*min(1,floor(i/(nx+1))/ny*1.6+.2));
}
const V=(x,y,z)=>new T.Vector3(x,y,z);
// Two slopes and a ridge. f, b: how far the eaves reach before and behind; y to the eaves.
function gable(o,w,y,f,b,rise,{lift=.28}={}){
  const x=w/2+.45,m=(f-b)/2,L=[slope(V(-x,y,f),V(x,y,f),V(x,y+rise,m),V(-x,y+rise,m),{lift}),slope(V(x,y,-b),V(-x,y,-b),V(-x,y+rise,m),V(x,y+rise,m),{lift})];
  o.roof.push(...L);
  o.plain.push(box(w+.9,.34,.3,0,y+rise+.1,m,tile),box(w+1,.12,.42,0,y+rise+.3,m,0x26282c));for(const s of [-1,1])o.plain.push(box(.26,.62,.34,s*(w/2+.42),y+rise+.36,m,0x26282c));
  // the eaves seen from under: rafters
  for(let i=-7;i<=7;i++)o.plain.push(box(.09,.1,1.5,i*w/15.2,y-.06,f-.82,dark,0,0,.26));
  o.plain.push(box(w+.8,.1,.1,0,y-.02,f-.05,0x24262a));
}
function hip(o,w,d,y,rise,ridge,{lift=1,z=0,x=0,nx=18}={}){
  const a=w/2,b=d/2,r=ridge/2,q=(X,Y,Z)=>V(X+x,Y,Z+z),O={lift,nx,ny:7,sag:.3};
  o.roof.push(slope(q(-a,y,b),q(a,y,b),q(r,y+rise,0),q(-r,y+rise,0),O),slope(q(a,y,-b),q(-a,y,-b),q(-r,y+rise,0),q(r,y+rise,0),O),slope(q(a,y,b),q(a,y,-b),q(r,y+rise,0),q(r,y+rise,0),{...O,nx:10}),slope(q(-a,y,-b),q(-a,y,b),q(-r,y+rise,0),q(-r,y+rise,0),{...O,nx:10}));
  o.plain.push(box(ridge+.5,.5,.42,x,y+rise+.16,z,tile));for(const s of [-1,1])o.plain.push(box(.42,1.1,.5,x+s*(r+.1),y+rise+.5,z,0x26282c,0,s*.2));
  o.plain.push(box(w-1.2,.3,d-1.2,x,y-.12,z,dark));
}
const quad=(w,h,x,y,z,[u0,u1,v0,v1]=[0,1,0,1])=>{const g=new T.PlaneGeometry(w,h).translate(x,y,z),u=g.attributes.uv;for(let i=0;i<4;i++)u.setXY(i,u0+(u1-u0)*u.getX(i),v0+(v1-v0)*u.getY(i));return shade(g)};
const sheet=(w,h,d,x,y,z,size=3)=>{const g=new T.BoxGeometry(w,h,d).translate(x,y,z),p=g.attributes.position,n=g.attributes.normal,u=g.attributes.uv;for(let i=0;i<p.count;i++)abs(n.getX(i))>.5?u.setXY(i,p.getZ(i)/size,p.getY(i)/size):abs(n.getY(i))>.5?u.setXY(i,p.getX(i)/size,p.getZ(i)/size):u.setXY(i,p.getX(i)/size,p.getY(i)/size);
  return shade(g,(q,i)=>.62+.38*min(1,q.getY(i)/2.4))};
const pot=(x,z,s=1,c=0x6b4530)=>{const g=new T.LatheGeometry([[.001,0],[.17,0],[.27,.2],[.29,.36],[.22,.52],[.12,.58],[.15,.64],[.1,.64]].map(p=>new T.Vector2(...p)),18);return tone(g.scale(s,s,s).translate(x,0,z),c)};
const basket=(x,z,c,s=1)=>[tone(new T.CylinderGeometry(.32*s,.24*s,.3*s,10).translate(x,.15*s,z),0x8f7442),tone(new T.SphereGeometry(.28*s,9,5,0,7,0,1.5).scale(1,.5,1).translate(x,.28*s,z),c)];
const wheel=(r=.62)=>{const l=[tone(new T.TorusGeometry(r,.06,6,20),0x4a3020),tone(new T.CylinderGeometry(.11,.11,.2,8).rotateX(PI/2),dark)];for(let i=0;i<8;i++)l.push(box(.05,r*2,.05,0,0,0,old,0,i*PI/8));return l.map(g=>g.rotateY(PI/2))};
function cart(load_=0){
  const l=[];for(let i=-3;i<=3;i++)l.push(box(.25,.07,2.3,i*.26,.74,0,i%2?old:pale));
  for(const s of [-1,1]){l.push(box(.08,.1,4,s*.72,.68,.8,old),box(.06,.1,2.3,s*.88,1.24,0,old));for(let k=0;k<5;k++)l.push(box(.06,.54,.06,s*.88,1,-1+k*.5,pale));l.push(...wheel().map(g=>g.translate(s*1.02,.62,-.1)))}
  for(let i=0;i<5;i++)l.push(load_%2?tone(new T.CylinderGeometry(.16,.16,1.5,9).rotateZ(PI/2).translate(0,.95+(i>2?.28:0),-.8+(i>2?i-2.5:i)*.4),cloths[(i+load_)%6]):tone(new T.SphereGeometry(.38,9,7).scale(1,.75,1.1).translate(i%2?.38:-.38,1+(i>3?.4:0),-.7+floor(i/2)*.7),0x9c8658));
  return l;
}
// A word on cloth or on a board.
function board(word,{bg='#4a2018',ink='#f0c868',rim='#b98a3a',tall=false}={}){
  const c=document.createElement('canvas');c.width=tall?128:256;c.height=tall?256:112;const g=c.getContext('2d');g.fillStyle=bg;g.fillRect(0,0,c.width,c.height);for(let i=0;i<60;i++){g.fillStyle=`rgba(0,0,0,${.05+.1*hash(i,1)})`;g.fillRect(hash(i,2)*c.width,hash(i,3)*c.height,tall?2:40,tall?40:2)}
  if(rim){g.strokeStyle=rim;g.lineWidth=8;g.strokeRect(5,5,c.width-10,c.height-10)}g.fillStyle=ink;g.textAlign='center';g.textBaseline='middle';const n=[...word].length;g.font=`bold ${tall?(n>1?92:100):78}px "Kaiti TC","BiauKai","STKaiti",serif`;
  if(tall)[...word].forEach((w,i)=>g.fillText(w,64,128+(i-(n-1)/2)*96));else g.fillText(word,128,60);const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;return t;
}
// Shop flags that stir in the wind, one draw for each word.
function flags(scene,word,list,o){
  const m=new T.MeshStandardMaterial({map:board(word,{tall:true,...o}),side:T.DoubleSide,roughness:.9,emissive:0xffffff,emissiveIntensity:.10});m.emissiveMap=m.map;
  m.onBeforeCompile=s=>{s.uniforms.wind=breeze;s.vertexShader='uniform float wind;\n'+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
    float k=1.-uv.y,ph=wind*2.4+instanceMatrix[3].x+instanceMatrix[3].z;transformed.z+=k*(.16*sin(ph-k*3.)+.05*sin(ph*2.3-k*7.));transformed.x+=k*.05*sin(ph*.8);`);
    s.fragmentShader=s.fragmentShader.replace('#include <map_fragment>','diffuseColor*=texture2D(map,vec2(gl_FrontFacing?vMapUv.x:1.-vMapUv.x,vMapUv.y));')};
  const g=new T.PlaneGeometry(.78,1.6,4,8).translate(0,-.8,0),mesh=new T.InstancedMesh(g,m,list.length),q=new T.Object3D();
  list.forEach(([x,y,z,r],i)=>{q.position.set(x,y,z);q.rotation.y=r;q.updateMatrix();mesh.setMatrixAt(i,q.matrix)});mesh.castShadow=true;mesh.frustumCulled=false;scene.add(mesh);
}
// Paper lamps: the thing itself, and the light it throws on the ground.
function lamps(scene,list,pools){
  const g=mergeGeometries([new T.SphereGeometry(.2,12,9).scale(1,1.35,1)]),m=new T.MeshBasicMaterial({color:0xffffff,fog:true});
  m.onBeforeCompile=s=>{s.uniforms.glow=glow;s.vertexShader='varying float up;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nup=position.y;');
    s.fragmentShader='uniform float glow;varying float up;\n'+s.fragmentShader.replace('#include <color_fragment>','float rib=.86+.14*smoothstep(-.4,.4,sin(up*70.));diffuseColor.rgb=mix(vec3(.80,.22,.05),vec3(1.,.52,.17),smoothstep(.27,.02,abs(up+.03)))*rib*(.80+.42*glow);')};
  const mesh=new T.InstancedMesh(g,m,list.length),caps=new T.InstancedMesh(mergeGeometries([rod(.1,.05,0,.25,0,0x2a1a12),rod(.1,.05,0,-.3,0,0x2a1a12),rod(.008,.5,0,.3,0,0x2a1a12),rod(.02,.26,0,-.56,0,0x9c2a1c,{top:.05})]),solidMat(),list.length),q=new T.Object3D();
  list.forEach(([x,y,z,s=1],i)=>{q.position.set(x,y,z);q.scale.setScalar(s);q.updateMatrix();mesh.setMatrixAt(i,q.matrix);caps.setMatrixAt(i,q.matrix)});mesh.frustumCulled=caps.frustumCulled=false;scene.add(mesh,caps);
  const L=pools.map(([x,z,r,k=1])=>{const g=new T.PlaneGeometry(r*2,r*2).rotateX(-PI/2).translate(x,.035,z);const a=new Float32Array(12).fill(k);g.setAttribute('color',new T.BufferAttribute(a,3));return g});
  const pm=new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,uniforms:{glow,t:breeze},polygonOffset:true,polygonOffsetFactor:-2,vertexShader:'attribute vec3 color;varying vec2 w;varying float k;varying float far;void main(){w=uv*2.-1.;k=color.r;vec4 v=modelViewMatrix*vec4(position,1.);far=-v.z;gl_Position=projectionMatrix*v;}',
    fragmentShader:'uniform float glow,t;varying vec2 w;varying float k,far;void main(){float r=length(w),a=pow(max(0.,1.-r),1.7)*k*(.92+.08*sin(t*7.+k*40.));gl_FragColor=vec4(vec3(1.,.46,.15)*a*.34*glow*(1.-smoothstep(60.,130.,far)),1.);}'});
  const p=new T.Mesh(mergeGeometries(L),pm);p.frustumCulled=false;p.renderOrder=1;scene.add(p);
}

function ground(scene,dirt){
  const g=new T.PlaneGeometry(260,330).rotateX(-PI/2).translate(0,0,-30),m=new T.MeshStandardMaterial({roughness:.97,metalness:0,envMapIntensity:.5});
  m.onBeforeCompile=s=>{
    s.uniforms.dirt={value:dirt};s.vertexShader='varying vec3 at;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nat=position;');
    s.fragmentShader='varying vec3 at;uniform sampler2D dirt;float grainH=0.;\n'+triplanar+s.fragmentShader
      .replace('#include <color_fragment>',`
        vec2 q=at.xz;float far=smoothstep(14.,60.,length(vViewPosition));
        vec3 a=texture2D(dirt,q*.19).rgb,b=texture2D(dirt,vec2(q.y,-q.x)*.061+.3).rgb;
        vec3 c=mix(a*(.35+1.35*dot(b,vec3(.4))),b,.35*far);c=mix(c,vec3(dot(c,vec3(.36))),.42)*vec3(.92,.86,.82);grainH=dot(a,vec3(.5));
        float big=fb(q*.07),mid=fb(q*.31+4.);c*=mix(vec3(.66,.64,.64),vec3(1.10,1.08,1.04),big)*(.80+.36*mid);
        // Ruts up the middle and across the square, and the stone drain under the eaves.
        float edge=q.y>22.?12.:q.y>-26.?26.:15.,x=abs(q.x);
        float way=q.x+sin(q.y*.07)*1.4,r1=1.-smoothstep(.08,.30,abs(abs(way)-1.35+.2*(vn(q*.9)-.5))),r2=(1.-smoothstep(.08,.30,abs(abs(q.y-1.)-1.35+.2*(vn(q*.8)-.5))))*step(x,60.)*step(abs(q.y),9.);
        float rut=max(r1,r2)*(.45+.5*vn(q*vec2(2.,.5)));c*=1.-.36*rut;grainH-=rut*.35;
        float prints=smoothstep(.60,.74,vn(q*3.6))*(1.-far);c*=1.-.18*prints;grainH-=prints*.16;
        float d=edge-1.75-x;if(abs(q.y)<9.6&&q.y>-9.6)d=9.;float drain=1.-smoothstep(.22,.30,abs(d));c=mix(c,vec3(.035,.032,.03),drain*.9);
        float kerb=(1.-smoothstep(.42,.48,abs(d)))*(1.-drain);vec3 st=vec3(.33,.31,.29)*(.6+.8*fb(vec2(q.y*.5,q.x)*2.))*(.75+.25*smoothstep(.02,.06,abs(fract(q.y*.7)-.5)));c=mix(c,st,kerb);grainH=mix(grainH,.6,kerb);
        c*=.55+.45*smoothstep(-.2,2.4,edge-x+(abs(q.y)<9.6?9.:0.));
        float litter=smoothstep(.80,.86,vn(q*1.9+30.))*smoothstep(.5,.7,mid);c=mix(c,vec3(.46,.38,.22)*(.6+.6*vn(q*23.)),litter*.35*(1.-far));
        diffuseColor.rgb=c;`)
      .replace('#include <normal_fragment_maps>','#include <normal_fragment_maps>\nnormal=relief(-vViewPosition,normal,grainH,.085*(1.-smoothstep(12.,50.,length(vViewPosition))));');
  };
  const mesh=new T.Mesh(g,m);mesh.receiveShadow=true;scene.add(mesh);
}

// The city beyond the roofs we built: one painting, bent round us.
function skyline(scene){
  const map=load('city');const uniforms={map:{value:map},shade:{value:new T.Color(1,1,1)},haze:{value:new T.Color(0x8a6670)}},R=152;
  const m=new T.ShaderMaterial({transparent:true,depthWrite:false,fog:false,side:T.BackSide,uniforms,vertexShader:'varying vec2 w;void main(){w=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`uniform sampler2D map;uniform vec3 shade,haze;varying vec2 w;void main(){float u=w.x*3.4,f=abs(fract(u*.5)*2.-1.);vec4 c=texture2D(map,vec2(.02+.96*f,.30+w.y*.62));float a=smoothstep(1.,.62,w.y)*smoothstep(0.,.03,w.x)*smoothstep(1.,.97,w.x);
      float fire=smoothstep(.45,.8,c.r)*smoothstep(.25,.5,c.r-c.b)*step(w.y,.6);gl_FragColor=vec4(mix(c.rgb*1.5,haze,.30+.35*smoothstep(.2,.56,w.y))*shade+vec3(1.,.4,.1)*fire*.8,a);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`});
  // open toward the north, where the gate stands
  const g=new T.CylinderGeometry(R,R,58,60,1,true,PI+.62,2*PI-1.24).translate(0,15,-10),mesh=new T.Mesh(g,m);mesh.renderOrder=-5;mesh.frustumCulled=false;scene.add(mesh);return uniforms;
}

function shop(o,p,i,lampAt){
  const L={roof:[],plain:[],wine:[],silk:[],shut:[],wall:[],wood:[],pane:[]},{w,d,h,kind}=p,rnd=k=>hash(i*3.1+k,p.x+p.z),face=kind==='home'||kind==='cake'?'shut':kind,eaves=p.two?3.9:h;
  const room=kind==='home'||kind==='cake'?2.45:.06,tall=h+(p.two?3:0);L.wall.push(sheet(w,tall,d-room,0,tall/2,-(d+room)/2));if(room>1)L.wall.push(sheet(w,.75,room,0,eaves-.3,-room/2));
  // The painting of the front, cut a little differently for each house.
  const cut=kind==='shut'&&rnd(1)>.5?[.02,.98,.015,.92]:[.01,.99,.02,.92];
  if(kind==='home'||kind==='cake'){
    // An open kitchen: a counter, a dark room behind it, shelves.
    L.plain.push(box(w-.4,eaves-.2,.1,0,eaves/2,-2.4,0x1c120d),box(w-1,.12,.5,0,1.95,-2.2,old),box(w-1,.12,.5,0,2.7,-2.2,old));for(let k=0;k<9;k++){L.plain.push(pot((k-4)*.8,-2.2,.62,k%3?0x7a4e34:0xb9a988).translate(0,k%2?2.01:2.76,0))}
    L.wall.push(sheet(.5,eaves,2.6,-w/2+.25,eaves/2,-1.2),sheet(.5,eaves,2.6,w/2-.25,eaves/2,-1.2));L.wood.push(sheet(w-3,1,.6,-.7,.5,.1,2.2),sheet(w-2.9,.09,.85,-.7,1.04,.1,2.2));
    L.pane.push(quad(w-1.2,.8,0,eaves-.65,-2.2));
  }else L[face].push(quad(w,eaves+.1,0,eaves/2,.02,cut));
  // Posts stand a step before the wall and carry the eaves.
  L.plain.push(box(w+.2,.22,1.9,0,.1,.75,0x6d655c));const n=3;
  for(let k=0;k<=n;k++){const x=-w/2+.3+k*(w-.6)/n;L.plain.push(rod(.13,eaves-.35,x,.2,1.35,red,{n:9}),rod(.2,.14,x,.18,1.35,0x8a8278,{n:9}),box(.16,.2,.9,x,eaves-.28,1.1,red))}
  L.plain.push(box(w-.3,.26,.2,0,eaves-.34,1.35,red),box(w-.3,.08,.22,0,eaves-.56,1.35,0xb98a3a));
  if(p.two){
    for(const s of [0])L.roof.push(slope(V(-w/2-.4,eaves,2.05),V(w/2+.4,eaves,2.05),V(w/2+.2,eaves+.95,.05),V(-w/2-.2,eaves+.95,.05),{ny:3,lift:.22}));for(let k=-7;k<=7;k++)L.plain.push(box(.08,.1,1.2,k*w/15.2,eaves-.02,1.4,dark,0,0,.42));
    const y=eaves+.95;L.wood.push(sheet(w-.1,.7,.1,0,y+.35,.06,2.2));for(let k=0;k<4;k++){const x=-w/2+w/8+k*w/4;L.pane.push(quad(w/4-.34,1.55,x,y+1.45,.04));L.plain.push(box(.14,2.5,.14,x-w/8,y+1.2,.1,red))}L.plain.push(box(.14,2.5,.14,w/2,y+1.2,.1,red),box(w,.16,.2,0,y+2.36,.1,red),box(w,.1,.2,0,y+.68,.12,red));
    gable(L,w,y+2.5,1.3,d+.9,2.1);
  }else gable(L,w,eaves,2.05,d+.9,2.3);
  // Cloth over the counter.
  if(kind!=='shut'&&!p.two&&rnd(4)>.35||kind==='home'||kind==='cake'){const c=kind==='home'?0x8a3a2a:kind==='cake'?0xb9853a:cloths[floor(rnd(5)*6)];for(let k=0;k<8;k++)L.plain.push(box(w/8.6,.03,1.9,(k-3.5)*w/8.6,eaves-.95-.0,2.5,k%2?c:0xc9b892,0,0,.34));for(const s of [-1,1])L.plain.push(rod(.045,2.75,s*(w/2-.5),0,3.3,old))}
  // What stands before the door.
  const gear=floor(rnd(7)*4);if(kind==='wine'||kind==='home')for(let k=0;k<5;k++)L.plain.push(pot(-w/2+.9+k*.55+(k%2)*.1,2.1+.3*(k%2),1+.35*rnd(k+9),[0x6b4530,0x7a5236,0x4f3626][k%3]));
  if(kind==='silk')for(let k=0;k<7;k++)L.plain.push(tone(new T.CylinderGeometry(.13,.13,1.25,9).rotateZ(PI/2).translate(w/2-1.5,.5+.25*floor(k/3),1.95+.27*(k%3)),cloths[(k+i)%6]),box(1.6,.08,1,w/2-1.5,.36,2.2,old));
  if(gear===1||kind==='cake')for(let k=0;k<3;k++)L.plain.push(...basket(-w/2+1+k*.75,2.3,[0xc98a3a,0x8fa04a,0xb9653a][k]));
  if(gear===2)L.plain.push(box(1.5,.09,.36,.4,.45,2.4,old),box(.08,.42,.3,-.2,.22,2.4,old),box(.08,.42,.3,1,.22,2.4,old));
  if(gear===3)for(let k=0;k<3;k++)L.plain.push(box(.62,.5,.5,w/2-1-.7*(k%2),.28+.5*floor(k/2),2,k%2?old:pale,.2*k));
  const m=new T.Matrix4().makeRotationY(p.yaw).setPosition(p.x,0,p.z),q=V(0,0,0);
  for(const k in L)for(const g of L[k])o[k].push(g.applyMatrix4(m));
  const hang=kind==='shut'?[rnd(3)>.4?.1:0]:kind==='home'||kind==='cake'?[-2.6,2.6]:[-w/3,0,w/3];
  for(const x of hang)if(x!==0||kind!=='shut'){q.set(x,eaves-.95,1.85).applyMatrix4(m);lampAt.push([q.x,q.y,q.z,1+.25*rnd(x+20)])}
  q.set(0,0,2.6).applyMatrix4(m);o.pools.push([q.x,q.z,kind==='shut'?3.4:5.2,kind==='shut'?.45:1]);
  if(kind!=='shut'){const word={wine:'酒',silk:'布',home:'麵',cake:'餅'}[kind];q.set(w/2-.35,eaves-.15,2.45).applyMatrix4(m);(o.flags[word]??=[]).push([q.x,q.y,q.z,p.yaw+PI/2]);q.set(-w/2+.35,eaves-.15,2.45).applyMatrix4(m);if(kind==='home'||kind==='cake')o.flags[word].push([q.x,q.y,q.z,p.yaw+PI/2])}
}
// Houses behind the houses: only their roofs are ever seen.
function behind(o){
  for(let i=0;i<64;i++){const s=i%2?1:-1,z=76-floor(i/2)*6.4-2*hash(i,2),at=z>22?26:z>-30?44:30,x=s*(at+floor(hash(i,3)*3)*9+hash(i,4)*3),w=8+4*hash(i,5),L={roof:[],plain:[],wall:[]};if(abs(z)<12&&abs(x)<58)continue;
    gable(L,w,3.6+1.6*hash(i,6),3,3.6,2.1);L.plain.length=3;L.wall.push(sheet(w,5,6,0,2.2,-.3));const m=new T.Matrix4().makeRotationY(hash(i,7)>.5?PI/2:0).setPosition(x,0,z);for(const k in L)for(const g of L[k])o[k].push(g.applyMatrix4(m))}
  for(let i=0;i<9;i++){const L={roof:[],plain:[],wall:[]},x=-40+i*10;gable(L,9,4+hash(i,8),3,3.6,2.2);L.plain.length=3;L.wall.push(sheet(9,5,6,0,2.2,-.3));const m=new T.Matrix4().setPosition(x,0,76+4*hash(i,9));for(const k in L)for(const g of L[k])o[k].push(g.applyMatrix4(m))}
}
function wards(o){
  for(const [x0,z0,x1,z1] of walls){const L=hypot(x1-x0,z1-z0),n=max(1,Math.round(L/6)),r=Math.atan2(x1-x0,z1-z0)+PI/2;for(let i=0;i<n;i++){const k=(i+.5)/n,l=L/n,m=new T.Matrix4().makeRotationY(r).setPosition(x0+(x1-x0)*k,0,z0+(z1-z0)*k);
    const P=[sheet(l+.02,3.7,.9,0,1.85,0)],R=[slope(V(-l/2,3.6,.85),V(l/2,3.6,.85),V(l/2,4.25,0),V(-l/2,4.25,0),{lift:0,sag:0,nx:2,ny:2}),slope(V(l/2,3.6,-.85),V(-l/2,3.6,-.85),V(-l/2,4.25,0),V(l/2,4.25,0),{lift:0,sag:0,nx:2,ny:2})],B=[box(l,.2,.3,0,4.3,0,tile),box(l,.5,1,0,.2,0,0x5f564d)];
    for(const g of P)o.wall.push(g.applyMatrix4(m));for(const g of R)o.roof.push(g.applyMatrix4(m));for(const g of B)o.plain.push(g.applyMatrix4(m))}}
}
// 開遠門: three ways through a wall faced with brick, and a tower of two roofs above them.
function gate(scene,o,lampAt){
  const Z=gateZ,mat=stone(load('brick'),{scale:.27,fine:.011,tint:[1.75,1.6,1.5],top:[.36,.31,.27],k:1.3}),deep=10;
  const lump=(x0,x1,y0,y1,f=0)=>{const w=x1-x0,h=y1-y0,g=new T.BoxGeometry(w,h,deep+f*2,max(1,Math.ceil(w/3)),max(1,Math.ceil(h/2)),1),p=g.attributes.position;for(let i=0;i<p.count;i++){const y=p.getY(i)+(y0+y1)/2;p.setY(i,y);p.setX(i,p.getX(i)+(x0+x1)/2);p.setZ(i,Z-deep/2+p.getZ(i)*(1-.018*y))}g.computeVertexNormals();return shade(g.toNonIndexed(),.95)};
  const B=[lump(-90,-21,0,10.5),lump(21,90,0,10.5),lump(-21,-12.6,0,13,1.4),lump(12.6,21,0,13,1.4),lump(-7.6,-3.3,0,6.6,1.4),lump(3.3,7.6,0,6.6,1.4),lump(-12.6,12.6,6.6,13,1.4)].map(g=>{g.deleteAttribute('uv');return g});
  const wall=new T.Mesh(mergeGeometries(B),mat);wall.castShadow=wall.receiveShadow=true;scene.add(wall);
  const f=Z+1.4,L=o.plain;for(let x=-88;x<=88;x+=1.9)if(abs(x)>21.4)L.push(box(1.15,1.2,.8,x,11.1,Z-.5,0x6b6058));for(let x=-20;x<=20;x+=1.75)L.push(box(1.05,1.1,.7,x,13.5,f-.55,0x6b6058));
  for(const [x,w] of [[0,6.6],[-10.1,5],[10.1,5]]){L.push(box(w+.7,.5,1,x,6.5,f+.05,red),box(.4,6.6,1,x-w/2,3.2,f+.02,red),box(.4,6.6,1,x+w/2,3.2,f+.02,red),box(w,.3,deep,x,6.3,Z-deep/2,dark));for(let k=0;k<4;k++)L.push(box(.3,6.4,.5,x-w/2,3.1,Z-1-k*2.4,dark),box(.3,6.4,.5,x+w/2,3.1,Z-1-k*2.4,dark))}
  // The leaves of the doors.
  const leaf=(w,s)=>{const l=[box(w,6.2,.24,s*w/2,3.1,0,0x5a2418)];for(let a=0;a<4;a++)for(let b=0;b<6;b++)l.push(tone(new T.SphereGeometry(.1,7,5).translate(s*(w*(a+.5)/4),.7+b*.98,.15),0xc79a3c));l.push(box(w,.16,.3,s*w/2,1.2,0,0x3a1a12),box(w,.16,.3,s*w/2,4.8,0,0x3a1a12),tone(new T.TorusGeometry(.2,.035,6,14).translate(s*(w-.5),3,.2),0xc79a3c));return mergeGeometries(l)},door=solidMat(),hinges=[];
  for(const s of [-1,1]){const m=new T.Mesh(leaf(3.2,-s),door);m.position.set(s*3.2,0,Z-.6);m.castShadow=true;scene.add(m);hinges.push([m,s]);for(const x of [-10.1,10.1]){const c=new T.Mesh(leaf(2.4,-s),door);c.position.set(x+s*2.4,0,Z-.6);scene.add(c)}}
  // Tower.
  const tower=(w,d,y,h,n)=>{o.wall.push(sheet(w-3,h,d-3,0,y+h/2,Z-5));for(let i=0;i<=n;i++)for(const e of [-1,1])L.push(rod(.24,h,-w/2+.6+i*(w-1.2)/n,y,Z-5+e*(d/2-.6),red,{n:10}));
    for(let i=0;i<n;i++)o.pane.push(quad((w-3)/n-.5,h*.55,-w/2+1.5+(i+.5)*(w-3)/n,y+h*.48,Z-5+(d-3)/2+.04));for(const e of [-1,1]){L.push(box(w-1,.4,.4,0,y+h-.25,Z-5+e*(d/2-.6),red),box(w-.4,.14,.14,0,y+1,Z-5+e*(d/2-.25),red));for(let i=0;i<n*4;i++)L.push(box(.07,.9,.07,-w/2+.4+i*(w-.8)/(n*4-1),y+.5,Z-5+e*(d/2-.25),red))}
    for(let i=0;i<=n*2;i++)for(const e of [-1,1]){const x=-w/2+.6+i*(w-1.2)/(n*2);L.push(box(.34,.3,1.5,x,y+h+.05,Z-5+e*(d/2-.2),0x8a5a2c),box(1,.22,.4,x,y+h+.3,Z-5+e*(d/2),0x4d6a5c))}};
  tower(30,10,13,4.4,7);hip(o,36,15.5,17.8,2.6,24,{z:Z-5,lift:1.3});tower(23,7.6,20,3.4,6);hip(o,29.5,13.4,23.8,4.4,15,{z:Z-5,lift:1.5});
  for(let i=-3;i<=3;i++)if(i)lampAt.push([i*4,16.2,Z+1.2,2.1]);for(const x of [-5.4,5.4])lampAt.push([x,5.2,f+1,1.9]);
  const sign=new T.Mesh(new T.PlaneGeometry(6.2,2.3),new T.MeshStandardMaterial({map:board('開遠門',{bg:'#1d2a36'}),roughness:.7,emissive:0xffffff,emissiveIntensity:.35}));sign.material.emissiveMap=sign.material.map;sign.position.set(0,11.1,f+.16);sign.rotation.x=.05;scene.add(sign);
  return {set(k){for(const [m,s] of hinges)m.rotation.y=-s*k*1.45}};
}
function stuff(o,fires,lampAt){
  for(const [kind,x,z] of things){const L=[],r=hash(x,z)*6;let m=new T.Matrix4().makeRotationY(r).setPosition(x,0,z);
    if(kind==='cart')L.push(...cart(floor(hash(z,x)*4)));
    if(kind==='well'){L.push(tone(new T.CylinderGeometry(1,1.1,.8,8,1,true).translate(0,.4,0),0x8a8278),tone(new T.CylinderGeometry(.82,.82,.02,16).translate(0,.5,0),0x0c1014));for(const s of [-1,1])L.push(rod(.09,2.6,s*1.1,0,0,old));L.push(rod(.08,2.6,-1.3,2.2,0,old,{rz:-PI/2}),rod(.015,1.4,0,.9,0,0xa08a5c),tone(new T.CylinderGeometry(.2,.16,.3,10).translate(0,.9,0),old));for(let i=0;i<2;i++)L.push(box(3,.07,1,0,2.86,(i?-1:1)*.42,tile,0,0,(i?-1:1)*.5))}
    if(kind==='rack'){for(const s of [-1,1])L.push(rod(.05,2.3,s*1.5,0,0,old),box(.1,.1,1,s*1.5,.05,0,old));L.push(rod(.04,3.2,-1.6,2.25,0,old,{rz:-PI/2}));for(let i=0;i<5;i++)L.push(box(.5,1.5+.3*hash(i,x),.03,-1.15+i*.57,1.45,.02*(i%2),cloths[(i+floor(x))%6+0]||cloths[i]))}
    if(kind==='fire'){m=new T.Matrix4().setPosition(x,0,z);for(let i=0;i<3;i++)L.push(rod(.04,1.35,sin(i*2.1)*.32,0,cos(i*2.1)*.32,0x2a211c,{rx:-.2*cos(i*2.1),rz:.2*sin(i*2.1)}));L.push(tone(new T.CylinderGeometry(.42,.24,.36,10,1,true).translate(0,1.3,0),0x2a211c),tone(new T.CylinderGeometry(.36,.3,.1,10).translate(0,1.36,0),0x7a2a10));fires.push({x,z,y:1.38,r:.5,s:.85});o.pools.push([x,z,6.5,1.15])}
    if(kind==='oven'){m=new T.Matrix4().setPosition(x,0,z);L.push(tone(new T.SphereGeometry(1,18,12,0,7,0,PI/2).scale(1,1.15,1).translate(0,.35,0),0xa37a52),tone(new T.CylinderGeometry(1.05,1.12,.4,18).translate(0,.2,0),0x7a6a5a),tone(new T.CylinderGeometry(.3,.3,.2,12).translate(0,1.5,0),0x2a1a12),box(.62,.5,.2,-.98,.72,0,0x180c08,PI/2));for(let i=0;i<9;i++)L.push(tone(new T.CylinderGeometry(.17,.17,.05,12).rotateX(.1).translate(-.2+.36*(i%3),.98+.0*i,-1.75+.36*floor(i/3)),0xc98a42));L.push(box(1.4,.08,1.3,.15,.92,-1.4,old));for(const [a,b] of [[-.5,-1.95],[.8,-1.95],[-.5,-.85],[.8,-.85]])L.push(box(.08,.9,.08,a,.45,b,old));fires.push({x:x-.75,z,y:.60,r:.16,s:.42});o.pools.push([x-2,z,4,.9])}
    if(kind==='stall'){m=new T.Matrix4().setPosition(x,0,z);
      // 照月's stall: a stove with two great pots, tables, benches, bowls; some of it knocked over.
      L.push(box(1,.9,2.6,-.7,.45,0,0x8a7358),box(1.06,.08,2.66,-.7,.92,0,0x6d655c));for(const s of [-1,1])L.push(tone(new T.SphereGeometry(.5,16,8,0,7,PI/2,PI/2).scale(1,.6,1).translate(-.7,1.12,s*.62),0x24211f),tone(new T.TorusGeometry(.5,.035,6,20).rotateX(PI/2).translate(-.7,1.12,s*.62),0x3a3632),tone(new T.CylinderGeometry(.46,.46,.02,18).translate(-.7,1.06,s*.62),0xcdbd98));
      for(const [a,b] of [[1.1,-.9],[1.3,1.5]]){L.push(box(1,.07,.8,a,.74,b,old),box(.07,.74,.6,a-.36,.37,b,dark),box(.07,.74,.6,a+.36,.37,b,dark),box(.9,.06,.24,a,.42,b+.72,pale),box(.08,.42,.2,a-.3,.2,b+.72,old),box(.08,.42,.2,a+.3,.2,b+.72,old));for(let i=0;i<3;i++)L.push(tone(new T.CylinderGeometry(.1,.055,.08,12).translate(a-.28+i*.27,.82,b-.1+.14*(i%2)),0xd9d2bc))}
      L.push(box(1,.07,.8,1.3,.4,-2.2,old,.4,1.2),box(.9,.06,.24,.3,.06,-2.4,pale,.8));for(let i=0;i<4;i++)L.push(tone(new T.CylinderGeometry(.11,.06,.08,12).rotateX(1.4).rotateY(i*2).translate(.4+i*.35,.06,-1.7-.2*(i%2)),0xd9d2bc));o.pools.push([x+.4,z,5,1]);lampAt.push([x+.2,2.9,z-1.7,1.2],[x+.2,2.9,z+1.7,1.2]);
      for(const s of [-1,1])L.push(rod(.05,3.3,.2,0,s*1.7,old));L.push(rod(.04,3.4,.2,3.25,-1.7,old,{rx:PI/2}));fires.push({x:x-.2,z:z+.62,y:.12,r:.14,s:.5})}
    for(const g of L)o.plain.push(g.applyMatrix4(m))}
  // What is left lying when a whole city runs.
  const q=new T.Matrix4(),e=new T.Euler(),put=(g,x,y,z,a,b=0)=>o.plain.push(g.applyMatrix4(q.makeRotationFromEuler(e.set(0,a,b)).setPosition(x,y,z)));
  for(let i=0;i<84;i++){const z=62-160*hash(i,11),e0=z>22?10.2:z>-26?23:12.8,x=(hash(i,12)*2-1)*e0;if(shut(x,z)||abs(x)<3.5&&i%4)continue;const t=i%7,a=hash(i,13)*7;
    if(t===0)put(pot(0,0,.9,0x6b4530),x,.26,z,a,1.5);else if(t===1)put(box(.6,.45,.45,0,0,0,pale),x,.22,z,a,hash(i,14)>.6?.5:0);else if(t===2)for(const g of basket(0,0,[0xc98a3a,0x8fa04a][i%2],.9))put(g,x,.0,z,a);else if(t===3)put(tone(new T.CylinderGeometry(.13,.13,1.2,9).rotateZ(PI/2),cloths[i%6]),x,.13,z,a);else if(t===4)put(box(1.7,.02,.55,0,0,0,cloths[(i+2)%6]),x,.05,z,a);else if(t===5)put(box(1.3,.05,.2,0,0,0,old),x,.05,z,a);else put(tone(new T.CylinderGeometry(.1,.055,.07,10),0xd9d2bc),x,.05,z,a,1.2)}
}
export function createWard(scene,{low=false}={}){
  const o={roof:[],plain:[],wine:[],silk:[],shut:[],wall:[],wood:[],pane:[],pools:[],flags:{}},lampAt=[],fires=[];glow.value=1;
  ground(scene,load('dirt'));const far=skyline(scene);
  plots.forEach((p,i)=>shop(o,p,i,lampAt));behind(o);wards(o);stuff(o,fires,lampAt);const doors=gate(scene,o,lampAt);
  // Paper windows: painted once, lit from behind.
  const cv=document.createElement('canvas');cv.width=cv.height=256;const c=cv.getContext('2d');c.fillStyle='#e8b868';c.fillRect(0,0,256,256);for(let i=0;i<500;i++){c.fillStyle=`rgba(${i%2?'255,230,170':'120,60,20'},.06)`;c.fillRect(hash(i,1)*256,hash(i,2)*256,40,14)}c.strokeStyle='#4a2014';c.lineWidth=9;for(let i=0;i<=8;i++){c.beginPath();c.moveTo(i*32,0);c.lineTo(i*32,256);c.stroke()}for(const y of [0,52,128,204,256]){c.beginPath();c.moveTo(0,y);c.lineTo(256,y);c.stroke()}c.lineWidth=20;c.strokeRect(0,0,256,256);
  const pane=new T.CanvasTexture(cv);pane.colorSpace=T.SRGBColorSpace;pane.anisotropy=4;
  const tex=n=>{const t=load(n);t.wrapS=t.wrapT=T.RepeatWrapping;return t};
  const mats={roof:textured(tex('tiles'),{k:1.6,rough:.82,side:T.DoubleSide,tint:0xd6dae6}),wine:textured(load('shop-wine'),{lit:1}),silk:textured(load('shop-silk'),{lit:.9}),shut:textured(load('shop-shut'),{lit:1}),wall:textured(tex('plaster'),{k:1.2,tint:0xcfc2b4}),wood:textured(tex('boards'),{k:1.2}),pane:textured(pane,{lit:.62,k:.3}),plain:solidMat()};
  for(const k in mats){const L=o[k];if(!L.length)continue;const mesh=new T.Mesh(mergeGeometries(k==='plain'?L.map(g=>{if(g.attributes.uv)g.deleteAttribute('uv');return g}):L),mats[k]);mesh.castShadow=k==='roof'||k==='plain'||k==='wall';mesh.receiveShadow=true;scene.add(mesh)}
  for(const w in o.flags)flags(scene,w,o.flags[w],{酒:{bg:'#8c2a1c',ink:'#ffe9b0'},布:{bg:'#274a62',ink:'#f0e2c0'},麵:{bg:'#d9cba6',ink:'#3a1a12',rim:'#8c2a1c'},餅:{bg:'#b9853a',ink:'#3a1a12',rim:'#6a3318'}}[w]);
  lamps(scene,lampAt,o.pools);const flock=low?null:birds(scene);
  const smoke=smokes(scene,[[-58,4,-40,20,60,.9,.8],[64,4,8,24,70,.8,.8],[-70,4,46,22,60,.8,.75],[40,4,-72,14,44,1.1,.8],[-34,5,-8,9,34,1.2,.75],[18,5,92,16,50,.9,.75]]);
  for(const m of smoke){m.material.uniforms.dark.value.set(.05,.04,.045);m.material.uniforms.pale.value.set(.26,.18,.18)}
  const steam=smokes(scene,[[-9.4,1.1,40.4,.8,2.6,0,.22],[-9.4,1.1,41.6,.8,2.4,0,.2]]);for(const m of steam){m.material.uniforms.dark.value.set(.8,.75,.7);m.material.uniforms.pale.value.set(.95,.9,.85)}
  let open=0,want=0,time=0;doors.set(0);
  return {
    fires,
    // Over the street, or above the roofs. Never inside a house.
    sees:(a,b)=>b.y>9||!shut(b.x,b.z),
    doors(v,now){want=v;if(now){open=v;doors.set(v)}},
    mood(k){glow.value=1+.75*k;far.shade.value.setRGB(1-.72*k,1-.72*k,1-.58*k);far.haze.value.setRGB(.54-.36*k,.40-.27*k,.44-.22*k)},
    update(dt){time+=dt;flock?.(time);if(open!==want){open+=Math.sign(want-open)*min(abs(want-open),dt*.42);doors.set(open*open*(3-2*open))}}
  };
}
