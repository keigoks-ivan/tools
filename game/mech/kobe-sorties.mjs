import * as THREE from 'three';
import { PropBatch, fieldMaterial, signAtlas } from './front-scenery.mjs';
import { AVENUE } from './avenue.mjs';
import { WANGAN } from './wangan.mjs';
import { highwayBoards } from './road-signs.mjs';
import { createConvoy } from './lastline/convoy.js';

const steel=0x495967, silver=0xa2adad, white=0xe6e1d6, oxide=0xb74528, amber=0xf59938, teal=0x328389;
const pi=Math.PI;
const {x:HX,z:HZ}=AVENUE.hangar;

// 地標合併到各關自己的批次。只把實心橋墩、立柱登記到既有道路格網。
function scenery(enc,root) {
  const {world:w,def}=enc.C, kind=def.route.urbanOperation;
  const mats={
    frame:fieldMaterial(w,0xffffff,.47,.54,'paint',true),
    pier:fieldMaterial(w,0xffffff,.85,.05,'precast',true),
    mark:new THREE.MeshBasicMaterial({vertexColors:true}),
  };
  // 重用車體的磨耗圖。板材垂直方向收斂，保留雨痕；接地帶積塵。
  if(w.A?.wearM){
    mats.frame.map=w.A.wearM;
    mats.frame.onBeforeCompile=sh=>{
      sh.vertexShader='varying float baseDirt;\n'+sh.vertexShader.replace('#include <begin_vertex>',`
        #include <begin_vertex>
        baseDirt=smoothstep(0.,2.6,position.y);`);
      sh.fragmentShader='varying float baseDirt;\n'+sh.fragmentShader.replace('#include <map_fragment>',`
        vec3 wear=texture2D(map,vMapUv).rgb;
        float stain=texture2D(map,vMapUv*vec2(1.8,.15)).b;
        diffuseColor.rgb*= (.61+.33*wear.b+.23*stain)*mix(.61,1.,baseDirt);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.17,.15,.12),.23*(1.-smoothstep(.13,.36,wear.b)));`);
    };
  }
  const batch=new PropBatch(mats), signs=[], boards=[], columns=[], parked=[];
  // 暫時收起舊街廓的停車。換關後還原每一輛的原始姿態，包含已被踩過的車。
  if(kind==='skyline'||kind==='rescue'){
    const hide=new THREE.Matrix4().makeTranslation(0,-1200,0);
    for(const car of w.trample){
      if(car.kind!=='car')continue;
      const clear=kind==='skyline' ? Math.abs(car.z-360)<17 || (Math.abs(car.x-480)<15 && Math.abs(car.z-360)<115)
        : Math.abs(car.x-HX)<15 && car.z<HZ+69;
      if(!clear)continue;
      const m=car.mesh[0],pose=new THREE.Matrix4();
      m.getMatrixAt(car.i,pose);parked.push({car,pose,down:car.down});car.down=1;
      m.setMatrixAt(car.i,hide);m.instanceMatrix.needsUpdate=true;
    }
  }
  const box=(x,y,z,sx,sy,sz,tint=steel,rx=0,ry=0,rz=0,key='frame')=>batch.box(key,x,y,z,sx,sy,sz,rx,ry,rz,tint);
  const light=(x,y,z,sx,sy,sz,c=0xffdb9c)=>box(x,y,z,sx,sy,sz,c,0,0,0,'mark');
  const pier=(x,z,width,depth,h,cap=steel)=>{
    box(x,h/2,z,width,h,depth,silver,0,0,0,'pier');
    box(x,1,z,width+.5,2,depth+.5,cap);
    box(x,h-.48,z,width+.35,.94,depth+.35,cap);
    columns.push({x0:x-width/2,x1:x+width/2,z0:z-depth/2,z1:z+depth/2,on:h,top:h});
  };
  // 整備棚逐跨打開天窗。沿電車街保留架空線，軌道旁以靠站月台區別搶修線。
  if(kind==='rescue'){
    for(const s of [-1,1]) {
      columns.push({x0:HX+s*8-5.65,x1:HX+s*8+5.65,z0:HZ-64,z1:HZ+64,bottom:27,top:29,on:29});
    }
    // 地坪蓋過原道路的斑馬線。檢修槽、兩側止滑板與導引中線都留在原碰撞面。
    mats.floor=fieldMaterial(w,0xffffff,.55,.16,'asphalt',true);
    box(HX,.06,HZ,26,.1,128,0xc9cacf,0,0,0,'floor');
    for(let j=0;j<12;j++)box(HX,.127,HZ-60+j*10,.26,.02,4.5,white);
    const pipe=new THREE.CylinderGeometry(1,1,1,8);
    for(let i=0;i<9;i++){
      const z=HZ-64+16*i;
      for(const s of [-1,1]){
        const x=HX+s*13.4;
        pier(x,z,1.1,1.3,27,oxide);
        box(x,14,z,.6,24,.65,steel);
        box(x-s*2.53,24.48,z,.68,9,.65,amber,0,0,s*.62);
        box(x,24.6,z,1.9,4,1.5,steel);
        for(const y of [23.2,25.8])box(x-s,y,z,.2,.24,1.3,white);
        box(HX+s*7,27.7,z,14.6,.72,1.1,steel,0,0,-s*.18);
        if(i===8)continue;
        box(HX+s*8.1,28.2,z+8,11.4,.36,16,0x596770,0,0,-s*.18);
        // 採光帶的縱桁、吊架和懸掛工作燈
        for(const u of [2.6,8.6,11.6])box(HX+s*u,29.35-.182*u,z+8,.22,.42,16,0x889393);
        box(HX+s*6,27.1,z+8,.74,.4,9.4,steel);
        for(const t of [4,12])box(HX+s*6,27.8,z+t,.07,1.4,.07,silver);
        box(x,17.8,z+8,2.15,.52,16,oxide);
        box(x+s*.26,13.4,z+8,.25,8.2,15.94,0x65727a);
        box(x-s*.08,12.1,z+8,.19,3.3,14.8,0x1e2b30);
        for(let j=0;j<4;j++){
          const a=z+2.75+3.5*j;
          if((i*3+j+(s===1?1:0))%5===0)light(x-s*.22,12.35,a,.11,2.15,3.21,0xf3d3a1);
          else box(x-s*.22,12.35,a,.11,2.15,3.21,j%2?0x759194:0x596e73);
          box(x-s*.31,12.35,a,.12,2.28,.09,0x28353b);
        }
        for(const h of [11.13,12.96,13.62])box(x-s*.34,h,z+8,.26,.12,14.84,steel);
        for(const h of [8.67,14.35,15.23]){
          const r=h>15?.24:.15;
          batch.add('frame',pipe,x-s*.62,h,z+8,r,16,r,pi/2,0,0,h>15?oxide:0x8f999a);
          for(const t of [1,9])batch.add('frame',pipe,x-s*.62,h,z+t,r+.04,.25,r+.04,pi/2,0,0,0x343b3e);
        }
        box(x+s*.22,4.8,z+8,.24,9.6,15.94,steel,0,0,0,'pier');
        box(x-s*.05,3.58,z+8,.3,6.6,8.7,0x293840);
        for(let j=0;j<8;j++)box(x-s*.24,.69+j*.73,z+8,.14,.64,8.2,0x626e74);
        box(x-s*.43,6.63,z+8,.52,.42,8.9,0x313b40);
        for(const t of [3.65,12.35]){
          box(x-s*.32,3.25,z+t,.4,6.5,.36,silver);
          box(x-s*.41,1.25,z+t,.4,2.5,.4,amber);
        }
        box(x-s*.6,4.6,z+2,.25,3.1,1.6,0x323d42);
        box(x-s*.8,4.6,z+2,.17,2.8,1.32,0x7f8c86);
        light(x-s*.91,5.44,z+2,.08,.21,.3,i%2?0x6adac6:0xffb963);
        box(HX+s*5.6,.1,z+8,.58,.06,16,0x272e30);
        box(HX+s*6.1,.1,z+8,.09,.06,16,silver);
        for(let j=0;j<6;j++)box(HX+s*8.5,.126,z+1.8+j*2.4,3,.021,.44,0xd49840,0,s*.55);
        for(const h of [18.35,19.48])box(x-s*.55,h,z+8,.13,.12,16,silver);
        for(let j=0;j<5;j++) {
          box(x,13.37,z+1+j*3.15,.46,8.5,.14,silver);
          box(x,5.1,z+1+j*3.15,.46,6.5,.14,0x3b444d);
        }
        box(x,10,z+8,.54,.47,16,white);
        for(const h of [15.3,16.45])box(x-s*.64,h,z+8,.82,.68,16,h>16?oxide:silver);
        box(x-s*.65,21.1,z+8,.46,.4,16,0x303640);
        for(const h of [20,21])light(x-s*.72,h,z+8,.16,.09,12,0xe9bc80);
        box(x,19.5,z+8,.35,.28,16,steel);
        light(x-s*.45,17.3,z+8,.18,.32,6);
        light(HX+s*6,26.8,z+8,.44,.2,9,0xd7f6ff);
        for(let j=0;j<6;j++)box(x,18.6,z+j*2.7,.17,1.65,.17,silver);
        box(HX+s*4.9,.085,z+8,.22,.1,16,amber);
      }
    }
    pipe.dispose();
    box(HX,24.5,HZ+65,28,3.7,.5,steel);
    signs.push(['07　整備棟　｜　東口',HX,24.5,HZ+64.7,pi,26]);
    for(const [x,z,ry,col,name] of [[-1451,30,0,teal,'電車通り　｜　救援部隊'],[-1224,-132,pi/2,oxide,'臨時救護所　｜　救急']]){
      const platform=new THREE.Group();platform.position.set(x,0,z);platform.rotation.y=ry;
      const at=(dx,y,dz,sx,sy,sz,c)=>{
        const p=new THREE.Vector3(dx,y,dz).applyEuler(platform.rotation).add(platform.position);
        box(p.x,p.y,p.z,sx,sy,sz,c,0,ry);
      };
      at(0,.22,0,5,.44,41,silver);
      for(let i=-18;i<=18;i+=6)at(.9,2.9,i,.25,5.8,.25,steel);
      at(0,5.9,0,6,.45,40,white);at(-3,5.7,0,.18,.65,40,col);
      at(0,7,-18,5,2,.22,col);
      const pos=new THREE.Vector3(0,7,-18.2).applyEuler(platform.rotation).add(platform.position);
      signs.push([name,pos.x,pos.y,pos.z,pi+ry,13]);
    }
  }
  if(kind==='express'){
    // 灣岸線：沿高速公路路段一路鋪過去。以下尺寸以路中線 z=600 為準繪製，再整段移到路線所在的街道。
    const {x0:west,x1:east,z:line,deck}=WANGAN.express,DZ=line-600,spans=Math.round((east-west)/60);
    const put=box,lit=light,post=pier;
    mats.floor=fieldMaterial(w,0xffffff,.62,.1,'asphalt',true);
    {
    const box=(x,y,z,...a)=>put(x,y,z+DZ,...a),light=(x,y,z,...a)=>lit(x,y,z+DZ,...a),pier=(x,z,...a)=>post(x,z+DZ,...a);
    // 高速路面蓋過一般街道的斑馬線：深色鋪面、邊線、分道虛線
    for(let i=0;i<spans;i++){
      const x=east-60*i-30;
      box(x,.045,600,60.02,.07,23,0x6c6f72,0,0,0,'floor');
      for(const s of [-1,1])box(x,.09,600+s*10.4,60,.02,.22,white);
      for(let j=0;j<5;j++)for(const z of [-3.5,3.5])box(x-24+j*12,.09,600+z,6,.02,.18,white);
      box(x,.09,600,60,.02,.16,amber);
    }
    // 灣岸高架沿南側並行。每跨中央留開口，過路口時仍看得見領航機。
    columns.push({x0:west,x1:deck,z0:606+DZ,z1:616+DZ,bottom:19,top:20.8,on:20.8});
    for(let i=0;i<=spans;i++){
      const x=east-30-60*i;
      if(x<=deck){
      pier(x,613,3,2.2,19);
      box(x,18,611,3,1.4,10,steel);
      box(x,15.45,610.9,2.7,6.3,1.7,silver,-.76,0,0,'pier');
      box(x,17.8,607.6,2.2,1.34,.98,0x33434e);
      }
      if(i===spans)continue;
      if(x<=deck){
      for(const z of [607,611,615]){
        box(x-30,19.35,z,60,1.2,.48,0x4b797e);
        box(x-30,18.72,z,60,.17,.9,0x495a63);
      }
      for(let j=0;j<6;j++){
        const u=x-5-j*10;
        box(u,19.36,611,.3,1,9.5,steel);
        box(u,19.05,606.69,.17,1.58,.22,silver);
        box(u,18.46,607.7,.18,.2,2.66,silver);
        box(u,20.29,606,.16,1.15,.16,steel);
      }
      box(x-30,18.65,606.14,60,.27,.27,silver);
      box(x-30,18.04,607.24,60,.18,.38,0x3d4b54);
      box(x-30,20.24,611,60,.63,10,silver,0,0,0,'pier');
      box(x-30,20.65,611,60,.22,9.3,0x424850);
      for(const z of [606.4,615.6]){
        box(x-30,21.3,z,60,1.26,.32,white);
        for(let j=0;j<10;j++){
          box(x-3-j*6,23.35,z,5.9,3,.1,0x708689);
          box(x-j*6,23.35,z,.28,3.15,.18,steel);
        }
      }
      }
      for(const s of [-1,1]){
        if(i%2===1)continue;
        box(x-30,1.5,600+s*11.7,51,3,1,0x8a999f,0,0,0,'pier');
        box(x-30,3.5,600+s*11.7,51,.16,.18,steel);
        for(let j=0;j<7;j++)light(x-6-j*8,1.92,600+s*11.15,.7,.22,.08,0xffbd51);
      }
    }
    // 門架：綠底案內板 20×5 公尺，正對西行車流；最後一座是電光情報板
    for (const [x,board] of [[1530,0],[1230,1],[930,5],[630,2],[450,3]]){
      pier(x,588,1.4,1.4,26);
      for(const h of [21.4,25.9])box(x,h,599,.7,.5,23,steel);
      for(let k=0;k<7;k++)box(x,23.65,589.4+k*3.2,.3,4.9,.3,steel,k%2?.62:-.62);
      box(x+.5,23.65,599,.34,5.24,20.4,board===5?0x24292b:0x7b8587);
      box(x+1.2,21.02,599,1.3,.1,20.6,silver);
      for(let z=590.5;z<609;z+=4.2)box(x+1.75,21.2,z,.34,.2,1.2,silver);
      boards.push([board,x+.7,23.65,599+DZ,pi/2,20]);
    }
    boards.push([4,WANGAN.toll+11.4,27.4,line-9,pi/2,20]);
    }
    for (const [x,z] of pads){
      box(x,.11,z,21,.16,21,0x414e53);
      for(const s of [-1,1]){
        box(x+2.3*s,.23,z,.9,.11,8.5,white);
        for(const k of [-1,1])light(x+10*s,.35,z+10*k,.52,.36,.52,0x58eaff);
      }
      box(x,.23,z,5,.11,.9,white);
      for(let j=0;j<24;j++){
        const a=j*pi/12;
        box(x+7.6*Math.sin(a),.23,z+7.6*Math.cos(a),2,.11,.39,amber,0,a);
      }
    }
  }
  if(kind==='skyline'){
    // 路口讓給橋面，沿既有防汛道路鋪設兩側河渠，塔索在道路淨空以外。
    mats.canal=new THREE.MeshStandardMaterial({color:0x204144,roughness:.19,metalness:.42,normalMap:w.A?.rubN,normalScale:new THREE.Vector2(.16,.055)});
    mats.canal.onBeforeCompile=sh=>{
      sh.vertexShader='varying vec2 canalPos;\n'+sh.vertexShader.replace('#include <begin_vertex>',`
        #include <begin_vertex>
        canalPos=position.xz;`);
      sh.fragmentShader='varying vec2 canalPos;\n'+sh.fragmentShader.replace('#include <normal_fragment_maps>',`
        #include <normal_fragment_maps>
        float drift = sin(dot(canalPos,vec2(.85,1.24))) * 2.9;
        float wave = sin(canalPos.x*1.2 + 2.1*sin(canalPos.y*3.2))*.036 + .057*sin(canalPos.y*4.61+canalPos.x*1.62+drift);
        normal=normalize(normal+mat3(viewMatrix)*vec3(.33*wave,0.,wave));
        diffuseColor.rgb*=1.-.72*smoothstep(8.,12.4,abs(canalPos.y-360.));`);
    };
    for(let x=-600;x<660;x+=120){
      batch.box('canal',x+60,.06,360,93,.09,25);
      for(const s of [-1,1]) {
        box(x+60,.45,360+s*12.8,92,1,.72,silver,0,0,0,'pier');
        box(x+60,1.45,360+s*12.8,92,.18,.25,steel);
        for(let j=0;j<15;j++)box(x+18+j*6,1.14,360+s*12.8,.15,.7,.15,steel);
      }
    }
    for(const s of [-1,1]){
      const x=480+12.5*s;
      for(const z of [299,421]){
        pier(x,z,2.25,3.2,8,oxide);
        box(x,33,z,1.8,52,2.7,oxide);
        for(let j=0;j<7;j++){
          box(x,9+j*7,z,2,.26,2.89,steel);
          for(const k of [-1,1])box(x,9.5+j*7,z+k*1.38,1.5,.5,.12,0x782f25);
        }
        for(const k of [-1,1])box(x-s*.91,33,z+k*1.14,.2,52,.18,0x853522);
        box(x-s*.95,33,z,.16,52,.85,0xd66a48);
        light(x,59.2,z,1.5,.45,1.2,0xff6540);
        for(const k of [-1,1])for(let j=1;j<=8;j++){
          const reach=j*6.8,dy=26+3.7*j;
          box(x,2.48,z+k*reach,.54,1.42,.92,steel);
          box(x,2+dy*.5,z+k*reach*.5,.17,Math.hypot(reach,dy),.17,white,-k*Math.atan2(reach,dy));
        }
      }
      box(x,1,360,.7,2,224,oxide);
      box(x,2.35,360,.37,.23,224,silver);
      for(let j=-17;j<=17;j++)box(x-s*.4,1.13,360+j*6.3,.26,2.26,.38,steel);
      box(x-s*.46,1.71,360,.14,.16,224,silver);
      box(x-s*.46,.24,360,.25,.42,224,0x732f27);
      for(let i=-9;i<=9;i++)light(x,2.56,360+i*12,.55,.32,.55,0xffe0a1);
    }
    for(const z of [299,421]){
      box(480,56,z,25,2.5,2.65,oxide);
      box(480,54.2,z,24,.65,1.85,white);
      for(const s of [-1,1])box(480+s*9.4,52,z,1.3,10,1.8,oxide,0,0,s*.74);
    }
    signs.push(['神戸市街　↑　中央公園',480,56,422.34,0,23]);
    for(const c of enc.E.secs.filter(c=>c.altitude)){
      const {x,z}=enc.E.pts[c.at];
      for(const s of [-1,1]){
        const u=x+s*13;
        box(u,16,z,.45,32,.45,steel);
        light(u,32,z,1,.8,1,0xff8538);
      }
    }
  }
  if(kind==='runway'){
    // 西岸進場燈棧橋，兩列燈架分隔航道與機場岸壁。中間留給低飛的機體。
    for(const s of [-1,1]){
      const z=325+s*71;
      for(let j=0;j<7;j++){
        const x=-214+j*11;
        for(const k of [-1,1]){
          box(x,-1.86,z+k*1.75,.62,7.9,.62,steel);
          box(x,1.7,z+k*1.75,.74,1.1,.74,oxide);
          if(j<6)box(x+5.5,2,z+k*1.75,11,.55,.43,0x825047);
          if(j<6)box(x+5.5,.85,z+k*1.75,11.2,.18,.18,steel,0,0,j%2?.19:-.19);
        }
        box(x,2.36,z,1.4,.36,5.4,silver);
        box(x,3.9,z,.38,3,.38,j%2?white:oxide);
        box(x,5.39,z,.35,.23,6.6,steel);
        for(let k=-2;k<=2;k++)light(x+.15,5.71,z+k*1.57,.51,.45,.56,j===6?0xff4430:0xffdf9f);
      }
      for(let j=0;j<10;j++){
        const u=-420+s*26.8;
        box(u,.07,165+j*5,4.8,.06,.72,white);
      }
    }
    for(const s of [-1,1])for(let n=0;n<13;n++){
      const z=-530+55*n;
      box(-420+s*31,.13,z,1.1,.26,1.2,steel);
      light(-420+s*31,.42,z,.8,.32,.8,0x84eaff);
    }
  }
  batch.finish(root);
  if(boards.length)highwayBoards(root,boards);
  const atlas=signs.length ? signAtlas(root,signs) : null;
  if(enc.R && !enc.R.landmarks) {
    for(const b of columns){w.addCollider(b);enc.R.boxes.push(b);}
    enc.R.landmarks=true;
  }
  return ()=>{
    for(const {car,pose,down} of parked) {
      car.down=down;
      car.mesh[0].setMatrixAt(car.i,pose);
      car.mesh[0].instanceMatrix.needsUpdate=true;
    }
    root.traverse(o=>o.geometry?.dispose());
    root.removeFromParent();
    for(const mat of Object.values(mats))mat.dispose();
    atlas?.dispose();
  };
}

