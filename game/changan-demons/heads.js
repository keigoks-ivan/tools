import { SKIN, MANE, SILVER, GILT, ink, gold, mix, sample, tau } from './sculpt.js';

const {sin,cos,abs,exp,pow}=Math;
const head='Head',hair=0x171116;
const bump=(x,y,w,h)=>exp(-((x/w)**2+(y/h)**2));
const white=0xffffff;

// Cross-sections measured from the concept portraits, top to bottom.
// Height, cheek radius, front and back depths, portrait row, centre and half-width.
const queen=[
  [1.951,.004,.126,.102,115,1420,7],[1.927,.076,.195,.031,165,1422,135],
  [1.892,.096,.221,.012,233,1425,171],[1.853,.097,.229,.004,313,1426,179],
  [1.808,.094,.233,.009,398,1427,176],[1.782,.092,.229,.017,449,1427,174],
  [1.751,.088,.232,.03,508,1428,164],[1.720,.078,.228,.045,567,1429,146],
  [1.691,.061,.226,.088,620,1431,115],[1.667,.043,.218,.131,666,1432,81],
  [1.653,.023,.21,.163,693,1432,44],[1.65,.002,.19,.186,699,1432,3]
];
const warden=[
  [1.964,.002,.116,.114,59,261,5],[1.913,.084,.212,.021,185,271,172],
  [1.864,.101,.238,.001,286,281,203],[1.827,.098,.241,.003,365,291,198],
  [1.802,.096,.241,.007,414,297,194],[1.786,.092,.233,.009,446,301,185],
  [1.762,.092,.236,.017,492,306,186],[1.735,.079,.228,.034,548,313,159],
  [1.703,.069,.229,.067,610,321,132],[1.675,.048,.222,.098,668,327,96],
  [1.656,.027,.223,.161,710,332,54],[1.647,.002,.201,.195,723,334,4]
];

