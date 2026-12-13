// 北野的掃描台與高架救援班共用的視窗邊欄；中央保留各現場設備的操作空間。
import { text, rect, button, line, hit } from './console-art.mjs';
export { text, rect, button, line, hit };
export const ice='#94eee9', gold='#ffc977', ink='#0b1b26', grey='#a7bfc9', white='#e7f1f2', red='#ff876d';
export const clamp=(n,l,h)=>Math.max(l,Math.min(h,n));
export function circle(c,x,y,r,color,stroke=null,w=1){
  c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fillStyle=color;c.fill();
  if(stroke){c.strokeStyle=stroke;c.lineWidth=w;c.stroke();}
}
export function fade(c,x,y,w,h,colors,vertical=true){
  const g=c.createLinearGradient(x,y,vertical?x:x+w,vertical?y+h:y);
  colors.forEach((color,i)=>g.addColorStop(i/(colors.length-1),color));
  c.fillStyle=g;c.fillRect(x,y,w,h);
}
export function side(c,index,total,title,notes,accent=ice){
  rect(c,835,10,353,520,'#0b1923','#304b5a',13);
  for(let i=0;i<total;i++)rect(c,858+i*311/total,35,311/total-7,5,i<=index?accent:'#334550',null,2);
  text(c,String(index+1).padStart(2,'0')+' / '+String(total).padStart(2,'0'),859,70,22,accent);
  text(c,title,857,114,31,white,'left',750,312);
  line(c,858,145,1165,145,'#294451');
  notes.forEach((t,i)=>text(c,t,859,179+i*35,23,i===0?accent:white,'left',i===0?700:500,306));
}
export function action(c,i,label,active=false,disabled=false){
  button(c,label,858,463-69*i,307,53,active,disabled);
}
export const pressed=(x,y,i)=>hit(x,y,858,463-69*i,307,53);
export function label(c,x,y,w,t,color=ice){
  rect(c,x,y,w,42,'#0c1922e8','#4d6570',5);
  text(c,t,x+w/2,y+22,22,color,'center',650,w-14);
}
export function change(api){
  api.sound('tap');api.save();
}
export function alert(api,msg){
  api.sound('error');api.note(msg,true);
}
export function complete(api,msg){
  api.sound('ok');api.note(msg);api.save();
}
