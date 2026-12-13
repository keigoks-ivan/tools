import { moonTake } from './moon-take.js';

// Shared clock for the traveller, simulation, sound and light trail.
// Joining taps share a frame. A single tap can leave the take at either seam.
export const moonCuts=[
  {from:0,beat:17.6,to:23,duration:.34,peak:.65},
  {from:23,beat:30.6,to:36,duration:.28,peak:.57},
  {from:36,beat:59.8,to:84,duration:.96,peak:.57},
];

export function moonFrame(combo,p){
  const {from,beat,to,peak}=moonCuts[combo-1];
  return p<peak ? from+(beat-from)*p/peak:beat+(to-beat)*(p-peak)/(1-peak);
}

function sample(f,channel){
  const i=Math.floor(f),a=moonTake[i],b=moonTake[Math.min(i+1,84)];
  return (a[channel]+(b[channel]-a[channel])*(f-i))*.0001;
}

export function moonTravel(combo,p){
  return Math.max(0,sample(moonFrame(combo,p),2));
}

export function createMoonMotion(T,hip,chest,head,arms,wrists,legs){
  const bones=[hip,chest,head,...arms[0],wrists[0],...legs[0],...arms[1],wrists[1],...legs[1]];
  const saved=bones.map(()=>new T.Quaternion()),origin=new T.Vector3();
  const a=new T.Quaternion(),b=new T.Quaternion();
  let previous=0,fade=0,length=0;
  const smooth=T.MathUtils.smoothstep;

  function begin(combo,dt,reset){
    // Snapshot the displayed pose, including any unfinished return. Never
    // insert a neutral frame between two consecutive parts of the take.
    if(reset)fade=0;
    else if(previous!==combo){
      const joined=previous&&combo===previous+1;
      length=joined ? 0:combo ? .105:previous===3 ? .09:.235;
      fade=length;
      if(fade){
        origin.copy(hip.position);
        for(let j=0;j<bones.length;j++)saved[j].copy(bones[j].quaternion);
      }
    }
    previous=combo;
    fade=Math.max(0,fade-dt);
  }
  function apply(combo,p,ready,breath){
    const f=combo ? moonFrame(combo,p):0;
    const w=combo ? 1:ready;
    if(w){
      const i=Math.floor(f),u=f-i;
      for(let j=0;j<bones.length;j++){
        const k=3+4*j;
        a.fromArray(moonTake[i],k).normalize();
        b.fromArray(moonTake[Math.min(i+1,84)],k).normalize();
        bones[j].quaternion.slerp(a.slerp(b,u),w);
      }
      const center=hip.position;
      center.x+=((sample(f,0)-.22*smooth(f,0,13)*(1-smooth(f,70,84)))*.58-center.x)*w;
      center.y+=(sample(f,1)-.04-center.y)*w;
      center.z*=1-w;
      // Soften the open arm to suit the long sleeves.
      const spread=smooth(f,2,8)*(1-smooth(f,12,19))+smooth(f,28,35)*(1-smooth(f,39,46));
      arms[1][0].rotation.z-=.21*w*spread;
      arms[1][1].rotation.x-=.37*w*spread;
      if(!combo){
        chest.rotation.x+=.017*breath*w;
        arms[0][0].rotation.z+=.022*breath*w;
      }
    }
    if(fade){
      const t=smooth(fade,0,length);
      hip.position.lerp(origin,t);
      for(let j=0;j<bones.length;j++)bones[j].quaternion.slerp(saved[j],t);
    }
    // Preserve the recorded airborne portion. Elsewhere the costume-specific
    // sole projection in actor.js sets the height instead of the original rig.
    return w*smooth(f,43,46)*(1-smooth(f,54,57));
  }
  return {begin,apply};
}
