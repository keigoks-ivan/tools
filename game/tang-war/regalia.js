import { forge, METAL, LEATHER, BROCADE } from './forge.js';
import { joints } from './wardrobe.js';

// Bind-space tailoring. Keep fittings on the same skeleton and draw them together.
const kits={
  yue:[0x412064,0xd8ab55,0xd5a6ff,.148,.128,-.093,1.77,-.042],
  chuan:[0x122344,0xc6cbd5,0x59acff,.177,.151,-.13,1.815,-.03],
  hong:[0x781720,0xd59b42,0xff5030,.164,.163,-.111,1.77,-.044],
  luo:[0x0c5147,0xd4a755,0x43ecc3,.156,.152,-.09,1.767,-.012]
};
const cache=new Map();
export function regalia(id){
  if(!Object.hasOwn(kits,id))return null;
  if(cache.has(id))return cache.get(id);
  const [silk,gold,stone,w,front,back,y,z]=kits[id],g=forge(joints);
  const hip='C_Hips',head='C_Head',chest='C_UpperChest';
  const waist='C_Spine',rise=id==='luo'?.1:.075;
  const ring=(h,r)=>[h+rise,w+r,(front-back)/2+r,(front+back)/2];
  g.shell(waist,0x381e1a,[ring(1.142,0),ring(1.10,.006),ring(1.058,.009)],{tile:LEATHER});
  for(const h of [1.064,1.134])g.shell(waist,gold,[ring(h+.005,.011),ring(h,.014),ring(h-.005,.011)],{tile:METAL});
  const bead=(b,x,h,d,r)=>{
    g.oval(b,gold,x,h,d,r,r,.013,{tile:METAL});
    g.oval(b,stone,x,h,d+Math.sign(d)*.009,r*.63,r*.72,.011,{tile:METAL});
  };
  for(const s of [-1,1]){
    const d=s>0?front+.015:back-.015;
    bead(waist,0,1.1+rise,d,.041);
    for(const k of [-1,1])for(let j=1;j<4;j++)
      g.oval(waist,gold,k*w*Math.sin(j*.39),1.10+rise,(front+back)/2+s*((front-back)/2+.008)*Math.cos(j*.39),.014,.022,.012,{tile:METAL,n:6});
    // Paired gilt combs, swept out above the knot.
    const span=id==='chuan'?.072:id==='yue'?.143:.11;
    for(let i=0;i<3;i++){
      const x=s*(span-i*.019);
      g.tube(head,gold,[[0,y,z,.012],[x*.65,y+.016,z-.02,.012],[x,y+.031+i*.02,z-.025,.001]],{tile:METAL,sides:5});
    }
  }
  bead(head,0,y+.025,z-.065,.024);
  if(id!=='chuan'){
    // Split brocade train. Both halves meet on the pelvis, the outer edges follow each thigh.
    for(const s of [-1,1]){
      const bones=[hip,s>0?'L_UpperLeg':'R_UpperLeg'];
      function panel(color,tile,a,b,start,end,offset){
        g.patch(bones,color,tile,10,14,(u,v)=>{
          const t=a+(b-a)*u,f=start+v*(end-start),x=t*(.083+.078*f);
          const drop=id==='hong'?.52:.62;
          const d=back-.025-(.127+back*.21)*f+.043*t*t-.009*Math.cos(t*8)*f-offset;
          return [s*x,1.084+rise-f*(drop+.02+rise-.082*t),d,x,f*drop,0,.9+.1*Math.cos(8*t),f*t*.68];
        });
      }
      panel(silk,BROCADE,0,1,0,1,0);
      panel(gold,METAL,.91,.98,0,1,.003);
      for(const h of [.08,.91,.978])panel(gold,METAL,0,.98,h,h+.016,.004);
    }
  }
  if(id==='luo'){
    for(const t of [.22,.82]){
      const x=-.17+.358*t,h=.97+.56*t;
      g.tube(chest,0x422411,[[x,h,-.174,.05],[x,h,.015,.044]],{tile:LEATHER});
    }
    const shaft=(c,r,a,b)=>g.tube(chest,c,[[-.17+.358*a,.97+.56*a,-.173,r],[-.17+.358*b,.97+.56*b,-.173,r]],{tile:c===gold?METAL:LEATHER,sides:12});
    shaft(0x4b281a,.074,0,1);
    g.oval(chest,0x281513,.188,1.53,-.173,.076,.046,.075,{rz:-.57,tile:LEATHER});
    for(const h of [0,.13,.88,.97])shaft(gold,.078,h,h+.026);
    for(let i=-2;i<=2;i++){
      const x=.19+i*.023,d=-.175+.023*(i%2),dx=.124+.018*i,l=.19+.015*Math.cos(i*3);
      g.tube(chest,0xba8250,[[x,1.49,d,.005],[x+dx,1.49+l,d,.005]],{sides:5});
      for(const s of [-1,1])g.patch(chest,0xf5dfad,BROCADE,1,4,(u,v)=>{
        const f=.55+.41*v;
        return [x+dx*f+s*u*.014,1.49+l*f,d+s*u*.017*Math.sin(Math.PI*v)];
      });
    }
  }
  const geo=g.finish();cache.set(id,geo);return geo;
}
