import * as T from 'three';
import { instances, paint, random, swifts } from '../changan/environment.js';
import { autumnGrove } from './liang-market.js';
import { haze } from './breeze.js';

const {sin,cos,PI,hypot,atan2,max,min,abs,floor}=Math,tau=2*PI,sides=[-1,1];
const red=0x9c3a26,timber=0x7c4a31,dark=0x4a3025,gold=0xe0b160,lime=0xe9d9b9,blue=0x2c6793,green=0x4b8f72,clay=0xc79a68;
const smooth=(a,b,v)=>{const k=max(0,min(1,(v-a)/(b-a)));return k*k*(3-2*k)};

// The foot of the cliff, walked from south to north. The caves really do face east over
// the river. Here the rock swings round at the end, so the great facade meets the player.
const track=new T.CatmullRomCurve3([[-27,118],[-27,78],[-27,40],[-27,0],[-26.6,-30],[-24,-55],[-17,-77],[-4,-95],[16,-106],[46,-113],[96,-118]]
  .map(([x,z])=>new T.Vector3(x,0,z)),false,'centripetal');
const reach=track.getLength(),tall=21;
function cliff(u){
  const p=track.getPointAt(max(0,min(1,u/reach))),d=track.getTangentAt(max(0,min(1,u/reach)));
  return {x:p.x,z:p.z,nx:-d.z,nz:d.x,tx:d.x,tz:d.z,turn:atan2(-d.z,d.x)};
}
// Distance along the foot for a given northing on the straight part.
function along(z){
  let a=0,b=reach;
  for(let i=0;i<30;i++){const m=(a+b)/2;if(cliff(m).z>z)a=m;else b=m}
  return a;
}
const rise=u=>tall*smooth(2,34,u)*(1+.08*sin(u*.07)+.05*sin(u*.19+1));

export async function grottoes(){
  const gravel=await new T.TextureLoader().loadAsync('./views/trail.jpg');
  gravel.colorSpace=T.SRGBColorSpace;
  return {bounds:[-30,37,-92,160],sky:{fog:0xe3c39a,density:.0046,
    sun:0xffdcae,power:4.1,ambient:1.5,hemisphere:0xbfd6ff,earth:0xc19a70,angle:[52,34,22]},
    build(s){
      const night={value:0},wall=placer(s);
      heavens(s,night);
      rock(s,night);
      caves(s,wall,night);
      greatHall(s,wall,night);
      river(s,night);
      shrines(s);
      road(s);
      ground(s,gravel);
      haze(s,'dunhuang',s.small);
      s.ticks.push(swifts(s.root,s.wind,-6,21,-30,1.6));
      dusk(s,night);
    }};
}

// The lamps in the caves come on as the sky goes out.
function dusk(s,night){
  const day=[s.sun,s.ambient].map(l=>l.color.clone()),under=s.ambient.groundColor.clone();
  const moon=[new T.Color(0x44568f),new T.Color(0x4a5a96)],loam=new T.Color(0x3a3048);
  const air=s.scene.fog.color.clone(),shade=new T.Color(0x232742);
  s.ticks.push((t,r)=>{
    const k=r.dusk||0;
    if(abs(k-night.value)<.002&&s.duskSet)return;
    s.duskSet=true;night.value=k;
    s.sun.color.copy(day[0]).lerp(moon[0],k);
    s.ambient.color.copy(day[1]).lerp(moon[1],k);
    s.ambient.groundColor.copy(under).lerp(loam,k);
    s.scene.fog.color.copy(air).lerp(shade,k);
  });
}

const horizon=`
  uniform float night;
  float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
  float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
    return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
  float crag(vec2 a,float n){return noise(a*n+31.)*.5+noise(a*n*2.3+57.)*.3+noise(a*n*5.7+83.)*.2;}
  vec3 heaven(vec3 d){
    float y=max(d.y,-.02),a=atan(d.x,-d.z),east=smoothstep(-.1,.9,d.x);vec2 ring=normalize(d.xz+1e-5);
    vec3 low=mix(vec3(.86,.6,.36),vec3(1.12,.74,.4),east),high=mix(vec3(.1,.26,.47),vec3(.16,.31,.47),east);
    vec3 c=mix(low,vec3(.43,.5,.53),smoothstep(0.,.19,y));
    c=mix(c,high,smoothstep(.12,.72,y));
    vec2 q=d.xz/(.18+y);
    float veil=smoothstep(.47,.86,noise(q*vec2(.9,2.6)+3.)*.62+noise(q*vec2(2.7,7.)+7.)*.38)*smoothstep(.05,.24,y);
    c=mix(c,vec3(1.,.84,.65),veil*.5);
    float sun=max(0.,dot(normalize(d),normalize(vec3(52.,34.,22.))));
    c+=vec3(1.,.62,.28)*(.34*pow(sun,9.)+.6*pow(sun,90.));
    vec3 n=mix(vec3(.055,.05,.105),vec3(.006,.011,.035),smoothstep(.0,.5,y));
    vec2 cell=floor(vec2(a*190.,d.y*240.));
    float star=step(.9915,hash(cell))*pow(max(0.,1.-2.*length(fract(vec2(a*190.,d.y*240.))-.5)),2.);
    n+=smoothstep(.45,.95,night)*star*vec3(.8,.87,1.)*2.4*smoothstep(.05,.2,y);
    n+=vec3(.06,.07,.14)*smoothstep(.45,.8,noise(vec2(ring.x*2.2+d.y*3.,ring.y*2.2+d.y*5.)))*smoothstep(.1,.4,y);
    c=mix(c,n,night);
    // Sanwei's bare crags stand to the east. The singing sands roll away to the south and west.
    float far=.045+.12*crag(ring+9.,5.)*smoothstep(-.35,.5,d.x),near=.02+.1*crag(ring+2.,3.1)*smoothstep(-.5,.35,d.x);
    float dune=.035+.085*abs(sin(a*2.+.6))+.03*sin(a*5.);
    vec3 haze=mix(vec3(.73,.5,.33),vec3(.04,.04,.085),night);
    float light=.72+.28*noise(vec2(ring.x*40.+ring.y*31.,d.y*70.));
    c=mix(c,mix(haze,vec3(.43,.27,.2)*(1.-.86*night),.42)*light,smoothstep(.004,-.002,d.y-far));
    c=mix(c,mix(haze,vec3(.36,.2,.13)*(1.-.88*night),.66)*light,smoothstep(.004,-.002,d.y-near));
    float lee=smoothstep(-.3,.4,sin(a*2.+.6)*cos(a*2.+.6));
    c=mix(c,mix(haze,mix(vec3(.82,.55,.29),vec3(.48,.28,.15),lee)*(1.-.88*night),.7),smoothstep(.003,-.002,d.y-dune)*smoothstep(.25,-.1,d.x));
    return c;
  }`;

