import * as T from 'three';
import { joints } from './wardrobe.js';

// 長槍. Nobody filmed these for us, so they are set by hand, spear first: each key says where the
// rear fist is, where the point looks, and where the feet stand. The body is then solved round it.
// Metres and degrees. +z is the enemy, +x his left. az turns the point to his left, el lifts it.
//   p hips [x,y,z] · yaw twist lean side: hips turn, chest turn on top, forward bend, sideways bend
//   l r: foot [x,z,toe yaw, lift, heel] · h rear fist · g how far up the shaft the front hand sits
//   turn: the whole man, spear and all · e how he gets here: in = a blow, out = settling
const D=Math.PI/180;
const stance={t:0,p:[0,-.13,-.02],yaw:-42,twist:-8,lean:6,side:0,l:[.13,.30,8,0,0],r:[-.16,-.30,-62,0,0],h:[-.24,1.00,-.14],az:3,el:7,g:.52,turn:0,up:0,look:0};
const k=(t,o={},e='io')=>({t,e,...o});
const load={p:[0,-.19,-.13],yaw:-62,twist:-16,lean:3,h:[-.25,1.07,-.40],az:2,el:2,g:.60};
const hit={p:[.03,-.25,.20],yaw:8,twist:20,lean:17,h:[-.07,1.20,.50],az:0,el:-2,g:.26,l:[.12,.62,4,0,0],r:[-.17,-.34,-48,0,38]};
const moves={
  // 刺: wind, drive from the back foot, the fist ends past the front knee.
  qiangStab:[.56,[k(0,load),k(.19,hit,'in'),k(.27,{...hit,h:[-.07,1.19,.47]}),k(.56,{},'io')]],
  // 二刺: the back foot comes through and the second thrust goes in over the first.
  qiangStab2:[.56,[k(0,{...load,yaw:-30,h:[-.27,1.18,-.30],el:-5}),k(.19,{...hit,p:[-.02,-.16,.22],yaw:24,twist:26,h:[-.04,1.38,.50],el:-5,r:[-.12,.50,-6,0,0],l:[.15,-.26,38,0,42]},'in'),k(.27,{...hit,p:[-.02,-.16,.22],yaw:24,twist:26,h:[-.04,1.37,.47],el:-5,r:[-.12,.50,-6,0,0],l:[.15,-.26,38,0,42]}),k(.56,{},'io')]],
  // 掃: from far right to far left at the belt, hips leading the arms.
  qiangSweep:[.72,[k(0,{p:[-.06,-.18,-.06],yaw:-58,twist:-34,lean:8,h:[-.30,1.12,-.22],az:-112,el:4,g:.36}),k(.16,{p:[0,-.22,.06],yaw:-14,twist:-4,lean:14,h:[-.18,1.10,.26],az:-50,el:-2,g:.34,l:[.16,.46,20,0,0],r:[-.17,-.30,-50,0,15]},'in'),k(.26,{p:[.05,-.22,.08],yaw:26,twist:20,lean:14,h:[.04,1.10,.36],az:34,el:-2,g:.32,l:[.16,.46,20,0,0],r:[-.17,-.30,-34,0,32]},'line'),k(.40,{p:[.05,-.17,.04],yaw:46,twist:34,lean:8,side:-4,h:[.14,1.18,.28],az:104,el:8,g:.32,l:[.16,.46,20,0,0],r:[-.17,-.30,-30,0,36]},'out'),k(.72,{},'io')]],
  // 回掃: back the other way, higher.
  qiangBack:[.66,[k(0,{p:[.05,-.17,.02],yaw:40,twist:34,lean:6,h:[.12,1.22,.24],az:106,el:10,g:.30}),k(.15,{p:[.02,-.20,.06],yaw:14,twist:8,lean:12,h:[.02,1.24,.36],az:38,el:2,g:.32,l:[.15,.42,14,0,0]},'in'),k(.25,{p:[-.03,-.20,.06],yaw:-30,twist:-14,lean:12,h:[-.22,1.18,.28],az:-46,el:0,g:.34,l:[.15,.42,8,0,0]},'line'),k(.38,{p:[-.05,-.16,.02],yaw:-56,twist:-30,lean:6,h:[-.32,1.14,-.02],az:-108,el:6,g:.38,l:[.15,.42,0,0,0]},'out'),k(.66,{},'io')]],
  // 挑: the point dips to the ground in front of him and rips upward.
  qiangRise:[.74,[k(0,{p:[0,-.30,-.04],yaw:-40,twist:-14,lean:22,h:[-.26,1.06,-.12],az:6,el:-30,g:.46,l:[.14,.36,8,0,0]}),k(.10,{p:[0,-.33,.04],yaw:-32,twist:-8,lean:25,h:[-.20,.98,.10],az:4,el:-28,g:.42,l:[.14,.42,8,0,0]}),k(.26,{p:[.03,-.07,.12],yaw:6,twist:10,lean:-5,h:[-.08,1.22,.36],az:0,el:38,g:.30,l:[.14,.42,8,0,0],r:[-.17,-.28,-40,0,42]},'in'),k(.38,{p:[.03,-.04,.08],yaw:8,twist:8,lean:-12,h:[-.10,1.34,.26],az:0,el:66,g:.30,l:[.14,.42,8,0,0],r:[-.17,-.28,-40,0,46],look:-14},'out'),k(.74,{},'io')]],
  // 連刺: five quick ones, high, low, high, and a long last one.
  qiangFlurry:[1.02,[k(0,load),...[[.13,1.28,-3,5],[.27,1.02,-10,-6],[.41,1.36,2,4],[.55,1.14,-6,-4]].flatMap(([t,y,el,az],i)=>[k(t,{...hit,p:[.02,-.20,.13+.01*i],yaw:-8,twist:18,lean:13,h:[-.11,y,.42],el,az,g:.28,l:[.12,.52,4,0,0]},'in'),k(t+.07,{...load,p:[0,-.20,.02],yaw:-40,twist:-8,lean:9,h:[-.23,1.12,-.12],g:.52,l:[.12,.52,4,0,0]},'out')]),k(.74,{...hit,p:[.03,-.29,.30],lean:21,h:[-.05,1.14,.60],g:.24,l:[.12,.76,4,0,0],r:[-.17,-.34,-46,0,46]},'in'),k(.82,{...hit,p:[.03,-.29,.29],lean:21,h:[-.05,1.14,.58],g:.24,l:[.12,.76,4,0,0],r:[-.17,-.34,-46,0,46]}),k(1.02,{},'io')]],
  // 大迴旋: spear level, the man is the axle. Two turns.
  qiangSpin:[1.02,[k(0,{p:[-.04,-.22,0],yaw:-50,twist:-34,lean:8,h:[-.28,1.14,-.14],az:-100,el:2,g:.34}),k(.14,{p:[0,-.20,0],yaw:-8,twist:-6,lean:10,h:[-.16,1.16,.30],az:-40,el:0,g:.34,turn:50,l:[.17,.16,24,0,0],r:[-.17,-.16,-30,0,30]},'in'),k(.80,{p:[0,-.15,0],yaw:14,twist:18,lean:8,h:[.02,1.20,.34],az:34,el:2,g:.34,turn:650,l:[.17,.16,24,0,0],r:[-.17,-.16,-30,0,30]},'line'),k(.90,{p:[.03,-.17,.02],yaw:34,twist:26,lean:7,h:[.10,1.20,.28],az:80,el:6,g:.34,turn:720,l:[.17,.30,20,0,0],r:[-.17,-.24,-36,0,30]},'out'),k(1.02,{turn:720},'io')]],
  // 劈: up on the toes, then the whole shaft comes down flat.
  qiangSlam:[1.16,[k(0,{p:[0,-.22,-.04],lean:10,h:[-.22,1.10,-.02],el:34}),k(.24,{p:[0,.02,0],yaw:-18,twist:-8,lean:-13,h:[-.16,1.66,-.04],az:0,el:104,g:.34,look:-12,l:[.14,.22,10,.02,36],r:[-.15,-.22,-40,.02,40]},'out'),k(.44,{p:[0,.06,.06],yaw:-14,twist:-6,lean:-17,h:[-.14,1.74,-.06],az:0,el:122,g:.34,look:-12,l:[.14,.30,10,.14,20],r:[-.15,-.16,-30,.10,46]},'io'),k(.58,{p:[0,-.37,.18],yaw:2,twist:6,lean:37,h:[-.08,.82,.48],az:0,el:-12,g:.34,look:-16,l:[.16,.56,8,0,0],r:[-.17,-.26,-40,0,40]},'in'),k(.80,{p:[0,-.35,.16],yaw:2,twist:6,lean:35,h:[-.08,.83,.46],az:0,el:-11,g:.34,look:-16,l:[.16,.56,8,0,0],r:[-.17,-.26,-40,0,40]},'out'),k(1.16,{},'io')]],
  // 突: a long low lunge that carries through a line of men.
  qiangLunge:[.86,[k(0,{...load,p:[-.02,-.27,-.18],lean:11,h:[-.27,1.02,-.44]}),k(.14,{...load,p:[-.02,-.30,-.20],lean:13,h:[-.27,.98,-.47]}),k(.32,{...hit,p:[.03,-.35,.34],yaw:14,twist:24,lean:27,h:[-.04,1.10,.66],g:.24,l:[.12,.80,4,0,0],r:[-.15,-.42,-38,0,52]},'in'),k(.56,{...hit,p:[.03,-.35,.34],yaw:14,twist:24,lean:26,h:[-.04,1.10,.64],g:.24,l:[.12,.80,4,0,0],r:[-.15,-.42,-38,0,52]},'line'),k(.86,{},'io')]],
  // 天降: driven straight down from the air.
  qiangPlunge:[.72,[k(0,{p:[0,.02,-.04],yaw:-20,twist:-6,lean:-8,h:[-.10,1.64,.06],az:0,el:-58,g:-.34,look:14,l:[.14,.16,10,.22,40],r:[-.14,-.20,-20,.34,50]}),k(.22,{p:[0,-.30,.06],yaw:-6,twist:4,lean:30,h:[-.04,1.06,.40],az:0,el:-66,g:-.30,look:6,l:[.17,.34,10,0,0],r:[-.17,-.26,-38,0,44]},'in'),k(.42,{p:[0,-.30,.06],yaw:-6,twist:4,lean:29,h:[-.04,1.07,.40],az:0,el:-66,g:-.30,look:0,l:[.17,.34,10,0,0],r:[-.17,-.26,-38,0,44]},'line'),k(.72,{},'io')]],
  // 起手: one turn of the spear over his head, then the butt strikes the ground.
  qiangRoar:[1.30,[k(0,{el:24}),k(.24,{p:[0,-.04,0],yaw:-8,twist:0,lean:-4,h:[-.04,1.78,.12],az:-60,el:2,g:.30,l:[.16,.14,14,0,0],r:[-.18,-.12,-30,0,0],look:-8},'io'),k(.66,{p:[0,-.03,0],yaw:6,twist:4,lean:-6,h:[-.02,1.80,.12],az:-420,el:2,g:.30,l:[.16,.14,14,0,0],r:[-.18,-.12,-30,0,0],look:-10},'line'),k(.82,{p:[0,-.06,0],yaw:-4,twist:0,lean:2,h:[-.36,1.02,.16],az:-384,el:86,g:null,l:[.20,.10,20,0,0],r:[-.20,-.10,-32,0,0]},'in'),k(1.30,{p:[0,-.05,0],yaw:-4,twist:0,lean:-3,h:[-.36,1.03,.16],az:-384,el:86,g:null,l:[.20,.10,20,0,0],r:[-.20,-.10,-32,0,0],look:-6},'out')]]
};
export const spearLands={qiangStab:.18,qiangStab2:.18,qiangSweep:.21,qiangBack:.20,qiangRise:.23,qiangFlurry:.13,qiangSpin:.22,qiangSlam:.57,qiangLunge:.31,qiangPlunge:.21};

