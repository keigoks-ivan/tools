import { poseWriter } from './spear.js';
import { captures } from './captures.js';
import { joints } from './wardrobe.js';

// One turn of the cycle is two strides. The support foot travels back at the
// exact speed of the ground. The recovery foot folds under, then reaches out.
const {sin,cos,PI}=Math,tau=2*PI,cache=new Map();
const profiles={
  yue:{pace:3.38,lean:11,twist:9,stance:12},
  chuan:{pace:3.22,lean:9,twist:5,stance:-21},
  hong:{pace:3.52,lean:14,twist:11,stance:9},
  qi:{pace:3.3,lean:12,twist:7,stance:-14,pole:true},
  wang:{pace:3.36,lean:9,twist:6,stance:-18,pole:true},
  luo:{pace:3.36,lean:10,twist:8,stance:-12}
};
function foot(phase,side,length,run){
  const support=run?.245:.535,half=length*support/2;
  const x=side*(run?.119:.135),yaw=side*(run?3:6);
  if(phase<=support){
    const k=phase/support;
    return [x,half-phase*length,yaw,0,(run?38:25)*Math.max(0,(k-.63)/.37)**2];
  }
  const u=(phase-support)/(1-support),arc=sin(PI*u),s=u*u*(3-2*u);
  const z=half*(2*s-1)-.55*length*(1-support)*u*(1-u)*(1-2*u);
  const lift=arc*arc*(run?.24+.15*cos(PI*u):.072+.022*cos(PI*u));
  return [x+side*.014*arc,z,yaw,lift,(run?38:25)*(1-s)+(run?34:14)*sin(tau*u)*arc];
}
// Interpolate measured targets before solving the character's limb lengths.
function sample(cycle,u){
  const frames=cycle.frames,n=frames.length,t=(u%1)*n,i=Math.floor(t);
  return frames[i].map((v,k)=>v+(frames[(i+1)%n][k]-v)*(t-i));
}
function pose(id,t,period,length,armed,cycle){
  const p=profiles[id],moving=length>0,run=length>2,u=t/period,a=u*tau,wave=cos(a-.42),breath=sin(a);
  const f=cycle&&sample(cycle,u);
  const sway=f?f[0]:moving?(run?.018:.04)*sin(a+.37):.009*breath;
  const bob=f?f[1]-(run?.046:.037):moving?(run?-.078-.04*cos(2*a-1.52):-.046-.017*cos(2*a-.35)):-.052+.007*breath;
  const turn=f?f[3]:moving?-wave*8:p.stance,shoulders=f?f[4]*(id==='chuan'?.55:1):moving?wave*p.twist:p.stance*1.45;
  const lean=f?f[5]+(run?p.lean:4):moving?run?p.lean:3:3+.65*breath;
  const step=s=>{
    if(f){
      const i=s>0?7:14;
      // Open the stance for armour and extend ground travel at combat speed.
      const z=f[i+2]*(1+(length/cycle.distance-1)*Math.max(0,1-f[i+1]*3));
      return [f[i]+s*.035+sway,z+f[2],s*4,Math.max(0,f[i+1]-.006),Math.min(84,f[i+3]*.84)];
    }
    return moving?foot((u+(s<0?.5:0))%1,s,length,run):[s*.19,s*(id==='chuan'?.17:-.12),s*11,0,0];
  };
  const swing=moving?wave*(run?.245:.19):.012*breath;
  const hand=(side,weight=1)=>{
    if(f){
      const i=side>0?11:18;
      return [side*.26+f[i]*.6,1.065+bob+(run?.145:0)+f[i+1]*weight,.13+f[i+2]*weight*1.5];
    }
    return [side*(.235+.022*cos(a)**2),1.055+bob+(run?.15:.025)-side*swing*.34*weight,.13-side*swing*weight];
  };
  const o={ankles:!!f,p:[sway,bob,f?f[2]:0],yaw:turn,twist:shoulders-turn,lean,side:f?f[6]*.36:moving?2*breath:.5,
    turn:0,up:0,look:0,poles:true,l:step(1),r:step(-1),h:hand(-1),g:0,hold:1,
    az:-8,el:15,off:{h:hand(1),az:8,el:15}};
  if(!armed)return o;
  if(id==='chuan'||p.pole){
    o.h=[-.245,1.055+bob,.17+(f?f[20]:swing)*.12];o.az=49;o.el=29+wave*2;o.g=p.pole?.51:.325;delete o.off;
  }else if(id==='luo'){
    o.off={h:[.35,1.09+bob,.28+(f?f[13]:-swing)*.31],az:60,el:65+wave*4};
  }else{
    o.h=hand(-1,.48);o.h[0]-=.066;o.h[2]+=.12+(run?.055:0);o.az=run?-28:-16;o.el=run?16+wave*4:moving?-19+wave*6:24+breath*1.5;
    if(id==='hong'){o.off={h:hand(1,.55),az:run?31:19,el:run?14-wave*4:moving?-17-wave*7:12+breath*2};o.off.h[0]+=.058;o.off.h[2]+=.12+(run?.055:0)}
  }
  return o;
}
export function travelClips(rig,id,model){
  if(!Object.hasOwn(profiles,id))return null;
  if(cache.has(id))return cache.get(id);
  // Retarget to the actual lengths of this body, without the scaled root or weapons.
  const rest=rig.make();
  for(const n of joints)rig.bone(rest,n).position.copy(rig.bone(model,n).position);
  const write=poseWriter(rig,rest),clips=new Map(),stride=profiles[id].pace;
  for(const [name,period,length,armed] of [['rest',3.8,0,true],['walk',.95,1.32,true],['dash',.52,stride,true],['stroll',.95,1.32,false],['jog',.52,stride,false]]){
    const cycle=length&&captures[id]?.[length>2?1:0];
    const duration=cycle?cycle.period:period,distance=cycle&&length<2?cycle.distance:length;
    const at=t=>pose(id,t,duration,distance,armed,cycle);at.fps=cycle?120:length?48:12;
    const clip=write(name,duration,at);
    clip.strideLength=distance;clip.capture=cycle?.take;clips.set(name,clip);
  }
  cache.set(id,clips);return clips;
}
