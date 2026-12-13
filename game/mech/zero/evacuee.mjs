// 共用居民的防災頭盔、反光雨衣和避難包。沿用角色骨架的公分座標，
// 每種顏色只建立一次幾何，每人只在頭與軀幹增加兩個批次，不需逐幀更新。
import * as THREE from 'three';

let hardhat;
const white=0xf7f9ed,green=0x087554,ink=0x223848,tape=0xe7ffb8;
const fabric=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.82});
const lining=new THREE.MeshStandardMaterial({color:0x354457,roughness:.94,normalScale:new THREE.Vector2(.54,.54)});

function sewing(){
  const p=[],rgb=[],ix=[],c=new THREE.Color(),n=24;
  function point(x,y,z){p.push(x,y,z);rgb.push(c.r,c.g,c.b);}
  function band(color,rows,fold=0) {
    c.setHex(color);
    for(let j=0;j<rows.length;j++){
      const [h,w,d,offset=0]=rows[j];
      for(let k=0;k<n;k++){
        const a=k*Math.PI*2/n,r=1+fold*Math.sin(a*8),v=p.length/3;
        point(w*Math.sin(a)*r,h,d*Math.cos(a)*r+offset);
        if(!j)continue;
        const b=k===n-1?v+1-n:v+1;
        ix.push(v-n,b-n,v,v,b-n,b);
      }
    }
  }
  function tab(color,x,y,z,w,h,d,rx=0,rz=0){
    const g=new THREE.BoxGeometry(w,h,d,1,Math.ceil(h/5),1).rotateX(rx).rotateZ(rz).translate(x,y,z);
    const off=p.length/3;
    c.setHex(color);
    for(const k of g.index.array)ix.push(off+k);
    const a=g.attributes.position;
    for(let k=0;k<a.count;k++)point(a.getX(k),a.getY(k),a.getZ(k));
    g.dispose();
  }
  function cross(x,y,z,scale,side) {
    tab(white,x,y,z,scale,scale,.45);
    tab(green,x,y,z+side*.3,scale*.7,scale*.23,.27);
    tab(green,x,y,z+side*.3,scale*.23,scale*.7,.27);
  }
  function finish(){
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));
    g.setAttribute('color',new THREE.Float32BufferAttribute(rgb,3));
    g.setIndex(ix);g.computeVertexNormals();return g;
  }
  return {band,tab,cross,finish,count:()=>p.length/3,ringSize:n};
}

function helmet(){
  const {band,tab,cross,finish}=sewing();
  // 圓頂、防雨簷、反光環帶與安全十字。
  band(white,[[15,10.8,12,3],[16.2,13.6,16,4.2],[17.2,13.6,16,4.2],[17.7,12,13.5,3],[21,11.4,13,3],[25,9.9,11,3],[27.3,7,8.6,3],[28.6,3.2,5,3],[29,.01,.01,3]]);
  band(green,[[18.6,12.1,13.65,3],[20.55,11.8,13.4,3]]);
  tab(white,0,26,3,2.65,6.5,15);
  cross(0,21.45,16.48,7,1);
  return finish();
}

function poncho(color,medic) {
  const {band,tab,cross,finish,count,ringSize}=sewing();
  const dark=new THREE.Color(color).multiplyScalar(.56).getHex();
  band(color,[[-32,23,22.7],[-28,22,21.7],[-18,21,20.9],[-4,23,21],[6,24,21],[12,22,19],[15,12,13]],.025);
  const shell={ringSize,rings:count()/ringSize};
  band(tape,[[-24,22.4,22.1],[-20.7,22.2,21.8]],.025);
  band(ink,[[-32.5,23.35,23],[-31.2,23.3,23]],.025);
  // 披肩獨立於手臂，肩下留空，跑步時肘部可往後擺。
  band(dark,[[1.5,30,23],[5,29,22],[10,26,21],[15.8,18,16],[18,11.8,12]],.019);
  band(white,[[2.2,30.6,23.4],[3.85,30,23.1]],.019);
  band(color,[[12,13,15],[16,15,15.3],[19,13,13],[19.4,10,11]]);
  for(const s of [-1,1]){
    tab(ink,s*10,-10,19,5,25,2.5,-.022,s*.055);
    tab(tape,s*10,-10,20.42,2.8,25,.5,-.022,s*.055);
    tab(ink,s*10,6.8,21.1,5,10,2.3,-.24,s*.055);
    tab(tape,s*10,6.8,22.42,2.8,10,.5,-.24,s*.055);
    tab(ink,s*10,11.8,-8,5,4,17,.34);
    tab(dark,s*9,-15,20.9,10,6.2,2);
    tab(color,s*9,-12.7,21.8,10.2,2,1);
  }
  tab(ink,0,-10,21.4,1.2,23,1);
  cross(-8,-4.3,21.4,8,1);
  // 登山式避難包，外袋上有識別帶，背後也能識別。
  const pack=count();
  band(ink,[[-23,1,1,-22],[-21,14,10,-22],[-17,15,11,-22],[4,15,11,-22],[10,12,9,-22],[12,.2,.2,-22]]);
  band(medic?white:dark,[[-18,10,4,-30],[-16,12,5,-30],[-1,12,5,-30],[1,10,4,-30],[2,.1,.1,-30]]);
  tab(tape,0,-15,-35,19,2,1);
  cross(0,-7,-35.3,11,-1);
  const geometry=finish();geometry.userData.pack=pack;geometry.userData.shell=shell;return geometry;
}

