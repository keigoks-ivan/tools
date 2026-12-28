// Weapons for named men, made to be looked at: faceted steel that catches the light, a frosted band
// along the edge, gilt fittings, cord-wrapped grips, lacquered shafts. Built in the T-pose like the
// old ones (fist along x, whatever it grips runs along +z), then carried into the hand bone.
import * as T from 'three';
import { frame, A, Z } from './wardrobe.js';
const {sin,cos,PI,min,max,abs,sqrt,pow}=Math,tau=PI*2;

// ---- shapes ------------------------------------------------------------
// A loft: the same ring of points at every station. Each facet gets its own strip of vertices,
// so the length stays smooth and the line where two facets meet stays crisp.
function loft(stations){
  const pos=[],across=[],along=[],idx=[],N=stations[0].pts.length,M=stations.length;
  for(let k=0;k<N;k++){
    const base=pos.length/3;
    for(const s of stations)for(const j of [k,(k+1)%N]){const p=s.pts[j];pos.push(p[0],p[1],s.z);across.push(p[2]);along.push(s.t)}
    for(let i=0;i<M-1;i++){const a=base+i*2,b=a+2;idx.push(a,b,a+1,a+1,b,b+1)}
  }
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  g.setAttribute('across',new T.Float32BufferAttribute(across,1));g.setAttribute('along',new T.Float32BufferAttribute(along,1));
  g.setIndex(idx);g.computeVertexNormals();return g;
}

// A blade from `from` to `to` along z. One edge (on +y) or two. Curved blades bend toward the spine.
function blade({from,to,width:w0,thick:t0,both=false,tip=.14,curve=0,belly=0,shoulder=0,teeth=0,n=teeth?96:36}){
  const st=[],width=w0*1.3,thick=t0*1.2;
  for(let i=0;i<=n;i++){
    const t=i/n,z=from+(to-from)*t,taper=max(0,min(1,(1-t)/tip)),bend=-curve*t*t;
    const w=width*(1+belly*sin(t*PI*.9))*(shoulder?min(1,shoulder+t*3):1),th=thick*(1-.4*t)*(.3+.7*sqrt(taper));
    let pts;
    if(both){
      const W=w*pow(taper,.8),e=th*.05;
      pts=[[-e,-W,1],[-th,0,0],[-e,W,1],[e,W,1],[th,0,0],[e,-W,1]];
    }else{
      // Spine at -w; the edge sweeps up to meet the spine at the point (the clipped tip of a 橫刀).
      // Teeth: a row of flames rising off the spine toward the point.
      const f=(t*8)%1,win=teeth*max(0,min(1,(t-.28)*6,(.9-t)*8)),ys=-w-win*w*(f<.7?f/.7:(1-f)/.3),ye=-w+2*w*taper,yb=-w+(ye+w)*.62,e=th*.06;
      pts=[[-th,ys,0],[-th*.92,yb,.62],[-e,ye,1],[e,ye,1],[th*.92,yb,.62],[th,ys,0]];
    }
    st.push({z,t,pts:pts.map(([x,y,a])=>[x,y+bend,a])});
  }
  return loft(st);
}

// A turned piece (grip, collar, shaft, socket): radius by z, oval if asked.
function turn(rows,{sides=16,ox=1,oy=1}={}){
  const pts=rows.map(([z,r])=>new T.Vector2(r,z));
  const g=new T.LatheGeometry(pts,sides);
  // Lathe turns around y; lay it along z.
  g.rotateX(PI/2);g.scale(ox,oy,1);return g;
}
const disc=(z,rx,ry,th)=>{const g=new T.CylinderGeometry(1,1,th,28,1);g.rotateX(PI/2);g.scale(rx,ry,1);g.translate(0,0,z);return g};
const ring=(z,R,r,axis='x')=>{const g=new T.TorusGeometry(R,r,10,30);if(axis==='x')g.rotateY(PI/2);g.translate(0,0,z);return g};
const ball=(x,y,z,r)=>new T.SphereGeometry(r,12,10).translate(x,y,z);

