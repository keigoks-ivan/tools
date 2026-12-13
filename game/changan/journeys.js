export const routes={
  zhuque:{name:'朱雀大街',load:()=>import('./zhuque.js')},
  pingkang:{name:'平康坊',load:()=>import('./pingkang.js')},
  qujiang:{name:'曲江池',load:()=>import('./qujiang.js')},
  daming:{name:'大明宮',load:()=>import('./daming.js')},
  hanyuan:{name:'含元殿',load:()=>import('./hanyuan.js'),annex:true}
};

export const ids=Object.keys(routes).filter(id=>!routes[id].annex);
const storageKey='changan.journeys.v1';
export function travelBook(storage){
  let data={};
  try{
    const value=JSON.parse(storage.getItem(storageKey));
    if(value&&typeof value==='object'&&!Array.isArray(value))data=value;
  }catch{}
  function save(){
    try{storage.setItem(storageKey,JSON.stringify(data));return true;}catch{return false;}
  }
  function open(site,fresh=false){
    const saved=data[site.id],r=saved?.story;
    if(!fresh&&Number.isInteger(r?.step)&&r.step>=0&&r.step<=site.points.length)return r;
    data[site.id]={story:{step:0},earned:saved?.earned===true};
    return data[site.id].story;
  }
  function finish(site,index){
    const entry=data[site.id];
    if(!entry||index!==entry.story.step||index>=site.points.length)return false;
    entry.story.step++;
    entry.story.pending=true;
    if(entry.story.step===site.points.length)entry.earned=true;
    return true;
  }
  return {open,finish,save,read:id=>data[id],count:()=>ids.filter(id=>data[id]?.earned).length};
}