const pads=[[0,-39],[39,0],[0,39]].map(([x,z])=>[x+WANGAN.plaza.x,z+WANGAN.plaza.z]);
const v=()=>new THREE.Vector3();

// 友方使用既有載具池，不登記為敵人。車隊只沿已打通的道路前移。
export function buildOperation(enc,pointAt) {
  const C=enc.C, w=C.world, kind=C.def.route.urbanOperation;
  const root=new THREE.Group();root.name='kobe-'+kind; C.scene.add(root);
  const dispose=scenery(enc,root);
  const convoy=kind==='express'||kind==='rescue' ? createConvoy(root) : null;
  const armor=[], flights=[], from=v(), aim=v(), dir=v();
  const saved=enc.prog, vehicles=C.vehicles;
  let travel=saved, supportT=0, landed=0, released=0;
  function unit(kind,x,z) {
    const entity=vehicles.spawn(kind,0,1,{x,z,tx:x,tz:z+20,ground:true});
    entity.frontActor=entity.frontFriendly=true;
    entity.pos.set(x,w.height(x,z),z);
    entity.vel.set(0,0,0);entity.yaw=entity.pitch=entity.roll=0;
    return entity;
  }
  function column(dt) {
    const E=enc.E;
    const bridge=kind==='skyline';
    const rescue=kind==='rescue';
    const escort=rescue && enc.forkChoice===0;
    const begin=bridge ? E.pts[4].s : rescue ? E.pts[3].s : 0;
    const stop=bridge ? E.pts[6].s : E.len;
    const moving=bridge ? enc.sec>=5 : rescue ? enc.sec>=3 : true;
    if(bridge||escort){
      if(!armor.length)for(let i=0;i<2;i++)armor.push(unit('tank',0,0));
    }
    if(!moving)travel=begin;
    else {
      const goal=Math.min(stop, Math.max(enc.prog,enc.state==='done'?E.len:0));
      travel=Math.min(stop,Math.max(begin,travel)+Math.min(Math.max(0,goal-travel),dt*(goal-travel>130?46:24)));
    }
    if(convoy){
      const med=rescue&&enc.forkChoice!==1;
      for(let i=0;i<convoy.trucks.length;i++){
        const truck=convoy.trucks[i];
        const p=pointAt(E,Math.max(0,travel-32-i*18));
        if(med||rescue&&!moving){
          truck.visible=enc.sec<5;
          truck.position.set(-1224+i*16,0,-127);truck.rotation.y=pi/2;
        }else{
          const x=p.x+p.dz*6,z=p.z-p.dx*6;
          truck.position.set(x,w.height(x,z),z);truck.rotation.y=Math.atan2(p.dx,p.dz);
        }
      }
    }
    for(const [i,tank] of armor.entries()){
      const a=pointAt(E,travel-18-i*14);
      const x=a.x-a.dz*5,z=a.z+a.dx*5;
      tank.pos.set(x,w.height(x,z),z);
      tank.yaw=Math.atan2(a.dx,a.dz); tank.rk+=dt;
    }
    if(!moving||enc.state==='done'||!armor.length||(supportT-=dt)>0)return;
    supportT=.38;
    const tank=armor[0];
    from.copy(tank.pos);from.y+=2;
    for(const e of C.enemies){
      if(e.dead||e.bossName||e.pos.distanceToSquared(from)>225**2)continue;
      e.chest(aim);
      if(w.raycast(from,aim,null)>=0)continue;
      dir.subVectors(aim,from).normalize();
      tank.tYaw=Math.atan2(dir.x,dir.z)-tank.yaw;tank.elev=Math.asin(dir.y);tank.rk=0;
      from.addScaledVector(dir,7);
      C.fx.tracer(from,aim);
      C.fx.impact(aim,dir,'armor');
      C.damageEnemy(e,310,32,aim,dir,false,true);
      supportT=1.75;
      break;
    }
  }
  function liftoff(dt){
    if(enc.sec<enc.N-2)return;
    if(!flights.length)for(const [i,[x,z]] of pads.entries()){
      const heli=unit('heli',x,z);
      heli.yaw=(2-i)*pi/2;
      heli.pos.y=2.25;
      flights.push({heli,up:0});
    }
    for(const [i,f] of flights.entries()){
      const h=f.heli;
      h.rotA+=dt*22;h.tailA+=dt*28;
      if(!f.go && enc.cur.last && enc.mine.some(e=>e.dead && e.frontActor?.station===enc.cur.posts[i])){
        f.go=true;
        C.note('救援機升空　'+(++released)+' / 3','gr');
      }
      if(!f.go||h.remove)continue;
      f.up+=dt;
      h.pos.y=2.25+Math.min(15,f.up*3)*f.up;
      h.pitch=.13*Math.min(1,f.up/3);
      const speed=Math.min(42,f.up*4);
      h.pos.x+=Math.sin(h.yaw)*dt*speed;
      h.pos.z+=Math.cos(h.yaw)*dt*speed;
      if(f.up>21)h.remove=true;
    }
  }
  function runway(dt){
    if(enc.sec<10)return;
    if(!flights.length){
      const jet=unit('jet',-420,-950);
      jet.pos.y=118;
      flights.push({jet});
    }
    const j=flights[0].jet;
    if(j.pos.z<315){
      j.pos.z+=dt*Math.max(6,65-landed*6);
      j.pos.y=Math.max(1.55,(-j.pos.z-265)*.17);
      if(j.pos.y<=1.55)landed+=dt;
    }
  }
  return {root,flights,armor,get released(){return released;},get tail(){return convoy||armor.length?travel-32-18*(convoy?.trucks.length||0):1e9;},dispose(){
    convoy?.dispose();dispose();
  }, update(dt){
    if(kind!=='runway')column(dt);
    if(kind==='express')liftoff(dt);
    if(kind==='runway')runway(dt);
  }};
}