// A tube along a path, radius and colour by t.
function sweep(path,{radius,color,sides=10,seg=48,ox=1}){
  const curve=new T.CatmullRomCurve3(path.map(p=>new T.Vector3(...p))),frames=curve.computeFrenetFrames(seg,false);
  const pos=[],col=[],idx=[],c=new T.Color();
  for(let i=0;i<=seg;i++){
    const t=i/seg,p=curve.getPointAt(t),N=frames.normals[i],B=frames.binormals[i],r=radius(t);c.set(color(t));
    for(let j=0;j<=sides;j++){const a=j/sides*tau,x=cos(a)*r*ox,y=sin(a)*r;pos.push(p.x+N.x*x+B.x*y,p.y+N.y*x+B.y*y,p.z+N.z*x+B.z*y);col.push(c.r,c.g,c.b)}
  }
  for(let i=0;i<seg;i++)for(let j=0;j<sides;j++){const a=i*(sides+1)+j,b=a+sides+1;idx.push(a,b,a+1,a+1,b,b+1)}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('color',new T.Float32BufferAttribute(col,3));
  g.setIndex(idx);g.computeVertexNormals();return g;
}

// Horse-hair tassel hanging from a point, swept back down the shaft.
function tassel(z,len,r=.03){
  const parts=[];for(let i=0;i<14;i++){const a=i*tau/14,c=cos(a),s=sin(a),k=len*(i%2?1:.82);
    parts.push(sweep([[.008*c,.008*s,z],[r*c,r*s,z-.03],[r*1.25*c,r*1.25*s-.01,z-k*.55],[r*1.1*c,r*1.1*s-.03,z-k]],{radius:t=>.009*(1-t*.75),color:()=>0xffffff,sides:5,seg:8}))}
  return merge(parts);
}

function merge(list){
  // Small and few: concatenate by hand so nothing outside three's core is needed.
  const keys=Object.keys(list[0].attributes),out=new T.BufferGeometry(),idx=[];let off=0;
  for(const k of keys){const size=list[0].attributes[k].itemSize,arr=[];for(const g of list)arr.push(...g.attributes[k].array);out.setAttribute(k,new T.Float32BufferAttribute(arr,size))}
  for(const g of list){const n=g.attributes.position.count;if(g.index)for(const i of g.index.array)idx.push(i+off);else for(let i=0;i<n;i++)idx.push(i+off);off+=n}
  out.setIndex(idx);return out;
}

// ---- materials ---------------------------------------------------------
// Polished metal needs something bright to mirror, and the battlefield light is a dull brown. So the
// metal mirrors a sky of its own: pale above the horizon, dark earth below, a hard line between.
const mirror=(k,tint)=>`vec3 Rw=normalize((vec4(reflect(-normalize(vViewPosition),normal),0.)*viewMatrix).xyz);
        float sky=smoothstep(-.04,.1,Rw.y),f=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),3.);
        vec3 chrome=mix(vec3(.16,.13,.11),mix(vec3(1.25,1.2,1.12),vec3(.85,.9,1.),smoothstep(.2,.9,Rw.y)),sky)*${tint};
        outgoingLight=mix(outgoingLight,chrome*(.55+.45*f),${k});`;
