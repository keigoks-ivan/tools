import * as THREE from 'three';
import { Soldier } from '../zero/human.js';
import { dressEvacuee } from '../zero/evacuee.mjs';
import { createFootOperation as stepOperation } from '../zero/zero-ops.mjs';
import { Operation } from './operations.mjs';
import { BRAKE, BERTH_Z, RECORDS, recoveryTask, recordSupport } from './port-side.mjs';

const eastStairs = [[-169,-193],[-169,-183,3.6],[-169,-177,3.6]];
const westStairs = [[-169,-135],[-169,-145,3.6],[-169,-177,3.6]];
const near = (p,x,z,r) => Math.hypot(p.x-x,p.z-z)<r;
const heading = p => [p[0],p[1],p.y||0];

// 保留每段任務的存檔 ID。海關兩路各有自己的操作、隊員及後續支援。
export function createFootOperation(E,G,input) {
  if(E.operation.steps)return stepOperation(E,G,input);   // 一步一步走的任務和前傳共用
  const ledger=G.journeyState;
  let alternate=E.operation.alternate && ledger?.customs==='archive';
  let def=alternate?E.operation.alternate:E.operation;
  const late=E.id==='G3'&&ledger?.aground;
  if(late)def=recoveryTask(def);
  let task=new Operation(def);
  const office=E.id==='B4'&&alternate?new Operation({kind:'console',points:[RECORDS]}):null;
  const brakeReader=late?new THREE.Vector3(66,5.43,82.57):null;
  const towMarker=E.id==='G1'?new THREE.Vector3():null;
  const officeReader=new THREE.Vector3(-159.3,4.74,-171);
  const archiveReader=new THREE.Vector3(-169,4.76,-157.12);
  let atOffice=false;
  const holding=()=>input.keys.has('KeyE')||input.keys.has('Tlock');
  const crew=[], props=alternate?[]:[...(G.operationProps?.[E.id]||[])];
  if(late)props.splice(2,0,{reader:brakeReader,pin:brakeReader,install(){
    ledger.unlocked=true;G.audio.door(G.player.pos);
    G.hud.note('止退鎖已開．從北梯下樓啟動冷卻泵','#96f3ce');
    G.saveJourney();
  }});
  for(const h of props)h.reset?.();
  if(def.crewStarts){
    props[0]?.install();task.index=1;
    if(late&&ledger.unlocked){props[1]?.install();task.index=3;}
  }
  let shownIndex=task.index,stage='',rewarded=false,blocked=false,west=null;
  const guide=(name,route,text)=>{
    if(stage===name||!G.routeObj)return;
    stage=name;G.hud.obj=G.routeObj(route);
    if(text)G.objText=text;
  };
  if(def.kind==='escort')for(let i=0;i<2;i++) {
    const s=new Soldier(G.kit,'pilot',{world:G.solid});
    dressEvacuee(s,i,E.id==='C5');
    s.pos.set(task.pos[0]+i*.65,0,task.pos[1]-i*.7);
    G.scene.add(s.root);crew.push(s);
  }
  return {
    get copyingRoster(){return atOffice;},
    get reader(){return atOffice?officeReader:office?archiveReader:props[task.index]?.reader;},
    get scan(){return atOffice?office.fraction:!task.done&&def.kind==='console'?task.fraction:0;},
    get task(){return task;},crew,get done(){return task.done;},
    get escaped(){return def.breakthrough&&task.done;},
    get status(){
      if(E.id==='G1'&&ledger?.towZ){
        if(ledger.aground)return '船塢已扣鎖．斷電後改走東廊';
        if(ledger.braked)return '拖車已煞停．切斷兩側電源';
        if(ledger.ride)return '停止移動．煞車同步 '+Math.min(100,Math.floor(ledger.ride/6*100))+'%';
        return '距止退鎖 '+Math.ceil(BERTH_Z-ledger.towZ)+' m．追上踏板或切斷電源';
      }
      if(atOffice)return RECORDS.label+'　'+Math.round(office.fraction*100)+'%';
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
        else if(office){
          atOffice=onFoot&&!ledger.roster&&p.y>3&&near(p,...RECORDS,2);
          if(!ledger.roster){
            if(p.x<=-166||p.y<3)G.hud.pins.push({p:officeReader,h:.3});
            office.step(dt,{player:[p.x,p.z],held:atOffice&&holding(),hurt:G.player.hurtT<.25});
            if(atOffice)G.hud.prompt=(input.touch?.on?'按住互動':'按住 E')+'　'+RECORDS.label;
            if(office.done){
              ledger.roster=true;atOffice=false;G.audio.door(p);
              G.hud.note('夜班名冊核實．醫護人員將到北堤接應','#96f3ce');
              G.saveJourney();
            }
          }
          if(p.x>-166&&p.y>3&&!ledger.roster)guide('desk',[heading(RECORDS)],'支線．抄錄夜班名冊，讓醫護到北堤接應');
          else if(p.x>-166&&p.y>3)guide('office',[[-164,-171,3.6],[-169,-171,3.6],heading(point)],'返回夾層，讀取值班終端');
          else guide(ledger.roster?'ready':'records',[heading(point)],ledger.roster?'沿橙色走道還原出貨時間表':'直行查檔．左側辦公室可查夜班醫護名冊');
        }
        else if(alternate&&E.id==='B5')guide('leave',[[-169,-145,3.6],[-169,-135],[-180,-133],[-180,-125]],'走下夾層，從北側出貨口離開');
        else if(E.id==='C')guide('west-door',[[-170,-105],[-153,-100],heading(point)]);
        else if(E.id==='D0'){
          if(onFoot&&!ledger.plasma&&p.x>-91&&p.x<-44&&Math.abs(p.z+110)<1.48&&p.y<.45){
            if(!ledger.coldEntry&&Math.abs(p.x+85)<1.4){
              ledger.coldEntry=true;G.hud.note('血漿箱已定位．蹲低通過另一端綠燈感應架','#96f3ce');
            }
            if(ledger.coldEntry&&Math.abs(p.x+68)<1.4)ledger.coldMiddle=true;
            if(ledger.coldMiddle&&Math.abs(p.x+51)<1.4){
              ledger.plasma=true;G.audio.door(p);G.saveJourney();
              G.hud.note('血漿改送醫療站．出貨門已開，北堤可直接轉運','#96f3ce');
            }
          }
          if(ledger.plasma)guide('blood',[[-45,-110],[-44,-104],heading(point)],'血漿已改送．從東側大門出去');
          else if(p.z<-107&&p.x<-44)guide(ledger.coldEntry?'low':'lowEntry',ledger.coldEntry?[[-51,-110]]:[[-85,-110]],'蹲低穿越綠色感應架，改送血漿');
          else guide('cold',[[-90,-101],[-44,-101],heading(point)],'藍燈輸送帶直達出口．左側綠燈通道可改送血漿');
        }
        else if(point===BRAKE){
          const north=p.z>82;
          guide(p.y>4?'onLoft':north?'highN':'highS',p.y>4?[heading(point)]:[[66,north?100:63],[66,north?87:76,4.2],heading(point)],'登上東側橙梯，解除船塢止退鎖');
        }
        else if(late&&task.index===3){
          if(p.y>1)guide('descend',[[66,87,4.2],[66,99],[63,97],heading(point)],'從北梯下樓，回到冷卻管線');
          else guide('pump',[heading(point)],'接通藍色冷卻管線');
        }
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
      if(towMarker&&ledger?.towZ){
        if(!ledger.aground&&!ledger.braked){
          towMarker.set(ledger.towX-7,.37,ledger.towZ);
          G.hud.pins.push({p:towMarker,h:.5});
        }
        // 中途追上踏板，或由踏板上的檢查點恢復，都無須回頭踩南門。
        if((ledger.ride||ledger.braked)&&!task.done)task.step(dt,{player:task.point,onFoot});
      }
      const docking=E.id==='G2'&&def.crossing&&ledger?.towZ&&(ledger.towZ<BERTH_Z||ledger.towX>40);
      if(!task.done&&onFoot&&!docking){
        const point=task.point,dy=(p.y||0)-(point.y||0);
        if(Math.abs(dy)<(def.kind==='escort'?3:1.45))task.step(dt,{player:[p.x,p.z],held:holding(),hurt:G.player.hurtT<.25,threat:blocked,onFoot,altitude:dy});
        if(task.index!==shownIndex){
          if(!alternate)for(let i=shownIndex;i<task.index;i++)props[i]?.install();
          shownIndex=task.index;
        }
      }
      for(const [i,s] of crew.entries()) {
        // 路線仍以任務實際位置為準，腳下位置略為滯後，讓隊員在直角和避難時有煞停空間。
        const beforeX=s.pos.x,beforeZ=s.pos.z;
        const mix=1-Math.exp(-dt*(blocked?17:11));
        const x=beforeX+(task.pos[0]+i*.65-beforeX)*mix,z=beforeZ+(task.pos[1]-i*.7-beforeZ)*mix;
        s.pos.set(x,G.solid.floorAt(x,z,1),z);G.solid.pushOut(s.pos,.3,s.pos.y,s.pos.y+1.7,.45);
        s.vel.set(s.pos.x-beforeX,0,s.pos.z-beforeZ).multiplyScalar(1/Math.max(dt,.001));
        const walking=Math.hypot(s.vel.x,s.vel.z)>.2;
        s.crouchT=blocked?1:0;
        s.mode=walking&&s.vel.lengthSq()>4?'run':'patrol';
        if(walking)s.yaw=s.aimYaw=Math.atan2(s.vel.x,s.vel.z);
        else if(blocked || p.distanceToSquared(s.pos)>4)s.aimYaw=Math.atan2(p.x-s.pos.x,p.z-s.pos.z);
        s.update(dt);G.hud.pins.push({p:s.pos,h:2});
      }
      if(!task.done) {
        const point=task.point,prop=props[task.index];
        if((!def.crossing||prop)&&stage!=='desk')G.hud.pins.push({p:prop?.pin||prop?.p||new THREE.Vector3(point[0],point.y||0,point[1]),h:prop?.pin ? .25 : 1.2});
        if(onFoot&&Math.abs((p.y||0)-(point.y||0))<1.45&&near(p,point[0],point[1],def.radius||2)&&def.kind==='console')G.hud.prompt=`${input.touch?.on?'按住互動':'按住 E'}　${point.label} ${Math.round(task.fraction*100)}%`;
      }else if(E.targets||E.pickups)G.hud.obj=null;
    },
    complete() {
      if(rewarded)return;
      rewarded=true;
      if(E.id==='B3'&&ledger){
        ledger.customs=alternate?'archive':'rescue';
        G.hud.say('白鷺',alternate?'橙梯上面是貨運紀錄。走過燈架時，左側辦公室還有夜班醫護的名字。':'柵門可以開了。楠的工程隊就在門後。',4,true);
      }
      if(E.id==='B4'&&ledger?.roster)recordSupport('roster');
      if(E.id==='D0'&&ledger?.plasma)recordSupport('plasma');
      if(E.id==='G1'&&ledger?.braked)recordSupport('winch');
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
