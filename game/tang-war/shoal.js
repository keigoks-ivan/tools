import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { breeze } from './forge.js';
import { box, rod, tone, solidMat, height } from './land.js';
import { load, triplanar } from './gorge.js';
import { shore, sandy, clearings, tents, chief, outer, hearths, lanterns, boats, nets, carts } from './shoal-plan.js';

// 白沙渦 at night: a bend of the 渦水, white sand, reeds taller than a man, fishing boats pulled up
// on the bank, and seven thousand men asleep in their tents. shoal-plan.js says where everything
// stands; everything here only draws it.
const {sin,cos,PI,abs,max,min,floor,hypot}=Math;
const hash=(x,z)=>{const s=sin(x*127.1+z*311.7)*43758.5453;return s-floor(s)};
const wood=0x5a3c26,old=0x6b4a2e,pale=0x9a7a52,dark=0x2a1c14,rope=0x8a7656,paper=0xd8b070;
const glow={value:1},dawn={value:0};

// The ground: the same picture of earth as 潼關, bleached to sand by the water and turning to dry
// grass inland, with the cart road down the middle of the camp.
function ground(scene,low){
  const dirt=load('dirt'),g=new T.PlaneGeometry(440,440,low?160:300,low?160:300).rotateX(-PI/2),p=g.attributes.position;
  for(let i=0;i<p.count;i++)p.setY(i,height(p.getX(i),p.getZ(i)));
  g.computeVertexNormals();
  // How far from the water, baked into each corner, so the shader need not know the river's shape.
  const s=new Float32Array(p.count);for(let i=0;i<p.count;i++)s[i]=shore(p.getX(i),p.getZ(i));g.setAttribute('shore',new T.BufferAttribute(s,1));
  const m=new T.MeshStandardMaterial({roughness:.97,metalness:0,envMapIntensity:.5});
  m.onBeforeCompile=sh=>{
    Object.assign(sh.uniforms,{dirt:{value:dirt},dawn});
    sh.vertexShader='attribute float shore;varying float sd;varying vec3 at;\n'+sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nat=position;sd=shore;');
    sh.fragmentShader='varying vec3 at;varying float sd;uniform sampler2D dirt;uniform float dawn;float grainH=0.;\n'+triplanar+sh.fragmentShader
      .replace('#include <color_fragment>',`
        vec2 q=at.xz;float far=smoothstep(14.,60.,length(vViewPosition));
        vec3 a=texture2D(dirt,q*.23).rgb,b=texture2D(dirt,vec2(q.y,-q.x)*.071+.3).rgb;float lum=dot(a,vec3(.33));grainH=lum;
        float big=fb(q*.05),mid=fb(q*.31+4.),fine=vn(q*7.);
        // White sand by the water, with ripple marks the river left; grey grass further in.
        float sand=1.-smoothstep(5.,12.,sd+5.*(big-.5)+2.5*(mid-.5));
        vec3 sc=vec3(.74,.72,.66)*(.80+.30*lum)*(.92+.12*big);float ripple=.5+.5*sin(q.x*3.1+q.y*1.2+3.*vn(q*.6));sc*=1.-.07*ripple*sand*(1.-far);grainH+=ripple*.25*sand;
        vec3 gc=mix(vec3(.30,.32,.25),vec3(.40,.38,.27),mid)*(.62+.5*lum)*(.85+.25*fine);
        vec3 c=mix(gc,sc,sand);
        // Wet sand at the very edge, darker and shining a little.
        float wet=1.-smoothstep(.0,2.2,sd+.8*(fine-.5));c=mix(c,vec3(.40,.38,.34)*(.8+.3*lum),wet*.75);
        // The road down the middle, and the trodden ground of the camp.
        float road=q.x+sin(q.y*.05)*2.2+1.1*(vn(q*.15)-.5),worn=(1.-smoothstep(3.,7.5,abs(road)))*smoothstep(64.,52.,q.y)*smoothstep(-112.,-100.,q.y);
        float camp=smoothstep(40.,24.,abs(q.x))*smoothstep(36.,26.,q.y)*smoothstep(-98.,-88.,q.y)*(.35+.4*big);
        c=mix(c,vec3(.44,.40,.34)*(.7+.45*lum),max(worn*.8,camp*.55)*(1.-sand*.6));
        float rut=1.-smoothstep(.10,.34,abs(abs(road)-1.4+.25*(vn(q*.9)-.5)));c*=1.-.30*rut*worn;grainH-=rut*.3*worn;
        float prints=smoothstep(.58,.74,vn(q*3.4))*(worn+camp)*(1.-far);c*=1.-.16*prints;
        // Under water it goes dark fast.
        c*=1.-.7*smoothstep(-.3,-1.6,at.y);
        diffuseColor.rgb=c*c*(1.05+.35*sand);`)
      .replace('#include <roughnessmap_fragment>','float roughnessFactor=mix(.97,.55,1.-smoothstep(.0,2.,sd));')
      .replace('#include <normal_fragment_maps>','#include <normal_fragment_maps>\nnormal=relief(-vViewPosition,normal,grainH,.07*(1.-smoothstep(12.,50.,length(vViewPosition))));');
  };
  const mesh=new T.Mesh(g,m);mesh.receiveShadow=true;scene.add(mesh);
}

