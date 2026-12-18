import * as T from 'three';
import { soldier, joints } from './wardrobe.js';
import { bake, frameAt } from './rig.js';
import { rankMaterial, rankShadow, HAIR, LEATHER, CLOTH } from './forge.js';
import { steed } from '../changan-demons/steed.js';
import { bodies, call, dummy, drill, gear, bodyMaterial, bodyShadow } from './muster.js';
import { fit } from './sculpt.js';

const {PI,min,max,hypot}=Math;
export const colours={tang:new T.Color(0xa3231a),yan:new T.Color(0x2c3d52),tib:new T.Color(0xa87420)};
const takes={
  spear:{idle:'azureIdle',run:'azureRun',attack:'moCut'},
  guard:{idle:'idle',run:'run',attack:'slash1'},
  blade:{idle:'azureIdle',run:'azureRun',attack:'azureSweep'},
  archer:{idle:'jadeIdle',run:'jadeRun',attack:'jadeShot'},
  folk:{idle:'idle',run:'run',attack:'idle'}
};

// Ride the horse in place for one stride and write down every joint, horse and rider together.
function bakeRide(rig,material){
  const root=new T.Group(),model=rig.make();root.add(model);
  const mount=steed(root,model,material),horse=root.getObjectByName('踏風');
  const bones=joints.map(n=>rig.bone(model,n)),mixer=new T.AnimationMixer(model),m=new T.Matrix4(),inv=new T.Matrix4();
  const rows={man:[],horse:[]},moves={};
  const carrier=new T.Group();root.add(carrier);
  // steed() moves its horse in the space of root, so let the "hero" be a child that travels.
  root.remove(model);carrier.add(model);
  const put=(list,bs,inverses)=>{
    const row=new Float32Array(bs.length*12);
    bs.forEach((b,j)=>{m.multiplyMatrices(inv,b.matrixWorld).multiply(inverses[j]);const e=m.elements;for(let r=0;r<3;r++)for(let c=0;c<4;c++)row[j*12+r*4+c]=e[c*4+r]});
    list.push(row);
  };
  function take(name,clip,frames,speed,time,loop){
    mixer.stopAllAction();const a=mixer.clipAction(rig.clips.get(clip));a.reset().play();
    const state={mounted:true,hero:{action:speed?'run':'idle'}};
    carrier.position.set(0,0,0);horse.position.set(0,0,0);
    for(let i=0;i<40;i++){mount.restore();carrier.position.y=0;carrier.position.z+=speed/40*.1;mixer.setTime(0);mount.update(state,carrier,speed?.1/4:.1)}
    moves[name]={start:rows.man.length,count:frames,duration:time,loop};
    for(let i=0;i<=frames;i++){
      mount.restore();carrier.position.y=0;
      if(i)carrier.position.z+=speed?3.88/frames:0;
      mixer.setTime(a.getClip().duration*i/frames*.98);
      mount.update(state,carrier,time/frames);
      root.updateMatrixWorld(true);
      inv.makeTranslation(0,0,-carrier.position.z);
      put(rows.man,bones,rig.inverses);put(rows.horse,horse.skeleton.bones,horse.skeleton.boneInverses);
    }
  }
  take('run','idle',20,9,.44,true);take('idle','idle',20,0,2,true);take('attack','slash1',18,9,.7,false);
  const texture=list=>{
    const w=list[0].length/4,data=new Float32Array(w*4*list.length);list.forEach((r,i)=>data.set(r,i*w*4));
    const t=new T.DataTexture(data,w,list.length,T.RGBAFormat,T.FloatType);t.needsUpdate=true;return t;
  };
  const geometry=horse.geometry.clone(),p=geometry.attributes.pattern,n=p.count,dye=new Float32Array(n);
  for(let i=0;i<n;i++){const k=p.getZ(i);p.setZ(i,k<0?HAIR:k>3?LEATHER:CLOTH);p.setX(i,p.getX(i)*.4);p.setY(i,p.getY(i)*.4)}
  geometry.setAttribute('dye',new T.BufferAttribute(dye,1));
  return {man:texture(rows.man),horse:texture(rows.horse),moves,geometry};
}

