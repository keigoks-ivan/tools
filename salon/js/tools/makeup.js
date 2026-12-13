import {palette} from '../data.js?v=18';
const zones={eyes:272,cheeks:307,lips:325};
export function restoreMakeup(value){
 return Object.fromEntries(Object.keys(zones).filter(k=>Number.isInteger(value?.[k])&&palette[value[k]]).map(k=>[k,value[k]]));
}
export function createMakeup(env){
 let last;
 function apply(p){
  const x=Math.abs(p.x-195);
  if(x>72||p.y<240||p.y>354)return;
  const zone=p.y<293?'eyes':x<25&&p.y>=303?'lips':'cheeks';
  if(last===zone)return;
  last=zone;env.makeup[zone]=env.colorIndex;env.react('happy');
 }
 return {onDown(p){last=null;apply(p)},onMove:apply,onUp(){last=null},drawOverlay(){}};
}
export function drawMakeup(c,makeup,dx){
 c.save();c.translate(195+dx,0);
 for(const [zone,index] of Object.entries(makeup)){
  const color=palette[index].join(','),y=zones[zone];
  if(zone==='lips'){
   c.fillStyle='rgba('+color+',.67)';c.beginPath();c.moveTo(-19,y-1);c.quadraticCurveTo(0,y+10,19,y-1);c.quadraticCurveTo(0,y+20,-19,y-1);c.fill();
   c.fillStyle='#fff8';c.beginPath();c.ellipse(-3,y+7,4,1,0,0,7);c.fill();continue;
  }
  const eyes=zone==='eyes';
  for(const side of [-1,1]){
   c.save();c.translate(side*(eyes?33:45),y);c.rotate(side*(eyes?-.24:-.12));c.scale(1,eyes?.45:.72);
   const g=c.createRadialGradient(0,0,1,0,0,21);g.addColorStop(0,'rgba('+color+',.86)');g.addColorStop(1,'rgba('+color+',0)');
   c.fillStyle=g;c.fillRect(-21,-21,42,42);c.fillStyle='#fff8dc';c.beginPath();c.arc(side*7,-3,2.6,0,7);c.arc(side*12,2,1.6,0,7);c.fill();c.restore();
  }
 }
 c.restore();
}
