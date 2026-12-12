import * as T from '../../game/lib/three.module.js';
import {createFighter} from './fighter.js';
import {createCarrier,createRaider} from './fleet.js';
import {createOrbit} from './orbit.js?v=orbits-2';
import {createScenery} from './scenery.js';

const V=T.Vector3;
const tmp = new V(), forward = new V(0,0,-1);
// Keep the fleet at full strength near Earth, then leave room for each site.
const formations=[
  {escorts:4, preview:11, carriers:11, angle:0},
  {escorts:2, preview:6, carriers:4, angle:.41},
  {escorts:3, preview:8, carriers:6, angle:-.93},
  {escorts:2, preview:5, carriers:4, angle:1.15},
  {escorts:1, preview:3, carriers:2, angle:0},
  {escorts:3, preview:7, carriers:5, angle:-1.9}
];
const fov = 52;
const half = Math.tan(fov*Math.PI/360);
const pos = (x,y,d,a) => new V((x-.5)*2*d*half*a,(.5-y)*2*d*half,-d);

function glowMap(){
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=128;
  const ctx=canvas.getContext('2d');
  const g=ctx.createRadialGradient(64,64,0,64,64,64);
  for(const [p,a] of [[0,1],[.09,.96],[.18,.67],[.38,.22],[.7,.05],[1,0]])
    g.addColorStop(p,'rgba(255,255,255,'+a+')');
  ctx.fillStyle=g;
  ctx.fillRect(0,0,128,128);
  return new T.CanvasTexture(canvas);
}

// A dynamically batched set of camera-facing tapered ribbons.
class Streaks {
  constructor(scene,max){
    this.count=0;
    const geo=new T.BufferGeometry();
    const attribute=n=>new T.BufferAttribute(new Float32Array(max*6*n),n).setUsage(T.DynamicDrawUsage);
    this.pos=attribute(3);
    this.rgba=attribute(4);
    geo.setAttribute('position',this.pos);
    geo.setAttribute('color',this.rgba);
    this.mesh=new T.Mesh(geo,new T.MeshBasicMaterial({
      transparent:true,vertexColors:true,blending:T.AdditiveBlending,side:T.DoubleSide,depthWrite:false
    }));
    this.mesh.frustumCulled=false;
    this.mesh.renderOrder=4;
    scene.add(this.mesh);
  }
  add(a,b,w,w2,color,alpha,endAlpha){
    const d=tmp.subVectors(b,a).cross(a).setLength(w);
    const x=d.x,y=d.y,z=d.z;
    const dx=x*w2/w,dy=y*w2/w,dz=z*w2/w;
    let i=this.count;
    this.pos.setXYZ(i,a.x+x,a.y+y,a.z+z);
    this.pos.setXYZ(i+1,a.x-x,a.y-y,a.z-z);
    this.pos.setXYZ(i+2,b.x+dx,b.y+dy,b.z+dz);
    this.pos.setXYZ(i+3,a.x-x,a.y-y,a.z-z);
    this.pos.setXYZ(i+4,b.x+dx,b.y+dy,b.z+dz);
    this.pos.setXYZ(i+5,b.x-dx,b.y-dy,b.z-dz);
    for(let j=0;j<6;j++) this.rgba.setXYZW(i+j,...color,(j===0||j===1||j===3)?alpha:endAlpha);
    this.count+=6;
  }
  flush(){
    this.pos.needsUpdate=this.rgba.needsUpdate=true;
    this.mesh.geometry.setDrawRange(0,this.count);
    this.count=0;
  }
}

