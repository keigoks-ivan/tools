// 潼關 · weapon schools and separate, non-story challenges.
import { cast } from './cast.js';
import { YAN } from './war.js';
const {min,max,round,hypot}=Math;
export const schools={
  yue:[
    ['疾風','連擊滿 40 後，普攻加速 22%',{flow:1.22}],
    ['破軍','重擊多削 18 點架勢，擊退加強',{crush:18,push:1.4}],
    ['明鏡','精擋時間延長，精擋回復 6% 體力',{keen:.12,mend:.06}]],
  chuan:[
    ['裂甲','普攻穿盾，重擊多削 12 點架勢',{pierce:true,crush:12}],
    ['橫山','重擊範圍擴大 35%，推開人群',{sweep:1.35,push:1.6}],
    ['鐵壁','防守移速加倍，精擋額外蓄氣 28',{guardSpeed:5,charge:28}]],
  hong:[
    ['飛燕','閃避後一秒內，攻擊加速 35%',{dash:1.35}],
    ['追命','側背命中小兵造成雙倍傷害',{flank:2}],
    ['踏雪','疾跑與騎乘加速 20%，馬上攻擊穿盾',{run:1.2,ride:true}]],
  luo:[
    ['穿雲','箭矢射程增加 30%，穿透盾牌',{range:1.3,pierce:true}],
    ['凝霜','重箭令存活的小兵停頓兩秒',{pin:2}],
    ['回春','每擊破 30 人回復 6% 體力',{heal:.06}]]
};
export function equip(w,index=0){
  const h=w.hero,entries=schools[h.id];if(!entries)return;
  const [name,desc,traits]=entries[index]||entries[0];
  h.school={name,desc,...traits};
}

