// 機電班的隨身終端。關卡只保留操作結果，離開畫面時不保留指標、動畫或畫筆。
import { text, rect, line, button, hit } from './console-art.mjs';
export { text, rect, line, button, hit };
export const mint='#79f6c3', sun='#ffd06b', cyan='#97e7fc', red='#ff8870', pale='#c5d6e1', ink='#0d1923';
export const centers=(c,s,x,y,h=24,color=pale,w=350)=>text(c,s,x,y,h,color,'center',650,w);
export const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
export const copy=o=>JSON.parse(JSON.stringify(o));
export function disc(c,x,y,r,fill,edge){
  c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fillStyle=fill;c.fill();
  if(edge){c.strokeStyle=edge;c.lineWidth=2;c.stroke();}
}
export function shade(c,x,y,w,h,top,bottom){
  const a=c.createLinearGradient(x,y,x,y+h);
  a.addColorStop(0,top);a.addColorStop(1,bottom);
  c.fillStyle=a;c.fillRect(x,y,w,h);
}
export function gleam(c,x,y,r,color){
  const g=c.createRadialGradient(x,y,0,x,y,r);
  g.addColorStop(0,color+'58');g.addColorStop(1,color+'00');
  c.fillStyle=g;c.fillRect(x-r,y-r,2*r,2*r);
}
export function panel(c,x,y,w,h){
  rect(c,x,y,w,h,'#24333d','#506979',8);
  rect(c,x+5,y+6,w-10,h-12,'#0c1b26','#101a20',6);
  line(c,x+14,y+2,x+w-14,y+2,'#788c94',1.7);
  line(c,x+14,y+h-3,x+w-14,y+h-3,'#06141a',3);
  for(let i=0;i<6;i++)line(c,x+w*.45+9*i,y+1,x+w*.45+9*i,y+4,'#0f1b23',3);
  for(const i of [x+11,x+w-11])for(const j of [y+12,y+h-12]){
    disc(c,i,j,3,'#607783');line(c,i-2,j+1,i+2,j-1,'#263842',1.5);
  }
}
export function person(c,x,y,s=1,col=sun){
  c.save();c.translate(x,y);c.scale(s,s);
  disc(c,0,-17,8,'#deab86');
  rect(c,-7,-11,14,21,col,null,3);
  for(const a of [-1,1]){
    line(c,a*4,9,a*5,21,'#a9bcc2',6);
    line(c,a*7,-8,a*10,4,col,5);
  }
  line(c,-7,1,7,1,'#fff',3);line(c,-9,-21,9,-21,'#f6f8ee',7);
  c.restore();
}
export function chevron(c,x,y,dir,color,len=12){
  c.save();c.translate(x,y);c.rotate(dir*Math.PI*.5);
  line(c,-len*.5,-len,len*.5,0,color,4);line(c,len*.5,0,-len*.5,len,color,4);c.restore();
}
export function badge(c,x,y,w,label,active=false,color=mint){
  rect(c,x,y,w,45,active?'#174238':'#152735',active?color:'#344e61');
  centers(c,label,x+w/2,y+23,23,active?color:pale,w-10);
}
export function station(id,ch,encounter,match,title,objective,scene){
  return {id:'relief'+id,ch,encounter,match,title,objective,create:api=>operator(api,scene)};
}
function operator(api,scene){
  const d=api.data,story=api.story;
  d.round??=0;
  d.field??=scene.setup(d.round,story);
  const last=scene.names.length-1;
  let prev=[],ended=false,recent=0,drag=null;
  const h={
    get f(){return d.field;},get n(){return d.round;},story,
    get drag(){return drag;},set drag(v){drag=v;},
    get ready(){return scene.clear(d.field,d.round,story);},
    before(){prev.push(copy(d.field));if(prev.length>70)prev.shift();},
    note:(s,bad=false)=>api.note(s,bad),
    fail(s){api.note(s,true);api.sound('error');},
    commit(sound='tap'){
      recent=.35;
      if(sound)api.sound(h.ready?'ok':sound);api.save();
    },
  };
  function reset(){
    h.before();d.field=scene.setup(h.n,story);drag=null;h.commit();
  }
  function undo(){
    if(prev.length){d.field=prev.pop();drag=null;h.commit();}
  }
  function proceed(){
    if(!h.ready||ended)return;
    if(h.n===last){ended=true;api.finish(scene.done,scene.flags);return;}
    d.round++;d.field=scene.setup(h.n,story);drag=null;prev=[];
    api.note(scene.names[h.n]);h.commit('ok');
  }
  const left=842;
  return {
    draw(c,t){
      c.save();c.lineCap='round';c.lineJoin='round';
      panel(c,5,4,823,532);
      panel(c,left,4,353,532);
      c.save();c.beginPath();c.rect(20,18,791,504);c.clip();scene.draw(c,t,h,recent);c.restore();
      const x=left+20,mid=left+176;
      text(c,scene.names[h.n],x,43,27,cyan,'left',650,315);
      const n=scene.names.length,spacing=312/n;
      for(let i=0;i<n;i++)rect(c,x+spacing*i,71,spacing-6,5,i<h.n?mint:i===h.n?sun:'#324b5a',null,2);
      scene.details(c,h,x,mid);
      button(c,'撤回',x,388,147,54,false,!prev.length);
      button(c,'本段重來',x+159,388,153,54);
      const ready=h.ready;
      button(c,ready?(h.n<last?'下一段　→':scene.confirm):scene.pending(h),x,454,312,60,ready,!ready);
      c.restore();
    },
    key(key,down){
      if(!down||ended)return;
      if(key==='KeyZ'||key==='Backspace')undo();
      else if(key==='KeyR')reset();
      else if(key==='Enter'&&h.ready)proceed();
      else scene.key?.(h,key);
    },
    pointer(kind,x,y){
      if(ended)return;
      if(kind==='cancel'){drag=null;return;}
      if(kind==='down'&&x>=left){
        if(hit(x,y,862,388,147,54))undo();
        else if(hit(x,y,1021,388,153,54))reset();
        else if(hit(x,y,862,454,312,60))proceed();
        else scene.action?.(h,x,y);
        return;
      }
      scene.pointer?.(h,kind,x,y);
      if(kind==='up')drag=null;
    },
    tick(dt){recent=Math.max(0,recent-dt);if(!ended)scene.tick?.(h,dt);},
    hint(){return h.ready?'已達成目標，按右下角的亮鍵繼續。':scene.hint(h);},
  };
}