function heavens(s,night){
  const sky=s.sky;
  sky.position.y=0;sky.rotation.y=0;
  sky.material.onBeforeCompile=shader=>{
    shader.uniforms.night=night;
    shader.vertexShader='varying vec3 vista;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n vista=position;');
    shader.fragmentShader='varying vec3 vista;\n'+horizon+shader.fragmentShader.replace('#include <map_fragment>','diffuseColor.rgb=heaven(normalize(vista));');
  };
  sky.material.customProgramCacheKey=()=>'dunhuang-sky';
}

// Everything on the cliff is laid out as metres along it, metres up and metres out.
function placer(s){
  return (u,y,v)=>{
    const c=cliff(u);
    return {x:c.x+c.nx*v,y,z:c.z+c.nz*v,turn:c.turn};
  };
}

function rock(s,night){
  const rows=s.small?22:34,cols=s.small?150:260,pos=[],uv=[],rgb=[],index=[],rng=random(91);
  const tone=new T.Color(),sand=new T.Color(0xe3bd88),loess=new T.Color(0xb4906a),deep=new T.Color(0x7d5f48);
  const wave=(a,b)=>sin(a*1.7+b*.6)*.5+sin(a*.63-b*1.3+2)*.6+sin(a*3.9+b*2.1)*.22;
  const ledge=.62;
  for(let i=0;i<=cols;i++){
    const u=reach*i/cols,c=cliff(u),h=rise(u);
    for(let j=0;j<=rows;j++){
      const k=j/rows,face=min(1,k/ledge),top=max(0,(k-ledge)/(1-ledge));
      const y=h*face+top*(9*smooth(0,40,u)+7*sin(u*.045+1)**2)*(.4+.6*top)-.2;
      // Beds of pebble and silt weather at different rates.
      const bed=.34*sin(y*2.9+.4*sin(u*.2))+.2*sin(y*6.3+u*.05);
      const out=(top?0:bed)+(top?.55:.55*smooth(0,3,y)*(u<along(84)?1.6:.45))*wave(u*.35,y*.4)-(top?0:.8*smooth(15,20,y)*max(0,sin(u*.9+sin(u*.31)*2))**3)-1.7*face*face-top*62-(1-smooth(0,30,u))*6*face;
      pos.push(c.x+c.nx*out+(top?3*sin(u*.06+top*5)*top:0),y,c.z+c.nz*out);
      uv.push(u/6.2,(top?h+top*62:y)/6.2);
      tone.copy(loess).lerp(deep,.5+.5*sin(y*2.9+.4*sin(u*.2))*.62).lerp(sand,top?min(1,top*9):.16+.2*rng());
      const shade=.86+.2*rng()-.2*(1-smooth(0,1.4,y));
      rgb.push(tone.r*shade,tone.g*shade,tone.b*shade);
      if(i&&j){const q=i*(rows+1)+j,r=q-rows-1;index.push(r-1,q-1,q,r-1,q,r)}
    }
  }
  const g=new T.BufferGeometry();
  g.setIndex(index);
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  g.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
  g.computeVertexNormals();
  const mat=new T.MeshStandardMaterial({vertexColors:true,roughness:.97,side:T.DoubleSide,bumpMap:s.mats.dust.map,bumpScale:.16});
  mat.onBeforeCompile=shader=>{
    shader.uniforms.grain={value:s.mats.dust.map};
    shader.vertexShader='varying vec2 bed;varying float high;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n bed=uv;high=normal.y;');
    shader.fragmentShader='uniform sampler2D grain;varying vec2 bed;varying float high;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      float a=texture2D(grain,bed*vec2(.46,2.1)).r,b=texture2D(grain,bed*1.9).g,c=texture2D(grain,bed*.17).r;
      float wall=1.-smoothstep(.35,.8,high);
      diffuseColor.rgb*=mix(1.,.5+1.1*a,wall)*(.72+.95*b)*(.8+.6*c);
      diffuseColor.rgb*=1.-.3*wall*smoothstep(.42,.2,b);
      // Cobbles stand proud of the silt that holds them.
      vec2 cell=bed*vec2(15.,17.),id=floor(cell),q=fract(cell)-.5;
      float h=fract(sin(dot(id,vec2(127.1,311.7)))*43758.5),g=fract(h*91.7);
      float layer=smoothstep(.35,.75,texture2D(grain,vec2(bed.x*.05,bed.y*.75)).g);
      float peb=step(.34,h)*wall*layer,d=length((q-vec2(g-.5,h-.5)*.34)*vec2(1.,1.35))/(.2+.22*g);
      diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*mix(vec3(.62,.66,.72),vec3(1.5,1.4,1.28),g)*(1.1-.5*q.y*-1.),peb*smoothstep(1.,.72,d));
      diffuseColor.rgb*=1.-.55*peb*smoothstep(.35,0.,abs(d-1.08));
      // Rain has drawn long stains down from the lip.
      float stain=texture2D(grain,vec2(bed.x*.9,bed.y*.04)).r;
      diffuseColor.rgb*=1.-.5*wall*smoothstep(.5,.78,stain)*smoothstep(.4,3.,bed.y);
      diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(1.22,1.1,.9),smoothstep(.45,0.,bed.y)*wall);`);
  };
  const m=s.item(g,mat,0,0,0);m.receiveShadow=true;m.castShadow=false;m.frustumCulled=false;
  // The walkable court ends just short of the rock.
  for(let u=0;u<reach;u+=2.2){
    const c=cliff(u);
    s.solid(c.x-c.nx*4.1,c.z-c.nz*4.1,abs(c.nx)*8.4+1.6,abs(c.nz)*8.4+1.6,30);
  }
}

// Looking into a painted chamber from outside: ceiling, side walls, niche and figures,
// drawn in one-point perspective and lit from within after dark.
function chamber(seed,rich){
  const rng=random(seed),W=320,H=rich?352:300;
  const pick=a=>a[floor(rng()*a.length)];
  return paint(W,H,c=>{
    const cx=W/2,cy=H*.47,bx=W*.245,by=H*.23,walls=['#8e4a34','#27546e','#3f6d58','#a27a48'];
    c.fillStyle='#1d120d';c.fillRect(0,0,W,H);
    const side=(pts,col)=>{c.fillStyle=col;c.beginPath();pts.forEach(p=>c.lineTo(...p));c.fill()};
    side([[0,0],[W,0],[cx+bx,cy-by],[cx-bx,cy-by]],'#4c2a20');
    side([[0,H],[W,H],[cx+bx,cy+by*1.25],[cx-bx,cy+by*1.25]],'#5d4331');
    const hue=pick(walls);
    for(const d of sides)side([[cx+d*W/2,0],[cx+d*bx,cy-by],[cx+d*bx,cy+by*1.25],[cx+d*W/2,H]],d<0?'#6d4431':'#7c5138');
    // Rows of small seated figures cover the side walls.
    for(const d of sides)for(let i=0;i<5;i++)for(let j=0;j<7;j++){
      const k=(i+.5)/5,x=cx+d*(bx+(W/2-bx)*k),top=(cy-by)*(1-k),bot=(cy+by*1.25)+(H-cy-by*1.25)*k,y=top+(bot-top)*(j+.5)/8,r=3+6*k;
      c.fillStyle=pick(walls);c.beginPath();c.ellipse(x,y,r*.75,r*1.25,0,0,tau);c.fill();
      c.fillStyle='#d7ad77';c.beginPath();c.ellipse(x,y+r*.35,r*.36,r*.6,0,0,tau);c.fill();
      c.fillStyle='#2b1712';c.beginPath();c.arc(x,y-r*.42,r*.26,0,tau);c.fill();
    }
    // Coffered ceiling with a lotus at its centre.
    c.save();c.translate(cx,(cy-by)*.52);c.scale(1,.42);
    for(let i=4;i>0;i--){c.fillStyle=[0,'#d9a758','#2f6a83','#a54330','#4d8268'][i];c.fillRect(-i*21,-i*21,i*42,i*42)}
    for(let i=0;i<8;i++){c.rotate(PI/4);c.fillStyle='#eed09a';c.beginPath();c.ellipse(0,12,5,11,0,0,tau);c.fill()}
    c.restore();
    c.fillStyle=hue;c.fillRect(cx-bx,cy-by,bx*2,by*2.25);
    c.strokeStyle='#dcae66';c.lineWidth=3;c.strokeRect(cx-bx+2,cy-by+2,bx*2-4,by*2.25-4);
    const halo=(x,y,r)=>{
      for(const [k,col] of [[1,'#c99146'],[.86,'#23556c'],[.7,'#9d3d2a'],[.54,'#e3c183']]){c.fillStyle=col;c.beginPath();c.arc(x,y,r*k,0,tau);c.fill()}
    };
    const figure=(x,y,h,robe,seated)=>{
      halo(x,y-h*.78,h*.25);
      c.fillStyle=robe;c.beginPath();
      if(seated){c.moveTo(x-h*.14,y-h*.62);c.quadraticCurveTo(x-h*.5,y-h*.2,x-h*.48,y);c.lineTo(x+h*.48,y);c.quadraticCurveTo(x+h*.5,y-h*.2,x+h*.14,y-h*.62)}
      else{c.moveTo(x-h*.1,y-h*.64);c.quadraticCurveTo(x-h*.22,y-h*.3,x-h*.13,y);c.lineTo(x+h*.13,y);c.quadraticCurveTo(x+h*.2,y-h*.3,x+h*.1,y-h*.64)}
      c.fill();
      c.fillStyle='#e2bd8b';c.beginPath();c.ellipse(x,y-h*.76,h*.085,h*.11,0,0,tau);c.fill();
      c.fillStyle='#22170f';c.beginPath();c.ellipse(x,y-h*.86,h*.09,h*.065,0,0,tau);c.fill();c.beginPath();c.arc(x,y-h*.93,h*.045,0,tau);c.fill();
      c.strokeStyle='#e9c98a';c.lineWidth=1.6;for(let i=0;i<4;i++){c.beginPath();c.arc(x,y-h*.66,h*(.1+i*.07),.35,PI-.35);c.stroke()}
    };
    const foot=cy+by*1.2;
    figure(cx,foot,by*(rich?2:1.8),'#a33b29',true);
    for(const d of sides){figure(cx+d*bx*.58,foot,by*1.45,d<0?'#3b7a66':'#2d6381',false);if(rich)figure(cx+d*bx*.86,foot+4,by*1.2,'#b88b4c',false)}
    const g=c.createRadialGradient(cx,cy+12,18,cx,cy,W*.66);
    g.addColorStop(0,'rgba(20,9,5,0)');g.addColorStop(1,'rgba(14,7,6,.8)');c.fillStyle=g;c.fillRect(0,0,W,H);
    for(let i=0;i<900;i++){c.fillStyle=rng()<.5?'#ecd3a31c':'#1b0d0926';c.fillRect(rng()*W,rng()*H,1+rng()*5,1+rng()*3)}
  });
}
function frieze(seed){
  // Weathered painting round the mouths, where the front chamber has fallen away.
  const rng=random(seed);
  return paint(512,320,c=>{
    c.fillStyle='#c3a67c';c.fillRect(0,0,512,320);
    for(let i=0;i<9;i++)for(let j=0;j<5;j++){
      const x=30+i*57,y=34+j*64;
      c.fillStyle=['#5c8c79','#a8523b','#3c6f8c','#b98a4c'][(i+j*3)%4]+'b0';c.beginPath();c.arc(x,y,20,0,tau);c.fill();
      c.fillStyle='#7c3c2bcc';c.beginPath();c.ellipse(x,y+9,12,14,0,0,tau);c.fill();
      c.fillStyle='#e4c091';c.beginPath();c.arc(x,y-7,6.5,0,tau);c.fill();
    }
    c.fillStyle='#9b4631aa';c.fillRect(0,0,512,9);c.fillRect(0,311,512,9);
    for(let i=0;i<70;i++){
      c.fillStyle=rng()<.6?'#a98259':'#b99a6f';c.beginPath();
      const x=rng()*512,y=rng()*320,r=8+rng()*38;
      for(let a=0;a<9;a++)c.lineTo(x+cos(a*.7)*r*(.5+rng()*.6),y+sin(a*.7)*r*(.4+rng()*.5));
      c.fill();
    }
    c.globalCompositeOperation='destination-out';
    for(let i=0;i<150;i++){
      const a=rng()*tau,k=.86+rng()*.3,x=256+256*k*max(-1,min(1,1.25*cos(a))),y=160+160*k*max(-1,min(1,1.25*sin(a)));
      c.beginPath();for(let b=0;b<8;b++){const q=8+rng()*25;c.lineTo(x+q*cos(b*.8),y+q*sin(b*.8))}c.fill();
    }
  });
}
// Painted openings stay readable by day and turn into lamplit windows by night.
function lit(map,night,glow){
  const mat=new T.MeshStandardMaterial({map,roughness:.95});
  mat.onBeforeCompile=shader=>{
    shader.uniforms.night=night;
    shader.fragmentShader='uniform float night;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
      float well=1.-smoothstep(.1,.72,length((vMapUv-vec2(.5,.45))*vec2(1.,.9)));
      outgoingLight+=diffuseColor.rgb*vec3(1.,.69,.37)*(${glow.toFixed(2)}+night*3.4*(.35+well));
      #include <opaque_fragment>`);
  };
  return mat;
}