export class View {
  constructor(canvas,ready){
    this.renderer=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'});
    this.scene=new T.Scene();
    this.camera=new T.PerspectiveCamera(fov,1,.2,6500);
    this.renderer.autoClear=false;
    this.orbit=createOrbit(this.scene,ready);
    this.scenery=createScenery(this.scene);
    this.fighter=createFighter();
    this.scene.add(this.fighter);
    this.fleet=Array.from({length:11},()=>createCarrier());
    // Reuse the plated hull geometry and surface maps on the escort craft.
    this.wing=Array.from({length:4},()=>{
      return this.fighter.clone();
    });
    this.enemies=Array.from({length:9},()=>createRaider());
    this.boss=createCarrier(true);
    this.scene.add(...this.fleet,...this.wing,...this.enemies,this.boss);
    this.streaks=new Streaks(this.scene,1050);
    const texture=glowMap();
    this.lights=Array.from({length:72},()=>{
      const light=new T.Sprite(new T.SpriteMaterial({map:texture,blending:T.AdditiveBlending,transparent:true,depthWrite:false}));
      this.scene.add(light);
      return light;
    });
    this.sparks=[];
    this.blasts=[];
    this.flares=0;
    this.index=0;
    this.resize();
  }
  resize(){
    this.width=innerWidth;
    this.height=innerHeight;
    this.aspect=innerWidth/innerHeight;
    this.portrait=this.aspect<.95;
    this.camera.aspect=this.aspect;
    this.camera.updateProjectionMatrix();
    this.renderer.setPixelRatio(Math.min(devicePixelRatio,2,Math.sqrt(2450000/(innerHeight*innerWidth))));
    this.renderer.setSize(innerWidth,innerHeight,false);
    this.orbit.select(this.index,this.portrait);
  }
  select(i) {
    this.index=i;
    this.scenery.select(i);
    this.orbit.select(i,this.portrait);
  }
  start(){
    this.sparks.length=this.blasts.length=0;
    this.dust=Array.from({length:240},()=>new V().randomDirection().multiplyScalar(15+Math.random()*176));
    this.fleet.forEach((ship,i)=>{
      const a=i*2.4+formations[this.index].angle;
      const dist=200+i*95;
      ship.userData.base=new V(Math.cos(a)*dist*.71,Math.sin(a)*dist*.38+(i===0?27:0),-dist);
      ship.userData.v=new V(i%2?-8:10,0,-(15+i%4*7));
      ship.scale.setScalar(i%3===1?2.35:1.04);
      ship.rotation.set(-.09,i%2?.61:-.57,.16*Math.cos(i));
    });
    this.wing.forEach(ship=>{
      ship.scale.setScalar(1);
      ship.userData.path=null;
    });
  }
  burst(p,v,big,hit){
    const scale=hit?.21:big?2.9:1;
    this.blasts.push({p:p.clone(),v:v.clone().multiplyScalar(.46),t:0,life:hit?.17:big?2:.93,scale});
    for(let i=0;i<(hit?5:big?126:54);i++){
      const fly=new V().randomDirection().multiplyScalar((12+Math.random()*53)*Math.sqrt(scale));
      this.sparks.push({p:p.clone(),v:fly.addScaledVector(v,.39),t:0,life:(.4+Math.random()*.9)*Math.sqrt(scale),scale});
    }
    if(this.sparks.length>410) this.sparks.splice(0,this.sparks.length-410);
  }
  light(p,size,color,alpha=1){
    const l=this.lights[this.flares++];
    if(!l) return;
    l.position.copy(p);
    l.scale.setScalar(size);
    l.material.color.set(color);
    l.material.opacity=alpha;
    l.visible=true;
  }
  display(time,dt,battle){
    this.flares=0;
    this.orbit.update(time);
    if(battle) this.flight(time,dt,battle);
    else this.hangar(time);
    for(let i=this.flares;i<this.lights.length;i++) this.lights[i].visible=false;
    this.streaks.flush();
    this.scenery.update(time,battle?this.eye:null,this.aspect);
    // Draw scenery behind the dogfight so decorations can't hide a target.
    this.renderer.clear();
    this.camera.layers.set(1);
    this.renderer.render(this.scene,this.camera);
    this.renderer.clearDepth();
    this.camera.layers.set(0);
    this.renderer.render(this.scene,this.camera);
  }
  hangar(time){
    const a=this.aspect, tall=this.portrait;
    const camera=this.camera, hero=this.fighter;
    camera.position.set(0,0,0);
    camera.rotation.set(0,0,.027*Math.cos(time*.18));
    camera.fov=fov;
    camera.updateProjectionMatrix();
    const d=tall?14.9/a:Math.max(12.7,23.95/a);
    hero.position.copy(pos(tall?.49:.67,(tall?.485:.55)+.012*Math.cos(time*.57),d,a));
    hero.rotation.set(.39+.067*Math.sin(.29*time),.39+.115*Math.sin(.22*time),.02+.085*Math.cos(.25*time),'YXZ');
    hero.userData.update(time,.32);
    this.exhaust(.18);
    const line=[
      [.917,.194,279,.52,1.62], [.481,.414,485,.56,.58], [.635,.341,602,.9,.55],
      [.488,.27,910,.83,.51], [.159,.494,1511,.8,.73], [.72,.285,1352,.61,.61],
      [.77,.391,960,.34,.42], [.99,.335,622,1.04,.54], [.448,.487,900,.95,.56],
      [.086,.53,745,.94,.65], [.545,.394,1220,.2,.48]
    ];
    this.fleet.forEach((ship,i)=>{
      ship.visible=!this.index || (i>=3 && i<formations[this.index].preview);
      if(!ship.visible) return;
      let [x,y,dist,angle,scale]=line[i];
      if(tall && !i) {x=.926;y=.292;scale=.61;}
      if(tall && i===2) {x=.769;y=.393;scale=.28;}
      if(tall && i===1) {x=.031;y=.369;scale=.32;}
      ship.position.copy(pos(x+.013*Math.sin(time*.13-i*2),y+.011*Math.sin(.23*time+i),dist,a));
      ship.rotation.set(i%2?.09:.103,angle,.02+.12*Math.cos(i),'YXZ');
      ship.scale.setScalar(scale*(tall?1:a/1.65));
    });
    this.wing.forEach((ship,i)=>{
      ship.visible=i<formations[this.index].escorts;
      if(!ship.visible) return;
      const [x,y,d]=[[.485,.585,124],[.448,.625,237],[.89,.438,161],[.844,.42,215]][i];
      ship.position.copy(pos(x+.024*Math.sin(time*.23+i),y+.022*Math.cos(time*.26+i),d,a));
      ship.rotation.set(-.08,.78,-.39+.1*Math.cos(time*.62+i),'YXZ');
      ship.scale.setScalar(tall?.44:1);
    });
    this.enemies.forEach(s=>s.visible=false);
    this.boss.visible=false;
  }
  exhaust(amount){
    const ship=this.fighter;
    for(const side of [-1,1]) {
      const at=(x,y,z)=>new V(x*side,y,z).applyQuaternion(ship.quaternion).add(ship.position);
      const a=at(1.1,0,4),b=at(1.1,0,8+12*amount);
      for(let i=1;i<=7;i++) {
        this.streaks.add(a,b,.108*i,.038*i,[.12,.41,1],.128-.016*i,0);
      }
      this.light(a,3.5+amount,0x58bcff,.82);
      if(amount>.01) this.streaks.add(at(4.96,-.23,3.12),at(4.96,-.23,8+14*amount),.018,.008,[.56,.84,1],amount*.72,0);
    }
  }
  flight(time,dt,b){
    // Camera-relative rendering keeps trails stable however far the pilot travels.
    const cam=this.camera, player=this.fighter, tall=this.portrait;
    const launch=Math.max(0,1-b.time/1.25)**3;
    cam.quaternion.copy(b.q);
    cam.rotateZ(b.bank*.32);
    if(b.shock>0) {
      cam.rotateX(b.shock*.026*Math.sin(b.time*72));
      cam.rotateY(b.shock*.021*Math.cos(b.time*61));
    }
    cam.fov=55+10*b.boost+launch*9;
    cam.updateProjectionMatrix();
    const dist=(tall?18.2/this.aspect:Math.max(21,30/this.aspect))-launch*5;
    const back=new V(0,dist*(tall?.18:.251),dist).applyQuaternion(cam.quaternion);
    const eye=b.p.clone().add(back);
    player.position.copy(back).negate();
    player.quaternion.copy(b.q);
    player.rotateZ(b.bank+b.roll);
    player.rotateX(.13+b.pitch*.115);
    player.rotateY(-b.yaw*.13);
    player.userData.update(time,b.boost);
    this.exhaust(b.boost);
    this.fleet.forEach((ship,i)=>{
      if(this.index && (i<2 || i>=formations[this.index].carriers)) {
        ship.visible=false;
        return;
      }
      const {base,v}=ship.userData;
      base.addScaledVector(v,dt);
      if(base.distanceTo(b.p)>1740) {
        const angle=time+i*3.81;
        base.set(Math.cos(angle)*935,Math.sin(angle)*576,-1210).applyQuaternion(b.q).add(b.p);
        v.copy(forward).applyQuaternion(b.q).multiplyScalar(27);
        ship.quaternion.copy(b.q);
        ship.rotateY(i%2?.61:-.76);
      }
      ship.position.subVectors(base,eye);
      ship.visible=ship.position.length()>ship.scale.x*57;
    });
    this.wing.forEach((ship,i)=>{
      const side=i%2?-1:1;
      const t=b.time*(i<2?1:.67)+i*2.1;
      const desired=new V(side*(35+21*Math.cos(t*.4)+i*14),17*Math.sin(t*.69)-6,-56+52*Math.sin(t*.57)-i*17);
      desired.applyQuaternion(b.q).add(b.p);
      if(!ship.userData.path) ship.userData.path=desired;
      const path=ship.userData.path;
      path.lerp(desired,1-Math.exp(-dt*2.4));
      ship.position.subVectors(path,eye);
      ship.visible=ship.position.length()>26 && i<formations[this.index].escorts;
      ship.quaternion.copy(b.q);
      ship.rotateY(side*.33*Math.sin(t*.4));
      ship.rotateZ(Math.cos(t)*.45);
    });
    this.enemies.forEach(s=>s.visible=false);
    this.boss.visible=false;
    b.foes.forEach(f=>{
      const ship=f.big ? this.boss : this.enemies[f.id];
      ship.visible=true;
      ship.position.subVectors(f.p,eye);
      ship.scale.setScalar(f.elite?1.33:1);
      ship.quaternion.setFromUnitVectors(forward,f.v.clone().normalize());
      ship.rotateZ(f.big?.1:.52*Math.sin(b.time+f.seed));
      if(f.flash) this.light(ship.position,f.big?77:19,0xff9944,f.flash*8);
    });
    for(const s of b.shots){
      const p=s.p.clone().sub(eye), q=p.clone().addScaledVector(s.v,s.enemy?-.044:-.027);
      const w=Math.min(1.3,.064+p.length()*.002);
      this.streaks.add(p,q,w,w*.43,s.enemy?[1,.34,.09]:[.43,.94,1],1,.72);
      this.streaks.add(p,q,w*3.1,w*1.9,s.enemy?[1,.12,.02]:[.04,.5,1],.42,.03);
      this.light(p,w*17,s.enemy?0xff4b19:0x6ecaff);
    }
    const dustMotion=forward.clone().applyQuaternion(b.q);
    for(const p of this.dust) {
      p.addScaledVector(dustMotion,-b.speed*dt);
      if(p.lengthSq()>40000) p.randomDirection().multiplyScalar(100).addScaledVector(dustMotion,75);
      const q=p.clone().addScaledVector(dustMotion,-.44-4.2*b.boost);
      const w=.009+p.length()*.00086;
      this.streaks.add(p,q,w,w*.52,[.76,.88,1],(.42+b.boost*.5)*Math.min(1,p.length()/22),0);
    }
    this.sparks=this.sparks.filter(s=>s.t<s.life);
    this.blasts=this.blasts.filter(s=>s.t<s.life);
    for(const s of this.sparks) {
      s.t+=dt;
      s.p.addScaledVector(s.v,dt);
      const p=s.p.clone().sub(eye);
      const q=p.clone().addScaledVector(s.v,-.068);
      this.streaks.add(p,q,.225*s.scale,.035,[1,.46,.13],1-s.t/s.life,0);
    }
    for(const l of this.blasts) {
      l.t+=dt;
      l.p.addScaledVector(l.v,dt);
      const p=l.p.clone().sub(eye), t=l.t/l.life;
      this.light(p,(40+42*t)*l.scale,0xff600a,Math.max(0,1-t));
      this.light(p,(26+6*t)*l.scale,0xffdf96,Math.max(0,1-t*1.6));
      const w=(18+t*42)*l.scale;
      const right=new V(w,0,0).applyQuaternion(cam.quaternion);
      this.streaks.add(p.clone().sub(right),p.clone().add(right),.55,.47,[1,.61,.32],Math.max(0,.47-t),Math.max(0,.47-t));
    }
    this.eye=eye;
  }
}