// The river: slow, dark, with the moon in it.
function river(scene){
  const m=new T.MeshStandardMaterial({color:0x1a2a36,roughness:.12,metalness:.0,envMapIntensity:1.2,transparent:true,opacity:.94});
  m.onBeforeCompile=s=>{s.uniforms.wind=breeze;s.uniforms.dawn=dawn;s.vertexShader='varying vec3 at;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nat=(modelMatrix*vec4(position,1.)).xyz;');
    s.fragmentShader='varying vec3 at;uniform float wind,dawn;\n'+triplanar+s.fragmentShader
      .replace('#include <color_fragment>','#include <color_fragment>\n{vec2 q=at.xz;float a=fb(vec2(q.x*.08,q.y*.03-wind*.05));diffuseColor.rgb=mix(vec3(.05,.09,.13),vec3(.10,.16,.20),a)*(1.+dawn*1.6);}')
      .replace('#include <normal_fragment_maps>',`{vec2 q=at.xz;vec2 f=vec2(wind*.35,-wind*.9);float a=vn(q*.7-f),b=vn(q*.7-f+vec2(.35,0.)),c=vn(q*.7-f+vec2(0.,.35)),e=vn(q*2.3-f*1.7),h=vn(q*2.3-f*1.7+vec2(.25,0.)),k=vn(q*2.3-f*1.7+vec2(0.,.25));
        normal=normalize(normal+(viewMatrix*vec4((a-b)*.55+(e-h)*.30,0.,(a-c)*.55+(e-k)*.30,0.)).xyz);}`)};
  const mesh=new T.Mesh(new T.PlaneGeometry(440,440).rotateX(-PI/2),m);mesh.position.y=-.55;mesh.receiveShadow=true;mesh.renderOrder=0;scene.add(mesh);
}

