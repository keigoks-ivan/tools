import * as THREE from 'three';
import { Soldier } from '../zero/human.js';
import { Operation } from './operations.mjs';

const eastStairs = [[-169,-193],[-169,-183,3.6],[-169,-177,3.6]];
const westStairs = [[-169,-135],[-169,-145,3.6],[-169,-177,3.6]];
const near = (p,x,z,r) => Math.hypot(p.x-x,p.z-z)<r;
const heading = p => [p[0],p[1],p.y||0];

// 保留每段任務的存檔 ID。海關兩路各有自己的操作、隊員及後續支援。
export function createFootOperation(E,G,input) {
  const ledger=G.journeyState;
  let alternate=E.operation.alternate && ledger?.customs==='archive';
  let def=alternate?E.operation.alternate:E.operation;
  let task=new Operation(def);
  const crew=[], props=alternate?[]:G.operationProps?.[E.id]||[];
  for(const h of props)h.reset();
  if(def.crewStarts){props[0]?.install();task.index=1;}
  let shownIndex=task.index,stage='',rewarded=false,blocked=false,west=null;
  const guide=(name,route,text)=>{
    if(stage===name||!G.routeObj)return;
    stage=name;G.hud.obj=G.routeObj(route);
    if(text)G.objText=text;
  };
  if(def.kind==='escort')for(let i=0;i<2;i++) {
    const s=new Soldier(G.kit,'pilot',{world:G.solid});s.eye.visible=false;
    s.pos.set(task.pos[0]+i*.65,0,task.pos[1]-i*.7);
    G.scene.add(s.root);crew.push(s);
  }
  return {
    get task(){return task;},crew,get done(){return task.done;},
    get escaped(){return def.breakthrough&&task.done;},
    get status(){
      if(task.done&&E.pickups)return '靠近標記互動';
      if(task.done)return E.targets?'解除標記的封鎖設備':def.success||'交接完成';
      if(E.id==='B3'&&!task.index)return '西側鐵道救人　／　倉內橙梯取證';
      if(def.crossing)return task.point.label+(def.points.length>1?'　'+(task.index+1)+' / '+def.points.length:'');
      if(def.kind==='escort')return blocked?'工程兵正在避難，靠近帶隊脫離':'帶隊前進，別和隊員相隔太遠';
      return task.point.label+'　'+Math.round(task.fraction*100)+'%';
    },
    update(dt) {
      const p=G.player.pos,onFoot=!G.scout?.active&&!G.player.dead&&!G.ground?.occupied;
      if(!task.done&&onFoot&&E.id==='B3'&&!task.index&&!alternate){
        const north=p.z>-162;
        if(p.y>3.15&&near(p,-169,-177,3.2)){
          alternate=true;def=E.operation.alternate;task=new Operation(def);
        }else{
          // 西翼入口在柵門南側。從北貨門離開時沿倉外繞行，走回中央門口不會把選路重設。
          if(p.x>-175)west=null;
          if(!west&&p.x<-186){
            if(north)west=[[-180,-125],[-223,-125],[-223,-188],[-215,-188],[-214,-178]];
            else if(p.x<-209)west=[[-214,-178]];
            else west=[[-180,p.z<-198?-201:-192],[-180,-210],[-215,-210],[-214,-178]];
          }
          guide(west?'west':north?'north':'south',west||(north?westStairs:eastStairs));
          const other=west?[-169,4.4,-177]:[-214,1.1,-178];
          G.hud.pins.push({p:new THREE.Vector3(...other),h:0});
        }
      }
      if(!task.done){
        const point=task.point;
        if(def.kind==='escort')guide('stage'+task.index,[def.route[task.index+1]]);
        else if(alternate&&E.id==='B4')guide('records',[heading(point)],'沿橙色走道還原出貨時間表');
        else if(alternate&&E.id==='B5')guide('leave',[[-169,-145,3.6],[-169,-135],[-180,-133],[-180,-125]],'走下夾層，從北側出貨口離開');
        else if(E.id==='C')guide('west-door',[[-170,-105],[-153,-100],heading(point)]);
        else if(E.id==='D0')guide('cold',[[-90,-101],[-44,-101],heading(point)]);
        else if(E.id==='G2'&&def.crossing){
          if(p.x<9&&p.z>50)guide('stairs',[[4,60],[4,74,7],[4,90,7],[4,102,12.4],[4,105,12.4],heading(point)],'沿西側樓梯登上維修架');
          else if(p.y>11.8)guide('above',p.z<100?[[16,80,12.4],[16,104,12.4],heading(point)]:[heading(point)],'沿高架吊橋前往胸艙連接處');
          else if(ledger?.liftUp&&p.y<1.5)guide('wait',[[16,71]],'退到黃線外，讓平台降回地面');
          else guide('lift',p.x<10?[[4,60],[4,47],[40,47],[40,60],[16,66],[16,75]]:[[16,75]],'站上黃線內的升降台，或走西側樓梯');
        }else if(E.id!=='B3'||task.index)guide('station'+task.index,[heading(point)]);
      }
      if(def.kind==='escort'&&!task.done){
        const at=task.point;
        blocked=G.enemies.some(e=>!e.dead&&e.state==='combat'&&Math.hypot(e.pos.x-at[0],e.pos.z-at[1])<9&&G.solid.sees(e.pos.clone().add(new THREE.Vector3(0,1.4,0)),new THREE.Vector3(at[0],1.2,at[1])));
        // 玩家已靠近帶隊時，小隊低姿跑過暴露區，不會被躲在遠處的單一敵人鎖死。
        if(near(p,at[0],at[1],5))blocked=false;
      }
      if(!task.done&&onFoot){
        const point=task.point,dy=(p.y||0)-(point.y||0);
        if(Math.abs(dy)<(def.kind==='escort'?3:1.45))task.step(dt,{player:[p.x,p.z],held:input.keys.has('KeyE')||input.keys.has('Tlock'),hurt:G.player.hurtT<.25,threat:blocked,onFoot,altitude:dy});
        if(task.index!==shownIndex){
          if(!alternate)for(let i=shownIndex;i<task.index;i++)props[i]?.install();
          shownIndex=task.index;
        }
      }
      for(const [i,s] of crew.entries()) {
        const previous=s.pos.clone(),x=task.pos[0]+i*.65,z=task.pos[1]-i*.7;
        s.pos.set(x,G.solid.floorAt(x,z,1),z);G.solid.pushOut(s.pos,.3,s.pos.y,s.pos.y+1.7,.45);
        s.vel.copy(s.pos).sub(previous).multiplyScalar(1/Math.max(dt,.001));
        const walking=Math.hypot(s.vel.x,s.vel.z)>.2;
        s.crouchT=blocked?1:0;
        if(walking)s.yaw=s.aimYaw=Math.atan2(s.vel.x,s.vel.z);
        else if(blocked || p.distanceToSquared(s.pos)>4)s.aimYaw=Math.atan2(p.x-s.pos.x,p.z-s.pos.z);
        s.update(dt);G.hud.pins.push({p:s.pos,h:2});
      }
      if(!task.done) {
        const point=task.point,prop=props[task.index];
        if(!def.crossing||prop)G.hud.pins.push({p:prop?.pin||prop?.p||new THREE.Vector3(point[0],point.y||0,point[1]),h:prop?.pin ? .25 : 1.2});
        if(onFoot&&Math.abs((p.y||0)-(point.y||0))<1.45&&near(p,point[0],point[1],def.radius||2)&&def.kind==='console')G.hud.prompt=`${input.touch?.on?'按住互動':'按住 E'}　${point.label} ${Math.round(task.fraction*100)}%`;
      }else if(E.targets||E.pickups)G.hud.obj=null;
    },
    complete() {
      if(rewarded)return;
      rewarded=true;
      if(E.id==='B3'&&ledger){
        ledger.customs=alternate?'archive':'rescue';
        G.hud.say('白鷺',alternate?'貨運紀錄還在二樓。沿著欄杆走，讀取值班終端。':'柵門可以開了。楠的工程隊就在門後。',4,true);
      }
      if(def.reward)try {
        const record=JSON.parse(localStorage.getItem('lastline.operations'))||{};
        record[def.reward]=true;
        // 連動本篇時保留第十一章的線索。直接開始續作也可藉由實際選路獲得支援。
        const clue=def.customsClue||(E.id==='C4'&&ledger?.customs&&
          (ledger.customs==='archive'?'shift-log':'fax-copy'));
        if(clue)record.customsClue=clue;
        if(clue&&!def.customsClue)G.hud.say('白鷺',clue==='shift-log'?'交班表給了我們一個空檔，車隊可以改走海側貨道。':'維修隊核對過命令了。他們會派人到筒倉接應車隊。',4);
        localStorage.setItem('lastline.operations',JSON.stringify(record));
      }catch{}
      G.hud.note(def.success||'現場任務完成','#a5d9ad');
    },
    dispose(){for(const s of crew){s.mixer.stopAllAction();s.mixer.uncacheRoot(s.model);s.root.removeFromParent();s.meshes.forEach(m=>m.skeleton.dispose());}}
  };
}
