// 前傳現場設備。共用一張等比例的操作面板，作業期間暫停 3D 世界與任務時鐘。
import { rect, line, text, button, hit } from './console-art.mjs';

const themes=['','#ffd08b','#8bdfee','#ffc28a','#94ead7','#98d2ff'];
const names=['','西工場','接駁庫','北野','高架道路','第七機庫'];
const match=(spec,label)=>typeof spec.match==='string'?label.startsWith(spec.match):spec.match.test(label);

// 舊檢查點仍用 trail。新作業另記當時的步驟名稱，支線縮短步驟表也能正確接回。
export function workIndex(story,id,steps){
  const w=story.work;
  if(w?.encounter!==id)return -1;
  return steps.findIndex(step=>step.label===w.label);
}
export function taskAt(stations,id,label){
  return stations.find(s=>s.encounter===id&&match(s,label));
}

export function createConsole(G,input,stations,{pause,playing}){
  const canvas=document.createElement('canvas');
  canvas.id='equipment';canvas.hidden=true;
  canvas.setAttribute('role','application');canvas.tabIndex=-1;
  canvas.style.cssText='position:fixed;inset:0;margin:auto;z-index:25;touch-action:none;outline:0;user-select:none;-webkit-user-select:none;box-shadow:0 0 0 200vmax #01070ad9;cursor:default';
  canvas.style.display='none';document.body.append(canvas);
  const ctx=canvas.getContext('2d',{alpha:false}),keys=new Set();
  let active,task,controller,after,stamp=0,lastFrame=0,info='',bad=false,until=0,pointer=null;
  let point={x:0,y:0},dirty=false,saveAt=0,heading='';
  const cue=kind=>G.audio.ui(kind==='ok'?'confirm':kind==='error'?'click':'hover');
  function fit(){
    const scale=Math.min(innerWidth/1200,innerHeight/720);
    const pixels=Math.max(.75,Math.min(scale*devicePixelRatio,1.5));
    canvas.style.width=1200*scale+'px';canvas.style.height=720*scale+'px';
    canvas.width=Math.round(1200*pixels);canvas.height=Math.round(720*pixels);
    lastFrame=1;
  }
  addEventListener('resize',()=>{if(active)fit();});
  function save(){
    if(!active)return;
    dirty=false;saveAt=stamp+.5;G.saveJourney();
  }
  function queueSave(){
    if(stamp>=saveAt)save();else dirty=true;
  }
  function note(message,warning=false){
    info=message;bad=warning;until=stamp+Math.max(3.75,message.length*.14);
  }
  function finish(message,flags={}){
    if(!active||task.result)return;
    task.result={message:message||'作業完成',flags};
    cue('ok');save();
  }
  function begin(E,step,selected,callback){
    const spec=taskAt(stations,E.id,step.label);
    const s=G.journeyState;
    if(!spec||s.fieldDone?.[spec.id])return false;
    if(active)return true;
    active=spec;after=callback;
    if(s.work?.id!==spec.id)s.work={id:spec.id,encounter:E.id,label:step.label,selected,data:{}};
    const chapter=stations.filter(a=>a.ch===spec.ch);
    heading='0'+spec.ch+'　'+names[spec.ch]+'　'+(chapter.indexOf(spec)+1)+' / '+chapter.length;
    task=s.work;info='';until=0;stamp=0;saveAt=0;dirty=false;
    input.enabled=false;input.reset();input.unlock();
    document.getElementById('touch').style.display='none';G.ground.shortcuts.hidden=true;
    canvas.hidden=false;canvas.style.display='block';canvas.setAttribute('aria-label',spec.title+'。'+spec.objective);
    fit();canvas.focus({preventScroll:true});
    controller=task.result?null:spec.create({data:task.data,story:s,save:queueSave,note,finish,sound:cue});
    G.audio.setIntensity(.17);save();paint();
    return true;
  }
  function release(){
    if(controller&&!task.result){
      for(const k of keys)controller.key?.(k,false);
      if(pointer!==null)controller.pointer?.('cancel',point.x,point.y);
    }
    keys.clear();pointer=null;
  }
  function hide(){
    if(!active)return;
    release();active=controller=task=after=null;
    canvas.hidden=true;canvas.style.display='none';canvas.width=canvas.height=1;
  }
  function back(){
    const {flags,message}=task.result,run=after,selected=task.selected,s=G.journeyState;
    Object.assign(s,flags);(s.fieldDone??={})[task.id]=true;
    delete s.work;
    hide();input.reset();input.enabled=true;
    if(input.touch.on)document.getElementById('touch').style.display='block';
    else input.lock();
    G.hud.note(message,'#9dedd7');
    run(selected);
  }
  function suspend(){
    if(!active)return;
    release();save();
  }
  addEventListener('pagehide',suspend);
  function key(e){
    if(!active||!playing()||e.metaKey||e.ctrlKey||e.altKey)return;
    e.stopImmediatePropagation();e.preventDefault();
    const down=e.type==='keydown';
    if(down&&e.repeat)return;
    if(e.code==='Escape'){if(down)pause();return;}
    if(task.result){if(down&&e.code==='Enter')back();return;}
    if(down)keys.add(e.code);else keys.delete(e.code);
    controller.key?.(e.code,down);
  }
  for(const k of ['keydown','keyup'])addEventListener(k,key,true);
  function handle(e){
    if(!active||!playing()||!e.isPrimary)return;
    e.preventDefault();e.stopPropagation();
    const b=canvas.getBoundingClientRect();
    const x=(e.clientX-b.left)*1200/b.width,y=(e.clientY-b.top)*720/b.height;
    const type=e.type.slice(7);
    if(type==='down'){
      if(e.button!==0||pointer!==null)return;
      if(hit(x,y,1080,8,112,72)){pause();return;}
      if(task.result){if(hit(x,y,398,471,404,86))back();return;}
      if(y>=630){
        if(x>1000){note(controller.hint?.()||active.objective);cue('tap');}
        return;
      }
      if(y<90)return;
      pointer=e.pointerId;
      if(canvas.hasPointerCapture&&e.pointerId>=0)canvas.setPointerCapture(pointer);
    }
    if(pointer!==e.pointerId)return;
    point={x,y:y-90};
    if(type==='up'||type==='cancel')pointer=null;
    if(!task.result)controller.pointer?.(type,x,y-90);
  }
  for(const t of ['pointerdown','pointermove','pointerup','pointercancel'])canvas.addEventListener(t,handle);
  canvas.addEventListener('touchend',e=>e.preventDefault(),{passive:false});
  function paint(){
    const c=ctx,a=active,accent=themes[a.ch];
    c.setTransform(canvas.width/1200,0,0,canvas.height/720,0,0);
    const finish=task.result;
    const grad=c.createLinearGradient(0,0,920,680);
    grad.addColorStop(0,'#132836');grad.addColorStop(1,'#08121b');
    rect(c,0,0,1200,720,grad,null,0);
    c.save();c.translate(0,90);c.beginPath();c.rect(0,0,1200,540);c.clip();
    if(!finish)controller.draw(c,stamp);
    else{
      for(let i=1;i<=5;i++){
        c.beginPath();c.arc(600,104,36+i*15,0,2*Math.PI);
        c.strokeStyle='rgba(110,232,204,'+(.31/i)+')';c.lineWidth=2;c.stroke();
      }
      line(c,576,103,594,120,accent,6);line(c,594,120,627,84,accent,6);
      text(c,a.title+'完成',600,230,40,'#e0fff4','center',700,1050);
      text(c,finish.message,600,303,29,accent,'center',600,1110);
      button(c,'返回現場  ▶',400,382,400,80,true);
    }
    c.restore();
    rect(c,0,0,1200,88,'#0a161f',null,0);rect(c,0,0,9,88,accent,null,0);
    text(c,heading,28,26,21,accent,'left',700,340);
    text(c,a.title,28,61,30,'#f2ffff','left',700,340);
    text(c,a.objective,387,45,24,'#d2e1ea','left',550,669);
    button(c,'暫停',1082,16,99,56);
    line(c,0,632,1200,632,'#335566');
    const show=info&&until>stamp;
    if(!finish&&show&&info.length>39){
      const split=info.lastIndexOf('。',39)+1||info.lastIndexOf('，',39)+1||Math.ceil(info.length/2);
      const color=bad?'#ffb68f':accent;
      text(c,info.slice(0,split),30,658,22,color,'left',600,951);
      text(c,info.slice(split),30,692,22,color,'left',600,951);
    }else text(c,finish?'進度已記錄':show?info:'卡住時可查看提示，暫停後也能回標題續玩。',30,675,24,show&&bad?'#ffb68f':accent,'left',600,951);
    if(!finish)button(c,'操作提示',1005,646,174,59);
  }
  function tick(dt){
    stamp+=dt;lastFrame+=dt;
    if(!task.result)controller.tick?.(dt);
    if(dirty&&stamp>=saveAt)save();
    if(lastFrame>=1/30){paint();lastFrame%=1/30;}
  }
  return {begin,tick,hide,suspend,workIndex,get active(){return active;}};
}
