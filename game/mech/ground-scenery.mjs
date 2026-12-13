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
    for(const b of world.nearBoxes(-132,0,230,[])){
      if(b.x1< -350||b.x0>84||b.z0>90||b.z1< -90||b.top<0)continue;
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
function controlFace(shoot,label,states){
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
    c.fillText(states?states[done?1:0]:done?(shoot?'停止':'開放'):(shoot?'作動中':'ロック中'),192,117);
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
  function panel(point,shoot=false,level=0,label,states) {
    const [x,z]=point,h=level+(shoot?1.63:1.28);
    const hit=block(x,z,.84,h+.56,1.19);
    hit.panel=point;
    box(x,z,level+.4,.47,.96,.73,steel);
    box(x,z,level+.08,1.06,.15,1.53,face);
    box(x,z,h,.75,1.18,1.16,steel);
    box(x-.38,z,h,.06,1.04,1.06,shoot?orange:0x348894);
    box(x-.425,z,h,.04,.65,.89,0x102533);
    for(let k=0;k<6;k++)box(x-.405,z-.3+k*.12,h-.44,.043,.11,.052,steel);
    for(const p of [-1,1])box(x-.415,z+p*.5,h+.46,.05,.1,.06,chalk);
    const display=controlFace(shoot,label??(point===map.relay?'通信妨害装置':point===map.shelter?'避難所':'ゲート制御'),states);
    const light=new THREE.Mesh(new THREE.PlaneGeometry(.78,.41),display.mat);
    light.rotation.y=-Math.PI/2;
    light.position.set(x-.46,y(x,z)+h,z);
    root.add(light);
    stations.push({point,light,h,shoot,display,level});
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
    barrier(...map.hurdle,1.38,.91);
    // Both stations are visible from the inner harbour road. The northern
    // signal hut has a real first floor, the southern line is below the pipes.
    const [north,south]=map.forks;
    panel(north.console,false,3,'港湾通信所',['通信途絶','接続完了']);
    panel(south.console,false,0,'車両管制室',['稼働中','停止']);
    const ramp=block(14,-18,8,3,3.6,'metal',0);
    ramp.ramp={axis:'x',dir:1};
    for(let i=0;i<18;i++){
      const x=10+(i+.5)*8/18,h=(i+1)/6;
      box(x,-18,h-.09,.45,.18,3.6,steel);
      box(x-.2,-18,h,.049,.032,3.55,i%3?face:orange);
    }
    box(14,-18,1.36,8.55,.28,3.73,steel,'metal',.359);
    box(23,-18,2.82,10,.36,6.6,face);
    block(23,-18,10,3,6.6,'metal',2.64);
    for(const side of [-1,1]){
      const z=-18+side*1.8;
      block(14,z,8,4,.13);
      for(let i=0;i<=4;i++)box(10+2*i,z,.48+.75*i,.08,1.05,.08,orange);
      for(const h of [.48,.99])box(14,z,1.5+h,8.57,.075,.075,orange,'metal',.359);
      for(const x of [18.3,22.9,27.7]){
        const zz=-18+side*3;
        box(x,zz,3,.24,6.2,.24,steel);block(x,zz,.25,6.2,.25);
        box(x,zz,2.64,.61,.15,.56,orange);
      }
      const wall=-18+side*3.07;
      box(23,wall,3.55,9.5,1.1,.22,0x91a3a1);
      box(23,wall,4.87,9.55,1.56,.12,face,'glass');
      for(let x=19;x<28;x+=1.5)box(x,wall,4.88,.082,1.6,.21,chalk);
      block(23,wall,10,6,.23,'metal',3);
      for(let i=0;i<4;i++){
        const x=11+i*5.4,z=18+side*2.4;
        box(x,z,1.83,.35,3.8,.35,steel);
        box(x,z,.41,.53,.8,.53,0x929995,'stone');
        box(x,z,1.2,.39,.41,.39,orange);
      }
      box(19,18+side*2.4,1.24,16.7,2.47,.15,0x617478);
      block(19,18+side*2.4,16.7,3.61,.34);
      for(const h of [1.4,1.98,2.59]){
        const z=18+side*2.04;
        batch.add('metal',post,19,y(19,z)+h,z,.18,16.4,.18,0,0,Math.PI/2,h<1.6?0x935034:face);
        for(let x=12;x<27;x+=3)batch.add('metal',post,x,y(x,z)+h,z,.21,.16,.21,0,0,Math.PI/2,steel);
        batch.add('metal',post,10.8,y(10.8,z)+h,z,.254,.14,.254,0,0,Math.PI/2,steel);
        batch.add('metal',post,10.725,y(10.8,z)+h,z,.164,.02,.164,0,0,Math.PI/2,0x232b30);
        for(let i=0;i<6;i++){
          const a=i*Math.PI/3;
          box(10.71,z+.21*Math.sin(a),h+.21*Math.cos(a),.045,.034,.034,chalk);
        }
      }
    }
    box(23,-18,5.92,10.74,.51,7.16,steel);
    block(23,-18,10.7,6.2,7.15,'metal',5.66);
    box(22,-18,5.62,5.46,.09,.31,chalk,'glow');
    // Exit stairs run in the direction of travel. Both approaches feed the
    // same gate without making either squad double back through the terminal.
    const down=block(32,-18,8,3,3.6,'metal',0);
    down.ramp={axis:'x',dir:-1};
    for(let i=0;i<18;i++){
      const x=36-(i+.5)*8/18,h=(i+1)/6;
      box(x,-18,h-.09,.45,.18,3.6,steel);
      box(x+.2,-18,h,.049,.032,3.55,i%3?face:orange);
    }
    box(32,-18,1.36,8.55,.28,3.73,steel,'metal',-.359);
    for(const side of [-1,1]){
      const z=-18+side*1.8;
      block(32,z,8,4,.13);
      for(let i=0;i<=4;i++)box(36-2*i,z,.48+.75*i,.08,1.05,.08,orange);
      for(const h of [.48,.99])box(32,z,1.5+h,8.57,.075,.075,orange,'metal',-.359);
      box(27.85,-18+side*2.4,4.42,.21,2.94,1.2,face);
      block(27.85,-18+side*2.4,.21,5.92,1.2,'metal',3);
    }
    for(const z of [-20.35,-15.65]){
      box(26.4,z,3.66,1.23,1.28,1.52,steel);
      for(let i=0;i<5;i++){
        box(25.77,z,3.22+i*.22,.07,.16,1.37,face);
        box(25.71,z+.49,3.22+i*.22,.05,.055,.15,orange,'glow');
      }
      block(26.4,z,1.23,4.3,1.52,'metal',3);
    }
    // A signal antenna is visible above the control house from the beach.
    for(const side of [-1,1])box(24,-18+side*.85,9,.16,6.8,.16,steel,'metal',0,-side*.21);
    for(let i=0;i<6;i++)box(24,-18,6.2+i, .14,.16,3.12-i*.43,orange);
    box(24,-18,12.28,.26,.29,.26,orange,'glow');
    for(let i=0;i<4;i++){
      const x=11+i*5.4;
      box(x,18,3.58,.52,.4,5.31,steel);
      box(x,18,3.33,.25,.096,2,chalk,'glow');
    }
    box(19,18,3.85,17.35,.16,5.48,face);
    block(19,18,17.35,3.94,5.48,'metal',3.32);
    // Leave a continuous crouch-height gap under the fallen pipe rack.
    for(let i=0;i<4;i++){
      const x=14+i*.69;
      batch.add('metal',post,x,y(x,18)+1.8,18,.33,4.48,.33,Math.PI/2,0,0,i%2?0x8f4b29:steel);
      for(const z of [16.74,19.26])batch.add('metal',post,x,y(x,18)+1.8,z,.38,.16,.38,Math.PI/2,0,0,face);
    }
    block(15,18,2.8,3.55,4.8,'metal',1.39);
    for(const h of [2.24,2.93])box(15,18,h,2.86,.66,4.6,steel);
    box(13.54,18,2.36,.1,.39,4.6,orange);
    for(let i=-3;i<4;i++)box(13.47,18+i*.6,2.36,.08,.45,.27,steel,'metal',0,.42);
    signs.push(['港湾通信所 ↑',17.59,y(18,-18)+5.91,-18,-Math.PI/2,5.3],
      ['配管点検通路',10.67,y(11,18)+3.64,18,-Math.PI/2,5],
      ['頭上注意',13.43,y(14,18)+2.84,18,-Math.PI/2,3]);
    // Service walk and two cantilevered watch posts on the seaward face.
    const wall=-55.6;
    box(wall,0,11,3.15,.38,82,face);
    for(let i=-10;i<=10;i++){
      const z=i*3.98;
      box(wall-1.43,z,11.66,.1,1.24,.1,steel);
      if(i%2)box(wall,z,9.51,.28,3.97,.29,steel,'metal',-.78);
    }
    for(const h of [11.69,12.25])box(wall-1.43,0,h,.11,.105,80,orange);
    for(const side of [-1,1]){
      const z=side*33;
      box(wall,z,14.14,4.25,5.98,10.58,0x768488);
      box(wall-2.14,z,15.08,.17,2.44,9.86,face,'glass');
      box(wall,z,17.31,5.71,.47,11.08,steel);
      box(wall-2.52,z,16.93,.27,.13,4.1,chalk,'glow');
      for(let i=-3;i<=3;i++)box(wall-2.2,z+i*1.56,15.02,.23,2.53,.096,steel);
      for(const h of [12.55,13.1])box(wall-2.15,z,h,.25,.23,10.62,orange);
      const mast=z-side*3;
      box(wall,mast,20.85,.21,7.1,.21,steel);
      for(let i=0;i<4;i++)box(wall,mast,23.1-i*.85,.19,.14,1.8+i*.64,chalk);
      box(wall,mast,24.54,.28,.34,.28,orange,'glow');
      signs.push([side<0?'← 北ゲート':'南ゲート →',wall-1.67,y(wall,0)+10.78,side*15,-Math.PI/2,13.5]);
      // Cable reels and latch rails at the gate where the team stops.
      const foot=side*10;
      for(const x of [37.8,38.51]){
        batch.add('metal',post,x,y(x,foot)+.54,foot,.53,.112,.53,0,0,Math.PI/2,0xa7794c);
        batch.add('metal',post,x-.071,y(x,foot)+.54,foot,.11,.16,.11,0,0,Math.PI/2,steel);
      }
      batch.add('metal',post,38.12,y(38,foot)+.54,foot,.42,.64,.42,0,0,Math.PI/2,0x2b3336);
      block(38.12,foot,.97,1.05,1.05);
      box(40.35,foot,.056,4.34,.07,.11,steel);
    }
    for(const [x,z,w] of [[-8,-53,5],[-10,54,4],[7,38,5],[9,-42,6],[31,-23,5],[32,12,4],[51,-17,5],[60,14,6]])barrier(x,z,w);
    for(const [x,z,n] of [[-1,47,2],[2,-51,2],[22,-25,2],[19,25,2],[36,4,1],[51,-2,2],[61,2,1]])crates(x,z,n);
    shutter(map,43,0,24,7.5,'外港連絡道');
    for(const side of [-1,1])tent(68,side*8,'先遣隊 集合地点');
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
    panel(map.siren,false,0,'防災無線',['待機中','放送中']);
    const [sx,sz]=map.siren;
    batch.add('metal',post,sx+.62,y(sx,sz)+3.6,sz,.105,7.7,.105,0,0,0,steel);
    const horn=new THREE.CylinderGeometry(.4,.11,.64,10,1,true);
    for(const side of [-1,1])for(const dy of [6,6.9]){
      batch.add('metal',horn,sx+.62,y(sx,sz)+dy,sz+side*.46,1,1,1,side*1.79,0,0,chalk);
      batch.add('metal',post,sx+.62,y(sx,sz)+dy-.047,sz+side*.72,.27,.03,.27,Math.PI/2,0,0,steel);
    }
    horn.dispose();
    box(sx+.62,sz,7.52,.24,.25,.24,orange,'glow');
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
    // The two roads diverge at an ambulance inspection island, with a
    // covered dispatch booth between them and a common canopy roof.
    box(-176,0,4.92,8.46,.41,23.28,steel);
    box(-180.28,0,4.84,.12,.5,23.28,chalk);
    box(-180.39,0,4.61,.12,.16,23.29,0x3e7670);
    box(-176,0,1.17,5.08,2.34,5.18,0x73918e);
    box(-176,0,3.18,4.92,1.95,5,face,'glass');
    block(-176,0,5.06,4.78,5.24,'concrete');
    block(-176,0,8.42,5.14,23.24,'metal',4.71);
    for(let i=-2;i<=2;i++)box(-178.51,i*1.17,3.1,.17,1.86,.083,chalk);
    for(const h of [2.34,4.04,4.46])box(-176,0,h,5.43,.17,5.51,steel);
    box(-178.58,0,1.12,.13,1.41,.5,chalk);
    box(-178.58,0,1.12,.13,.5,1.4,chalk);
    for(const side of [-1,1]){
      box(-176,side*10.72,2.44,.48,4.84,.42,steel);
      box(-176,side*10.72,.68,.76,1.47,.71,orange);
      block(-176,side*10.72,.76,4.84,.72);
      box(-176,side*7,4.65,5,.13,.19,chalk,'glow');
      box(-176,side*7,5.36,2.4,.47,2.4,face);
    }
    signs.push(['緊急車両専用',-178.75,y(-176,0)+4.4,0,-Math.PI/2,4.96]);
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
    if(!landing)tent(f.exit[0]+2,f.exit[1],'救護所');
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
    get passageOpen(){return landing&&gates[0].lift>.5;},
    update(dt,engineers=false){
      for(const g of gates){
        if(g.point===map){
          if(!route.final&&!route.done||!engineers)continue;
        }else if(!((g.point===map.shelter&&route.step)||route.fork?.panel===g.point))continue;
        g.lift=Math.min(1,g.lift+dt*.68);
        const open=g.lift*g.lift*(3-2*g.lift);
        g.door.scale.y=Math.max(.02,1-open);
        g.door.position.y=g.body.y0=g.h+g.height*open;
        g.body.dead=g.lift===1;
      }
      for(const s of stations){
        if(!s.active&&(s.point===route.fork?.panel||route.step&&(s.point===map.shelter||s.point===map.relay)||
          s.point===map.siren&&route.signal==='decoy'||s.point===route.fork?.console&&route.step>=6)){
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
