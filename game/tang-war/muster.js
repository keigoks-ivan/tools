import * as T from 'three';
import { joints, arm, roundShield } from './wardrobe.js';
import { forge, ash } from './forge.js';
import { prepare, body, fit, skinOf, isReady } from './sculpt.js';

// Sculpted soldiers. A man in the ranks is one of these bodies, at three weights, with his weapon
// as a second piece. His moves are written down on his own proportions, hand on the shaft and
// boots on the ground, in the same rows as everybody else's, so one clock drives them all.
export const bodies={
  tang:{spear:['tspear','spear'],guard:['tspear','sabre',true],blade:['tguard','modao'],archer:['tarcher','bow'],rider:['tspear','lance']},
  yan:{spear:['yspear','spear'],guard:['yblade','sabre',true],blade:['yblade','modao'],archer:['yspear','bow'],rider:['yspear','lance']},
  tib:{spear:['tibman','spear'],guard:['tibman','sabre',true],blade:['tibman','modao'],archer:['tibman','bow'],rider:['tibman','lance']},
  folk:{man:['folkm'],woman:['folkw']}
};
const needs={spear:/^(spear|hurt|fall)/,guard:/^(guard|hurt|fall)/,blade:/^(blade|hurt|fall|sweep|cut|slam)/,archer:/^(archer|hurt|fall)/,rider:/^(spear|hurt|fall)/,man:/^(folk(Idle|Run)|hurt|fall)/,woman:/^(folk(Idle|Run)|hurt|fall)/};

export async function call(team){
  const ids=[...new Set(Object.values(bodies[team]).map(x=>x[0]))];
  await prepare(ids);return ids.every(isReady);
}

export function dummy(rig,kind,[id,weapon]){
  const b=body(rig,id,{weapon:weapon==='lance'?'shuo':weapon},0xffffff),{inverses}=fit(rig,id);
  return {...b,rig:{...rig,make:()=>b.model,inverses}};
}

// Townspeople are not fighters: feet under them, arms hanging, one slow breath.
function standing(rig,model){
  const rest=joints.map(n=>{const b=rig.bone(model,n);return [b,b.quaternion.clone()]}),P=new T.Quaternion(),W=new T.Quaternion(),A=new T.Vector3(),B=new T.Vector3();
  const aim=(from,to,x,y,z)=>{const a=rig.bone(model,from);model.updateMatrixWorld(true);a.getWorldPosition(A);rig.bone(model,to).getWorldPosition(B);
    const R=new T.Quaternion().setFromUnitVectors(B.sub(A).normalize(),new T.Vector3(x,y,z).normalize());a.parent.getWorldQuaternion(P);a.getWorldQuaternion(W);a.quaternion.copy(P.invert().multiply(R).multiply(W))};
  return t=>{
    for(const [b,q] of rest)b.quaternion.copy(q);model.position.y=0;const k=Math.sin(t);
    for(const s of ['L','R']){const x=s==='L'?1:-1;aim(s+'_UpperArm',s+'_LowerArm',x*(.20+.012*k),-1,-.02);aim(s+'_LowerArm',s+'_Hand',-x*.10,-1,.34+.02*k);aim(s+'_UpperLeg',s+'_LowerLeg',x*.03,-1,.02);aim(s+'_LowerLeg',s+'_Foot',x*.02,-1,-.04)}
    model.updateMatrixWorld(true);
  };
}

// Same rows as rig.bake(), for this one body. Clips he never uses stay empty.
export function drill(rig,kind,b,list,moves,rows,fps=24){
  const {model,settle}=b,bones=joints.map(n=>rig.bone(model,n)),inverses=b.rig.inverses,width=(joints.length+1)*3,data=new Float32Array(width*4*rows);
  const mixer=new T.AnimationMixer(model),m=new T.Matrix4(),elbow=rig.bone(model,'L_LowerArm'),wrist=rig.bone(model,'L_Hand'),held=new T.Matrix4(),A=new T.Vector3(),B=new T.Vector3(),Q=new T.Quaternion(),one=new T.Vector3(1,1,1),S=new T.Vector3(),flat=new T.Quaternion();
  const calm=kind==='man'||kind==='woman'?standing(rig,model):null;
  const put=(row,j,m)=>{const e=m.elements,o=(row*width+j*3)*4;for(let r=0;r<3;r++)for(let c=0;c<4;c++)data[o+r*4+c]=e[c*4+r]};
  for(const [name,{clip,from=0,to}] of Object.entries(list)){
    if(!needs[kind].test(name))continue;
    if(calm&&name==='folkIdle'){const {start,count}=moves[name];mixer.stopAllAction();for(let i=0;i<=count;i++){calm(i/count*Math.PI*2);bones.forEach((x,j)=>{m.multiplyMatrices(x.matrixWorld,inverses[j]);put(start+i,j,m)})}continue}
    const source=rig.clips.get(clip),end=to??source.duration,{start,count}=moves[name];
    mixer.stopAllAction();const action=mixer.clipAction(source);action.reset().setLoop(T.LoopOnce,1).play();action.clampWhenFinished=true;
    for(let i=0;i<=count;i++){
      model.position.y=0;action.time=from+(end-from)*i/count;action.paused=false;mixer.update(0);model.updateMatrixWorld(true);
      if(name!=='fall'){model.position.y=settle(1/fps,!i);model.updateMatrixWorld(true)}
      bones.forEach((x,j)=>{m.multiplyMatrices(x.matrixWorld,inverses[j]);put(start+i,j,m)});
      // The shield hangs on the forearm but keeps its face to the enemy.
      if(kind==='guard'){
        elbow.getWorldPosition(A);wrist.getWorldPosition(B);A.lerp(B,.6);m.multiplyMatrices(elbow.matrixWorld,rig.inverses[joints.indexOf('L_LowerArm')]).decompose(B,Q,S);
        if(name!=='fall')Q.slerp(flat,.72);A.add(B.set(0,0,.05).applyQuaternion(Q));put(start+i,joints.length,held.compose(A,Q,one));
      }
    }
  }
  model.position.y=0;
  const t=new T.DataTexture(data,width,rows,T.RGBAFormat,T.FloatType);t.minFilter=t.magFilter=T.NearestFilter;t.generateMipmaps=false;t.needsUpdate=true;return t;
}