function caves(s,wall,night){
  const {box,rod,mats}=s,rng=random(417),openings=[[],[],[],[]],plates=[],halos=[];
  const rooms=[11,23,37,59].map((n,i)=>lit(chamber(n,i===3),night,.3));
  const flat=new T.PlaneGeometry();
  const put=(u,y,v,w,h,d,color,mat=mats.wood,tilt=0,roll=0)=>{const p=wall(u,y,v);box(p.x,p.y,p.z,w,h,d,color,mat,p.turn,tilt,roll)};
  const lean=y=>-1.7*(y/tall)**2;
  const first=along(84),last=along(-74),big=[30,6,-18].map(along);
  function cave(u,y,w,h,kind){
    const v=.95+lean(y+h/2),p=wall(u,y+h/2,v);
    openings[kind].push([p.x,p.y,p.z,w,h,1,0xffffff,p.turn]);
    const q=wall(u,y+h/2+.25,v-.07);
    plates.push([q.x,q.y,q.z,w+2.5,h+1.5,1,0xffffff,q.turn]);
    halos.push([u,y+h*.5,v+.35,w,h]);
    for(const d of sides)put(u+d*(w/2+.12),y+h/2,v+.12,.26,h+.3,.36,red);
    put(u,y+h+.14,v+.14,w+.95,.32,.44,red);
    put(u,y+.04,v+.2,w+.6,.17,.66,0x9b8467,mats.stone);
    for(let i=-2;i<=2;i++)put(u+i*w*.23,y+h+.4,v+.18,.2,.24,.5,i%2?green:blue);
  }
  for(const [row,base] of [0,6.15,11.5].entries()){
    let u=first+rng()*3;
    while(u<last){
      const near=row?null:big.find(b=>abs(b-u)<6.4);
      if(near){u+=1;if(abs(near-u)<.8||u>near+6.4-.5)continue;else continue}
      const w=row?2.1+rng()*1.1:2.6+rng()*.9,h=row?2.5+rng()*.5:3+rng()*.5;
      if(rise(u)>base+h+2.2){
        cave(u,base+.05,w,h,floor(rng()*3));
        // Some mouths keep a small timber porch under its own eave.
        if(rng()<(row?.34:.5)){
          const v=lean(base+h)+2.2;
          for(const d of sides)put(u+d*(w/2+.75),base+h/2+.2,v,.24,h+.5,.24,red);
          put(u,base+h+.5,v,w+2.3,.28,.3,dark);
          put(u,base+h+1.1,v-.75,w+3.1,.16,2.7,0x5f5a58,mats.tile,.42);
          put(u,base+h+1.62,v-1.9,w+2.6,.3,.3,0x4d4745,mats.stone);
          for(let i=-3;i<=3;i++)put(u+i*(w+1.6)/6,base+h+.83,v-.1,.13,.15,1.3,timber,mats.wood,.42);
        }
      }
      u+=w+2.9+rng()*1.8;
    }
  }
  for(const u of big)cave(u,.05,4.5,4.7,3);
  // Plank walks cling to beams socketed in the rock, one for each upper tier.
  for(const [n,y] of [6.1,11.45].entries()){
    const from=first+(n?16:4),to=last-(n?9:2),v=lean(y)+1.35;
    for(let u=from;u<to;u+=.62)put(u,y-.06,v,.57,.11,2.2,u*7%3<1?0xb88a5d:0xa37450);
    for(let u=from;u<to;u+=3.1){
      put(u,y-.3,v-.1,.26,.28,2.9,dark);
      const a=wall(u,y-2.1,lean(y)+.25),b=wall(u,y-.4,v+.85);
      rod([a.x,a.y,a.z],[b.x,b.y,b.z],.085,timber);
      put(u,y+.55,v+1.02,.13,1.15,.13,red);
    }
    for(const dy of [.45,1.06])for(let u=from;u<to-3;u+=3.1)put(u+1.55,y+dy,v+1.02,3.15,.09,.09,red);
  }
  // Ladders between the tiers.
  for(const [z,y,h] of [[62,0,6.1],[17,0,6.1],[-6,6.1,5.35],[41,6.1,5.35],[-42,0,6.1]]){
    const u=along(z),v=lean(y)+2.7;
    for(const d of sides){
      const a=wall(u+d*.36,y,v+.9),b=wall(u+d*.36,y+h+.8,v-.35+lean(y+h)-lean(y));
      rod([a.x,a.y,a.z],[b.x,b.y,b.z],.065,timber);
    }
    for(let i=1;i<h/.38;i++){
      const k=i*.38/(h+.8),a=wall(u-.36,y+i*.38,v+.9-1.25*k),b=wall(u+.36,y+i*.38,v+.9-1.25*k);
      rod([a.x,a.y,a.z],[b.x,b.y,b.z],.04,0xa87c53);
    }
  }
  for(const [i,list] of openings.entries())instances(s.root,flat,rooms[i],list,false);
  const faded=new T.MeshStandardMaterial({map:frieze(77),roughness:.96,alphaTest:.5});
  instances(s.root,flat,faded,plates,false);
  glowing(s,halos.map(([u,y,v,w,h])=>{const p=wall(u,y,v);return [p.x,p.y,p.z,w*2.3,h*2.1,1,0xffffff,p.turn]}),night);
}
// One draw for every lamp halo along the cliff.
function glowing(s,items,night){
  const mat=new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,fog:false,uniforms:{night,time:s.wind},
    vertexShader:'varying vec2 q;varying float k;uniform float time;void main(){q=uv*2.-1.;vec4 p=instanceMatrix[3];k=.82+.18*sin(time*5.+p.x*3.+p.z*7.+p.y);gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}',
    fragmentShader:'varying vec2 q;varying float k;uniform float night;void main(){float r=max(0.,1.-length(q));if(night<.01)discard;gl_FragColor=vec4(1.,.56,.2,night*k*(.62*r*r));}'});
  const m=instances(s.root,new T.PlaneGeometry(),mat,items,false,false);m.renderOrder=3;
}

