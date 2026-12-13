import * as THREE from 'three';
import { PropBatch, fieldMaterial, signAtlas } from './front-scenery.mjs';
import { Solid } from './zero/kit.js';

// Keep the street, seawall and ship in the mech world. Only the human-scale
// fixtures live in this group. Nothing is added to the mech collision grid.
class FootGrid extends Solid {
  constructor(world,landing) {
    super();
    this.world=world;
    this.landing=landing;
    for(const b of world.nearBoxes(-207,0,230,[])){
      if(b.x1< -350||b.x0>0||b.z0>90||b.z1< -90||b.top<0)continue;
      this.add({x0:b.x0,x1:b.x1,z0:b.z0,z1:b.z1,y0:-10,y1:b.top,mat:'concrete'});
    }
  }
  ground(x,z) {
    const h=this.world.height(x,z);
    if(!this.landing)return h+(Math.abs(z)<7?.17:.21);
    return Math.max(0,h+(x> -84?.07:0),this.world.landingSite.floorAt(x,z,100));
  }
  floorAt(x,z,ref,r) {
    return Math.max(super.floorAt(x,z,ref,r),this.ground(x,z));
  }
  ray(o,d,length,skip) {
    const hit=super.ray(o,d,length,skip);
    // The beach and the ridge rise along X. Height samples only on descending
    // or nearly level rays keep the patrol and camera tests inexpensive.
    if(d.y>.14)return hit;
    const end=Math.min(hit?.t??length,120);
    for(let s=1;s<end;s+=2){
      if(o.y+d.y*s<this.ground(o.x+d.x*s,o.z+d.z*s))
        return {t:s,n:new THREE.Vector3(0,1,0),mat:'concrete'};
    }
    return hit;
  }
}

// A small two-state display per physical switch. Redraw on a state change,
// never per frame. The face points towards the approach from the west.
function controlFace(shoot,label){
  const mat=new THREE.MeshBasicMaterial();
  if(typeof document==='undefined')return {mat,open(){}};
  const screen=document.createElement('canvas');screen.width=384;screen.height=196;
  const c=screen.getContext('2d');
  const texture=mat.map=new THREE.CanvasTexture(screen);
  texture.colorSpace=THREE.SRGBColorSpace;
  function draw(done){
    const accent=done?'#8cffbe':shoot?'#ffb44d':'#8ef2ff';
    c.fillStyle='#071821';c.fillRect(0,0,384,196);
    c.fillStyle=accent;c.fillRect(0,0,384,38);
    c.font='700 22px sans-serif';c.fillStyle='#101e23';c.textAlign='left';
    c.fillText(label,12,27);c.textAlign='right';c.fillText('KOBE ・ 07',370,27);
    c.fillStyle=accent;c.font='700 56px sans-serif';c.textAlign='center';
    c.fillText(done?(shoot?'停止':'開放'):(shoot?'作動中':'ロック中'),192,117);
    for(let i=0;i<18;i++)c.fillRect(15+i*20,144,15,19);
    c.fillRect(15,176,355,3);texture.needsUpdate=true;
  }
  draw(false);return {mat,open:()=>draw(true)};
}

