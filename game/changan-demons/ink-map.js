import { channel, relief, tracks, roadDistance } from './land.js';

const {sin,cos,abs,PI}=Math;
// Sample both the route and its red overprint in the same road coordinates.
export function inkRoad(a,b){
  const xy=p=>[400+p.x*2,244+p.z*2];
  const path='M'+xy(a);
  const on=(p,r)=>Math.abs((p.x-r.start.x)*r.az-(p.z-r.start.z)*r.ax)<.01;
  const road=tracks.find(r=>on(a,r)&&on(b,r));
  if(!road)return path+'L'+xy(b);
  const along=p=>(p.x-road.start.x)*road.ax+(p.z-road.start.z)*road.az;
  const start=along(a),end=along(b),step=Math.sign(end-start);
  let d=path;
  for(let i=step>0?Math.floor(start)+1:Math.ceil(start)-1;step*(end-i)>0;i+=step){
    const wave=sin(PI*i/road.d)*(sin(i*.23)+.46*sin(i*.54))*.94;
    d+='L'+xy({x:road.start.x+road.ax*i-road.az*wave,z:road.start.z+road.az*i+road.ax*wave})
      .map(v=>v.toFixed(1));
  }
  return d+'L'+xy(b);
}

let sheet;
export function inkMap(){
  if(sheet)return sheet;
  sheet=document.createElement('canvas');
  sheet.width=2160;sheet.height=1200;sheet.setAttribute('aria-hidden','true');
  const c=sheet.getContext('2d');
  c.scale(2.4,2.4);
  let seed=742;
  const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  function stroke(points,color,size){
    c.beginPath();
    for(const [x,y] of points)c.lineTo(x,y);
    c.strokeStyle=color;c.lineWidth=size;c.stroke();
  }
  function spot(x,y,w,h,color){
    c.beginPath();c.ellipse(x,y,w,h,0,0,PI*2);c.fillStyle=color;c.fill();
  }
  c.fillStyle='#ead4a5';c.fillRect(0,0,900,500);
  for(let i=0;i<1700;i++)spot(rand()*900,rand()*500,rand()*49,rand()*18,i%2?'#a76e2907':'#fff7c40d');
  // The two river beds and the coast follow the same waterline as the walker.
  function bank(n,horizontal,lo,hi){
    const edge=[];
    for(let j=0;j<=n;j+=2){
      let best=lo,error=Infinity;
      for(let k=lo;k<=hi;k+=.5){
        const v=channel(((horizontal?j:k)-400)/2,((horizontal?k:j)-244)/2);
        if(v<error){error=v;best=k}
      }
      edge.push(horizontal?[j,best]:[best,j]);
    }
    return edge;
  }
  const rivers=[bank(429,true,163,221),bank(500,false,431,465)];
  const sea=Array.from({length:251},(_,i)=>[830+10*sin((i-122)*.12)+8*sin((i-122)*.25),2*i]);
  stroke(sea,'#415e58',2);c.lineTo(900,500);c.lineTo(900,0);c.fillStyle='#91afa2';c.fill();
  c.save();c.clip();
  for(let y=0;y<510;y+=5)for(let x=800+y%2*8;x<920;x+=16)
    stroke([[x,y],[x+4,y-2],[x+8,y-2.5],[x+12,y-2],[x+16,y]],'#3f635b88',.6);
  c.restore();
  c.lineJoin='round';c.lineCap='round';
  rivers[0].push(rivers[1][101]);
  for(const [width,color] of [[17,'#615737'],[15,'#f9e3ae'],[13,'#476d67'],[11,'#8aaea1'],[4,'#b6c8a9']]){
    rivers.forEach((r,i)=>stroke(r,color,width*(i?1:.7)));
  }
  function peak(x,y,w,h,west){
    const ridge=[],lean=(rand()-.5)*w*.95,shape=.75+rand()*1.5;
    for(let i=-18;i<=18;i++){
      const u=i/18,t=1-abs(u);
      ridge.push([x+w*u+lean*t,y-h*(t**shape*.68+t*.32+.038*sin(i*1.21)+rand()*.05)]);
    }
    const wash=c.createLinearGradient(x,y-h,x,y);
    wash.addColorStop(0,west?'#946133':'#365854');
    wash.addColorStop(.47,west?'#d69c61':'#80977a');
    wash.addColorStop(1,'#ecdbb6');
    stroke(ridge,'#453c29',1.3);c.fillStyle=wash;c.fill();
    c.save();c.clip();
    for(let i=0;i<34;i++){
      const [a,b]=ridge[i];
      stroke([[a,b],[a+rand()*3,b+h*.13],[a+rand()*6-1,b+h*.21],[a+w*.28,b+h*(.3+rand()*.5)]],
        i<18?'#fff2c783':'#23352c88',rand()*1.25);
    }
    c.restore();
    for(let i=0;i<14;i++){
      const [a,b]=ridge[Math.floor(rand()*35)];
      spot(a,b,rand()*1.6,.5+rand(), '#2c382baf');
    }
  }
  for(let y=6;y<532;y+=13)for(let x=rand()*18;x<835;x+=13+rand()*14){
    const z=y+rand()*7;
    const {h,water,road,desert,town}=relief((x-400)/2,(z-244)/2);
    if(water<7||town<3||road<4)continue;
    if(h>4&&rand()<.53){
      const height=Math.min(46,7+h*1.42+rand()*8);
      const top=(z-height-244)/2;
      if(channel((x-400)/2,top)>3&&roadDistance((x-400)/2,top)>5&&
        roadDistance((x-400)/2,top+height/4)>5)peak(x,z,14+rand()*16,height,desert>.45);
    }
    else if(rand()<.44){
      for(let i=0;i<5;i++){
        const a=x+i*3,b=z-rand()*5;
        stroke([[a,b],[a,b-7]],'#564327',.75);
        for(let k=0;k<3;k++)spot(a,b-4-2*k,2.5-k*.6,1.65,'#304b36a6');
      }
    }else stroke([[x-6,z],[x,z-.9],[x+9,z]],'#90663b85',.65);
  }
  // Leave bands of pale paper between successive ridges.
  for(const [x,y,w] of [[53,36,87],[142,295,97],[334,65,92],[672,95,81],[196,363,65],[712,390,111],[497,455,75]]){
    c.save();c.translate(x,y);c.scale(w/86,1);
    const haze=c.createRadialGradient(0,0,1,0,0,68);
    haze.addColorStop(0,'#fff1c5d9');haze.addColorStop(1,'#fff1c500');
    c.save();c.scale(1.5,.21);c.fillStyle=haze;c.fillRect(-70,-70,140,140);c.restore();
    for(const [dx,dy] of [[0,0],[20,4],[-15,-5]]){
      c.beginPath();c.moveTo(dx-50,dy);
      c.bezierCurveTo(dx-30,dy-1,dx-32,dy-6,dx-13,dy-2);
      c.bezierCurveTo(dx+5,dy+2,dx+14,dy-4,dx+43,dy);
      c.strokeStyle='#fff3ceba';c.lineWidth=1.8;c.stroke();
    }
    c.restore();
  }
  for(const [x,y,k] of [[858,120,.9],[878,142,.6],[865,412,1.1]]){
    c.save();c.translate(x,y);c.scale(k,k);
    stroke([[-15,-2],[-10,3],[10,3],[16,-2],[-15,-2]],'#523e26',1);
    c.fillStyle='#a86740';c.fill();
    stroke([[0,-2],[0,-27]],'#433724',1);
    stroke([[-9,-5],[-7,-22],[5,-25],[8,-6],[-9,-5]],'#654932',1);
    c.fillStyle='#f3dfb4';c.fill();
    for(let j=0;j<4;j++)stroke([[-8,-8-j*4],[6,-9-j*4]],'#8b7049',.65);
    c.restore();
  }
  for(let i=0;i<30000;i++){
    const x=rand()*900,y=rand()*500;
    c.fillStyle=i%2?'#69380519':'#fff6ce35';c.fillRect(x,y,.3+rand()*2,.3+rand()*.6);
  }
  return sheet;
}
