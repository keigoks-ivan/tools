import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { breeze } from './forge.js';
import { createGorge, floor_ } from './gorge.js';
import { createWard } from './ward.js';
import { createSiege } from './siege.js';
import { solids as siegeSolids } from './siege-plan.js';
import { createShoal } from './shoal.js';
import { solids as shoalSolids, floor_ as shoalFloor, sandy, trees as shoalTrees } from './shoal-plan.js';
import { trees as wardTrees, solids as wardSolids } from './ward-plan.js';

// The fields we draw ourselves, by rule. Streets borrowed from our older game are in places.js.
const {sin,cos,PI,abs,max,min,hypot,random}=Math;
const tint=new T.Color();
export const sunlight=new T.Vector3(-.74,.40,-.46).normalize();
const V=(x,y,z)=>new T.Vector3(x,y,z).normalize();
// One row a place: light, air, earth and what stands on it. Colours are the painter's to change.
export const themes={
  xiangji:{sky:[[.95,.62,.33],[.33,.42,.58]],glow:[1,.50,.20],sun:[-.74,.40,-.46],light:[0xffc98a,3.5],hemi:[0xb9c8e6,0x7d5a36,.85],haze:0xd0a06a,fog:[55,245],
    grass:[[.42,.34,.13],[.60,.45,.19],[.30,.30,.12]],soil:[[.36,.25,.15],[.52,.38,.24]],leaves:['#d8951c','#c47418','#e8b338','#a5601a','#8a6a22'],trees:84,blades:8500,air:'leaf',temple:[-98,30],city:true,hills:[0x6f6a72,0x5f5348,0x54452c]},
  canyon:{sky:[[.97,.76,.48],[.34,.47,.64]],glow:[1,.66,.34],sun:[-.60,.46,.44],light:[0xffcf96,4.6],hemi:[0x9db8e6,0x7a5530,.62],haze:0xd9ad78,fog:[50,400],
    grass:[[.46,.35,.18],[.62,.49,.27],[.38,.34,.16]],soil:[[.50,.35,.20],[.66,.49,.31]],leaves:['#7a7a34'],trees:0,blades:11000,tuft:.52,air:'dust',hills:[0x9a7c5c,0x8d6d4a,0x7d5c3a],form:'canyon',gorge:true},
  // 長安 at dusk, and after curfew. See ward.js.
  ward:{sky:[[.98,.50,.30],[.25,.24,.46]],glow:[1,.40,.18],sun:[-.80,.27,.30],light:[0xff9a5c,3.0],hemi:[0x8a94dc,0x54402e,1.1],haze:0x84626c,fog:[42,235],
    grass:[[.3,.3,.2],[.3,.3,.2],[.3,.3,.2]],soil:[[.4,.3,.2],[.5,.4,.3]],leaves:['#4a5a2c','#3f4f28','#5c6a34','#6f6a30'],trees:8,blades:0,air:'ember',form:'flat',ward:true},
  curfew:{sky:[[.085,.045,.075],[.014,.022,.07]],glow:[.22,.09,.08],stars:.55,cloud:.16,sun:[.48,.62,.40],light:[0xa9bcff,2.9],hemi:[0x7480c4,0x5a3626,1.5],haze:0x241c2c,fog:[34,190]},
  // Only its air is used: what 潼關 turns into when the straw carts burn.
  smoke:{sky:[[.62,.30,.13],[.15,.10,.09]],glow:[1,.36,.10],sun:[-.60,.46,.44],light:[0xff9448,3.1],hemi:[0x8c6f66,0x5a3018,.66],haze:0x7d4a2a,fog:[30,170]},
  night:{sky:[[.16,.20,.34],[.02,.03,.09]],glow:[.22,.26,.42],stars:1,sun:[.45,.62,-.55],light:[0x9db8ff,1.5],hemi:[0x5a6ea6,0x2a2030,.95],haze:0x1a2136,fog:[30,170],
    grass:[[.20,.24,.18],[.28,.30,.22],[.16,.20,.16]],soil:[[.24,.22,.22],[.34,.31,.29]],leaves:['#2f4a3a','#25402f','#3a5a44','#1d3328'],trees:40,blades:5000,air:'ember',hills:[0x20283e,0x1a2134,0x141a28],wall:{z:49,word:'雍丘',dummies:true},houses:true},
  // 雍丘 on the fortieth night: the wall, the arrows, 令狐潮's camp. See siege.js.
  siege:{sky:[[.16,.20,.34],[.02,.03,.09]],glow:[.22,.26,.42],stars:1,sun:[.45,.62,-.55],light:[0x9db8ff,1.5],hemi:[0x5a6ea6,0x2a2030,.95],haze:0x1a2136,fog:[30,170],
    grass:[[.20,.24,.18],[.28,.30,.22],[.16,.20,.16]],soil:[[.24,.22,.22],[.34,.31,.29]],leaves:['#2f4a3a','#25402f','#3a5a44','#1d3328'],trees:0,blades:5000,air:'ember',hills:[0x20283e,0x1a2134,0x141a28],siege:true},
  // 白沙渦: the river bend, the reeds, the sleeping camp. See shoal.js.
  shoal:{sky:[[.14,.22,.30],[.02,.04,.10]],glow:[.30,.40,.52],stars:1,sun:[-.42,.60,-.50],light:[0xb4d0ff,1.7],hemi:[0x5c7aa8,0x1e2a2a,.95],haze:0x1c2c38,fog:[26,150],
    grass:[[.24,.24,.18],[.34,.32,.22],[.20,.20,.16]],soil:[[.22,.22,.22],[.32,.31,.29]],leaves:['#2c4a44','#24403a','#3a5a50','#1a302c'],trees:0,blades:9000,air:'ember',hills:[0x1e2c3c,0x182632,0x122028],form:'shoal',shoal:true,bare:(x,z)=>sandy(x,z)},
  plain:{sky:[[.86,.80,.66],[.36,.50,.68]],glow:[1,.85,.60],sun:[.50,.60,.45],light:[0xfff0d0,3.3],hemi:[0xc4d4ea,0x7a6a3c,.9],haze:0xc9c0a4,fog:[70,260],
    grass:[[.46,.43,.18],[.62,.55,.26],[.34,.38,.16]],soil:[[.40,.31,.20],[.55,.44,.29]],leaves:['#8a8f3a','#a89a3c','#6f7a30','#b8882c'],trees:60,blades:8000,air:'dust',hills:[0x8a93a0,0x7c8478,0x6d7050],wall:{z:68,word:'睢陽',broken:true},camp:-130},
  storm:{sky:[[.74,.56,.32],[.40,.32,.24]],glow:[.9,.66,.36],sun:[-.3,.75,-.4],light:[0xffd9a0,2.5],hemi:[0xc8b48c,0x6a5230,1],haze:0xb08a52,fog:[42,190],
    grass:[[.48,.38,.18],[.58,.46,.24],[.40,.34,.16]],soil:[[.44,.32,.18],[.60,.45,.27]],leaves:['#8a7a3a','#9a8a44','#6f6230'],trees:40,blades:6000,air:'sand',hills:[0x8a7048,0x7c6238,0x6d5530],form:'ford',river:'ford',bridge:[84,122],camp:-84},
  river:{sky:[[.97,.66,.42],[.40,.44,.60]],glow:[1,.48,.22],sun:[.78,.30,-.30],light:[0xffbe84,3.4],hemi:[0xb6c4e2,0x6a5038,.9],haze:0xcc9c74,fog:[60,240],
    grass:[[.40,.36,.18],[.55,.46,.24],[.30,.32,.16]],soil:[[.38,.28,.18],[.54,.41,.27]],leaves:['#c4742a','#a5601a','#8a6a22','#d8951c'],trees:54,blades:5000,air:'ember',hills:[0x7c7078,0x6a5c54,0x5c4c38],form:'river',river:'cross',bridge:[-54,16],wall:{z:60,word:'河陽'},camp:-112},
  temple:{sky:[[.70,.74,.78],[.34,.44,.58]],glow:[1,.86,.66],sun:[-.55,.50,.40],light:[0xffe8cc,3],hemi:[0xc2d0e4,0x5c5238,1],haze:0xb4b4ac,fog:[60,240],
    grass:[[.38,.38,.18],[.52,.48,.24],[.26,.32,.14]],soil:[[.36,.29,.20],[.50,.41,.29]],leaves:['#b8402a','#c4602a','#9a2f20','#d8862c'],trees:90,blades:8500,air:'leaf',hills:[0x6c7684,0x5c6468,0x4c5444],temple:[0,-128],camp:-106},
  steppe:{sky:[[.80,.86,.90],[.22,.44,.74]],glow:[1,.94,.80],sun:[-.45,.70,.35],light:[0xfff4dc,3.5],hemi:[0xc8dcf4,0x6c7a3c,1],haze:0xc4d0cc,fog:[80,300],
    grass:[[.42,.46,.17],[.60,.58,.25],[.30,.40,.15]],soil:[[.40,.34,.20],[.52,.45,.28]],leaves:['#c8b03a','#d8c04a','#a89a34'],trees:16,blades:12000,air:'seed',hills:[0x8c9cac,0x86947c,0x7c8a54],yurts:true},
  marsh:{sky:[[.14,.22,.30],[.02,.04,.10]],glow:[.30,.40,.52],stars:1,sun:[-.42,.60,-.50],light:[0xb4d0ff,1.7],hemi:[0x5c7aa8,0x1e2a2a,.95],haze:0x1c2c38,fog:[26,150],
    grass:[[.16,.24,.20],[.26,.32,.24],[.13,.20,.18]],soil:[[.18,.21,.21],[.28,.30,.28]],leaves:['#2c4a44','#24403a','#3a5a50','#1a302c'],trees:54,blades:12000,air:'ember',hills:[0x1e2c3c,0x182632,0x122028],river:'west',form:'marsh',camp:-104},
  dawn:{sky:[[.98,.70,.56],[.44,.52,.72]],glow:[1,.62,.40],sun:[.70,.34,-.42],light:[0xffd0a0,3.3],hemi:[0xc8ccec,0x7a6440,.95],haze:0xd8ab92,fog:[60,240],
    grass:[[.44,.44,.18],[.60,.56,.26],[.32,.38,.16]],soil:[[.42,.32,.20],[.56,.44,.29]],leaves:['#7a8f3a','#8f9a3c','#5f7a30','#a89a3c'],trees:50,blades:9000,air:'seed',hills:[0x9a8ea0,0x8c8284,0x7a7258],wall:{z:64,word:'睢陽'},camp:-112},
  shore:{sky:[[.82,.90,.92],[.30,.50,.74]],glow:[1,.95,.82],sun:[.52,.62,.36],light:[0xfff2d8,3.5],hemi:[0xc4dcf2,0x6a6c44,1],haze:0xc2d2d4,fog:[70,270],
    grass:[[.46,.46,.20],[.66,.58,.28],[.32,.40,.18]],soil:[[.44,.37,.25],[.60,.50,.34]],leaves:['#d8a83a','#c48a2a','#a89a34','#e8c04a'],trees:34,blades:14000,air:'leaf',hills:[0x92a0aa,0x84927e,0x76805a],form:'shore',river:'north',wall:{z:72,word:'河陽'}},
  snow:{sky:[[.84,.88,.94],[.50,.60,.74]],glow:[1,.94,.86],sun:[-.50,.42,.34],light:[0xfff0dc,2.5],hemi:[0xcfdcf2,0x7f8a9c,.8],haze:0xd2dbe6,fog:[44,200],
    grass:[[.62,.62,.60],[.80,.78,.72],[.52,.54,.56]],soil:[[.60,.64,.72],[.72,.76,.83]],leaves:['#eef3fa','#dfe7f2','#cfd8e6','#b8c2d0'],trees:96,blades:2600,air:'snow',hills:[0xb4c0d0,0xa6b2c4,0x98a4b4],camp:-124},
  hills:{sky:[[.96,.60,.40],[.34,.34,.54]],glow:[1,.46,.22],sun:[-.70,.26,-.40],light:[0xffb27a,2.9],hemi:[0xb0b4dc,0x5a4a3a,.9],haze:0xb88468,fog:[60,240],
    grass:[[.36,.36,.16],[.52,.46,.22],[.26,.32,.14]],soil:[[.36,.28,.19],[.50,.40,.27]],leaves:['#a83a22','#c45a24','#8a4a20','#d8862c'],trees:110,blades:9000,air:'ember',hills:[0x6c5c6c,0x5c4c54,0x4a3c3c],camp:-104},
  fort:{sky:[[.90,.84,.70],[.46,.52,.60]],glow:[1,.86,.62],sun:[.36,.66,.46],light:[0xffecc8,3.2],hemi:[0xd0d4dc,0x8a7448,.95],haze:0xd0bf9a,fog:[56,230],
    grass:[[.54,.46,.22],[.68,.57,.29],[.46,.42,.20]],soil:[[.50,.38,.24],[.66,.52,.34]],leaves:['#a89a44','#b8a04a','#8f8a3c'],trees:22,blades:7000,air:'dust',hills:[0xa89678,0x9c8862,0x8c7850],wall:{z:66,word:'奉天'},yurts:true}
};
const hash=(x,z)=>{const s=sin(x*127.1+z*311.7)*43758.5453;return s-Math.floor(s)};
const noise=(x,z)=>{const i=Math.floor(x),j=Math.floor(z),f=x-i,g=z-j,u=f*f*(3-2*f),v=g*g*(3-2*g);
  return (hash(i,j)*(1-u)+hash(i+1,j)*u)*(1-v)+(hash(i,j+1)*(1-u)+hash(i+1,j+1)*u)*v};
