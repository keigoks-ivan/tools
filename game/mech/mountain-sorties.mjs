import * as THREE from 'three';
import { buildAutumnTrees } from './kobe-autumn.js';
import { beside, fieldRiver, fieldRoad, guardRails, pylons, trace, verge } from './field-kit.mjs';
import { fieldRockGeometry } from './fieldart.js';
import { BATTLEFIELDS, inClearing } from './battlefields.js';
import { riverAt, VALLEY } from './landforms.mjs';
import { BATTERY, RIVAL } from './siege-plan.mjs';
import { buildSiegeGun } from './siege-gun.mjs';

// Anchors belong to the encounter. A new run can reuse the same field or start inside it.
export function buildMountainSortie(world, group, _layout, kit) {
  const route=world.fieldRoute, art=works(world, group, kit), doors=[];
  const pumps=[];
  for (const c of route.secs) {
    const [x,z]=route.pts[c.at];
    if (c.climb) {
      spillway(art,x,z+37,c.climb-10);
    }
    if (c.cascade) {
      pipeBridge(art,c.targets,x,z);
      const row=c.targets.map(t=>world.blds.find(b=>t.x===b.cx && t.z===b.cz));
      pumps.push({row,next:0,delay:0});
    }
  }
  let flow;
  // 巨砲：砲台是地景的一部分，砲本身會動、會被打爛，重玩時換新的
  const guns=[],yawTo=(a,b)=>Math.atan2(b.x-a.x,b.z-a.z);
  const arm=()=>{for(const [i,q] of [BATTERY,RIVAL].entries())if(!guns[i]||guns[i].dead){guns[i]?.dispose();guns[i]=buildSiegeGun(world,group,{...q,yaw:i?yawTo(RIVAL,BATTERY):.35,hue:i?0x56483c:0x4c5346});}};
  if(route.sortie==='weirs'){ flow=gorge(art,route); battery(art,BATTERY,27); battery(art,RIVAL,24); arm(); }
  if(route.sortie==='gallery') { stronghold(art,route); gallery(art,doors); }
  if(route.sortie==='ropeway') { woodland(art,route); cableway(art); }
  if(route.sortie==='refinery') refinery(art);
  if(route.sortie==='ropeway'||route.sortie==='weirs')autumnVerge(art,route);
  art.finish();

  const Y=new THREE.Vector3(0,1,0), hit=new THREE.Vector3();
  let run, courier;
  function pursue(e,dt) {
    const C=e.C;
    if(!courier) {
      const a=C.spawn('ace',0,1,{x:120,z:-10,ground:true});
      a.label='灰鷂';a.frontActor={};a.airborne=true;a.grounded=false;a.thrust=1;
      a.pos.set(120,38,-10);a.vel.set(0,0,-26);
      courier=a;
      C.say('追截灰鷂','在護航機抵達上站前擊落它，解除黑犬的護盾',3.5,'am');
    }
    if(courier.dead) {
      if(!courier.fled && !C.stats.intercepted) {
        C.stats.intercepted=true;C.note('攔截成功・黑犬失去護盾','gr');
      }
      return;
    }
    const a=courier;
    a.stagT=Math.max(0,a.stagT-dt);
    const v=a.stagT>0?8:27;
    const z=a.pos.z-v*dt,x=120+22*Math.sin((z+10)*.018),y=38+8*Math.sin((z+10)*.03);
    a.vel.set((x-a.pos.x)/dt,(y-a.pos.y)/dt,-v);
    a.pos.set(x,y,z);
    a.face=Math.atan2(a.vel.x,a.vel.z);
    a.m.animate(dt,{vel:a.vel,grounded:false,boost:1,flight:1,torsoYaw:a.face,thrust:1,stagger:a.stagT});
    if(z<-600) {
      C.flee(a);
      C.lines([['白鷺','灰鷂已進入山後。最後交戰時，先打掉護航機。']],true);
    }
  }
  function cascade(e,dt) {
    for(const line of pumps) {
      const [left,hub,right]=line.row;
      if(line.next===2 || !hub?.st)continue;
      if(!line.next && !line.delay) {
        line.delay=.46;
        if(left?.st===0 || right?.st===0)e.C.note('主泵停轉・連鎖引爆','am');
      }
      if((line.delay-=dt)>0)continue;
      const b=line.next++?right:left;
      line.delay=.55;
      if(b?.st!==0)continue;
      hit.set(b.cx,b.gy+2,b.cz);
      world.hitBuilding(hit,b.hpMax+1,Y);
      e.C.fx.explosion(hit,1.35);
    }
  }
  return {
    guns,arm,
    update(e,dt) {
      art.clock.value+=dt;
      if(flow)flow.value+=dt;
      const c=route.secs[e.sec],C=e.C;
      if(run!==e) {
        run=e;courier=null;
        for(const l of pumps){l.next=l.delay=0;}
        for(const door of doors)door.set(e.sec>door.i?1:0);
      }
      if(c.climb || c.tunnel)e.gate=e.E.pts[c.at];
      if(pumps.length)cascade(e,dt);
      if(c.pursuit && dt>0)pursue(e,dt);
      if(route.sortie==='ropeway' && e.cur.last && e.bossE && !C.stats.intercepted && !e.bossE.shieldEscort) {
        const a=C.spawn('ace',0,1,{x:113,z:-1762,ground:true});
        a.label='灰鷂';e.bossE.shieldEscort=a;
        C.lines([['斑鳩','護航機正在保護黑犬。先擊破灰鷂！']],true);
      }
      for(const door of doors) {
        if(door.open>=1)continue;
        if(e.sec>door.i || (e.sec===door.i && e.state==='fight' && e.tgDone()))
          door.set(Math.min(1,door.open+dt*.84));
      }
      if(doors.length){
        const p=C.player;
        // Stop an ascending chassis beneath the vault before horizontal collision ejects it.
        if(p.pos.x<61 && p.pos.x>-302 && Math.abs(p.pos.z+240)<46 && p.pos.y>20 && p.pos.y<29) {
          p.pos.y=20;p.vel.y=Math.min(0,p.vel.y);p.flightAltitude=20;
        }
      }
    },
    blocked(e) {
      const c=route.secs[e.sec],p=e.C.player;
      if(!c.climb && !c.tunnel)return false;
      const at=e.E.pts[c.at];
      if(Math.hypot(p.pos.x-at.x,p.pos.z-at.z)>(c.tunnel?24:32))return true;
      return c.climb ? !p.flying || p.pos.y<c.climb : p.pos.y>12;
    },
    guide(e) {
      const c=route.secs[e.sec];
      if(!c)return;
      if(e.state==='move') {
        if(c.climb) {
          e.deviceHint=(e.C.player.flying?'升至':'起飛至')+c.climb+'m・'+e.cur.advance;
          e.wp.y=c.climb+12;
          e.dist=Math.hypot(e.dist,Math.max(0,c.climb-e.C.player.pos.y));
        }
        if(c.tunnel) {
          e.deviceHint=(e.C.player.pos.y>12?'降至 12m 以下':'貼地前進')+'・'+e.cur.advance;
          e.wp.y=12;
        }
        if(c.pursuit && courier && !courier.dead)e.deviceHint='追截灰鷂・'+e.cur.advance;
        if(c.cascade)e.deviceHint='鎖定主泵・'+e.cur.advance;
      }
    },
    tunnel(q,V) {
      // Two staggered columns, in front of the next closed bulkhead.
      return {x:V.x-38-12*Math.floor(q.k/2), z:V.z+(q.k%2?10:-10),tx:V.x+90,tz:V.z,ground:true};
    }
  };
}

// Stone, steel and glazing share the existing architectural surface atlas.
// Static spans are batched; only the lift doors move independently.
const stone=[.52,.51,.47,0,1],steel=[.24,.29,.32,0,2],zinc=[.55,.61,.63,0,2],
      orange=[.92,.23,.045,0,2],glass=[.085,.165,.195,0,4],dark=[.10,.125,.14,0,2],gold=[.99,.62,.14,0,2];
