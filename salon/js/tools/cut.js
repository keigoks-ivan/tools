import {playSfx} from '../sfx.js?v=18';
import {scissors} from './visual.js?v=18';
export function createCut(env){
 let p=null,stamp=0,moved=0,fringe=false;
 const point=q=>fringe?{x:q.x,y:Math.max(194,q.y)}:q;
 return {
  onDown(q){
   // Keep a swipe that starts on the fringe away from the longer locks behind it.
   fringe=q.x>=128&&q.x<=262&&q.y>=174&&q.y<=266;
   p=point(q);
   const radius=fringe?18:12;
   let y=p.y;
   if(fringe){
    const ends=env.hair.strands.filter(s=>s.bang).map(s=>s.nodes.at(-1)).filter(t=>Math.abs(t.x-p.x)<=radius);
    const tip=Math.max(...ends.map(t=>t.y));
    if(y>=tip-10&&y<=tip+10)y=Math.max(194,tip-15);
   }
   const count=env.hair.cut({x:p.x-radius,y},{x:p.x+radius,y},fringe);
   if(count){moved=performance.now();env.react('happy');playSfx('snip')}
  },
  onMove(q){
   if(!p)return;
   const next=point(q),count=env.hair.cut(p,next,fringe);
   if(count){moved=performance.now();env.react(count>7?'surprise':'happy');if(performance.now()-stamp>140){playSfx('snip');stamp=performance.now()}}
   p=next;
  },
  onUp(){p=null},
  drawOverlay(ctx){if(p)scissors(ctx,p,performance.now()-moved<220)}
 }
}