const smooth=(a,b,x)=>{const t=min(1,max(0,(x-a)/(b-a)));return t*t*(3-2*t)};
// Flat enough to fight on; it rises or falls away past the edge of the field.
const roll=(x,z,out)=>out*(6+9*noise(x*.03,z*.03)+(z>60?9:0))+out*noise(x*.11,z*.11)*2.2;
let area={w:46,n:-74,s:66};
const rim=(x,z)=>max(smooth(area.w+3,area.w+74,abs(x)),smooth(area.s+18,area.s+110,z));
const forms={
  flat:()=>0,
  plain:(x,z)=>roll(x,z,rim(x,z)),
  // 靈寶: the mountain on the right hand, 黃河 far below on the left. See gorge.js.
  canyon:floor_,
  shoal:(x,z)=>shoalFloor(x,z),
  river(x,z){const bank=smooth(19,9,z)*smooth(-58,-48,z),b=roll(x,z,rim(x,z));return b*(1-bank)-5*bank},
  // Reeds and still water on the left hand.
  marsh(x,z){const d=-x-area.w;return d>2?-4*smooth(2,12,d)+smooth(70,100,d)*(8+8*noise(x*.05,z*.05)):roll(x,z,rim(x,z))},
  // The great river across the north, close enough to wade in.
  shore(x,z){const bank=smooth(area.n-1,area.n-8,z)*smooth(area.n-76,area.n-62,z),b=roll(x,z,max(rim(x,z),smooth(area.n-80,area.n-120,z)));return b*(1-bank)-3.4*bank},
  ford(x,z){const bank=smooth(85,94,z)*smooth(128,118,z),b=roll(x,z,max(smooth(area.w+3,area.w+74,abs(x)),smooth(140,200,z)));return b*(1-bank)-5*bank}
};
let shape=forms.plain,borrowed=false;
export const height=(x,z)=>borrowed?0:shape(x,z);
export const level=()=>{borrowed=true};
const glsl=`float h2(vec2 p){vec3 q=fract(p.xyx*vec3(.1031,.103,.0973));q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
  float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+1.),f.x),f.y);}
  float f2(vec2 p){return n2(p)*.5+n2(p*2.1+7.)*.3+n2(p*4.3+3.)*.2;}
`;

