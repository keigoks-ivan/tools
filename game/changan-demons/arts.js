import { X,Z } from './director.js';
import { strokes } from './strokes.js';
import { spirits } from './spirits.js';

const {PI,sin,cos,min,max}=Math,tau=PI*2;
const gold=0xffb85e;
const styles={
  violet:{color:0xab58ff,turn:.61,lift:1.18},
  azure:{color:0x28bdff,turn:-.79,lift:1.42},
  amber:{color:0xff541c,turn:.49,lift:1.06},
  jade:{color:0x23edb3,turn:-.42,lift:1.83}
};
const ease=t=>{t=max(0,min(t,1));return t*t*(3-2*t)};

export function arts(root,small){
  const brush=strokes(root,small),spirit=spirits(root,small);
  const {line,cut}=brush;
  const calm=matchMedia('(prefers-reduced-motion: reduce)').matches;
  const portrait=matchMedia('(max-aspect-ratio: 3/4)');
  const shot={turn:0,lift:0,pull:0,aim:0,shade:0};
  let cast=null,draw=null,kick=0;

  function rain(x,y,z,r,n,color,phase){
    for(let i=0;i<n;i++){
      const a=i*2.4+phase,d=r*Math.sqrt((i+.5)/n);
      line(x+d*cos(a)-.64,y+5.6+(i%4)*.44,z+d*sin(a),.79,-6.87,0,
        i%4?color:gold,.088+(i%3)*.025,.31+.055*(i%4),.94,i%6*.028);
    }
  }
  function impact(x,y,z,r,id,color,big){
    const n=big?(small?16:28):9;
    for(let i=0;i<n;i++){
      const a=i*tau/n+.18,rise=id==='azure'?3.1:id==='amber'?1.85:.85;
      const d=r*(.34+.57*(i%5)/5),h=(.3+.7*sin(i*5.36)**2)*rise;
      line(x+.36*cos(a),y+.12,z+.36*sin(a),d*cos(a),h,d*sin(a),i%3?color:gold,
        big?.145:.093,big?.54:.35,.91,(i%4)*.018);
      if(id==='azure')line(x+d*cos(a),y,z+d*sin(a),.28*cos(a),h*1.58,.28*sin(a),color,.16,.58,1,.082);
    }
    for(const s of [-1,1])cut(x,y+.22,z,s*.3,s*.048,r*.88,s*5.92,color,.087,.67,.84);
  }
  function event(e,a){
    const id=a.heroProfile.id,{color}=styles[id];
    const x=X(e.x??a.hero.x),z=Z(e.y??a.hero.y),floor=a.world.floor(x,z);
    const y=floor+1.03+(a.mounted?.75:0)+(a.hero.height||0);
    const facing=e.facing??a.hero.facing,r=(e.radius||180)/60;
    if(e.type==='musouStart'){
      draw=null;spirit.hide();
      cast={id,time:0,r:e.finishRadius/60,impact:e.impact,duration:e.duration};
      for(let i=0;i<9;i++){
        const a=i*tau/9,dx=cos(a)*3,dz=sin(a)*3;
        line(x+dx,floor+.1,z+dz,-dx,1.28,-dz,color,.09,.35,1,i*.027);
      }
    }else if(e.type==='musouFinish'){
      kick=1;
      impact(x,floor,z,r,id,color,true);
      if(id==='jade')rain(x,floor,z,r,small?16:36,color,.65);
      for(let i=0;i<4;i++){
        const s=i%2?1:-1;
        cut(x,y,z,facing+i*1.57,s*.29,r*(.5+i*.1),s*3.95,i===1?gold:color,.17,.63,.96,i*.024);
      }
    }else if(id==='jade'&&e.type==='slash'){
      draw={time:0,age:0,released:false,heavy:e.kind==='heavy'};
    }else if(e.type==='arrow'){
      if(draw)draw.released=true;
      const d=min(e.range/60,5.4),s=e.fxTier>=4;
      line(x,y+.2,z,d*cos(facing),0,d*sin(facing),s?gold:color,s?.26:.18,.24);
      if(s)for(const sign of [-1,1]){
        cut(x,y+.15,z,facing,sign*.44,1.15,sign*2.98,color,.21,.31);
        line(x,y+.22,z,d*cos(facing)+sign*.63*sin(facing),sign*.22,d*sin(facing)-sign*.63*cos(facing),color,.087,.24);
      }
    }else if(e.type==='arrowImpact'){
      for(let i=0;i<5;i++){
        const a=i*tau/5;
        line(x,y,z,cos(a)*1.14,sin(a)*1.14,sin(a+.9)*1.09,i%2?color:gold,.093,.31);
      }
    }else if(e.type==='land'&&e.plunge){
      impact(x,floor,z,r,id,color,false);kick=.55;
    }else if(e.type==='swing'||e.type==='airSlash'){
      const last=e.last&&e.combo===a.heroProfile.chain.length;
      const heavy=e.kind==='heavy'||e.counter||last;
      const s=((e.combo||0)+(e.index||0))%2?1:-1;
      if(heavy&&e.last)kick=.48;
      if(id==='jade'){
        if(e.flurry)rain(x,floor,z,r,small?8:17,color,e.index*.59);
        return;
      }
      const wide=e.flurry||heavy;
      const tilt=id==='amber'?.79:id==='azure'?.21:.42;
      cut(x,y,z,facing,s*tilt,r*.73,s*(wide?4.26:2.94),color,wide?.28:.21,wide?.44:.32,.96);
      if(id==='amber'||wide)cut(x,y+.12,z,facing,-s*tilt*.79,r*.64,-s*3.3,
        id==='azure'?0x5ee7ff:gold,.146,.32,.82,.045);
      if(e.from){
        const ox=X(e.from.x),oz=Z(e.from.y);
        for(const offset of [-.19,0,.19])line(ox,y+offset,oz,x-ox,offset*1.5,z-oz,
          offset?color:gold,offset?.18:.062,.34,-1);
      }
      if(id==='azure'&&wide)impact(x,floor,z,r,id,color,false);
      if(id==='amber'&&wide){
        for(let i=0;i<4;i++){
          const ang=facing-1.06+i*.71;
          line(x,y-.42,z,cos(ang)*2,.83,sin(ang)*2,color,.19,.34,1,i*.026);
        }
      }
      if(id==='violet'&&e.flurry){
        const dx=sin(facing)*r*.91,dz=-cos(facing)*r*.91;
        line(x-dx,y+s*2.31,z-dz,2*dx,-s*4.62,2*dz,color,.26,.41,-1.1);
      }
    }
  }
  function update(a,dt,p,yaw=0){
    brush.update(dt);
    kick*=Math.exp(-dt*7);
    shot.turn=shot.lift=shot.aim=shot.shade=0;
    shot.pull=calm?0:kick*.96;
    if(draw){
      draw.time+=dt;
      if(draw.released)draw.age+=dt;
      const h=a.hero;
      if(h.action==='hurt'||h.action==='dead'||a.heroProfile.id!=='jade'||draw.time>1.18||draw.age>.23){
        draw=null;spirit.hide();
      }else spirit.aim(p,h,a.mounted,ease(draw.time/.23),ease(draw.age/.23),draw.heavy);
    }
    if(!cast)return;
    const t=cast.time+=dt;
    const {id,impact,duration,r}=cast;
    if(t>duration+.14||a.heroProfile.id!==id||a.hero.hp===0){
      spirit.hide();cast=null;return;
    }
    const open=ease(t/.57),burst=ease((t-impact+.11)/.5);
    const alpha=ease(t/.26)*(1-ease((t-impact-.09)/(duration-impact+.05)));
    const style=styles[id];
    const strength=alpha*(.7+.3*open);
    if(!calm){
      shot.turn=style.turn*strength*sin(PI*t/duration);
      shot.pull+=strength*(1.36+1.22*burst+1.05*open);
      if(portrait.matches)shot.pull+=strength*(id==='amber'?3.9:id==='jade'?1.8:0);
      shot.lift=style.lift*alpha*(.3+.7*open);
      shot.aim=alpha*.37;
    }
    shot.shade=alpha*(calm?.12:.37);
    spirit.show(id,t,open,burst,alpha,p,yaw+shot.turn,a.mounted,r,style.color);
  }
  function clear(){
    cast=null;draw=null;kick=0;
    brush.clear();spirit.hide();
  }
  return {event,update,clear,shot,brush};
}
