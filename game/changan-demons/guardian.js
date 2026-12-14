import * as T from 'three';
import { sculpt, MANE, SILVER, GILT, gold, thread, tau } from './sculpt.js';
import { guardianHead } from './heads.js';

const {sin,cos,max,min}=Math;
const cache=new Map(),white=0xffffff;
const limbs=['LF','RF','LB','RB'];
const joints=['Body','Head','Tail',...limbs.flatMap(n=>[n,n+'Knee',n+'Paw'])];

function skin(royal,pale,breaker){
  const key=[royal,pale,breaker].join('/');
  if(cache.has(key))return cache.get(key);
  const g=sculpt(joints),{tube,oval}=g;
  const fur=pale?SILVER:MANE;
  guardianHead(g,royal,pale);
  if(breaker){
    // Suspended temple fittings distinguish the last wave's guardian.
    for(const side of [-1,1]){
      tube('Head',gold,[[0,.144,.312,.012],[side*.1,.204,.284,.026],
        [side*.174,.291,.251,.022],[side*.245,.366,.233,.005]],GILT,8,10);
      for(let i=0;i<3;i++){
        const x=side*(.214+.054*i),y=.32+.037*i;
        oval('Head',gold,x,y,.199,.093,.029,.094,-side*.97,0,GILT,14);
      }
      tube('Head',thread,[[side*.33,.385,.196,.012],[side*.452,.247,.268,.011],
        [side*.471,.031,.267,.012],[side*.46,-.127,.25,.01]],0,7,14,.32);
      oval('Head',gold,side*.46,-.129,.25,.043,.054,.043,0,0,GILT,12);
      tube('Head',thread,[[side*.46,-.174,.25,.015],[side*.461,-.244,.239,.038],
        [side*.465,-.32,.221,.042]],0,9,10,.58);
    }
    g.add(new T.OctahedronGeometry(1).scale(.068,.137,.048).translate(0,.262,.269),'Head',gold,GILT);
    g.add(new T.OctahedronGeometry(1).scale(.043,.089,.034).translate(0,.262,.291),'Head',0xd71e13,GILT);
  }
  oval('Body',white,0,.858,-.089,.314,.314,.782,0,0,fur,20);
  oval('Body',white,0,.906,.332,.381,.412,.425,0,0,fur,16);
  oval('Body',white,0,.857,-.526,.332,.336,.368,0,0,fur,16);
  tube('Tail',white,[[0,.898,-.687,.082],[0,.698,-.91,.048],[.142,.463,-1.166,.038],[.241,.517,-1.416,.035],[.19,.697,-1.564,.073],[.082,.776,-1.621,.002]],fur,9,20,.64);
  for(const s of [-1,1]){
    for(const front of [true,false]){
      const b=(s>0?'L':'R')+(front?'F':'B');
      // Local bone frames all point down at bind time.
      tube(b,white,[[0,.125,0,.075],[0,.012,0,.173],[0,-.189,0,.146],[0,-.398,0,.099]],fur,12,10);
      tube(b+'Knee',white,[[0,.087,0,.097],[0,-.027,0,.112],[0,-.248,0,.074],[0,-.398,.027,.077]],fur,10,9);
      oval(b+'Paw',white,0,-.023,.063,.115,.085,.144,0,0,fur,10);
      for(let i=-1;i<=1;i++){
        oval(b+'Paw',white,.067*i,-.058,.149,.048,.053,.091,0,0,fur);
        tube(b+'Paw',0xc6b89d,[[.068*i,-.05,.213,.017],[.068*i,-.063,.244,.012],[.068*i,-.09,.256,.001]],0,5,4);
      }
    }
    tube('Body',thread,[[s*.184,1.22,.321,.026],[s*.39,.888,.448,.031],[s*.321,.614,.49,.032],[s*.236,.418,.396,.019]],0,6,11,.2);
    for(let i=0;i<2;i++){
      const x=s*(.392-.034*i),y=.811-i*.212;
      oval('Body',gold,x,y,.5,.064,.068,.064,0,0,GILT,10);
      oval('Body',0x773313,x,y-.022,.5,.071,.01,.071,0,0,GILT,10);
    }
    if(royal)for(let i=0;i<5;i++){
      tube('Body',i%2?gold:0x791f11,[[s*.219,1.073,.032,.056],[s*.39,1.217-i*.057,-.082,.067],[s*(.507-i*.017),1.527-i*.139,-.383,.001]],GILT);
    }
  }
  const geometry=g.finish();
  cache.set(key,geometry);
  return geometry;
}