function sky(scene,th){
  const rgb=c=>new T.Vector3(...c);
  const m=new T.ShaderMaterial({side:T.BackSide,depthWrite:false,fog:false,uniforms:{sun:{value:V(...th.sun)},time:breeze,low:{value:rgb(th.sky[0])},high:{value:rgb(th.sky[1])},glow:{value:rgb(th.glow)},stars:{value:th.stars||0},cloud:{value:th.cloud??1}},
    vertexShader:'varying vec3 d;void main(){d=position;vec4 p=projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position,1.);gl_Position=p.xyww;}',
    fragmentShader:`varying vec3 d;uniform vec3 sun,low,high,glow;uniform float time,stars,cloud;${glsl}
      void main(){vec3 n=normalize(d);float y=max(n.y,0.),s=max(0.,dot(n,sun));
        vec3 c=mix(low,high,smoothstep(0.,.5,y));
        c=mix(c,glow,pow(s,5.)*.55*(1.-y));c+=stars*vec3(.8,.9,1.)*step(.9965,h2(floor(n.xz/(n.y+.25)*90.)))*smoothstep(.05,.3,y);c+=glow*pow(s,40.)*.7+vec3(1.,.9,.7)*smoothstep(.9992,.9997,s)*5.;
        vec2 q=n.xz/(n.y+.12)*1.3+time*.006;float cl=f2(q*vec2(.8,1.9)),edge=smoothstep(.46,.78,cl)*smoothstep(.02,.22,n.y);
        vec3 lit=mix(vec3(.50,.36,.36),vec3(1.25,.80,.46),smoothstep(.75,.45,cl)*.6+pow(s,3.)*.6);
        c=mix(c,lit*cloud,edge*.8);gl_FragColor=vec4(c,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`});
  const mesh=new T.Mesh(new T.SphereGeometry(300,48,24),m);mesh.renderOrder=-10;mesh.frustumCulled=false;scene.add(mesh);return mesh;
}
function ground(scene,th,camps){
  const g=new T.PlaneGeometry(420,420,th.form?210:140,th.form?210:140).rotateX(-PI/2),p=g.attributes.position;
  for(let i=0;i<p.count;i++)p.setY(i,height(p.getX(i),p.getZ(i)));
  g.computeVertexNormals();
  const m=new T.MeshStandardMaterial({roughness:.96,metalness:0,envMapIntensity:.6});
  const v3=c=>new T.Vector3(...c),spots=[0,1,2].map(i=>camps[i]?new T.Vector2(camps[i].x,camps[i].z):new T.Vector2(999,999));
  m.onBeforeCompile=s=>{
    Object.assign(s.uniforms,{g1:{value:v3(th.grass[0])},g2:{value:v3(th.grass[1])},g3:{value:v3(th.grass[2])},s1:{value:v3(th.soil[0])},s2:{value:v3(th.soil[1])},k:{value:spots}});
    s.vertexShader='varying vec3 at;varying float up;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nat=position;up=normal.y;');
    s.fragmentShader='varying vec3 at;varying float up;uniform vec3 g1,g2,g3,s1,s2;uniform vec2 k[3];\n'+glsl+s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
      { vec2 p=at.xz;float a=f2(p*.11),b=n2(p*1.7),c=n2(p*9.);
        float road=1.-smoothstep(3.2,7.5,abs(p.x+sin(p.y*.06)*3.)+2.4*(n2(p*.5)-.5));
        float camp=0.;
        float near=1.-smoothstep(9.,26.,length(vViewPosition)),fine=mix(.5,n2(p*31.)*.6+n2(p*67.)*.4,near);
        for(int i=0;i<3;i++)camp=max(camp,1.-smoothstep(7.,13.,length(p-k[i])+2.*(n2(p*.6)-.5)));
        vec3 grass=mix(g1,g2,b);grass=mix(grass,g3,smoothstep(.5,.7,a)*.6);
        vec3 soil=mix(s1,s2,b*.6+c*.4);float steep=smoothstep(.86,.55,up);soil=mix(soil,s2*(.62+.5*n2(vec2(at.y*1.3+n2(p*.2)*3.,p.y*.05))),steep);
        float bare=max(max(max(road,camp),steep),smoothstep(.52,.66,f2(p*.17+9.)));
        bare=clamp(bare+(c-.5)*.35,0.,1.);
        vec3 g0=mix(grass,soil,bare)*(.86+.28*c);g0*=.74+.52*fine;float stone=smoothstep(.86,.90,n2(p*11.+40.))*near;g0*=1.-.28*smoothstep(.80,.86,n2(p*11.+40.))*near;g0=mix(g0,vec3(.46,.38,.30)*(.7+.5*fine),stone*.7);diffuseColor.rgb=g0*g0*1.5;
        float rut=smoothstep(.06,.0,abs(abs(p.x+sin(p.y*.06)*3.)-1.1)-.06)*road;diffuseColor.rgb*=1.-.28*rut;
      }`);
  };
  const mesh=new T.Mesh(g,m);mesh.receiveShadow=true;scene.add(mesh);
}
export const tone=(g,c)=>{const n=g.attributes.position.count,a=new Float32Array(n*3),k=new T.Color(c);for(let i=0;i<n;i++)k.toArray(a,i*3);g.setAttribute('color',new T.BufferAttribute(a,3));if(g.attributes.uv)g.deleteAttribute('uv');return g.index?g.toNonIndexed():g};
export const box=(w,h,d,x,y,z,c,ry=0,rz=0,rx=0)=>tone(new T.BoxGeometry(w,h,d).rotateX(rx).rotateZ(rz).rotateY(ry).translate(x,y,z),c);
export const rod=(r,h,x,y,z,c,{top=r,n=7,rx=0,rz=0,ry=0}={})=>tone(new T.CylinderGeometry(top,r,h,n).translate(0,h/2,0).rotateX(rx).rotateZ(rz).rotateY(ry).translate(x,y,z),c);
const wood=0x5b3d25,old=0x7a5a3a,rope=0xa08a5c,canvasTone=0xb09a74;
export const solidMat=()=>new T.MeshStandardMaterial({vertexColors:true,roughness:.9,side:T.DoubleSide});

function grass(scene,count,th,camps,F){
  const tip=th.grass[1].map(v=>min(1,v*1.45)),root=th.grass[0].map(v=>v*.7);
  const blades=[];
  for(let i=0;i<7;i++){const a=i*2.4,r=.05+.05*(i%3),h=.34+.16*(i%4)/3,g=new T.BufferGeometry(),x=sin(a)*r,z=cos(a)*r,l=.10;
    const w=.016,dx=cos(a)*w,dz=-sin(a)*w;
    g.setAttribute('position',new T.Float32BufferAttribute([x-dx,0,z-dz,x+dx,0,z+dz,x+sin(a)*l,h,z+cos(a)*l],3));
    g.setAttribute('color',new T.Float32BufferAttribute([...root,...root,...tip],3));g.setAttribute('normal',new T.Float32BufferAttribute([0,1,0,0,1,0,0,1,0],3));blades.push(g)}
  const g=mergeGeometries(blades),m=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:1});
  m.onBeforeCompile=s=>{s.uniforms.wind=breeze;s.vertexShader='uniform float wind;\n'+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
    float g=wind*2.2+instanceMatrix[3].x*.5+instanceMatrix[3].z*.3;transformed.x+=position.y*(.16+.22*sin(g)+.1*sin(g*2.7));transformed.z+=position.y*.1*cos(g*1.3);`)};
  const mesh=new T.InstancedMesh(g,m,count),q=new T.Object3D();let n=0;
  for(let t=0;t<count*8&&n<count;t++){
    const x=(random()*2-1)*(F.w+18),z=F.n-18+random()*(F.s-F.n+44);
    if(abs(x+sin(z*.06)*3)<6||camps.some(c=>hypot(x-c.x,z-c.z)<10)||abs(height(x,z))>9||height(x,z)<-.4||noise(x*.17+9,z*.17)>.56||th.bare?.(x,z))continue;
    q.position.set(x,height(x,z)-.02,z);q.rotation.y=random()*7;q.scale.setScalar((.7+random()*1.1)*(th.tuft||1));q.updateMatrix();mesh.setMatrixAt(n++,q.matrix);
  }
  mesh.count=n;mesh.receiveShadow=true;scene.add(mesh);
}
function trees(scene,count,th,F,spots){
  const trunk=[rod(.16,2.6,0,0,0,0x4a3524,{top:.09}),rod(.07,1.5,0,1.7,0,0x4a3524,{top:.03,rz:.7}),rod(.07,1.4,0,1.9,0,0x4a3524,{top:.03,rz:-.8,ry:1})];
  const wood3=mergeGeometries(trunk),cards=[];
  for(let i=0;i<46;i++){
    const u=hash(i,3)*2-1,a=i*2.4,k=Math.sqrt(1-u*u),R=1+.28*hash(i,5),n=new T.Vector3(k*sin(a),u,k*cos(a));
    const s=.95+.65*hash(i,9),q=new T.PlaneGeometry(s,s).rotateZ(hash(i,2)*6).rotateX(hash(i,4)*3).rotateY(hash(i,6)*6).translate(n.x*R*1.25,3.7+n.y*R*1.15,n.z*R*1.25);
    // Lit as one round crown, not as forty flat cards.
    for(let j=0;j<4;j++)q.attributes.normal.setXYZ(j,n.x,n.y*.8+.35,n.z);cards.push(q);
  }
  const crown=mergeGeometries(cards),cv=document.createElement('canvas');cv.width=cv.height=128;const x2=cv.getContext('2d');
  for(let i=0;i<150;i++){const a=random()*7,r=60*Math.sqrt(random());x2.save();x2.translate(64+sin(a)*r*.86,64+cos(a)*r*.86);x2.rotate(random()*7);x2.fillStyle=th.leaves[i%th.leaves.length];x2.beginPath();x2.ellipse(0,0,8,3.8,0,0,7);x2.fill();x2.restore()}
  const map=new T.CanvasTexture(cv);map.colorSpace=T.SRGBColorSpace;
  const bend=s=>{s.uniforms.wind=breeze;s.vertexShader='uniform float wind;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\ntransformed.x+=max(0.,position.y-2.)*.05*sin(wind*1.4+instanceMatrix[3].x+position.z);transformed.y+=.04*sin(wind*3.+position.x*5.)*step(2.4,position.y);')};
  const bark=solidMat(),leafy=new T.MeshStandardMaterial({map,alphaTest:.45,side:T.DoubleSide,roughness:.9,emissive:new T.Color(th.leaves[0]).multiplyScalar(.16),emissiveIntensity:th.stars?.1:1});bark.onBeforeCompile=bend;leafy.onBeforeCompile=bend;
  // The moon behind a tree glanced off its leaves and turned them white.
  if(th.ward){leafy.onBeforeCompile=sh=>{bend(sh);sh.fragmentShader=sh.fragmentShader.replace('#include <lights_fragment_end>','#include <lights_fragment_end>\nreflectedLight.directSpecular*=.06;')};leafy.customProgramCacheKey=()=>'ward-leaf'}
  const stems=new T.InstancedMesh(wood3,bark,count);
  const mesh=new T.InstancedMesh(crown,leafy,count),q=new T.Object3D(),c=new T.Color();
  for(let i=0;i<count;i++){
    const s=i%2?1:-1,x=s*(F.w+5+random()*46),z=F.n-16+random()*(F.s-F.n+50);
    if(th.temple&&th.temple[0]<-50&&s<0&&abs(z-30)<26&&x<-56){q.position.set(-100-random()*20,0,z)}else q.position.set(x,0,z);
    if(spots)q.position.set(...[spots[i][0],0,spots[i][1]]);else if(height(x,z)<-.5){q.position.x=999}
    q.position.y=height(q.position.x,q.position.z)-.1;q.rotation.y=random()*7;q.scale.setScalar(1+random()*1.1);q.updateMatrix();mesh.setMatrixAt(i,q.matrix);stems.setMatrixAt(i,q.matrix);mesh.setColorAt(i,c.setHSL(.1,.06,.78+random()*.2));
  }
  mesh.castShadow=stems.castShadow=true;mesh.customDepthMaterial=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking,map,alphaTest:.45});scene.add(mesh,stems);
}
// 善導塔: a square brick tower of thirteen close eaves, beside the hall it belongs to.
function temple(scene,[tx,tz]){
  const L=[],brick=0xa98255,dark=0x6b4a30,tile=0x4a4644,red=0x8a2f20,cream=0xc9b48c;
  L.push(box(9,2.4,9,0,1.2,0,0x8a7558),box(9,6,9,0,-3,0,0x8a7558));
  let y=2.4,w=6.2;
  L.push(box(w,6,w,0,y+3,0,brick));
  for(const r of [0,PI/2,PI,-PI/2])L.push(box(1.4,2.8,.2,sin(r)*w/2,y+1.4,cos(r)*w/2,0x2a1b12,r));
  y+=6;
  for(let i=0;i<12;i++){
    for(let k=0;k<3;k++)L.push(box(w+.3+k*.35,.14,w+.3+k*.35,0,y+.07+k*.14,0,k===2?dark:brick));
    y+=.42;w*=.955-.004*i;const h=1.75-.085*i;L.push(box(w,h,w,0,y+h/2,0,brick));
    for(const r of [0,PI/2,PI,-PI/2])L.push(box(.5,h*.55,.12,sin(r)*w/2,y+h*.5,cos(r)*w/2,0x2a1b12,r));
    y+=h;
  }
  L.push(tone(new T.ConeGeometry(w*.75,1.6,4).rotateY(PI/4).translate(0,y+.8,0),dark),rod(.16,3,0,y+1,0,0xb98a3a,{top:.03}));
  // Main hall.
  const hx=-3,hz=20;
  L.push(box(20,1.4,13,hx,.7,hz,0x9a8668),box(20,6,13,hx,-3,hz,0x9a8668),box(16,4.6,9,hx,3.7,hz,cream));
  for(let i=0;i<7;i++)for(const s of [-1,1])L.push(rod(.26,4.8,hx-8.4+i*2.8,1.4,hz+s*5.4,red));
  for(let i=0;i<9;i++){const t=i/8;L.push(box(21-t*8,.34,13.6-t*13,hx,6.2+t*3.1+.5*t*t,hz,tile))}
  L.push(box(13.4,.6,.6,hx,10,hz,0x3a3736));
  for(const s of [-1,1])L.push(box(.5,1.5,.5,hx+s*6.6,10.5,hz,0x3a3736));
  for(let i=0;i<14;i++)// Walls and footings go well down: the ground slopes away beneath them.
    L.push(box(5.6,9.1,.5,12-.05*i,-2.45,-26+i*5.6,cream,PI/2),box(5.7,.28,.95,12-.05*i,2.2,-26+i*5.6,tile,PI/2));
  const g=mergeGeometries(L.map(x=>x.attributes.normal?x:x));const mesh=new T.Mesh(g,solidMat());
  mesh.position.set(tx,height(tx,tz)+.2,tz);mesh.castShadow=mesh.receiveShadow=true;scene.add(mesh);
}
const peaks=[];
function ranges(scene,th){
  peaks.length=0;
  // 終南山 to the south, and the walls of 長安 far to the north.
  const layer=(r,tall,color,from,to,seed)=>{
    const n=170,rows=7,p=[],col=[],idx=[],top=new T.Color(color),mist=new T.Color(th.haze),c=new T.Color();
    for(let i=0;i<=n;i++)for(let j=0;j<=rows;j++){
      const a=from+(to-from)*i/n,v=j/rows,h=tall*(.30+.62*noise(i*.10+seed,seed)+.20*noise(i*.34,seed+4)+.10*noise(i*.9,seed+8))*smooth(0,.16,i/n)*smooth(0,.16,1-i/n),slope=noise(i*.34+v*2.4,seed+v*3+20);
      p.push(sin(a)*(r-v*-18),-6+(h+6)*v,cos(a)*(r-v*-18));
      c.copy(top).multiplyScalar(.72+.62*slope).lerp(mist,.22+.62*(1-v)**1.4);col.push(c.r,c.g,c.b);
      if(i&&j){const k=i*(rows+1)+j;idx.push(k-rows-2,k-rows-1,k-1,k-1,k-rows-1,k)}
    }
    const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('color',new T.Float32BufferAttribute(col,3));g.setIndex(idx);
    const m=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,fog:false});peaks.push(m);scene.add(new T.Mesh(g,m));
  };
  const [far,mid,low]=th.hills,all=th.city?2.1:PI;
  layer(268,74,far,-all,all,3);layer(242,46,mid,-all+.1,all-.1,9);layer(216,25,low,-all+.2,all-.2,17);if(!th.city)return;
  const L=[],c=0xb98f62,d=0xab8058,z=-242;
  L.push(box(340,15,6,0,5,z,c));
  for(let i=-28;i<=28;i++)L.push(box(3,2,6.4,i*6,13.5,z,c));
  for(const x of [-120,-60,0,60,120]){
    const big=x===0?1.5:1;L.push(box(26*big,18*big,10,x,7*big,z+1,d));L.push(box(20*big,7*big,8,x,19*big,z+1,0xa97253));
    for(let k=0;k<2;k++)for(let i=0;i<5;i++){const t=i/4;L.push(box((27-k*6-t*8)*big,.7*big,(13-t*11),x,(23+k*5+t*3)*big,z+1,0x94705a))}
    L.push(box(14*big,4*big,7,x,26.4*big,z+1,0xa97253));
  }
  const m=new T.MeshBasicMaterial({vertexColors:true,fog:false,transparent:true,opacity:1});m.color.setRGB(1.0,.96,.92);
  scene.add(new T.Mesh(mergeGeometries(L),m));
}
const clothMat=(tint,word)=>{
  const c=document.createElement('canvas');c.width=128;c.height=256;const g=c.getContext('2d');
  g.fillStyle='#'+tint.toString(16).padStart(6,'0');g.fillRect(0,0,128,256);g.fillStyle='rgba(0,0,0,.16)';for(let i=0;i<40;i++)g.fillRect(random()*128,random()*256,random()*20,1);
  g.strokeStyle='#caa04a';g.lineWidth=9;g.strokeRect(7,7,114,242);
  g.fillStyle='#ffe9b0';g.font='bold 96px "Kaiti TC","BiauKai","STKaiti","Noto Serif TC",serif';g.textAlign='center';g.textBaseline='middle';
  [...word].forEach((w,i,a)=>g.fillText(w,64,128+(i-(a.length-1)/2)*96));
  const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;
  const m=new T.MeshStandardMaterial({map,side:T.DoubleSide,roughness:.85});
  m.onBeforeCompile=s=>{s.uniforms.wind=breeze;s.vertexShader='uniform float wind;\n'+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
    float k=uv.x;float ph=wind*5.+instanceMatrix[3].x*1.7+instanceMatrix[3].z;
    transformed.z+=k*(.34*sin(ph-k*5.5+uv.y*1.6)+.12*sin(ph*1.9-k*9.));transformed.y-=k*k*.16;`);
    // The word reads the right way round from either side.
    s.fragmentShader=s.fragmentShader.replace('#include <map_fragment>','diffuseColor*=texture2D(map,vec2(gl_FrontFacing?vMapUv.x:1.-vMapUv.x,vMapUv.y));')};
  return m;
};
function banners(scene,list,tint,word){
  if(!list.length)return null;
  const g=new T.PlaneGeometry(1.15,2.3,10,8).translate(.6,4.0,0),mesh=new T.InstancedMesh(g,clothMat(tint,word),list.length),q=new T.Object3D();
  const pole=mergeGeometries([rod(.035,5.4,0,0,0,wood),rod(.03,1.25,-.02,5.2,0,wood,{rz:-PI/2}),tone(new T.ConeGeometry(.07,.3,6).translate(0,5.55,0),0xc79a3c)]);
  const poles=new T.InstancedMesh(pole,solidMat(),list.length);
  list.forEach(([x,z,s=1,r=0],i)=>{q.position.set(x,height(x,z)-.05,z);q.rotation.y=r+(random()-.5)*.5;q.scale.setScalar(s);q.updateMatrix();mesh.setMatrixAt(i,q.matrix);poles.setMatrixAt(i,q.matrix)});
  mesh.castShadow=poles.castShadow=true;mesh.frustumCulled=poles.frustumCulled=false;scene.add(mesh,poles);return {mesh,poles};
}
// A stockade open toward the south, with tents, a watchtower and a drum.
function stockade(scene,b,solids){
  const L=[],R=b.r+1.6;
  for(let i=0;i<54;i++){const a=i/54*PI*2;if(abs(Math.atan2(sin(a),cos(a)))<.62||abs(abs(Math.atan2(sin(a),cos(a)))-PI)<.30||abs(abs(a-PI)-PI/2)<.22)continue;
    const h=2.1+.35*hash(i,b.x),x=sin(a)*R,z=cos(a)*R;L.push(rod(.13,h,x,-.1,z,i%3?old:wood,{n:6}),tone(new T.ConeGeometry(.13,.34,6).translate(x,h+.05,z),0x8a6a45));
    if(i%2)L.push(box(1.25,.1,.1,x,1.35,z,wood,a));if(i%3===0)solids.push({x:b.x+x,z:b.z+z,r:.75})}
  const tent=(x,z,s,c,r)=>{
    L.push(tone(new T.CylinderGeometry(1.75*s,1.95*s,1.3*s,8,1,true).translate(0,.65*s,0).rotateY(r).translate(x,0,z),c),tone(new T.ConeGeometry(2.15*s,1.5*s,8,1,true).translate(0,2.0*s,0).rotateY(r).translate(x,0,z),c),
      rod(.04,1,x,2.6*s,z,wood),box(.9*s,1.15*s,.1,x+sin(r)*1.84*s,.58*s,z+cos(r)*1.84*s,0x33261a,r));solids.push({x:b.x+x,z:b.z+z,r:1.8*s});
  };
  // Tents stand behind the fence; the yard is for fighting.
  tent(-9.4,-11,1.15,canvasTone,.5);tent(9.4,-11,1.05,0x9c8560,-.5);tent(0,-15,1.45,0x6a5a52,0);tent(-15.5,-5,1,0x9c8560,1.1);
  // Watchtower.
  const tx=13.4,tz=-3.5;
  for(const [x,z] of [[-.8,-.8],[.8,-.8],[-.8,.8],[.8,.8]])L.push(rod(.11,5.4,tx+x,0,tz+z,wood,{n:6}));
  for(let i=0;i<3;i++)L.push(box(1.9,.08,.08,tx,1.2+i*1.3,tz+.82,old,0,.5*(i%2?1:-1)),box(1.9,.08,.08,tx,1.2+i*1.3,tz-.82,old,0,-.5*(i%2?1:-1)));
  L.push(box(2.5,.14,2.5,tx,4.2,tz,old));for(const r of [0,PI/2,PI,-PI/2])L.push(box(2.5,.7,.08,tx+sin(r)*1.22,4.6,tz+cos(r)*1.22,wood,r));
  L.push(tone(new T.ConeGeometry(2.1,1.2,4).rotateY(PI/4).translate(tx,6,tz),0x6b5230));solids.push({x:b.x+tx,z:b.z+tz,r:1.3});
  // Gate posts, stakes turned outward, jars, a drum.
  for(const s of [-1,1]){const a=s*.66;L.push(rod(.2,4.6,sin(a)*R,0,cos(a)*R,wood))}
  for(let i=0;i<9;i++){const a=.8+hash(i,2)*.3,s=i%2?1:-1,x=sin(s*(a+i*.09))*(R+1.7),z=cos(s*(a+i*.09))*(R+1.7);L.push(rod(.06,1.9,x,0,z,old,{rx:.9,ry:s*(a+i*.09),n:5}))}
  L.push(tone(new T.CylinderGeometry(.75,.75,.95,16).rotateX(PI/2).translate(-5.4,1.4,-7.2),0x8a2419),box(1.8,.12,.12,-5.4,.8,-7.2,wood),rod(.07,2,-6.4,0,-7.2,wood),rod(.07,2,-4.4,0,-7.2,wood));
  for(let i=0;i<5;i++)L.push(tone(new T.SphereGeometry(.3,8,6).scale(1,1.25,1).translate(5.2+.6*(i%3),.34,-7.4+.6*Math.floor(i/3)),0x6b4a32));
  const mesh=new T.Mesh(mergeGeometries(L),solidMat());mesh.position.set(b.x,0,b.z);mesh.castShadow=mesh.receiveShadow=true;scene.add(mesh);
  // The great flag changes colour with the owner.
  const spots=[[b.x,b.z-9.4,2.1],[b.x-7.6,b.z+9.6,1.1],[b.x+7.6,b.z+9.6,1.1]];
  const yan=banners(scene,spots,0x20252e,'燕'),tang=banners(scene,spots,0xa3231a,'唐');
  return {base:b,set(){const v=b.flag;yan.mesh.visible=v>.5;tang.mesh.visible=v<=.5;const k=abs(v-.5)*2;yan.mesh.scale.y=tang.mesh.scale.y=max(.02,k);yan.mesh.position.y=tang.mesh.position.y=0}};
}
// Water that carries the colour of the sky.
export function water(scene,{x=0,z=0,w=300,d=100,y=-1.5,color=0x5d6a5e}){
  const m=new T.MeshStandardMaterial({color,roughness:.22,metalness:.1,envMapIntensity:1.1});
  m.onBeforeCompile=s=>{s.uniforms.wind=breeze;s.vertexShader='varying vec3 at;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nat=(modelMatrix*vec4(position,1.)).xyz;');
    s.fragmentShader='varying vec3 at;uniform float wind;\n'+glsl+s.fragmentShader.replace('#include <normal_fragment_maps>',`
      { vec2 p=at.xz;vec2 f=vec2(wind*1.1,wind*.25);float a=n2(p*.8-f),b=n2(p*.8-f+vec2(.4,0.)),c=n2(p*.8-f+vec2(0.,.4)),e=n2(p*2.7-f*1.8),h=n2(p*2.7-f*1.8+vec2(.3,0.));
        normal=normalize(normal+(viewMatrix*vec4((a-b)*.9+(e-h)*.4,0.,(a-c)*.9,0.)).xyz);}
    `)};
  const mesh=new T.Mesh(new T.PlaneGeometry(w,d).rotateX(-PI/2),m);mesh.position.set(x,y,z);mesh.receiveShadow=true;scene.add(mesh);
}
function bridge(L,[a,b]){
  for(let z=a;z<b;z+=.62)L.push(box(13.6,.16,.56,0,-.1,z+.3,(Math.round(z*7)%3)?0x6b4a2e:0x5b3d25,.004*sin(z*9)));
  for(const s of [-1,1]){L.push(box(.2,.2,b-a,s*6.85,.95,(a+b)/2,0x7a2418),box(.14,.14,b-a,s*6.85,.5,(a+b)/2,0x7a2418));for(let z=a;z<=b;z+=3)L.push(rod(.13,1.5,s*6.85,-.2,z,0x7a2418),tone(new T.SphereGeometry(.17,8,6).translate(s*6.85,1.42,z),0xc79a3c))}
  // Boats lashed side by side carry the deck.
  for(let z=a+4;z<b-2;z+=7.5)L.push(tone(new T.CylinderGeometry(1.5,.9,20,9,1,false,0,PI).rotateZ(PI/2).rotateX(PI).scale(1,.8,1).translate(0,-.9,z),0x4a3222));
}
// A town wall with its gate, seen from the field.
function townWall(scene,L,{z,word,dummies,broken},F){
  const c=broken?0xa08560:0x8f7a5e,d=broken?0x8a7050:0x7c6850,W=F.w+70;
  L.push(box(W*2,9,5,0,4.5,z+2.5,c));for(let x=-W;x<=W;x+=2.6)if(!(broken&&hash(x,4)>.72))L.push(box(1.5,1.2,1,x,9.6,z+.5,d));
  L.push(box(18,12.5,8,0,6.2,z+2,d),box(6.4,6.4,.6,0,3.2,z-2.05,0x2c1c14),box(7.6,.6,.8,0,6.7,z-2.1,0x7a2418));
  for(let i=0;i<5;i++){const k=i/4;L.push(box(21-k*7,.42,10.5-k*9,0,17.2+k*2.4,z+2,0x3c3a3a))}
  L.push(box(15,4,6,0,14.8,z+2,0xa99070));for(let i=-3;i<=3;i++)L.push(rod(.22,4.3,i*2.3,12.4,z-1.3,0x7a2418));
  const sign=document.createElement('canvas');sign.width=256;sign.height=112;const g=sign.getContext('2d');g.fillStyle='#1d2430';g.fillRect(0,0,256,112);g.strokeStyle='#caa04a';g.lineWidth=8;g.strokeRect(5,5,246,102);g.fillStyle='#f0c868';g.font='bold 76px "Kaiti TC","BiauKai","STKaiti",serif';g.textAlign='center';g.textBaseline='middle';g.fillText(word,128,60);
  const map=new T.CanvasTexture(sign);map.colorSpace=T.SRGBColorSpace;const m=new T.Mesh(new T.PlaneGeometry(4.6,2),new T.MeshStandardMaterial({map,roughness:.7}));m.position.set(0,10.2,z-2.15);m.rotation.y=PI;scene.add(m);
  // Straw men on ropes, dressed in black: the arrows they catch are the point of them.
  if(dummies)for(let i=0;i<26;i++){const x=(i<13?-1:1)*(11+(i%13)*2.6),y=2.6+2.6*hash(i,7);L.push(rod(.02,9.4-y,x,y+.6,z-.35,rope),tone(new T.CylinderGeometry(.26,.34,1.25,7).translate(x,y,z-.4),0x22242c),tone(new T.SphereGeometry(.2,7,6).translate(x,y+.82,z-.4),0xb09454),box(1.3,.17,.17,x,y+.36,z-.4,0x22242c));
    for(let k=0;k<6;k++)L.push(rod(.013,.8,x+(hash(i,k)-.5)*.5,y-.4+hash(k,i)*1.1,z-.5,0x9a8460,{rx:-PI/2+.3*(hash(i,k+3)-.5),n:4}))}
}
function houses(L,F){
  for(const s of [-1,1])for(let i=0;i<7;i++){const x=s*(F.w+9+hash(i,s+3)*5),z=F.n+8+i*19,w=9+hash(i,1)*4,h=3.6;
    L.push(box(w,.6,11,x,.3,z,0x6a6058),box(w-1,h,10,x,h/2+.5,z,0x6b5d50));for(let k=0;k<5;k++){const q=k/4;L.push(box(w+1.6-q*(w-.6),.3,12.4-q*1.5,x,h+.8+q*2,z,0x23252d))}
    for(const k of [-3,0,3])L.push(box(.12,1.3,1.3,x-s*(w/2-.45),2.1,z+k,hash(i,k+9)>.4?0xffb45a:0x2a2320))}
}
function yurts(L,F){
  for(let i=0;i<26;i++){const x=(hash(i,1)*2-1)*86,z=-62-hash(i,2)*64-(abs(x)<20?22:0);if(abs(x)<F.w+4&&z>F.n-6)continue;const s=1.5+hash(i,3)*.7,y=height(x,z);
    L.push(tone(new T.CylinderGeometry(1.9*s,2*s,1.5*s,14,1,true).translate(x,y+.75*s,z),0xd9ceb4),tone(new T.ConeGeometry(2.1*s,1.15*s,14,1,true).translate(x,y+2.05*s,z),0xc9bb9a),box(.9*s,1.1*s,.1,x,y+.55*s,z+1.96*s,0x8a3a24),tone(new T.TorusGeometry(1.96*s,.06*s,5,20).rotateX(PI/2).translate(x,y+1.5*s,z),0x9a4a2a))}
}
// Rows of enemy tents closing the far end.
function tents(L,z,F){for(let i=0;i<30;i++){const x=(hash(i,41)*2-1)*(F.w+26),Z=z-hash(i,42)*22,s=1+hash(i,43)*.8,y=height(x,Z);L.push(tone(new T.CylinderGeometry(1.75*s,1.95*s,1.3*s,8,1,true).translate(x,y+.65*s,Z),i%3?0x8a7a5c:0x5a5048),tone(new T.ConeGeometry(2.15*s,1.5*s,8,1,true).translate(x,y+2*s,Z),i%3?0x9c8560:0x6a5a52))}}

export function createLand(war,id,{quality=1}={}){
  const th=themes[id],scene=new T.Scene(),F=war.field;borrowed=false;area={...F,w:F.w+(F.wing||0)};shape=forms[th.form]||forms.plain;
  scene.fog=new T.Fog(th.haze,...th.fog);const low=quality<1,camp=war.bases;
  const dome=sky(scene,th),gorge=th.gorge?createGorge(scene,{low}):null,ward=th.ward?createWard(scene,{low}):null,siege=th.siege?createSiege(scene,{low}):null,shoal=th.shoal?createShoal(scene,{low}):null,own=gorge||ward;if(!own&&!shoal)ground(scene,th,camp);if(siege){war.walls=F.walls;war.solids.push(...siegeSolids)}if(shoal)war.solids.push(...shoalSolids);grass(scene,low?Math.round(th.blades*.3):th.blades,th,camp,F);if(ward){trees(scene,wardTrees.length,th,F,wardTrees);war.walls=F.walls;war.solids.push(...wardSolids)}else if(shoal)trees(scene,shoalTrees.length,th,F,shoalTrees);else if(!gorge)trees(scene,low?Math.round(th.trees*.45):th.trees,th,F);
  if(th.temple)temple(scene,th.temple);if(own)peaks.length=0;else ranges(scene,th);
  const solids=war.solids,camps=camp.map(b=>stockade(scene,b,solids));
  if(th.river==='cross')water(scene,{z:-19,d:84,w:420});if(th.river==='ford')water(scene,{z:106,d:46,w:420,color:0x6b6040});if(th.river==='west')water(scene,id==='marsh'?{x:-F.w-44,z:0,w:84,d:420,y:-.5,color:0x24404c}:{x:-66,z:0,w:92,d:420,y:-7,color:0x8a7448});if(th.river==='north')water(scene,{z:F.n-37,d:76,w:420,y:-.75,color:0x6a8288});
  const L=[];
  for(const [x,z,r] of war.tents||[]){const s=r/2.1;solids.push({x,z,r});L.push(tone(new T.CylinderGeometry(1.75*s,1.95*s,1.3*s,9,1,true).translate(x,.65*s,z),0x5a5a58),tone(new T.ConeGeometry(2.2*s,1.6*s,9,1,true).translate(x,2.05*s,z),r>3?0x6a2a22:0x47505a),box(.9*s,1.1*s,.1,x,.55*s,z+1.9*s,0x2a2420),rod(.03,1.1,x,2.7*s,z,wood))}
  if(th.bridge)bridge(L,th.bridge);if(th.wall)townWall(scene,L,th.wall,F);if(th.houses)houses(L,F);if(th.yurts)yurts(L,F);if(th.camp)tents(L,th.camp,F);
  // 中軍: the great flag, drums and tents behind the line.
  if(id==='xiangji'){
    for(const [x,z,s] of [[-13,64,1.5],[13,64,1.5],[0,69,2]]){L.push(tone(new T.CylinderGeometry(1.75*s,1.95*s,1.3*s,10,1,true).translate(x,.65*s,z),0xb8a27c),tone(new T.ConeGeometry(2.15*s,1.5*s,10,1,true).translate(x,2.0*s,z),0x9a3324))}
    for(const s of [-1,1]){L.push(tone(new T.CylinderGeometry(.95,.95,1.1,18).rotateX(PI/2).translate(s*6,1.7,61),0x9a2a1c),box(2.4,.14,.14,s*6,.9,61,wood),rod(.08,2.4,s*6-1.2,0,61,wood),rod(.08,2.4,s*6+1.2,0,61,wood))}
  }
  // Wreckage: carts, shields, spears left standing.
  if(!own&&!shoal)for(let i=0;i<46;i++){const x=(hash(i,1)*2-1)*(F.w-3),z=F.n+12+hash(i,2)*(F.s-F.n-24),t=i%4,y=height(x,z);
    if(camps.some(c=>hypot(c.base.x-x,c.base.z-z)<12)||y<-.3)continue;
    if(t<2)L.push(rod(.022,1.9,x,-.2,z,wood,{rx:(hash(i,3)-.5)*.9,rz:(hash(i,4)-.5)*.9,n:5}));
    else if(t===2)L.push(tone(new T.CylinderGeometry(.42,.42,.06,12).rotateX(.3).rotateZ(hash(i,5)).translate(x,.08,z),i%8===2?0x7d2018:0x2c3d52));
    else if(i%8===3&&abs(x)>12){const r=hash(i,6)*6;for(let k=0;k<5;k++)L.push(box(1.7,.06,.17,x+cos(r+PI/2)*(k-2)*.2,.52,z-sin(r+PI/2)*(k-2)*.2,k%2?old:wood,r,.2));for(const w of [-1,1]){const g=new T.TorusGeometry(.48,.05,5,16);L.push(tone(g.rotateY(r).translate(x+cos(r+PI/2)*w*.6,.46,z-sin(r+PI/2)*w*.6),wood));for(let k=0;k<3;k++)L.push(box(.04,.92,.04,x+cos(r+PI/2)*w*.6,.46,z-sin(r+PI/2)*w*.6,wood,r,k*PI/3))}}}
  if(L.length){const mesh=new T.Mesh(mergeGeometries(L),solidMat());mesh.castShadow=mesh.receiveShadow=true;scene.add(mesh)}
  const red=[[-F.w-4,F.s-10,1.6],[F.w+4,F.s-10,1.6]],black=[[-F.w-4,F.n+8,1.6],[F.w+4,F.n+8,1.6]];if(id==='xiangji'){red.push([0,60,2.6]);black.push([0,-70,2.6])}
  if(ward)red.length=black.length=0;if(shoal){red.length=0;black.length=0;black.push(...shoal.flags.map(([x,z])=>[x,z,1.5]))}
  if(!th.wall&&!own&&!siege&&!shoal)for(let i=0;i<(low?14:34);i++)red.push([(hash(i,21)*2-1)*(F.w+6),F.s+2+hash(i,22)*30,1.1+hash(i,23)*.4]);
  if(!ward&&!shoal&&!/steppe|shore/.test(id))for(let i=0;i<(low?14:34);i++)black.push([(hash(i,31)*2-1)*(F.w+6),F.n-4-hash(i,32)*30,1.1+hash(i,33)*.4]);
  const up=([x,z])=>height(x,z)>-.6&&height(x,z)<16;
  banners(scene,red.filter(up),0xa3231a,'唐');banners(scene,black.filter(up),war.side==='tib'?0x5a3a1c:0x20252e,war.side==='tib'?'蕃':'燕');
  const dir=V(...th.sun),sun=lamp(scene,th.light,th.hemi,low);
  return {scene,theme:th,reserve:true,gorge,ward,siege,shoal,fires:ward?.fires||siege?.fires||shoal?.fires,...(own?{sees:own.sees}:{}),
    update(focus,camera,dt=.016){
      own?.update(dt);siege?.update(dt);
      dome.position.copy(camera.position);
      sun.follow(focus,dir);for(const k of camps)k.set();
    },
    // The day turns to night and back: k from 0, this place's own sky, to 1, the other one's.
    mood(to,k){
      gorge?.mood(to==='smoke'?k:.6*k);ward?.mood(k);siege?.mood(k);shoal?.mood(k);
      const o=themes[to],u=dome.material.uniforms,m=(a,b)=>a+(b-a)*k,c=(x,a,b)=>x.setHex(a).lerp(tint.setHex(b),k);
      for(const [n,a,b] of [['low',th.sky[0],o.sky[0]],['high',th.sky[1],o.sky[1]],['glow',th.glow,o.glow]])u[n].value.set(m(a[0],b[0]),m(a[1],b[1]),m(a[2],b[2]));
      u.stars.value=m(th.stars||0,o.stars||0);u.cloud.value=m(th.cloud??1,o.cloud??1);c(sun.light.color,th.light[0],o.light[0]);sun.light.intensity=m(th.light[1],o.light[1]*(o.stars&&!th.stars?.62:1));
      c(sun.hemi.color,th.hemi[0],o.hemi[0]);c(sun.hemi.groundColor,th.hemi[1],o.hemi[1]);sun.hemi.intensity=m(th.hemi[2],o.hemi[2]*(o.stars&&!th.stars?.66:1));for(const p of peaks)o.stars&&!th.stars?p.color.setRGB(m(1,.13),m(1,.17),m(1,.28)):p.color.setRGB(m(1,1.5),m(1,1.3),m(1,1.2));c(scene.fog.color,th.haze,o.haze);
      scene.environmentIntensity=m(th.stars?.25:.5,o.stars?.25:.5);
    },
    dispose(){scene.traverse(o=>{o.geometry?.dispose?.();for(const m of [].concat(o.material||[])){m.map?.dispose?.();m.dispose?.()}});sun.light.shadow.map?.dispose()}
  };
}
export function lamp(scene,[color,power],hemi,low){
  const sun=new T.DirectionalLight(color,power);sun.castShadow=true;sun.shadow.mapSize.setScalar(low?1024:2048);
  const c=sun.shadow.camera;c.left=c.bottom=-25;c.right=c.top=25;c.near=10;c.far=110;sun.shadow.bias=-.0006;sun.shadow.normalBias=.035;
  const sky=new T.HemisphereLight(...hemi);scene.add(sun,sun.target,sky);
  // Snap to shadow texels, or the edges crawl as she walks.
  return {light:sun,hemi:sky,follow(focus,dir){const s=50/sun.shadow.mapSize.x*4,x=Math.round(focus.x/s)*s,z=Math.round(focus.z/s)*s;sun.target.position.set(x,0,z);sun.position.set(x,0,z).addScaledVector(dir,60)}};
}
// What polished plate reflects.
export function reflections(renderer){
  const s=new T.Scene(),m=new T.ShaderMaterial({side:T.BackSide,vertexShader:'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    uniforms:{sun:{value:sunlight}},fragmentShader:`uniform vec3 sun;varying vec3 d;void main(){vec3 n=normalize(d);vec3 c=mix(vec3(.95,.66,.38),vec3(.36,.46,.66),smoothstep(0.,.6,n.y));
      c=mix(vec3(.24,.17,.10),c,smoothstep(-.06,.04,n.y));c+=vec3(10.,6.4,3.2)*pow(max(0.,dot(n,sun)),46.);c+=vec3(.5,.45,.4)*smoothstep(.75,1.,n.y);gl_FragColor=vec4(c,1.);}`});
  s.add(new T.Mesh(new T.SphereGeometry(10,32,16),m));const g=new T.PMREMGenerator(renderer),t=g.fromScene(s).texture;g.dispose();return t;
}
