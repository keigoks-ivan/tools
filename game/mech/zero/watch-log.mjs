// 本輪實玩時間只保存在此瀏覽器。採實際前景時間，不跟著遊戲的慢動作、掉幀和測試倍率改變。
const kinds=['travel','combat','operation','rescue'];
const sample=()=>Object.fromEntries(kinds.map(k=>[k,0]));
export function watchLog(read,write){
  let run,previous=0,lastAction=0,lastSave=0;
  function start(resume,now){
    const saved=resume&&read();
    run=Array.from({length:6},(_,i)=>{
      const row=sample();
      for(const k of kinds)if(Number.isFinite(saved?.[i]?.[k]))row[k]=Math.max(0,saved[i][k]);
      return row;
    });
    previous=lastAction=lastSave=now;
  }
  function action(){lastAction=performance.now();}
  function flush(){if(run)write(run);}
  function suspend(){previous=null;flush();}
  function tick(now,ch,kind,holding){
    const elapsed=previous===null?0:(now-previous)/1000;previous=now;
    if(!run||!run[ch-1]||!kind||elapsed>1||elapsed<=0)return;
    if(holding)lastAction=now;
    if(now-lastAction>45000)return;
    run[ch-1][kind]+=elapsed;
    if(now-lastSave>15000){flush();lastSave=now;}
  }
  return {start,action,tick,flush,suspend,get rows(){return run;}};
}
const fmt=seconds=>Math.floor(seconds/60)+' 分 '+String(Math.floor(seconds%60)).padStart(2,'0')+' 秒';
export function logPanel(log,ch){
  const total=row=>kinds.reduce((a,k)=>a+row[k],0);
  const row=log.rows[ch-1];
  const earlier=log.rows.slice(0,ch-1).map((r,i)=>total(r)?'第 '+(i+1)+' 章 '+fmt(total(r)):'').filter(Boolean);
  return '本輪累計 '+fmt(log.rows.reduce((s,r)=>s+total(r),0))+'　　 第 '+ch+' 章 '+fmt(total(row))+'\n'+
    ['移動與探索','交戰','設備操作','救援'].map((v,i)=>v+' '+fmt(row[kinds[i]])).join('　')+(earlier.length?'\n'+earlier.join('　'):'');
}
