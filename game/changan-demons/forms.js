import { roster } from './roster.js';

// Each hero carries one of three forms into battle, and a second from Lv.4.
// A form changes what a button does. The rules live in mastery.js.
export const forms={
  violet:[
    {id:'echo',name:'月影',key:'閃',line:'閃開的地方留下月影，半秒後替你斬一圈'},
    {id:'moon',name:'滿月',key:'重',line:'每砍中十四下，下一記重擊橫掃一大圈，並回一點血'},
    {id:'bind',name:'鎖魂',key:'絕',line:'絕技收招時定住還站著的敵人，傷害加倍，打倒他們補靈力'}
  ],
  azure:[
    {id:'rebound',name:'反震',key:'閃',line:'敵人出手的瞬間閃開，震倒身邊一圈'},
    {id:'rift',name:'裂地',key:'重',line:'重擊往前劈出一道地裂，再打一長排'},
    {id:'bastion',name:'鎮門',key:'守',line:'守在原地腳下成陣，受傷減半，震退近身的敵人'}
  ],
  amber:[
    {id:'wildfire',name:'燎原',key:'攻',line:'每擊破三人，第三人炸開，燒到旁邊'},
    {id:'swallow',name:'飛燕',key:'閃',line:'閃避會割傷沿路敵人，穿過三人可立刻再閃'},
    {id:'ember',name:'歸火',key:'重',line:'輕擊留下火印，重擊一次引爆，收回靈力'}
  ],
  jade:[
    {id:'gale',name:'追風',key:'跑',line:'跑動時自動放箭，射最近的敵人'},
    {id:'flock',name:'落羽',key:'重',line:'重擊後，羽箭落在敵人最多的三處'},
    {id:'decoy',name:'替身',key:'閃',line:'閃避留下紙人，引開敵人，然後炸開'}
  ]
};
export const secondSlot=4;
export const slots=level=>level>=secondSlot?2:1;

export function readForms(raw){
  return Object.fromEntries(Object.entries(forms).map(([hero,list])=>{
    const kept=Array.isArray(raw?.[hero])?[...new Set(raw[hero])].filter(id=>list.some(f=>f.id===id)):[];
    return [hero,kept.slice(0,2)];
  }));
}

// Forms open after the first victory. An empty slot is filled in order, so
// nobody marches out with less than they have earned.
export function equipped(save,hero,level){
  if(!save.story)return [];
  const chosen=(save.forms?.[hero]||[]).slice(0,slots(level));
  for(const f of forms[hero])if(chosen.length<slots(level)&&!chosen.includes(f.id))chosen.push(f.id);
  return chosen.map(id=>forms[hero].find(f=>f.id===id));
}

export function choose(save,hero,id,level){
  if(!forms[hero]?.some(f=>f.id===id))return false;
  const now=equipped(save,hero,level).map(f=>f.id);
  if(now.includes(id))return false;
  // The newest choice goes first. With two slots the older one gives way.
  save.forms[hero]=[id,...now].slice(0,slots(level));
  return true;
}

export function formPicker(save,hero,level){
  if(!save.story)return '';
  const now=equipped(save,hero,level);
  return '<div class="forms" data-forms="'+hero+'" style="--tint:'+roster[hero].color+'"><h4>'+roster[hero].name+'的心法<small>'+
    (slots(level)>1?'選兩種帶上場':'選一種帶上場　Lv.'+secondSlot+' 可帶兩種')+'</small></h4><div role="group" aria-label="選擇心法">'+
    forms[hero].map(f=>'<button data-form="'+f.id+'" aria-pressed="'+now.includes(f)+'"><i>'+f.key+'</i><b>'+f.name+'</b><span>'+f.line+'</span></button>').join('')+'</div></div>';
}
