// 港口與機場的共用零件：岸橋、貨輪、運輸機、管制塔。第 8 關的 bayside.mjs 使用
import * as THREE from 'three';

const steel=[.13,.155,.17,0,2],white=[.87,.86,.77,0,6],red=[.69,.084,.04,0,6],yellow=[.95,.49,.06,0,6];
const concrete=[.56,.57,.53,0,1],rubber=[.043,.049,.055,0,3],glass=[.09,.19,.23,0,4];
// 用公尺寫的細部工具：箱、斜樑、任意四邊形，全部收進同一個批次
export function detailKit(world,{box,bucket,put}) {
  const g=bucket();
  const face=(a,b,c,d,tint)=>{
    const n=new THREE.Vector3().subVectors(new THREE.Vector3(...b),new THREE.Vector3(...a))
      .cross(new THREE.Vector3().subVectors(new THREE.Vector3(...c),new THREE.Vector3(...a))).normalize();
    const [u,v]=Math.abs(n.y)>.5?[0,2]:Math.abs(n.x)>.5?[2,1]:[0,1];
    g.quad(a,b,c,d,n.toArray(),[a,b,c,d].map(p=>[p[u]/4,p[v]/4]),tint);
  };
  const beam=(a,b,width,tint)=>{
    const axis=new THREE.Vector3().subVectors(new THREE.Vector3(...b),new THREE.Vector3(...a)).normalize();
    const cross=new THREE.Vector3(Math.abs(axis.y)>.9?1:0,Math.abs(axis.y)>.9?0:1,0).cross(axis).normalize().multiplyScalar(width*.5);
    const side=new THREE.Vector3().crossVectors(axis,cross);
    const ring=p=>[[1,1],[-1,1],[-1,-1],[1,-1]].map(([u,v])=>new THREE.Vector3(...p).addScaledVector(cross,u).addScaledVector(side,v).toArray());
    const lo=ring(a),hi=ring(b);
    for(let i=0;i<4;i++){const j=(i+1)%4;face(lo[i],lo[j],hi[j],hi[i],tint);}
  };
  const solid=(x0,x1,z0,z1,top)=>world.addCollider({x0,x1,z0,z1,top});
  return {box:(...args)=>box(g,...args),face,beam,solid,finish:()=>put(g,world.fieldRoofMaterial)};
}

// 橋式起重機。軌道在 x=224～244，吊臂朝 −x 伸到海上
export function quayCrane({box,beam,solid},z) {
  for(const s of [-1,1]){
    const p=z+9*s;
    for(const x of [224,244]){
      const q=x===224?229:239;
      box(x-1.5,x+1.5,0,2.9,p-5,p+5,steel);
      beam([x,2,p],[q,34,z+5*s],2.1,red);
      beam([x,3,p],[q,34,z-5*s],.5,red);
      solid(x-1.5,x+1.5,p-5,p+5,3);
    }
    beam([224,14,p-s*1.5],[244,14,p-s*1.5],1.5,white);
    const h=z+s*4;
    for(const x of [226,247])beam([x,33,h],[230,60,h],1.65,red);
    for(let i=0;i<10;i++)box(163+i*10,173+i*10,33,35,h-.87,h+.87,i%3?red:white);
    for(const x of [166,193,261])beam([230,60,h],[x,35,h],.29,steel);
    for(const x of [187,196])beam([x,33,h],[x,19,h],.14,steel);
  }
  box(228,232,59,61,z-5,z+5,red);
  box(246,260,35,40,z-5,z+5,white);
  box(188,194,31,33,z-6,z+6,steel);
  box(187,196,18,19.3,z-5,z+5,yellow);
  box(211,218,31,34,z-6,z+6,red);
  box(212,216,28,31,z-7,z-4,glass);
}