function steelMaterial({color=0xe2e6ec,fuller=false,inlay=null}={}){
  const m=new T.MeshPhysicalMaterial({color,metalness:1,roughness:.16,clearcoat:.4,clearcoatRoughness:.08,envMapIntensity:1.6});
  m.glow={value:new T.Color(0)};
  m.onBeforeCompile=s=>{
    s.uniforms.glow=m.glow;
    s.vertexShader='attribute float across;attribute float along;varying float vA;varying float vL;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvA=across;vL=along;');
    s.fragmentShader=`uniform vec3 glow;varying float vA;varying float vL;\n`+s.fragmentShader
      .replace('#include <color_fragment>',`#include <color_fragment>
        float hamon=smoothstep(.55,.66,vA+.04*sin(vL*38.)+.015*sin(vL*117.+1.3));
        float keen=smoothstep(.92,.995,vA);
        float groove=${fuller&&!inlay?'1.':'0.'}*(1.-smoothstep(.0,.06,abs(vA-.28)))*smoothstep(.03,.07,vL)*(1.-smoothstep(.7,.78,vL));
        // A hero's blade: a lacquer band in her colour, gilt borders, a gilt spine, a glowing thread down the middle.
        float run=${inlay?'1.':'0.'}*smoothstep(.03,.07,vL)*(1.-smoothstep(.6,.66,vL));
        float band=run*(1.-smoothstep(.0,.02,abs(vA-.28)-.11)),rim=run*(1.-smoothstep(.006,.016,abs(abs(vA-.28)-.12)));
        float spine=${inlay?'1.':'0.'}*(1.-smoothstep(.03,.07,vA))*smoothstep(.01,.04,vL),thread=run*(1.-smoothstep(.0,.014,abs(vA-.28)));
        // Folded steel: fine wavy lines down the flat, gone before they can shimmer.
        float gq=vA*70.+sin(vL*24.+vA*9.)*2.2,grain=(.5+.5*sin(gq))*(1.-smoothstep(.25,.7,fwidth(gq)));
        // 連珠紋: a row of gilt pearls along each side of the band, a gilt roundel every hand's breadth.
        float bx=vL*120.,bv=(vA-.28)/.11,px=fract(bx/3.)*3.-1.5,rx=fract(bx/12.+.5)*12.-6.,ff=1.-smoothstep(.4,1.2,fwidth(bx));
        float pearl=band*ff*(1.-smoothstep(.2,.3,length(vec2(px*.45,(abs(bv)-.74)*1.6))));
        float roundel=band*ff*max(1.-smoothstep(.06,.12,abs(length(vec2(rx*.3,bv))-.42)),1.-smoothstep(.12,.18,length(vec2(rx*.3,bv))));`)
      .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
        roughnessFactor=clamp(roughnessFactor+.25*hamon*(1.-keen)+.25*groove,.04,1.);`)
      .replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
        totalEmissiveRadiance+=glow*(.15+1.2*keen+.4*hamon)+${inlay?`vec3(${(c=>[c.r,c.g,c.b].map(v=>(v*2.2).toFixed(3)).join(','))(new T.Color(inlay??0))})`:'vec3(0.)'}*thread;`)
      .replace('#include <opaque_fragment>',`
        // Steel: a cold, hard mirror. Dark earth below, a blazing horizon line, a blue-grey sky above.
        // The flat is never quite flat, so the bright line slides along the blade as it moves.
        vec3 Nw=normalize((vec4(normal,0.)*viewMatrix).xyz),Vw=normalize((vec4(normalize(vViewPosition),0.)*viewMatrix).xyz);
        vec3 Rw=reflect(-Vw,Nw);float wob=.09*sin(vL*7.+vA*2.5)+.05*sin(vL*17.-vA*4.);float ry=Rw.y+wob;
        float f=pow(1.-clamp(dot(Nw,Vw),0.,1.),3.),sky=smoothstep(-.03,.06,ry);
        float line=exp(-pow((ry-.03)/.035,2.)),high=exp(-pow((ry-.45)/.12,2.));
        float brush=.82+.36*fract(sin(floor(vA*260.)*12.9898)*43758.5)*(1.-smoothstep(.3,.9,fwidth(vA*260.)));
        vec3 steelC=mix(vec3(.06,.055,.05),mix(vec3(.42,.47,.55),vec3(.2,.24,.31),smoothstep(.1,.7,ry)),sky)*brush;
        steelC+=vec3(1.9,1.85,1.75)*line+vec3(.32,.34,.38)*high;steelC*=(1.-.45*groove)*(.8+.5*f);
        outgoingLight=mix(outgoingLight,steelC,.86*(1.-.35*hamon*(1.-keen)));
        outgoingLight*=.95+.09*grain*(1.-keen);
        outgoingLight=mix(outgoingLight,outgoingLight*.7+vec3(.42,.43,.45)*(.5+.5*sky),.32*hamon*(1.-keen));outgoingLight+=keen*vec3(.3)*(.2+sky+line);
        ${inlay?`vec3 lac=vec3(${(c=>[c.r,c.g,c.b].map(v=>v.toFixed(3)).join(','))(new T.Color(inlay??0))});
        outgoingLight=mix(outgoingLight,lac*(.75+1.1*sky+.8*f)+totalEmissiveRadiance*.6,band*(1.-rim));
        outgoingLight=mix(outgoingLight,mix(vec3(.35,.22,.08),vec3(1.5,1.12,.55),sky),max(max(rim,spine),max(pearl,roundel))*.92);`:''}
        #include <opaque_fragment>`);
  };
  m.customProgramCacheKey=()=>'tang-steel'+(fuller?'f':'')+(inlay??'');
  return m;
}
const gold=c=>{const m=new T.MeshPhysicalMaterial({color:c,metalness:1,roughness:.28,clearcoat:.5,clearcoatRoughness:.2,envMapIntensity:1.5}),k=new T.Color(c);
  // Tang gilt work: a ground of tiny punched rings (魚子紋) under polished scrolls.
  m.onBeforeCompile=s=>{
    s.vertexShader='varying vec3 vOP;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvOP=position;');
    s.fragmentShader='varying vec3 vOP;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`${mirror('.6',`vec3(${k.r.toFixed(3)},${k.g.toFixed(3)},${k.b.toFixed(3)})*1.3`)}
      vec3 q=vOP*900.;vec2 r2=vec2(q.x+q.z,q.y);float fade=1.-smoothstep(.35,.9,fwidth(r2.y));
      float roe=1.-smoothstep(.2,.3,abs(length(fract(r2)-.5)-.24));
      float scroll=1.-smoothstep(.0,.22,abs(sin((r2.x+r2.y)*.18+sin(r2.y*.11)*2.4)));
      outgoingLight*=mix(1.,mix(.66+.22*(1.-roe),1.12,scroll*.7),fade);
      #include <opaque_fragment>`)};
  m.customProgramCacheKey=()=>'tang-gilt'+c;return m};