// Four storeys of eaves against the rock, with the colossal figure behind them.
function greatHall(s,wall,night){
  const {box,mats,solid}=s;
  const u=(()=>{let best=0,d=1e9;for(let k=0;k<reach;k+=.5){const c=cliff(k),q=hypot(c.x-4,c.z+101);if(q<d){d=q;best=k}}return best})();
  const c=cliff(u),at=(a,y,v)=>({x:c.x+c.tx*a+c.nx*v,y,z:c.z+c.tz*a+c.nz*v});
  const put=(a,y,v,w,h,d,color,mat=mats.wood,tilt=0,roll=0)=>{const p=at(a,y,v);box(p.x,p.y,p.z,w,h,d,color,mat,c.turn,tilt,roll)};
  const tiles=paint(128,128,g=>{
    for(let i=0;i<4;i++){
      const x=i*32,k=g.createLinearGradient(x,0,x+32,0);
      for(const [p,col] of [[0,'#2c3a3a'],[.16,'#93a79c'],[.26,'#4c5f59'],[.55,'#5b6f67'],[1,'#36433f']])k.addColorStop(p,col);
      g.fillStyle=k;g.fillRect(x,0,32,128);
      for(let j=0;j<3;j++){g.fillStyle='#161d1dbb';g.fillRect(x,j*43,32,3);g.fillStyle='#e9fff044';g.fillRect(x,3+j*43,32,1)}
    }
  });
  tiles.wrapS=tiles.wrapT=T.RepeatWrapping;tiles.anisotropy=4;
  const roof=new T.PlaneGeometry(2,1,36,12),{position:p,uv}=roof.attributes;
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),v=p.getY(i)+.5;
    p.setXYZ(i,x*(1+.035*v*v),(1-v)**1.55+.3*abs(x)**7*v*v,v);
    uv.setXY(i,x*15,v*7);
  }
  roof.computeVertexNormals();
  const glaze=new T.MeshStandardMaterial({map:tiles,bumpMap:tiles,bumpScale:.04,side:T.DoubleSide,roughness:.62}),roofs=[];
  const lattice=paint(256,256,g=>{
    g.fillStyle='#e6b877';g.fillRect(0,0,256,256);
    g.fillStyle='#50231a';for(let i=0;i<=256;i+=21){g.fillRect(i-3,0,6,256);g.fillRect(0,i-3,256,6)}
    g.fillStyle='#7f2d1e';g.fillRect(0,176,256,80);g.strokeStyle='#d9a857';g.lineWidth=5;g.strokeRect(16,188,104,56);g.strokeRect(136,188,104,56);
    g.strokeStyle='#54211a';g.lineWidth=18;g.strokeRect(0,0,256,256);g.fillRect(120,0,16,256);
  });
  const colossus=paint(512,640,g=>{
    // Seen through the open bays: a calm face, a red robe and lamplight from below.
    g.fillStyle='#24120d';g.fillRect(0,0,512,640);
    const h=g.createRadialGradient(256,190,40,256,190,290);
    h.addColorStop(0,'#c7803c');h.addColorStop(.6,'#5d2c1c');h.addColorStop(1,'#1c0e0b');g.fillStyle=h;g.fillRect(0,0,512,640);
    for(const [r,col] of [[112,'#1f4a5c'],[103,'#b07f3c'],[95,'#6e2a20']]){g.fillStyle=col;g.beginPath();g.arc(256,140,r,0,tau);g.fill()}
    for(let i=0;i<28;i++){g.save();g.translate(256,140);g.rotate(i*tau/28);g.fillStyle='#c9964a';g.beginPath();g.moveTo(-4,-96);g.lineTo(0,-110);g.lineTo(4,-96);g.fill();g.restore()}
    const robe=g.createLinearGradient(0,230,0,640);robe.addColorStop(0,'#7d2c20');robe.addColorStop(1,'#3a130f');
    g.fillStyle=robe;g.beginPath();g.moveTo(214,214);g.quadraticCurveTo(70,246,26,420);g.lineTo(0,640);g.lineTo(512,640);g.lineTo(486,420);g.quadraticCurveTo(442,246,298,214);g.fill();
    // Folds of the robe, gilt where the lamps catch them.
    for(let i=0;i<11;i++){
      const y=250+i*32,w=64+i*15;
      g.strokeStyle=i%2?'#a8632f':'#c88f48';g.lineWidth=3.4;g.beginPath();g.moveTo(256-w,y-30);g.quadraticCurveTo(256,y+54+i*3,256+w,y-30);g.stroke();
      g.strokeStyle='#2a0e0b88';g.lineWidth=6;g.beginPath();g.moveTo(256-w,y-25);g.quadraticCurveTo(256,y+60+i*3,256+w,y-25);g.stroke();
    }
    const skin=g.createRadialGradient(272,128,8,256,146,76);
    skin.addColorStop(0,'#d8a868');skin.addColorStop(.7,'#b27c45');skin.addColorStop(1,'#74462a');g.fillStyle=skin;
    g.fillRect(230,188,52,42);g.beginPath();g.ellipse(256,148,51,61,0,0,tau);g.fill();
    for(const d of sides){g.beginPath();g.ellipse(256+d*53,158,8,30,0,0,tau);g.fill()}
    g.strokeStyle='#6e4128';g.lineWidth=2;for(const y of [208,217]){g.beginPath();g.arc(256,y-22,26,.6,PI-.6);g.stroke()}
    g.fillStyle='#1f2b3b';g.beginPath();g.ellipse(256,106,55,36,0,PI,tau);g.quadraticCurveTo(256,86,201,106);g.fill();g.beginPath();g.arc(256,70,22,0,tau);g.fill();
    for(let i=0;i<78;i++){const a=PI+((i%13)+.5)*PI/13,k=1-floor(i/13)*.15;g.fillStyle=i%2?'#3c5068':'#2c3d52';g.beginPath();g.arc(256+54*k*cos(a),104+35*k*sin(a),3.2,0,tau);g.fill()}
    g.strokeStyle='#4b2a1c';g.lineCap='round';
    for(const d of sides){
      g.lineWidth=2.4;g.beginPath();g.moveTo(256+d*8,134);g.quadraticCurveTo(256+d*24,121,256+d*42,133);g.stroke();
      g.lineWidth=3;g.beginPath();g.moveTo(256+d*13,148);g.quadraticCurveTo(256+d*26,154,256+d*40,146);g.stroke();
    }
    g.lineWidth=2;g.beginPath();g.moveTo(252,136);g.quadraticCurveTo(253,160,248,168);g.quadraticCurveTo(256,174,264,168);g.stroke();
    g.fillStyle='#8d4630';g.beginPath();g.ellipse(256,183,13,4,0,0,tau);g.fill();
    g.fillStyle='#f0d9a2';g.beginPath();g.arc(256,122,3,0,tau);g.fill();
    // The upper storeys keep the head in shade by day.
    const dim=g.createLinearGradient(0,0,0,640);dim.addColorStop(0,'#150a0899');dim.addColorStop(.2,'#150a0822');dim.addColorStop(1,'#150a08aa');g.fillStyle=dim;g.fillRect(0,0,512,640);
  });
  const W=13,levels=[[0,7.2,W],[7.6,6.1,W-1.4],[14.1,5.5,W-2.9],[20,4.9,W-4.5]],panes=[];
  put(0,.35,4.4,2*W+5,.7,8.6,0xa98c6c,mats.stone);
  put(0,.78,4.2,2*W+3.6,.28,7.6,0xbfa17d,mats.stone);
  for(let i=0;i<3;i++)put(0,.12+i*.22,9.7-i*.42,9,.24,.5,0xc2a684,mats.stone);
  for(const [n,[y0,h,half]] of levels.entries()){
    const y=y0+(n?0:.9),front=6.6-n*.75,bays=n<2?7:5,step=2*half/bays;
    put(0,y+h/2,front-3.6,2*half,h,5.6,0xb98d63,mats.plaster);
    for(let i=0;i<=bays;i++){
      const a=-half+i*step;
      put(a,y+h*.46,front,.46,h*.92,.46,red);
      put(a,y+.16,front,.8,.32,.8,0x8f7b66,mats.stone);
      for(const [k,w,col] of [[.8,1.1,green],[.87,1.6,blue],[.94,2.1,red]])put(a,y+h*k,front+.2,w,.24,.6+w*.35,col);
    }
    for(const [k,t,col] of [[.74,.36,red],[.985,.4,dark],[.79,.14,gold]])put(0,y+h*k,front+.04,2*half+.6,t,.5,col);
    for(let i=0;i<bays;i++){
      const a=-half+(i+.5)*step;
      if(abs(a)<step*1.2&&n<3)continue;
      const q=at(a,y+h*.37,front-.12);
      panes.push([q.x,q.y,q.z,step-.46,h*.72,1,0xffffff,c.turn]);
    }
    if(n)for(const dy of [.32,.95])put(0,y+dy,front+1.15,2*half+1.6,.12,.12,red);
    if(n)for(let i=0;i<=bays*3;i++)put(-half-.7+i*(2*half+1.4)/(bays*3),y+.5,front+1.15,.1,1,.1,red);
    if(n)put(0,y-.05,front+.6,2*half+1.9,.2,1.8,timber);
    const q=at(0,y+h,front-2.9);
    roofs.push([q.x,q.y,q.z,half+2.2,n===3?3.1:1.75,5.6,0xffffff,c.turn]);
    for(let i=0;i<half*2.1;i++)put(-half-1.6+i*(2*half+3.2)/(half*2.1),y+h+.1,front+1.35,.13,.15,2.1,timber,mats.wood,.16);
    for(const d of sides){
      put(d*(half+2.1),y+h+.5,front+2.5,.2,.5,.2,gold,s.metal);
      const b=at(d*(half+2.1),y+h-.15,front+2.5);
      s.oval(b.x,b.y,b.z,.17,.24,.17,0xb9863c,s.metal);
    }
  }
  put(0,28.3,3.2,2*(W-4.5)+3.4,.5,.6,0x4a5451,mats.stone);
  for(const d of sides)put(d*(W-2.9),28.9,3.2,.5,1.5,.5,0x58655f,mats.stone,0,-d*.25);
  instances(s.root,roof,glaze,roofs);
  instances(s.root,new T.PlaneGeometry(),lit(lattice,night,.1),panes,false);
  const seen=lit(colossus,night,.22),body=at(0,11.2,6.55);
  // The three middle bays stay open through three storeys.
  const great=s.item(new T.PlaneGeometry(8.6,19.4),seen,body.x,body.y,body.z);great.rotation.y=c.turn;great.castShadow=false;
  for(const [y,w] of [[6.9,9.4],[13.4,9],[19.6,8.6]])put(0,y,6.9-.75*floor(y/7),w,.5,.5,red);
  for(const d of sides)put(d*4.35,11,6.75,.36,19.6,.36,red);
  glowing(s,[[...Object.values(at(0,12,7.5)),26,26,1,0xffffff,c.turn]],night);
  for(const d of sides)for(const k of [5.4,10.4]){
    const q=at(d*k,0,11.6);
    box(q.x,.5,q.z,.8,1,.8,0xa99273,mats.stone,c.turn);s.lamp(q.x,1.1,q.z,3.4);solid(q.x,q.z,.8,.8,1.6);
  }
  for(let a=-W-2;a<=W+2;a+=2)for(const v of [2,5,8]){const q=at(a,0,v);solid(q.x,q.z,2.9,2.9,9)}
}