function works(w,g,{bucket,box,put}) {
  // 靜態件沿前進軸分段合併，鏡頭外的段不畫
  const axis=w.fieldRoute.pts[0][0]===w.fieldRoute.pts.at(-1)[0]?2:0,parts=new Map(),lights=bucket();
  const pick=(x,z)=>{const k=Math.floor((axis?z:x)/600);if(!parts.has(k))parts.set(k,bucket());return parts.get(k);};
  // 鋼樑、管線用素面漆（6），只有大片牆板才是波浪板（2）
  const paint=(c,slim)=>slim&&c[4]===2?[c[0],c[1],c[2],c[3],6]:c;
  const panel=(x,y,z,width,h,d,col=stone,b=pick(x,z))=>{
    const left=x-width/2,right=x+width/2,near=z-d/2,far=z+d/2;
    col=paint(col,Math.min(width,h,d)<3.4);
    box(b,left,right,y,y+h,near,far,col,6);
    if(y>1)b.quad([left,y,near],[right,y,near],[right,y,far],[left,y,far],[0,-1,0],
      [[0,0],[width/6,0],[width/6,d/6],[0,d/6]],col);
  };
  const solid=(x,y,z,width,h,d,col)=>{
    panel(x,y,z,width,h,d,col);
    const b={x0:x-width/2,x1:x+width/2,z0:z-d/2,z1:z+d/2,top:y+h};
    if(y>0)b.bottom=y;
    w.addCollider(b);
    return b;
  };
  const face=(a,b,c,d,col)=>{
    const v=new THREE.Vector3(...a),u=new THREE.Vector3(...b).sub(v),t=new THREE.Vector3(...d).sub(v);
    const su=u.length()/8,sv=t.length()/8;
    const B=pick(a[0],a[2]);
    B.quad(a,b,c,d,u.cross(t).normalize().toArray(),[[0,0],[su,0],[su,sv],[0,sv]],col);
    return B;
  };
  // Faceted pipe or taper with a consistent radial basis, using the same buffer as masonry.
  function pipe(a,b,r,col,end=r,n=8) {
    col=paint(col,Math.abs(r)<9);
    const A=new THREE.Vector3(...a),D=new THREE.Vector3(...b),t=D.clone().sub(A).normalize();
    const u=(Math.abs(t.y)>.9?new THREE.Vector3(1,0,0):new THREE.Vector3(0,1,0)).cross(t).normalize();
    const v=t.clone().cross(u);
    const edge=(i,p,R)=>p.clone().addScaledVector(u,R*Math.cos(i*2*Math.PI/n)).addScaledVector(v,R*Math.sin(i*2*Math.PI/n)).toArray();
    // 十邊以上的管與槽用平滑法線，看起來才是圓的
    const slant=(r-end)/A.distanceTo(D),N=(i)=>u.clone().multiplyScalar(Math.cos(i*2*Math.PI/n)).addScaledVector(v,Math.sin(i*2*Math.PI/n)).addScaledVector(t,slant).normalize().toArray();
    for(let i=0;i<n;i++){
      const B=face(edge(i,A,r),edge(i+1,A,r),edge(i+1,D,end),edge(i,D,end),col);
      if(n>=10&&B.n)B.n.splice(-12,12,...N(i),...N(i+1),...N(i+1),...N(i));
    }
  }
  // Same architectural maps and draw budget. The new surfaces use their existing
  // asphalt and wear channels for tire rub, pouring marks and flowing water.
  const clock={value:0},finish=w.fieldRoofMaterial.clone(),kind=w.fieldRoute.sortie;
  finish.color.setRGB(.81,.84,.85);
  finish.customProgramCacheKey=()=> 'mountain-works-v3-'+kind;
  finish.onBeforeCompile=(sh,renderer)=>{
    w.fieldRoofMaterial.onBeforeCompile(sh,renderer);
    sh.uniforms.spillTime=clock;
    sh.fragmentShader=sh.fragmentShader
      .replace('#include <common>','#include <common>\nuniform float spillTime;')
      .replace('#include <roughnessmap_fragment>',`
        if(vSurface>8.5&&vSurface<10.5){
          float lane=abs(mod((vSurface<9.5?vAW.x:vAW.z)+60.,120.)-60.);
          float tread=abs(fract((lane+.15)/4.35)-.5);
          float marks=(1.-smoothstep(.04,.23,tread))*(1.-smoothstep(7.,9.,lane));
          diffuseColor.rgb*=(1.-.32*marks-.28*smoothstep(9.,11.,lane))*(1.+wear*.18);
        }
        if(vSurface>5.5&&vSurface<6.5){
          float streak=texture2D(fieldWear,vec2((vAW.x+vAW.z)*.085,vAW.y*.021)).r,spot=texture2D(fieldWear,vAW.xz*.071+vAW.y*.093).r;
          diffuseColor.rgb*=.66+.46*streak;
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.15,.072,.035),smoothstep(.60,.84,spot)*.42);
        }
        #include <roughnessmap_fragment>
        if(vSurface>5.5&&vSurface<6.5)roughnessFactor=.52;`)
      .replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
        // Soft sky on the sheltered side of corrugated panels, warm highlights on painted steel.
        totalEmissiveRadiance+=diffuseColor.rgb*(vSurface>1.5&&vSurface<2.5?.26:vSurface>5.5&&vSurface<6.5?.16:.097);
        ${kind==='weirs'?waterFinish:kind==='gallery'?vaultFinish:''}
      `)
      .replace('metalnessFactor = vSurface > 1.5 && vSurface < 2.5 ? 0.68','metalnessFactor = vSurface > 5.5 && vSurface < 6.5 ? 0.35 : vSurface > 1.5 && vSurface < 2.5 ? 0.44');
  };
  return {clock,panel,solid,pipe,face,w,g,bucket,put,finishMaterial:finish,light:(x,y,z,a,b,c,tint=[1.7,.96,.39])=>panel(x,y,z,a,b,c,tint,lights),
    finish() {
      // Keep adjacent destructible workshops and their roof trim in the same light.
      for(const m of g.children)if(m.material===w.fieldRoofMaterial)m.material=finish;
      for(const b of parts.values()){put(b,finish);g.children.at(-1).userData.fieldMaterial=true;}
      if(!lights.p.length)return;
      put(lights,new THREE.MeshBasicMaterial({vertexColors:true}),false);
      g.children.at(-1).userData.fieldMaterial=true;
    }
  };
}

// No reflection passes or particle emitters. A pair of scrolling samples in the
// existing wear texture breaks up the stream and the whitewater below.
const waterFinish=`
  if(vSurface>10.5){
    float fall=step(11.5,vSurface);
    vec2 uv=vec2(vAW.x*.22,mix(-vAW.z,vAW.y,fall)*.068);
    float flow=texture2D(fieldWear,uv+vec2(0.,spillTime*.55)).r;
    float ripple=texture2D(fieldWear,uv*vec2(2.2,1.7)+vec2(.02,.72)*spillTime).r;
    float basin=mod(vAW.z+83.,360.);
    float foam=mix(1.-smoothstep(13.,28.,basin+flow*6.),1.-smoothstep(2.,14.,vAW.y),fall);
    float stream=texture2D(fieldWear,uv*vec2(6.,.55)+vec2(0.,spillTime*.33)).r;
    foam=max(foam,(1.-fall)*(1.-smoothstep(20.,23.,basin-4.*ripple)));
    float lather=clamp(foam*.7+ripple*.25+flow*.26,0.,1.)*(.6+.4*stream);
    vec3 surface=mix(vec3(.053,.135,.149),vec3(.46,.63,.68),fall*.68+flow*.28);
    totalEmissiveRadiance+=mix(surface,vec3(.87,.91,.86),lather)*(.29+.22*ripple+.25*stream);
    totalEmissiveRadiance+=vec3(.32,.37,.41)*(foam*.83+stream*.44)*max(fall,foam);
  }
`;
const vaultFinish=`
  float span=abs(vAW.z+240.);
  float vault=(1.-smoothstep(48.,54.,span))*(1.-smoothstep(178.,203.,abs(vAW.x+120.)));
  float row=abs(fract((vAW.x+10.)*.05)-.5);
  float edgeLamp=1.-smoothstep(.13,.45,row);
  float stripe=1.-smoothstep(1.,26.,abs(span-20.));
  vec3 spill=vec3(.24,.39,.57)*(.52+.5*stripe)*(.7+.3*edgeLamp);
  spill+=vec3(1.2,.55,.19)*smoothstep(26.,48.,span)*edgeLamp;
  totalEmissiveRadiance+=diffuseColor.rgb*spill*vault;
  if(vault>0.&&vAW.y<.3&&vAN.y>.5){
    vec3 r=reflect(-normalize(vViewPosition),normal);
    // Reproject overhead rows onto worn concrete, with a broad highlight on damp patches.
    vec3 ray=inverseTransformDirection(r,viewMatrix);
    vec2 atLamp=vAW.xz+ray.xz*(41./max(.23,ray.y));
    float band=abs(abs(atLamp.y+240.)-22.);
    float rowMask=1.-smoothstep(.22,.49,abs(fract((atLamp.x+10.)*.05)-.5));
    float e=1.-smoothstep(0.,10.,band);
    totalEmissiveRadiance+=vec3(.22,.19,.13)*e*(.18+.82*rowMask)*vault*(.4+wear);
    totalEmissiveRadiance+=vec3(.04,.12,.18)*vault*(1.-smoothstep(0.,1.8,abs(span-12.)));
  }
`;

// Two crossing spillways. The raised deck supports a landing, but the interception zone is above it.
function spillway({panel,solid,pipe,face,light},x,z,height) {
  solid(x,-3,z,238,height+3,12,stone);
  for(let i=-5;i<=5;i++) {
    const u=x+i*21;
    panel(u,1,z+6.6,15,height-8,1.4,i%3?steel:dark);
    for(let j=4;j<height-6;j+=5)panel(u,j,z+7.6,14,.6,.65,zinc);
    for(const a of [u-9,u+9]) {
      face([a-1,0,z+13],[a+1,0,z+13],[a+1,height-1,z+7],[a-1,height-1,z+7],stone);
      for(const s of [-1,1]){
        const f=[[a+s,0,z+13],[a+s,0,z+6],[a+s,height-1,z+6],[a+s,height-1,z+7]];
        if(s<0)f.reverse();
        face(...f,stone);
      }
    }
    // The western outlet is occupied by the destructible pump building at x-60.
    const flowing=Math.abs(i)===1 || i===2;
    const y=flowing?height*(i===2?.55:.68):0;
    if(flowing) {
      const ramp=[.028,.065,.075,0,12],pool=[.048,.093,.11,0,11];
      const xx=u-7.45,xx1=u+7.45;
      // The falling sheet follows a parabolic lip, and fans out in the lower channel.
      for(let j=0;j<8;j++){
        const t=j/8,r=(j+1)/8;
        face([xx,y*(1-r*r)+.13,z+8+12*r],[xx1,y*(1-r*r)+.13,z+8+12*r],
          [xx1,y*(1-t*t)+.13,z+8+12*t],[xx,y*(1-t*t)+.13,z+8+12*t],ramp);
      }
      panel(u,y-1,z+8,15.3,1,2.4,zinc);
      panel(u,-.2,z+44,20.99,.325,48,pool);
      for(const k of [-1,1]){
        panel(u+10.5*k,0,z+38,1.3,1.1,62,stone);
        panel(u+10.5*k,1.1,z+38,1.85,.21,62,zinc);
      }
      panel(u,0,z+68,21,.74,1,stone);
      for(let j=-9;j<=9;j+=3)panel(u+j,0,z+68.6,1.7,.55,.3,dark);
      for(let j=-8;j<=8;j++){
        const u0=u+j;
        const h=.65+1.4*(.5+.5*Math.sin(j*25.81+u));
        face([u0-1,.13,z+22],[u0+1,.13,z+22],[u0+1,h*.6,z+18],[u0-1,h,z+18],ramp);
      }
    }
    if(i===-2) {
      panel(u-1,-.52,z+38,20,.7,60,stone);
      panel(u+8.35,.18,z+37,1,1.8,58,steel);
      panel(u+8.35,2,z+37,1.5,.22,58,zinc);
      for(let j=0;j<9;j++)panel(u+8.35,2,z+10+7*j,.21,1.5,.21,zinc);
      panel(u+8.35,3.32,z+38,.24,.23,56,orange);
    }
    for(const side of [-1,1]){
      panel(u+side*6.5,y,z+7.56,.45,height-7-y,.63,zinc);
      panel(u+side*4.85,height-7,z+7.27,.56,2.7,.7,orange);
      panel(u+side*4.85,height-4.75,z+7.8,2,.74,.69,steel);
    }
    panel(u,height-4,z+6.7,20.85,2.6,1.4,stone);
    panel(u,height-1.5,z+6.2,21,1.2,3.5,steel);
    light(u,height-2.9,z+7.55,3,.46,.5);
    for(const s of [-1,1]) {
      panel(u,height,z+s*5.7,21,.82,.28,zinc);
      panel(u,height+.84,z+s*5.7,21,.2,.28,orange);
    }
  }
  for(const side of [-1,1]){
    const u=x+side*74;
    solid(u,-2,z,16,height+11,16,stone);
    panel(u,height+7,z,19,1.6,19,steel);
    panel(u,height+8.6,z,16,4,16,glass);
    panel(u,height+12.6,z,19,.9,19,zinc);
    for(const d of [-6,-3,0,3,6]){
      panel(u+d,height+8.6,z,.34,4,16.4,zinc);
      panel(u,height+8.6,z+d,16.4,4,.34,zinc);
    }
    for(const d of [-1,1]){
      panel(u+d*6,0,z+8.5,1.1,height+7,1.4,stone);
      pipe([u+d*5,0,z+8.87],[u+d*5,height+6,z+8.87],.42,steel);
      for(let j=5;j<height;j+=6)panel(u+d*5,j,z+8.87,2,.39,1.13,zinc);
    }
    // A cantilevered inspection deck and marker lamps below the control cabin.
    panel(u,height+5.5,z+9,20,.86,3.2,zinc);
    for(let j=-9;j<=9;j+=3)panel(u+j,height+6.3,z+10.45,.21,1.65,.21,steel);
    panel(u,height+7.8,z+10.45,20,.24,.24,orange);
    for(const d of [-1,1]){
      pipe([u+d*7,height+2,z+8],[u+d*7,height+5.5,z+10.5],.42,steel);
      light(u+d*7,height+5.2,z+9,2,.44,1);
    }
    for(let i=0;i<6;i++)pipe([u,height+13+i*3,z],[u,height+16+i*3,z],1.25,i%2?zinc:orange);
    light(u,height+31,z,1.1,1.35,1.1);
    for(let j=0;j<height;j+=5)panel(u,j,z+8.2,5,4.9,.6,j%2?orange:zinc);
    for(let i=0;i<4;i++) {
      const a=x+side*(131+i*26),h=height*(.89-i*.17);
      solid(a,-4,z,26,h+4,14,stone);
      panel(a,h-.5,z,26,.75,15,steel);
    }
  }
}

function cableway(art) {
  const {panel,solid,pipe,light,face}=art;
  const X=165;
  const points=[[84,45],[-120,57],[-360,63],[-596,54]];
  for(const [i,[z,h]] of points.entries()){
    solid(X,-1,z,8,6,8,stone);
    for(const s of [-1,1]){
      pipe([X+s*3,5,z],[X+s,h,z],1.15,steel,.7);
      for(let j=6;j<h-7;j+=7) {
        const a=3-2*j/h,b=3-2*(j+7)/h;
        pipe([X+s*a,j,z],[X-s*b,j+7,z],.22,zinc,.22,4);
      }
      panel(X+s*8,h-1,z,2,1,5,dark);
    }
    panel(X,h-2,z,20,1.1,1.5,orange);
    light(X,h,z,1,1,1);
    if(i===0 || i===3) {
      solid(X,-1,z,27,h-14,34,stone);
      for(let j=4;j<h-15;j+=6)panel(X,j,z,27.6,2.8,34.5,glass);
      // The mountain terminal faces the access road and the upper or lower approach.
      for(const d of [-1,1]){
        const v=z+17*d;
        for(let k=-12;k<=12;k+=4)panel(X+k,1,v,.48,h-15,1.5,zinc);
        for(let j=4;j<h-16;j+=6){
          panel(X,j+2.4,v,26,.38,1.3,steel);
          for(let k=-10;k<=10;k+=4)if((k+j)%6===0)
            light(X+k,j+.23,v+.3*d,3.3,1.94,.14,[.94,.69,.32]);
        }
        for(let k=-10;k<=10;k+=5) {
          panel(X+k,h-14,v,.38,16,.45,steel);
          panel(X+k,h-5,v,.44,.2,1.1,zinc);
        }
        panel(X,h-6,v,27,.47,.5,zinc);
        panel(X,h-3,v,27,.5,.6,zinc);
        panel(X,h+1,v,27,.4,.68,orange);
        panel(X,h-2.8,v,26.8,3.6,.17,glass);
        panel(X,h-13.7,v,11,7.6,.55,steel);
      }
      // Station forecourt, waiting shelter and bay markings.
      panel(153,-.46,z,42,.66,54,stone);
      for(let k=-22;k<=22;k+=5){
        panel(137,.212,z+k,8,.03,.17,[1.4,1.35,1.21,0,1]);
        panel(140,.242,z+k+2,.32,.18,2.6,zinc);
      }
      panel(142,.2,z,2,.19,52,zinc);
      const west=X-15;
      panel(west,-.5,z,5,1.1,35,stone);
      panel(west,1,z,3,3.95,23,glass);
      for(let k=-11;k<=11;k+=2.2)panel(west-1.48,.6,z+k,.24,4.45,.24,zinc);
      panel(west-1,5.35,z,7.3,.4,31,orange);
      panel(west-1,5.11,z,7.3,.26,31,steel);
      for(const d of [-1,1]) {
        for(let k=1;k<=4;k++)panel(west-k*1.15,.02,z+8*d,1.18,1.1-k*.22,4.1,stone);
        for(let k=3;k<=15;k+=4){
          panel(west-3,0,z+k*d,.34,5.3,.34,zinc);
          light(west-3,4.92,z+k*d,.32,.18,2.34);
          pipe([west-3,3.7,z+k*d],[west,5.2,z+k*d],.13,zinc);
        }
        panel(X+d*10,0,z+20,3.9,h-10,5.2,stone);
        panel(X+d*10,h-10,z+20,4.6,.52,6,steel);
        for(let y=3;y<h-15;y+=6) {
          panel(X+d*10,y,z+22.7,3,2.15,.37,glass);
          panel(X+d*10,y+2.1,z+22.7,4,.27,1,orange);
        }
      }
      for(let j=4;j<h-15;j+=6) {
        panel(X,j+2.8,z,28,.5,35,zinc);
        const n=Math.round(j/6);
        for(let k=-15;k<=15;k+=5) {
          panel(X,j,z+k,28,3,.42,steel);
          if((k+n)%4===0)light(X-13.84,j+.4,z+k+2,.18,2.1,3.5);
        }
      }
      for(const s of [-1,1]){
        for(let k=-15;k<=15;k+=6)panel(X+s*12,h-11,z+k,.35,12,.35,zinc);
        panel(X+s*12,h-12,z,.65,.8,32,orange);
        panel(X+s*12,h+1,z,.65,.8,32,orange);
        panel(X+s*13,h-13,z,.8,3.8,32,steel);
      }
      panel(X,h-15,z,28,1.4,36,zinc);
      for(const s of [-1,1])for(const t of [-1,1])panel(X+s*12,h-14,z+t*16,1,18,1,steel);
      for(let j=-15;j<=15;j+=5) {
        panel(X,h+2,z+j,30,1,.85,steel);
        light(X,h+1.8,z+j,11,.27,.45);
      }
      panel(X,h+3,z,32,1.2,40,orange);
      panel(X,h+4.2,z,33,.45,41,zinc);
      for(const s of [-1,1]) {
        const x=X+s*16.9,t=h+4.45;
        const slope=[[x,t,z-21],[X,t+4.8,z-21],[X,t+4.8,z+21],[x,t,z+21]];
        if(s<0)slope.reverse();
        face(...slope,steel);
        for(let j=-21;j<=21;j+=3)pipe([x,t,z+j],[X,t+4.8,z+j],.13,zinc,.13,4);
        for(const d of [-1,1]){
          const end=[[x,t,z+21*d],[X,t,z+21*d],[X,t+4.8,z+21*d]];
          if(s*d>0)end.reverse();
          face(...end,end[2],zinc);
        }
      }
      panel(X,h+9.1,z,1,.68,43,orange);
    }
    if(!i)continue;
    const [za,ha]=points[i-1];
    for(const s of [-1,1]){
      const q=t=>[X+s*8,ha+(h-ha)*t-34*t*(1-t),za+(z-za)*t];
      for(let j=0;j<12;j++)pipe(q(j/12),q((j+1)/12),.14,dark,.14,4);
      const [u,b,v]=q(s<0?1/3:2/3),color=(s<0?orange:zinc);
      panel(u,b-3,v,.45,3,.55,dark);
      panel(u,b-4,v,5.7,1,7.8,color);
      panel(u,b-7,v,5.15,3,7.3,glass);
      panel(u,b-8.6,v,5.55,1.7,7.65,color);
      for(const j of [-3.4,0,3.4])panel(u,b-7,v+j,5.4,3,.17,zinc);
      for(const j of [-1.7,0,1.7])panel(u+j,b-7,v,.16,3,7.52,zinc);
      panel(u,b-8.99,v,5.05,.45,6.8,dark);
      for(const j of [-1.8,1.8]){
        pipe([u,b-3.1,v+j],[u,b-.15,v],.2,zinc);
        panel(u,b-.22,v+j*.3,.8,.53,1.44,steel);
      }
      for(const s of [-1,1]){
        panel(u+s*2.67,b-4.6,v,.32,.46,7.2,zinc);
        panel(u+s*2.67,b-7.5,v,.32,.46,7.2,orange);
        panel(u+s*2.67,b-6.85,v,.25,2.15,.25,zinc);
      }
      light(u,b-8,v+3.84,2,.33,.15);
    }
  }
}

function pipeBridge({panel,pipe,light},targets,x,z) {
  const [a,b]=targets,ax=a.z===b.z;
  const point=(t,y,d)=>ax?[b.x+t,y,b.z+d]:[b.x+d,y,b.z+t];
  const front=Math.sign(ax?z-b.z:x-b.x);
  panel(...point(0,-.7,front*21),ax?144:35,.81,ax?35:144,stone);
  for(let j=-65;j<=65;j+=10)
    panel(...point(j,.12,front*32),ax?.22:10,.034,ax?10:.22,[1.2,.94,.63,0,1]);
  // Short transition aprons reach the through lane; the loading bays are on the opposite side.
  for(const t of [-50,0,50]){
    panel(...point(t,-.36,front*46),ax?14:16,.472,ax?16:14,[.34,.34,.31,0,1]);
    for(const edge of [-1,1])panel(...point(t+edge*7,-.14,front*46),ax?.32:16,.51,ax?16:.32,zinc);
  }
  for(const t of [-25,25]) {
    panel(...point(t,-1,0),2,8,2,steel);
    for(const j of [-1,0,1]) {
      const d=j*2.25;
      pipe(point(t-11,6,d),point(t+11,6,d),.85,j?zinc:orange);
      for(const k of [-8,0,8])pipe(point(t+k-.32,6,d),point(t+k+.32,6,d),1,steel);
    }
    panel(...point(t,5,0),ax?1:9,.72,ax?9:1,orange);
  }
  // The freestanding service arch remains after the pump house collapses.
  for(const t of [-18,18])panel(...point(t,-1,front*18),1.7,24,1.7,orange);
  panel(...point(0,22,front*18),ax?38:2,1.4,ax?2:38,orange);
  light(...point(0,21.2,front*18),ax?13:1,.7,ax?1:13);
  for(const side of [-1,1]) {
    for(let i=0;i<4;i++)light(...point(side*18,3+i*5,front*19),ax?.94:.21,2.5,ax?.21:.94);
    pipe(point(side*16,20,front*18),point(side*9,22,front*18),.6,steel);
    panel(...point(side*25,0,0),ax?10:4,1.05,ax?4:10,stone);
  }
}

// 第 6 關的煉製廠：裝車哨站 → 油槽區 → 原油儲槽 → 精餾塔群 → 彈藥線 → 管廊 → 冷卻塔 → 運輸隊 → 倉庫 → 吊裝區 → 鐵路月台 → 總站
function refinery(art) {
  const {solid,pipe,panel,light,face,w,g}=art,path=w.fieldPath,slab=[.34,.34,.32,0,1],rust=[.38,.22,.13,0,2],white=[.74,.75,.72,0,2],lamp=[1.7,1.0,.45];
  fieldRoad(w,g,path,{half:10,dirt:.22});
  // 球與圓錐都用一圈圈的管段疊出來
  const ball=(x,y,z,R,col,n=20,from=-1.57,to=1.57)=>{for(let k=0;k<9;k++){const a=from+(to-from)*k/9,b=from+(to-from)*(k+1)/9;pipe([x,y+R*Math.sin(a),z],[x,y+R*Math.sin(b),z],Math.max(.02,R*Math.cos(a)),col,Math.max(.02,R*Math.cos(b)),n);}};
  // 儲油槽：浮頂、防風樑、螺旋梯、防溢堤
  const tank=(x,z,R,h,col=white,far=false)=>{
    const y=w.height(x,z),n=far?18:36;
    pipe([x,y-1,z],[x,y+h,z],R,col,R,n);pipe([x,y+h,z],[x,y+h+R*.12,z],R,zinc,.05,n);
    for(const k of [.34,.68,.985])pipe([x,y+h*k,z],[x,y+h*k+.5,z],R+.5,k>.9?orange:steel,R+.5,n);
    if(far)return;
    for(let k=0;k<30;k++){const a=k*.075+.6,b=a+.075,u=(q,rr,t)=>[x+Math.cos(q)*rr,y+h*t,z+Math.sin(q)*rr];face(u(a,R+.2,k/30),u(a,R+2,k/30),u(b,R+2,(k+1)/30),u(b,R+.2,(k+1)/30),steel);pipe(u(a,R+2,k/30+1.1/h),u(b,R+2,(k+1)/30+1.1/h),.08,gold,.08,4);if(k%4===0)pipe(u(a,R+2,k/30),u(a,R+2,k/30+1.1/h),.07,zinc,.07,4);}
    for(let k=0;k<n;k+=3){const a=k*2*Math.PI/n;pipe([x+Math.cos(a)*(R-.5),y+h,z+Math.sin(a)*(R-.5)],[x+Math.cos(a)*(R-.5),y+h+1.5,z+Math.sin(a)*(R-.5)],.08,zinc,.08,4);}
    const e=R+7;for(const s of [-1,1]){panel(x,y-.5,z+s*e,2*e+1,2.1,1,slab);panel(x+s*e,y-.5,z,1,2.1,2*e+1,slab);}
    w.addCollider({x0:x-R*.86,x1:x+R*.86,z0:z-R*.86,z1:z+R*.86,top:y+h});
    light(x+R*.7,y+h+2,z+R*.7,.8,.5,.8,lamp);
  };
  for(const [x,z,R,h] of [[-1400,86,25,17],[-1335,92,21,15],[-1200,88,25,17],[-1405,-84,22,16],[-1330,-92,26,18],[-1255,-82,20,15],[-1180,-92,25,17],[-1110,-86,20,14],[-1040,-92,26,18],[-960,-88,24,17],[-1120,96,20,14]])tank(x,z,R,h,(x*7)%3?white:zinc);
  for(let i=0;i<34;i++){const x=-1760+i*108,side=i%2?1:-1,z=(side>0?330:-270)+side*(i*37%90);if(x>-60&&x<300&&z>0)continue;tank(x,z,18+i%4*4,14+i%3*4,i%5?white:rust,true);}
  // 液化氣球槽
  for(const [x,z] of [[-800,-92],[-744,-92],[-688,-92],[-860,206],[-804,206]]){
    const R=15,y=w.height(x,z)+R+7;ball(x,y,z,R,white,24);pipe([x,y-.4,z],[x,y+.4,z],R+.7,orange,R+.7,24);
    for(let k=0;k<9;k++){const a=k*Math.PI/4.5,u=x+Math.cos(a)*(R-1),v=z+Math.sin(a)*(R-1);pipe([u,y-R-8,v],[u,y,v],.8,white,.8,10);const b=a+Math.PI/4.5;pipe([u,y-R-6,v],[x+Math.cos(b)*(R-1),y-4,z+Math.sin(b)*(R-1)],.16,steel,.16,4);}
    pipe([x,y+R,z],[x,y+R+3,z],1.2,steel,1.2,10);w.addCollider({x0:x-12,x1:x+12,z0:z-12,z1:z+12,top:y+R});light(x,y+R+3.4,z,1,.6,1,[2,.32,.07]);
  }
  // 精餾塔群
  for(const [x,z,h] of [[-672,196,82],[-634,196,56],[-596,200,74],[-556,196,60],[-650,38,66],[-604,34,88],[-560,38,54],[-516,36,70],[62,34,58],[104,34,72],[560,-88,80],[604,-88,62],[1010,82,70],[1050,82,54]]) {
    const ground=w.height(x,z);
    panel(x,ground-1,z,27,1.4,25,stone);
    for(const side of [-1,1]) {
      panel(x,ground+.4,z+side*12,26,.24,.18,gold);
      panel(x+side*12,ground+.4,z,.18,.24,24,gold);
    }
    solid(x,ground-2,z,15,8,15,stone);
    for(const side of [-1,1]){
      panel(x+side*6,ground+5,z,1,2,15,orange);
      panel(x,ground+5,z+side*6,15,2,1,orange);
      panel(x+side*8,ground+1,z+7,.7,h-ground-7,.7,steel);
    }
    for(let j=ground+6;j<h-12;j+=11){
      panel(x,j,z+7,18,.7,3,zinc);
      pipe([x-8,j,z+8],[x+8,j+11,z+8],.24,steel,.24,4);
      panel(x,j+1.8,z+8.5,18,.24,.24,gold);
      for(const k of [-8,-4,0,4,8])panel(x+k,j,z+8.5,.18,1.8,.18,steel);
      light(x-5,j+.85,z+7.1,2,.56,.45,[1.5,.48,.12]);
    }
    const base=ground+6;
    pipe([x,base,z],[x,h,z],6,zinc,5.1,14);
    for(let k=base+10;k<h-1;k+=11) {
      pipe([x,k-.75,z],[x,k,z],5.1,zinc,7.5,12);
      pipe([x,k,z],[x,k+1.4,z],7.5,steel,7.5,12);
      pipe([x,k+1.4,z],[x,k+2,z],7.5,orange,7.5,12);
      pipe([x,k+2,z],[x,k+2.3,z],7.5,zinc,5.1,12);
    }
    for(const s of [-1,1]) {
      pipe([x+s*6,base,z+4],[x+s*6,h-2,z+4],.65,s>0?orange:steel);
      pipe([x+s*6,h-2,z+4],[x,h-2,z],.65,s>0?orange:steel);
    }
    pipe([x,h,z],[x,h+3,z],5.1,steel,.01,14);
    w.addCollider({x0:x-5.5,x1:x+5.5,z0:z-5.5,z1:z+5.5,top:h+2});
    light(x,h+3,z,1.1,1,1.1);
  }
  // 冷卻塔：雙曲面殼、底部斜柱、塔口的蒸氣
  for(const [x,z] of [[78,238],[176,252]]){
    const H=96,R=(t)=>27+15*Math.pow(1-t/.78,2)*(t<.78?1:.28)+0,y=w.height(x,z);
    for(let k=0;k<16;k++)pipe([x,y+9+(H-9)*k/16,z],[x,y+9+(H-9)*(k+1)/16,z],R(k/16),[.60,.59,.55,0,1],R((k+1)/16),40);
    for(let k=0;k<12;k++)pipe([x,y+8+(H-9)*(12-k-1)/12,z],[x,y+8+(H-9)*(12-k)/12,z],-R((12-k-1)/12)+1,dark,-R((12-k)/12)+1,24);
    for(let k=0;k<36;k++){const a=k*Math.PI/18,b=a+(k%2?.17:-.17);pipe([x+Math.cos(b)*44,y-1,z+Math.sin(b)*44],[x+Math.cos(a)*R(0),y+9.4,z+Math.sin(a)*R(0)],.7,stone,.7,6);}
    pipe([x,y+H-1.2,z],[x,y+H,z],R(1)+.8,stone,R(1)+.8,40);panel(x,y-.6,z,92,.9,92,slab);w.addCollider({x0:x-38,x1:x+38,z0:z-38,z1:z+38,top:y+H});
    for(let k=0;k<4;k++){const a=k*Math.PI/2+.4;light(x+Math.cos(a)*(R(1)+1.2),y+H,z+Math.sin(a)*(R(1)+1.2),1,1,1,[2,.32,.07]);}
  }
  // 火炬塔
  for(const [x,z,H] of [[-470,250,118],[860,-150,126],[1440,-120,110]]){
    const y=w.height(x,z);for(let k=0;k<3;k++){const a=k*2.094;pipe([x+Math.cos(a)*9,y-1,z+Math.sin(a)*9],[x+Math.cos(a)*1.6,y+H,z+Math.sin(a)*1.6],.5,k?zinc:orange,.35,6);for(let q=0;q<11;q++){const u=t=>9-7.4*t,b=a+2.094,t=q/11;pipe([x+Math.cos(a)*u(t),y+H*t,z+Math.sin(a)*u(t)],[x+Math.cos(b)*u(t+.09),y+H*(t+.09),z+Math.sin(b)*u(t+.09)],.16,steel,.16,4);}}
    pipe([x,y,z],[x,y+H+3,z],1.3,steel,1.1,12);light(x,y+H+3,z,3,9,3,[3.4,1.5,.42]);light(x+.8,y+H+11,z,1.8,6,1.8,[3.2,1.1,.25]);
  }
  // 沿路的高架管廊與跨路管橋
  for(const [x0,x1,z] of [[-1690,-1470,-44],[-1000,-760,-46],[-500,40,62],[-480,60,176],[240,620,-52],[770,1000,64],[1190,1560,60]]){
    for(let x=x0;x<=x1;x+=18){
      for(const s of [-1,1]){panel(x,-1,z+s*5,1,22,1,steel);panel(x,-.6,z+s*5,2.4,1.4,2.4,slab);}
      for(const h of [11,16,21]){panel(x,h-.8,z,.8,.8,11,steel);}
      if(x+18<=x1)for(const s of [-1,1])pipe([x,(x-x0)%36?11:20,z+s*5],[x+18,(x-x0)%36?20:11,z+s*5],.2,zinc,.2,4);
      if((x-x0)%54===0)light(x,10.4,z-4,1.6,.3,.6,lamp);
    }
    const L=x1-(x1-x0)%18;
    for(const [h,list] of [[11.6,[-3.6,-1.4,1,3.4]],[16.7,[-3.2,-.6,2.4]],[21.6,[-2.6,1.6]]])for(const [k,d] of list.entries()){const R=[.95,.55,.8,.5][k],c=(k+h|0)%4===0?orange:k%2?white:zinc;pipe([x0,h+R,z+d],[L,h+R,z+d],R,c,R,12);for(let x=x0+27;x<L;x+=54)pipe([x-.25,h+R,z+d],[x+.25,h+R,z+d],R*1.35,steel,R*1.35,12);}
  }
  for(const [x,Z] of [[-1480,0],[-1090,0],[-480,120],[-240,120],[0,120],[430,0],[620,0],[880,0],[1430,120]]){
    for(const s of [-1,1]){
      panel(x,-1,Z+s*28,10,2,9,stone);
      panel(x,1,Z+s*28,7,.8,7,zinc);
      solid(x,-1,Z+s*28,4,34,5,steel);
      for(const edge of [-1,1]){
        panel(x+edge*2,1.8,Z+s*28,.54,30,5.15,zinc);
        pipe([x+edge*2,1.8,Z+s*28],[x+edge*2,15,Z+s*25],.48,steel,.48,4);
      }
      panel(x,9,Z+s*28,4.2,6,5.2,orange);
      pipe([x,22,Z+s*28],[x,32,Z+s*18],.65,zinc);
    }
    for(let i=0;i<3;i++)pipe([x-3+i*3,34,Z-33],[x-3+i*3,34,Z+33],1.2,i===1?orange:zinc);
    panel(x,31,Z,10,1,66,steel);
    for(const edge of [-1,1]){
      for(let k=-30;k<30;k+=6) {
        const a=k%12===0;
        pipe([x+edge*5,32+(a?0:4),Z+k],[x+edge*5,32+(a?4:0),Z+k+6],.31,zinc,.31,4);
      }
    }
    for(let i=-4;i<=4;i++) {
      panel(x,36,Z+i*7,11,.27,.3,zinc);
      for(const s of [-1,1]) {
        panel(x+s*5,35,Z+i*7,.25,3,.25,zinc);
        panel(x+s*5,38,Z+i*7,.25,.15,7,orange);
      }
    }
    for(const s of [-1,1]) {
      panel(x+s*5,32,Z,.26,4,64,orange);
      light(x+s*5.4,33,Z,.25,.55,34);
    }
  }
  // 裝車哨站：頂棚、鶴管、門房
  for(const z of [-56,58]){
    for(let k=0;k<4;k++){const x=-1660+k*22;for(const s of [-1,1])panel(x,0,z+s*11,1.2,12,1.2,steel);panel(x,.2,z,5,1.1,15,slab);pipe([x,1,z],[x,8.6,z],.4,orange,.4,10);pipe([x,8.6,z],[x+6,7.4,z],.3,zinc,.3,10);pipe([x+6,7.4,z],[x+6,4.6,z],.26,dark,.26,8);light(x,11.4,z,9,.24,.9,lamp);}
    panel(-1627,12,z,92,1.4,30,white);panel(-1627,12.2,z,93,1,31,orange);
  }
  // 吊裝區：門型起重機
  for(const x of [925,1005]){
    for(const s of [-1,1])for(const d of [-7,7]){panel(x+d,-1,s*40,1.8,44,1.8,orange);pipe([x+d,30,s*40],[x-d,43,s*40],.4,steel,.4,6);}
    for(const d of [-5,5])panel(x+d,43,0,2,4.4,104,orange);for(let k=-48;k<=48;k+=8)pipe([x-5,47.4,k],[x+5,47.4,k+4],.3,zinc,.3,4);
    panel(x,41,12,9,4,7,dark);pipe([x,41,12],[x,24,12],.16,dark,.16,4);panel(x,20.6,12,5,3.4,3,gold);panel(x,37,-34,5,5,6,glass);light(x,42.6,-10,1.4,.4,30,lamp);
  }
  // 鐵路側線：道碴、鋼軌、枕木與油罐車
  for(const z of [28,41]){
    panel(1270,-.35,z,540,.6,8,[.27,.25,.23,0,1]);for(const s of [-1,1])panel(1270,.4,z+s*1.3,540,.32,.2,zinc);for(let x=1002;x<1540;x+=2.4)panel(x,.22,z,.8,.16,4.6,[.20,.16,.12,0,1]);
    for(let k=0;k<13;k++){const x=1050+k*36+(z>30?9:0);if(k%6===5||(x>1070&&x<1165))continue;const c=k%3?dark:rust;panel(x,1.4,z,30,.9,4.4,steel);pipe([x-14.4,4.9,z],[x+14.4,4.9,z],2.9,c,2.9,20);for(const s of [-1,1]){pipe([x+s*14.4,4.9,z],[x+s*15.5,4.9,z],2.9,c,.6,20);for(const q of [9,12.4])for(const d of [-1.3,1.3])pipe([x+s*q,1.1,z+d-.3],[x+s*q,1.1,z+d+.3],.95,dark,.95,14);}pipe([x,7.4,z],[x,8.8,z],1.2,steel,1.2,12);panel(x,8.3,z,7,.2,2.6,zinc);}
    // 路線在 x≈1115 平交道穿過側線，兩旁的列車各自擋路
    w.addCollider({x0:1034,x1:1068,z0:z-3.2,z1:z+3.2,top:8});w.addCollider({x0:1168,x1:1500,z0:z-3.2,z1:z+3.2,top:8});
    panel(1115,.24,z,54,.22,7,slab);
  }
  // 遠處的油槽與煙囪，拉出天際線
  for(const [x,z,H] of [[-1300,-430,110],[-380,-470,140],[330,-420,96],[1120,-460,128],[-900,520,120],[520,560,104],[1500,520,136]]){const y=w.height(x,z);pipe([x,y-4,z],[x,y+H,z],7,stone,4.6,20);for(let k=0;k<5;k++)pipe([x,y+H-30+k*6,z],[x,y+H-24+k*6,z],5.6-k*.2,k%2?white:orange,5.5-k*.2,20);light(x,y+H,z,3,1,3,[2,.32,.07]);}
  // 路邊：護欄、消防栓、警示牌
  const rails=[];path.forEach((p,i)=>{if(i%16<7)for(const s of [-1,1]){const [x,z]=beside(p,s*13);if(!w.nearBoxes(x,z,3,[]).some(b=>x>b.x0-3&&x<b.x1+3&&z>b.z0-3&&z<b.z1+3))rails.push([x,z,Math.atan2(p[2],p[3])]);}});guardRails(w,g,rails);
}

function gallery(art,doors) {
  const {panel,solid,pipe,face,w,g,bucket,light,put,finishMaterial}=art;
  const z=-240;
  solid(-120,46,z,360,9,98,steel);
  for(const s of [-1,1]){
    solid(-120,-3,z+s*54,360,57,10,stone);
    const slab=[[-300,46,z+s*32],[60,46,z+s*32],[60,29,z+s*49],[-300,29,z+s*49]];
    if(s<0)slab.reverse();
    face(...slab,steel);
    for(let j=0;j<3;j++)pipe([-300,37+j*2.2,z+s*36],[60,37+j*2.2,z+s*36],.8,j===1?orange:zinc);
    panel(-120,.12,z+s*15,356,.13,.42,gold);
    for(let j=0;j<5;j++) {
      const d=63+j*17,h=56-8*j;
      solid(-120,-5,z+s*d,362,5+h,17,stone);
      panel(-120,h-1,z+s*d,365,1.5,18,steel);
    }
    for(const x of [61,-301]){
      solid(x,-2,z+s*60,10,58,22,stone);
      panel(x,39,z+s*60,13,2,25,orange);
      panel(x,41,z+s*60,12,6,23,glass);
      for(const j of [-9,-4,1,6])panel(x,41,z+s*60+j,13,6,.44,zinc);
    }
  }
  for(let x=-300;x<=60;x+=20) {
    for(const s of [-1,1]){
      panel(x,0,z+s*47.8,2.1,30,2,steel);
      pipe([x,29,z+s*47.8],[x,45,z+s*31],1.35,steel,1.35,4);
      light(x,42,z+s*22,14,.85,1.65);
      light(x,34,z+s*39,17,.7,.45,[.41,.82,1]);
      light(x,.32,z+s*12,15,.11,.28,[.36,.64,.83]);
      light(x,13,z+s*46.7,1.7,5,.6);
      panel(x,16,z+s*46,3,16,2,orange);
    }
    for(const s of [-1,1]) {
      // Cable trays and a maintenance walkway sit above all three control rooms.
      panel(x,16,z+s*45,19.9,.6,7,steel);
      for(let j=-8;j<=8;j+=4)panel(x+j,16,z+s*41.6,.18,2,.18,zinc);
      for(const y of [17,18])panel(x,y,z+s*41.6,20,.13,.18,gold);
      for(let j=0;j<3;j++)pipe([x-10,12.5+j,z+s*47.5],[x+10,12.5+j,z+s*47.5],.37,j!==1?zinc:orange,.37,6);
      for(const d of [-1,1]) {
        pipe([x,24,z+s*47.6],[x+9*d,16.3,z+s*42.5],.19,zinc,.19,4);
        pipe([x,45,z+s*24],[x+10*d,45,z+s*5],.32,zinc,.32,4);
        panel(x+d*6,42,z+s*22,.22,3,.18,zinc);
      }
      panel(x,42.6,z+s*22,15,1.2,2.4,steel);
      panel(x,.19,z+s*17,19.9,.1,1.2,dark);
      const v=z+s*17;
      for(let j=-9;j<10;j+=2)face([x+j,.31,v+.6],[x+j+.3,.31,v+.6],[x+j+.3,.31,v-.6],[x+j,.31,v-.6],zinc);
      for(const h of [20.2,23.1,26]) {
        panel(x+10,h,z+s*48.7,12,1.4,.6,steel);
        for(let j=1;j<6;j++){
          const t=x+5+1.6*j,d=z+s*48.3;
          face([t,h+1.4,d],[t+.18*s,h+1.4,d],[t+.18*s,h,d],[t,h,d],dark);
        }
      }
    }
    panel(x,44,z,2,2,64,steel);
    panel(x,.05,z,19.92,.14,94,[.63,.66,.72,0,1]);
    light(x,43,z,.32,.34,46,[.48,.65,.74]);
    for(let i=-1;i<=1;i++)panel(x,.12,z+i*7,8,.11,.38,i?zinc:gold);
  }
  for(const x of [66,-306]) {
    for(const s of [-1,1]) {
      for(let i=0;i<5;i++){
        light(x,7+5*i,z+s*54,1.45,2.3,2.1);
        panel(x,7+5*i,z+s*54,1.25,2.6,3,steel);
      }
      for(let j=1;j<5;j++) {
        const u=z+s*(71+j*14);
        panel(x-6,0,u,1,50-j*8,2,steel);
      }
    }
  }
  for(const [i,x] of [58,-60,-180,-298].entries()) {
    const b=bucket();
    for(const s of [-1,1]) {
      light(x+2,28,z+s*44,1.5,.9,3.8);
      light(x+2,2,z+s*44,1.5,1,3.8);
      for(let j=0;j<5;j++)light(x+2,7+4*j,z+s*44,1.1,1.8,.7,[.85,.15,.03]);
    }
    panel(x,0,z,2,44,97,dark,b);
    for(const j of [-1,1])panel(x+1.7,0,z+j*.55,.6,44,.7,zinc,b);
    for(let j=0;j<11;j++)panel(x+.45,4*j+.3,z,2,3.5,96,j===2||j===9?orange:steel,b);
    for(const s of [-1,1]) {
      panel(x+1.9,0,z+s*34,1.1,44,2.3,zinc,b);
      panel(x+1.95,0,z+s*31,.8,44,.6,steel,b);
      panel(x+1.95,0,z+s*37,.8,44,.6,steel,b);
      for(const k of [5,17,29]) {
        panel(x+1.95,k,z+s*33,1.25,6,7,dark,b);
        panel(x+2.1,k+.75,z+s*33,1.32,4.5,6,zinc,b);
        panel(x+2.3,k+2.2,z+s*33,1.14,1.3,5.5,orange,b);
      }
      for(let j=0;j<4;j++) panel(x+1.9,20,z+s*(j*5+4),.55,3,2.5,gold,b);
    }
    // Paint numbers and warning stripes into the moving shutter's buffer.
    const paint=(y,d,width,h,tint)=>panel(x+2.37,y,z-d,.14,h,width,tint,b);
    const cream=[1.25,1.19,.98,0,1];
    for(const s of [-1,1]){
      paint(25,s*12,13,9.3,dark);
      // Numeral strokes are viewed from the east, with screen right toward -Z.
      const stroke=(u,num)=>{
        for(const [j,[dy,dx,a,h]] of [[6,0,3.3,.68],[3,0,3.3,.68],[0,0,3.3,.68],
          [3,-1.5,.66,3.1],[3,1.5,.66,3.1],[0,-1.5,.66,3.1],[0,1.5,.66,3.1]].entries()){
          if(['023456','46','01452','01246','1346'][num].includes(j))
            panel(x+2.49,26.3+dy,z-u-dx,.18,h,a,cream,b);
        }
      };
      stroke(12*s-2.5,0);stroke(12*s+2.5,i+1);
      paint(1,s*15,28,2.4,dark);
      for(let k=0;k<8;k++) {
        const v=z-s*(3.5+k*3.2);
        b.quad([x+2.46,1,v],[x+2.46,1,v-1.52],[x+2.46,3.4,v-1.52+1.22*s],[x+2.46,3.4,v+1.22*s],
          [1,0,0],[[0,0],[.3,0],[.3,.4],[0,.4]],gold);
      }
      for(let j=0;j<10;j++)panel(x+1.56,4*j+1,z+s*25,.27,2,5,dark,b);
      for(let j=0;j<3;j++) {
        panel(x+2.3,9+j*9,z+s*40,.86,3,2,steel,b);
        panel(x+2.63,9.4+j*9,z+s*40,.47,1.85,.64,cream,b);
      }
    }
    put(b,finishMaterial);
    const door=g.children.at(-1);

    const collider={x0:x-1.5,x1:x+2,z0:z-49,z1:z+49,top:44,bottom:0};
    w.addCollider(collider);
    doors.push({i:i+5,open:0,set(t) {
      this.open=t;door.scale.y=1-t;door.position.y=t*44;door.visible=t<1;
      collider.top=t<1?44:-1e4;collider.bottom=t*44;
    }});
  }
}

function autumnVerge({w,g},route) {
  const trees=[],F=BATTLEFIELDS[w.battlefield];
  for(let i=1;i<route.pts.length;i++){
    const [x,z]=route.pts[i-1],[u,v]=route.pts[i];
    for(let j=0;j<8;j++){
      const t=.13+.09*j;
      const r=(j%2?-1:1)*(18+7*Math.sin(j*6+i*3.18));
      const a=x+(u-x)*t+(x===u?r:0),b=z+(v-z)*t+(v===z?r:0);
      if(inClearing(F,a,b,5)||w.fieldPath?.some(p=>Math.hypot(p[0]-a,p[1]-b)<16))continue;
      if(route.sortie==='ropeway' && a>129 && a<176 && (Math.abs(b-84)<30||Math.abs(b+596)<30))continue;
      if(route.secs.some(c=>{
        if(!c.climb)return false;
        const [cx,cz]=route.pts[c.at];
        return Math.abs(cx-a)<57 && Math.abs(b-cz-77)<35;
      }))continue;
      if(w.nearBoxes(a,b,4,[]).some(p=>a>p.x0-5&&a<p.x1+5&&b>p.z0-5&&b<p.z1+5))continue;
      trees.push([a,b,1.43+.55*Math.sin(j+i*.48)]);
    }
  }
  if(route.sortie==='ropeway') {
    // Small irregular groves at the clearing edges, outside the service platforms.
    for(let i=0;i<38;i++){
      const a=84+Math.sin(i*2.31)*10,b=164-i*19.9+7*Math.cos(i*7.38);
      if(inClearing(F,a,b,5))continue;
      if(w.nearBoxes(a,b,4,[]).some(p=>a>p.x0-3&&a<p.x1+3&&b>p.z0-3&&b<p.z1+3))continue;
      trees.push([a,b,1.48+.62*Math.sin(i*1.43)]);
    }
  }
  const autumn=buildAutumnTrees(g,trees,(a,b)=>w.height(a,b));
  for(const m of autumn.meshes)m.userData.fieldGeometry=true;
}

// 第 4 關的溪谷：一條山路貫穿全圖，溪流在另一側；兩道堰的下游是放水道與檢修門，
// 堰與堰之間是引水渠、砲兵陣地、採石場、彈藥庫與稜線指揮所。
function gorge(art,route) {
  const {w,g,panel,solid,pipe,face,light}=art, path=trace(route.pts,6);
  // 山路在堰體前後斷開，車輛走兩岸的隧道；機體要飛過去
  const runs=[[]];
  for(const p of path){
    if(VALLEY.dams.some(([,z])=>Math.abs(p[1]-z)<9)){if(runs.at(-1).length)runs.push([]);}
    else runs.at(-1).push(p);
  }
  for(const run of runs)if(run.length>2)fieldRoad(w,g,run,{dirt:.45});
  // 露天的河段，過路處進涵洞
  const water=[[]];
  for(let z=1900;z>-1900;z-=8){
    const a=riverAt(route,z),b=riverAt(route,z-8),l=Math.hypot(b.x-a.x,8);
    if(a.on>.35&&w.height(a.x,z)<-1.5)water.at(-1).push([a.x,z,(b.x-a.x)/l,-8/l,1900-z]);
    else if(water.at(-1).length)water.push([]);
  }
  const flow=fieldRiver(w,g,water.filter(r=>r.length>2),-1.85,13);
  // 臨溪一側的護欄；河道進出涵洞的端牆
  const rails=[];
  for(let i=0;i<path.length;i++){
    const p=path[i],q=riverAt(route,p[1]),side=q.x>p[0]?-1:1;
    if(q.on>.4&&Math.abs(q.x-p[0])<62&&i%9){const [x,z]=beside(p,side*11.6);rails.push([x,z,Math.atan2(p[2],p[3])]);}
  }
  guardRails(w,g,rails);
  for(const r of water)for(const [k,p] of [[1,r[0]],[-1,r.at(-1)]])if(r.length>2){
    const [x,z]=p;
    panel(x,-4,z+k*4,34,6.2,2.4,stone);panel(x,2.2,z+k*4,36,.6,3.2,zinc);
    for(const s of [-1,1])panel(x+s*6.5,-4,z+k*2.6,9,4.2,.5,dark);
  }
  // 堰底的檢修大門與兩側的引水鋼管
  for(const [x,z] of VALLEY.dams){
    for(const s of [-1,1]){
      const f=z+s*7;
      panel(x,0,f,19,13,1.2,steel);panel(x,13,f,23,1.7,2.6,stone);
      for(const k of [-1,1])panel(x+k*10.6,0,f,2.2,13,2.4,stone);
      for(let j=1;j<12;j+=1.6)panel(x,j,f+s*.75,18.4,.22,.3,zinc);
      panel(x,.2,f+s*.8,18.6,1,.2,orange);
      light(x,14.9,f+s*1.6,7,.3,.6);
    }
    for(const u of [-88,-81]){
      const X=x+u;
      pipe([X,0,z+128],[X,26,z+14],2.5,zinc,2.5,14);
      for(let j=0;j<6;j++){const t=j/5,Y=26*(1-t),Z=z+14+114*t;panel(X,w.height(X,Z)-1,Z,6.4,Math.max(1.4,Y+1.2-w.height(X,Z)),1.5,stone);pipe([X,Y,Z-.6],[X,Y,Z+.6],2.95,steel,2.95,14);}
    }
  }
  // 高壓線：沿西側岩壁一路往北
  const line=[];
  for(let z=1700;z>=-1700;z-=262)if(VALLEY.dams.every(([,d])=>Math.abs(z-d)>70))line.push([VALLEY.mid-(Math.abs(z-BATTERY.z)<200?186:104),z,46]);
  pylons(art,line,14);
  const y=(x,z)=>w.height(x,z);
  // 引水渠：混凝土槽架在排柱上，從第一堰的東端一路接到第二堰
  for(let z=900;z>-60;z-=20){
    const x=VALLEY.mid+96,h=13;
    panel(x,h,z-10,8,.9,20,stone);for(const s of [-1,1])panel(x+s*3.6,h+.9,z-10,.8,2.6,20,stone);
    if(z%60===0){for(const s of [-1,1])panel(x+s*2.7,y(x,z)-1,z,1.4,h+1-y(x,z),1.8,stone);panel(x,h-1.4,z,9,1.4,2.6,stone);}
    panel(x,h+2.5,z-10,6.4,.06,20,[.06,.15,.16,0,11]);
  }
  // 自走砲陣地：沙包半圓、砲座、彈藥箱、偽裝網架
  for(const [x,z,a] of [[-62,-668,.2],[66,-588,-.35],[62,-668,-.1],[174,560,-.5],[188,470,-.2]])gunPit(art,x,z,a);
  // 採石場：碎石機、輸送帶與料堆
  const base=[VALLEY.mid+66,-828];
  solid(base[0],0,base[1],15,11,13,steel);panel(base[0],11,base[1],19,3,17,zinc);panel(base[0],14,base[1],11,5,10,orange);
  for(const [u,v,h] of [[-34,-46,15],[-8,-62,19],[30,-54,16]]){
    const X=base[0]+u*.45,Z=base[1]+v;
    pipe([base[0],13,base[1]+u*.1],[X,h,Z],.9,steel,.9,4);panel(X,0,Z,.8,h,.8,zinc);
    for(let j=0;j<9;j++){const q=1-j/9;pipe([X,j*h/9-.3,Z],[X,(j+1)*h/9-.3,Z],13*q+.4,[.36,.34,.30,0,1],13*(q-1/9)+.4,12);}
  }
  pebble??={geo:fieldRockGeometry(1,3)};
  verge(w,g,path,{stones:{geo:pebble.geo,mat:w.fieldRock.mat}});
  return flow;
}
let pebble;
// 巨砲的砲台：八角形混凝土塔，扶壁、射口、檢修梯、彈藥吊機，頂面是砲位
function battery({w,panel,pipe,light},{x,z,deck},R) {
  const c0=[.46,.45,.41,0,1],c1=[.36,.355,.33,0,1],base=Math.min(...[-1,0,1].flatMap(u=>[-1,0,1].map(v=>w.height(x+u*R,z+v*R))))-2;
  const at=(a,r)=>[x+Math.sin(a)*r,z+Math.cos(a)*r];
  pipe([x,base,z],[x,deck-3.4,z],R+4.5,c0,R,8);pipe([x,deck-3.4,z],[x,deck-2.4,z],R,c1,R+2.6,8);pipe([x,deck-2.4,z],[x,deck,z],R+2.6,c0,R+2.6,8);
  pipe([x,deck-.05,z],[x,deck,z],R+2.6,[.40,.395,.37,0,1],.01,8);
  for(const y of [base+(deck-base)*.36,base+(deck-base)*.68]){const r=R+4.5-4.5*(y-base)/(deck-base-3.4);pipe([x,y,z],[x,y+.7,z],r+.35,c1,r+.35,8);}
  for(let i=0;i<8;i++){
    const a=(i+.5)*Math.PI/4,n=i*Math.PI/4+Math.PI/8;
    // 扶壁沿稜線往上收
    const e0=at(i*Math.PI/4+Math.PI/2,R+7),e1=at(i*Math.PI/4+Math.PI/2,R+.8);pipe([e0[0],base,e0[1]],[e1[0],deck-3.4,e1[1]],2.5,c1,1.5,4);
    // 射口：凹陷的黑洞、上緣遮簷、裡面的燈
    for(const k of [.42,.74]){const y=base+(deck-base)*k,r=(R+4.5-4.5*k)*Math.cos(Math.PI/8),[u,v]=at(n+Math.PI/8*0,r+.25);
      if(y>w.height(u,v)+3){const s=Math.abs(Math.sin(n))>.7,W=s?1.4:7,D=s?7:1.4;panel(u,y,v,W,2.2,D,dark);panel(u,y+2.2,v,W+(s?1.8:1),.5,D+(s?1:1.8),c1);light(...at(n,r+.98).flatMap((q,j)=>j?[y+.8,q]:[q]),s?.3:4,.35,s?4:.3,[1.9,1.05,.42]);}}
    // 胸牆：兩段一缺，砲口那側放低
    for(const d of [-.24,.24]){const [u,v]=at(n+d,R+.6);pipe([...[u,deck,v]],[u,deck+2.1,v],2.6,i%2?c0:c1,2.3,6);}
    const [lx,lz]=at(a+.4,R-1.5);pipe([lx,deck,lz],[lx,deck+7,lz],.22,steel,.16,8);panel(lx,deck+7,lz,1.6,.5,1.6,zinc);light(lx,deck+6.75,lz,1.1,.24,1.1,[2.4,2.05,1.5]);
  }
  // 山側的檢修梯與鋼棧橋
  for(let y=base+3;y<deck-1;y+=1.1)panel(x-R*.92-3.4+3.4*(y-base)/(deck-base),y,z+4,.5,.16,2.6,zinc);
  for(const k of [2.6,5.4])pipe([x-R*.92-3.6,base,z+k],[x-R*.92-.2,deck+1,z+k],.18,steel,.18,6);
  // 彈藥吊機（自己要坐的那座不放，會擋鏡頭）與彈堆
  if(z<-1000){
  const [cx,cz]=at(Math.PI*.86,R-4);pipe([cx,deck,cz],[cx,deck+17,cz],.9,orange,.7,10);pipe([cx,deck+16,cz],[cx+11,deck+20,cz+3],.6,orange,.35,8);pipe([cx,deck+16,cz],[cx-4,deck+17,cz-2],.6,steel,.5,8);panel(cx-4.5,deck+15.6,cz-2,3,3,3,dark);
  pipe([cx+11,deck+20,cz+3],[cx+11,deck+9,cz+3],.09,dark,.09,4);pipe([cx+11,deck+7.4,cz+1.1],[cx+11,deck+7.4,cz+4.6],.75,steel,.75,14);pipe([cx+11,deck+7.4,cz+4.6],[cx+11,deck+7.4,cz+6.2],.75,orange,.12,14);
  }
  for(let j=0;j<3;j++)for(let i=0;i<5-j;i++){const [u,v]=at(-Math.PI*.72,R-6),X=u+(i-(4-j)/2)*1.8;pipe([X,deck+.8+j*1.5,v-1.8],[X,deck+.8+j*1.5,v+1.7],.78,steel,.78,14);pipe([X,deck+.8+j*1.5,v+1.7],[X,deck+.8+j*1.5,v+3.3],.78,orange,.12,14);}
  for(const [a,h] of [[1.9,2.2],[2.15,3.4],[-1.6,2.6]]){const [u,v]=at(a,R-5);panel(u,deck,v,4.2,h,3,[.19,.21,.14,0,2]);panel(u,deck+h,v,4.4,.2,3.2,steel);}
  w.addCollider({x0:x-R*.94,x1:x+R*.94,z0:z-R*.94,z1:z+R*.94,top:deck});
}
function gunPit({w,panel,pipe,solid,light},x,z,a) {
  const y=w.height(x,z),c=Math.cos(a),s=Math.sin(a),at=(u,v)=>[x+u*c+v*s,z-u*s+v*c],sand=[.44,.39,.28,0,1],olive=[.15,.15,.095,0,2],wood=[.33,.27,.17,0,1];
  for(let j=0;j<4;j++)for(let i=0;i<20;i++){
    const t=(i+(j%2)*.5)/19.5*Math.PI*1.25-Math.PI*.125,R=10.5-j*.12,k=.098,p=at(R*Math.cos(t-k),R*Math.sin(t-k)),q=at(R*Math.cos(t+k),R*Math.sin(t+k)),h=w.height((p[0]+q[0])/2,(p[1]+q[1])/2)+.32+j*.66+.08*Math.sin(i*5.1+j);
    pipe([p[0],h,p[1]],[q[0],h,q[1]],.52,j%2?sand:[.40,.36,.26,0,1],.52,8);
  }
  const m=at(0,1.5),muzzle=at(0,14.5),breech=at(0,-2.4),sleeve=at(0,6);
  pipe([breech[0],y+2.1,breech[1]],[sleeve[0],y+4.9,sleeve[1]],.52,olive,.44,12);pipe([sleeve[0],y+4.9,sleeve[1]],[muzzle[0],y+8.1,muzzle[1]],.26,olive,.24,12);
  const brake=at(0,14.9);pipe([muzzle[0],y+8.1,muzzle[1]],[brake[0],y+8.45,brake[1]],.42,dark,.42,10);
  for(const k of [-1,1]){
    const wh=at(k*2.1,1.2),wo=at(k*2.75,1.2),tail=at(k*3.4,-8);
    pipe([wh[0],y+1.05,wh[1]],[wo[0],y+1.05,wo[1]],1.05,dark,1.05,16);pipe([m[0],y+1.5,m[1]],[tail[0],y+.35,tail[1]],.3,olive,.24,8);
    const sh=at(k*1.5,3);panel(sh[0],y+1.3,sh[1],2.1,2.3,.3,olive);
  }
  for(let i=0;i<6;i++){const [u,v]=at(-6.5+(i%3)*1.7,-6+Math.floor(i/3)*1.3);panel(u,y,v,1.5,.7+(i%2)*.7,1.1,i%2?olive:wood);}
  for(const [u,v] of [[-9,-7],[9,-7],[-9,5],[9,5]]){const p=at(u,v);pipe([p[0],y,p[1]],[p[0],y+7.5,p[1]],.14,steel,.14,6);}
}

// 第 5 關的山腰林道：西側是上坡與格框護坡，東側臨谷有護欄。
// 山麓車站 → 秋林 → 展望台 → 林間廣場的山莊 → 纜車沿線 → 稜線神社 → 觀景台 → 第三裝甲連的營地。
function woodland(art,route) {
  const {w,g,panel,solid,pipe,face,light}=art, path=w.fieldPath, y=(x,z)=>w.height(x,z);
  const wood=[.30,.20,.12,0,1],plaster=[.62,.58,.49,0,1],tile=[.13,.14,.15,0,2],red=[.62,.10,.05,0,2],canvas=[.21,.22,.14,0,1];
  fieldRoad(w,g,path,{half:8.5,dirt:.62});
  const rails=[];
  path.forEach((p,i)=>{if(i%11>2&&(p[1]>150||p[1]<-650)){const [x,z]=beside(p,11.4);const [u,v]=beside(p,-11.4),q=x>u?[x,z]:[u,v];rails.push([...q,Math.atan2(p[2],p[3])]);}});
  guardRails(w,g,rails);
  // 上坡側的混凝土格框護坡：順著地形走的縱橫樑
  for(const [a,b] of [[1330,1250],[1060,960],[430,330],[-800,-900],[-1290,-1370]])for(const p of path){
    if(p[1]>a||p[1]<b||Math.round(p[4]/6)%2)continue;
    const up=(d)=>{const q=beside(p,11.4),o=beside(p,-11.4),s=q[0]<o[0]?1:-1,[x,z]=beside(p,s*d);return [x,y(x,z)+.35,z];};
    for(let d=40;d<76;d+=6)pipe(up(d),up(d+6),.62,stone,.62,4);
    const q=path[path.indexOf(p)+2];if(!q)continue;
    const next=(d)=>{const c=beside(q,11.4),o=beside(q,-11.4),s=c[0]<o[0]?1:-1,[x,z]=beside(q,s*d);return [x,y(x,z)+.35,z];};
    for(let d=40;d<=76;d+=12)pipe(up(d),next(d),.62,stone,.62,4);
  }
  // 切妻屋頂的木造屋。朝向沿著道路
  const house=(x,z,wd,dp,h,wall=plaster,roof=tile)=>{
    const b=Math.min(y(x-wd/2,z),y(x+wd/2,z),y(x,z-dp/2),y(x,z+dp/2)),t=b+h,e=2.2,R=wd*.42;
    solid(x,b-1,z,wd,h+1,dp,wall);panel(x,b-.6,z,wd+1.2,1.5,dp+1.2,stone);
    for(let k=-dp/2+2;k<dp/2;k+=4)for(const s of [-1,1]){panel(x+s*(wd/2+.08),b+1.8,z+k+1,.2,2.1,2.4,glass);panel(x+s*(wd/2+.12),b,z+k-1,.35,h,.35,wood);}
    for(const s of [-1,1]){
      const q=[[x+s*(wd/2+e),t-.6,z+dp/2+e],[x+s*(wd/2+e),t-.6,z-dp/2-e],[x,t+R,z-dp/2-e],[x,t+R,z+dp/2+e]];if(s<0)q.reverse();face(...q,roof);
      const u=q.map(v=>[v[0],v[1]-.35,v[2]]).reverse();face(...u,wood);
      const f=z+s*dp/2,tri=[[x-wd/2,t,f],[x+wd/2,t,f],[x,t+R-.5,f]];if(s<0)tri.reverse();face(...tri,tri[2],wall);
      for(let k=-wd/2+2.4;k<wd/2-1;k+=4.2){panel(x+k+.9,b+1.6,f+s*.1,2.5,2.4,.2,glass);light(x+k+.9,b+1.9,f+s*.16,1.6,1.3,.12,[.95,.66,.30]);}
    }
    panel(x,t+R-.25,z,1,.6,dp+2*e+.4,roof);
  };
  // 山麓車站與停車場
  panel(62,-.4,1560,52,.65,86,stone);house(74,1560,22,46,9,plaster,red);house(-58,1450,16,24,7,wood);
  for(let k=-36;k<=36;k+=6)panel(49,.27,1560+k,9,.03,.2,[1.4,1.35,1.21,0,1]);
  // 展望台：懸挑出谷側的木平台與望遠鏡
  const deck=(x,z,n=1)=>{
    const h=1.6;panel(x,h,z,34,.6,30,wood);
    for(const u of [-15,-5,5,15])for(const v of [-13,0,13])panel(x+u,y(x+u,z+v)-1,z+v,.9,h+1-y(x+u,z+v),.9,stone);
    for(const [a,b,c,d] of [[-17,-15,17,-15],[17,-15,17,15],[17,15,-17,15]])for(const q of [1.1,2.1])pipe([x+a,h+.6+q,z+b],[x+c,h+.6+q,z+d],.14,steel,.14,6);
    for(let k=-17;k<=17;k+=4.25)for(const v of [-15,15])panel(x+k,h+.6,z+v,.22,2.2,.22,steel);
    for(let k=0;k<3*n;k++){pipe([x+12,h+.6,z-8+k*8],[x+12,h+2.4,z-8+k*8],.2,steel,.2,8);pipe([x+11,h+2.6,z-8+k*8],[x+13.2,h+2.9,z-8+k*8],.34,orange,.3,10);}
  };
  deck(178,884);deck(66,-1190,2);house(62,858,18,28,7,wood,red);
  // 林間廣場的山莊群
  house(186,640,18,34,10,wood);house(184,590,16,22,8,plaster);house(302,560,16,26,8,wood,red);
  // 稜線神社：鳥居、石燈籠、石階與拜殿
  const torii=(x,z,s)=>{const b=y(x,z);for(const k of [-1,1]){pipe([x,b-.5,z+k*4.6*s],[x,b+9*s,z+k*4.2*s],.55*s,red,.48*s,16);pipe([x,b-.5,z+k*4.6*s],[x,b+1.1*s,z+k*4.58*s],.68*s,dark,.66*s,16);}
    for(const [h,L,R,c] of [[9.2,6.6,.6,red],[9.95,7.1,.44,dark]])for(const k of [-1,1])pipe([x,b+h*s,z],[x,b+(h+.5)*s,z+k*L*s],R*s,c,R*s,10);
    panel(x,b+6.6*s,z,.6*s,.8*s,10.4*s,red);panel(x,b+7.4*s,z,.4*s,1.6*s,.9*s,red);};
  torii(-34,-1010,1.35);torii(-52,-1010,1.0);house(-86,-1010,20,18,8,wood,tile);
  for(const k of [-1,1])for(const u of [-26,-44,-60]){const h=y(u,-1010+k*9);panel(u,h,-1010+k*9,1.6,.7,1.6,stone);panel(u,h+.7,-1010+k*9,.8,2.1,.8,stone);panel(u,h+2.8,-1010+k*9,1.7,1.1,1.7,stone);light(u,h+3,-1010+k*9,1.2,.7,1.8,[1.3,.8,.35]);panel(u,h+3.9,-1010+k*9,2.4,.5,2.4,stone);}
  // 第三裝甲連營地：帆布帳、油桶、照明桿、天線
  const tent=(x,z,L)=>{
    const b=y(x,z);for(const s of [-1,1]){const q=[[x+s*5.4,b,z+L/2],[x+s*5.4,b,z-L/2],[x,b+5.4,z-L/2],[x,b+5.4,z+L/2]];if(s<0)q.reverse();face(...q,canvas);
      const f=z+s*L/2,t=[[x-5.4,b,f],[x+5.4,b,f],[x,b+5.4,f]];if(s<0)t.reverse();face(...t,t[2],canvas);panel(x,b,f+s*.06,2.4,3.1,.1,dark);
      for(let k=-L/2;k<=L/2;k+=L/3)pipe([x+s*5.4,b+.6,z+k],[x+s*8.4,b,z+k],.05,zinc,.05,3);}
    w.addCollider({x0:x-4.5,x1:x+4.5,z0:z-L/2,z1:z+L/2,top:b+5});
  };
  for(const [x,z,L] of [[-52,-1420,18],[-68,-1420,18],[-52,-1462,18],[60,-1452,22],[-70,-1650,18],[-54,-1690,18],[64,-1640,20],[66,-1700,20]])tent(x,z,L);
  for(const [x,z] of [[-38,-1440],[46,-1430],[-42,-1670],[48,-1668]]){
    const b=y(x,z);pipe([x,b,z],[x,b+13,z],.24,zinc,.18,8);panel(x,b+12.6,z,3.4,.4,.5,steel);light(x,b+12.2,z,3,.36,.6);
    for(let k=0;k<7;k++){const a=k*.9,u=x+3+Math.cos(a)*1.9,v=z+Math.sin(a)*1.9;pipe([u,b,v],[u,b+1.8,v],.6,k%3?canvas:steel,.6,12);}
  }
  pylons(art,[[-92,1690,40],[-96,1420,40],[-62,1130,40],[-60,860,40]],11);
  pebble??={geo:fieldRockGeometry(1,3)};
  verge(w,g,path,{per:300,tint:[0x86714f,0x97845a,0x6d6d4c,0x7d6048],stones:{geo:pebble.geo,mat:w.fieldRock.mat},seed:5});
}

// 第 9 關雪線上的要塞：山口道路、三道圍牆與閘門、龍牙樁、碉堡、雷達罩，穿過山腹坑道後是營區與閱兵場
function stronghold(art,route) {
  const {w,g,panel,solid,pipe,face,light}=art,path=w.fieldPath,y=(x,z)=>w.height(x,z),snow=[.92,.96,1.04,0,1],wall=[.33,.35,.36,0,1],lamp=[1.5,1.2,.75],redL=[2,.25,.06];
  const runs=[[]];for(const p of path){if(p[0]<64&&p[0]>-304){if(runs.at(-1).length)runs.push([]);}else runs.at(-1).push(p);}
  for(const q of runs)if(q.length>2)fieldRoad(w,g,q,{half:9.5,dirt:.3,snow:.9});
  // 圍牆：每 12 公尺一段順著地形爬上山壁，頂上積雪與鐵絲網；路口留 44 公尺寬的閘門
  const line=(x,z0)=>{
    for(const s of [-1,1]){
      for(let d=28;d<196;d+=12){const z=z0+s*d,b=Math.min(y(x,z-6),y(x,z+6)),t=Math.max(y(x,z-6),y(x,z+6))+10.5;if(b>95)break;solid(x,b-2,z,3.2,t-b+2,12.05,wall);panel(x,t,z,3.8,.5,12.05,snow);panel(x+1.9,t-3,z,.3,.5,12,steel);for(const u of [-1,1])pipe([x+u*.9,t+.5,z-6],[x+u*1.6,t+2.6,z-6],.09,zinc,.09,4);for(let k=0;k<3;k++)pipe([x+1.1+k*.25,t+1.1+k*.6,z-6],[x+1.1+k*.25,t+1.1+k*.6,z+6],.05,zinc,.05,3);if(d%36===4)light(x+2.2,t-1.4,z,.5,.5,2.4,lamp);}
      // 閘樓
      const z=z0+s*25;solid(x,-1,z,13,25,11,wall);panel(x,24,z,16,1.2,14,steel);panel(x,25.2,z,13,4.6,11,glass);for(const u of [-6.4,0,6.4])for(const v of [-5.4,5.4])panel(x+u,25.2,z+v,.5,4.6,.5,steel);panel(x,29.8,z,16.5,1.1,14.5,steel);panel(x,30.9,z,16.7,.6,14.7,snow);
      for(let k=3;k<22;k+=4.5)panel(x+6.7,k,z,.3,1.1,5,k%2?orange:dark);light(x+6.9,21,z,.4,1.2,7,lamp);pipe([x,31.5,z],[x,41,z],.2,steel,.1,6);light(x,41,z,.7,.7,.7,redL);
      panel(x,15,z0+s*17.6,3,.9,6,steel);panel(x-3.4,0,z0+s*17.4,1.4,14,5.6,orange);
    }
    panel(x,31.5,z0,4,2.6,42,steel);panel(x,34.1,z0,4.4,.5,42.4,snow);for(let k=-18;k<=18;k+=6)pipe([x-1.6,31.5,z0+k],[x+1.6,34,z0+k+3],.24,orange,.24,4);light(x+2.2,32,z0,.3,.8,30,lamp);
  };
  line(1440,0);line(1110,-60);line(610,-180);line(-940,-200);
  // 龍牙樁三排交錯，中央留出車道
  for(const [x,z0] of [[1490,0],[1160,-40],[840,-120],[650,-164],[-880,-216]])for(let r=0;r<3;r++)for(let k=-13;k<=13;k++){
    const z=z0+(k+(r%2)*.5)*6.4;if(Math.abs(z-z0)<15||Math.abs(z-z0)>82)continue;const X=x+r*6,b=y(X,z);if(b>12)continue;
    pipe([X,b-.6,z],[X,b+2.9,z],2.3,wall,.75,4);pipe([X,b+2.9,z],[X,b+3.1,z],.8,snow,.6,4);
  }
  // 碉堡：斜面混凝土、射口、積雪的頂
  const bunker=(x,z,face_)=>{const b=Math.min(y(x-9,z),y(x+9,z),y(x,z-7),y(x,z+7));solid(x,b-2,z,18,9,14,wall);panel(x,b+7,z,20,1.3,16,stone);panel(x,b+8.3,z,20.2,.6,16.2,snow);panel(x+face_*9.05,b+3.6,z,.4,1.5,10,dark);for(const s of [-1,1])pipe([x+face_*9,b+4.3,z+s*2.6],[x+face_*13,b+4.5,z+s*2.6],.22,steel,.18,10);
    for(const s of [-1,1]){const q=[[x+face_*9,b-2,z+s*7],[x+face_*13,b-2,z+s*9],[x+face_*9,b+6.5,z+s*7]];panel(x+face_*11,b-1,z+s*7.6,4,4.5,1.4,wall);}light(x+face_*9.2,b+6.2,z,.3,.4,3,lamp);};
  for(const [x,z] of [[1380,58],[1390,-62],[1040,-14],[1050,-172],[770,-52],[760,-190],[540,-164],[545,-300],[-900,-140],[-890,-300]])bunker(x,z,1);
  // 雷達罩與天線塔：蓋在岩壁平台上
  for(const [x,z,R] of [[880,-268,15],[700,24,17],[430,-90,13],[-560,-86,15],[-1010,-10,16],[1300,-150,14]]){
    const b=Math.max(y(x-12,z),y(x+12,z),y(x,z-12),y(x,z+12)),lo=Math.min(y(x-12,z),y(x+12,z),y(x,z-12),y(x,z+12));panel(x,lo-3,z,30,b-lo+4,30,wall);panel(x,b+1,z,30.4,.5,30.4,snow);panel(x,b+1.4,z,18,8,18,stone);
    for(let k=0;k<9;k++){const a=-.6+2.17*k/9,c=-.6+2.17*(k+1)/9;pipe([x,b+9+R*.56+R*Math.sin(a),z],[x,b+9+R*.56+R*Math.sin(c),z],R*Math.cos(a),k>5?snow:[.72,.75,.76,0,1],Math.max(.02,R*Math.cos(c)),22);}
    light(x,b+9+R*1.58,z,.9,.9,.9,redL);
  }
  // 探照燈塔
  for(const [x,z] of [[1580,36],[1290,-40],[1180,34],[930,-62],[830,-176],[660,-70],[430,-196],[-420,-196],[-600,-286],[-860,-184],[-1080,-196],[-1240,-64]]){
    const b=y(x,z);for(const [u,v] of [[-1,-1],[1,-1],[1,1],[-1,1]])pipe([x+u*2.2,b-1,z+v*2.2],[x+u*1.1,b+21,z+v*1.1],.24,steel,.2,4);for(let k=0;k<5;k++)for(const s of [-1,1])pipe([x-2+k*.2,b+k*4.2,z+s*(2-k*.2)],[x+1.9-k*.2,b+k*4.2+4,z+s*(1.9-k*.2)],.12,zinc,.12,4);
    panel(x,b+21,z,4.4,.4,4.4,steel);for(const s of [-1,1]){panel(x+1.6,b+21.6,z+s*1.2,1.1,1.9,1.9,dark);light(x+2.2,b+21.8,z+s*1.2,.2,1.5,1.5,[2.2,2.05,1.7]);}
  }
  // 坑道西口外的營房：拱形屋頂的兵舍與車庫
  const hut=(x,z,L)=>{const b=Math.min(y(x-L/2,z),y(x+L/2,z),y(x,z-9),y(x,z+9)),R=9;for(let k=0;k<10;k++){const a=k*Math.PI/10,c=(k+1)*Math.PI/10,p=(q,u)=>[x+u,b+R*Math.sin(q)*.86,z+R*Math.cos(q)];face(p(a,-L/2),p(c,-L/2),p(c,L/2),p(a,L/2),k>2&&k<7?snow:[.27,.31,.30,0,2]);for(const s of [-1,1]){const t=[[x+s*L/2,b,z],p(a,s*L/2),p(c,s*L/2)];if(s<0)t.reverse();face(...t,t[2],wall);}}
    panel(x+L/2+.1,b,z,.4,5,6,dark);light(x+L/2+.4,b+5.6,z,.3,.4,5,lamp);for(let k=-L/2+4;k<L/2;k+=7)for(const s of [-1,1])light(x+k,b+3.2,z+s*(R-.5),2.2,1.2,.5,[1.2,.78,.34]);w.addCollider({x0:x-L/2,x1:x+L/2,z0:z-8,z1:z+8,top:b+7.8});};
  for(const [x,z,L] of [[-470,-300,34],[-520,-172,34],[-1010,-252,38],[-1070,-100,36],[-1130,-210,38],[-1180,-54,36],[-1270,-190,36]])hut(x,z,L);
  // 閱兵場：鋪面、檢閱台、旗桿與將旗
  panel(-1610,-.42,-120,300,.62,190,[.42,.43,.44,0,1]);
  for(let k=-4;k<=4;k++){panel(-1610,.21,-120+k*20,280,.03,.35,[1.1,1.08,1,0,1]);}for(let k=-6;k<=6;k++)panel(-1610+k*20,.21,-120,.35,.03,170,[1.1,1.08,1,0,1]);
  solid(-1786,-1,-120,18,9,84,wall);panel(-1782,8,-120,28,1,88,stone);for(let k=0;k<7;k++)panel(-1768+k*1.6,0,-120,1.7,7-k,60,stone);panel(-1794,9,-120,3,34,92,wall);panel(-1791.8,16,-120,.6,17,17,dark);
  for(let k=0;k<3;k++)for(const s of [-1,1])face([-1791.2,20+k*4,-120+s*(2+k*2)],[-1791.2,22+k*4,-120+s*(2+k*2)],[-1791.2,20+k*4,-120],[-1791.2,18+k*4,-120],orange);
  for(const s of [-1,1])for(let k=0;k<5;k++){const x=-1510-k*52,z=-120+s*88;pipe([x,0,z],[x,27,z],.3,zinc,.16,10);light(x,27,z,.6,.6,.6,lamp);const red=[.46,.05,.04,0,1];for(let j=0;j<5;j++){const a=t=>.7*Math.sin(t*1.7+k),p=(t,h)=>[x+t*1.9,h,z+a(t)];face(p(j,14),p(j+1,14),p(j+1,25.6),p(j,25.6),red);face(p(j,25.6),p(j+1,25.6),p(j+1,14),p(j,14),red);}}
}