export function humanHead(g,fox,royal){
  const {patch,oval,tube}=g;
  const rows=fox?queen:warden;
  patch(head,white,SKIN,royal?60:40,royal?56:34,(u,v)=>{
    const [y,w,front,back,row,cx,d]=sample(rows,v);
    const a=(u-.5)*tau,l=sin(a),z=cos(a),x=w*l,ax=abs(x);
    const px=cx+d*l,py=row-(fox?.018:.118)*d*l;
    const high=fox?1.782:1.786;
    // Project the portrait onto a skull with separate orbital, nasal,
    // cheek, philtrum, lip and chin volumes. The rear sits under the hair.
    const depth=(front-back)*.5*pow(abs(z),z>0?.7:1)*Math.sign(z);
    let relief=.009*bump(ax-.044,y-high-.02,.034,.013)-.01*bump(ax-.044,y-high,.023,.012);
    relief+=.009*bump(ax-.054,y-high+.025,.028,.019);
    relief+=.016*bump(x,y-1.754,.013,.043)+(fox?.015:.023)*bump(x,y-1.727,.013,.012);
    relief+=.008*bump(ax-.012,y-1.722,.009,.007);
    relief+=.006*bump(x,y-1.703,.035,.015)+.004*bump(x,y-1.691,.028,.006);
    relief-=.004*bump(x,y-1.696,.029,.003);
    if(!fox)relief-=.009*bump(ax-.061,y-1.718,.018,.028);
    return [x,y,(front+back)*.5+depth+relief*Math.max(0,z),px/1672,1-py/941,0,z<0?.52:1];
  });
  const flesh=fox?0xad725c:0x74493d;
  oval(head,hair,0,1.835,.069,.107,.133,.102,0,0,MANE,16);
  for(const s of [-1,1]){
    oval(head,flesh,s*.091,1.761,.132,.018,.034,.014,-s*.24);
    for(let j=0;j<3;j++){
      const dx=j*.005;
      tube(head,hair,[[s*(.063+dx),1.88,.174,.014],[s*(.086+dx),1.821,.172,.013],
        [s*(.083+dx),1.745,.155,.006],[s*(.097+dx),1.659,.171,.001]],0,5,8);
    }
  }
  if(!fox){
    // Black gauze futou, knotted at the back with two windblown ties.
    patch(head,white,SKIN,32,8,(u,v)=>{
      const [y,w,d,row]=sample([[2.032,.005,.005,4],[2.013,.077,.091,32],[1.953,.101,.113,94],
        [1.924,.113,.136,151],[1.864,.117,.141,265],[1.842,.115,.14,316]],v);
      const a=(u-.5)*tau;
      return [w*sin(a),y+.009*sin(a),.109+d*cos(a),(269+208*sin(a))/1672,1-(row-20*sin(a))/941];
    });
    oval(head,ink,0,1.93,-.007,.053,.049,.047);
    for(const s of [-1,1]){
      patch(head,0x26232b,0,3,12,(u,v)=>[s*(.027+.38*v+.037*sin(v*6)),1.94-.26*v+.052*sin(v*6)+u*.031,-.018-.29*v+.032*u,0,0,v]);
    }
    if(royal)tube(head,gold,[[-.111,1.852,.124,.002],[0,1.86,.25,.003],[.111,1.864,.124,.002]],GILT,5,18);
    return;
  }
  // Rolled coiffure and raised bun. Separate hairpins hold the silhouette in profile.
  oval(head,hair,0,1.991,.073,.113,.103,.092,0,0,0,16);
  oval(head,hair,0,1.93,.102,.13,.082,.122,0,0,MANE,16);
  patch(head,white,SKIN,32,12,(u,v)=>{
    const a=(u-.5)*tau;
    const [y,w,r,row]=sample([[2.065,.03,.063,6],[2.027,.102,.104,41],[1.974,.127,.118,103],
      [1.92,.123,.134,181],[1.881,.099,.121,255]],v);
    return [w*sin(a),y,.103+r*cos(a),(1423+245*sin(a))/1672,1-row/941];
  });
  for(const s of [-1,1]){
    for(let i=0;i<4;i++){
      const d=i*.012;
      tube(head,0x241716,[[s*.003,1.875+d,.194,.013],[s*.067,1.91+d,.184,.032],
        [s*.105,1.878+d,.121,.03],[s*.075,1.897+d,.023,.019]],0,7,11);
    }
    const x=s*.104;
    tube(head,gold,[[x,1.749,.134,.002],[s*.111,1.656,.134,.002]],GILT);
    for(let j=0;j<4;j++)oval(head,j%2?gold:0x74111d,x+s*.002*j,1.74-j*.021,.134,.006,.009,.006,0,0,GILT,6);
    oval(head,0xffedda,s*.111,1.654,.134,.006,.012,.006);
    for(let i=0;i<(royal?3:2);i++){
      const px=s*(.055+i*.048),py=2.026-i*.029,pz=.177-i*.026;
      tube(head,gold,[[s*.035,1.941,.094,.003],[px,py,pz,.004],[px*1.23,py+.036,pz,.001]],GILT);
      for(let j=0;j<6;j++){
        const angle=tau*j/6;
        oval(head,i===2?0xf6d2bd:gold,px+.016*sin(angle),py+.016*cos(angle),pz,.009,.018,.005,-angle,0,GILT,6);
      }
      oval(head,0xffebcb,px,py,pz+.011,.009,.009,.009);
      if(i===1)tube(head,gold,[[px,py,.175,.002],[s*.143,1.915,.123,.002],[s*.137,1.775,.128,.001]],GILT);
    }
    tube(head,hair,[[s*.063,1.92,.02,.066],[s*.097,1.707,-.003,.042],[s*.115,1.504,-.084,.015],[s*.171,1.355,-.112,.002]],0,8,10,.42);
  }
}

// The same portraits on a handful of triangles, for soldiers too far off to need a skeleton.
export function distantHead(g,b,fox){
  const {patch,oval,tube}=g;
  const rows=fox?queen:warden;
  tube(b,fox?0xd09f87:0x8e6853,[[0,1.5,0,.085],[0,1.72,.08,.06]],0,6,1);
  patch(b,white,SKIN,12,9,(u,v)=>{
    const [y,w,front,back,row,cx,d]=sample(rows,v);
    const a=(u-.5)*tau,l=sin(a),z=cos(a);
    const px=cx+d*l,py=row-(fox?.018:.118)*d*l;
    return [w*l,y,(front+back)*.5+(front-back)*.5*pow(abs(z),z>0?.7:1)*Math.sign(z),px/1672,1-py/941,0,z<0?.52:1];
  });
  oval(b,hair,0,1.835,.055,.112,.133,.1,0,0,MANE,8);
  if(fox){
    oval(b,hair,0,1.93,.09,.13,.085,.122,0,0,MANE,9);
    oval(b,hair,0,2.005,.06,.1,.085,.085,0,0,MANE,8);
    tube(b,gold,[[-.17,1.985,.1,.011],[.17,2.0,.1,.011]],GILT,4,1);
    for(const s of [-1,1])tube(b,hair,[[s*.09,1.9,.02,.06],[s*.12,1.64,-.03,.04],[s*.16,1.38,-.11,.004]],0,5,3);
    return;
  }
  patch(b,white,SKIN,12,5,(u,v)=>{
    const [y,w,d,row]=sample([[2.032,.005,.005,4],[2.013,.077,.091,32],[1.953,.101,.113,94],
      [1.924,.113,.136,151],[1.864,.117,.141,265],[1.842,.115,.14,316]],v);
    const a=(u-.5)*tau;
    return [w*sin(a),y,.109+d*cos(a),(269+208*sin(a))/1672,1-row/941];
  });
  for(const s of [-1,1])tube(b,0x26232b,[[s*.03,1.94,-.02,.018],[s*.22,1.9,-.14,.024],[s*.32,1.74,-.24,.004]],0,4,4);
}

