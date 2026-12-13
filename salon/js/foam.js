// Each patch stays on its strand. Repeated washing thickens nearby suds only.
export class FoamSystem{
 constructor(hair){this.hair=hair;this.bubbles=[];this.water=[];this.sprites=[]}
 point(b){
  const s=this.hair.strands[b.strand];if(!s||s.nodes.length<2)return null;
  const t=b.u*(s.nodes.length-1),i=Math.min(s.nodes.length-2,Math.floor(t)),a=s.nodes[i],c=s.nodes[i+1],f=t-i;
  return {x:a.x+(c.x-a.x)*f+b.dx,y:a.y+(c.y-a.y)*f+b.dy};
 }
 anchor(p){
  let best=42,hit=null;
  for(const s of this.hair.strands)for(let i=1;i<s.nodes.length;i++){
   const a=s.nodes[i-1],b=s.nodes[i],x=b.x-a.x,y=b.y-a.y;
   const f=Math.max(0,Math.min(1,((p.x-a.x)*x+(p.y-a.y)*y)/(x*x+y*y||1)));
   const d=Math.hypot(p.x-a.x-x*f,p.y-a.y-y*f);
   if(d<best){best=d;hit={strand:s.id,u:(i-1+f)/(s.nodes.length-1),dx:0,dy:0}}
  }
  return hit;
 }
 nearby(list,p,r){
  return list.filter(b=>{const q=this.point(b);return q&&Math.hypot(q.x-p.x,q.y-p.y)<r});
 }
 lather(p){
  const hit=this.anchor(p);if(!hit)return 0;
  const local=this.nearby(this.bubbles,this.point(hit),24);
  for(let i=0;i<6;i++){
   if(local.length<20){
    const a=Math.random()*6.28,r=Math.random()*20;
    const b={...hit,dx:Math.cos(a)*r,dy:Math.sin(a)*r,size:6+Math.random()*10};
    this.bubbles.push(b);local.push(b);
   }else{
    const b=local.reduce((a,b)=>a.size<b.size?a:b);
    b.size+=Math.min(1,(25-b.size)*.09);
   }
  }
  return 6;
 }
 rinse(p){
  const before=this.bubbles.length,washed=new Set(this.nearby(this.bubbles,p,58));
  if(washed.size)this.bubbles=this.bubbles.filter(b=>!washed.has(b));
  const hit=this.anchor(p);
  if(hit&&!this.nearby(this.water,this.point(hit),16).length)this.water.push({...hit,size:5});
  return before-this.bubbles.length;
 }
 dry(p){const drops=new Set(this.nearby(this.water,p,85));if(drops.size)this.water=this.water.filter(b=>!drops.has(b))}
 snapshot(){return structuredClone(this.bubbles)}
 restore(saved,water){
  const clean=list=>(Array.isArray(list)?list:[]).filter(b=>b&&Number.isInteger(b.strand)&&this.hair.strands[b.strand]&&Number.isFinite(b.u)&&b.u>=0&&b.u<=1&&Number.isFinite(b.dx)&&Math.abs(b.dx)<=20&&Number.isFinite(b.dy)&&Math.abs(b.dy)<=20&&Number.isFinite(b.size)&&b.size>=3&&b.size<=25).map(b=>({...b}));
  this.bubbles=clean(saved);this.water=clean(water);
 }
 sprite(i){
  if(this.sprites[i])return this.sprites[i];
  const tile=document.createElement('canvas');tile.width=tile.height=96;
  const c=tile.getContext('2d'),g=c.createRadialGradient(33,26,4,48,48,46);
  g.addColorStop(0,'#ffffff');g.addColorStop(.48,'#f9fdffcc');g.addColorStop(.82,['#b6e6faf0','#e2d6fff0','#ffddebeb'][i]);g.addColorStop(1,'#ffffff');
  c.fillStyle=g;c.beginPath();c.arc(48,48,46,0,Math.PI*2);c.fill();
  c.strokeStyle='#a9cddd';c.lineWidth=2;c.stroke();c.strokeStyle='white';c.lineWidth=8;c.lineCap='round';
  c.beginPath();c.arc(48,48,33,3.4,4.42);c.stroke();c.fillStyle='white';c.beginPath();c.arc(69,65,6,0,7);c.fill();
  return this.sprites[i]=tile;
 }
 draw(c,now){
  c.save();
  for(const b of this.water){const p=this.point(b);if(!p)continue;c.save();c.translate(p.x,p.y);c.fillStyle='#83d6ffda';c.strokeStyle='#e8fbff';c.lineWidth=1.4;c.beginPath();c.moveTo(0,-8);c.bezierCurveTo(-17,12,17,12,0,-8);c.fill();c.stroke();c.restore()}
  for(const b of this.bubbles){const p=this.point(b);if(!p)continue;const r=b.size*(1+.04*Math.sin(now*.003+b.dx));c.drawImage(this.sprite(b.strand%3),p.x-r,p.y-r,2*r,2*r)}
  c.restore();
 }
}
