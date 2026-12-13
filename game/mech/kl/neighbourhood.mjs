// Low-rise terraces, rear courts and roof plant fit inside the existing 132 m lots.
// Use the district's batches and a separate seed so dressing a lot never moves the next street.
export function neighbourhood(p){
  const {put,box,ground,wall,cladding,roof,cityWall,panel,tree,shrub,beam,shade}=p;
  const steel=0x9da6a2,ink=0x465054,slate=0x788987,cream=0xe0d2b1;
  const paint=[0xb1bcb6,0xc2a984,0xd9c9ab,0xbc8f72,0x97afa7];
  const tin=[0xbc9b7d,0xe4c19e,0xd3cebf,0xbfbeb2,0xd69d82];
  const car=[0xd3cbc1,0x586c7d,0x949899,0x944940,0x425050];
  const index=(x,z)=>Math.abs(Math.round(x*7.3+z*13.7+Math.sin(x+z)*37))%5;
  function pitched(x,z,w,d,h,rise,k){
    const a=x-w/2,b=x+w/2,c=z-d/2,e=z+d/2;
    for(const [u,v,y,t] of [[e,z,h,h+rise],[z,c,h+rise,h]]){
      panel([[a,y,u],[b,y,u],[b,t,v],[a,t,v]],3,tin[k]);
    }
    for(const [u,v,t] of [[a,e,c],[b,c,e]])
      panel([[u,h-.1,v],[u,h-.1,t],[u,h+rise,z],[u,h+rise,z]],3,paint[k]);
  }
  function shop(x,z,w,d,h,front,side){
    const k=index(x,z),cap=h+.23;
    pitched(x,z,w,d+.52,cap,1.15+k*.35,k);
    shade(x,z,w,d,.23,1.7);
    box(x,cap+.45,front,w*.54,.73,.43,paint[k]);
    if(k<2){
      box(x,cap+1.05,front,w*.33,.46,.37,cream);
      box(x+w*.29,cap+.89,z-side*d*.36,2.4,1.25,1.75,steel);
    }
    if(Math.abs(x)<400 && Math.abs(z)<400){
      const awning=[0x7a3e38,0x955028,0x39646a,0x356854,0xa58652][k];
      box(x,3.21,front+side*3,w-.48,.16,1.57,awning,0,side*.29);
      box(x,2.92,front+side*3.71,w-.51,.29,.09,awning);
      if(k===1||k===4){
        const u=x-w*.31;
        box(u,1.13,front+side*3.4,2.25,1.9,.67,0x9fa69b);
        box(u,1.36,front+side*3.77,1.85,1.09,.11,0x495a57);
      }
    }
  }
  function cooling(x,z,y,w,d){
    const k=index(x,z);
    const count=k%3+1;
    for(let j=0;j<count;j++){
      const xx=x+(j-(count-1)*.5)*3.14;
      box(xx,y+.68,z,2.9,1.33,3.87,steel);
      put('pole',xx,y+1.39,z,1.08,.12,1.08,ink);
      put('pole',xx,y+1.49,z,.22,.1,.22,steel);
    }
    box(x,y+.22,z-2.36,w*.68,.31,.32,slate);
    if(w>19)box(x-w*.29,y+.21,z,.33,.34,d*.45,slate);
  }
  function skyline(x,z,w,d,h,taper){
    const k=index(x,z);
    shade(x,z,w,d,.236,4.7);
    const u=taper?.68:1;
    cooling(x+1,z-1,h+3.02,w*u,d*u);
    if(!taper){
      roof(x,z,w,d,h+.72);
      for(const side of [-1,1]){
        box(x,h+.97,z+side*d*.49,w,.57,.42,steel);
        box(x+side*w*.49,h+.97,z,.42,.57,d,steel);
      }
    }else{
      // The facade changes width at the podium and crown; fins stop at each ledge.
      for(const side of [-1,1]){
        for(let j=-2;j<=2;j++)box(x+j*w*.15,h*.485,z+d*.435*side,.38,h*.61,.85,k%2?steel:cream);
        box(x,h*.78,z+d*.439*side,w*.65,1.22,1.38,slate);
      }
    }
    if(k<2 && h>28){
      put('pole',x-w*.2,h+6,z+d*.17,.19,12,.19,ink);
      for(let i=0;i<3;i++)box(x-w*.2,h+9+i,z+d*.17,1.4,.18,.28,steel);
    }
    if(h>20 && !taper){
      const depth=d/2;
      for(const side of [-1,1]){
        box(x,4.3,z+depth*side,w*.73,.48,5.7,cream);
        box(x,2.05,z+depth*side,w*.64,4.1,.58,0x465962);
        for(const n of [-.29,0,.29])box(x+w*n,2.1,z+(depth+2.4)*side,.47,4.2,.47,slate);
      }
    }
  }
  function yard(x,z,terrace){
    const k=index(x,z);
    // An internal service lane, bays, terraced side streets and a planted forecourt.
    for(const side of [-1,1]){
      const xx=x+side*53,zz=z-side*(terrace?25:52);
      if(terrace){
        for(let j=0;j<4;j++){
          const cz=z+(j-1.5)*15,h=7+1.43*((j+k)%4),idx=(k+j)%5;
          cladding(xx,cz,20,14.86,.2,h,idx%2,paint[idx]);
          wall(xx,cz,20,14.86,h+.2);pitched(xx,cz,20.6,14.86,h+.21,2.14,idx);
          box(xx+side*10.86,3.56,cz,2.64,.24,14.9,paint[idx]);
          box(xx+side*11.86,1.8,cz-7,.35,3.5,.41,cream);
        }
        shade(xx,z,21,61,.24,2.2);
        ground('road',x+side*35,z,11,74,.236,0xbcbcb6,7);
        for(let j=-2;j<=2;j++){
          box(x+side*32,.264,z+j*6,.13,.035,5.7,0xefe4c3);
          if(j===k-2 && k%2===1)put('car',x+side*31,.243,z+j*6+2.8,1,1,1,car[k],side*1.57);
        }
      }else{
        const h=8+3*k,ww=47+4*(k%3);
        cityWall(x+side*18,zz,ww,17,h,2,paint[k]);
        roof(x+side*18,zz,ww,17,h+.12);wall(x+side*18,zz,ww,17,h+.16);
        shade(x+side*18,zz,ww,17,.23,2.5);
        box(x+side*18,4.14,zz-side*9.55,ww,.32,2.65,cream);
        for(let level=8;level<h;level+=4)box(x+side*18,level,zz-side*8.7,ww,.39,.9,steel);
        cooling(x+side*16,zz,h+.17,ww,17);
      }
      const gx=terrace?x+side*57:x+side*48,gz=terrace?z+side*47:z+side*53;
      ground('grass',gx,gz,terrace?3.7:29,terrace?19:16,.258,0xadbc88,4);
      tree(gx,gz,1.13+(k%3)*.18,k===2);shrub(gx,gz+5,.63);
      if(!terrace){tree(gx-side*10,gz-3,1.34);shrub(gx+side*8,gz-1,1.1);}
    }
  }
  function garden(x,z,k){
    // Low compound fences leave an opening between the garden and the front stairs.
    ground('pavement',x,z-12.2,2.4,10.3,.22,0xbeb49d,2.8);
    for(const side of [-1,1]){
      box(x+side*7,.56,z-15,10.54,.75,.18,0x887b68);
      box(x+side*7,.99,z-15,10.64,.16,.24,0xd6c5a7);
      box(x+side*1.88,.71,z-15,.48,1.26,.47,cream);
    }
    if(index(x,z)%2===0){
      beam([x+8,3.35,z-3],[x+8,2.78,z-12],5.6,.21,0x7c8587);
      for(const j of [-1,1])box(x+8+j*2.42,1.38,z-11.85,.13,2.76,.13,steel);
      if(index(x,z)===0)put('car',x+8,.23,z-8,1,1,1,car[2],1.55);
    }
    shrub(x-7,z-13,.83);shrub(x-11,z-12,.64);shade(x,z,9.8*k,13.9*k,.215,3.7);
  }
  return {shop,skyline,yard,garden};
}