// A digitigrade gait independent of the biped mixer. The centre of each paw
// moves back at ground speed on its planted half-cycle, then lifts and recovers.
export function guardian(assets,enemy,area){
  const boss=enemy.role==='boss';
  const root=new T.Group(),body=new T.SkinnedMesh(skin(boss,enemy.secret||area.id==='qujiang'||area.id==='hanyuan',area.id==='siege'&&boss),assets.material);
  body.frustumCulled=false;
  root.add(body);
  const bones=joints.map(name=>{const b=new T.Bone();b.name=name;return b});
  const [spine,head,tail]=bones;
  spine.add(head,tail);
  const legs=limbs.map((name,i)=>{
    const [upper,knee,paw]=bones.slice(3+3*i,6+3*i);
    spine.add(upper);upper.add(knee);knee.add(paw);
    return {upper,knee,paw,front:i<2,s:i%2?-1:1};
  });
  body.add(spine);
  // Mesh components are authored directly in each joint's local coordinates.
  const skeleton=new T.Skeleton(bones,bones.map(()=>new T.Matrix4()));
  body.bind(skeleton,new T.Matrix4());
  body.boundingSphere=new T.Sphere(new T.Vector3(0,.88,0),2.7);
  const scale=boss?(area.id==='siege'?1.58:1.41):.85;
  body.scale.setScalar(scale);
  let phase=enemy.id*1.71,age=0,speed=0,death=-1,flinch=0,windup=.6;
  const prev=new T.Vector3();
  function update(state,time,dt,e){
    age+=dt;
    if(death>=0)death+=dt;
    const moved=prev.distanceTo(root.position);
    prev.copy(root.position);
    speed+=((dt&&age>dt?min(5,moved/(dt*scale)):0)-speed)*min(1,dt*12);
    const run=min(1,speed/1.3),fall=min(1,max(0,death)*1.85);
    const coil=state==='telegraph'?min(1,time/windup):0;
    const strike=state==='attack'?sin(Math.PI*min(1,time/.26)):0;
    const heave=cos(age*3.6)*.014;
    const bounce=.029*run*cos(phase*2);
    phase+=dt*speed*tau/.97;
    flinch=max(0,flinch-dt*3);
    spine.position.set(0,bounce+heave-.156*coil-.56*fall,.235*strike-.104*flinch);
    spine.rotation.z=fall*1.32;
    if(death>=0)spine.position.set(.61*fall,-.27*fall,0);
    head.position.set(.031*sin(phase)*run,1.048+bounce+strike*.065+flinch*.104,.685+.1*strike);
    head.rotation.set(.048+.32*coil-.25*strike-.18*flinch,.057*sin(phase)+.04*sin(age),.025*cos(age*2));
    tail.position.set(0,0,0);
    tail.rotation.y=.224*sin(age*3);
    for(const {upper,knee,paw,front,s} of legs){
      const a=phase+(s===1?0:Math.PI)+(front?0:Math.PI+.49);
      const lift=max(0,sin(a))*.165*run;
      const reach=.249*run*cos(a)+(front?.046:-.043)+strike*(front?.21:0);
      const h=.719+spine.position.y-lift;
      const bend=Math.acos(min(1,Math.hypot(reach,h)/.8))*(front?1:-1);
      upper.position.set(s*.228,.834,front?.318:-.494);
      upper.rotation.x=-Math.atan2(reach,h)+bend;
      knee.position.y=paw.position.y=-.4;
      knee.rotation.x=-2*bend;
      paw.rotation.x=-(knee.rotation.x+upper.rotation.x);
    }
  }
  return {root,update,onSpawn(){prev.copy(root.position);update('chase',0,0)},
    onHit(){flinch=1},onTelegraph(t){windup=max(.01,t)},onKill(){death=0},finished:()=>death>.92,
    dispose(){skeleton.dispose();root.removeFromParent()}};
}
