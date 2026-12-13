import * as THREE from 'three';
import { buildAutumnTrees } from './kobe-autumn.js';

// Anchors belong to the encounter. A new run can reuse the same field or start inside it.
export function buildMountainSortie(world, group, _layout, kit) {
  const route=world.fieldRoute, art=works(world, group, kit), doors=[];
  const pumps=[];
  for (const c of route.secs) {
    const [x,z]=route.pts[c.at];
    if (c.climb) {
      spillway(art,x,z+37,c.climb-10);
      accessRoad(art,x,z+7,x,z+240);
    }
    if (c.cascade) {
      pipeBridge(art,c.targets,x,z);
      const row=c.targets.map(t=>world.blds.find(b=>t.x===b.cx && t.z===b.cz));
      pumps.push({row,next:0,delay:0});
    }
  }
  if(route.sortie==='gallery') gallery(art,doors);
  if(route.sortie==='ropeway') cableway(art);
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
    update(e,dt) {
      art.clock.value+=dt;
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
        const a=C.spawn('ace',0,1,{x:-487,z:-382,ground:true});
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
  const B=bucket(),lights=bucket();
  const panel=(x,y,z,width,h,d,col=stone,b=B)=>{
    const left=x-width/2,right=x+width/2,near=z-d/2,far=z+d/2;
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
    B.quad(a,b,c,d,u.cross(t).normalize().toArray(),[[0,0],[su,0],[su,sv],[0,sv]],col);
  };
  // Faceted pipe or taper with a consistent radial basis, using the same buffer as masonry.
  function pipe(a,b,r,col,end=r,n=8) {
    const A=new THREE.Vector3(...a),D=new THREE.Vector3(...b),t=D.clone().sub(A).normalize();
    const u=(Math.abs(t.y)>.9?new THREE.Vector3(1,0,0):new THREE.Vector3(0,1,0)).cross(t).normalize();
    const v=t.clone().cross(u);
    const edge=(i,p,R)=>p.clone().addScaledVector(u,R*Math.cos(i*2*Math.PI/n)).addScaledVector(v,R*Math.sin(i*2*Math.PI/n)).toArray();
    for(let i=0;i<n;i++)face(edge(i,A,r),edge(i+1,A,r),edge(i+1,D,end),edge(i,D,end),col);
  }
  // Same architectural maps and draw budget. The new surfaces use their existing
  // asphalt and wear channels for tire rub, pouring marks and flowing water.
  const clock={value:0},finish=w.fieldRoofMaterial.clone(),kind=w.fieldRoute.sortie;
  finish.color.setRGB(.81,.84,.85);
  finish.customProgramCacheKey=()=> 'mountain-works-v2-'+kind;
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
        #include <roughnessmap_fragment>`)
      .replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
        // Soft sky on the sheltered side of corrugated panels, warm highlights on painted steel.
        totalEmissiveRadiance+=diffuseColor.rgb*(vSurface>1.5&&vSurface<2.5?.26:.097);
        ${kind==='weirs'?waterFinish:kind==='gallery'?vaultFinish:''}
      `)
      .replace('metalnessFactor = vSurface > 1.5 && vSurface < 2.5 ? 0.68','metalnessFactor = vSurface > 1.5 && vSurface < 2.5 ? 0.44');
  };
  return {clock,panel,solid,pipe,face,w,g,bucket,put,finishMaterial:finish,light:(x,y,z,a,b,c,tint=[1.7,.96,.39])=>panel(x,y,z,a,b,c,tint,lights),
    finish() {
      // Keep adjacent destructible workshops and their roof trim in the same light.
      for(const m of g.children)if(m.material===w.fieldRoofMaterial)m.material=finish;
      put(B,finish);
      g.children.at(-1).userData.fieldMaterial=true;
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
  accessRoad(art,120,180,120,-616);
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

function refinery(art) {
  const {solid,pipe,panel,light,w}=art;
  accessRoad(art,-690,-480,-11,-480);
  accessRoad(art,0,-491,0,-11);
  accessRoad(art,-11,0,589,0);
  accessRoad(art,600,-11,600,437);
  // Silos beyond the perimeter break up the long horizon; no individual meshes,
  // physics or shadow projectors. The nearer gantries sit on concrete footings.
  for(const [origin,depth,step] of [[-1230,-823,1],[1217,-528,-1],[550,-1272,-1],[164,1217,1]]){
    for(let i=0;i<4;i++){
      const x=origin+i*step*66,z=depth+(i%2)*47,y=w.height(x,z);
      const h=y+27+i%3*6;
      pipe([x,y-12,z],[x,h,z],23,zinc,23,10);
      pipe([x,h,z],[x,h+5,z],23,stone,.02,10);
      pipe([x,h-12,z],[x,h-9,z],23.4,i%2?orange:steel,23.4,10);
      pipe([x,h-1,z],[x,h+1,z],23.8,steel,23.8,10);
      panel(x+24,y-5,z,3.7,h-y+6,5.7,steel);
      if(i%2===1){
        const x1=x+54,z1=z-97;
        pipe([x1,y-12,z1],[x1,h+50,z1],8,stone,5.6,10);
        for(let k=0;k<6;k++)pipe([x1,h+50+k*7,z1],[x1,h+57+k*7,z1],5.7,k%2?orange:zinc,5.7,10);
        light(x1,h+92,z1,2,2,2,[2,.32,.07]);
        panel(x1,h+49,z1,15,2,16,steel);
        pipe([x,h-20,z],[x1,h-20,z1],2.4,zinc,2.4,6);
      }
    }
  }
  // Shared return lines, ground-level service walk and overflow manifolds.
  for(const [x,z] of [[315,-182],[-390,-651],[285,226]]){
    const h=w.height(x,z)+14;
    for(const d of [-2,2]){
      const c=d<0?zinc:orange;
      pipe([x,h,z+d],[x+310,h,z+d],1.1,c,1.1,6);
      for(const a of [x,x+310])pipe([a,h+.35,z+d],[a,-3,z+d],1.14,c,1.14,6);
    }
    for(let k=0;k<=10;k++){
      const a=x+k*31;
      panel(a,-3,z,1.3,h+2.1,1.45,steel);
      panel(a,h-1.6,z,1.6,.64,8,steel);
      if(k%3===0)light(a,h+.9,z+2,1.4,.5,.84);
      if(k%2) {
        panel(a,h*.35,z,1.7,1.1,1.7,orange);
        pipe([a,h-3,z],[a+16,1,z],.42,steel,.42,4);
      }
    }
    for(let k=0;k<3;k++){
      const a=x+58+66*k,base=w.height(a,z-36),top=base+21+k*4;
      pipe([a,base-6,z-36],[a,top,z-36],16,stone,16,10);
      pipe([a,top,z-36],[a,top+2.5,z-36],16,zinc,.1,10);
      pipe([a,top-5,z-36],[a,top-3,z-36],16.2,k%2?orange:steel,16.2,10);
      pipe([a,h,z-36],[a,h,z],.94,steel,.94,6);
      panel(a+12,base-3,z-26,1.24,top-base+6,1.2,zinc);
    }
  }
  for(const [x,z,h] of [[-198,-574,80],[-157,-574,54],[-116,-574,72],[93,-96,68],[149,-96,52],[453,-102,82],[505,-102,64],[660,170,77],[660,223,54]]) {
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
  for(const [x,z,length] of [[-218,-548,114],[76,-125,95],[418,-135,139],[609,131,82]]){
    const ground=w.height(x,z);
    for(let i=0;i<3;i++)pipe([x,15+i*2,z],[x+length,15+i*2,z],.88,i===2?orange:zinc);
    for(let j=0;j<length;j+=17) {
      const b=x+j;
      for(const s of [-1,1]){
        panel(b,Math.min(ground,0)-1,z+s*2,.72,23,.8,steel);
        panel(b,-.5,z+s*2,1.7,2.4,1.7,stone);
      }
      panel(b,14,z,.7,1,6,steel);
      if(j+17<length)pipe([b,2,z+2],[b+17,14,z+2],.33,zinc,.33,4);
    }
  }
  for(const x of [265,435,559]){
    for(const s of [-1,1]){
      panel(x,-1,s*28,10,2,9,stone);
      panel(x,1,s*28,7,.8,7,zinc);
      solid(x,-1,s*28,4,34,5,steel);
      for(const edge of [-1,1]){
        panel(x+edge*2,1.8,s*28,.54,30,5.15,zinc);
        pipe([x+edge*2,1.8,s*28],[x+edge*2,15,s*25],.48,steel,.48,4);
      }
      panel(x,9,s*28,4.2,6,5.2,orange);
      pipe([x,22,s*28],[x,32,s*18],.65,zinc);
    }
    for(let i=0;i<3;i++)pipe([x-3+i*3,34,-33],[x-3+i*3,34,33],1.2,i===1?orange:zinc);
    panel(x,31,0,10,1,66,steel);
    for(const edge of [-1,1]){
      for(let k=-30;k<30;k+=6) {
        const a=k%12===0;
        pipe([x+edge*5,32+(a?0:4),k],[x+edge*5,32+(a?4:0),k+6],.31,zinc,.31,4);
      }
    }
    for(let i=-4;i<=4;i++) {
      panel(x,36,i*7,11,.27,.3,zinc);
      for(const s of [-1,1]) {
        panel(x+s*5,35,i*7,.25,3,.25,zinc);
        panel(x+s*5,38,i*7,.25,.15,7,orange);
      }
    }
    for(const s of [-1,1]) {
      panel(x+s*5,32,0,.26,4,64,orange);
      light(x+s*5.4,33,0,.25,.55,34);
    }
  }
}

function gallery(art,doors) {
  const {panel,solid,pipe,face,w,g,bucket,light,put,finishMaterial}=art;
  accessRoad(art,68,-240,320,-240);
  accessRoad(art,-480,-240,-310,-240);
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

// Clean joints, drained shoulders and intermittent markings on the flat access lanes.
function accessRoad({panel,light,w,face},x0,z0,x1,z1) {
  const length=Math.hypot(x1-x0,z1-z0),dx=(x1-x0)/length,dz=(z1-z0)/length;
  const place=(t,d,y,a,b,h,color)=>panel(x0+t*dx+d*dz,y,z0+t*dz-d*dx,dx?a:b,h,dx?b:a,color);
  place(length/2,0,-.36,length,22,.51,[.255,.27,.265,0,dx?10:9]);
  for(const s of [-1,1]){
    place(length/2,9.7*s,.157,length,.28,.027,[1.2,1.14,.92,0,1]);
    place(length/2,11.3*s,.02,length,.6,.35,stone);
  }
  if(w.fieldRoute.sortie!=='refinery'){
    for(let t=20;t<length-8;t+=40)for(const side of [-1,1]){
      place(t,11.52*side,1.21,34,.27,.38,zinc);
      place(t,11.52*side,.88,34,.24,.18,steel);
      for(let i=-16;i<=16;i+=8){
        place(t+i,11.6*side,.08,.3,.45,1.58,steel);
        if(i%16===0)light(x0+(t+i)*dx+11.5*side*dz,1.59,z0+(t+i)*dz-11.5*side*dx,.4,.24,.48);
      }
    }
  }
  for(let t=35;t<length-18;t+=78) {
    const side=t%4===1?1:-1,u=x0+dx*t+13.1*side*dz,v=z0+dz*t-13.1*side*dx;
    place(t,13.1*side,0,.9,1,1.9,stone);
    place(t,13.1*side,1.9,.33,.33,12,zinc);
    place(t,11.7*side,13.74,.34,3.25,.24,steel);
    place(t,10.1*side,13.32,1.2,1.9,.56,dark);
    light(u-3*side*dz,13.21,v+3*side*dx,dx?1.1:1.55,.16,dx?1.55:1.1,[1.38,1.26,.89]);
  }
  const point=(t,d)=>[x0+t*dx+d*dz,.18,z0+t*dz-d*dx];
  for(let t=6;t<length-4;t+=14){
    face(point(t-3,-.17),point(t+3,-.17),point(t+3,.17),point(t-3,.17),[1.48,.82,.11,0,1]);
    face(point(t-5,-10.5),point(t-4.92,-10.5),point(t-4.92,10.5),point(t-5,10.5),dark);
  }
}

function autumnVerge({w,g},route) {
  const trees=[];
  for(let i=1;i<route.pts.length;i++){
    const [x,z]=route.pts[i-1],[u,v]=route.pts[i];
    for(let j=0;j<8;j++){
      const t=.13+.09*j;
      const r=(j%2?-1:1)*(18+7*Math.sin(j*6+i*3.18));
      const a=x+(u-x)*t+(x===u?r:0),b=z+(v-z)*t+(v===z?r:0);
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
      if(w.nearBoxes(a,b,4,[]).some(p=>a>p.x0-3&&a<p.x1+3&&b>p.z0-3&&b<p.z1+3))continue;
      trees.push([a,b,1.48+.62*Math.sin(i*1.43)]);
    }
  }
  const autumn=buildAutumnTrees(g,trees,(a,b)=>w.height(a,b));
  for(const m of autumn.meshes)m.userData.fieldGeometry=true;
}
