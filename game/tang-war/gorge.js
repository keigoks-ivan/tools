import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { breeze } from './forge.js';

// 靈寶: ochre walls on the right hand, 黃河 on the left, one narrow road between them, and the
// gate of 潼關 at the near end. Everything here is drawn for this one field; land.js calls it.
const {sin,cos,PI,abs,max,min,hypot,floor,sqrt}=Math;
const hash=(x,z)=>{const s=sin(x*127.1+z*311.7)*43758.5453;return s-floor(s)};
const noise=(x,z)=>{const i=floor(x),j=floor(z),f=x-i,g=z-j,u=f*f*(3-2*f),v=g*g*(3-2*g);return (hash(i,j)*(1-u)+hash(i+1,j)*u)*(1-v)+(hash(i,j+1)*(1-u)+hash(i+1,j+1)*u)*v};
const smooth=(a,b,x)=>{const t=min(1,max(0,(x-a)/(b-a)));return t*t*(3-2*t)};
const ridge=(x,z)=>1-abs(2*noise(x,z)-1);

// The road, a little scree at the foot of the wall, then the bank and the water seven metres down.
export function floor_(x,z){
  if(x>0)return .9*smooth(15.2,19,x+1.4*noise(z*.2,4))+15*smooth(18.8,25,x)+18*smooth(25,60,x);
  const d=-x+.4*(2.4*sin(z*.045)+2*noise(z*.09,3));
  return .5*noise(z*.13,9)*smooth(14,18,d)-11*smooth(19,25.5,d)+smooth(88,112,d)*34;
}
// One face of rock, u metres along and v from foot (0) to rim (1).
const tall=(u,s)=>25+15*noise(u*.026,s)+6*noise(u*.11,s+4);
function face(u,v,s){
  const H=tall(u,s),y=v*H,butt=ridge(u*.047,s+1),gully=noise(u*.12+v*.35,s+2);
  // Loess stands in steps: a sheer riser, a crumbling ledge, another riser.
  const steps=4.5+1.5*noise(u*.03,s+8),q=v*steps+.35*noise(u*.16,s+3),n=floor(q),f=q-n,stair=(n+smooth(.62,1,f))/steps;
  // Towers stand forward, clefts cut back between them; columns split off the towers.
  const tower=smooth(.18,.62,butt),col=ridge(u*.21+1.2*noise(u*.05,v*2),s+6),cleft=smooth(.86,1,ridge(u*.083,s+12));
  const out=1+(1-tower)*7.5*(1-.25*v)+stair*8+1.9*(1-col)*(1-.3*v)+4.2*cleft*(1-.2*v)+1.1*gully+.8*noise(u*.55,v*11+s)+.45*noise(u*1.6,v*30);
  return {x:out,y:y+.5*noise(u*.5,v*9+s),ledge:smooth(.6,.82,f)*(1-smooth(.96,1,f))};
}
export const rim=u=>{const p=face(u,.985,3);return {x:18.2+p.x,y:p.y}};

export const triplanar=`
  vec4 tri(sampler2D t,vec3 p,vec3 w){return texture2D(t,p.zy)*w.x+texture2D(t,p.xz)*w.y+texture2D(t,p.xy)*w.z;}
  float h21(vec2 p){vec3 q=fract(p.xyx*vec3(.1031,.103,.0973));q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
  float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+1.),f.x),f.y);}
  float fb(vec2 p){return vn(p)*.5+vn(p*2.1+7.)*.3+vn(p*4.3+3.)*.2;}
  // Light catches the grain of the picture itself.
  vec3 relief(vec3 view,vec3 n,float h,float k){vec3 a=dFdx(view),b=dFdy(view),r=cross(b,n),s=cross(n,a);float d=dot(a,r);vec3 g=sign(d)*(dFdx(h)*r+dFdy(h)*s);return normalize(abs(d)*n-k*g);}
`;
export const load=(name,done)=>{const t=new T.TextureLoader().load(new URL(`art/ground/${name}.webp`,import.meta.url).href,done);t.wrapS=t.wrapT=T.MirroredRepeatWrapping;t.colorSpace=T.SRGBColorSpace;t.anisotropy=8;return t};

