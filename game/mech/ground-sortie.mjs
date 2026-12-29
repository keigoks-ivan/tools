// Optional at load time. Reuse Zero's motion capture, AI, first-person rig and
// effects only on the two sorties that leave the cockpit.
import * as THREE from 'three';
import { createNvg } from './zero/nvg.mjs';
import { HumanKit } from './zero/human.js';
import { Pilot } from './zero/player.js';
import { Trooper, hearNoise, rayCapsule } from './zero/ai.js';
import { ViewModel } from './zero/viewmodel.js';
import { loadGuns } from './zero/guns.js';
import { loadArms } from './zero/arms.js';
import { FXL } from './zero/fxl.js';
import { GroundRoute, distance } from './ground-routes.mjs';
import { buildFootSite } from './ground-scenery.mjs';
import { GroundTeam, groundSpectacle } from './ground-team.mjs';
import { mountGroundControls, drawGround } from './ground-display.mjs';

const V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z);
const clamp=THREE.MathUtils.clamp;

// Route all effects through the active game's mixer, including pause and mute.
function footAudio(sound,player){
  return {
    swap:()=>sound.ui('click'),reload:(_,part)=>{if(part==='charge')sound.reload();else sound.ui('click');},
    scope:()=>sound.lockTick(),dry:()=>sound.ui('click'),holdBreath:()=>sound.ui('hover'),
    rifle:()=>sound.beam(),pistol:()=>sound.mg(player.pos),smg:()=>sound.mg(player.pos),
    bodyFall:p=>sound.enemyStep(p,.1),trooperStep:p=>sound.enemyStep(p,.045),
    radio:()=>sound.ui('hover'),enemyShot:p=>sound.mg(p),
  };
}

export async function loadGroundKit(){
  const [kit]=await Promise.all([HumanKit.load(new URL('./zero/assets/soldier.glb',import.meta.url).href),loadGuns(['smg','rifle','pistol']),loadArms()]);
  return {deploy:game=>new Sortie(game,kit)};
}