function river(s,night){
  // A braided desert stream: more gravel than water for most of the year.
  const water=new T.ShaderMaterial({transparent:true,uniforms:{clock:s.wind,night,noiseMap:{value:s.mats.dust.map}},
    vertexShader:'varying vec3 p;void main(){p=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}',
    fragmentShader:`varying vec3 p;uniform float clock;uniform sampler2D noiseMap;${horizon}
      float flow(vec2 q){return texture2D(noiseMap,q*vec2(.33,.1)+vec2(clock*.01,-clock*.06)).r+texture2D(noiseMap,q*vec2(.7,.24)+vec2(0.,-clock*.09)).g;}
      void main(){
        vec2 q=p.xz;float bend=49.+3.5*sin(q.y*.045)+1.6*sin(q.y*.13),w=5.2+1.4*sin(q.y*.08);
        float shoal=texture2D(noiseMap,q*.05).r,edge=w-abs(q.x-bend)+shoal*2.4-.9;
        if(edge<0.)discard;
        float r=flow(q);
        vec3 n=normalize(vec3(.22*(flow(q+vec2(.12,0.))-r),1.,.22*(flow(q+vec2(0.,.12))-r)));
        vec3 ray=normalize(p-cameraPosition),b=reflect(ray,n);b.y=abs(b.y);
        float f=pow(1.-max(0.,-ray.y),3.);
        vec3 bed=mix(vec3(.2,.17,.1),vec3(.04,.12,.12),smoothstep(.2,2.6,edge))*(1.-.8*night);
        vec3 c=mix(bed,heaven(b),.16+.72*f);
        c+=vec3(1.5,1.1,.6)*(1.-night)*pow(max(0.,dot(b,normalize(vec3(52.,34.,22.)))),180.)*(.4+r);
        c=mix(c,vec3(.95,.9,.78)*(1.-.8*night),smoothstep(.34,.0,edge)*.5*smoothstep(.5,.9,r));
        gl_FragColor=vec4(c,smoothstep(0.,.5,edge)*.94);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`});
  const m=s.item(new T.PlaneGeometry(30,330).rotateX(-PI/2),water,49,.035,20);m.castShadow=false;m.renderOrder=1;
}

