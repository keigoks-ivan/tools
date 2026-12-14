import * as T from 'three';
import { horseSkin, horseMaterial } from './steed-skin.js';

const {sin,cos,PI,hypot,atan2,acos}=Math;
const {clamp,lerp}=T.MathUtils;
const legs=[];
for(const front of [true,false])for(const side of [-1,1]){
  const key=(side>0?'L':'R')+(front?'Fore':'Hind');
  legs.push({key,front,side,x:side*.181,y:front?1.164:1.232,z:front?.622:-.638,
    upper:front?.55:.58,lower:front?.44:.478,delay:(front?.34:0)+(side>0?.13:0)});
}

// The hoof travels backward at ground speed through stance. The foreleg folds
// forward on recovery while the rear hock folds in the opposite direction.
function stride(leg,phase,run,bounce){
  const {front,side,upper,lower,thigh,knee,hoof,delay}=leg;
  const t=(phase+1-delay)%1,contact=.258;
  const u=Math.max(0,(t-contact)/(1-contact)),arc=sin(PI*u);
  const reach=t<contact?.5-t/contact:-.5*cos(PI*u)-.29*sin(2*PI*u);
  const lift=arc*arc*(front?.398:.344)*(1+.32*sin(2*PI*u));
  const z=lerp(side*(front?.045:-.072),reach+(front?.07:-.07),run);
  const travel=.22*z*run;
  thigh.position.z=leg.z+travel;
  const h=leg.y+bounce-.174-run*lift;
  const d=clamp(hypot(h,z-travel),.21,upper+lower-.0001);
  const angle=-atan2(z-travel,h);
  const fold=(front?-1:1)*acos(clamp((upper*upper+d*d-lower*lower)/(2*upper*d),-1,1));
  thigh.rotation.x=angle+fold;
  knee.rotation.x=-fold-Math.asin(clamp(upper*sin(fold)/lower,-1,1));
  hoof.rotation.x=run*arc*(.36+.74*sin(2*PI*u))-thigh.rotation.x-knee.rotation.x;
}

function saddle(model){
  const joint=n=>model.getObjectByName('J_Bip_'+n);
  const hips=joint('C_Hips'),spine=joint('C_Spine');
  const limbs=['L','R'].map(side=>['UpperLeg','LowerLeg','Foot'].map(n=>joint(side+'_'+n)));
  const joints=[hips,spine,...limbs.flat()];
  const rest=joints.map(()=>new T.Quaternion());
  let seated=false;
  return {
    restore(){
      if(seated)joints.forEach((b,i)=>b.quaternion.copy(rest[i]));
      seated=false;
    },
    pose(hero,bounce,run,beat){
      seated=true;
      joints.forEach((b,i)=>rest[i].copy(b.quaternion));
      // Keep the torso's animated rotation but centre the pelvis on the saddle.
      spine.quaternion.premultiply(hips.quaternion);
      hips.quaternion.identity();
      spine.rotateX(run*(.18+.046*beat));
      const height=model.position.y+hips.position.y*model.scale.y;
      hero.position.y+=1.733-height+bounce+run*(.022+.022*beat);
      limbs.forEach(([thigh,knee,foot],i)=>{
        const angle=.785+.035*beat*run;
        thigh.rotation.set(-angle,0,(i?-1:1)*.84);
        knee.rotation.set(angle+.265,0,(i?1:-1)*.307);
        foot.rotation.set(-.36,0,(i?1:-1)*.22);
      });
    }
  };
}

// A soft contact patch remains readable on unlit plazas and in mobile scenes.
function groundShadow(horse){
  const geometry=new T.PlaneGeometry(1.62,3.16);
  geometry.rotateX(-PI/2);
  const mat=new T.ShaderMaterial({
    transparent:true,depthWrite:false,
    vertexShader:`varying vec2 p;
      void main(){
        p=uv*2.-1.;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`varying vec2 p;
      void main(){
        float fade=max(0.,1.-dot(p,p));
        gl_FragColor=vec4(.018,.009,.024,.46*fade*fade);
      }`
  });
  const shade=new T.Mesh(geometry,mat);
  shade.position.y=.039;
  horse.add(shade);
}

export function steed(root,model,material){
  const names=['body','neck','head','tail',...legs.flatMap(l=>[l.key,l.key+'Knee',l.key+'Hoof']),'tip'];
  const horse=new T.SkinnedMesh(horseSkin(names,legs),horseMaterial(material));
  horse.name='踏風';
  groundShadow(horse);
  horse.castShadow=true;
  horse.boundingSphere=new T.Sphere(new T.Vector3(0,1.21,0),2.55);
  root.add(horse);
  const bones=names.map(name=>{const b=new T.Bone();b.name=name;return b});
  const [body,neck,head,tail]=bones;
  horse.add(body);body.add(neck,tail);neck.add(head);
  neck.position.set(0,1.398,.64);
  head.position.set(0,.692,.398);
  tail.position.set(0,1.425,-.98);
  const tip=bones[bones.length-1];
  tail.add(tip);tip.position.set(0,-.524,-.213);
  const rig=legs.map((l,i)=>{
    const [thigh,knee,hoof]=bones.slice(4+3*i,7+3*i);
    body.add(thigh);thigh.add(knee);knee.add(hoof);
    thigh.position.set(l.x,l.y,l.z);knee.position.y=-l.upper;hoof.position.y=-l.lower;
    return {...l,thigh,knee,hoof};
  });
  horse.bind(new T.Skeleton(bones));
  const rider=saddle(model);
  let phase=0,run=0,age=0;
  horse.visible=false;
  return {restore:rider.restore,update(a,hero,dt){
    if(!a.mounted){horse.visible=false;run=0;return}
    const distance=horse.visible?Math.hypot(hero.position.x-horse.position.x,hero.position.z-horse.position.z):0;
    const moving=a.hero.action==='run'&&distance>.0001;
    horse.visible=true;
    age+=dt;
    run+=((moving?1:0)-run)*(1-Math.exp(-dt*18));
    phase=(phase+(moving?Math.min(distance/3.88,dt*2.55):run*dt*1.7))%1;
    const beat=cos(phase*2*PI+.76);
    const bounce=lerp(.006*sin(age*2.6),.066*beat-.016,run);
    horse.position.copy(hero.position);
    horse.rotation.y=hero.rotation.y;
    body.position.y=bounce;
    neck.rotation.x=.018*sin(age*2.27)+run*(.133-.086*beat);
    head.rotation.x=.028*sin(age*2.27-.9)+run*(-.072+.068*sin(phase*2*PI));
    head.rotation.y=.047*sin(age*1.53)*(1-run);
    tail.rotation.x=.066+.05*sin(age*3.2)+run*(.817+.116*beat);
    tail.rotation.y=.158*sin(age*4);
    tail.rotation.z=.137*sin(age*2.83);
    tip.rotation.x=-.143+run*(-.273+.189*sin(phase*PI*2-.4));
    tip.rotation.z=.22*sin(age*4-.89);
    for(const leg of rig)stride(leg,phase,run,bounce);
    rider.pose(hero,bounce,run,beat);
  }};
}
