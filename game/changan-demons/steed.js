import * as T from 'three';

// Articulated spirit mount. The rider and horse share a heading and gait phase.
export function steed(root,model){
  const horse=new T.Group(),legs=[],rider=[];
  root.add(horse);
  const shape=new T.IcosahedronGeometry(1,1);
  const fur=new T.MeshStandardMaterial({color:0x292333,roughness:.66});
  const mane=new T.MeshStandardMaterial({color:0x15121d});
  const gold=new T.MeshStandardMaterial({color:0xc79149,metalness:.65});
  const cloth=new T.MeshStandardMaterial({color:0x822638});
  const glow=new T.MeshBasicMaterial({color:0xffb25d});
  function part(parent,mat,x,y,z,w,h,d,angle=0){
    const m=new T.Mesh(shape,mat);
    m.position.set(x,y,z);m.scale.set(w,h,d);m.rotation.x=angle;m.castShadow=true;
    parent.add(m);return m;
  }
  part(horse,fur,0,1.16,0,.39,.47,1.02);
  part(horse,fur,0,1.15,-.61,.41,.5,.5);
  part(horse,cloth,0,1.35,-.07,.43,.31,.57);
  part(horse,gold,0,1.34,-.13,.44,.3,.51);
  part(horse,mane,0,1.58,-.04,.34,.12,.44);
  const neck=new T.Group();horse.add(neck);neck.position.set(0,1.32,.59);
  part(neck,fur,0,.34,.18,.26,.68,.34,.43);
  part(neck,mane,0,.46,.01,.13,.64,.23,.57);
  part(neck,fur,0,.77,.54,.2,.27,.47,.54);
  part(neck,mane,0,.58,.87,.16,.15,.2,.5);
  part(neck,gold,0,.63,.76,.19,.19,.044,.54);
  part(neck,cloth,0,.09,.08,.315,.079,.4,.47);
  const tail=part(horse,mane,0,.97,-1.18,.16,.63,.16,.36);
  for(const side of [-1,1]){
    part(neck,fur,.125*side,1.02,.37,.061,.17,.064,.18);
    part(neck,glow,.193*side,.82,.52,.028,.032,.055);
    const l=side===1?'R':'L';
    rider.push(['UpperLeg','LowerLeg','Foot'].map(name=>model.getObjectByName('J_Bip_'+l+'_'+name)));
    for(const end of [-1,1]){
      const upper=new T.Group(),lower=new T.Group();
      horse.add(upper);upper.add(lower);
      upper.position.set(side*.226,1.19,end*.67);
      lower.position.y=-.6;
      part(upper,fur,0,-.26,0,.153,.43,.17);
      part(lower,fur,0,-.23,0,.078,.33,.083);
      part(lower,gold,0,-.37,0,.089,.054,.09);
      part(lower,mane,0,-.52,.025,.105,.097,.135);
      legs.push({upper,lower,end,side});
    }
  }
  let phase=0;
  return {update(a,hero,dt){
    horse.visible=a.mounted;
    if(!horse.visible)return;
    const run=a.hero.action==='run';
    phase+=dt*(run?13:3);
    const bounce=Math.sin(phase*2)*(run?.072:.013);
    horse.position.copy(hero.position);horse.rotation.y=hero.rotation.y;
    horse.position.y+=bounce;
    hero.position.y+=.72+bounce;
    tail.rotation.x=(run?.98:.42)+.09*Math.sin(phase);
    neck.rotation.x=.08*Math.cos(phase);
    for(const {upper,lower,end,side} of legs){
      const t=phase+side*.49+(end<0?Math.PI:0);
      upper.rotation.x=run?.68*Math.sin(t):.05*side;
      lower.rotation.x=run?end*.72*Math.max(0,Math.cos(t)):0;
    }
    rider.forEach(([thigh,knee,foot],i)=>{
      thigh.rotation.set(-1.08,0,(i?1:-1)*.67);
      knee.rotation.set(1.41,0,0);
      foot.rotation.set(-.33,0,0);
    });
  }};
}