// White-washed reliquary towers stand in the gravel across from the caves.
function shrines(s){
  const {mats,item,box}=s,white=mats.plaster.clone();white.color.setHex(0xfff0d8);
  const bell=new T.LatheGeometry([[0,0],[1.5,0],[1.5,.5],[1.28,.62],[1.28,1],[1.02,1.12],[1.15,1.8],[1.1,2.5],[.78,3.05],[.3,3.25],[.3,3.6],[.46,3.68],[.24,3.95],[.36,4.04],[.19,4.3],[.28,4.4],[.12,4.75],[.06,5.4],[0,5.5]]
    .map(p=>new T.Vector2(...p)),s.small?12:20);
  const list=[];
  for(const [x,z,k] of [[33,128,1.5],[42,119,1],[34,97,.9],[41,82,1.35],[34.5,57,1.1],[42,33,1.6],[34,9,.9],[42,-14,1.2],[35,-40,1.45],[42,-60,1],[33,-79,1.2],[-29,140,1.1]]){
    list.push([x,0,z,k,k,k,0xffffff,x]);
    box(x,.14,z,3.9*k,.28,3.9*k,0xb89a74,mats.stone);
    if(x<37)s.solid(x,z,3*k,3*k,5);
    for(let i=0;i<4;i++){const a=i*PI/2;box(x+1.16*k*sin(a),1.55*k,z+1.16*k*cos(a),.5*k,.72*k,.12,i%2?0x2e627d:0x9d3f2c,mats.plaster,a)}
  }
  instances(s.root,bell,white,list);
}

