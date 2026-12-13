import { riverPlaces, riverSpawn, makeRiver, decodeRiver } from './river.js';
import { finale, restoreFinale } from './finale.js';
import { laterChapters, restoreLater } from './chapters.js';

export const chapters={
  2:{title:'水上來書',points:riverPlaces,spawn:riverSpawn},
  ...laterChapters,...finale
};
export const chapterName=n=>'第'+['','一','二','三','四','五','六'][n]+'章';
const movies={3:'./assets/bread.mp4',4:'./assets/stroke.mp4',5:'./assets/keepers.mp4',6:'./assets/chime.mp4'};
export const opening=r=>!r?'./assets/empty-market.mp4':movies[r.chapter]?movies[r.chapter]:
  r.origin==='stay'?'./assets/river-stay.mp4':'./assets/river-return.mp4';
export function newChapter(number,previous){
  if(number===2)return makeRiver(previous.origin);
  const r={...previous,chapter:number,started:false,selected:0,done:false,found:[...previous.found]};
  chapters[number].init(r);
  return r;
}
export function available(r,i){
  if(r.chapter===2)return i===3?!r.open:i===4?r.open:true;
  const q=chapters[r.chapter].points[i];
  return !q.enabled||q.enabled(r);
}
export function checked(r,i){
  if(r.chapter===2)return r.found.includes(i)||(i===3&&r.open)||(i===4&&!!r.ending);
  const q=chapters[r.chapter].points[i];
  return q.checked?.(r);
}
export function nextPoint(r){
  if(!r)return;
  const list=chapters[r.chapter].points;
  if(!list[r.selected]||!available(r,r.selected)){
    const i=list.findIndex((q,j)=>available(r,j)&&!checked(r,j));
    r.selected=i>=0?i:Math.max(0,list.findIndex((q,j)=>available(r,j)));
  }
}
export function campaignNear(r,p){
  let nearest=-1,best=Infinity;
  chapters[r.chapter].points.forEach((q,i)=>{
    if(!available(r,i)||Math.abs(p.y-q.y)>=1.35)return;
    const d=Math.hypot(p.x-q.x,p.z-q.z);
    if((d<best||d===best&&i===r.selected)&&d<(q===riverPlaces[0]?3:2.55)){
      nearest=i;best=d;
    }
  });
  return nearest;
}

// Keep completed chapter checkpoints when replaying an earlier branch.
// No untrusted storage values are copied into the journal's HTML.
const key='changan.story.v1';
export function campaign(storage){
  const saves=new Map();
  let latest=null;
  try{
    const data=JSON.parse(storage.getItem(key));
    for(const n of Object.keys(chapters).map(Number)){
      const record=data?.saves?.[n];
      if(record?.chapter!==n)continue;
      const r=decodeRiver(JSON.stringify({...record,started:true}));
      if(!r)continue;
      if(n>2){
        if(!r.ending)continue;
        r.chapter=n;
        if(n===3)restoreLater(r,record);
        else{
          restoreLater(r,{...record,done:true});
          if(!r.done)continue;
          restoreFinale(r,record);
        }
      }
      r.started=record.started===true;
      nextPoint(r);
      saves.set(n,r);
    }
    latest=saves.get(data?.latest)??null;
  }catch{} // Storage is optional in private browsing and local files.
  function save(r){
    nextPoint(r);
    latest=r;saves.set(r.chapter,r);
    try{
      storage.setItem(key,JSON.stringify({latest:r.chapter,saves:Object.fromEntries(saves)}));
      return true;
    }catch{return false;}
  }
  return {saves,save,get latest(){return latest;}};
}