// Rock lit by the same sun: two sizes of the same picture, stained, darker in the clefts, dusty on top.
export function stone(map,{scale=.062,fine=.23,tint=[1,1,1],top=[.62,.47,.27],local=false,k=2.2}={}){
  const m=new T.MeshStandardMaterial({roughness:.97,metalness:0,envMapIntensity:.55,vertexColors:!local});
  m.onBeforeCompile=s=>{
    Object.assign(s.uniforms,{rock:{value:map},tint:{value:new T.Vector3(...tint)},dust:{value:new T.Vector3(...top)}});
    s.vertexShader='varying vec3 at;varying vec3 nn;\n'+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
      ${local?'vec4 o4=instanceMatrix*vec4(position,1.);at=o4.xyz;nn=normalize(mat3(instanceMatrix)*normal);':'at=position;nn=normal;'}`);
    s.fragmentShader='varying vec3 at;varying vec3 nn;uniform sampler2D rock;uniform vec3 tint,dust;float grainH=0.;\n'+triplanar+s.fragmentShader
      .replace('#include <color_fragment>',`
        vec3 w=pow(abs(normalize(nn)),vec3(4.));w/=w.x+w.y+w.z;
        vec3 c1=tri(rock,at*${scale.toFixed(3)}+.13,w).rgb,c2=tri(rock,at.zxy*${fine.toFixed(3)}+.4,w.yzx).rgb;
        float l2=dot(c2,vec3(.33));vec3 c=c1*(.62+1.0*l2);grainH=dot(c1,vec3(.33))*1.3+l2*.45;
        float big=fb(vec2(at.z*.035+at.x*.02,at.y*.05)),streak=fb(vec2(at.z*.55,at.y*.045));
        c*=mix(vec3(.82,.74,.66),vec3(1.16,1.08,.98),big);c*=.80+.42*streak;
        c=mix(c,dust*(.7+.6*l2),smoothstep(.62,.92,normalize(nn).y+.25*(l2-.35))*.8);
        diffuseColor.rgb=c*tint*${local?'1.':'vColor'};`)
      .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
        normal=relief(-vViewPosition,normal,grainH,${k.toFixed(2)}*.07*(1.-smoothstep(25.,90.,length(vViewPosition))));`);
  };
  return m;
}
function wall(scene,mat,{side=1,x=18.2,from=-330,to=190,step=1.25,rows=46,seed=3,scale=1,back=14}){
  const n=Math.round((to-from)/step),p=[],col=[],idx=[],W=rows+3;
  for(let i=0;i<=n;i++){
    const u=from+i*step,H=tall(u,seed);
    for(let j=0;j<W;j++){
      const v=min(1,j/rows),o=j>rows?j-rows:0,q=face(u,v,seed),X=(q.x+o*back*.5)*scale,Y=(q.y+o*1.6*noise(u*.2,o))*scale-1.4;
      // The far bank must extend below the river at y=-7, including wave troughs.
      p.push(x+side*X,side<0&&j===0?-10:Y,u);
      // Deep in a gully and close to the ground little light gets in.
      const deep=1-smooth(.18,.62,ridge(u*.047,seed+1)),cleft=smooth(.82,1,ridge(u*.083,seed+12)),a=min(1,.48+.5*smooth(0,.10,v)+.25*v)*(1-.40*deep*(1-.5*v))*(1-.55*cleft)*(.84+.16*noise(u*.6,v*14+seed))*(1-.25*q.ledge);
      col.push(a,a*.985,a*.96);
      if(i&&j){const k=i*W+j;side>0?idx.push(k-W-1,k-1,k-W,k-1,k,k-W):idx.push(k-W-1,k-W,k-1,k-1,k-W,k)}
    }
  }
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('color',new T.Float32BufferAttribute(col,3));g.setIndex(idx);g.computeVertexNormals();
  const mesh=new T.Mesh(g,mat);mesh.castShadow=mesh.receiveShadow=side>0;scene.add(mesh);return mesh;
}

function earth(scene,dirt,rock,low){
  const g=new T.PlaneGeometry(150,420,low?110:200,low?210:420).rotateX(-PI/2).translate(-30,0,0),p=g.attributes.position;
  for(let i=0;i<p.count;i++){const x=p.getX(i),z=p.getZ(i);p.setY(i,(x>18.6?.9-.12*(x-18.6):x<-60?-11:floor_(x,z))+(abs(x)<17?.05*noise(x*.9,z*.9):.5*noise(x*.5,z*.5)*smooth(17,22,abs(x))))}
  g.computeVertexNormals();
  const m=new T.MeshStandardMaterial({roughness:.98,metalness:0,envMapIntensity:.5});
  m.onBeforeCompile=s=>{
    Object.assign(s.uniforms,{dirt:{value:dirt},rock:{value:rock}});
    s.vertexShader='varying vec3 at;varying vec3 nn;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nat=position;nn=normal;');
    s.fragmentShader='varying vec3 at;varying vec3 nn;uniform sampler2D dirt,rock;float grainH=0.;\n'+triplanar+s.fragmentShader
      .replace('#include <color_fragment>',`
        vec2 q=at.xz;float far=smoothstep(14.,60.,length(vViewPosition));
        vec3 a=texture2D(dirt,q*.21).rgb,b=texture2D(dirt,vec2(q.y,-q.x)*.067+.3).rgb;
        vec3 c=mix(a*(.35+1.35*dot(b,vec3(.4))),b,.35*far);grainH=dot(a,vec3(.5));
        float big=fb(q*.06),mid=fb(q*.33+4.);c*=mix(vec3(.74,.70,.66),vec3(1.14,1.06,.95),big);c*=.84+.34*mid;
        // Two cart tracks and the trodden middle of the road, where an army has just gone by.
        float road=q.x+sin(q.y*.05)*2.4+1.2*(vn(q*.15)-.5),worn=1.-smoothstep(4.,9.,abs(road));c*=1.+.13*worn;
        float rut=1.-smoothstep(.10,.34,abs(abs(road)-1.5+.25*(vn(q*.9)-.5)));c*=1.-.34*rut*(.5+.5*vn(q*vec2(2.,.5)));grainH-=rut*.35;
        float prints=smoothstep(.60,.74,vn(q*3.6))*worn*(1.-far);c*=1.-.20*prints;grainH-=prints*.18;
        float steep=smoothstep(.90,.66,normalize(nn).y);
        vec3 w=pow(abs(normalize(nn)),vec3(4.));w/=w.x+w.y+w.z;c=mix(c,tri(rock,at*.14,w).rgb*(.8+.4*mid),steep);
        float wet=smoothstep(-4.6,-6.4,at.y);c*=1.-.45*wet;
        diffuseColor.rgb=c;`)
      .replace('#include <normal_fragment_maps>','#include <normal_fragment_maps>\nnormal=relief(-vViewPosition,normal,grainH,.085*(1.-smoothstep(12.,50.,length(vViewPosition))));');
  };
  const mesh=new T.Mesh(g,m);mesh.receiveShadow=true;scene.add(mesh);
}

