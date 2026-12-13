// 共用居民的防災頭盔、反光雨衣和避難包。沿用角色骨架的公分座標，
// 每種顏色只建立一次幾何，每人只在頭與胸增加兩個批次，不需逐幀更新。
import * as THREE from 'three';

const gear=new Map();
const white=0xf7f9ed,green=0x087554,ink=0x223848,tape=0xe7ffb8;
const fabric=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.82});
const lining=new THREE.MeshStandardMaterial({color:0x354457,roughness:.94,normalScale:new THREE.Vector2(.54,.54)});

function sewing(){
  const p=[],rgb=[],ix=[],c=new THREE.Color();
  function point(x,y,z){p.push(x,y,z);rgb.push(c.r,c.g,c.b);}
  function band(color,rows,fold=0) {
    const n=24;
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
    const g=new THREE.BoxGeometry(w,h,d).rotateX(rx).rotateZ(rz).translate(x,y,z);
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
  return {band,tab,cross,finish};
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
  const {band,tab,cross,finish}=sewing();
  const dark=new THREE.Color(color).multiplyScalar(.56).getHex();
  band(color,[[-32,23,22.7],[-28,22,21.7],[-18,21,20.9],[-4,23,21],[6,24,21],[12,22,19],[15,12,13]],.025);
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
    tab(ink,s*10,11,-8,5,8,17,.48);
    tab(dark,s*9,-15,20.9,10,6.2,2);
    tab(color,s*9,-12.7,21.8,10.2,2,1);
  }
  tab(ink,0,-10,21.4,1.2,23,1);
  cross(-8,-4.3,21.4,8,1);
  // 登山式避難包，外袋上有識別帶，背後也能識別。
  band(ink,[[-23,1,1,-22],[-21,14,10,-22],[-17,15,11,-22],[4,15,11,-22],[10,12,9,-22],[12,.2,.2,-22]]);
  band(medic?white:dark,[[-18,10,4,-30],[-16,12,5,-30],[-1,12,5,-30],[1,10,4,-30],[2,.1,.1,-30]]);
  tab(tape,0,-15,-35,19,2,1);
  cross(0,-7,-35.3,11,-1);
  return finish();
}

export function dressEvacuee(actor,index,medic=false){
  const color=medic?0x13aa99:index?0xff8529:0xf3c62d;
  if(!gear.has('helmet'))gear.set('helmet',helmet());
  if(!gear.has(color))gear.set(color,poncho(color,medic));
  actor.eye.visible=false;
  if(!lining.normalMap&&actor.kit.normalMap)lining.normalMap=actor.kit.normalMap;
  for(const mesh of actor.meshes)if(!/visor/i.test(mesh.name))mesh.material=lining;
  for(const [joint,key]of [['Head','helmet'],['Spine2',color]]){
    const part=new THREE.Mesh(gear.get(key),fabric);
    part.name=joint==='Head'?'防災安全帽':'避難雨衣與背包';
    part.receiveShadow=true;actor.B[joint].add(part);
  }
}
