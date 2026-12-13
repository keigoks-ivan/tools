import * as THREE from 'three';
import { grimeShader } from '../zero/kit.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// 機甲戰段才建立該章的港區輪廓。整批使用頂點色，燈帶不加光源。
const steel=[.16,.24,.27], zinc=[.52,.61,.63], rust=[.52,.145,.047], night=[.046,.067,.08];
const ivory=[.71,.74,.68], safety=[.96,.48,.064], work=[2.4,2.5,2.2], red=[4.6,.19,.06];
// 港區掃描鋼板與粗糙度圖已由步兵場景載入。機甲近看時保留原始凹凸，
// 用實際材長換算貼圖，避免跨越車道的樑柱把一格紋理拉長數十倍。
function portSteel(scene) {
  const source=scene.getObjectByName('lvl-metal')?.material;
  const m=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.81,metalness:.19,
    map:source?.map||null,normalMap:source?.normalMap||null,roughnessMap:source?.roughnessMap||null});
  m.normalScale.setScalar(.42);
  m.onBeforeCompile=sh=>{
    grimeShader(sh,m);
    sh.vertexShader=sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 seam; varying vec2 vEdge;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvEdge=seam;');
    sh.fragmentShader=sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vEdge;')
      .replace('#include <map_fragment>', `#include <map_fragment>
        // 邊緣拋光與接縫積灰隨視距收斂。板面保留塗裝顏色。
        vec2 width=max(fwidth(vEdge),vec2(.0001));
        vec2 border=min(vEdge,1.-vEdge)/width;
        float edge=1.-smoothstep(.0,1.22,min(border.x,border.y));
        edge*=1.-smoothstep(.18,.72,max(width.x,width.y));
        float steelLight=step(1.9,max(vColor.r,vColor.b));
        diffuseColor.rgb=mix(diffuseColor.rgb,vColor.rgb,.65);
        diffuseColor.rgb+=vec3(.085,.082,.078)*edge;
        float stain=1.-smoothstep(.15,3.1,vGW.y);
        diffuseColor.rgb*=1.-stain*.36;`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        roughnessFactor=clamp(roughnessFactor+.09-.19*edge,.25,.91);`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        totalEmissiveRadiance+=steelLight*vColor.rgb*.91;`);
  };
  m.customProgramCacheKey=()=> 'lastline-steel-v1';
  return m;
}

function batch() {
  const parts=[];
  const part=(geometry,tint)=>{
    const g=geometry.index?geometry.toNonIndexed():geometry;
    if(g!==geometry)geometry.dispose();
    const color=new Float32Array(g.attributes.position.count*3);
    const {position:pos,normal,uv}=g.attributes;
    g.setAttribute('seam',uv.clone());
    for(let i=0;i<pos.count;i++){
      const nx=Math.abs(normal.getX(i)),ny=Math.abs(normal.getY(i)),nz=Math.abs(normal.getZ(i));
      const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i);
      uv.setXY(i,(nx>nz&&nx>ny?z:x)*.23,(ny>nx&&ny>nz?z:y)*.23);
      const shade=(.64+.36*Math.min(1,Math.max(0,y/5)))*(1+.14*Math.min(0,normal.getY(i)));
      for(let j=0;j<3;j++)color[i*3+j]=tint[j]*shade;
    }
    g.setAttribute('color',new THREE.BufferAttribute(color,3));parts.push(g);
  };
  const box=(x,y,z,w,h,d,tint)=>part(new THREE.BoxGeometry(w,h,d).translate(x,y,z),tint);
  const pipe=(x,y,z,r,h,tint)=>part(new THREE.CylinderGeometry(r,r,h,10).translate(x,y,z),tint);
  const plate=(x,y,z,w,d,tint)=>part(new THREE.PlaneGeometry(w,d).rotateX(-Math.PI/2).translate(x,y,z),tint);
  const bar=(a,b,w,tint,depth=w)=>{
    const v=new THREE.Vector3(...a),u=new THREE.Vector3(...b).sub(v);
    const g=new THREE.BoxGeometry(w,u.length(),depth);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),u.clone().normalize()));
    g.translate(...v.addScaledVector(u,.5).toArray());part(g,tint);
  };
  return {box,pipe,bar,plate,mesh(material){
    const geo=mergeGeometries(parts);
    for(const g of parts)g.dispose();
    const m=new THREE.Mesh(geo,material);m.castShadow=m.receiveShadow=true;return m;
  }};
}