function river(scene,stones){
  const g=new T.PlaneGeometry(92,460,46,230).rotateX(-PI/2).translate(-66,0,0);
  const spots=stones.filter(s=>s[1]<-5).slice(0,14).map(s=>new T.Vector3(s[0],s[2],s[3]));while(spots.length<14)spots.push(new T.Vector3(999,999,1));
  const m=new T.MeshStandardMaterial({color:0xffffff,roughness:.34,metalness:0,envMapIntensity:.38});
  m.onBeforeCompile=s=>{
    Object.assign(s.uniforms,{wind:breeze,spots:{value:spots}});
    s.vertexShader='varying vec3 at;uniform float wind;\n'+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
      transformed.y+=.26*sin(position.z*.30-wind*2.1+position.x*.22)+.18*sin(position.z*.71-wind*3.2-position.x*.4);at=transformed;`);
    s.fragmentShader='varying vec3 at;uniform float wind;uniform vec3 spots[14];float foamy=0.;\n'+triplanar+s.fragmentShader
      .replace('#include <color_fragment>',`
        vec2 q=at.xz;float t=wind;vec2 warp=vec2(fb(q*.09+vec2(0.,-t*.10)),fb(q*.09+vec2(5.,-t*.12)))*7.;
        vec2 f=q+warp;float a=fb(vec2(f.x*.42,f.y*.10-t*.85)),b=fb(vec2(f.x*1.1+3.,f.y*.26-t*1.7));
        vec3 c=mix(vec3(.115,.072,.032),vec3(.30,.195,.092),a);c*=.75+.5*b;
        float bank=smoothstep(-30.,-22.5,q.x+1.6*sin(q.y*.4)+3.*(vn(q*.4)-.5));
        foamy=smoothstep(.62,.80,b*.62+a*.40)*.55+bank*smoothstep(.50,.74,b)*.8;
        for(int i=0;i<14;i++){vec2 d=q-spots[i].xy;float r=spots[i].z;d.y-=max(0.,d.y)*.72;float e=length(d)/r;foamy+=smoothstep(2.1,1.05,e)*(.35+.9*smoothstep(.35,.7,b));}
        foamy=clamp(foamy,0.,1.);diffuseColor.rgb=mix(c,vec3(.62,.50,.34),foamy*.8);`)
      .replace('#include <roughnessmap_fragment>','float roughnessFactor=mix(.42,.95,foamy);')
      .replace('#include <normal_fragment_maps>',`
        {vec2 q=at.xz;float t=wind;float a=fb(vec2(q.x*.9,q.y*.35-t*1.5)),b=fb(vec2(q.x*.9+.35,q.y*.35-t*1.5)),c=fb(vec2(q.x*.9,q.y*.35+.3-t*1.5));normal=normalize(normal+(viewMatrix*vec4(a-b,0.,a-c,0.)).xyz*1.5);}`);
  };
  const mesh=new T.Mesh(g,m);mesh.position.y=-7;mesh.receiveShadow=true;scene.add(mesh);
}

// Four shapes of boulder, cut rather than round.
export function boulders(){
  return [1,2,3,4].map(s=>{
    const g=new T.IcosahedronGeometry(1,4),p=g.attributes.position,v=new T.Vector3(),cuts=[0,1,2,3,4,5,6].map(i=>new T.Vector3(hash(i,s)-.5,hash(i,s+9)-.35,hash(i,s+20)-.5).normalize());
    for(let i=0;i<p.count;i++){v.fromBufferAttribute(p,i);for(const [k,c] of cuts.entries()){const d=v.dot(c),cap=.62+.2*hash(k,s+30);if(d>cap)v.addScaledVector(c,cap-d)}
      v.multiplyScalar(1+.16*(noise(v.x*2.6+s*7,v.y*2.6+v.z*1.9)-.5)+.05*(noise(v.x*8+s,v.z*8+v.y*5)-.5));p.setXYZ(i,v.x,v.y,v.z)}
    g.computeVertexNormals();return g;
  });
}
function scatter(){
  const L=[];
  for(let i=0;i<190;i++){const z=-190+hash(i,1)*330,k=hash(i,2),r=.28+1.5*k*k*k,x=18.1+1.4*hash(i,3)+r*.35;L.push([x,floor_(min(x,18.8),z)-.2*r,z,r])}
  for(let i=0;i<120;i++){const z=-190+hash(i,11)*330,k=hash(i,12),r=.25+.9*k*k,x=-18.6-6.5*hash(i,13);L.push([x,floor_(x,z)-.15*r,z,r])}
  for(let i=0;i<26;i++){const z=-150+hash(i,21)*280,r=1.2+2.6*hash(i,22);L.push([-28-30*hash(i,23)**1.5,-7.3-r*.1,z,r])}
  for(let i=0;i<150;i++){const z=-130+hash(i,31)*260,x=(hash(i,32)*2-1)*16.8;if(abs(x)<9&&hash(i,33)>.25)continue;L.push([x,-.03,z,.07+.16*hash(i,34)])}
  return L;
}
export function instanced(scene,g,mat,list,shadow=true){
  const mesh=new T.InstancedMesh(g,mat,list.length),q=new T.Object3D();
  list.forEach(([x,y,z,r,flat=.82],i)=>{q.position.set(x,y,z);q.rotation.set(hash(i,x)*.7,hash(i,z)*7,hash(x,z)*.6);q.scale.set(r*(1+.3*hash(i,5)),r*flat,r);q.updateMatrix();mesh.setMatrixAt(i,q.matrix)});
  mesh.castShadow=mesh.receiveShadow=shadow;mesh.frustumCulled=false;scene.add(mesh);return mesh;
}

// Thorn scrub and dry tufts that hang on to the ledges.
function scrub(scene,low){
  const cv=document.createElement('canvas');cv.width=cv.height=128;const c=cv.getContext('2d');
  for(let i=0;i<30;i++){let x=64+(hash(i,1)-.5)*14,y=127,a=-PI/2+(hash(i,2)-.5)*1.7;c.strokeStyle=`hsl(${30+hash(i,3)*14} 30% ${16+hash(i,4)*16}%)`;c.lineWidth=2.4;c.beginPath();c.moveTo(x,y);for(let k=0;k<6;k++){a+=(hash(i,k+5)-.5)*.6;const L=7+8*hash(i,9);x+=cos(a)*L;y+=sin(a)*L;c.lineTo(x,y)}c.stroke();
    for(let k=0;k<9;k++){c.fillStyle=`hsl(${44+hash(i,k)*34} ${26+hash(k,i)*22}% ${22+hash(i+k,3)*24}%)`;c.beginPath();c.ellipse(min(120,max(8,x+(hash(i,k+20)-.5)*30)),max(8,y+(hash(i,k+40)-.5)*26),3.4,1.5,hash(i,k+60)*6,0,7);c.fill()}}
  const map=new T.CanvasTexture(cv);map.colorSpace=T.SRGBColorSpace;
  const g=mergeGeometries([0,PI/3,2*PI/3].map(a=>new T.PlaneGeometry(1.7,1.4).translate(0,.62,0).rotateY(a))),n=g.attributes.normal;for(let i=0;i<n.count;i++)n.setXYZ(i,-.55,.75,.3);
  const m=new T.MeshStandardMaterial({map,alphaTest:.35,side:T.DoubleSide,roughness:1,emissive:0x4a4022,emissiveMap:map,emissiveIntensity:1.6});
  m.onBeforeCompile=s=>{s.uniforms.wind=breeze;s.vertexShader='uniform float wind;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\ntransformed.x+=position.y*.10*sin(wind*2.2+instanceMatrix[3].z);')};
  const L=[],N=low?160:460;
  for(let i=0;i<N;i++){const u=-200+hash(i,71)*350,v=.06+hash(i,72)*.94,q=face(u,v,3);if(q.ledge<.4&&v<.95&&i%4)continue;L.push([18.2+q.x+.1,q.y-1.5,u,.6+1.1*hash(i,73),1])}
  for(let i=0;i<(low?30:90);i++){const z=-150+hash(i,81)*290,s=hash(i,82)>.5;const x=s?15.9+2*hash(i,83):-15.6-4*hash(i,83);L.push([x,floor_(x,z)-.06,z,.35+.6*hash(i,84),1])}
  const mesh=new T.InstancedMesh(g,m,L.length),q=new T.Object3D();L.forEach(([x,y,z,r],i)=>{q.position.set(x,y,z);q.rotation.set(0,hash(i,90)*7,(hash(i,91)-.5)*.3);q.scale.setScalar(r);q.updateMatrix();mesh.setMatrixAt(i,q.matrix)});
  mesh.frustumCulled=false;mesh.castShadow=true;mesh.receiveShadow=true;mesh.customDepthMaterial=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking,map,alphaTest:.35});scene.add(mesh);
}

// Columns of smoke that lean with the wind. Each is one standing sheet that turns to the eye.
export function smokes(scene,list){
  const m0=new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,uniforms:{t:breeze,seed:{value:0},dark:{value:new T.Vector3(.10,.08,.07)},pale:{value:new T.Vector3(.62,.48,.34)},heat:{value:0},gain:{value:1}},
    vertexShader:'varying vec2 w;void main(){w=uv;vec4 c=modelMatrix*vec4(0.,0.,0.,1.);vec3 r=normalize(vec3(viewMatrix[0][0],0.,viewMatrix[2][0]));float sx=length(modelMatrix[0].xyz),sy=length(modelMatrix[1].xyz);vec3 p=c.xyz+r*position.x*sx+vec3(0.,position.y*sy,0.);gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}',
    fragmentShader:`varying vec2 w;uniform float t,seed,heat,gain;uniform vec3 dark,pale;${triplanar.slice(triplanar.indexOf('float h21'),triplanar.indexOf('// Light'))}
      void main(){float y=w.y,lean=.16*y*y+.03*sin(y*9.-t*.7+seed),x=(w.x-.36-lean)/(.07+.24*y);
        vec2 q=vec2(x*1.3+seed,y*5.2-t*.42);float n=fb(q+1.6*vec2(fb(q*.7+3.),fb(q*.7+9.))),edge=1.-smoothstep(.45,1.,abs(x)+.75*(n-.5));
        float a=edge*smoothstep(.18,.62,n)*smoothstep(0.,.05,y)*(1.-smoothstep(.45,1.,y));
        vec3 c=mix(dark,pale,clamp(y*.75+.5*(n-.45)-.12*x,0.,1.));c+=vec3(1.5,.48,.08)*heat*pow(max(0.,1.-y*7.),2.)*(.5+n);
        gl_FragColor=vec4(c,a*gain);
        #include <colorspace_fragment>
      }`});
  const g=new T.PlaneGeometry(1,1,1,8).translate(0,.5,0);
  return list.map(([x,y,z,w,h,heat=0,gain=.85],i)=>{const m=new T.Mesh(g,m0.clone());m.material.uniforms.t=breeze;m.material.uniforms.seed.value=i*7.3;m.material.uniforms.heat.value=heat;m.material.uniforms.gain.value=gain;m.position.set(x,y,z);m.scale.set(w,h,1);m.frustumCulled=false;m.renderOrder=1;scene.add(m);return m});
}
// The painted distance: soft at its edges so that it melts into the air of the place.
function backdrop(scene,name,{x,y,z,w,h,turn=0}){
  const map=load(name);map.wrapS=map.wrapT=T.ClampToEdgeWrapping;
  const m=new T.ShaderMaterial({transparent:true,depthWrite:false,fog:false,uniforms:{map:{value:map},shade:{value:new T.Color(1,1,1)},haze:{value:new T.Color(0xd9ad78)}},vertexShader:'varying vec2 w;void main(){w=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`uniform sampler2D map;uniform vec3 shade,haze;varying vec2 w;void main(){vec4 c=texture2D(map,w);float a=smoothstep(0.,.07,w.x)*smoothstep(1.,.93,w.x)*smoothstep(1.,.62,w.y)*smoothstep(0.,.05,w.y);gl_FragColor=vec4(mix(c.rgb,haze,.34+.40*(1.-smoothstep(.1,.55,w.y)))*shade,a);
      #include <colorspace_fragment>
    }`});
  const mesh=new T.Mesh(new T.PlaneGeometry(w,h),m);mesh.position.set(x,y,z);mesh.rotation.y=turn;mesh.renderOrder=-5;mesh.frustumCulled=false;scene.add(mesh);return mesh;
}

// 潼關: rammed earth faced with brick, a double-eaved tower over the gate.
function gate(scene,rock,Z=137){
  const L=[],tone=(g,c)=>{const n=g.attributes.position.count,a=new Float32Array(n*3),k=new T.Color(c);for(let i=0;i<n;i++)k.toArray(a,i*3);g.setAttribute('color',new T.BufferAttribute(a,3));if(g.attributes.uv)g.deleteAttribute('uv');return g.index?g.toNonIndexed():g};
  const box=(w,h,d,x,y,z,c,rx=0)=>L.push(tone(new T.BoxGeometry(w,h,d).rotateX(rx).translate(x,y,z),c)),rod=(r,h,x,y,z,c)=>L.push(tone(new T.CylinderGeometry(r,r,h,10).translate(x,y+h/2,z),c));
  // The wall leans back as it rises.
  const slab=(w,h,d0,d1,x,z)=>{const g=new T.BoxGeometry(w,h,1,Math.ceil(w/2),Math.ceil(h/1.5),1),p=g.attributes.position;for(let i=0;i<p.count;i++){const y=p.getY(i)/h+.5,front=p.getZ(i)<0;p.setZ(i,(front?-1:1)*(d0*(1-y)+d1*y)/2+(front?.12*noise(p.getX(i)*.6,y*9):0))}g.computeVertexNormals();return g.translate(x,h/2,z)};
  const body=mergeGeometries([slab(19,13,9,6,-14.4,Z),slab(26,13,9,6,17,Z),slab(11.6,16,14,10.5,-.5,Z),slab(8,24,12,8.5,-25.5,Z).translate(0,-8,0)].map(g=>{g=g.toNonIndexed();g.deleteAttribute('uv');const n=g.attributes.position.count,a=new Float32Array(n*3).fill(.92);g.setAttribute('color',new T.BufferAttribute(a,3));return g}));
  const wallMesh=new T.Mesh(body,rock);wallMesh.castShadow=wallMesh.receiveShadow=true;scene.add(wallMesh);
  const brick=0x77695a,dark=0x2b2c30,red=0x7c2418,wood=0x3a241a,gold=0xb98a3a;
  for(let x=-19;x<=21.6;x+=1.7)if(abs(x+.5)>5.6)box(1.05,1.15,.7,x,13.5,Z-2.9,brick);
  for(let x=-5.6;x<=4.8;x+=1.5)box(.95,1.1,.7,x,16.5,Z-5,brick);
  box(6.2,7.4,.5,-.5,3.7,Z-6.55,brick);box(4.6,6.2,.5,-.5,3.1,Z-6.75,0x120c0a);
  for(const s of [-1,1]){L.push(tone(new T.BoxGeometry(2.2,6,.22).translate(s*1.1,0,0).rotateY(s*1.0).translate(-.5+s*2.25,3,Z-7.1),wood));for(let k=0;k<5;k++)for(let j=0;j<3;j++)L.push(tone(new T.SphereGeometry(.09,6,5).translate(-.5+s*(2.55+.28*j),.9+k*1.15,Z-7.35-.42*j),gold))}
  const roof=(w,d,y,rise)=>{for(let i=0;i<7;i++){const k=i/6;box(w-k*k*w*.34,.24,d-k*d*.92,-.5,y+rise*(k*.55+.45*k*k),Z,dark)}for(const s of [-1,1])for(const e of [-1,1])L.push(tone(new T.ConeGeometry(.22,1.5,5).rotateZ(-s*1.05).rotateY(s*e*.4).translate(-.5+s*(w/2+.35),y+.35,Z+e*(d/2)),dark));box(w*.62,.55,.5,-.5,y+rise+.25,Z,dark)};
  for(const [w,d,y,h] of [[11.4,7.4,16,4],[8.6,5.6,22,3.2]]){box(w-1.6,h,d-1.8,-.5,y+h/2,Z,0x8d6a48);for(let x=-w/2+.5;x<=w/2-.5;x+=(w-1)/5)for(const e of [-1,1])rod(.17,h,-.5+x,y,Z+e*(d/2-.45),red);for(const e of [-1,1]){box(w-.6,.16,.12,-.5,y+.85,Z+e*(d/2-.2),red);box(w,.4,.3,-.5,y+h-.25,Z+e*(d/2-.45),red)}roof(w+3.2,d+3,y+h,2)}
  const c=document.createElement('canvas');c.width=256;c.height=112;const k=c.getContext('2d');k.fillStyle='#20303c';k.fillRect(0,0,256,112);k.strokeStyle='#caa04a';k.lineWidth=9;k.strokeRect(5,5,246,102);k.fillStyle='#f0c868';k.font='bold 78px "Kaiti TC","BiauKai","STKaiti",serif';k.textAlign='center';k.textBaseline='middle';k.fillText('潼關',128,60);
  const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;const sign=new T.Mesh(new T.PlaneGeometry(3.6,1.6),new T.MeshStandardMaterial({map,roughness:.7}));sign.position.set(-.5,18.6,Z-3.85);sign.rotation.y=PI;scene.add(sign);
  const mesh=new T.Mesh(mergeGeometries(L),new T.MeshStandardMaterial({vertexColors:true,roughness:.88}));mesh.castShadow=mesh.receiveShadow=true;scene.add(mesh);
}
// What an army drops when it starts to run.
function wrecks(scene){
  const L=[],tone=(g,c)=>{const n=g.attributes.position.count,a=new Float32Array(n*3),k=new T.Color(c);for(let i=0;i<n;i++)k.toArray(a,i*3);g.setAttribute('color',new T.BufferAttribute(a,3));g.deleteAttribute('uv');return g.index?g.toNonIndexed():g},q=new T.Matrix4(),e=new T.Euler();
  const put=(list,x,y,z,ry,rz=0)=>{q.makeRotationFromEuler(e.set(0,ry,rz)).setPosition(x,y,z);for(const g of list)L.push(g.applyMatrix4(q))};
  const wheel=(x,y,z,lean=0)=>{const l=[tone(new T.TorusGeometry(.62,.07,6,20),0x4a3020),tone(new T.CylinderGeometry(.12,.12,.2,8).rotateX(PI/2),0x3a2418)];for(let i=0;i<8;i++)l.push(tone(new T.BoxGeometry(.05,1.2,.05).rotateZ(i*PI/8),0x5b3d25));return l.map(g=>g.rotateX(lean).rotateY(PI/2).translate(x,y,z))};
  const cart=(burnt)=>{const a=burnt?0x1e1612:0x6b4a2e,b=burnt?0x2a1d16:0x7d5a38,l=[];for(let i=-3;i<=3;i++)l.push(tone(new T.BoxGeometry(.24,.07,2.5).translate(i*.26,.72,0),i%2?a:b));for(const s of [-1,1]){l.push(tone(new T.BoxGeometry(.08,.1,4.2).translate(s*.72,.66,.9),a));for(let k=0;k<5;k++)l.push(tone(new T.BoxGeometry(.06,.62,.06).translate(s*.88,1.0,-1.1+k*.55),b));l.push(tone(new T.BoxGeometry(.06,.1,2.5).translate(s*.88,1.3,0),a))}
    l.push(...wheel(1.02,.62,-.2),...wheel(-1.02,.62,-.2));if(!burnt)for(let i=0;i<4;i++)l.push(tone(new T.SphereGeometry(.42,10,8).scale(1,.72,1.2).translate((i%2?.36:-.36),1.0,-.6+floor(i/2)*.9),i%2?0x9c8658:0x87724a));return l};
  for(const [x,z,r,t,b] of [[14.2,32,.5,0,0],[-14.4,12,2.2,.5,1],[13.6,-12,1.2,0,1],[-13.2,-34,.2,.12,0],[14.6,-58,2.8,.6,1],[-14.6,58,-.4,0,0],[14.4,74,1.9,.08,0],[-13.8,-76,1,.4,1],[13.4,100,.7,0,0]])put(cart(b),x,t?.12:0,z,r,t);
  for(let i=0;i<90;i++){const x=(hash(i,51)*2-1)*16,z=-110+hash(i,52)*210;if(abs(x)<6&&i%3)continue;const t=i%5;
    if(t<2)put([tone(new T.CylinderGeometry(.02,.022,2.1,5).rotateX(PI/2-.06),0x5b3d25),tone(new T.ConeGeometry(.05,.28,5).rotateX(PI/2).translate(0,.06,1.16),0x9aa0a6)],x,.07,z,hash(i,53)*7);
    else if(t===2)put([tone(new T.CylinderGeometry(.02,.022,2.1,5),0x5b3d25),tone(new T.ConeGeometry(.05,.28,5).translate(0,1.15,0),0x9aa0a6)],x,.8,z,hash(i,53)*7,(hash(i,54)-.5)*.8);
    else if(t===3)put([tone(new T.CylinderGeometry(.44,.44,.07,16),i%2?0x7d2018:0x2c3d52),tone(new T.SphereGeometry(.12,8,6).scale(1,.6,1).translate(0,.05,0),0x9a7a3a)],x,.07,z,0,(hash(i,55)-.5)*.3);
    else put([tone(new T.SphereGeometry(.17,10,8,0,7,0,1.7),0x5a5d62),tone(new T.CylinderGeometry(.2,.21,.05,12),0x4a3020)],x,.05,z,0,(hash(i,56)-.5)*1.4)}
  const mesh=new T.Mesh(mergeGeometries(L),new T.MeshStandardMaterial({vertexColors:true,roughness:.85,side:T.DoubleSide}));mesh.castShadow=mesh.receiveShadow=true;scene.add(mesh);
}
// Light that falls in bars through the dust.
function shafts(scene){
  const m=new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide,uniforms:{t:breeze,k:{value:1}},vertexShader:'varying vec2 w;varying float far;void main(){w=uv;vec4 v=modelViewMatrix*vec4(position,1.);far=-v.z;gl_Position=projectionMatrix*v;}',
    fragmentShader:'varying vec2 w;varying float far;uniform float t,k;void main(){float a=pow(sin(w.x*3.1416),2.)*smoothstep(0.,.25,w.y)*smoothstep(1.,.45,w.y)*smoothstep(5.,16.,far);a*=.6+.4*sin(w.x*23.+t*.3)*sin(w.x*9.-t*.17);gl_FragColor=vec4(vec3(1.,.72,.40)*a*.085*k,1.);}'});
  const L=[];for(let i=0;i<9;i++){const g=new T.PlaneGeometry(5+5*hash(i,61),34).rotateZ(.62).rotateY(hash(i,62)-.5).translate(4+6*hash(i,63),13,-95+i*25);L.push(g)}
  const mesh=new T.Mesh(mergeGeometries(L),m);mesh.renderOrder=4;mesh.frustumCulled=false;scene.add(mesh);return m;
}
export function birds(scene){
  const n=14,g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute([0,0,.25,-1,0,-.1,0,0,-.15,0,0,.25,1,0,-.1,0,0,-.15],3));
  const m=new T.MeshBasicMaterial({color:0x2c2420,side:T.DoubleSide,fog:false});m.onBeforeCompile=s=>{s.uniforms.t=breeze;s.vertexShader='uniform float t;\n'+s.vertexShader.replace('#include <begin_vertex>','vec3 transformed=position;float q=float(gl_InstanceID);transformed.y+=abs(position.x)*.55*sin(t*(5.+q*.2)+q*2.);')};
  const mesh=new T.InstancedMesh(g,m,n),q=new T.Object3D();mesh.frustumCulled=false;scene.add(mesh);
  return t=>{for(let i=0;i<n;i++){const a=t*(.10+.012*(i%4))+i*.5,r=24+i*3;q.position.set(-14+cos(a)*r,36+i%5*3+2*sin(t*.3+i),-50+sin(a)*r*1.5+(i%3)*8);q.rotation.set(0,-a+ (0),.25);q.scale.setScalar(.55+.04*i);q.updateMatrix();mesh.setMatrixAt(i,q.matrix)}mesh.instanceMatrix.needsUpdate=true};
}

export function createGorge(scene,{low=false}={}){
  const cliff=load('cliff'),dirt=load('dirt'),grey=load('rock');
  const face1=stone(cliff,{k:2.6}),loose=stone(grey,{scale:.42,fine:1.3,tint:[1.12,.98,.80],local:true,k:1.4}),shapes=boulders(),stones=scatter();
  earth(scene,dirt,cliff,low);river(scene,stones);
  wall(scene,face1,{step:low?2.2:1.25,rows:low?28:46});
  wall(scene,stone(cliff,{scale:.05,fine:.2,k:2}),{side:-1,x:-92,seed:11,step:3.2,rows:24,scale:1.25,back:22});
  for(let s=0;s<4;s++)instanced(scene,shapes[s],loose,stones.filter((_,i)=>i%4===s));
  scrub(scene,low);gate(scene,stone(load('brick'),{scale:.27,fine:.011,tint:[2.5,2.3,2.05],top:[.42,.36,.28],k:1.3}));wrecks(scene);
  const far=backdrop(scene,'east',{x:-40,y:40,z:-335,w:400,h:165}),light=shafts(scene),flock=birds(scene);
  const smoke=smokes(scene,[[-8,0,-150,26,62,0,.8],[14,0,-176,30,74,0,.75],[30,26,-96,16,46,.0,.6],[-60,-6,-205,34,80,0,.7]]);
  // After the trap is sprung the road itself burns.
  const fires=smokes(scene,[[13.6,.6,-12,9,24,1,.9],[-14.4,.4,12,9,26,1,.9],[14.6,.4,-58,10,28,1,.9],[-13.8,.4,-76,10,28,1,.9],[2,0,-44,16,40,1.2,.9],[-6,0,-66,18,44,1.2,.9]]);
  for(const m of fires){m.visible=false;m.material.uniforms.dark.value.set(.035,.026,.022);m.material.uniforms.pale.value.set(.20,.135,.095)}let burn=0,want=0,time=0;
  // One warm light follows the nearest fire. Keep the shader light count constant.
  const glow=low?null:new T.PointLight(0xff6927,0,10,1.6);
  if(glow)scene.add(glow);
  const border=new T.Mesh(new T.PlaneGeometry(34,.24).rotateX(-PI/2),new T.MeshBasicMaterial({color:0xffb847,transparent:true,opacity:.82,depthWrite:false}));
  border.position.set(0,.08,44);border.visible=false;scene.add(border);
  return {
    loose,shapes,
    battle(w,dt){
      border.visible=w.script.arena==='endless';
      if(!glow)return;
      let nearest=null,d=15;
      for(const f of w.fires){
        const r=Math.hypot(f.x-w.hero.x,f.z-w.hero.z);if(r<d){d=r;nearest=f}
      }
      if(nearest)glow.position.set(nearest.x,1.5,nearest.z);
      const power=nearest?(36+5*sin(time*11)+3*sin(time*19))*min(1,(15-d)/5):0;
      glow.intensity+=(power-glow.intensity)*min(1,dt*9);
    },
    // Keep the lens out of the rock.
    sees:(a,b)=>b.x<18&&b.x>-27,
    burning(v){want=v?1:0},
    mood(k){far.material.uniforms.shade.value.setRGB(1-.42*k,1-.58*k,1-.66*k);light.uniforms.k.value=1-.75*k},
    update(dt){time+=dt;flock(time);if(burn!==want){burn+=Math.sign(want-burn)*min(abs(want-burn),dt*.6);for(const m of fires){m.visible=burn>.01;m.material.uniforms.gain.value=.9*burn}}}
  };
}