class Rank{
  constructor(scene,geometry,bones,size,shadow,paint=rankMaterial(bones),shade=rankShadow(bones)){
    this.size=size;this.n=0;
    const g=geometry;
    this.march=new T.InstancedBufferAttribute(new Float32Array(size*4),4).setUsage(T.DynamicDrawUsage);
    this.badge=new T.InstancedBufferAttribute(new Float32Array(size*3),3).setUsage(T.DynamicDrawUsage);
    g.setAttribute('march',this.march);g.setAttribute('badge',this.badge);
    this.mesh=new T.InstancedMesh(g,paint,size);
    this.mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    this.mesh.frustumCulled=false;this.mesh.castShadow=shadow;this.mesh.receiveShadow=true;
    this.mesh.customDepthMaterial=shade;
    scene.add(this.mesh);
  }
  clear(){this.n=0}
  push(matrix,f,flash,colour){
    if(this.n>=this.size)return false;
    const i=this.n++;this.mesh.setMatrixAt(i,matrix);
    this.march.setXYZW(i,f[0],f[1],f[2],flash);this.badge.setXYZ(i,colour.r,colour.g,colour.b);return true;
  }
  flush(){
    this.mesh.count=this.n;this.mesh.visible=this.n>0;
    if(this.n){this.mesh.instanceMatrix.needsUpdate=this.march.needsUpdate=this.badge.needsUpdate=true}
  }
}

// A sculpted body with its weapon (and shield): pieces that always march together.
class Band{
  constructor(...parts){this.parts=parts}
  clear(){for(const p of this.parts)p.clear()}
  push(matrix,f,flash,colour,tint){
    if(!this.parts[0].push(matrix,f,flash,tint))return false;
    for(let i=1;i<this.parts.length;i++)this.parts[i].push(matrix,f,flash,colour);return true;
  }
  flush(){for(const p of this.parts)p.flush()}
}