class Sortie {
  constructor(game,kit){
    this.game=game;
    const {scene,world,camera,combat,post,input}=game;
    this.route=new GroundRoute(combat.def.frontline==='landing');
    this.site=buildFootSite(world,scene,this.route);
    const solid=this.site.solid;
    const player=this.player=new Pilot(solid);
    this.restoreCamera={near:camera.near,fov:camera.fov,order:camera.rotation.order};
    this.pass={camera:post.cockpit.camera,scene:post.cockpit.scene};
    const view=new THREE.Scene();
    view.environment=scene.environment;
    post.cockpit.scene=view;
    post.cockpit.camera=new THREE.PerspectiveCamera(54,camera.aspect,.01,10);
    camera.near=.09;
    this.fxRoot=new THREE.Group(); scene.add(this.fxRoot);
    const fx=new FXL(this.fxRoot),audio=footAudio(game.audio,player);
    fx.setFog(scene.fog.color,scene.fog.density);
    this.nvg=createNvg(scene,post,game.audio);this.nvgGun={from:new THREE.Vector3(),to:new THREE.Vector3(),range:0};
    const vm=this.vm=new ViewModel(kit,view,audio,fx,{viewCamera:post.cockpit.camera});
    vm.g.rifle.visible=false;vm.g.smg.visible=true;vm.cur='smg';
    const G=this.G={kit,scene,solid,world,player,vm,fx,audio,t:0,nextId:1,enemies:[],grenades:[],
      playerEye:V(),aimDir:V(),ads:0,diff:{acc:1.05,dmg:.85},
      bolt:(p,d,speed,dmg)=>fx.bolts.push({p:p.clone(),dir:d.clone(),speed,dmg,len:1.5,w:.026,c:[3.6,.65,.16],life:2}),
      canShoot:e=>e.burst>0||G.enemies.filter(a=>a.burst>0&&!a.dead).length<3,
    };
    this.crew=new GroundTeam(G,this.route);
    this.mechStart=game.hero.root.position.clone();
    this.action=groundSpectacle(game,this.route,G);
    this.unmount=mountGroundControls(game.touchUI,input.touch.on);
    this.hit=0;this.dead=0;this.end=0;this.aboard=this.route.landing;
    this.revive();
    for(const b of solid.list)if(b.mat==='concrete'&&b.y1-b.y0<2){
      const x=b.x0-1.46,z=b.z0+.52;
      fx.decals.add(V(x,solid.ground(x,z)+.044,z),V(-.035,1,0).normalize(),1.4+Math.sin(x)*.8);
    }
    this.say(this.route.landing?'斑鳩　跳板一放就出發。白隼跟我從你們頭頂過。':'零號　避難所還有兩個人，我掩護！');
    player.onLand=k=>vm.land(k);
    player.onStep=k=>game.audio.enemyStep(player.pos,.04+.06*k);
    player.onShieldBreak=()=>game.audio.alert('low');
    for(const [x,z,x1,z1] of this.route.map.patrols){
      const e=new Trooper(G,{x,z,y:solid.ground(x,z),patrol:[[x1,z1],[x,z]],yaw:-Math.PI/2});
      G.enemies.push(e);e.s.update(1/60,true);
    }
    post.u.boot.value=1;
    for(const k of ['speed','overdrive','danger','damage','flash'])post.u[k].value=0;
  }
  revive(){
    const {player,G,route}=this;
    const [x,z]=route.respawn;
    player.reset(V(x,G.solid.ground(x,z),z),Math.PI/2);
    this.vm.refill();this.vm.ads=0;this.vm.resetHandling();this.vm.scoped=false;
    this.crouch=false;this.dead=0;this.grace=2.8;route.lock=0;
    G.fx.bolts.length=0;
    this.eye=player.eye.y;
  }
  say(line){
    this.radio=line;
    this.until=this.G.t+4.3;
  }
  step(use,panel){
    const {route,player,game}=this;
    const level=player.pos.y-this.G.solid.ground(player.pos.x,player.pos.z);
    if(!route.advance(player.pos,use,panel,this.crew.arrived,level))return;
    game.audio.ui('confirm');
    if(panel&&route.goals.length&&(panel===route.map.relay||panel===route.fork?.panel)){
      const [x,z]=panel;
      this.G.fx.explode(V(x,this.G.solid.ground(x,z)+1.3,z),.55);
    }
    const lines=route.landing?[
      '',
      '白隼　干擾消失！斑鳩，跟我去把岸防機引開。',
      '先遣隊　北閘接通艦隊，南閘能截住敵軍戰車。你選。',
      route.fork?.benefit,
      '先遣隊　我們去接閘門的電纜。你往堤內的聯絡道走。',
      route.fork?.level?'斑鳩　從樓梯上去，通訊台在二樓。':'白隼　管架塌了。蹲下，沿著管線走到底。',
      '先遣隊　收到！打開聯絡道，去路口引導蒼焰。',
      '零號　看到你們了，走！',
    ]:[
      '',
      '居民　裡面還有一個人！',
      '零號　幫我瞄準它，或拉警笛引開！',
      route.signal==='marked'?'零號　看到了。快過街！':'零號　它走了。快上車！',
      route.fork?.benefit,
      '救援隊　都上車了！',
    ];
    this.say(lines[route.step]);
  }
  fire(shot){
    const {G,vm,player,game}=this;
    const o=G.playerEye,d=G.aimDir.clone();
    const r=shot.spread*Math.sqrt(Math.random()),a=Math.random()*Math.PI*2;
    d.add(V(Math.sin(a)*r,Math.cos(a)*r,0).applyQuaternion(game.camera.quaternion)).normalize();
    const cover=G.solid.ray(o,d,shot.W.range);
    let range=cover?.t??shot.W.range,enemy=null,part;
    for(const e of G.enemies){
      if(!e.s.root.visible)continue;
      const hit=e.hitTest(o,d,range);
      if(hit){enemy=e;part=hit.part;range=hit.t;}
    }
    const end=o.clone().addScaledVector(d,range);
    const muzzle=vm.muzzleWorld(game.camera);
    G.fx.beam(muzzle,end,shot.weapon);G.fx.muzzle(muzzle,d,[.52,2.7,4.8]);
    hearNoise(G,player.pos,32,.8);
    if(enemy){
      const dmg=part==='head'?shot.W.head:part==='limb'?shot.W.limb:shot.W.dmg;
      enemy.damage(dmg,d,part,player.pos);game.audio.hitmarker();this.hit=.16;
      G.fx.impact(end,d.negate(),'armor',undefined,.58);
    }else if(cover){
      G.fx.impact(end,cover.n,cover.mat,undefined,.55);
      return cover.b?.panel;
    }
  }
  enemies(dt){
    const {G,player,game}=this;
    for(const e of G.enemies){
      const d=e.pos.distanceToSquared(player.pos);
      const show=d<135*135;
      e.s.root.visible=e.s.weapon.visible=show;
      if(!show)continue;
      e.elapsed=(e.elapsed||0)+dt;
      if(d<45*45||e.elapsed>=.075){e.update(e.elapsed);e.elapsed=0;}
    }
    const base=player.pos.clone();base.y+=.33;
    const bolts=G.fx.bolts;
    for(let i=bolts.length-1;i>=0;i--){
      const b=bolts[i],dist=b.speed*dt;
      const wall=G.solid.ray(b.p,b.dir,dist);
      const hit=rayCapsule(b.p,b.dir,base,G.playerEye,.31);
      if(hit>=0&&hit<(wall?.t??dist)){
        if(!this.grace&&!player.dead){
          player.damage(b.dmg);game.audio.hurt(.16,b.dir.x);
        }
        bolts.splice(i,1);
      }else if(wall||(b.life-=dt)<=0){
        if(wall)G.fx.impact(b.p.addScaledVector(b.dir,wall.t),wall.n,wall.mat,undefined,.4);
        bolts.splice(i,1);
      }else b.p.addScaledVector(b.dir,dist);
    }
  }
  tick(dt,c,t,shake,quality){
    const {G,vm,route,player:p,game,site}=this;
    const {camera,audio,input,world,post,fx}=game;
    G.t+=dt;this.hit=Math.max(0,this.hit-dt);this.grace=Math.max(0,this.grace-dt);
    const aboard=this.action.update(dt,p);
    if(aboard!==this.aboard)this.say('先遣隊　跳板已放下！開火擊毀橘色干擾器。');
    this.aboard=aboard;site.update(dt,this.crew.engineers);
    if(input.pressed('KeyC')||input.pressed('Tod'))this.crouch=!this.crouch;
    if((input.pressed('KeyB')||input.pressed('Tnvg'))&&!p.dead&&!route.done)this.nvg.toggle();
    if(c.boost)this.crouch=false;
    if(!p.dead&&!route.done){
      const factor=vm.scoped?.3:1-.3*vm.ads;
      p.update(dt,{...c,lookX:c.lookX*factor,lookY:c.lookY*factor,sprint:c.boost&&!c.fire,
        crouch:this.crouch||input.held('ControlLeft'),ads:c.lockHold});
    }
    if(route.landing){
      const bow=world.landingSite.ship.position.x;
      p.pos.x=clamp(p.pos.x,bow-46,aboard?bow-1.1:79);
      const side=p.pos.x< -318?14:clamp(34+(p.pos.x+173)*2,34,83);
      p.pos.z=clamp(p.pos.z,-side,side);
    }else{
      p.pos.x=clamp(p.pos.x,-347,-144);p.pos.z=clamp(p.pos.z,-11.8,11.8);
    }
    const bob=shake?.022*p.moveK*Math.sin(p.stepPh*Math.PI*2):0;
    this.eye=THREE.MathUtils.lerp(this.eye,p.pos.y+p.eyeH,1-Math.exp(-dt*28));
    camera.position.set(p.pos.x,this.eye+bob,p.pos.z);
    const swell=shake&&aboard?1-world.landingSite.progress:0;
    const roll=swell*(.053*Math.sin(G.t*1.47)+.019*Math.cos(G.t*3.15));
    camera.rotation.set(p.pitch+swell*.023*Math.sin(G.t*2.04),p.yaw+Math.PI,roll,'YXZ');
    camera.fov=THREE.MathUtils.lerp(72,vm.W.fov,vm.cur==='rifle'?Number(vm.scoped):vm.ads)+p.sprintK*3;
    camera.updateProjectionMatrix();camera.updateMatrixWorld();
    if(vm.viewCamera.aspect!==camera.aspect){vm.viewCamera.aspect=camera.aspect;vm.viewCamera.updateProjectionMatrix();}
    G.playerEye.copy(camera.position);camera.getWorldDirection(G.aimDir);
    G.ads=vm.ads;G.fx.quality=quality;
    audio.setListener(camera.position,G.aimDir);
    if(!p.dead&&!route.done){
      const shot=vm.update(dt,{fire:c.fire,ads:c.lockHold,reload:c.reload||c.shield,swap:input.pressed('KeyQ')||input.pressed('Tcannon'),
        swapTo:input.pressed('Digit1')?'rifle':input.pressed('Digit2')?'pistol':input.pressed('Digit3')?'smg':null,
        hold:c.boost},p,{x:c.lookX,y:c.lookY});
      const panel=shot?this.fire(shot):null;
      if(route.rescue)route.designate(dt,this.action.tracking(G.playerEye,G.aimDir,c.lockHold));
      if(!aboard)this.step(input.pressed('KeyE')||c.hardLock,panel);
      if(!route.done)this.enemies(dt);
    }
    this.crew.update(dt,aboard,site.passageOpen);
    if(p.dead&&(this.dead+=dt)>1.75){
      this.revive();this.say('重新集結，已開通的路線維持不變。');
    }
    if(route.done)this.end+=dt;
    vm.holder.visible=vm.arms.root.visible=!p.dead&&!vm.scoped;
    vm.light(camera,world.lightDir,null,!!G.solid.ray(G.playerEye,world.lightDir,32),dt);
    G.fx.update(dt);fx.update(dt);world.update(dt);world.followShadow(camera.position);
    audio.setIntensity(aboard?.48:p.hurtT<3?.95:route.step>=2?.73:.39);
    post.u.damage.value=Math.max(0,.43-p.hurtT);
    post.u.danger.value=p.hp<35?.48:0;
    post.u.boot.value=p.dead?Math.max(0,1-this.dead):Math.max(0,2.8-this.end)*.15;
    // 夜視鏡：雷射打到準心正前方
    const lit=this.nvg.on&&!p.dead&&!vm.scoped;
    if(lit){const g=this.nvgGun,h=G.solid.ray(G.playerEye,G.aimDir,90);g.range=h?h.t:90;for(const e of G.enemies){const q=e.dead||!e.hitTest?null:e.hitTest(G.playerEye,G.aimDir,g.range);if(q)g.range=q.t;}vm.muzzleWorld(camera,g.from);g.to.copy(G.playerEye).addScaledVector(G.aimDir,g.range);}
    this.nvg.update(dt,{ok:!p.dead&&!route.done,gun:lit?this.nvgGun:null});
    post.render(t);drawGround(this);
    if(this.end<2.8)return null;
    if(route.landing){
      // Place the pilot where the party has just seen Cangyan touch down.
      const m=game.combat.player,z=route.fork.exit[1]*.52;
      m.pos.set(47,world.height(47,z),z);
      m.yaw=game.hero.legYaw=Math.PI/2;
    }else{
      // Player.pos aliases hero.root.position. Only restore this on success.
      // On cancellation resetPlayer() has already chosen the next stage.
      const delta=this.mechStart.clone().sub(game.hero.root.position);
      game.hero.motion.carry(delta.x,delta.y,delta.z);
      game.hero.root.position.copy(this.mechStart);game.hero.legYaw=game.combat.player.yaw;
    }
    return route.fork.id;
  }
  dispose(){
    const {camera,post,hud}=this.game;
    this.unmount();this.crew.dispose();this.site.dispose();this.action.dispose();
    for(const e of this.G.enemies)e.dispose();
    this.vm.refill();
    // The weapon/arm pass shares the HumanKit textures, never dispose those.
    const owned=new Set();
    this.vm.holder.traverse(m=>{
      if(m.geometry)owned.add(m.geometry);
      if(m.isInstancedMesh){owned.add(m);owned.add(m.material);}
      if(m.userData.glow)owned.add(m.userData.glow);
      if(m.material?.map?.isCanvasTexture)owned.add(m.material);
    });
    for(const child of this.vm.arms.root.children)child.traverse(m=>{if(m.skeleton)owned.add(m.skeleton);});
    this.nvg.dispose();this.fxRoot.removeFromParent();
    this.fxRoot.traverse(m=>{
      if(m.geometry)owned.add(m.geometry);
      if(m.isInstancedMesh)owned.add(m);
      if(m.material){owned.add(m.material);if(m.material.map)owned.add(m.material.map);}
      const tex=m.material?.uniforms?.tex?.value;if(tex)owned.add(tex);
    });
    for(const obj of owned)obj.dispose();
    Object.assign(post.cockpit,this.pass);hud.clear();
    camera.near=this.restoreCamera.near;camera.fov=this.restoreCamera.fov;
    camera.rotation.order=this.restoreCamera.order;camera.updateProjectionMatrix();
  }
}