// 擋. Each kind of weapon has its own way to stand behind it. off: what the left hand holds, if it holds
// its own. Three clips a weapon: Guard (held), Block (a blow lands on it), Parry (he throws it back).
const guards={
  qiang:{p:[0,-.19,-.07],yaw:-30,twist:2,lean:7,h:[-.27,1.00,.30],az:74,el:30,g:.55,l:[.16,.30,12,0,0],r:[-.17,-.32,-58,0,0]},
  mo:{p:[0,-.19,-.07],yaw:-30,twist:2,lean:7,h:[-.25,1.02,.31],az:70,el:38,g:.34,l:[.16,.30,12,0,0],r:[-.17,-.32,-58,0,0]},
  dao:{p:[0,-.18,-.06],yaw:-24,twist:4,lean:6,h:[-.20,1.10,.36],az:72,el:34,g:.46,l:[.16,.28,12,0,0],r:[-.17,-.30,-58,0,0]},
  shuang:{p:[0,-.20,-.05],yaw:-8,twist:2,lean:9,h:[-.15,1.10,.36],az:44,el:50,l:[.17,.22,14,0,0],r:[-.18,-.24,-46,0,0],off:{h:[.15,1.10,.40],az:-44,el:50}},
  gong:{p:[0,-.18,-.07],yaw:-22,twist:0,lean:6,h:[-.17,1.08,.30],az:60,el:30,l:[.16,.28,12,0,0],r:[-.17,-.30,-58,0,0],off:{h:[.10,1.16,.42],az:-62,el:58}}
};