export function createTroops(scene,rig,horseMaterial,{size=260,quality=1,host=1}={}){
  // The far armies of a great battle (host.js) draw into their own, larger band of the plainest bodies.
  const many=kind=>Math.round((kind==='spear'?2900:1100)*host);
  const list={};
  for(const [k,t] of Object.entries(takes))Object.assign(list,{
    [k+'Idle']:{clip:t.idle,loop:true},[k+'Run']:{clip:t.run,loop:true},[k+'Attack']:{clip:t.attack}});
  Object.assign(list,{hurt:{clip:'hurt'},fall:{clip:'death'},sweep:{clip:'azureSweep'},cut:{clip:'slash1'},slam:{clip:'azureSlam'}});
  const {texture,moves}=bake(rig,list),ride=bakeRide(rig,horseMaterial);
  const ranks={};
  // The plain figures, only if a sculpted body could not be fetched.
  const plain=team=>{for(const kind of ['spear','guard','blade','archer']){
    const n=kind==='spear'?size:Math.round(size*.6);
    ranks[team+kind]=[
      new Rank(scene,soldier(kind,team,quality,quality<1?1:.8),texture,quality<1?8:16,true),
      new Rank(scene,soldier(kind,team,.5,.75),texture,Math.round(n*.5),true),
      new Rank(scene,soldier(kind,team,.4,.42),texture,n,false),
      new Rank(scene,soldier(kind,team,.4,.42),texture,many(kind),false)];
  }
  ranks[team+'rider']=[new Rank(scene,soldier('rider',team,.5,.8),ride.man,80,true)]};
  const share=g=>{const x=new T.BufferGeometry();for(const k in g.attributes)x.setAttribute(k,g.attributes[k]);x.setIndex(g.index);return x};
  const here={};let foes='yan';
  // Fetch one army's bodies and teach each of them his drill.
  async function enlist(team){
    if(here[team])return;
    if(!await call(team)){if(team!=='folk')plain(team==='tib'?'yan':team);if(team==='tib')for(const k of ['spear','guard','blade','archer','rider'])ranks['tib'+k]=ranks['yan'+k];here[team]=true;return}
    for(const [kind,who] of Object.entries(bodies[team])){
      const b=dummy(rig,kind,who),id=who[0],{geometry,lighter}=fit(rig,id),rider=kind==='rider';
      const bones=rider?bakeRide(b.rig,horseMaterial).man:drill(rig,kind,b,list,moves,texture.image.height);
      const looks=[geometry,...lighter],n=kind==='spear'?size:team==='folk'?60:Math.round(size*.6),low=quality<1;
      const band=(lod,count,shadow,q,detail)=>new Band(new Rank(scene,share(looks[min(lod,looks.length-1)]),bones,count,shadow,bodyMaterial(id,bones,lod>1),bodyShadow(bones)),
        ...gear(rig,who,team==='tang',q,detail).map(g=>new Rank(scene,g,bones,count,shadow)));
      ranks[team+kind]=rider?[band(low?1:0,low?6:12,true,.7,.8),band(1,80,true,.5,.7)]:[band(low?1:0,low?8:16,true,quality,.8),band(1,Math.round(n*.5),true,.5,.7),band(2,n,false,.4,.42),...(team==='folk'?[]:[band(2,many(kind),false,.4,.42)])];
      b.dispose();
      await new Promise(r=>setTimeout(r));
    }
    here[team]=true;
  }
  ranks.tangfolk=[new Rank(scene,soldier('folk','tang',quality,.8),texture,12,true),new Rank(scene,soldier('folk','tang',.5,.6),texture,60,true),new Rank(scene,soldier('folk','tang',.4,.42),texture,60,false)];
  const horses=new Rank(scene,ride.geometry,ride.horse,170,true);
  // Formations that stand beyond the edge of the fighting.
  const frustum=new T.Frustum(),vp=new T.Matrix4(),ball=new T.Sphere(new T.Vector3(),1.6);
  const m=new T.Matrix4(),q=new T.Quaternion(),e=new T.Euler(0,0,0,'YXZ'),p=new T.Vector3(),s=new T.Vector3(),o=new T.Vector3(),c=new T.Color(),f=[0,0,0];
  const coat=[new T.Color(0x8a5a3a),new T.Color(0x4b342a),new T.Color(0x9c8f80)];
  function pose(u,war){
    const k=u.kind,M=k==='rider'||k==='horse'?ride.moves:moves;
    if(k==='horse')return u.state==='run'?frameAt(M.run,u.t*max(.5,(u.gait||9)/8.8),f):frameAt(M.idle,u.t,f);
    if(k==='rider'&&u.state!=='air'&&u.state!=='down'){
      if(u.state==='drill')return frameAt(M.run,u.drillT*1.15+u.seed,f);
      if(u.state==='attack')return frameAt(M.attack,u.t,f);
      return u.state==='run'?frameAt(M.run,u.t*max(.6,(u.gait||9)/8.8),f):frameAt(M.idle,u.t,f);
    }
    if(u.asleep&&u.state==='stand')return frameAt(moves.fall,moves.fall.duration,f);
    switch(u.state){
      case 'drill':{
        const t=u.drillT-.55,b=Math.floor(t/.54);
        if(k==='spear')return t<0?frameAt(moves.spearIdle,u.t,f):frameAt(moves.spearAttack,((t+u.seed*.05)%.54)/.54*moves.spearAttack.duration,f);
        if(t<0)return frameAt(moves.bladeIdle,u.t,f);
        if(b>=6)return frameAt(moves.slam,min(1.12,(t-6*.54)+.08),f);
        return frameAt(b%2?moves.cut:moves.sweep,(t-b*.54)*1.05,f);
      }
      case 'run':return frameAt(moves[k+'Run'],u.t*max(.55,(u.gait||4)/4.4),f);
      case 'attack':return frameAt(moves[k+'Attack'],u.t/u.k.dur*moves[k+'Attack'].duration,f);
      case 'hit':return frameAt(moves.hurt,u.t*.9,f);
      case 'air':return frameAt(moves.fall,moves.fall.duration*min(.30,.07+u.t*.35),f);
      case 'down':return frameAt(moves.fall,moves.fall.duration*min(1,.72+u.t*1.6),f);
      case 'rise':return frameAt(moves.fall,moves.fall.duration*max(0,1-u.t/.6),f);
      default:return frameAt(moves[k+'Idle'],u.t,f);
    }
  }
  function place(u,team,camera,war){
    const lift=u.y||0,sink=u.dead&&u.state==='down'?max(0,u.deadT-2.8)*.5:0;
    // Whoever wanders in front of the lens ducks out of the picture.
    const near=hypot(u.x-camera.position.x,u.z-camera.position.z),thin=war.scene?2.7:u.ghost?1.1:u.side?3.3:4.2,duck=lift+3<camera.position.y?0:max(0,min(1,(thin-near)/1.2));if(duck>=1||u.host&&near>170)return;
    p.set(u.x,lift-sink-duck*1.5,u.z);
    ball.center.set(u.x,lift+1,u.z);
    if(!frustum.intersectsSphere(ball))return;
    const d=near;
    const fly=u.state==='air';
    e.set(fly?u.spin:0,u.yaw,fly?u.spin*.22:0);q.setFromEuler(e);
    if(fly){o.set(0,-1,0).applyQuaternion(q);p.add(o);p.y+=1}
    s.setScalar(u.size*1.04);m.compose(p,q,s);
    pose(u,war);
    if(u.kind==='horse')return void horses.push(m,f,0,coat[u.id%3]);
    const set=u.kind==='folk'&&ranks.folkman?ranks[u.id%2?'folkman':'folkwoman']:ranks[team+(u.kind==='rider'&&(fly||u.state==='down')?'spear':u.kind)];if(!set)return;
    c.copy(u.kind==='folk'?plainCloth[u.id%plainCloth.length]:colours[team]);
    const shade=.85+.3*((u.seed*7.3)%1);c.multiplyScalar(shade);
    if(u.kind==='folk')tint.copy(c).multiplyScalar(1.6).lerp(white,.7);else if(u.side)tint.copy(weather[u.id%weather.length]).multiplyScalar(shade);else tint.setScalar(shade*1.04);
    let flash=u.flash*.34;
    if(u.ghost){c.setRGB(.85,.20,.05);flash=.10+.05*Math.sin(war.time*14+u.seed);tint.setRGB(1.5,.42,.2)}
    if(u.captain){c.lerp(gold,.35);tint.setRGB(1.5,1.2,.7)}
    if(u.fade<1)flash=-max(0,min(1,1-u.fade));
    if(u.host){if(!(d<22&&set[1].push(m,f,flash,c,tint)))set[3]?.push(m,f,flash,c,tint);return}
    if(u.kind==='rider'){
      if(fly||u.state==='down')return void(set[1].push(m,f,flash,c,tint)||set[2].push(m,f,flash,c,tint));
      for(let i=d<9?0:set.length-1;i<set.length;i++)if(set[i].push(m,f,flash,c,tint))break;
      horses.push(m,f,flash,coat[u.id%3]);
      return;
    }
    const want=d<9||u.captain?0:d<30?1:2;
    for(let i=want;i<3;i++)if(set[i].push(m,f,flash,c,tint))break;
  }
  // No two men of a long war look issued from the same chest.
  const weather=[[1.08,1.08,1.12],[1.42,1.12,.84],[.96,1.06,1.2],[1.5,1,.86],[1.16,1.16,1.1]].map(x=>new T.Color(...x));
  const tint=new T.Color(),white=new T.Color(1.3,1.26,1.2),gold=new T.Color(0xc99a2e),plainCloth=[0x9a8a6c,0x6f7f8a,0x8a6a4a,0xa7a08c,0x5f6f5c,0x9c7060].map(x=>new T.Color(x));
  function update(war,camera){
    vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);frustum.setFromProjectionMatrix(vp);
    for(const r of Object.values(ranks))for(const x of r)x.clear();horses.clear();
    for(const u of war.units)place(u,u.side?foes:'tang',camera,war);
    for(const u of reserve)place(u,u.side?foes:'tang',camera,war);
    for(const u of rear)place(u,foes,camera,war);
    if(war.host)for(const u of war.host.all())place(u,u.side?foes:'tang',camera,war);
    for(const r of Object.values(ranks))for(const x of r)x.flush();horses.flush();
  }
  let reserve=[],rear=[];
  // Blocks of men held back out of reach. They only breathe and wait.
  function stand(blocks){
    reserve=[];let id=1;
    for(const b of blocks)for(let i=0;i<b.rows;i++)for(let j=0;j<b.cols;j++){
      const seed=((id*7919)%997)/97;
      reserve.push({id:id++,side:b.side,kind:b.kind||'spear',k:{dur:1},state:'stand',x:b.x+(j-(b.cols-1)/2)*1.25+Math.sin(seed*9)*.14,z:b.z+i*1.5+Math.cos(seed*5)*.16,y:0,yaw:b.side?0:PI,
        size:.97+seed*.006,seed,t:seed,flash:0,fade:1});
    }
    // The enemy among them, for war.js: touched, they step out and fight.
    rear=reserve.filter(u=>u.side);reserve=reserve.filter(u=>!u.side);return rear;
  }
  // One of everybody in front of the lens behind the loading page, so nothing has to be prepared mid-battle.
  function warm(x,z){m.makeTranslation(x,0,z);const all=[horses,...Object.values(ranks).flat().flatMap(r=>r.parts||r)];f[0]=f[1]=f[2]=0;for(const r of all){r.clear();r.push(m,f,0,white);r.flush()}}
  return {warm,async ready(side,people){foes=side==='tib'?'tib':'yan';await enlist('tang');await enlist(foes);if(people)await enlist('folk')},update,stand,tick(dt){for(const u of reserve)u.t+=dt;for(const u of rear)u.t+=dt},ranks,moves,ride};
}