// Shield bearers cover a second rank until the centre breaks or the player flanks them.
export function ranks(w,x,z,dir=1){
  const guards=[],line={guards,x,z,dir,until:w.time+16};
  for(let i=-3;i<=3;i++){
    const slot=x+i*1.65;
    guards.push(w.spawn(YAN,'guard',slot,z,{guard:3,line,slot,depth:0,chase:true}));
    if(i%2===0)w.spawn(YAN,'spear',slot,z-dir*1.6,{line,slot,depth:1.6,chase:true});
    else w.spawn(YAN,'archer',slot,z-dir*5,{line,slot,depth:5,chase:true,cd:1.4});
  }
  return line;
}
export const modes={
  hundred:{name:'百戰試煉',goal:100,desc:'百波連戰，每五波迎戰敵將。每波選一次強化。'},
  duel:{name:'名將挑戰',goal:4,desc:'獨戰四將，體力接續。看準紅光，閃避後反擊。'},
  endless:{name:'孤城死守',goal:Infinity,desc:'守住峽口，攔截南下的敵兵。漏過十人即告失守。'}
};
const boons=[
  ['整軍','回復 30% 體力',h=>h.hp=min(h.max,h.hp+h.max*.3)],
  ['磨刃','本局攻擊力 +8%',h=>h.power+=.08],
  ['引氣','立刻蓄氣 60',h=>h.gauge=min(100,h.gauge+60)],
  ['披甲','體力上限及目前體力 +35',h=>{h.max+=35;h.hp+=35}],
  ['破勢','重擊額外削減 5 點架勢',h=>h.school.crush=(h.school.crush||0)+5],
  ['振武','下波開場狂攻 8 秒',(h,w)=>w.fury(8)]
];
const officers=['yancap','yancap3','yancap2','cui'];
export function arena(w,battle,kind){
  const h=w.hero,mode=modes[kind],defend=kind==='endless',solo=kind==='duel';
  const s=w.script={arena:kind,battle,clock:0,index:0,phase:kind,part:{},wave:0,cleared:0,leaks:0,step,choose};
  w.lanes=[-9,0,9].map(x=>({x,front:20}));w.tier=2.8;w.tough=1.3;
  const offered=()=>{const pool=boons.slice();return Array.from({length:3},()=>pool.splice(Math.floor(w.rand()*pool.length),1)[0])};
  function choose(i){
    if(!s.options?.[i])return;
    const boon=s.options[i];s.options=null;boon[2](h,w);next();
  }
  function next(){
    w.officers=w.officers.filter(o=>!o.gone);
    const n=++s.wave,dir=defend||h.z>0?1:-1,z=defend?6:h.z-dir*14;
    if(defend){h.x=0;h.z=30;h.yaw=Math.PI;w.emit('face')}
    s.clock=0;s.goal=mode.name+' · 第 '+n+(solo?' 將':' 波');s.mark=null;
    w.arrows.length=0;w.strikes.length=0;
    w.tier=2.8+n*.08;w.tough=1.3+n*.064;
    if(n%5===0||solo){
      const id=officers[solo?n-1:(n/5-1)%4],c=cast[id];
      const o=w.officer(id,YAN,0,z,{hunt:true,foot:true,name:c.name,title:c.title,style:c.style||'long',
        hp:solo?1000+n*560:650+n*55,power:1+n*.025,bigGap:4.5});
      s.mark=o;w.emit('officer',{o});
    }
    if(!solo){
      if(n%3===1&&!defend)ranks(w,0,z,dir);
      else{
        const mix=defend&&n<3?['spear','blade','guard']:w.pick([['rider','blade'],['spear','spear','guard'],['archer','guard','blade']]);
        const group=w.squad(YAN,min(55,defend?9+n:10+n*2),0,z,{mix,chase:true,spread:defend?min(12,3+n):12});
        if(defend)for(const u of group){u.crossing=44;u.pace*=min(1,.62+n*.045)}
      }
    }
    if(n%5===1)w.emit('sky',{to:n%10===1?'dawn':'smoke'});
    w.emit('goal',{text:s.goal,phase:kind});
  }
  function step(dt){
    if(s.options||w.over||h.hp<=0)return;
    if(s.wait>0){s.wait-=dt;if(s.wait<=0)next();return}
    s.clock+=dt;
    if(defend)for(const u of w.units)if(u.alive&&!u.leave&&u.crossing&&u.z>=u.crossing){
      s.leaks++;u.leave=w.time;u.crossing=0;u.alive=false;u.done=true;
    }
    if(s.leaks>=10){s.lost='已有十人衝過南口。優先截住騎兵。';w.over='lost';return}
    const left=w.units.filter(u=>u.alive&&!u.leave),o=w.officers.find(o=>o.alive&&!o.gone);
    const priority=u=>defend?-u.z:hypot(u.x-h.x,u.z-h.z);
    s.mark=o||left.reduce((best,u)=>!best||priority(u)<priority(best)?u:best,null);
    s.detail=defend?'金線遭突破 '+s.leaks+'/10　剩 '+left.length+' 人':solo?'連戰 '+s.cleared+' / 4　體力接續':'餘敵 '+(left.length+Number(!!o))+'　已過 '+s.cleared+' / 100';
    if(s.mark||h.state==='special'||h.y>0)return;
    s.cleared=s.wave;for(const enemy of w.officers)enemy.gone=true;
    h.queue=[];h.heldT=0;
    if(s.cleared===mode.goal){w.over='won';return}
    if(solo){s.wait=1;return}
    s.options=offered();
  }
  next();return s;
}
export function arenaKey(kind,id,hard){return kind+'.'+id+(hard?'.hard':'.normal')}
export function finishArena(save,w){
  const s=w.script,key=arenaKey(s.arena,w.hero.id,w.hard),old=save.records[key]||{waves:0,time:0};
  const waves=s.cleared,time=round(w.real),best=waves>old.waves||waves===old.waves&&waves>0&&time<old.time;
  if(best)save.records[key]={waves,time};
  return {best,record:save.records[key]||old,bonus:max(0,waves-old.waves)};
}
