export function createWash(env,rinse=false){let point=null,clock=0;
 const apply=p=>rinse?env.foam.rinse(p):env.foam.lather(p);
 return {onDown(p){point=p;clock=0;apply(p)},onMove(p){if(point){const n=Math.max(1,Math.ceil(Math.hypot(p.x-point.x,p.y-point.y)/18));for(let i=1;i<=n;i++)apply({x:point.x+(p.x-point.x)*i/n,y:point.y+(p.y-point.y)*i/n})}point=p},onUp(){point=null;env.react('happy')},update(dt){if(!point)return;clock+=dt;if(clock>.08){clock=0;apply(point)}},drawOverlay(c){if(!point)return;c.save();c.translate(point.x+35,point.y-54);
 const time=performance.now()/1000;
 c.strokeStyle='#927789';c.lineWidth=2;c.lineCap='round';
 if(rinse){
  c.rotate(.54);c.strokeStyle='#83b2d8';c.lineWidth=9;c.beginPath();c.moveTo(0,0);c.quadraticCurveTo(0,-26,31,-25);c.stroke();
  c.fillStyle='#c5ecff';c.beginPath();c.arc(0,0,18,Math.PI,2*Math.PI);c.fill();c.strokeStyle='#6686ab';c.lineWidth=2;c.stroke();
  c.fillRect(-21,0,42,6);c.strokeRect(-21,0,42,6);
  c.setLineDash([9,6]);c.lineDashOffset=-time*105;
  for(let i=-3;i<=3;i++){c.strokeStyle=i%2?'#8cd8ff':'#effcff';c.lineWidth=3;c.beginPath();c.moveTo(i*5,10);c.lineTo(i*10,72+5*Math.sin(i+time*9));c.stroke()}
 }else{
  c.rotate(.38+.14*Math.sin(time*10));c.fillStyle='#cca4e9';c.beginPath();c.roundRect(-18,-9,36,43,10);c.fill();c.stroke();
  c.fillStyle='#ffdc91';c.fillRect(-10,-16,20,8);c.strokeRect(-10,-16,20,8);
  c.beginPath();c.moveTo(0,-16);c.lineTo(0,-23);c.lineTo(-18,-23);c.stroke();
  c.fillStyle='#fff4db';c.beginPath();c.arc(0,12,11,0,7);c.fill();
  for(let i=0;i<4;i++){const f=(time*1.6+i/4)%1;c.globalAlpha=1-f;c.drawImage(env.foam.sprite(i%3),-42+10*Math.sin(time*5+i),4-f*35,13,13)}
 }
 c.restore()}};
}
export function createShape(env,curly=true){let point=null;const handled=new Set();const apply=p=>env.hair.shape(p,curly,handled);
 return {onDown(p){point=p;handled.clear();apply(p)},onMove(p){if(point){const n=Math.max(1,Math.ceil(Math.hypot(p.x-point.x,p.y-point.y)/18));for(let i=1;i<=n;i++)apply({x:point.x+(p.x-point.x)*i/n,y:point.y+(p.y-point.y)*i/n})}point=p},onUp(){point=null;handled.clear();env.react('happy')},drawOverlay(c){if(!point)return;c.save();c.translate(point.x+24,point.y-24);c.rotate(-.4);c.fillStyle='#e9c293';c.strokeStyle='#a17f8e';c.lineWidth=2;c.beginPath();c.roundRect(-6,-26,12,38,5);c.fill();c.stroke();c.fillStyle=curly?'#c9addb':'#a7d4c7';c.beginPath();c.roundRect(-9,8,18,23,5);c.fill();c.stroke();if(curly){c.strokeStyle='#fff8e2';for(let i=0;i<4;i++){c.beginPath();c.moveTo(-6,-20+i*7);c.lineTo(6,-16+i*7);c.stroke()}}else{c.strokeStyle='#edf7ee';c.beginPath();c.moveTo(2,-24);c.lineTo(2,7);c.stroke()}c.restore()}};
}

export function createDryer(env){
 let point=null,time=0;
 function blow(p){
  point=p;env.foam.dry(p);
  const direction=p.x<195?-1:1;
  for(const s of env.hair.strands){
   if(s.bang||s.tie?.fixed)continue;
   for(let i=Math.max(3,(s.tie?.index||0)+1);i<s.nodes.length;i++){
    const n=s.nodes[i],force=Math.max(0,1-Math.hypot(n.x-p.x,n.y-p.y)/120);
    n.px-=direction*force*(2+.9*Math.sin(time*14+i*.5));n.py+=force*.8;
   }
  }
 }
 return {onDown:blow,onMove(p){
  const a=point||p,steps=Math.ceil(Math.hypot(a.x-p.x,a.y-p.y)/40);
  for(let i=1;i<steps;i++)env.foam.dry({x:a.x+(p.x-a.x)*i/steps,y:a.y+(p.y-a.y)*i/steps});
  blow(p)
 },update(dt){if(point){time+=dt;blow(point)}},onUp(){point=null;env.react('happy')},
 drawOverlay(c){if(!point)return;c.save();c.translate(point.x,point.y);if(point.x>195)c.scale(-1,1);
 c.lineCap='round';c.strokeStyle='#fffde8';c.lineWidth=3;c.setLineDash([14,6]);c.lineDashOffset=time*75;
 for(let i=-1;i<=1;i++){c.beginPath();c.moveTo(15,i*6);c.quadraticCurveTo(-12,i*12+6*Math.sin(time*10),-55,i*21);c.stroke()}
 c.setLineDash([]);c.fillStyle='#a28aca';c.fillRect(40,7,12,31);c.fillStyle='#fcc1d3';c.beginPath();c.roundRect(16,-13,49,26,10);c.fill();c.stroke();c.fillStyle='#896492';c.beginPath();c.arc(51,0,8,0,7);c.fill();c.restore()}};
}