// Weapon and shield, moved from the old fist to this man's.
export function gear(rig,[id,weapon,round],tang,q,detail){
  if(!weapon)return [];
  const {grip,inverses}=fit(rig,id),out=[],trim=tang?0xc9922f:0x8a8f96,hand=weapon==='bow'?'L':'R';
  const g=forge(joints,detail);arm(g,weapon,{q,trim,tassel:0xffffff,team:1,plain:true,hand});out.push(g.finish());
  if(round){const s=forge(joints,detail);roundShield(s,{q,tang});out.push(s.finish())}
  return out.map((x,i)=>{
    if(i){x.translate(-.57,-1.36,-.06);const k=x.attributes.skinIndex;for(let n=0;n<k.count;n++)k.setX(n,joints.length);return x}
    const j=joints.indexOf(hand+'_Hand');
    x.applyMatrix4(rig.inverses[j]);x.translate(...grip[hand].toArray());
    x.applyMatrix4(inverses[j].clone().invert());return x});
}

const stance=`
  attribute vec4 skinIndex,skinWeight,march;attribute vec3 badge;varying vec3 vTint,vSpot;varying float vHurt;uniform sampler2D bones;
  mat4 boneAt(float b,float f){int x=int(b+.5)*3,y=int(f+.5);return transpose(mat4(texelFetch(bones,ivec2(x,y),0),texelFetch(bones,ivec2(x+1,y),0),texelFetch(bones,ivec2(x+2,y),0),vec4(0.,0.,0.,1.)));}
  mat4 both(float b){return boneAt(b,march.x)*(1.-march.z)+boneAt(b,march.y)*march.z;}
  mat4 stance(){mat4 a=both(skinIndex.x)*skinWeight.x;if(skinWeight.y>.001)a+=both(skinIndex.y)*skinWeight.y;if(skinWeight.z>.001)a+=both(skinIndex.z)*skinWeight.z;if(skinWeight.w>.001)a+=both(skinIndex.w)*skinWeight.w;return a;}
`;
// Black cloth turns into one dark lump from afar, so the Yan ranks get a little blue in the darks. Faces stay.
const dye={yspear:[.020,.034,.062],yblade:[.024,.030,.056]};
export function bodyMaterial(id,bones,far){
  const k=skinOf(id),m=new T.MeshStandardMaterial({map:k.map,roughnessMap:k.roughnessMap,metalnessMap:k.metalnessMap,normalMap:far?null:k.normalMap,metalness:1,roughness:1,side:T.DoubleSide,envMapIntensity:1.15});
  m.onBeforeCompile=s=>{
    s.uniforms.bones={value:bones};s.uniforms.dye={value:new T.Vector3(...(dye[id]||[0,0,0]))};
    s.vertexShader=stance+s.vertexShader
      .replace('#include <beginnormal_vertex>','mat4 stand=stance();vec3 objectNormal=mat3(stand)*normal;')
      .replace('#include <begin_vertex>','vTint=badge;vSpot=position;vHurt=march.w;vec3 transformed=(stand*vec4(position,1.)).xyz;');
    s.fragmentShader='uniform vec3 dye;varying vec3 vTint,vSpot;varying float vHurt;\n'+ash+s.fragmentShader
      .replace('#include <map_fragment>','#include <map_fragment>\nif(vHurt<0.){float n=ash(vSpot*22.)*.8+.1+.1*ash(vSpot*70.)+vHurt*1.05;if(n<0.)discard;burn=smoothstep(.13,0.,n);}diffuseColor.rgb+=dye*(1.-smoothstep(.04,.22,dot(diffuseColor.rgb,vec3(.3,.6,.1))));diffuseColor.rgb*=vTint;')
      .replace('#include <opaque_fragment>',`
        {float rim=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),3.2);outgoingLight+=rim*diffuseColor.rgb*vec3(1.6,1.25,.9)*(.25+.5*max(normal.y,0.));
        outgoingLight+=max(0.,vHurt)*vec3(.34,.12,.03)+burn*vec3(2.4,.62,.10);}
        if(!(dot(outgoingLight,outgoingLight)<1e4))outgoingLight=diffuseColor.rgb;
        #include <opaque_fragment>`);
  };
  m.customProgramCacheKey=()=>'tang-muster';return m;
}
export function bodyShadow(bones){
  const m=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking});
  m.onBeforeCompile=s=>{s.uniforms.bones={value:bones};s.vertexShader=stance.replace('varying vec3 vTint,vSpot;varying float vHurt;','')+s.vertexShader.replace('#include <begin_vertex>','vec3 transformed=(stance()*vec4(position,1.)).xyz;')};
  m.customProgramCacheKey=()=>'tang-muster-shadow';return m;
}
