export const outerStops=[
  {x:4.25,y:0,z:-74,title:'車輪裡的布條',hint:'出北門沿大路直走，看右手邊的車。'},
  {x:-16,y:0,z:-88.5,title:'西巷留燈',hint:'走到十字路，往西尋門下那盞燈。'},
  {x:16,y:0,z:-88.5,title:'東巷的兩隻盞',hint:'從十字路往東，走到閉著的坊門。'},
  {x:12.5,y:0,z:-95.8,title:'井邊一瓢水',hint:'在東坊門前轉向北，水井就在窄巷盡頭。'},
  {x:-3.35,y:0,z:-103,title:'塔下的回聲',hint:'回到大路，沿西邊的塔影向北走。'}
];

export function openRoad(world,s){
  return world.north<-55&&(s.study||s.river?.chime||s.river?.chapter===6);
}

export function roadside(p){
  if(p.z>-69||p.y>1)return -1;
  return outerStops.findIndex(q=>Math.hypot(q.x-p.x,q.z-p.z)<3.1);
}

// A separate optional errand. No visits or deliveries change the campaign.
const key='changan.outer.v1';
export function northWalk(saved){
  const seen=new Set(Array.isArray(saved?.seen)?saved.seen.filter(i=>Number.isInteger(i)&&outerStops[i]):[]);
  let delivered=seen.has(2)&&seen.has(3)&&saved?.delivered===true;
  let water=!delivered&&seen.has(3);
  function label(i){
    return ['解下布條','撥亮燈芯',delivered?'聽門後的動靜':water?'把水斟進兩盞':'輕叩空盞',
      water||delivered?'聽井水':'汲一瓢水','在塔下擊掌'][i];
  }
  function visit(i){
    const wasComplete=delivered&&seen.size===outerStops.length;
    seen.add(i);
    let line,track=-1;
    if(i===0)line='布條上繡著兩隻歪歪扭扭的盞。布的另一頭，還纏著一根井繩。';
    if(i===1)line='風一吹，火苗縮成一點。你把燈芯挑高。東巷那頭，一扇門也亮了。';
    if(i===2){
      if(delivered)line='門裡傳來洗盞的聲音。小的那隻碰著大的，叮，又一聲。';
      else if(water){
        water=false;delivered=true;
        line='你把兩盞都斟滿。門縫底下，多了半張還熱的餅。';
      }else{
        line='兩隻盞，一高一低。巷子北邊傳來井繩滑過木頭的聲音。';
        track=3;
      }
    }
    if(i===3){
      if(delivered)line='井沿濕了一小塊。有人把洗乾淨的瓢，倒扣在桶上。';
      else{
        water=true;track=2;
        line='你舀起一瓢清水。東坊門前的兩隻盞，正好各分一半。';
      }
    }
    if(i===4)line=delivered?'兩聲脆響從東巷追上來。有人捧著空盞，學你擊掌。':'你拍了一下手。塔下傳來兩聲回響，一聲近，一聲在東巷。';
    if(track<0&&water)track=2;
    return {line,track,complete:!wasComplete&&delivered&&seen.size===outerStops.length};
  }
  return {seen,label,visit,snapshot:()=>({seen:[...seen],delivered})};
}

export function outerJourney(sound){
  let saved;
  try{saved=JSON.parse(localStorage.getItem(key));}catch{}
  const walk=northWalk(saved);
  const echo=document.getElementById('laneEcho');
  let age=0,tones=[],pin=-1,pour=null;
  function clear(){
    if(pour){pour(3);pour=null;}
    echo.hidden=true;tones=[];pin=-1;
  }
  function touch(i,apply){
    clear();
    const label=walk.label(i);
    const done=walk.snapshot().delivered;
    const result=walk.visit(i);
    try{localStorage.setItem(key,JSON.stringify(walk.snapshot()));}catch{}
    const poured=!done&&walk.snapshot().delivered;
    if(poured)pour=apply;
    apply(poured?0:3);
    const score=[
      [[0,'hushCloth'],[.64,'tile']],
      [[0,'lamp'],[.82,'hushBell']],
      poured?[[0,'hushWater'],[.48,'bowl0'],[1.31,'hushWater'],[1.79,'bowl2'],[2.22,'hushPaper']]:
        [[0,'bowl0'],[.48,'bowl2'],[1.28,done?'hushKnock':'drop']],
      [[0,'grip'],[.34,'hushWater'],[1.73,'drop']],
      [[0,'knock1'],[.46,'hushKnock'],[1.34,'hushBell']]
    ];
    pin=i;age=0;tones=score[i];
    if(result.complete)tones.push([3.64,'cakeWin']);
    echo.querySelector('b').textContent=poured?'門外一瓢水　·　餅香作答':label+'　／　'+outerStops[i].title;
    echo.querySelector('span').textContent=result.line;
    echo.hidden=false;
    return result.track;
  }
  function update(dt,p){
    if(pin<0)return;
    age+=dt;
    if(pour){pour(age);if(age>2.32)pour=null;}
    if(age>6.8||Math.hypot(p.x-outerStops[pin].x,p.z-outerStops[pin].z)>8){clear();return;}
    while(tones.length&&age>=tones[0][0])sound(tones.shift()[1]);
  }
  return {seen:walk.seen,snapshot:walk.snapshot,label:walk.label,touch,update,clear};
}