// 封鎖線的背光吊車、廣播天線、變電場及堤頂救援月台各自只需一個靜態批次。
export function buildHarborSector(scene,world,config) {
  const material=portSteel(scene);
  const {box,pipe,bar,plate,mesh}=batch();
  const footing=(x,z,w,d,h)=>world.addCollider({x0:x-w/2,x1:x+w/2,z0:z-d/2,z1:z+d/2,top:h});
  const lamp=(x,y,z)=>{
    pipe(x,y/2,z,.21,y,steel);
    box(x,y,z,4,.82,.68,steel);
    for(const dx of [-1.3,0,1.3])box(x+dx,y-.18,z,1.08,.46,.76,work);
  };
  // 油封、分道線與反光輪廓，近地視角也能從未完成路段看見出口方向。
  const lane=(a,b,z)=>{
    for (const side of [-1,1]) {
      plate((a+b)/2,.049,z+side*10.7,b-a,.27,safety);
      for(let x=a+7;x<b;x+=26){
        plate(x,.051,z+side*8.9,3,.28,ivory);
        plate(x,.053,z+side*9.5,.25,1.5,ivory);
      }
    }
  };
  if(config.chapter===4) {
    lane(185,589,-120);lane(371,583,120);
    for(const x of [244,307,448,501]){
      for(const z of [-144,-96]){
        for(const side of [-1,1]){
          bar([x+side*5,0,z],[x+side*2,33,z],1.15,rust);
          box(x+side*5,1,z,3,2,4,night);
        }
        box(x,3,z,12,.7,2,safety);
        box(x,31.1,z,8,1.1,3,rust);
        for(const side of [-1,1]){
          box(x+side*4,4,z,2.24,1.32,2.72,rust);
          for(const h of [7.4,17.5,28.4])box(x+side*(5-h/11),h,z,1.84,.47,2.04,safety);
          box(x+side*2.4,36.2,z,.92,.68,.91,red);
        }
        for(let i=0;i<5;i++)bar([x-4+i*.45,3+i*6,z],[x+4-i*.45,9+i*6,z],.32,zinc);
        footing(x,z,11,2,33);
      }
      for(const dx of [-2,2]) {
        box(x+dx,33,-120,1.6,2.4,66,rust);
        for(let j=0;j<10;j++){
          bar([x+dx,34,-152+j*6],[x+dx,36,-146+j*6],.23,safety);
          bar([x+dx,34,-146+j*6],[x+dx,36,-146+j*6],.19,safety);
        }
        box(x+dx,36,-120,.27,.27,66,ivory);
      }
      box(x,31,-102,5,2,6,zinc);box(x,29.3,-102,4,1.5,4,night);
      box(x,28.48,-102,4.3,.23,4.3,work);
      for(const side of [-1,1]){
        box(x+side*2.1,30,-102,.3,.8,3,zinc);
        box(x+side*1.8,23.4,-102,.16,10,.16,night);
      }
      const cabin=x%2?-138:-105;
      box(x,29.8,cabin,6,4.3,6.36,safety);
      box(x,31.97,cabin,6.6,.36,6.9,steel);
      box(x-3.1,30.2,cabin,.27,2.27,6.09,night);
      for(const d of [-2.11,0,2.11]){
        box(x-3.31,30.32,cabin+d,.16,1.86,1.81,[.09,.22,.29]);
        box(x-3.41,30.88,cabin+d,.08,.54,1.77,[.49,.66,.69]);
      }
      box(x-3.24,28.45,cabin,.13,.38,4.72,work);
      for(const d of [-1,1]){
        box(x,31.82,-120+d*17,4,.39,4.13,night);
        box(x-1.4,31.43,-120+d*17,1.62,.48,2.47,work);
      }
      box(x,18.5,-102,5,.68,3,safety);
      box(x,17,-102,.4,2.8,.4,night);
      for(const z of [-155,-85]){
        box(x,5,z,4,10,4,steel);
        box(x,10,z,4.5,.4,4.5,zinc);
        box(x,7,z,4.2,2,4.2,night);
        for(const y of [1.6,2.11,2.62,3.13,3.64])box(x-2.1,y,z,.31,.22,3.58,zinc);
        box(x,8.91,z,4.24,.35,4.24,safety);footing(x,z,4,4,10);
        lamp(x,22,z);
      }
    }
  }
  if(config.chapter>=5) {
    // 北側高架管廊與儲槽群在三個章節連續出現，避免廣播飛行時俯瞰大片空地。
    lane(114,604,-360);lane(96,655,-520);
    for(const z of [-320,-438,-552])for(const [i,x] of [1,29].entries()){
      const h=23+i*10;
      pipe(x,h/2,z,11,h,zinc);
      pipe(x,h+.35,z,11.4,.7,steel);
      for(let y=4;y<h;y+=7)pipe(x,y,z,11.14,.7,y===4?steel:rust);
      box(x+10,h/2,z,2,h,1.7,steel);
      bar([x,h,z],[x,h+7,z],.33,steel);
      footing(x,z,22,22,h);
    }
    for(const z of [-427,-466]){
      for (const y of [9,11])bar([235,y,z],[474,y,z],1.55,y===9?rust:zinc);
      for(let x=236;x<=474;x+=34) {
        box(x,4.5,z,1.38,9,1.38,steel);
        bar([x,5,z],[x+5,9,z],.57,steel);footing(x,z,1.5,1.5,11);
      }
    }
    for(const [x,z] of [[237,-456],[395,-453],[474,-446]]){
      box(x,7,z,27,14,18,steel);box(x,14,z,29,1.5,19,ivory);
      for(const side of [-1,1]){
        box(x+side*13.6,10,z,.3,3,15,night);
        box(x,4,z+side*9.1,26,.52,.27,rust);
      }
      for(let j=-10;j<=10;j+=4)box(x+j,10,z,2.9,2,18.4,night);
      pipe(x-7,16,z,2,4,zinc);footing(x,z,27,18,14);
    }
  }
  if(config.chapter===5) {
    for(const [x,z,h] of [[637,-325,45],[438,-291,71],[548,-462,52]]){
      footing(x,z,8,8,h);
      box(x,1.1,z,12,2.2,12,zinc);
      const leg=(j,n)=>[x+Math.sin(j*Math.PI/2)*(5-n*.47),2+n*h/8,z+Math.cos(j*Math.PI/2)*(5-n*.47)];
      for(let j=0;j<4;j++)for(let n=0;n<8;n++){
        const c=n%2?ivory:rust;
        bar(leg(j,n),leg(j,n+1),.64,c);bar(leg(j,n),leg(j+1,n+1),.27,c);
        bar(leg(j,n+1),leg(j+1,n+1),.3,c);
      }
      for(const y of [h*.67,h*.87,h]) {
        box(x,y,z,6,.42,6,steel);
        for(const d of [-1,1])box(x+d*2.6,y+1.8,z,.86,3.7,2,ivory);
      }
      for(const k of [0,1]){
        const y=h*(.65+.2*k);
        const side=k?1:-1;
        box(x,y,z+side*3.3,3.9,2.34,1.5,steel);
        box(x,y,z+side*4.19,3.1,1.68,.36,ivory);
        box(x-.94,y-.22,z+side*4.45,.94,.72,.19,work);
        for(const d of [-1,1])bar([x+d*1.94,y-.7,z],[x+d*1.94,y+1.81,z+side*3.61],.23,safety);
      }
      box(x,1.96,z,13,.53,13,steel);
      pipe(x,h+3,z,.28,6,night);box(x,h+6,z,.75,1.4,.75,red);
    }
  } else if(config.chapter===6){
    // 鐵塔間的三相懸線以四段折線表現垂度。廊道上方保留飛行空間。
    const masts=[66,190,326,458,563];
    for(const [i,x] of masts.entries()){
      const z=-297;
      for(const d of [-1,1]){
        bar([x,0,z+d*6],[x,44,z+d*1.5],.94,steel);
        for(let j=0;j<6;j++)bar([x,j*7,z+d*(6-j*.7)],[x,7+j*7,z-d*(5.3-j*.7)],.36,steel);
      }
      footing(x,z,3,11,44);
      for(const y of [34,42]) {
        box(x,y,z,1.8,.77,29,zinc);
        for(const d of [-1,1]){
          box(x,y-1.5,z+13*d,.85,3,.85,night);
          if(!i)continue;
          const wire=j=>[x+(masts[i-1]-x)*j/4,y-3-6*Math.sin(j*Math.PI/4),z+13*d];
          for(let j=0;j<4;j++)bar(wire(j),wire(j+1),.21,night);
        }
      }
      box(x,44,z,1.2,1.2,1.2,red);
    }
    // 每座匯流架立在車道外；絕緣瓷、格柵、橫樑與三相線組成連續的工業輪廓。
    for (const [x,z] of [[425,-413],[329,-426],[237,-301],[66,-348],[179,-451]]){
      footing(x,z,33,12,15);
      box(x,.8,z,35,1.6,14,zinc);box(x,6,z,24,9,10,steel);
      for(let i=-10;i<=10;i+=2)box(x+i,6,z,1,8,12,night);
      for(const dx of [-14,14]){
        box(x+dx,10,z,1,20,1,steel);
        bar([x+dx,12,z],[x+dx*.47,20,z],.58,steel);
      }
      box(x,20,z,33,1,1.4,zinc);
      for(const dx of [-8,0,8]){
        pipe(x+dx,14,z,.6,7,ivory);
        for(let j=0;j<5;j++)box(x+dx,12+j,z,2,.38,2,zinc);
        bar([x+dx,17,z],[x+dx,21,z],.16,night);
      }
      for(const d of [-1,1]){
        box(x,9.4,z+d*6.1,24,.39,.39,rust);
        box(x,3.4,z+d*6.1,24,.39,.39,zinc);
        box(x+8,6.8,z+d*6.12,4,2.44,.44,steel);
        box(x+8,7.25,z+d*6.39,2.33,.46,.27,work);
      }
      lamp(x+15,24,z+3);
    }
  } else if(config.chapter===7){
    // 防風牆、堤頂救護棚、入城閘橋。門梁下保留整台機體的高度。
    for(const x of [168,241,323,398,484,558,630]){
      box(x,3,-587,71,6,4,steel);box(x,6.3,-587,71,.64,4.8,ivory);
      for(let i=-30;i<=30;i+=15)bar([x+i,.3,-582],[x+i,6,-585],1,zinc);
      lamp(x,18,-584);footing(x,-587,71,5,6);
    }
    for(const x of [317,365,411]){
      const z=-561;
      for(const d of [-1,1]) {
        for(const s of [-1,1])box(x+d*18,4,z+s*8,.5,8,.5,steel);
        bar([x+d*18,8,z],[x,13,z],.48,ivory);
      }
      for(const d of [-1,1])for(let j=-8;j<=8;j+=4)bar([x+d*18,8,z+j],[x,13,z+j],.26,j===0?rust:ivory,4.06);
      box(x,6,z-7,35,.4,1,work);
      box(x,3,z-8,36,6,.44,zinc);
      footing(x,z-8,36,.55,6);
    }
    for(const z of [-545,-495]){
      box(602,15,z,9,30,5,zinc);
      box(602,18,z,10,3,5.2,safety);
      for(let k=0;k<5;k++)box(597.4,4+4*k,z,.3,1.85,3.2,night);
      for(const side of [-1,1]){
        bar([596,0,z+side*3],[596,30,z+side*3],.67,steel);
        bar([596,23,z],[596,30,z+side*9],.67,steel);
      }
      for(let k=0;k<6;k++)box(596.8,6+k*3.2,z,1, .34,6.3,steel);
      box(602,1.2,z,13,2.4,7,night);box(602,2.5,z,13,.35,7,safety);
      for(const s of [-1,1]){
        box(596.6,14,z+s*2.34,1.2,24,.43,zinc);
        box(596.2,15,z+s*2.34,.82,12,.23,work);
      }
      box(596.5,21,z,1.35,1.83,5.37,steel);
      for(let i=0;i<5;i++)bar([595.8,20.2,z-2.58+i],[595.8,21.8,z-1.78+i],.45,safety);
      box(595.6,27.7,z,1.65,.62,3.72,red);
      footing(602,z,9,5,30);
    }
    for(const s of [-1,1]){
      for(let x=428;x<=639;x+=30) {
        const z=-520+13*s;
        box(x,1.4,z,.48,2.8,.48,steel);
        box(x,2.4,z,.6,.5,.6,safety);
        box(x,.45,z,8,.9,.88,zinc);
      }
      lamp(582,20,-520+17*s);lamp(626,20,-520+17*s);
      for(let i=0;i<8;i++)bar([566+i*3,.07,-520+s*9],[570+i*3,.07,-520+s*6],.15,safety);
    }
    box(602,30,-520,10,3,56,steel);
    for(let i=0;i<14;i++)box(596.8,30,-546+i*4,.5,.55,3,work);
    box(602,34,-520,7,5,48,zinc);
    for(const z of [-539,-528,-512,-501]){
      box(602,38,z,4,2,5,steel);
      pipe(602,39,z,1.9,.7,night);
    }
    lamp(602,44,-520);
    for(let i=0;i<11;i++){
      const z=-540+i*4;
      box(598.4,34.2,z,.3,3,3.7,night);
      box(598.18,34.32,z,.21,2.57,3.42,i%3===0?[.66,.47,.23]:[.09,.19,.25]);
      box(598.04,35.1,z,.19,.45,3.32,i%3===0?[2.8,1.56,.63]:[.26,.42,.48]);
    }
    box(597.4,32.67,-520,2.26,.46,47.9,steel);
    box(597.4,35.94,-520,2.26,.36,48.4,zinc);
    for(const d of [-1,1])for(let i=0;i<4;i++){
      bar([597,23,-520+d*(21-i*4)],[597,29,-520+d*(17-i*4)],.57,steel);
      bar([597,29,-520+d*(17-i*4)],[597,23,-520+d*(13-i*4)],.57,steel);
    }
    box(597,23,-520,1,.73,44,steel);
  }
  const group=mesh(material);group.name='lastline-sector-'+config.chapter;scene.add(group);
  scene.getObjectByName('lvl-portGround')?.material.userData.bakeContacts?.(world.boxes,true);
  return group;
}

