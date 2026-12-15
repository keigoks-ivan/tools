// First battle only. One short prompt at a time, ticked off by doing it.
const lessons={
  light:{key:'J',tap:'攻',text:'連按出刀，一刀砍一排',need:3,seen:e=>e.type==='slash'&&e.kind==='attack'},
  charge:{key:'J J K',tap:'攻 攻 重',text:'連擊接重擊，打飛一群',need:2,seen:e=>e.type==='slash'&&e.kind==='heavy'},
  special:{key:'L',tap:'絕',text:'靈力滿了，放絕技清場',need:1,seen:e=>e.type==='special'},
  dodge:{key:'Shift',tap:'閃',text:'腳下亮紅圈，立刻閃開',need:1,seen:e=>e.type==='dodge'},
  ride:{key:'R',tap:'馬',text:'上馬追，追到就砍',need:1,seen:(e,a)=>a.mounted}
};
export function coach(el,touch){
  let queue=[],done=new Set(),current='',counts={},until=0,since=0,active=false;
  const [keys,line]=el.children;
  function show(id){
    current=id;
    const l=lessons[id];
    keys.replaceChildren(...(touch?l.tap:l.key).split(' ').map(k=>Object.assign(document.createElement('kbd'),{textContent:k})));
    line.textContent=l.text;
    el.classList.remove('done');el.hidden=false;
  }
  return {
    start(on){active=on;queue=[];done.clear();counts={};current='';until=0;el.hidden=true},
    ask(id){
      // An empty request clears the screen for the story.
      if(!id){queue=[];current='';until=0;el.hidden=true;return}
      if(!active||done.has(id)||current===id||queue.includes(id))return;
      // A pressing need jumps ahead of a lesson still waiting.
      if(current&&!until){queue=[id,current,...queue];current='';return}
      queue.push(id);
    },
    event(e,a){
      if(!active)return;
      // Doing it unprompted counts too, so nobody is taught what they already know.
      for(const [id,l] of Object.entries(lessons)){
        if(done.has(id)||id==='ride'||!l.seen(e,a)||(counts[id]=(counts[id]||0)+1)<l.need)continue;
        done.add(id);queue=queue.filter(q=>q!==id);
        if(id===current){until=a.time+.75;el.classList.add('done')}
      }
    },
    update(a){
      if(!active)return;
      if(current==='ride'&&a.mounted&&!until){done.add('ride');until=a.time+.75;el.classList.add('done')}
      if(current==='ride'&&!until&&a.mission?.captain?.ai!=='external'){current='';el.hidden=true}
      if(until&&a.time>=until){until=0;current='';el.hidden=true}
      // A reminder that nobody takes up steps aside instead of nagging.
      if(current&&!until&&current!=='light'&&a.time-since>13){current='';el.hidden=true}
      if(!current&&!until&&queue.length){show(queue.shift());since=a.time}
    },
    hide(){el.hidden=true}
  };
}
