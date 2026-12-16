
// Four things a player can see and improve on the next attempt.
const marks=[
  {key:'cleave',name:'一擊最多',unit:'人',steps:[5,8,13],tip:'把敵人引到身邊再出重擊，一刀能砍更多人'},
  {key:'streak',name:'最高連擊',unit:'',steps:[40,80,140],tip:'別停手，兩秒內接上下一刀，連擊就不會斷'},
  {key:'wounds',name:'受傷',unit:'',steps:[140,75,30],tip:'看到金圈就重擊破招，紅圈亮起就閃開'},
  {key:'pace',name:'每分鐘擊破',unit:'人',steps:[30,55,85],tip:'靈力滿了就放絕技，別留著'}
];
export const ranks=['得勝','善戰','驍勇','無雙'];

export function scorecard(){
  let best=0,streak=0,wounds=0;
  return {
    start(){best=streak=wounds=0},
    read(events,a){
      let kills=0;
      for(const e of events){
        if(e.type==='kill'&&e.role!=='breakable')kills++;
        if(e.type==='hurt')wounds+=e.damage||0;
      }
      best=Math.max(best,kills);streak=Math.max(streak,a.streak||0);
    },
    result:a=>grade({cleave:best,streak,wounds:Math.round(100*wounds/a.hero.maxHp),pace:Math.round(a.kills/Math.max(.5,a.time/60))})
  };
}

export function grade(values){
  const rows=marks.map(m=>{
    const v=values[m.key],down=m.steps[0]>m.steps[2];
    return {...m,value:v,stars:m.steps.filter(s=>down?v<=s:v>=s).length};
  });
  const total=rows.reduce((n,r)=>n+r.stars,0);
  const weakest=rows.reduce((l,r)=>r.stars<l.stars?r:l);
  return {rows,total,rank:total>=11?3:total>=8?2:total>=4?1:0,tip:weakest.stars<3?weakest.tip:''};
}

export function laurel(a,card,previous=-1){
  const p=a.heroProfile,fresh=card.rank>previous;
  return '<div class="victor" data-cast="'+p.id+'" style="--tint:'+p.color+'" aria-hidden="true"></div>'+
    '<div class="seal" data-rank="'+card.rank+'"><b>'+ranks[card.rank]+'</b><small>'+(previous<0?'首次評價':fresh?'新高評價':'最佳　'+ranks[Math.max(previous,card.rank)])+'</small></div>'+
    '<ul class="tallies">'+card.rows.map((r,i)=>'<li style="--i:'+i+'"><small>'+r.name+'</small><b data-count="'+r.value+'">'+r.value+'</b>'+(r.key==='wounds'?'%':r.unit)+
      '<i aria-label="'+r.stars+' 星">'+'◆'.repeat(r.stars)+'<s>'+'◆'.repeat(3-r.stars)+'</s></i></li>').join('')+'</ul>'+
    (card.tip?'<p class="tip">想拿更高評價：'+card.tip+'。</p>':'');
}

// Who stands at the end of each street.
const foes={
  zhuque:'踞火攔御道',market:'借活人的臉開市',pingkang:'學故人的聲音',qujiang:'在水底點亡兵的名',
  daming:'替死人守門',hanyuan:'吞日藏名',siege:'撞城而來',
  luoyang:'一筆勾掉活人的名字',taiyuan:'借一張白面點三百人的卯',liangzhou:'帶走一整條商道的鈴聲',dunhuang:'把活人的影子畫進牆裡'
};
export function herald(a){
  const boss=a.secret||a.boss,line=foes[a.area.id]||'';
  return {name:boss.label||a.area.boss,line:a.secret?'月色缺了一角':line};
}