export function buildFootSite(world,scene,route) {
  const {landing,map}=route;
  const solid=new FootGrid(world,landing);
  const root=new THREE.Group();root.name=landing?'神戶外港先遣隊':'山麓救援小隊';
  scene.add(root);
  const mats={
    metal:fieldMaterial(world,0xffffff,.54,.42,'paint',true),
    stone:fieldMaterial(world,0xd6d4cd,.85,.01,'precast',true),
    glow:new THREE.MeshBasicMaterial({color:new THREE.Color(2.9,2.7,2.4),vertexColors:true}),
    glass:fieldMaterial(world,0x253e45,.21,.54),
  };
  if(world.A?.rubD){
    mats.metal.map=world.A.rubD;
    mats.metal.onBeforeCompile=shader=>{
      shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
        vec3 grain=texture2D(map,vMapUv*.63).rgb;
        diffuseColor.rgb*=.76+grain*.7;
      `);
    };
  }
  const batch=new PropBatch(mats),signs=[],stations=[],gates=[];
  const y=(x,z)=>solid.ground(x,z);
  const box=(x,z,base,w,h,d,color,kind='metal',rz=0,rx=0,ry=0)=>
    batch.box(kind,x,y(x,z)+base,z,w,h,d,rx,ry,rz,color);
  const block=(x,z,w,h,d,mat='metal',bottom=-.22)=>solid.add({
    x0:x-w*.5,x1:x+w*.5,z0:z-d*.5,z1:z+d*.5,y0:y(x,z)+bottom,y1:y(x,z)+h,mat,
  });
  const steel=0x36434a, face=0x779197, chalk=0xdedecf, orange=0xe88935;
  const post=new THREE.CylinderGeometry(.92,1,1,10);
  function barrier(x,z,width,high=1.05) {
    const h=high;
    block(x,z,.86,h,width,'concrete');
    box(x,z,.16,.84,.43,width,0xb3b2a8,'stone');
    box(x,z,h*.56,.45,h*.87,width,0xadaaa1,'stone');
    box(x-.24,z,h*.79,.035,.21,width*.92,orange);
    for(const s of [-1,1])box(x-.27,z+s*(width*.5-.29),h*.79,.05,.16,.25,chalk,'glow');
    for(const dx of [-.28,.28])box(x+dx,z,.4,.24,.49,width,0xa7a79e,'stone',Math.sign(dx)*.28);
  }
  function crates(x,z,n=1) {
    block(x,z,1.34,.86*n,2.16);
    for(let k=0;k<n;k++){
      const base=.86*k;
      box(x,z,base+.4,1.34,.79,2.16,0x4f5b51);
      for(const h of [.05,.73])box(x,z,base+h,1.39,.12,2.2,steel);
      for(const dz of [-.83,.83])box(x,z+dz,base+.42,1.41,.86,.10,0x94907d);
      box(x-.69,z,base+.46,.03,.15,.41,chalk);
      box(x-.708,z,base+.47,.03,.07,.36,steel);
      box(x,z,base+.825,1.23,.04,2,0x758172);
    }
  }
  function panel(point,shoot=false) {
    const [x,z]=point,h=shoot?1.63:1.28;
    const hit=block(x,z,.84,h+.56,1.19);
    hit.panel=point;
    box(x,z,.4,.47,.96,.73,steel);
    box(x,z,.08,1.06,.15,1.53,face);
    box(x,z,h,.75,1.18,1.16,steel);
    box(x-.38,z,h,.06,1.04,1.06,shoot?orange:0x348894);
    box(x-.425,z,h,.04,.65,.89,0x102533);
    for(let k=0;k<6;k++)box(x-.405,z-.3+k*.12,h-.44,.043,.11,.052,steel);
    for(const p of [-1,1])box(x-.415,z+p*.5,h+.46,.05,.1,.06,chalk);
    const display=controlFace(shoot,point===map.relay?'通信妨害装置':point===map.shelter?'避難所':'ゲート制御');
    const light=new THREE.Mesh(new THREE.PlaneGeometry(.78,.41),display.mat);
    light.rotation.y=-Math.PI/2;
    light.position.set(x-.46,y(x,z)+h,z);
    root.add(light);
    stations.push({point,light,h,shoot,display});
    for(const s of [-1,1]){
      box(x-.45,z+s*.41,h,.09,.5,.035,0x82969c);
      box(x-.45,z,h+s*.24,.09,.035,.85,0x82969c);
      box(x-.49,z+s*.51,h,.13,.69,.063,steel);
      box(x-.39,z+s*.51,h+.34,.2,.063,.063,steel);
      box(x-.39,z+s*.51,h-.34,.2,.063,.063,steel);
      for(const dx of [-.29,.29])box(x+dx,z+s*.58,h,.079,1.16,.072,0x293436);
    }
    box(x-.36,z,h+.59,.45,.048,1.1,0x3a4753);
    for(let i=0;i<9;i++){
      box(x-.455,z-.28+i*.067,h+.39,.052,.067,.04,i<6?0xffa956:steel,i<6?'glow':'metal');
    }
    if(shoot){
      for(const s of [-1,1])batch.add('metal',post,x,y(x,z)+h+1.12,z+s*.4,.035,1.6,.035,0,0,s*.17,chalk);
      box(x,z,h+1.64,.4,.24,1.78,steel);
    }
  }
  function shutter(point,x,z,width,height,label) {
    const h=y(x,z);
    const body=block(x,z,.54,height,width);
    for(const side of [-1,1]){
      const pole=z+side*(width*.5+.32);
      box(x,pole,height*.49,.73,height+.42,.65,steel);
      box(x-.42,pole,1.1,.12,2.2,.51,orange);
      block(x,pole,.78,height+.42,.7);
      for(let i=0;i<5;i++)box(x-.49,pole,.31+i*.4,.04,.15,.51,steel,'metal',0,.38);
    }
    if(landing){
      for(const side of [-1,1]){
        const flank=z+side*(width*.5+6.35);
        box(x,flank,height*.48,1.8,height+1.4,12.4,0xb8b6ae,'stone');
        box(x,flank,height+1.14,2.1,.31,12.5,0xa69e90,'stone');
        box(x-.93,flank,height*.67,.09,.53,12.5,0xd48144);
        for(let n=-2;n<=2;n++)box(x-.92,flank+n*2.37,height*.44,.17,height+1.2,.11,steel);
        block(x,flank,1.8,height+1.35,12.4,'concrete');
      }
    }
    const roof=height+.44;
    box(x,z,roof,1.32,1,width+1.47,steel);
    box(x-.77,z,roof-.52,.19,.09,width*.81,chalk,'glow');
    block(x,z,1.34,height+.98,width+1.44,'metal',height-.06);
    signs.push([label,x-.67,h+roof,z,-Math.PI/2,Math.min(width,7)]);
    const door=new THREE.Group(),slats=new PropBatch(mats);
    for(let i=-3;i<=3;i++){
      box(x-.50,z+i*width*.15,roof+.51,.27,.18,.085,0x77868c);
    }
    const count=Math.round(height/.23);
    for(let i=0;i<count;i++){
      slats.box('metal',0,(i+.5)*height/count,0,.36,height/count-.009,width,.025,0,0,i===1?orange:i%4===0?0x77898b:0x718183);
    }
    slats.box('metal',-.19,.15,0,.05,.22,width,0,0,0,steel);
    slats.finish(door);door.position.set(x,h,z);root.add(door);
    gates.push({point,x,z,h,height,door,body,lift:0});
  }
  function tent(x,z,label) {
    // Open-front covered rendezvous with tensioned awning, folded seats and lamp.
    for(const s of [-1,1]){
      for(const dx of [-2,2])batch.add('metal',post,x+dx,y(x,z)+1.4,z+s*2,.06,3.2,.06,0,0,0,steel);
      box(x,z+s*1.03,3.08,4.52,.1,2.24,0xd2d2b9,'metal',0,s*.26);
      box(x,z+s*2.06,1.63,4.47,2.44,.07,0x667b6b);
      block(x,z+s*2.06,4.47,2.9,.12);
      for(const dx of [-1.1,-.36,.36,1.1]){
        box(x+dx,z+s*1.45,.51,.7,.13,.62,face);
        box(x+dx,z+s*1.78,.84,.69,.61,.08,steel);
        for(const dz of [-.23,.23])box(x+dx,z+s*1.45+dz,.23,.52,.57,.05,steel);
      }
    }
    signs.push([label,x-2.28,y(x,z)+2.93,z,-Math.PI/2,3.8]);
    box(x,z,2.71,2.5,.15,.19,chalk,'glow');
  }

  if(landing){
    panel(map.relay,true);
    for(const [x,z] of [[-298,5],[-266,-11],[-238,16],[-218,3],[-203,-14],[-170,8],[-142,-7],[-122,30],[-123,-37],[-99,65],[-96,-68]])barrier(x,z,5.6);
    for(const [x,z,n] of [[-293,-3,1],[-271,10,2],[-243,-7,1],[-213,-3.8,2],[-189,9,2],[-161,-14,1],[-142,12,2],[-119,-32,1],[-119,44,2],[-84,-56,2],[-82,59.4,1]])crates(x,z,n);
    for(const s of [-1,1]){
      // Drainage conduits and sections of fractured revetment parallel to the route.
      for(let i=0;i<9;i++){
        const x=-302+i*19,z=s*(23+Math.sin(i)*3);
        batch.add('metal',post,x,y(x,z)+.41,z,.53,11,.53,.07,.21,Math.PI/2,0x5c6661);
        for(const dx of [-4.1,3.9])batch.add('metal',post,x+dx,y(x+dx,z)+.44,z-dx*.21,.6,.27,.6,.07,.21,Math.PI/2,steel);
        block(x,z,10,.87,1.1);
      }
    }
  }else{
    const [x,z]=map.shelter;
    panel(map.shelter);
    shutter(map.shelter,x+2,z+3,4.5,3.12,'指定避難所');
    for(const s of [-1,1]){
      box(x+5.4,z+3+s*2.61,1.6,6.8,3.4,.3,0xaea8a2,'stone');
      block(x+5.4,z+3+s*2.61,6.8,3.4,.3,'concrete');
    }
    box(x+8.8,z+3,1.6,.25,3.4,5.4,0xc6c5bf,'stone');
    block(x+8.8,z+3,.25,3.4,5.4,'concrete');
    box(x+8.56,z+3,1.8,.12,1.5,1.5,0x36785d);
    box(x+8.48,z+3,1.8,.07,.35,1.13,chalk);
    box(x+8.48,z+3,1.8,.07,1.13,.35,chalk);
    for(const s of [-1,1]){
      box(x+5.6,z+3+s*2.29,.41,5.7,.26,.54,0xa79073);
      for(const dx of [3,5,7,8])box(x+dx,z+3+s*2.29,.18,.1,.54,.52,steel);
    }
    box(x+5.4,z+3,3.56,6.8,.38,5.6,steel);
    block(x+5.4,z+3,6.8,3.75,5.6,'metal',3.35);
    box(x+5.4,z+3,3.33,4,.07,.26,chalk,'glow');
    // Collapsed arcade with a surviving two-metre passage on the road centreline.
    for(const s of [-1,1]){
      for(let i=0;i<8;i++){
        const x=-267+i*2.2,z=s*(3.4+Math.cos(i)*.35);
        block(x,z,2.4,1.56,3.65,'concrete');
        box(x,z,.42,2.6,1.4,3.65,0xafa9a0,'stone',i*.045,.2*s);
        box(x,z,1.28,2.73,.47,3.18,0xd4cfc4,'stone',-.14,-s*.1,.1);
        for(const dx of [-.4,.4])box(x+dx,z,1.6,.03,.08,4,0x774d36,'metal',0,.14*s,.16);
      }
    }
    for(const x of [-266,-261,-256,-252]){
      box(x,0,2.36,.3,.27,7.15,steel,'metal',0,.04);
      box(x,0,2.66,4.7,.43,7.6,0xc6c2b9,'stone',.04,.04);
      block(x,0,4.65,2.87,7.6,'concrete',2.16);
      box(x-.19,0,2.32,.06,.09,2.2,0xffe5bd,'glow');
    }
    for(const [a,b] of [[-322,4],[-314,-4],[-285,6],[-239,-5],[-217,6],[-195,0]])barrier(a,b,3.4);
    for(const [a,b,n] of [[-333,-5,1],[-320,6,2],[-278,-5,2],[-242,6,1],[-208,-7,2],[-198,4,1],[-164,1,2]])crates(a,b,n);
  }
  for(const f of map.forks){
    const [x,z]=f.panel;
    panel(f.panel,f.shoot);
    shutter(f.panel,landing?-63:-177,z,landing?19:6,landing?6.4:3.8,
      landing?(z<0?'北ゲート':'南ゲート'):z<0?'診療所方面':'国道方面');
    tent(f.exit[0]+2,f.exit[1],landing?'先遣隊 集合地点':'救護所');
  }
  // Rubble is baked into the concrete batch. Keep the walkway and the
  // collision path free of anything larger than a boot.
  const shard=new THREE.SphereGeometry(1,5,3);
  const clusters=landing?[[-293,6],[-270,-11],[-249,12],[-221,6],[-175,-20],[-132,17],[-85,-52],[-85,46]]
    :[[-315,-4],[-287,6],[-266,-4],[-268,4],[-252,4],[-252,-5],[-238,-6],[-192,3]];
  for(const [x,z] of clusters){
    for(let i=0;i<32;i++){
      const px=x+Math.cos(i*8.47)*i*.24,pz=z+Math.sin(i*5.37)*i*.1;
      const r=.05+.12*(1+Math.sin(i*2.3)),h=r*(.3+.12*Math.cos(i));
      const tint=i%4===0?0x8a6246:i%3===0?0xb0aba3:0x535051;
      batch.add('stone',shard,px,y(px,pz)+h*.69,pz,r,h,r*.6,i*.04,i*.77,i*.08,tint);
    }
  }
  shard.dispose();batch.finish(root);post.dispose();
  const atlas=signAtlas(root,signs);
  return {
    solid,root,stations,
    update(dt){
      for(const g of gates){
        if(!((g.point===map.shelter&&route.step)||route.fork?.panel===g.point))continue;
        g.lift=Math.min(1,g.lift+dt*.68);
        const open=g.lift*g.lift*(3-2*g.lift);
        g.door.scale.y=Math.max(.02,1-open);
        g.door.position.y=g.body.y0=g.h+g.height*open;
        g.body.dead=g.lift===1;
      }
      for(const s of stations){
        if(!s.active&&(s.point===route.fork?.panel||route.step&&(s.point===map.shelter||s.point===map.relay))){
          s.active=true;s.display.open();
        }
      }
    },
    dispose(){
      root.removeFromParent();
      root.traverse(o=>o.geometry?.dispose());
      for(const s of stations){s.light.material.map?.dispose();s.light.material.dispose();}
      atlas?.dispose();Object.values(mats).forEach(m=>m.dispose());
    },
  };
}