const ease={io:u=>u*u*(3-2*u),in:u=>.25*u+.75*u*u*u,out:u=>1-(1-u)**3,line:u=>u};
const mix=(a,b,u)=>Array.isArray(a)?a.map((v,i)=>v+(b[i]-v)*u):a+(b-a)*u;
function poseAt(keys,t){
  let i=0;while(i<keys.length-2&&t>keys[i+1].t)i++;
  const a={...stance,...keys[i]},b={...stance,...(keys[i+1]||keys[i])},u=ease[b.e||'io'](Math.min(1,Math.max(0,(t-a.t)/Math.max(1e-6,b.t-a.t)))),o={};
  for(const n in stance)if(n!=='t'&&n!=='g')o[n]=mix(a[n],b[n],u);
  // g null: the front hand has let go. hold fades so the arm does not jump.
  o.g=a.g==null?b.g??.34:b.g==null?a.g:mix(a.g,b.g,u);o.hold=mix(a.g==null?0:1,b.g==null?0:1,u);
  return o;
}

const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),Qy=a=>new T.Quaternion().setFromAxisAngle(V(0,1,0),a);
export function poseWriter(rig,rest=rig.make()){
  rest.updateMatrixWorld(true);
  const P={},Q={},up={};
  for(const n of joints){const b=rig.bone(rest,n);P[n]=b.getWorldPosition(V());Q[n]=b.getWorldQuaternion(new T.Quaternion());up[n]=b.parent.name.replace('J_Bip_','')}
  const rootQ=rig.bone(rest,'C_Hips').parent.getWorldQuaternion(new T.Quaternion()),rootM=rig.bone(rest,'C_Hips').parent.matrixWorld.clone().invert();
  const span=(a,b)=>P[a].distanceTo(P[b]),arm=[span('L_UpperArm','L_LowerArm'),span('L_LowerArm','L_Hand')],leg=[span('L_UpperLeg','L_LowerLeg'),span('L_LowerLeg','L_Foot')];
  const knuckle=.045,low=.012,ahead=.0; // the shaft sits this far down the fingers
  // two bones from a to c, bending toward the pole
  function bend(a,c,[m,n],pole){
    const d=c.clone().sub(a),L=Math.min(d.length(),(m+n)*.995);d.normalize();c=a.clone().addScaledVector(d,L);
    const x=(m*m-n*n+L*L)/(2*L),h=Math.sqrt(Math.max(0,m*m-x*x)),s=pole.clone().addScaledVector(d,-pole.dot(d)).normalize();
    return [a.clone().addScaledVector(d,x).addScaledVector(s,h),c];
  }
  // turn that takes rest direction u (with side v) to direction d (with side s)
  const basis=(u,v)=>{const x=u.clone().normalize(),z=v.clone().addScaledVector(x,-v.dot(x)).normalize(),y=z.clone().cross(x);return new T.Matrix4().makeBasis(x,y,z)};
  const face=(u,v,d,s)=>new T.Quaternion().setFromRotationMatrix(basis(d,s).multiply(basis(u,v).transpose()));
  function solve(o,legs,hipsFrom){
    const W={},X={};// world turn and place of each joint
    const root=Qy(o.turn*D),put=(n,q)=>{const p=up[n];W[n]=q;X[n]=X[p].clone().add(P[n].clone().sub(P[p]).applyQuaternion(W[p]))};
    const lean=(y,l,s)=>root.clone().multiply(Qy(y*D)).multiply(new T.Quaternion().setFromEuler(new T.Euler(l*D,0,s*D)));
    // Bend happens toward the enemy, whichever way the hips face.
    const tip=(y,l,s)=>root.clone().multiply(new T.Quaternion().setFromEuler(new T.Euler(l*D,0,s*D))).multiply(Qy(y*D));
    if(hipsFrom){W.C_Hips=hipsFrom.q;X.C_Hips=hipsFrom.p}
    else{W.C_Hips=tip(o.yaw,o.lean*.28,o.side*.3);X.C_Hips=V(o.p[0],P.C_Hips.y+o.p[1]+o.up,o.p[2]).applyQuaternion(root)}
    put('C_Spine',tip(o.yaw+o.twist*.25,o.lean*.5,o.side*.5));put('C_Chest',tip(o.yaw+o.twist*.6,o.lean*.8,o.side*.8));
    put('C_UpperChest',tip(o.yaw+o.twist,o.lean,o.side));
    put('C_Neck',tip((o.yaw+o.twist)*.45,o.lean*.5+o.look*.4,o.side*.4));put('C_Head',tip((o.yaw+o.twist)*.08,o.lean*.14+o.look,0));
    const d=V(Math.sin(o.az*D)*Math.cos(o.el*D),Math.sin(o.el*D),Math.cos(o.az*D)*Math.cos(o.el*D)).applyQuaternion(root);
    const R=V(...o.h);R.y+=o.up;R.applyQuaternion(root);const L=R.clone().addScaledVector(d,o.g);
    const aim=(az,el)=>V(Math.sin(az*D)*Math.cos(el*D),Math.sin(el*D),Math.cos(az*D)*Math.cos(el*D)).applyQuaternion(root);
    let dl=d;if(o.off){L.set(...o.off.h);L.y+=o.up;L.applyQuaternion(root);dl=aim(o.off.az,o.off.el)}
    if(o.sway)for(const v of [R,L])v.add(o.sway);
    const rest_=tip(o.yaw+o.twist,o.lean,o.side),free=V(.24,-.50,.10).applyQuaternion(rest_).add(X.C_UpperChest);L.lerp(free,1-o.hold);
    for(const [S,s,G] of [['L',1,L],['R',-1,R]]){
      const chest=W.C_UpperChest,n=x=>S+'_'+x;
      // The collar bone gives a little toward the fist.
      put(n('Shoulder'),chest.clone());let a=X[n('Shoulder')].clone().add(P[n('UpperArm')].clone().sub(P[n('Shoulder')]).applyQuaternion(chest));
      const was=P[n('UpperArm')].clone().sub(P[n('Shoulder')]).applyQuaternion(chest).normalize(),go=G.clone().sub(X[n('Shoulder')]).normalize(),give=new T.Quaternion().setFromUnitVectors(was,go);
      const far=T.MathUtils.smoothstep(G.distanceTo(a),.30,.56);W[n('Shoulder')]=new T.Quaternion().slerp(give,.10+.24*far).multiply(chest);
      a=X[n('Shoulder')].clone().add(P[n('UpperArm')].clone().sub(P[n('Shoulder')]).applyQuaternion(W[n('Shoulder')]));X[n('UpperArm')]=a;
      const pole=(o.poles?V(s*.38,-.34,-.9):S==='R'?V(-.75,-.62,-.55):V(.62,-1,-.10)).applyQuaternion(root.clone().multiply(Qy((o.yaw+o.twist)*.5*D)));
      // Fist, then wrist: the fingers close across the shaft, thumb toward the point.
      const fingers0=V(s,0,0),thumb0=V(0,0,1),free=o.hold<1&&S==='L';let wrist=G.clone(),q;
      for(let k_=0;k_<4;k_++){
        const [e,c]=bend(a,wrist,arm,pole),f=c.clone().sub(e).normalize();
        const grip=face(thumb0,fingers0,S==='L'?dl:d,f);
        // A hand lies slantwise on a pole; past that the wrist gives up and the forearm wins.
        q=free?grip.slerp(new T.Quaternion().setFromUnitVectors(fingers0,f),1-o.hold):grip;
        wrist=G.clone().sub(V(s*knuckle,-low,ahead).applyQuaternion(q));
        if(k_===3){X[n('LowerArm')]=e;X[n('Hand')]=c;
          const hinge=e.clone().sub(a).cross(c.clone().sub(e)),side=hinge.lengthSq()>1e-8?hinge.normalize():pole.clone().cross(f).normalize(),side0=V(0,s,0);
          // Elbow folds toward the pole: rest elbows fold forward (+z), about the y axis.
          W[n('UpperArm')]=face(fingers0,side0.clone().negate(),e.clone().sub(a).normalize(),side);
          const fore=face(fingers0,side0.clone().negate(),f,side);
          // Half of the hand's roll belongs to the forearm.
          const rel=fore.clone().invert().multiply(q),tw=2*Math.atan2(rel.x,rel.w),roll=Math.atan2(Math.sin(tw),Math.cos(tw))*.55;
          W[n('LowerArm')]=fore.multiply(new T.Quaternion().setFromAxisAngle(V(1,0,0),roll));W[n('Hand')]=q;
        }
      }
      if(legs)continue;
      const F=o[S.toLowerCase()],hip=X.C_Hips.clone().add(P[n('UpperLeg')].clone().sub(P.C_Hips).applyQuaternion(W.C_Hips)),toe=Qy(F[2]*D);
      const pitch=new T.Quaternion().setFromAxisAngle(V(1,0,0),F[4]*D),foot=root.clone().multiply(toe).multiply(pitch);
      // Heel lifts about the ball of the foot, which stays where it was put.
      const ball=V(F[0],P[n('ToeBase')].y+F[3]+o.up,F[1]).applyQuaternion(root).add(V(0,0,.0)),ankle=ball.clone().add(P[n('Foot')].clone().sub(P[n('ToeBase')]).applyQuaternion(foot)).add(V(0,0,.11).applyQuaternion(root.clone().multiply(toe)));
      if(o.ankles){
        // BVH gives the ankle position, not the pivot at the ball of the foot.
        const sole=P[n('ToeBase')].clone().sub(P[n('Foot')]).applyQuaternion(foot);
        const y=Math.max(P[n('Foot')].y+F[3],P[n('ToeBase')].y-sole.y);
        ankle.set(F[0],y,F[1]);
      }
      const knee=V(s*.16,0,1).applyQuaternion(root.clone().multiply(Qy((F[2]*.75+o.yaw*.10)*D))),[e,c]=bend(hip,ankle,leg,knee);
      const ax=root.clone().multiply(Qy(F[2]*D));const dn=V(0,-1,0),fw=V(0,0,1);
      // A folded shin can point straight back. Use the knee hinge as the
      // secondary axis then, so projecting forward cannot flip the calf.
      const hinge=o.ankles?knee.clone().cross(c.clone().sub(hip)).normalize():null;
      const leg_=(u0,dv)=>hinge?face(u0,V(1,0,0),dv,hinge):face(u0,fw,dv,knee);
      W[n('UpperLeg')]=leg_(P[n('LowerLeg')].clone().sub(P[n('UpperLeg')]).normalize(),e.clone().sub(hip).normalize());
      W[n('LowerLeg')]=leg_(P[n('Foot')].clone().sub(P[n('LowerLeg')]).normalize(),c.clone().sub(e).normalize());
      W[n('Foot')]=foot;W[n('ToeBase')]=ax;X[n('Foot')]=c;
    }
    return {W,X};
  }
  function write(name,duration,at,legs){
    const count=Math.ceil(duration*(at.fps||60)),times=[],val={pos:[]};for(const n of joints)val[n]=[];
    const clip=legs&&rig.clips.get(legs),sampler={};
    if(clip)for(const t of clip.tracks)sampler[t.name]=t.createInterpolant();
    const legBones=['L_UpperLeg','L_LowerLeg','L_Foot','L_ToeBase','R_UpperLeg','R_LowerLeg','R_Foot','R_ToeBase'],J=n=>'J_Bip_'+n;
    for(let i=0;i<=count;i++){
      const t=i/count*duration;times.push(t);let from=null;const o=at(t);
      if(clip){const s=t/duration*clip.duration,q=new T.Quaternion().fromArray(sampler[J('C_Hips')+'.quaternion'].evaluate(s)),p=V().fromArray(sampler[J('C_Hips')+'.position'].evaluate(s));
        val.pos.push(p.x,p.y,p.z);from={p:p.applyMatrix4(rootM.clone().invert()),q:rootQ.clone().multiply(q).multiply(Q.C_Hips.clone().invert())}}
      const {W,X}=solve(o,!!clip,from);
      if(!clip){const p=X.C_Hips.clone().applyMatrix4(rootM);val.pos.push(p.x,p.y,p.z)}
      for(const n of joints){
        if(clip&&legBones.includes(n)){val[n].push(...sampler[J(n)+'.quaternion'].evaluate(t/duration*clip.duration));continue}
        const w=W[n].clone().multiply(Q[n]),parent=n==='C_Hips'?rootQ:W[up[n]].clone().multiply(Q[up[n]]),q=parent.clone().invert().multiply(w),v=val[n],m=v.length;
        if(m&&v[m-4]*q.x+v[m-3]*q.y+v[m-2]*q.z+v[m-1]*q.w<0)q.set(-q.x,-q.y,-q.z,-q.w);v.push(q.x,q.y,q.z,q.w);
      }
    }
    return new T.AnimationClip(name,duration,[new T.VectorKeyframeTrack(J('C_Hips')+'.position',times,val.pos),...joints.map(n=>new T.QuaternionKeyframeTrack(J(n)+'.quaternion',times,val[n]))]);
  }
  return write;
}
export function spearClips(rig){
  const write=poseWriter(rig),out=[];
  for(const [name,[duration,keys]] of Object.entries(moves))out.push(write(name,duration,t=>poseAt(keys,t)));
  // Standing: he breathes, and the point hunts a little.
  out.push(write('qiangIdle',2.8,t=>{const a=t/2.8*Math.PI*2,s=Math.sin(a);return {...stance,hold:1,p:[.008*Math.sin(a),-.13+.010*s,-.02],lean:6+1.2*s,h:[-.24,1.00+.012*s,-.14+.006*s],el:7+1.1*Math.sin(a+.8),az:3+1.4*Math.sin(a+2)}}));
  // Running: the legs are the filmed ones, the spear rides level at the hip.
  const run=rig.clips.get('run');
  out.push(write('qiangRun',run.duration,t=>{const a=t/run.duration*Math.PI*2,s=Math.sin(a),c=Math.sin(a*2);return {...stance,hold:1,yaw:-18+6*s,twist:-6,lean:17,h:[-.27,1.04+.018*c,-.10+.03*s],el:9+2*c,az:6+3*s,g:.46,look:2}},'run'));
  for(const [name,g] of Object.entries(guards)){
    // back: driven in and down by the blow. out: the whole body opens and the weapon swings wide.
    const at=(back,open,s=0)=>{const v={...stance,...g,hold:1,p:[g.p[0],g.p[1]-.05*back+.03*open+.008*s,g.p[2]-.11*back+.13*open],lean:g.lean-9*back+8*open,yaw:g.yaw+26*open,twist:g.twist-6*back+22*open,
        h:[g.h[0]+.06*open,g.h[1]+.02*back+.14*open+.010*s,g.h[2]-.12*back+.10*open],az:g.az+10*back-(g.off?0:34)*open+1.5*s,el:g.el+9*back+16*open};
      if(g.off)v.off={h:[g.off.h[0]+.16*open,g.off.h[1]+.02*back+.12*open+.010*s,g.off.h[2]-.12*back],az:g.off.az-26*open,el:g.off.el+9*back};
      if(g.off)v.h[0]-=.20*open,v.az-=70*open;return v};
    out.push(write(name+'Guard',2,t=>at(0,0,Math.sin(t*Math.PI))));
    out.push(write(name+'Block',.30,t=>at(t<.05?t/.05:Math.max(0,1-(t-.05)/.25)**1.6,0)));
    out.push(write(name+'Parry',.46,t=>{const k=t<.04?.6*t/.04:t<.12?.6*(1-(t-.04)/.08):0,o=t<.05?0:t<.15?1-(1-(t-.05)/.10)**2:t<.25?1:Math.max(0,1-(t-.25)/.21);return at(k,o*o*(3-2*o))}));
  }
  return out;
}