function road(s){
  const {box,rod,mats,solid,rng,root}=s,trees=[],silk=[];
  for(const [x,z,h] of [[30,150,11],[26,141,8],[31,117,12],[29,106,9],[31,88,12],[28,75,9],[31,66,11],[29,44,12],[31,23,10],[30,-1,12],[31,-24,11],[30,-52,10],[31,-66,12],
    [45,140,12],[58,120,13],[57,96,11],[59,70,14],[58,42,12],[60,15,13],[58,-12,12],[59,-38,14],[58,-70,12],[-22,133,9],[-24,147,10],[52,-92,11]]){
    trees.push([x,z,h]);if(x<37)solid(x,z,.6,.6,6);
  }
  autumnGrove(s,trees,[0xe9b93e,0xd9c24a,0xa9b04b,0xf0a93a,0x8fa653]);
  // Long silk streamers of the kind hung before a cave temple on feast days.
  const map=paint(128,1024,c=>{
    c.fillStyle='#fff';c.fillRect(0,0,128,1024);
    for(let i=0;i<8;i++){
      c.fillStyle=['#dedede','#ffffff'][i%2];c.fillRect(0,i*112+90,128,112);
      c.save();c.translate(64,146+i*112);c.fillStyle='#c18b36';
      for(let k=0;k<8;k++){c.rotate(PI/4);c.beginPath();c.ellipse(0,19,7,17,0,0,tau);c.fill()}
      c.fillStyle='#8c3524';c.beginPath();c.arc(0,0,9,0,tau);c.fill();c.restore();
    }
    c.fillStyle='#c18b36';c.beginPath();c.moveTo(0,90);c.lineTo(64,8);c.lineTo(128,90);c.fill();
    for(let i=0;i<9;i++)c.fillRect(0,88+i*112,128,5);
  });
  const cloth=new T.MeshStandardMaterial({map,side:T.DoubleSide,roughness:.86});
  cloth.onBeforeCompile=shader=>{
    shader.uniforms.wind=s.wind;
    shader.vertexShader='uniform float wind;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      float d=1.-uv.y,b=wind*2.1+instanceMatrix[3].z*.7+instanceMatrix[3].x;
      transformed.x+=d*d*(.2+.16*sin(b*.6))+.07*d*sin(b+d*7.);
      transformed.z+=d*(.5*sin(b-d*4.)*.4+.3*d);`);
  };
  const dyes=[0xc23f2c,0x2f749b,0x4f9a78,0xe0a743];
  const pole=(x,z,h,n)=>{
    rod([x,0,z],[x,h,z],.085,timber);solid(x,z,.2,.2,h);
    box(x,.2,z,.6,.4,.6,0xa08868,mats.stone);
    rod([x-.1,h-.25,z],[x+1.5,h-.25,z],.05,red);
    s.oval(x,h+.13,z,.13,.2,.13,0xd9a548,s.metal);
    silk.push([x+.85,h-.3,z,1.1,h*.74,1,dyes[n%4]]);
  };
  [146,128,110,92,74,56].forEach((z,i)=>{pole(-15,z,7.6,i);pole(24,z-6,7.6,i+2)});
  [46,34,18,-2,-22,-38].forEach((z,i)=>pole(24.5,z,8,i+1));
  for(const [x,z] of [[-13,-77],[22,-84],[-17,-62],[27,-74]])pole(x,z,10.5,abs(x));
  instances(root,new T.PlaneGeometry(1,1,4,18).translate(0,-.5,0),cloth,silk);
  // The painters' camp: ladders, jars, a trestle of pigments and bales from the road.
  const jars=[],bowls=[];
  for(const [x,z,a] of [[-20.5,48,.2],[-20,-30,-.3],[-20.5,18,.1],[25,120,.6]]){
    box(x,.86,z,2.7,.11,1.05,0xa87850,mats.wood,a);
    for(const d of sides)for(const e of sides)box(x+d*1.15*cos(a)+e*.4*sin(a),.42,z-d*1.15*sin(a)+e*.4*cos(a),.1,.84,.1,timber,mats.wood,a);
    for(let i=0;i<6;i++)bowls.push([x+(i-2.5)*.4*cos(a),.915,z-(i-2.5)*.4*sin(a),.155,.13,.155,[0xc9432e,0x2f78ab,0x46a27c,0xe7bd55,0xefe3cd,0x2a2320][i]]);
    for(let i=0;i<4;i++)jars.push([x+1.9+rng()*.9,.35,z-.8+i*.55,.29,.42,.29,i%2?0x8f6546:0x6a6a55]);
    solid(x,z,2.6,1.4,1.2);
  }
  const turned=pts=>new T.LatheGeometry(pts.map(p=>new T.Vector2(...p)),14),glazed=new T.MeshStandardMaterial({roughness:.55,side:T.DoubleSide});
  instances(root,turned([[0,-.9],[.5,-.9],[.62,-.75],[1,.1],[.94,.45],[.52,.72],[.46,.86],[.62,1],[.5,.98],[.36,.8]]),glazed,jars);
  instances(root,turned([[0,0],[.55,0],[1,.9],[.92,.9],[.8,.62],[0,.62]]),glazed,bowls);
  const stones=[];
  for(let i=0;i<(s.small?700:1900);i++){
    const bank=rng()<.55,x=bank?38+rng()*24:-26+rng()*64,z=160-rng()*256,r=.03+rng()**3*(bank?.5:.2);
    stones.push([x,r*.2,z,r*1.2,r*.62,r,[0xb29a7c,0x8f8273,0xc7a987,0x75706a][i%4],rng()*6,rng()]);
  }
  instances(root,new T.OctahedronGeometry(1,1),new T.MeshStandardMaterial({roughness:.9}),stones,false);
}

function ground(s,gravel){
  const shade=paint(768,1024,c=>{
    c.fillStyle='#fff';c.fillRect(0,0,768,1024);
    c.translate(384,512);c.scale(4,4);
    const blot=(x,z,w,d,a)=>{
      c.save();c.translate(x,z-32);c.scale(w,d);
      const g=c.createRadialGradient(0,0,0,0,0,1);g.addColorStop(0,'rgba(26,16,16,'+a+')');g.addColorStop(1,'rgba(26,16,16,0)');
      c.fillStyle=g;c.fillRect(-1,-1,2,2);c.restore();
    };
    for(const b of s.blocks)if(b.hx<3){blot(b.x,b.z,b.hx+1.3,b.hz+1.3,.45);blot(b.x-1.6,b.z-.6,b.hx+2.6,b.hz+2,.15)}
    for(let u=0;u<reach;u+=3){const q=cliff(u);blot(q.x+q.nx*1.5,q.z+q.nz*1.5,5,5,.22)}
  });
  shade.colorSpace=T.NoColorSpace;
  gravel.wrapS=gravel.wrapT=T.MirroredRepeatWrapping;gravel.anisotropy=s.small?2:8;
  const soil=new T.MeshStandardMaterial({map:gravel,bumpMap:gravel,bumpScale:.03,roughness:.97});
  soil.addEventListener('dispose',()=>shade.dispose());
  soil.onBeforeCompile=shader=>{
    shader.uniforms.contact={value:shade};shader.uniforms.loess={value:s.mats.dust.map};
    shader.fragmentShader='uniform sampler2D contact,loess;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
      vec2 at=vMapUv*5.3;
      float a=texture2D(loess,at*.021).r,b=texture2D(loess,at*.11+a).g,c=texture2D(loess,at*.6).r;
      vec3 chips=texture2D(map,vMapUv).rgb;
      float bank=smoothstep(30.,40.,at.x+6.*a),sandy=smoothstep(40.,96.,at.y+30.*b)*(1.-bank);
      // Wind ripples on the open sand, trodden paths in front of the caves.
      float ripple=sin(at.x*2.2+at.y*5.2+9.*b+3.*a)*.5+.5;
      float path=1.-smoothstep(.5,3.4,abs(at.x-3.-4.*sin(at.y*.045))-1.6*b);
      vec3 sand=vec3(.64,.415,.215)*(.74+.5*b+.22*c);
      sand*=1.-.16*ripple*sandy*(1.-path);
      vec3 stone=chips*vec3(1.25,1.12,.95)*(.75+.6*b);
      vec3 bed=mix(mix(sand,stone,.36),stone*vec3(.86,.9,.92),bank);
      bed=mix(bed,sand*1.02,path*.6);
      float k=texture2D(contact,vec2(.5+at.x/192.,.5-(at.y-32.)/256.)).r;
      diffuseColor.rgb=bed*(abs(at.x)<95.&&abs(at.y-32.)<127.?k:1.);`);
  };
  const plane=new T.PlaneGeometry(380,420).rotateX(-PI/2),{position,uv}=plane.attributes;
  for(let i=0;i<uv.count;i++)uv.setXY(i,(position.getX(i)+20)/5.3,(position.getZ(i)+20)/5.3);
  s.item(plane,soil,20,0,20).castShadow=false;
  // Low dunes close the view to the south.
  const g=new T.PlaneGeometry(300,90,s.small?50:100,s.small?16:30).rotateX(-PI/2),p=g.attributes.position;
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),z=p.getZ(i),k=smooth(-45,-8,z)*(1-smooth(85,146,abs(x)));
    p.setY(i,-.25+k*(5+4.5*sin(x*.041+1.2)+2.4*sin(x*.087-z*.06)+3*smooth(-10,40,z)));
  }
  g.computeVertexNormals();
  const dune=new T.MeshStandardMaterial({color:0xe2b678,roughness:1,bumpMap:s.mats.dust.map,bumpScale:.06});
  s.item(g,dune,10,0,208).castShadow=false;
}
