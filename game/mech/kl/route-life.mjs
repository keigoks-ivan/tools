// All illuminated surfaces share a single unlit instanced batch. The convoy clock
// also drives trains, the park's fountains and the ferry apron on checkpoint reload.
export function dressRoute(p,route){
  const {put,box,beam,tree,shrub,ground,sign,shade}=p,id=route.district;
  const steel=0xaeb9b8,ash=0x445054,linen=0xd8cbb2;
  const lamps=[];
  function lamp(x,y,z,w,h,d,stage,style='stop',yaw=0){
    lamps.push({stage,style});put('signal',x,y,z,w,h,d,0xeabc64,yaw);
  }
  // Paired transit posts are set back from the junction and face the incoming lane.
  route.secs.forEach(({at},index)=>{
    const [x,z]=route.pts[at],[ax,az]=route.pts[at-1];
    const dx=Math.sign(x-ax),dz=Math.sign(z-az),yaw=Math.atan2(dx,dz);
    for(const side of [-1,1]){
      const u=x-dx*22+dz*side*12.45,v=z-dz*22-dx*side*12.45;
      put('pole',u,3.42,v,.135,6.78,.135,ash);
      box(u,5.72,v,.85,2.7,.47,ash,yaw);
      box(u,6.95,v,1.06,.13,.81,steel,yaw);
      lamp(u,6.12,v,.54,1.04,.50,index,'stop',yaw);
      box(u,4.91,v,.62,.22,.5,linen,yaw);
      for(let j=-1;j<=1;j++)put('paint',u+dx*j*2,.20,v+dz*j*2,1.9,.04,.49,0xe7bc52,yaw);
    }
  });
  if(id==='brickfields'){
    // A span of lights across the covered walk, not an opaque roof over the road.
    for(let i=0;i<7;i++){
      const x=-385+i*33;
      for(const side of [-1,1]){
        const z=-160+side*15.4;
        put('pole',x,6.6,z,.18,13.2,.18,ash);
        put('dome',x,13.2,z,.53,.79,.53,0xc98a3b);
        box(x,9.75,z,.15,4.5,2.3,i%2?0xbf6038:0x9f3957);
        box(x,9.72,z,.20,.46,2.36,0xe2b955);
      }
      for(let j=-7;j<7;j++){
        const pt=n=>[x,10.7+2.15*(n/7)**2,-160+n*2.2];
        beam(pt(j),pt(j+1),.05,.05,ash);
        const [u,y,v]=pt(j);
        lamp(u,y-.18,v,.16,.36,.16,0,'warm');
        if(j%2===0)put('spire',u,y-.74,v,.25,.81,.23,i%2?0xbc3843:0xe29236,0,Math.PI);
      }
    }
  }
  if(id==='market'){
    for(const k of [-1,1])for(let i=0;i<4;i++){
      const x=80+k*(24+i*8.15);
      const tint=[0x217f83,0xd89136,0x924550,0x37667b][(i+(k>0?2:0))%4];
      for(const side of [-1,1]){
        box(x,3.23,16.7+side*1.45,7.95,.19,3.19,tint,0,side*.41);
        for(const edge of [-1,1])box(x+edge*3.8,1.37,16.7+side*2.68,.11,2.7,.11,steel);
      }
      box(x,1.05,16,6.9,1.54,1.4,linen);
      box(x,1.86,16,7.14,.13,1.63,0x986950);
      lamp(x,2.63,15,4.54,.11,.19,2,'warm');
    }
    for(let i=0;i<8;i++){
      const x=31+i*14;
      box(x,15.55,24.75,13.24,3.18,1.36,0x53888c);
      for(const k of [-1,1])box(x+k*3.28,15.67,67,7.14,.32,86,0x718c8e,0,0,-k*.45);
      for(let j=-2;j<=2;j++)box(x,17.02,67+j*18,.35,.26,16,linen);
    }
    for(let i=0;i<9;i++){
      const x=22+i*14.2;tree(x,123,1.42);shrub(x,129,.83);
      put('car',x, .24,134,1,1,1,0x788b90,1.65);
    }
    ground('road',80,133,116,15,.25,0xc8c8bd,6);
    shade(80,67,113,86,.24,3);
  }
  if(id==='merdeka'){
    for(let i=0;i<20;i++){
      const x=21+i*6.2;
      box(x,14.38,22.75,6.08,.49,1.7,0xbfa377);
      for(const h of [3,9.8]){
        box(x-2.55,h,23,.53,6.1,1.2,linen);
        box(x-2.55,h+1.11,23,.91,.47,1.68,0xe0c694);
        for(const off of [-.92,.92])box(x+off,h-.48,23.1,.15,4.4,.34,0x8f6956);
        lamp(x,h+.2,23.18,1.54,.19,.36,2,'warm');
      }
      if(i%3===1)tree(x,14,1.07,true);
    }
    for(let i=0;i<12;i++){
      const a=i*Math.PI/6;
      box(80+2.39*Math.cos(a),28+2.39*Math.sin(a),24.87,.37,.106,.11,ash,0,0,a);
    }
    for(const side of [-1,1]){
      for(let i=0;i<11;i++){
        const x=23+i*11,z=-80+side*57;
        put('pole',x,4.65,z,.095,9.2,.095,steel);
        box(x+1.1,8.04,z,2.19,1.2,.068,i%2?0x9d423c:0xe2cb97);
        shrub(x,z+side*3,.59);
      }
      for(let i=0;i<8;i++){
        const z=-132+i*14,x=80+side*58;tree(x,z,.89,true);
        box(x-side*3,.49,z,1.12,.66,11.3,linen);
      }
      for(let i=0;i<7;i++){
        const x=80+side*(12+i*7),z=-80+side*49;
        box(x,.42,z,6.92,.43,3.2,linen);shrub(x-1,z,.75);shrub(x+1,z,.75);
      }
      box(80,.28,-80+side*43,96,.13,.19,linen);
      box(80+side*48,.28,-80,.19,.13,86,linen);
      box(80,16.94,38+side*6.8,126,.46,14,0x916554,0,side*.22);
      for(let i=0;i<4;i++){
        box(80+side*(20+i*11),17.5,38,4.6,2.8,7.4,0xa4805f);
      }
    }
    ground('road',80,79,116,21,.24,0xbcbab3,5);
    for(let i=0;i<12;i++){
      tree(25+i*10,99,1.3+(i%3)*.11);
      if(i%3!==0)put('car',25+i*10,.26,73,1,1,1,0x707878,1.5);
    }
  }
  if(id==='kampung'){
    for(let i=-3;i<=2;i++)for(let j=-3;j<=2;j++){
      const x=i*160,z=j*160;
      for(let n=0;n<5;n++){
        const xx=x+24+n*28,zz=z+16+1.46*Math.sin(n+x);
        tree(xx,zz,.87+n*.12,n%2===1);
        shrub(xx-4,zz,.91);shrub(xx+5,zz,.58);
        if(n===1 && (i+j)%2===0)put('car',xx,.17,z+11.83,1,1,1,0x779297,n>1?Math.PI:0);
      }
      ground('road',x+80,z+64,114,6,.23,0xdad6c1,4);
      ground('road',x+80,z+101,114,6,.23,0xb8b2a7,4);
    }
    for(const [index,{at}] of route.secs.entries()){
      const [x,z]=route.pts[at],[ax,az]=route.pts[at-1];
      const dx=Math.sign(x-ax),dz=Math.sign(z-az);
      const pt=j=>[x-42*dx-17*dz-j*11*dx,z-42*dz+17*dx-j*11*dz];
      for(let j=0;j<6;j++){
        const [u,v]=pt(j);
        if(j%2===0){
          put('pole',u,4.6,v,.15,9.2,.15,0x594436);
          const [a,b]=pt(j+2);
          beam([u,8.9,v],[(a+u)/2,8.25,(b+v)/2],.065,.065,ash);
          beam([(a+u)/2,8.25,(b+v)/2],[a,8.9,b],.065,.065,ash);
        }
        box(u,2.23,v,2.5,1.1,.29,0x426c73,Math.atan2(-dz,dx));
        put('pole',u,1.2,v,.12,2.4,.12,ash);
        lamp(u,2.9,v,.71,.44,.74,index,'porch');shrub(u+1,v+1,.93);
        if(j%2===1)tree(u-dz*4,v+dx*4,1.45,true);
      }
      put('pole',pt(6)[0],4.6,pt(6)[1],.15,9.2,.15,0x594436);
    }
  }
  if(id==='bintang'||id==='klcc'){
    for(let i=-3;i<=2;i++)for(let j=-3;j<=2;j++){
      if(id==='klcc'&&i>=0&&i<2&&j>=0&&j<2)continue;
      if(id==='bintang'&&i===0&&j===0)continue;
      for(const side of [-1,1]){
        const x=i*160+80-side*38,z=j*160+80+side*57;
        box(x,.49,z,27,.56,6.7,steel);
        ground('grass',x,z,26,5.96,.79,0xb5c294,6);
        for(const n of [-1,1]){
          shrub(x+n*6,z,.84);
          tree(x+n*10,z,1+.27*Math.cos(x),n===1);
        }
        box(x,.89,z+side*3.43,12,.42,1.52,linen);
      }
    }
  }
  if(id==='bintang'){
    for(let x=-560;x<560;x+=6){
      box(x,23.1,10,.38,.22,4.4,ash);
      if(x%30===-20||x%30===10)lamp(x,21.51,7.18,3.6,.22,.36,1,'warm');
    }
    for(const x of [-100,-80,-60,-40,-20]){
      // The platform and canopies cantilever off the existing viaduct piers.
      box(x,22.51,10,.84,1.21,21,steel);
      for(const k of [-1,1])beam([x,21.03,10+k*1.8],[x,22.53,10+k*10],.68,.53,ash);
    }
    for(const k of [-1,1]){
      const z=10+k*6.9;
      box(-58,23.4,z,91,.82,7,steel);
      for(let j=0;j<9;j++){
        const x=-98+j*10;
        box(x,26.6,z,.42,6.4,.44,ash);
        beam([x,27,z],[x,28.9,z+k*4.53],.37,.32,steel);
        lamp(x,28.8,z-k*3,6,.13,.17,1,'warm');
      }
      box(-58,29.72,z,94,.4,15,0x849797,0,k*.15);
      box(-58,25,z+k*3.5,91,2.62,.24,0x4a7b87);
      box(-58,26.54,z+k*3.5,92,.32,.35,0xf3ae51);
    }
    sign('BUKIT BINTANG',-56,25.6,-.52,Math.PI,21);
    for(const side of [-1,1]){
      const x=75+side*27;
      box(x,15.2,24.2,20,18.2,1.43,ash);
      for(let i=0;i<8;i++)lamp(x-8+i*2.3,15,23.46,.98,10+3*Math.cos(i*.71),.19,2,'mall');
    }
    for(let j=0;j<10;j++)tree(22+j*12,123,1.3,true);
  }
  if(id==='titiwangsa'){
    for(let j=0;j<100;j++){
      const a=j*.06283,r=1+.055*Math.sin(3*a+.4)+.04*Math.cos(5*a);
      const x=45+197*r*Math.cos(a),z=78+195*r*Math.sin(a);
      const X=45+(x-45)*1.14,Z=78+(z-78)*1.14;
      if(X< -151 || X>299 || Z>301 || Z< -141)continue;
      tree(X,Z,1.23+.39*Math.cos(2*a+j),j%5===0);
      shrub(X-1,Z+1,.67);
      if(j%4===0){
        const tx=45+(x-45)*1.073,tz=78+(z-78)*1.073;
        put('pole',tx,2.89,tz,.12,5.66,.12,ash);lamp(tx,5.86,tz,.63,.52,.64,2,'warm');
      }
    }
    for(let j=0;j<84;j++){
      const a=j*2.40,r=1.15+(j%6)*.026;
      const x=45+197*r*Math.cos(a),z=78+195*r*Math.sin(a);
      if(x< -143 || z< -144 || z>303 || x>295)continue;
      shrub(x,z,1.11);tree(x-3,z+1,1.28+.25*Math.sin(j),j%4===0);
    }
    for(const [j,[x,z]] of [[-124,172],[29,294],[268,94]].entries()){
      for(let i=-3;i<=3;i++){
        box(x+i*2,1.65,z,.21,3.1,.22,ash);
        lamp(x+i*2,3.35,z,.38,.52,.37,j===0?5:2,'pulse');
      }
      for(const k of [-1,1]){
        box(x,4.18,z+2.34*k,16,.42,5.51,0x95665b,0,k*.38);
        box(x,1.31,z+2.63*k,16,.3,.31,linen);
      }
    }
  }
  let last=-1,prev=-1,c;
  return (mesh,t,sec,done)=>{
    const step=Math.floor(t*12);
    if(step===last && prev===(done?8:sec))return;
    last=step;prev=done?8:sec;
    c??=mesh.material.color.clone();
    lamps.forEach(({stage,style},i)=>{
      const on=stage<sec||done,active=stage===sec;
      if(style==='warm')c.setRGB(2.8,1.35,.45);
      else if(style==='mall')c.setRGB(.18,1.1+.85*Math.sin(3*t+i),2.1);
      else if(style==='pulse')c.setRGB(.2,1,1.2).multiplyScalar((active?2:.37)*(1+.76*Math.sin(6*t)));
      else if(style==='porch')c.setRGB(3,1.4,.37).multiplyScalar(on?1:active?.58+.45*Math.cos(t*3+i):.04);
      else if(on)c.setRGB(.13,1.92,1.31);
      else if(active)c.setRGB(3.55,1.30,.24).multiplyScalar(.75+.25*Math.cos(t*5));
      else c.setRGB(.80,.13,.06);
      mesh.setColorAt(i,c);
    });
    mesh.instanceColor.needsUpdate=true;
  };
}