// 可擊破塔體共用一份合併幾何。碰撞註冊一次，重試時還原原有實體。
export function transmissionTowers({scene,world,config,combat,fx}) {
  if(!config.waves.some(w=>w.targets)) return null;
  const {box,bar,pipe,mesh}=batch();
  box(0,1.1,0,11,2.2,11,zinc);pipe(0,7,0,4.55,10,night);
  for(const y of [3,6,9,12])pipe(0,y,0,4.87,.56,safety);
  for(let j=0;j<4;j++){
    const x=j%2?4.25:-4.25,z=j<2?4.25:-4.25;
    box(x,7,z,.68,10,.68,steel);
    bar([x,12,z],[x*.42,17,z*.42],.65,ivory);
    box(x*.7,15,z*.7,1.3,6.5,1.3,red);
  }
  for(let i=0;i<10;i++){
    const a=(i+.5)*Math.PI/5,dx=Math.cos(a),dz=Math.sin(a);
    box(4.47*dx,7,4.47*dz,.36,9.5,.36,steel);
    box(4.49*dx,10.76,4.49*dz,.43,.91,.43,work);
  }
  pipe(0,2.2,0,4.97,.35,steel);
  pipe(0,14,0,2.1,6,safety);pipe(0,17,0,4,1.3,zinc);pipe(0,19,0,2.1,3,red);
  const proto=mesh(portSteel(scene));
  const towers=config.waves.flatMap((w,wave)=>(w.targets||[]).map(([x,z,label],i)=>{
    const body=proto.clone(),gy=world.height(x,z);
    body.position.set(x,gy,z);body.visible=false;body.name=label;scene.add(body);
    const box={x0:x-5,x1:x+5,z0:z-5,z1:z+5,top:-1e4};
    const tower={...box,box,gy,label,wave,body,index:i,dead:true,st:1,hp:0};
    box.bld=tower;world.addCollider(box);return tower;
  }));
  // 兩條連線共用細管網格，只在鎖潮出現且塔仍供電時繪製。
  const beam=config.final?new THREE.Mesh(new THREE.CylinderGeometry(.16,.16,1,5,1,true),
    new THREE.MeshBasicMaterial({color:0x57eaff,transparent:true,opacity:.78,blending:THREE.AdditiveBlending,depthWrite:false})):null;
  const up=new THREE.Vector3(0,1,0),delta=new THREE.Vector3();
  if(beam)for(const t of towers){
    t.beam=beam.clone();t.beam.visible=false;scene.add(t.beam);
  }
  let active=[],persist=null;
  const wreck=t=>{
    if(t.beam)t.beam.visible=false;
    t.dead=true;t.st=1;t.hp=0;t.box.top=-1e4;t.body.visible=false;
  };
  // 沿用世界原有的遮蔽、穿透和範圍判定，另處理塔體的破壞回饋。
  const damage=world._dmg.bind(world);
  world._dmg=(b,dmg,p,n,big)=>{
    if(!towers.includes(b))return damage(b,dmg,p,n,big);
    if(b.dead||!(dmg>0))return;
    b.hp-=dmg;
    if(b.hp>0)return;
    wreck(b);
    const at=b.body.position.clone();at.y+=9;
    fx.explosion(at,1.1);combat().audio.explosion(at,1.1);
    combat().note(b.label+' 已摧毀','gr');persist();
  };
  const disabled=()=>active.filter(t=>t.dead).map(t=>t.index);
  return {
    get active(){return active;},
    get done(){return active.every(t=>t.dead);},
    disabled,
    begin(k,saved,save){
      for(const t of active)wreck(t);
      active=towers.filter(t=>t.wave===k);persist=()=>save(disabled());
      for(const t of active){
        if(Array.isArray(saved)&&saved.includes(t.index)){wreck(t);continue;}
        t.dead=false;t.st=0;t.hp=6;t.box.top=t.gy+20;t.body.visible=true;
      }
    },
    link(boss){
      if(beam)for(const t of active){
        const line=t.beam;
        line.visible=!!(boss&&!boss.dead&&!t.dead);
        if(!line.visible)continue;
        line.position.copy(t.body.position).setY(t.gy+19);
        boss.chest(delta);delta.sub(line.position);
        line.position.addScaledVector(delta,.5);
        line.scale.y=delta.length();
        line.quaternion.setFromUnitVectors(up,delta.normalize());
      }
      if(!boss||boss.dead)return;
      const shield=active.find(t=>!t.dead);
      if(!shield && boss.shieldEscort){
        boss.stagT=Math.max(boss.stagT||0,2.4);
        combat().say('護盾崩解','鎖潮失去平衡，集中火力',3,'am');
      }
      boss.shieldEscort=shield||null;
    },
  };
}
