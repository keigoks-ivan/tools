import * as T from '../../game/lib/three.module.js';
import {createFighter} from './fighter.js?v=talon-1';
import {createCarrier,createRaider} from './fleet.js?v=vector-1';
import {createOrbit} from './orbit.js?v=vector-1';
import {createScenery} from './scenery.js?v=vector-1';
import {Chase,Slipstream} from './flight.js?v=talon-1';
import {createOptics} from './optics.js?v=vector-1';
import {createNova} from './nova.js?v=vector-1';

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
    // Bake each ribbon's lateral coordinate once for a soft luminous core.
    const edge=new Float32Array(max*6);
    for(let i=0;i<edge.length;i+=6) edge.set([1,-1,1,-1,1,-1],i);
    geo.setAttribute('edge',new T.BufferAttribute(edge,1));
    this.mesh=new T.Mesh(geo,new T.MeshBasicMaterial({
      transparent:true,vertexColors:true,blending:T.AdditiveBlending,side:T.DoubleSide,depthWrite:false
    }));
    this.mesh.material.onBeforeCompile=shader=>{
      shader.vertexShader='attribute float edge; varying float sideDist;\n'+shader.vertexShader.replace(
        '#include <begin_vertex>','#include <begin_vertex>\nsideDist=edge;');
      shader.fragmentShader='varying float sideDist;\n'+shader.fragmentShader.replace(
        '#include <opaque_fragment>',
        'diffuseColor.a *= exp(-4.5*sideDist*sideDist);\n#include <opaque_fragment>');
    };
    this.mesh.frustumCulled=false;
    this.mesh.renderOrder=4;
    scene.add(this.mesh);
  }
  add(a,b,w,w2,color,alpha,endAlpha,head,tail){
    if(this.count+6>this.pos.count) return;
    const d=head ? tmp.copy(head).multiplyScalar(w) : tmp.subVectors(b,a).cross(a).setLength(w);
    const x=d.x,y=d.y,z=d.z;
    if(tail) d.copy(tail).multiplyScalar(w2);
    else d.multiplyScalar(w2/w);
    const dx=d.x,dy=d.y,dz=d.z;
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
    this.pos.addUpdateRange(0,this.count*3);
    this.rgba.addUpdateRange(0,this.count*4);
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
    this.optics=createOptics(this.renderer);
    this.nova=createNova(this.scene);
    this.orbit=createOrbit(this.scene,ready);
    this.scenery=createScenery(this.scene);
    this.fighter=createFighter();
    this.scene.add(this.fighter);
    this.fleet=Array.from({length:11},()=>createCarrier());
    const escort=createFighter(this.fighter);
    this.wing=Array.from({length:4},(_,i)=>i?escort.clone():escort);
    this.enemies=Array.from({length:9},()=>createRaider());
    this.boss=createCarrier(true);
    this.scene.add(...this.fleet,...this.wing,...this.enemies,this.boss);
    this.chase=new Chase();
    this.slipstream=new Slipstream();
    this.streaks=new Streaks(this.scene,2800);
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
    this.nova.reset();
    this.chase.reset();
    this.slipstream.reset();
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
  burst(p,v,big,hit,arc){
    if(!hit) this.nova.burst(p,v,big,arc);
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
    this.orbit.update(time,battle);
    if(battle) this.flight(time,dt,battle);
    else this.hangar(time);
    for(let i=this.flares;i<this.lights.length;i++) this.lights[i].visible=false;
    this.streaks.flush();
    this.scenery.update(time,battle?this.eye:null,this.aspect);
    // Draw scenery behind the dogfight so decorations can't hide a target.
    this.optics.begin();
    this.renderer.clear();
    this.camera.layers.set(1);
    this.renderer.render(this.scene,this.camera);
    this.renderer.clearDepth();
    this.camera.layers.set(0);
    this.renderer.render(this.scene,this.camera);
    this.optics.finish(battle?.boost,battle ? Math.max(battle.flare, battle.perfect*.7):0);
  }
  hangar(time){
    this.nova.reset();
    const a=this.aspect, tall=this.portrait;
    const camera=this.camera, hero=this.fighter;
    camera.position.set(0,0,0);
    camera.rotation.set(0,0,.027*Math.cos(time*.18));
    camera.fov=fov;
    camera.updateProjectionMatrix();
    const d=tall?18.65/a:Math.max(18.7,31.2/a);
    hero.position.copy(pos(tall?.471:.661,(tall?.485:.55)+.012*Math.cos(time*.57),d,a));
    hero.rotation.set(.473+.15*Math.sin(.29*time),.631+.296*Math.sin(.265*time),.048+.142*Math.cos(.25*time),'YXZ');
    hero.userData.update(time,.135+.135*Math.cos(time*.56));
    this.exhaust(.18,true);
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
  exhaust(amount,menu=false){
    const ship=this.fighter;
    const jets=ship.userData.wakes;
    for(let i=0;i<jets.length;i+=2) {
      const at=(anchor,d)=>anchor.clone().addScaledVector(forward,-d)
        .applyQuaternion(ship.quaternion).add(ship.position);
      const a=at(jets[i],0),b=at(jets[i],4+11*amount);
      this.streaks.add(a,b,.655,.28,[.04,.49,1],.14+.12*amount,0);
      this.light(a,2.17+amount,0x159fff,.27);
      if(menu) this.streaks.add(at(jets[i+1],0),at(jets[i+1],6),.023,.008,[.56,.84,1],.32,0);
    }
  }
  drawArcs(b,eye){
    const p=new V(), q=new V(), head=new V(), tail=new V();
    for(const a of b.arcs){
      const path=a.tail;
      if(!path.length) continue;
      const hot=a.i<4;
      const tint=hot ? [1,.27,.022] : [.28,.15,1];
      const core=hot ? [1,.93,.5] : [.66,.91,1];
      if(!a.done) {
        p.subVectors(path.at(-1).p,eye);
        const size=2+.08*p.length();
        this.light(p,size,hot?0xffb931:0x557dff);
        this.light(p,size*.49,0xffffdd);
      }
      const fade=t=>Math.max(0,1-(a.age-t)/.37)**1.7;
      for(let j=1;j<path.length;j++){
        const left=path[j-1], right=path[j];
        p.subVectors(left.p,eye);
        q.subVectors(right.p,eye);
        head.subVectors(right.p,(path[j-2]||left).p).cross(p).normalize();
        tail.subVectors((path[j+1]||right).p,left.p).cross(q).normalize();
        const alpha=fade(left.t), beta=fade(right.t);
        const w=(.16+p.length()*.005)*(.4+.6*alpha);
        const w2=(.16+q.length()*.005)*(.4+.6*beta);
        this.streaks.add(p,q,w*4,w2*4,tint,alpha*.58,beta*.58,head,tail);
        this.streaks.add(p,q,w*1.7,w2*1.7,tint,alpha,beta,head,tail);
        this.streaks.add(p,q,w,w2,core,alpha*1.4,beta*1.4,head,tail);
      }
    }
  }
  flight(time,dt,b){
    // Camera-relative rendering keeps trails stable however far the pilot travels.
    const cam=this.camera, player=this.fighter;
    const eye=this.chase.follow(cam,player,this.aspect,dt,b);
    this.nova.update(dt,eye,cam);
    this.drawArcs(b,eye);
    this.exhaust(Math.max(b.boost,b.flare*.68));
    this.slipstream.update(b,eye,player,cam,this.streaks);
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
      if(i>=formations[this.index].escorts) {ship.visible=false;return;}
      const t=b.time*(i<2?1:.67)+i*2.1;
      const desired=new V(side*(35+21*Math.cos(t*.4)+i*14),17*Math.sin(t*.69)-6,-56+52*Math.sin(t*.57)-i*17);
      // The lead pair overtakes the player and peels away on opposite sides.
      const pass=b.time-i*.72;
      const split=i<2 ? 1-T.MathUtils.smoothstep(pass,1.2,3.6) : 0;
      if(split>0) desired.lerp(new V(side*(this.portrait?10:16)*(1+.53*pass),
        2+pass*(i?10:-7),14-68*pass),split);
      desired.applyQuaternion(b.q).add(b.p);
      if(!ship.userData.path) ship.userData.path=desired;
      const path=ship.userData.path;
      path.lerp(desired,1-Math.exp(-dt*(2.4+5.6*split)));
      ship.position.subVectors(path,eye);
      ship.visible=ship.position.length()>18;
      ship.quaternion.copy(b.q);
      ship.rotateY(side*.33*Math.sin(t*.4));
      ship.rotateZ(Math.cos(t)*.45-side*split*.76);
      if(split>0) for(const i of [0,2]){
        const p=new V().copy(ship.userData.wakes[i]).applyQuaternion(ship.quaternion).add(ship.position);
        const q=new V(0,0,14).applyQuaternion(ship.quaternion).add(p);
        this.streaks.add(p,q,.91,.09,[.17,.62,1],split*.85,0);
      }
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
      const w=Math.min(2.1,.095+p.length()*.0031);
      this.streaks.add(p,q,w,w*.43,s.enemy?[1,.34,.09]:[.43,.94,1],1,.72);
      this.streaks.add(p,q,w*3.1,w*1.9,s.enemy?[1,.12,.02]:[.04,.5,1],.42,.03);
      this.light(p,w*17,s.enemy?0xff4b19:0x6ecaff);
    }
    this.sparks=this.sparks.filter(s=>s.t<s.life);
    this.blasts=this.blasts.filter(s=>s.t<s.life);
    for(const s of this.sparks) {
      s.t+=dt;
      s.p.addScaledVector(s.v,dt);
      const p=s.p.clone().sub(eye);
      const q=p.clone().addScaledVector(s.v,-.068);
      this.streaks.add(p,q,.372*s.scale,.055,[1,.46,.13],1-s.t/s.life,0);
    }
    for(const l of this.blasts) {
      l.t+=dt;
      l.p.addScaledVector(l.v,dt);
      const p=l.p.clone().sub(eye), t=l.t/l.life;
      this.light(p,(40+42*t)*l.scale,0xff600a,Math.max(0,1-t)*.58);
      this.light(p,(26+6*t)*l.scale,0xffdf96,Math.max(0,1-t*1.6)*.63);
      const w=(18+t*42)*l.scale;
      const right=new V(w,0,0).applyQuaternion(cam.quaternion);
      this.streaks.add(p.clone().sub(right),p.clone().add(right),.55,.47,[1,.61,.32],Math.max(0,.47-t),Math.max(0,.47-t));
    }
    this.eye=eye;
  }
}