// Reeds: bundles of stalks, each with a pale plume that takes the moonlight.
function reeds(scene,low){
  const cv=document.createElement('canvas');cv.width=256;cv.height=512;const c=cv.getContext('2d');c.scale(2,2);
  for(let i=0;i<34;i++){let x=64+(hash(i,1)-.5)*22,y=256,a=-PI/2+(hash(i,2)-.5)*.75,L=130+110*hash(i,3);
    c.strokeStyle=`hsl(${40+hash(i,4)*16} ${22+hash(i,5)*16}% ${26+hash(i,6)*18}%)`;c.lineWidth=1.3;c.beginPath();c.moveTo(x,y);
    for(let k=0;k<8;k++){a+=(hash(i,k+7)-.5)*.08;x+=cos(a)*L/8;y+=sin(a)*L/8;c.lineTo(x,y)}c.stroke();
    // Leaves off the stalk.
    for(let k=0;k<3;k++){const t=.3+k*.2,lx=64+(x-64)*t,ly=256-(256-y)*t;c.strokeStyle=`hsl(${48+hash(i,k)*20} 24% ${24+hash(k,i)*14}%)`;c.lineWidth=1.8;c.beginPath();c.moveTo(lx,ly);c.quadraticCurveTo(lx+(hash(i,k+30)-.5)*40,ly-20,lx+(hash(i,k+40)-.5)*50,ly+12);c.stroke()}
    // The plume.
    if(hash(i,9)>.35){for(let k=0;k<16;k++){c.fillStyle=`hsla(${34+hash(i,10)*12} 22% ${50+hash(i,11)*14+k*.6}% / ${.75-k*.025})`;c.beginPath();c.ellipse(x+(hash(i,k+50)-.5)*8+k*.5,y+k*2.2,3.4-k*.15,2.2,a+PI/2+.3,0,7);c.fill()}}}
  const map=new T.CanvasTexture(cv);map.colorSpace=T.SRGBColorSpace;
  const g=mergeGeometries([0,PI/3,2*PI/3].map(a=>new T.PlaneGeometry(1.5,2.9).translate(0,1.42,0).rotateY(a))),n=g.attributes.normal;for(let i=0;i<n.count;i++)n.setXYZ(i,0,.8,.6);
  const m=new T.MeshStandardMaterial({map,alphaTest:.4,side:T.DoubleSide,roughness:1,emissive:0x2a2c30,emissiveMap:map,emissiveIntensity:.35});
  m.onBeforeCompile=s=>{s.uniforms.wind=breeze;s.vertexShader='uniform float wind;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nfloat g=wind*1.6+instanceMatrix[3].x*.21+instanceMatrix[3].z*.13;transformed.x+=position.y*position.y*.035*(sin(g)+.4*sin(g*2.3));transformed.z+=position.y*position.y*.02*cos(g*1.2);')};
  const L=[],N=low?1400:4200;
  for(let i=0;i<N*3&&L.length<N;i++){const x=-80+hash(i,71)*150,z=-150+hash(i,72)*230,d=shore(x,z);
    // Thick along the water, in the shallows too; patches in the low ground south where we come in.
    const bank=d>-3.5&&d<4.5+3*hash(i,73),south=z>34&&z<70&&abs(x+sin(z*.05)*2.2)>6&&hash(floor(x/7),floor(z/7))>.42,landing=abs(x)<9&&z<-96;
    if(!(bank||south)||landing||clearings.some(([a,b,r])=>hypot(x-a,z-b)<r))continue;L.push([x,height(x,z),z,.8+.6*hash(i,74)])}
  const mesh=new T.InstancedMesh(g,m,L.length),q=new T.Object3D();L.forEach(([x,y,z,r],i)=>{q.position.set(x,max(y,-.6)-.1,z);q.rotation.set((hash(i,1)-.5)*.12,hash(i,2)*7,(hash(i,3)-.5)*.12);q.scale.set(r,r*(.85+.3*hash(i,4)),r);q.updateMatrix();mesh.setMatrixAt(i,q.matrix)});
  mesh.frustumCulled=false;mesh.castShadow=true;mesh.receiveShadow=true;mesh.customDepthMaterial=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking,map,alphaTest:.4});scene.add(mesh);
}