// 泊位貨輪，船艏逐段收窄，甲板、橋樓與煙囪在飛越時都能看到。container(x,y,z,i) 畫一只貨櫃
export function cargoShip(kit,put,dx,dz) {
  const move=([x,y,z])=>[x+dx,y,z+dz],face=(a,b,c,d,t)=>kit.face(move(a),move(b),move(c),move(d),t);
  const box=(a,b,c,d,e,f,t)=>kit.box(a+dx,b+dx,c,d,e+dz,f+dz,t),solid=(a,b,c,d,t)=>kit.solid(a+dx,b+dx,c+dz,d+dz,t);
  const container=(x,y,z,i)=>put(x+dx,y,z+dz,i);
  const x=193;
  box(x-13,x+13,-2,4.8,127,227,steel);
  box(x-13.1,x+13.1,-1.6,.22,127,227,red);
  const bow=(i,side,y)=>[x+side*13*Math.cos(i*Math.PI/14),y,227+(22+.44*y)*Math.sin(i*Math.PI/14)];
  for(let i=0;i<7;i++) {
    face(bow(i,1,4.8),bow(i,-1,4.8),bow(i+1,-1,4.8),bow(i+1,1,4.8),steel);
    for(const side of [-1,1]) {
      for(const [low,high,tint] of [[-2,.22,red],[.22,4.8,steel],[4.8,5.3,white]]) {
        const pts=[bow(i,side,low),bow(i,side,high),bow(i+1,side,high),bow(i+1,side,low)];
        if(side<0)pts.reverse();
        face(...pts,tint);
      }
    }
  }
  for(const s of [-1,1])box(x+13*s-.18,x+13*s+.18,4.8,5.3,127,227,white);
  box(x-1,x+1,4.8,6.2,239,241,white);
  box(x-.15,x+.15,6.2,14,239.85,240.15,steel);
  box(x-1.6,x+1.6,13,13.24,239.87,240.13,steel);
  solid(184,202,227,245,5);
  box(x-10,x+10,4.8,13,130,143,white);
  box(x-12,x+12,13,15,130,143,glass);
  box(x-12.2,x+12.2,15,15.5,129,144,white);
  box(x-3,x+3,15.5,19.5,132,136,red);
  box(x-3,x+3,19.5,20.5,132,136,steel);
  for(let i=0;i<23;i++){
    const z=149+i*3;
    for(let j=0;j<2;j++)for(let k=0;k<2+(i%5<3?1:0);k++)container(180.8+12.35*j,4.8+2.79*k,z,i+j*3+k);
  }
  solid(180,206,127,227,13);
  solid(182,204,130,143,16);
}

// 雙垂尾戰機，機鼻朝 −z（dir=1）或 +z。機身一節一節收窄，掛點、起落架與噴口都有體積
export function fighter({face,beam,box,solid},x,z,dir) {
  const p=(u,y,v)=>[x+dir*u,y,z-dir*v],paint=[.44,.48,.50,0,6],shade=[.34,.38,.40,0,6];
  const at=(v,mid,rx,ry,i)=>p(Math.sin(i*Math.PI/5)*rx,mid+Math.cos(i*Math.PI/5)*ry,v);
  const hull=[[9.6,2.1,.06,.06],[8,2.15,.42,.4],[5.6,2.3,.72,.78],[3.6,2.35,1,.9],[0,2.3,1.7,.82],[-5,2.3,1.6,.72],[-7.4,2.3,1.35,.56]];
  for(let j=1;j<hull.length;j++)for(let i=0;i<10;i++){const a=hull[j-1],b=hull[j];face(at(...a,i+1),at(...a,i),at(...b,i),at(...b,i+1),i>=3&&i<7?shade:paint);}
  const lid=[[6.2,2.9,.12,.1],[5.2,3.2,.42,.42],[4,3.3,.46,.46],[2.4,3.1,.3,.3]];
  for(let j=1;j<lid.length;j++)for(let i=0;i<10;i++){const a=lid[j-1],b=lid[j];face(at(...a,i+1),at(...a,i),at(...b,i),at(...b,i+1),glass);}
  const slab=(pts,t,tint)=>{const up=pts.map(q=>p(...q)),lo=pts.map(([a,y,c])=>p(a,y-t,c));face(...up,tint);face(...lo.slice().reverse(),shade);for(let i=0;i<4;i++){const j=(i+1)%4;face(up[j],up[i],lo[i],lo[j],tint);}};
  for(const s of [-1,1]){
    const wing=q=>s>0?q:q.slice().reverse();
    slab(wing([[s*1.1,2.5,3.4],[s*5.9,2.42,-2.4],[s*5.9,2.42,-4],[s*1.1,2.5,-4.6]]),.16,paint);
    slab(wing([[s*1.2,2.4,-5],[s*3.6,2.35,-7.4],[s*3.6,2.35,-8.6],[s*1.2,2.4,-7.8]]),.12,paint);
    for(const e of [-.07,.07]){const f=[p(s*1.2+e,2.7,-4),p(s*1.2+e,2.7,-7.2),p(s*2.1+e,5.5,-7.9),p(s*2.1+e,5.5,-6.6)];face(...(e*dir>0?f:f.reverse()),paint);}
    beam(p(s*.75,2.3,-7.2),p(s*.75,2.3,-8.3),1.1,steel);
    beam(p(s*1.5,2,-1.6),p(s*1.7,.5,-1.6),.18,white);beam(p(s*1.5,.45,-1.6),p(s*1.95,.45,-1.6),.8,rubber);
    beam(p(s*3.6,1.95,1.4),p(s*3.6,1.95,-2.2),.24,white);beam(p(s*3.6,2.3,-.4),p(s*3.6,1.9,-.4),.2,steel);
  }
  beam(p(0,1.8,4.9),p(0,.4,4.9),.16,white);beam(p(-.2,.35,4.9),p(.2,.35,4.9),.6,rubber);
  solid(x-2,x+2,z-8,z+8,4);
}