const lacquer=c=>new T.MeshPhysicalMaterial({color:c,metalness:0,roughness:.42,clearcoat:1,clearcoatRoughness:.18});
const cloth=c=>new T.MeshStandardMaterial({color:c,roughness:.85});
// Cord wound over ray-skin: the diamonds of a wrapped grip.
function wrapMaterial(color,turns){
  const m=new T.MeshStandardMaterial({color,roughness:.75});
  m.onBeforeCompile=s=>{
    s.vertexShader='varying vec2 vW;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvW=uv;');
    s.fragmentShader='varying vec2 vW;\n'+s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
      float a=abs(fract(vW.x*4.+vW.y*${turns.toFixed(1)})-.5),b=abs(fract(vW.x*4.-vW.y*${turns.toFixed(1)})-.5);
      float cord=max(smoothstep(.16,.26,a),smoothstep(.16,.26,b)),gap=1.-cord;
      diffuseColor.rgb=mix(diffuseColor.rgb*(.75+.5*min(a,b)*2.),vec3(.86,.82,.72),gap*.85);`);
  };
  m.customProgramCacheKey=()=>'tang-wrap'+turns;
  return m;
}

// ---- the weapons -------------------------------------------------------
// Each returns [geometry, material] pairs around the fist at the origin.
// ---- the four heroines ---------------------------------------------------
// Each carries one of a kind, in her own colour: a lacquer band down the blade, a glowing stone,
// a silk ribbon, and a guard nobody else has.
export const SIG={
  yue:{inlay:0x4a1f86,gem:0xb78cff,silk:0x7a4fd0},
  chuan:{inlay:0x173a78,gem:0x6cc8ff,silk:0x2f6fd0,pole:0x14213a},
  hong:{inlay:0x8a1a10,gem:0xff7a2a,silk:0xd0301c,teeth:.42},
  luo:{inlay:0x145a3c,gem:0x5fe0a0,silk:0x2f9a64,limb:0x1c5a40},
};
// A cut stone in a gilt collar: flat facets that each catch the light.
function jewel(add,x,y,z,r,axis='x'){
  const g=new T.IcosahedronGeometry(r,0);g.scale(axis==='x'?.7:1,1,axis==='z'?.7:1);g.computeVertexNormals();g.translate(x,y,z);add(g,'gem');
  const b=new T.TorusGeometry(r*1.02,r*.2,6,18);if(axis==='x')b.rotateY(PI/2);b.translate(x,y,z);add(b,'gold');
}
const gemMaterial=c=>new T.MeshPhysicalMaterial({color:c,emissive:c,emissiveIntensity:1.5,roughness:.04,metalness:.1,clearcoat:1,flatShading:true,ior:2.2,specularIntensity:1});
function silk(c){
  const m=new T.MeshStandardMaterial({color:c,roughness:.5,side:T.DoubleSide,emissive:c,emissiveIntensity:.15}),time={value:0};
  m.onBeforeCompile=s=>{s.uniforms.time=time;s.vertexShader='uniform float time;attribute float flow;\n'+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
    transformed.x+=sin(time*5.-flow*7.)*flow*.05;transformed.z+=cos(time*3.7-flow*5.)*flow*.035;transformed.y+=sin(time*4.3-flow*6.)*flow*.02;`)};
  m.customProgramCacheKey=()=>'tang-silk';m.time=time;return m;
}
// A silk ribbon tied to the weapon. Its points live in the world: they hang, swing behind a blow,
// and drift in a little wind. The strip turns its face to the camera.
function liveRibbon(anchor,len,wid,color,hips){
  const N=16,seg=len/N,pos=new Float32Array((N+1)*6),flow=new Float32Array((N+1)*2),hem=new Float32Array((N+1)*2),idx=[];
  for(let i=0;i<=N;i++){flow[i*2]=flow[i*2+1]=i/N;hem[i*2+1]=1}
  for(let i=0;i<N;i++){const a=i*2;idx.push(a,a+2,a+1,a+1,a+2,a+3)}
  // A face-on strip from the start, so the first frame has real normals (a zero normal turns the bloom black).
  for(let i=0;i<=N;i++)pos.set([-wid/2,-i*seg,0,wid/2,-i*seg,0],i*6);
  const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(pos,3));g.setAttribute('flow',new T.BufferAttribute(flow,1));g.setAttribute('hem',new T.BufferAttribute(hem,1));g.setIndex(idx);g.computeVertexNormals();
  const m=new T.MeshStandardMaterial({color,roughness:.45,side:T.DoubleSide,emissive:color,emissiveIntensity:.22});
  // Gold-thread hems down both sides, and a sprinkle of small woven roundels between them.
  m.onBeforeCompile=s=>{
    s.vertexShader='attribute float hem;attribute float flow;varying float vH;varying float vF;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvH=hem;vF=flow;');
    s.fragmentShader='varying float vH;varying float vF;\n'+s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
      float e=1.-smoothstep(.07,.12,min(vH,1.-vH)),dots=1.-smoothstep(.12,.2,length(vec2(fract(vF*${(len*14).toFixed(1)})-.5,(vH-.5)*1.6)));
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(1.,.78,.36),max(e,dots*.8));`).replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\ntotalEmissiveRadiance*=1.-e;');
  };
  m.customProgramCacheKey=()=>'tang-ribbon'+len;
  const mesh=new T.Mesh(g,m);mesh.frustumCulled=false;mesh.matrixAutoUpdate=false;mesh.matrixWorldAutoUpdate=false;
  const center=new T.Vector3(),P=[],Q=[],a=new T.Vector3(),d=new T.Vector3(),v=new T.Vector3(),side=new T.Vector3(),eye=new T.Vector3();let last=0;
  mesh.onBeforeRender=(r,sc,cam)=>{
    anchor.getWorldPosition(a);mesh.matrixWorld.makeTranslation(a.x,a.y,a.z);
    const now=performance.now()/1000,dt=min(.05,last?now-last:0);last=now;
    if(!P.length||P[0].distanceToSquared(a)>9){P.length=Q.length=0;for(let i=0;i<=N;i++){P.push(new T.Vector3(a.x,a.y-i*seg,a.z));Q.push(P[i].clone())}}
    P[0].copy(a);Q[0].copy(a);
    if(hips)center.setFromMatrixPosition(hips.matrixWorld);
    for(let i=1;i<=N;i++){v.subVectors(P[i],Q[i]).multiplyScalar(.94);Q[i].copy(P[i]);P[i].add(v);P[i].y-=10*dt*dt;
      P[i].x+=sin(now*2.3+i*.7)*.00023*i;P[i].z+=cos(now*1.9+i*.5)*.00023*i}
    for(let k=0;k<3;k++)for(let i=1;i<=N;i++){d.subVectors(P[i],P[i-1]);const L=d.length()||1e-6;P[i].copy(P[i-1]).addScaledVector(d,seg/L);if(P[i].y<.02)P[i].y=.02;
      if(hips&&Math.abs(P[i].y-center.y)<.5){
        v.subVectors(P[i],center).setY(0);
        const r=v.length(),radius=.245+Math.max(0,center.y-P[i].y)*.16;
        if(r>1e-5&&r<radius)P[i].addScaledVector(v,Math.min(seg,radius-r)/r);
      }
    }
    cam.getWorldPosition(eye);
    for(let i=0;i<=N;i++){const j=min(i,N-1);d.subVectors(P[j+1],P[j]);v.subVectors(eye,P[i]);side.crossVectors(d,v).normalize().multiplyScalar(wid*.5*(1-.45*i/N));
      v.subVectors(P[i],a);pos.set([v.x-side.x,v.y-side.y,v.z-side.z,v.x+side.x,v.y+side.y,v.z+side.z],i*6)}
    g.attributes.position.needsUpdate=true;g.computeVertexNormals();
  };
  return mesh;
}
// A flat flame or wing: a cone pressed thin, pointing along dir in the y-z plane.
function spike(x,y,z,r,h,ay){const g=new T.ConeGeometry(r,h,6);g.translate(0,h/2,0);g.rotateX(ay);g.scale(.3,1,1);g.translate(x,y,z);return g}

function parts(kind,{trim=0xd9a441,tassel:hair=0xb3261b,plain:bare=false,sig=null}){
  const H=SIG[sig],R=[];
  // Materials are named here and made per man, so one man's glowing edge stays his own.
  const P=[],add=(g,m)=>P.push([g,m]),G='gold',steel='steel',fuller=kind==='sabre';
  const make={gold:()=>gold(trim),steel:()=>steelMaterial({fuller,color:kind==='glaive'?0x9aa1aa:0xd3d9e0,inlay:H?.inlay}),hair:()=>cloth(hair),gem:()=>gemMaterial(H?.gem??0xffffff),silk:()=>silk(H?.silk??hair)};
  const lac=c=>{make['l'+c]=()=>lacquer(c);return 'l'+c},wrap=(c,n)=>{make['w'+c]=()=>wrapMaterial(c,n);return 'w'+c};
  switch(kind){
    case 'modao':{
      // 陌刀: both hands, two edges, as long as the man who swings it.
      add(turn([[-.70,0],[-.68,.01],[-.62,.019],[.46,.0175],[.47,0]],{sides:14}),lac(H?.pole??(bare?0x6b4a2a:0x4a1512)));
      for(const z of H?[-.62,-.45,-.3,-.2,.0,.18,.3]:[-.62,-.2,.18])add(turn([[z-.012,.0195],[z,.0215],[z+.012,.0195]]),G);
      add(turn([[.40,.019],[.44,.026],[.50,.024],[.505,.012]]),G);
      add(disc(.488,.04,.07,.012),G);
      add(blade({from:.50,to:bare?1.42:1.62,width:bare?.05:.066,thick:.0085,both:true,tip:.2,belly:.16,shoulder:.62}),steel);
      if(H){for(const k of [-1,1]){add(spike(0,k*.05,.5,.03,.2,-PI/2+k*.62),G);add(spike(0,k*.032,.47,.018,.11,-PI/2+k*1.1),G);jewel(add,k*.026,0,.47,.016)}R.push([[0,0,.44],1.2,.075])}
      else if(!bare)add(tassel(.42,.18),'hair');
      break;
    }
    case 'lance':case 'spear':case 'shuo':{
      const long=kind==='lance',shuo=kind==='shuo',lo=shuo?-.8:long?-.95:-.85,hi=shuo?.9:long?1.55:1.25,r=shuo?.016:.0135;
      add(turn([[lo-.06,0],[lo-.05,r*.8],[lo,r*1.1],[hi,r],[hi+.01,0]],{sides:12}),lac(shuo?0x3a1a12:0x6b4a2a));
      add(turn([[lo-.09,.002],[lo-.05,r*1.2],[lo,r*1.3]]),G);
      if(shuo)for(const z of [.2,-.1,-.4])add(turn([[z-.008,r*1.1],[z,r*1.25],[z+.008,r*1.1]]),G);
      add(turn([[hi-.06,r*1.05],[hi-.02,r*1.45],[hi+.02,r*1.1],[hi+.05,r*.7],[hi+.06,.004]]),G);
      add(blade({from:hi+.03,to:shuo?1.62:long?1.98:1.52,width:shuo?.047:long?.036:.03,thick:shuo?.011:.009,both:true,tip:.5,belly:.35,shoulder:.55}),steel);
      add(tassel(hi-.05,shuo?.22:.14,.034),'hair');
      break;
    }
    case 'glaive':{
      // Northern broad blade for the rebel vanguard.
      add(turn([[-.74,0],[-.7,.022],[.6,.019],[.61,0]],{sides:12}),lac(0x241d1c));
      add(turn([[.55,.02],[.6,.03],[.64,.026]]),G);add(turn([[-.72,.024],[-.68,.027]]),G);
      add(blade({from:.62,to:1.48,width:.085,thick:.011,tip:.34,curve:.10,belly:.35}),steel);
      add(tassel(.56,.18),'hair');
      break;
    }
    case 'bow':break;
    case 'scimitar':{
      // 彎刀 of the caravans: curved, a crossbar with drooping ends, a capped pommel.
      add(turn([[-.125,.013],[-.06,.0155],[.07,.0145]],{sides:16,ox:.8}),wrap(bare?0x3a2a1a:0x2a1412,22));
      add(turn([[-.155,.0],[-.15,.016],[-.135,.019],[-.125,.015]],{ox:.8}),G);
      add(turn([[.068,.016],[.085,.018]],{ox:.8}),G);
      add(sweep([[0,-.055,.075],[0,-.035,.09],[0,0,.093],[0,.035,.09],[0,.055,.075]],{radius:t=>.0075+.004*sin(t*PI),color:()=>0xffffff,sides:8,seg:16}),G);
      for(const s of [-1,1])if(H)jewel(add,0,s*.058,.072,.013,'y');else add(ball(0,s*.058,.072,.008),G);
      if(H){for(const k of [-1,1]){add(spike(0,k*.058,.075,.014,.07,PI/2-k*.45),G);add(spike(0,k*.03,.09,.01,.05,PI/2-k*.2),G)}jewel(add,0,0,-.155,.013);R.push([[0,-.01,-.16],.75,.05])}
      add(blade({from:.09,to:.80,width:.026,thick:.005,tip:.13,curve:.11,belly:.3,teeth:H?(H.teeth||0):0}),steel);
      break;
    }
    case 'sabre':default:{
      // 橫刀: straight, single edge, a ring pommel and a small plate guard.
      add(turn([[-.125,.0135],[-.02,.0148],[.075,.014]],{sides:16,ox:.82}),wrap(bare?0x3a2a1a:0x2a1412,20));
      for(const [a,b] of [[-.135,-.122],[.072,.083]])add(turn([[a,.0155],[(a+b)/2,.0165],[b,.0155]],{ox:.82}),G);
      add(ring(-.157,.021,.0055),G);add(ball(0,0,-.137,.008),G);
      add(disc(.088,.026,.036,.008),G);
      add(turn([[.092,.014],[.12,.0125]],{sides:4,ox:.42}),G);
      add(blade({from:.092,to:.92,width:.021,thick:.0048,tip:.1}),steel);
      if(H){const arc=PI*1.25,m=new T.TorusGeometry(.052,.0075,8,32,arc);m.rotateZ(-PI/2-arc/2);m.translate(0,-.004,.09);add(m,G);
        for(const k of [-1,1]){const a=-PI/2+k*arc/2;add(ball(.052*cos(a),.052*sin(a)-.004,.09,.011),G)}
        jewel(add,0,0,-.157,.0155);jewel(add,0,-.052,.09,.012,'z');
        for(let i=0;i<12;i++){const a=i*tau/12;add(ball(0,.0275*sin(a),-.157+.0275*cos(a),.0035),G)}add(disc(.0855,.031,.042,.003),G);R.push([[0,-.015,-.178],1.05,.06])}
      else if(!bare)add(sweep([[0,0,-.175],[0,-.03,-.19],[0,-.11,-.2],[0,-.2,-.205]],{radius:t=>.007*(1-t*.6),color:()=>0xffffff,sides:6,seg:12}),'hair');
    }
  }
  return {P,make,R};
}

// The bow lives in the left hand and runs along z, bending in x.
function bowParts(trim,sig){
  const H=SIG[sig],R=[],x=frame.hand+.05,cord=[[x-.11,A,Z-.55],[x-.11,A,Z+.61]];
  const path=[[x-.115,A,Z-.62+.07],[x-.05,A,Z-.5],[x-.02,A,Z-.42],[x+.045,A,Z-.2],[x+.005,A,Z+.03],[x+.045,A,Z+.26],[x-.02,A,Z+.48],[x-.05,A,Z+.56],[x-.115,A,Z+.61]];
  const color=t=>t<.07||t>.93?(H?trim:0xe6dcc4):abs(t-.47)<.06?0x2a1a12:abs(abs(t-.47)-.075)<.012||abs(abs(t-.47)-.27)<(H?.016:.008)||H&&abs(abs(t-.47)-.17)<.006?trim:H?.limb??0x5a1d12;
  const P=[[sweep(path,{radius:t=>.006+.011*sin(min(1,t*1.04)*PI)**.6,color,sides:10,seg:90,ox:.7}),'limb'],[sweep(cord,{radius:()=>.0018,color:()=>0xeee6d2,sides:4,seg:2}),'cord']];
  if(H){const gz=Z+.03,gx=x+.03;
    for(const k of [-1,1]){P.push([spike(0,0,0,.022,.13,k>0?PI/2:-PI/2).rotateY(0).translate(gx,A,gz+k*.07),'gold']);P.push([spike(0,0,0,.014,.08,k>0?PI/2+.5:-PI/2-.5).translate(gx,A,gz+k*.06),'gold'])}
    jewel((g,k)=>P.push([g,k]),gx+.006,A,gz,.017);
    for(const k of [-1,1])R.push([[x-.01,A-.02,gz+k*.05],.85,.05]);
  }
  return {P,R,make:{limb:()=>new T.MeshPhysicalMaterial({vertexColors:true,roughness:.4,clearcoat:.9,clearcoatRoughness:.2,metalness:.15}),cord:()=>new T.MeshStandardMaterial({vertexColors:true,roughness:.6}),
    gold:()=>gold(trim),gem:()=>gemMaterial(H?.gem??0xffffff),silk:()=>silk(H?.silk??0xffffff)}};
}

const shapes=new Map();
// A group of meshes for one hand. inv carries the T-pose into the hand bone's space.
export function makeWeapon(kind,hand,inv,{trim,tassel:hair,plain:bare=false,big=1,sig=null,hips=null}={}){
  if(!SIG[sig])sig=null;
  const key=kind+hand+trim+hair+bare+big+sig;
  if(!shapes.has(key)){
    const s=hand==='R'?-1:1,at=new T.Matrix4().makeTranslation(s*(frame.hand+.045),A-.012,Z+.025);
    const got=kind==='bow'?bowParts(trim??0xd9a441,sig):parts(kind,{trim:trim??0xd9a441,tassel:hair??0xb3261b,plain:bare,sig});
    // The bow grows about its grip; everything else about the fist.
    const gx=frame.hand+.055,gz=Z+.03;
    for(const [g] of got.P){if(kind!=='bow'){g.scale(big,big,big);g.applyMatrix4(at)}else if(big!==1){g.translate(-gx,-A,-gz);g.scale(big,big,big);g.translate(gx,A,gz)}g.applyMatrix4(inv)}
    // Where each ribbon is tied, carried the same way as the shapes.
    got.R=(got.R||[]).map(([p,len,wid])=>{const v=new T.Vector3(...p);if(kind!=='bow'){v.multiplyScalar(big);v.applyMatrix4(at)}else if(big!==1){v.x=(v.x-gx)*big+gx;v.y=(v.y-A)*big+A;v.z=(v.z-gz)*big+gz}v.applyMatrix4(inv);return [v,len*big,wid*big]});
    shapes.set(key,got);
  }
  const {P,make,R}=shapes.get(key),group=new T.Group(),mats={};
  for(const [g,k] of P){const m=mats[k]??=make[k]();const x=new T.Mesh(g,m);x.castShadow=k!=='silk';x.frustumCulled=false;if(m.time)x.onBeforeRender=()=>{m.time.value=performance.now()/1000};group.add(x)}
  const silks=R.map(([v,len,wid])=>{const knot=new T.Object3D();knot.position.copy(v);group.add(knot);const r=liveRibbon(knot,len*.35,wid*.48,SIG[sig]?.silk??0xffffff,hips);group.add(r);return r});
  group.edge=(level,tint)=>{const m=mats.steel;if(m)m.glow.value.set(tint).multiplyScalar(level>=5?.9:level>=4?.6:level>=3?.38:sig?.22:.14);if(mats.gem)mats.gem.emissiveIntensity=level>=5?3:level>=3?2.2:1.5};
  group.dispose=()=>{for(const m of Object.values(mats))m.dispose();for(const r of silks){r.material.dispose();r.geometry.dispose()}};
  return group;
}