// 原本的戰鬥服連同肩甲、胸甲和腰帶都在同一個蒙皮網格中。只複製一次
// 頂點位置，依原有的骨骼權重在綁定姿勢收掉這些突出物，保留手、臉及靴子。
const patterns=new WeakMap();
function pattern(actor,body) {
  const original=body.geometry;
  if(patterns.has(original))return patterns.get(original);
  const {bones,boneInverses}=body.skeleton;
  const joints=['Hips','Spine','Spine1','Spine2'].map(name=>bones.indexOf(actor.B[name]));
  const jacket=new THREE.BufferGeometry();
  jacket.index=original.index;
  for(const [key,attr]of Object.entries(original.attributes))jacket.setAttribute(key,key==='position'?new THREE.Float32BufferAttribute(new Float32Array(attr.count*3),3):attr);
  const {position,skinIndex,skinWeight}=jacket.attributes;
  const spaces=bones.map((bone,i)=>{
    const to=boneInverses[i].clone().multiply(body.bindMatrix);
    const name=bone.name.replace(/^mixamorig:?/,'');
    // T 字站姿各段骨骼的局部 Y 為長軸，袖子跟手臂旋轉。
    const width=/ForeArm$/.test(name)?.83:/Arm$/.test(name)?.68:/Shoulder$/.test(name)?.56:
      /^Spine/.test(name)?.59:name==='Hips'?.75:/UpLeg$/.test(name)?.89:1;
    return {to,from:to.clone().invert(),width};
  });
  const point=new THREE.Vector3(),out=point.clone(),v=point.clone();
  for(let i=0;i<position.count;i++){
    point.fromBufferAttribute(original.attributes.position,i);out.setScalar(0);
    for(let k=0;k<4;k++){
      const w=skinWeight.getComponent(i,k);if(!w)continue;
      const {to,from,width}=spaces[skinIndex.getComponent(i,k)];
      v.copy(point);
      if(width!==1){
        v.applyMatrix4(to);v.x*=width;v.z*=width;v.applyMatrix4(from);
      }
      out.addScaledVector(v,w);
    }
    // 腋下的混合權重會把硬肩甲拖出背心；同時受肩和胸影響的接縫再向身體內收。
    if(joints.indexOf(skinIndex.getX(i))>=1){
      const chest=spaces[joints[3]];
      const seam=1-skinWeight.getX(i);
      out.applyMatrix4(chest.to);
      out.x*=1-.31*seam;out.z*=1-.19*seam;
      out.applyMatrix4(chest.from);
    }
    position.setXYZ(i,out.x,out.y,out.z);
  }
  const result={jacket,joints,bind:spaces[joints[3]].from,vests:new Map()};
  patterns.set(original,result);return result;
}

// 以現有骨架驅動衣物。下襬隨腰骨折疊，肩線跟胸口，背包則保持剛體。
// 綁定和混合全在初次建立時處理，不做逐幀布料碰撞。
function fitPoncho(cut,color,medic) {
  const g=poncho(color,medic),pos=g.attributes.position;
  const indices=[],weights=[];
  const {joints}=cut;
  const levels=[-33,-24,-12.7,0];
  for(let i=0;i<pos.count;i++){
    const y=pos.getY(i),pack=i>=g.userData.pack;
    let j=0;
    while(j<2&&y>levels[j+1])j++;
    const t=THREE.MathUtils.clamp((y-levels[j])/(levels[j+1]-levels[j]),0,1);
    indices.push(joints[j],joints[j+1],joints[3],0);
    weights.push(pack?0:1-t,pack?0:t,pack?1:0,0);
    const depth=pack?1.8:Math.max(0,-y)*.137;
    pos.setXYZ(i,pos.getX(i)*.861,y,pos.getZ(i)*.824+depth);
  }
  g.setAttribute('skinIndex',new THREE.Uint16BufferAttribute(indices,4));
  g.setAttribute('skinWeight',new THREE.Float32BufferAttribute(weights,4));
  g.applyMatrix4(cut.bind);g.computeVertexNormals();
  return g;
}

export function dressEvacuee(actor,index,medic=false){
  const color=medic?0x13aa99:index?0xff8529:0xf3c62d;
  hardhat??=helmet();
  actor.evacuee=true;
  actor.eye.visible=false;
  if(!lining.normalMap&&actor.kit.normalMap)lining.normalMap=actor.kit.normalMap;
  const body=actor.meshes.find(m=>!/visor/i.test(m.name));
  const cut=pattern(actor,body);
  if(!cut.vests.has(color))cut.vests.set(color,fitPoncho(cut,color,medic));
  body.material=lining;body.geometry=cut.jacket;
  const hat=new THREE.Mesh(hardhat,fabric);
  hat.name='防災安全帽';hat.receiveShadow=true;actor.B.Head.add(hat);
  const vest=new THREE.SkinnedMesh(cut.vests.get(color),fabric);
  vest.name='避難雨衣與背包';vest.receiveShadow=true;vest.frustumCulled=false;
  vest.bind(body.skeleton,body.bindMatrix);body.parent.add(vest);
  for(const name of ['LeftArm','LeftForeArm','RightArm','RightForeArm']) {
    const b=actor.B[name];
    if(!actor.upperPose.some(([bone])=>bone===b))actor.upperPose.push([b,b.quaternion.clone()]);
  }
}