// 停機坪地勤運輸機。截面沿機身收縮，主翼和尾翼都與同一組靜態幾何合併。
export function transport({face,beam,box,solid},x,z,dir) {
  const p=(u,y,v)=>[x+dir*u,y,z+dir*v],paint=[.57,.62,.62,0,6];
  const ring=(u,mid,r,i)=>p(u,mid+Math.cos(i*Math.PI/6)*r,Math.sin(i*Math.PI/6)*r);
  const fuselage=[[-21,7,.25],[-17,6,1.2],[-9,4.6,2.8],[11,4.6,2.8],[14,4.4,2.55],[17,4,1.7],[19,3.8,.25]];
  for(let j=1;j<fuselage.length;j++)for(let i=0;i<12;i++) {
    const a=fuselage[j-1],b=fuselage[j];
    const cockpit=j===5&&(i<2||i>=10);
    face(ring(...a,i),ring(...a,i+1),ring(...b,i+1),ring(...b,i),cockpit?glass:i>=4&&i<8?steel:paint);
  }
  for(const s of [-1,1]) {
    const wing=(verts,tint)=>{
      const upper=verts.map(([u,y,v])=>p(u,y,v*s)),lower=upper.map(([a,b,c])=>[a,b-.54,c]);
      if(s<0){upper.reverse();lower.reverse();}
      face(...upper,tint);face(...lower.slice().reverse(),steel);
      for(let i=0;i<4;i++){
        const j=(i+1)%4;
        face(upper[j],upper[i],lower[i],lower[j],tint);
      }
    };
    wing([[6,6.5,1],[-1,7.3,22],[-4,7.3,22],[-3,6.5,1]].reverse(),paint);
    wing([[-15,8,0],[-18,8,9],[-20,8,9],[-20,8,0]].reverse(),paint);
    const fin=[p(-13,7,s*.24),p(-18,14,s*.24),p(-21,14,s*.24),p(-21,7,s*.24)];
    if(s<0)fin.reverse();
    face(...fin,paint);
    const x1=x-19*dir;
    if(s===1)box(x1-1.6,x1+1.6,13.1,14.1,z-.26,z+.26,red);
    for(const u of [12,-3]){
      const v=(u===12?.68:2.6)*s,[a,,b]=p(u,0,v);
      box(a-.7,a+.7,0,1.4,b-.4,b+.4,rubber);
      beam(p(u,1,v),p(u,4,v*.67),.4,steel);
    }
    for(const v of [8,14]){
      const u=v===8?4:2;
      const at=(i,du,r)=>p(u+du,4.9+r*Math.cos(i*Math.PI/4),s*v+r*Math.sin(i*Math.PI/4));
      for(let i=0;i<8;i++){
        face(at(i,-2.7,1),at(i+1,-2.7,1),at(i+1,2.7,1.24),at(i,2.7,1.24),paint);
        face(at(i,2.7,1.24),at(i+1,2.7,1.24),at(i+1,2.39,.02),at(i,2.39,.02),rubber);
      }
    }
  }
  solid(x-20,x+19,z-3,z+3,7);solid(x-4,x+4,z-21,z+21,7);
}

export function controlTower({face,box,beam,solid},cx,cz) {
  // 八角懸挑玻璃塔台；窗帶上緣外張、深簷遮日，與可摧毀的雷達目標分開。
  const point=(i,y,r)=>[cx+Math.cos(i*Math.PI/4)*r,y,cz+Math.sin(i*Math.PI/4)*r];
  for(const [y,h,r,q,tint] of [[0,4,12,12,steel],[4,43,7,6,concrete],[43,48,6,11,concrete],
    [48,50,11,11,steel],[50,52,11,11,white],[52,58,10,12,glass],[58,59,13,13,white],[59,60,13,6,steel],[60,60,6,0,concrete]]){
    for(let i=0;i<8;i++)face(point(i,y,r),point(i,h,q),point(i+1,h,q),point(i+1,y,r),tint);
  }
  for(let i=0;i<8;i++)beam(point(i,52,10.1),point(i,58,12.1),.48,white);
  for(let i=0;i<6;i++)box(cx-.28,cx+.28,60+i*2,62+i*2,cz-.28,cz+.28,i%2?red:white);
  solid(cx-8,cx+8,cz-8,cz+8,60);
}