export function guardianHead(g,royal,light){
  const {patch,oval,tube}=g;
  const coat=light?SILVER:MANE;
  // The forehead slopes into a long muzzle. The jaw recedes behind the canines.
  const rows=[
    [.39,.02,-.03,-.06,70,830,16],[.32,.256,.189,-.246,153,841,218],
    [.22,.298,.249,-.274,240,847,245],[.134,.286,.303,-.248,308,854,236],
    [.074,.254,.288,-.228,367,858,211],[.022,.232,.34,-.187,413,862,192],
    [-.063,.198,.449,-.145,481,865,164],[-.109,.185,.463,-.093,518,865,153],
    [-.159,.154,.437,-.051,559,865,128],[-.196,.113,.363,-.015,587,865,94],
    [-.26,.092,.347,.06,646,865,77],[-.321,.106,.376,.137,695,865,88],
    [-.39,.081,.313,.177,756,865,67],[-.414,.016,.24,.222,775,865,13]
  ];
  patch(head,white,SKIN,52,48,(u,v)=>{
    const [y,w,f,b,row,cx,d]=sample(rows,v),a=(u-.5)*tau,s=sin(a),c=cos(a),x=s*w;
    const eye=abs(x)-.122;
    const relief=.044*bump(x,y+.094,.079,.041)+.038*bump(abs(x)-.103,y+.095,.056,.063)
      -.031*bump(eye,y-.072,.056,.029)+.039*bump(eye,y-.117,.099,.035);
    const z=mix(b,f,.5+.5*Math.sign(c)*pow(abs(c),.68))+Math.max(0,c)*relief;
    return [x,y,z,(cx+s*d)/1672,1-row/941];
  });
  for(const s of [-1,1]){
    // Ivory teeth, swept ridged horns and tapered moustache hairs.
    tube(head,0xc19467,[[s*.078,-.15,.425,.019],[s*.08,-.212,.404,.016],[s*.071,-.255,.381,.002]],0,8,7);
    for(let j=0;j<5;j++)tube(head,0xd9c8aa,[[s*.115,-.114+j*.012,.417,.0019],
      [s*.247,-.111+j*.021,.451,.0014],[s*.368,-.171+j*.038,.463,.0003]],0,3,7);
    const curve=[[s*.116,.194,.187,.076],[s*.21,.321,.192,.082],[s*.424,.452,.103,.067],
      [s*.537,.582,.063,.039],[s*.491,.739,-.095,.001]];
    tube(head,0x91633e,curve,MANE,14,28);
    for(let j=2;j<14;j++){
      const p=sample(curve,j/16);
      const [x,y,z,r]=p;
      oval(head,0x754d2f,x,y,z,r*.97,.01,r*.98,-s*(j<11?.81:.1),-.27,GILT,9);
    }
    for(let i=0;i<(royal?54:30);i++){
      const k=i/(royal?54:30),a=i*2.4;
      const x=.154+.068*cos(a)+.104*sin(Math.PI*k),y=.307-.589*k;
      const drape=.037+.289*k+.052*sin(a);
      tube(head,i%2?0xb99882:0xffe4bd,[[s*x,y,.166,.026],
        [s*(x+.093),y+.109-.163*k,.158+.03*cos(a),.031],
        [s*(x+.169),y+.068-drape*.42,.097+.118*sin(a),.019],
        [s*(x+.251+.064*cos(a)),y+.077-drape,-.084+.066*cos(a),.001]],coat,5,8,.42);
    }
    for(let i=0;i<(royal?38:23);i++){
      const a=i*2.4,k=i/(royal?38:23);
      const y=.35-.648*k+.053*cos(a),x=.163+.053*cos(a)+.083*sin(k*3.14);
      tube(head,i%2?0x917867:0xd0b8a9,[[s*x,y,.054,.076],[s*(x+.094),y+.071*cos(a),.021+.114*sin(a),.093],
        [s*(x+.18+.095*sin(a)),y-.124-.117*sin(a),-.129,.048],[s*(x+.206+.092*sin(a)),y-.249+.155*cos(a),-.184,.001]],coat,6,7,.44);
    }
  }
  for(let j=-4;j<=4;j++){
    const x=j*.041,h=.05*sin(j*2.4);
    tube(head,0x705345,[[x,.235,.131,.055],[x,.363+h,.072,.061],[x+.061,.431+h,-.02,.047],[x+.123,.436+h,-.28,.003]],coat,7,8,.34);
  }
}