function camp(o,fires,lampAt){
  const L=o.plain,cloth=[0x8a8274,0x767a7e,0x9a8c70,0x6a6660];
  const tent=(x,z,r,c,top=0x5a5650)=>{const s=r/2.1,y=height(x,z);
    L.push(tone(new T.CylinderGeometry(1.75*s,1.95*s,1.4*s,10,1,true).translate(x,y+.7*s,z),c),tone(new T.ConeGeometry(2.25*s,1.7*s,10,1,true).translate(x,y+2.2*s,z),top),box(.95*s,1.15*s,.1,x,y+.58*s,z+1.92*s,0x120e0c),rod(.035,1.3,x,y+2.9*s,z,wood));
    for(let k=0;k<4;k++){const a=k*PI/2+.4;L.push(rod(.012,2.6*s,x+cos(a)*2*s,y,z+sin(a)*2*s,rope,{rx:sin(a)*.9,rz:-cos(a)*.9,n:3}))}};
  for(const [x,z,r] of [...tents,...outer])tent(x,z,r,cloth[floor(hash(x,z)*4)]);
  // The tent of the man who keeps the camp, red, with his flag in front.
  {const [x,z,r]=chief,y=height(x,z);L.push(tone(new T.CylinderGeometry(r,r*1.06,2.6,16,1,true).translate(x,y+1.3,z),0x6a2a22),tone(new T.ConeGeometry(r*1.2,3,16,1,true).translate(x,y+4.1,z),0x2a2228),box(2,2.1,.1,x,y+1.05,z+r*1.02,0x120e0c));
    for(const s of [-1,1])L.push(rod(.09,6,x+s*3.2,y,z+r+1.6,dark),box(.5,.12,.12,x+s*3.2,y+5.9,z+r+1.6,dark))}
  // Fires burnt down to embers, and the sleepers' things round them.
  for(const [x,z] of hearths){const y=height(x,z);for(let k=0;k<8;k++){const a=k*PI/4;L.push(tone(new T.DodecahedronGeometry(.2,0).translate(x+cos(a)*.75,y+.08,z+sin(a)*.75),0x4a4440))}
    for(let k=0;k<3;k++)L.push(rod(.06,1.1,x,y,z,0x1a120c,{rz:PI/2,ry:k*1.05}).translate(0,.13,0));L.push(box(1.6,.04,1.6,x,y+.02,z,0x1a1410,hash(x,z)*3));
    fires.push({x,z,y:y+.15,r:.35,s:.45});lampAt.push([x,z,4.5]);
    // A pot on three sticks over some of them.
    if(hash(x,z)>.5){for(let k=0;k<3;k++){const a=k*2.1;L.push(rod(.03,1.5,x+cos(a)*.6,y,z+sin(a)*.6,old,{rx:-sin(a)*.38,rz:cos(a)*.38,n:4}))}L.push(tone(new T.SphereGeometry(.3,9,7).scale(1,.8,1).translate(x,y+.95,z),0x2a2826))}
    // Bedrolls, saddles, a rack of spears.
    for(let k=0;k<4;k++){const a=hash(x+k,z)*6.3,r=2.3+hash(k,x)*.9,bx=x+cos(a)*r,bz=z+sin(a)*r;L.push(tone(new T.CylinderGeometry(.2,.2,1.5,8).rotateZ(PI/2).rotateY(a).translate(bx,height(bx,bz)+.18,bz),[0x4a4238,0x3a3a40,0x5a4a3a][k%3]))}
    const rx=x+2.8,rz=z-1.5;for(let k=0;k<5;k++)L.push(rod(.022,2.9,rx-.6+k*.3,height(rx,rz),rz,pale,{rx:.2,n:4}));L.push(box(1.7,.08,.08,rx,height(rx,rz)+1.4,rz-.27,old))}
  // Lanterns on poles: the paper glows, the pole does not.
  for(const [x,z] of lanterns){const y=height(x,z);L.push(rod(.08,4.6,x,y,z,dark),box(.9,.07,.07,x,y+4.4,z,dark),rod(.012,.5,x+.4,y+3.9,z,rope,{n:3}));o.glow.push(tone(new T.CylinderGeometry(.26,.26,.62,10).translate(x+.4,y+3.6,z),paper));lampAt.push([x,z,7])}
  // Black 燕 standards in front of the chief's tent and at the way in.
  return [[-2,-82],[2,-82],[-7,28],[7,28]].map(([x,z])=>[x,z]);
}
// A fishing boat, bottom up or right way up, and the little ferries at the landing.
function boat(o,[x,z,r,s]){
  const L=o.plain,l=[],len=6.4,w=1.5;
  // Hull: two curved sides and a flat bottom.
  for(const k of [-1,1]){const g=new T.CylinderGeometry(len/2,len/2,.06,16,1,true,0,PI).rotateZ(PI/2).scale(1,.18,w/len*1.7);l.push(tone(g.translate(0,.55,k*w*.35),k>0?0x4a3424:0x3e2c1e))}
  l.push(box(len*.82,.08,w*.9,0,.12,0,0x3a2818));for(let i=-2;i<=2;i++)l.push(box(.12,.06,w*.95,i*1.1,.5,0,old));
  l.push(rod(.03,2.2,len*.38,.3,0,wood,{rz:-.5,n:4}),box(1.1,.6,1.3,-.6,.75,0,0x5a4a30));
  const m=new T.Matrix4().makeRotationY(r).scale(new T.Vector3(s,s,s)).setPosition(x,max(height(x,z),-.62),z);for(const g of l)L.push(g.applyMatrix4(m));
}
function shoreThings(o){
  const L=o.plain;
  for(const b of boats)boat(o,b);
  // The landing: a short jetty of planks on posts into the bend.
  for(let z=-100;z>-112;z-=.55)L.push(box(4,.1,.5,0,.1,z,(Math.round(z*7)%3)?old:wood));for(let z=-100;z>=-112;z-=3)for(const s of [-1,1])L.push(rod(.1,2,s*1.9,-1.6,z,dark));
  // Nets on poles, sagging, and a basket or two.
  for(const [x,z,r] of nets){const m=new T.Matrix4().makeRotationY(r).setPosition(x,height(x,z),z),l=[];for(let k=0;k<4;k++)l.push(rod(.05,2.3,0,0,(k-1.5)*2.4,old,{n:4}));
    const net=new T.PlaneGeometry(7.2,1.6,12,4);const p=net.attributes.position;for(let i=0;i<p.count;i++)p.setY(i,p.getY(i)-.25*cos(p.getX(i)*PI/2.4));l.push(tone(net.rotateY(PI/2).translate(0,1.4,0),0x2a2a26));
    for(const g of l)o.nets.push(g.applyMatrix4(m));L.push(tone(new T.CylinderGeometry(.35,.28,.5,9).translate(x+1,height(x,z)+.25,z+2),0x8a7044))}
  // Carts in a ring, with grain sacks.
  for(const [x,z,r] of carts){const l=[];for(let k=0;k<5;k++)l.push(box(1.7,.06,.17,0,.62,(k-2)*.24,k%2?old:wood));for(const s of [-1,1]){l.push(tone(new T.TorusGeometry(.55,.05,5,16).rotateY(PI/2).translate(0,.55,s*.7),wood));for(let k=0;k<3;k++)l.push(box(.04,1.05,.04,0,.55,s*.7,wood,0,0,k*PI/3))}
    l.push(box(.08,.08,2.4,-1.6,.5,0,old,0,.25));for(let k=0;k<4;k++)l.push(tone(new T.SphereGeometry(.34,8,6).scale(1.2,.7,1).translate(-.3+(k%2)*.6,.95+floor(k/2)*.32,(k%2?.2:-.2)),0x9c8658));
    const m=new T.Matrix4().makeRotationY(r).setPosition(x,height(x,z),z);for(const g of l)L.push(g.applyMatrix4(m))}
}
// Light on the ground under each fire and lantern.
function pools(scene,list){
  const L=list.map(([x,z,r])=>new T.PlaneGeometry(r*2,r*2).rotateX(-PI/2).translate(x,height(x,z)+.05,z));
  const pm=new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,uniforms:{glow,t:breeze},polygonOffset:true,polygonOffsetFactor:-2,
    vertexShader:'varying vec2 w;varying float far;void main(){w=uv*2.-1.;vec4 v=modelViewMatrix*vec4(position,1.);far=-v.z;gl_Position=projectionMatrix*v;}',
    fragmentShader:'uniform float glow,t;varying vec2 w;varying float far;void main(){float r=length(w),a=pow(max(0.,1.-r),1.8)*(.9+.1*sin(t*8.+w.x*3.));gl_FragColor=vec4(vec3(1.,.5,.18)*a*.26*glow*(1.-smoothstep(70.,150.,far)),1.);}'});
  const p=new T.Mesh(mergeGeometries(L),pm);p.frustumCulled=false;p.renderOrder=1;scene.add(p);
}
// Mist lying on the water and creeping up the sand.
function mist(scene){
  const m=new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{t:breeze,glow,dawn},
    vertexShader:'varying vec3 at;varying float far;void main(){vec4 w=modelMatrix*vec4(position,1.);at=w.xyz;vec4 v=viewMatrix*w;far=-v.z;gl_Position=projectionMatrix*v;}',
    fragmentShader:`varying vec3 at;varying float far;uniform float t,glow,dawn;${triplanar.slice(triplanar.indexOf('float h21'),triplanar.indexOf('// Light'))}
      void main(){vec2 q=at.xz*.035+vec2(t*.012,t*.006);float n=fb(q+1.3*vec2(fb(q*1.7+3.),fb(q*1.7+8.)));
        float water=smoothstep(-24.,-44.,at.x)+smoothstep(-96.,-112.,at.z);float a=smoothstep(.35,.8,n)*(.25+.55*clamp(water,0.,1.))*smoothstep(4.,18.,far);
        vec3 c=mix(vec3(.42,.50,.62)*.55,vec3(1.,.78,.6)*.9,dawn);gl_FragColor=vec4(c,a*(1.1-.5*dawn));
        #include <colorspace_fragment>
      }`});
  for(const [y,s] of [[.35,1],[1.2,.8]]){const p=new T.Mesh(new T.PlaneGeometry(320,320).rotateX(-PI/2),m);p.position.set(-20,y,-40);p.scale.setScalar(s);p.renderOrder=2;p.frustumCulled=false;scene.add(p)}
}
export function createShoal(scene,{low=false}={}){
  const o={plain:[],glow:[],nets:[]},fires=[],lampAt=[];glow.value=1;dawn.value=0;
  ground(scene,low);river(scene);reeds(scene,low);const flags=camp(o,fires,lampAt);shoreThings(o);
  const mesh=new T.Mesh(mergeGeometries(o.plain.map(g=>{if(g.attributes.uv)g.deleteAttribute('uv');return g.index?g.toNonIndexed():g})),solidMat());mesh.castShadow=mesh.receiveShadow=true;scene.add(mesh);
  const lit=new T.MeshStandardMaterial({vertexColors:true,roughness:.8,emissive:0xffa040,emissiveIntensity:2.2}),paperMesh=new T.Mesh(mergeGeometries(o.glow),lit);scene.add(paperMesh);
  const netMesh=new T.Mesh(mergeGeometries(o.nets.map(g=>g.index?g.toNonIndexed():g)),new T.MeshStandardMaterial({vertexColors:true,roughness:1,side:T.DoubleSide,transparent:true,opacity:.7}));scene.add(netMesh);
  pools(scene,lampAt);mist(scene);
  return {
    fires,flags,
    mood(k){glow.value=1-.6*k;dawn.value=k;lit.emissiveIntensity=2.2*(1-.75*k)},
    update(){}
  };
}
