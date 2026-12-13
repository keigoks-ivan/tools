// 現場設備的螢幕用固定邏輯座標，文字與 HUD 使用相同的繁中字型。
import { BODY } from '../typography.mjs';

export function rect(c,x,y,w,h,fill,stroke=null,r=6){
  c.beginPath();
  if(r&&c.roundRect)c.roundRect(x,y,w,h,r);else c.rect(x,y,w,h);
  if(fill){c.fillStyle=fill;c.fill();}
  if(stroke){c.lineWidth=1.5;c.strokeStyle=stroke;c.stroke();}
}
export function text(c,s,x,y,size,color='#edfaff',align='left',weight=600,maxWidth=1200){
  c.font=weight+' '+size+'px '+BODY;c.fillStyle=color;c.textAlign=align;c.textBaseline='middle';
  c.fillText(String(s),x,y,maxWidth);
}
export function line(c,x0,y0,x1,y1,color,width=2){
  c.beginPath();c.moveTo(x0,y0);c.lineTo(x1,y1);c.lineWidth=width;c.strokeStyle=color;c.stroke();
}
export function hit(x,y,bx,by,bw,bh){return x>=bx&&x<bx+bw&&y>=by&&y<by+bh;}
export function button(c,label,x,y,w,h,active=false,disabled=false){
  c.save();
  if(disabled)c.globalAlpha*=.4;
  const ramp=c.createLinearGradient(x,y,x,y+h);
  ramp.addColorStop(0,active?'#b5fff4':'#29475a');ramp.addColorStop(1,active?'#56d7c3':'#122633');
  rect(c,x,y,w,h,ramp,active?'#c6fff3':'#537586',8);
  line(c,x+9,y+h-4,x+w-9,y+h-4,active?'#48b9ac':'#0a1d29',2);
  text(c,label,x+w/2,y+h/2,Math.min(25,Math.round(h*.54)),active?'#08222b':'#eeffff','center',700,w-14);
  c.restore();
}
