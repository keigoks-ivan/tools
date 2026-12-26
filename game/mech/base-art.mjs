import * as THREE from 'three';
import { PropBatch } from './front-scenery.mjs';
import { BASE_OPS, BASE_GATES, BASE_WALL } from './base-layout.mjs';

const at=Object.fromEntries(BASE_OPS.map(op=>[op.id,op.point]));
const rngOf=seed=>()=>{seed=(seed*1103515245+12345)&0x7fffffff;return seed/0x7fffffff;};

// 沿海基地的特殊設施：由南往北六段，每段一批網格（看不到的段落整批略過）。樓房、倉庫、街道由 naval-base.mjs 鋪好。
//   南門與整備坪 → 彈藥庫與雷達 → 供電所／車輛庫 → 油槽與管廊 → 船塢 → 出擊場 → 指揮庭
export function buildBase(world,root,materials) {
  let b;
  const r=rngOf(9127);
  const y0=(x,z)=>world.height(x,z);
  const box=(k,x,z,y,w,h,d,rx=0,ry=0,rz=0,tint=0xffffff)=>b.box(k,x,y0(x,z)+y,z,w,h,d,rx,ry,rz,tint);
  const solid=(x,z,w,d,h)=>world.addCollider({x0:x-w/2,x1:x+w/2,z0:z-d/2,z1:z+d/2,top:y0(x,z)+h});
  const cube=(x,z,w,d,h,k='concrete')=>{box(k,x,z,h/2,w,h,d);solid(x,z,w,d,h);};
  const painted=(x,z,y,w,h,d,color,rx=0,ry=0,rz=0)=>box('cargo',x,z,y,w,h,d,rx,ry,rz,color);
  const tube=new THREE.CylinderGeometry(1,1,1,18),cone=new THREE.CylinderGeometry(.62,1,1,18),ball=new THREE.SphereGeometry(1,18,10),vault=new THREE.CylinderGeometry(1,1,1,16,1,true,-Math.PI/2,Math.PI);
  const round=(k,x,z,y,rad,h,tint=0xffffff,g=tube)=>b.add(k,g,x,y0(x,z)+y,z,rad,h,rad,0,0,0,tint);
  // 兩點之間的圓管或鋼樑
  const A=new THREE.Vector3(),B=new THREE.Vector3(),D=new THREE.Vector3(),Y=new THREE.Vector3(0,1,0),Q=new THREE.Quaternion(),E=new THREE.Euler();
  const pipe=(k,p,q,rad,tint=0xffffff)=>{A.set(...p);B.set(...q);D.subVectors(B,A);const l=D.length();E.setFromQuaternion(Q.setFromUnitVectors(Y,D.normalize()));A.add(B).multiplyScalar(.5);b.add(k,tube,A.x,A.y,A.z,rad,l,rad,E.x,E.y,E.z,tint);};
  const zone=(name,build)=>{const g=new THREE.Group();g.name=name;root.add(g);b=new PropBatch(materials);build();b.finish(g);};
  const apron=(x,z,w,d)=>{     // 混凝土停機坪：分格澆置，格線是伸縮縫
    b.ground(world,'concrete',x,z,w,d,.05);
    for(let u=-w/2;u<=w/2+.1;u+=20)box('darkRock',x+u,z,.075,.16,.04,d);
    for(let v=-d/2;v<=d/2+.1;v+=20)box('darkRock',x,z+v,.075,w,.04,.16);
  };
  const mast=(x,z,h=26)=>{
    round('hull',x,z,h/2,.42,h);box('concrete',x,z,.6,2.4,1.2,2.4);box('hull',x,z,h,5.4,.5,1.2);
    for(const s of [-2,-.7,.7,2])box('glass',x+s,z-.7,h-.1,1,.9,.4,.5);
  };
  // 開敞機庫：挑高門、拱折屋面、天窗、檢修架與落地的側牆
  function hangar(x,z,w,d,h,id) {
    for(const s of [-1,1]){
      cube(x+s*w*.5,z,2.5,d,h,'paint');
      box('cargo',x+s*w*.25,z,h+2,w*.52,1.3,d+3,0,0,-s*.14,0x83867f);
      for(let dz=-d*.4;dz<d*.45;dz+=14) {
        box('hull',x+s*(w*.5-1.7),z+dz,h*.5,1.1,h,1.6);
        box('hull',x+s*(w*.5+1.5),z+dz,h*.5,.9,h,1.1);
        box('glass',x+s*w*.28,z+dz,h+2.9,w*.21,.24,5,0,0,-s*.14);
      }
      for(let v=2.4;v<h-1;v+=2.4)box('darkRock',x+s*(w*.5+1.3),z,v,.08,.14,d-.6);
    }
    cube(x,z+d/2,w,2,h,'hull');
    painted(x,z-d/2,h-2,w,4.2,2.4,id?0x6b6f66:0x787a78);
    box('trim',x,z,h+5.6,w*.09,1.1,d*.8);
    for(let v=-d*.32;v<d*.35;v+=d*.16)round('hull',x,z+v,h+6.8,1.1,1.6);
    for(const s of [-1,1]){
      painted(x+s*(w*.5-3.8),z-d*.5,6.2,4.4,12,2.3,0xd6ab64);
      box('hull',x+s*w*.27,z,7,3.1,14,3.3);
      box('trim',x+s*w*.27,z,14,6,.6,9);
    }
    box('hull',x,z+6,h-5,w-3,2.2,3);
    box('mark',x+4,z+6,h-9,1.4,7.5,1.2);
  }
  // 整備中的機體與懸吊夾具
  const cradle=(x,z)=>{
    for(const side of [-1,1]){
      const dx=side*3.5;
      box('hull',x+dx,z,4,2.8,8,3.8,0,0,side*.08);
      box('paint',x+dx,z,8.4,3,5,3.4,0,0,-side*.12);
      box('hull',x+dx*1.7,z,12.3,2.5,6,2.8,0,0,side*.12);
    }
    painted(x,z,13.3,9.5,6,5.5,0x738078);box('hull',x,z,18,3.4,3.4,3.1);
    box('trim',x,z-1.7,18,2.1,.4,.23);
  };
  const shed=(x,z)=>{           // 調度與零件小屋，當掩體用
    cube(x,z,22,12,6.5);
    painted(x,z,7,23,1.1,13,0x6c7068);
    box('glass',x,z-6.25,4,12,1.5,.4);
    for(const dx of [-9,9])box('mark',x+dx,z-6.3,2.4,.55,4.8,.4);
  };
  const block=(x,z,w,d,floors,tone)=>{      // 營舍、辦公樓：樓板線、連續窗、屋頂機房
    const h=floors*3.6+1;cube(x,z,w,d,h);painted(x,z,h+.3,w+.8,.7,d+.8,tone);
    for(let f=0;f<floors;f++){
      const v=2.5+f*3.6;
      for(const s of [-1,1]){box('glass',x,z+s*(d/2+.03),v,w-2,1.7,.12);box('trim',x,z+s*(d/2+.25),v-1.15,w,.22,.6);box('glass',x+s*(w/2+.03),z,v,.12,1.7,d-2);box('trim',x+s*(w/2+.25),z,v-1.15,.6,.22,d);}
      for(let u=-w/2+3;u<w/2;u+=3.2)for(const s of [-1,1])box('concrete',x+u,z+s*(d/2+.12),v,.4,1.9,.22);
    }
    painted(x+w*.2,z,h+2.2,w*.3,3.2,d*.5,0x7c8683);for(let k=0;k<3;k++)box('hull',x-w*.3+k*4.4,z-d*.12,h+1.4,2.8,1.9,2.6);
  };
  const barrier=(x,z,n,along)=>{for(let k=0;k<n;k++){const u=(k-(n-1)/2)*4.2;box('concrete',x+(along?0:u),z+(along?u:0),.7,along?1:4,1.4,along?4:1);}
    solid(x,z,along?1.2:n*4.2,along?n*4.2:1.2,1.5);};
  const truck=(x,z,ry,tone=0x5d6a58)=>{    // 軍用卡車：車頭、帆布棚、輪子
    const c=Math.cos(ry),s=Math.sin(ry),p=(u,v,y,w,h,d,k,t)=>box(k,x+u*c+v*s,z-u*s+v*c,y,w,h,d,0,ry,0,t);
    p(0,0,1.15,8.2,.45,2.4,'darkRock');p(3.2,0,2.15,1.9,1.9,2.45,'cargo',tone);p(3.35,0,2.75,1.75,.75,2.5,'glass');p(-1.1,0,2.65,5.6,2.6,2.5,'cargo',tone-0x080808);
    p(-1.1,0,4.02,5.5,.22,2.1,'cargo',tone+0x060606);for(const u of [-3,-1.6,3])for(const v of [-1.1,1.1])p(u,v,.6,1.2,1.2,.45,'darkRock');
    solid(x,z,Math.abs(c)*8+Math.abs(s)*2.6,Math.abs(s)*8+Math.abs(c)*2.6,4);
  };
  // 東西兩道外牆：西邊是矮海堤加鐵網，看得到海；東邊是圍牆，牆外是港町
  const flank=(z0,z1)=>{
    for(const x of [BASE_WALL.x0,BASE_WALL.x1]){
      const h=x<0?2.4:6.4;
      for(let z=z0;z<z1;z+=24){const d=Math.min(24,z1-z),m=z+d/2;box('concrete',x,m,h/2,1.6,h,d-.12);box('concrete',x,m,h+.16,2,.32,d-.12);box('concrete',x,z,h/2+.3,2.3,h+.6,1.1);
        for(let k=3;k<d;k+=6)box('hull',x,z+k,h+1.4,.14,2.5,.14);for(const v of [.9,1.6,2.3])box('hull',x,m,h+v,.05,.05,d);
        if(x>0)box('darkRock',x-.86,m,h*.5,.06,.18,d);}
      solid(x,(z0+z1)/2,2,z1-z0,h+2);
    }
  };
  // 隔牆：立在橫街中央，跨主幹道留閘門，兩側有塔樓與探照燈。閘門本體在 baseGates()
  const crossWall=z=>{
    const {x0,x1,gap}=BASE_WALL,c=240;
    for(const [a,e] of [[x0,c-gap/2],[c+gap/2,x1]]){const w=e-a,x=(a+e)/2;solid(x,z,w,3,9.4);
      for(let u=a;u<e;u+=12){const d=Math.min(12,e-u);box('concrete',u+d/2,z,4.6,d-.1,9.2,2.2);box('hull',u,z,4.9,.8,9.8,3);if(((u/12)|0)%3===0)box('mark',u+d/2,z-1.14,1.2,d-.1,1.3,.05);}
      box('trim',x,z,9.4,w,.4,2.8);for(const v of [10,10.6])box('hull',x,z,v,w,.05,.05);}
    for(const s of [-1,1]){const x=c+s*(gap/2+6);cube(x,z,11,13,21);box('trim',x,z,21.3,12.4,.8,14.4);box('glass',x,z-6.6,17.5,8,2.6,.3);box('hull',x,z,23.4,6,3.4,6);round('hull',x,z,29,.24,9);
      box('hull',x,z-6.7,9.5,.5,14,.5);box('hull',x-s*3,z-6.62,3,2.2,4.6,.2);
      for(const u of [-3,3])box('glass',x+u,z-7,20.4,1.8,1.4,.8);for(let v=3;v<15;v+=3)painted(x-s*5.6,z,v,.3,1.5,11,v%2?0xd9983b:0x2b3133);}
  };
  const cell=(i,j)=>[i*120+60,j*120+60];
  const pad=(...list)=>{for(const [i,j] of list)apron(...cell(i,j),88,88);};

  zone('南門與整備坪',()=>{
    for(const [x,z,w,d] of [[96,178,236,4],[386,178,222,4]]) {
      cube(x,z,w,d,8.2);box('trim',x,z,8.4,w+.6,.6,d+.6);
      for(let t=-w/2+8;t<w/2;t+=32)box('hull',x+t,z,5.1,1.1,10.2,d+1.2);
    }
    for(const side of [-1,1]){
      const x=247+side*29;cube(x,178,7,10,29,'hull');
      painted(x,178,12,7.5,3.5,10.8,0xd9983b);
      cube(x+side*17,188,16,16,17);
      box('glass',x+side*17,179.8,13,14,4,.45);
    }
    painted(247,178,28,66,6,5.5,0x72756e);
    flank(178,720);crossWall(360);crossWall(720);
    b.ground(world,'asphalt',240,207,512,44,.05);
    for(let k=0;k<6;k++)truck(30+k*24,206,Math.PI/2+(k===4?.18:0),k%3?0x5d6a58:0x6a6752);
    for(let k=0;k<4;k++)truck(352+k*26,208,Math.PI/2,0x5d6a58);
    barrier(212,250,3,true);barrier(268,262,3,true);
    // 整備坪：三座大機庫一字排開，門前是停機格
    pad([0,4],[1,4],[2,4]);
    const row=4*120+60;hangar(60,row+4,62,60,20,1);hangar(180,row,60,66,22,0);hangar(300,row,60,66,22,1);cradle(180,row+8);cradle(302,row+10);cradle(60,row+8);
    for(let k=0;k<3;k++)truck(98,row-24+k*22,0,0x68705c);
    for(const [x,z] of [[218,row+26],[262,row+34]]){round('trim',x,z,2.4,2.3,4.8);round('mark',x,z,3.4,2.34,.5);solid(x,z,4.6,4.6,5);}
    for(const [x,z] of [[219,470],[261,470],[219,612],[261,612]])mast(x,z);
  });

  zone('供電所與車輛庫',()=>{
    flank(720,1080);crossWall(1080);pad([0,6],[2,6],[0,7],[1,7],[3,7],[0,8]);
    // 彈藥庫：覆土拱頂、厚門、側翼擋爆牆
    for(const z of [766,812])for(const x of [39,81,279,321]){
      b.add('darkRock',vault,x,y0(x,z)-.4,z+4,15,28,9.5,Math.PI/2,0,0);b.add('darkRock',vault,x,y0(x,z)-.6,z+5,18,24,8,Math.PI/2,0,0);
      box('concrete',x,z-10.4,5.6,28,11.2,1.8);box('hull',x,z-11.5,4,11,8,.5);for(const s of [-1,1]){box('trim',x+s*2.8,z-11.9,4,5.2,7.4,.3);box('concrete',x+s*15,z-15,3.2,1.6,6.4,11);}
      painted(x,z-11.45,10,7,1.5,.2,0xd9983b);solid(x,z+2,32,27,9);
    }
    // 供電所：冷卻槽、控制室；兩格變電場
    for(const x of [32,60,88]) {
      const z=922;round('trim',x,z,6,8,12);round('hull',x,z,12.4,8.3,1.1);solid(x,z,15,15,12);
      for(const dx of [-2.7,2.7])box('darkRock',x+dx,z,15.5,1.4,6.4,1.4);
      for(let k=0;k<12;k++){const a=k/12*Math.PI*2;box('hull',x+Math.cos(a)*8.1,z+Math.sin(a)*8.1,6,.4,12,.4);}
    }
    cube(60,890,46,14,13,'paint');box('trim',60,890,13.4,47,.8,15);box('glass',60,882.9,9.4,38,2.6,.2);for(let u=-18;u<=18;u+=6)box('hull',60+u,882.8,4.4,3.6,5.4,.24);
    const yard=(cx,cz)=>{
      for(let i=0;i<3;i++)for(let j=0;j<2;j++){
        const x=cx-27+i*27,z=cz-20+j*42;box('concrete',x,z,.6,13,1.2,11);box('hull',x,z,4,8,5.6,6);for(const s of [-1,1])for(let k=0;k<5;k++)box('trim',x+(k-2)*1.5,z+s*4,3.8,.35,4.6,2.2);
        for(const u of [-2.4,0,2.4])for(let k=0;k<4;k++)round('concrete',x+u,z,7.3+k*.8,k%2?.34:.58,.8);solid(x,z,12,11,9);
      }
      for(let i=0;i<4;i++){const x=cx-40+i*27;for(const z of [cz-38,cz+2,cz+38]){for(const s of [-1,1])pipe('trim',[x+s*2,y0(x,z),z],[x,y0(x,z)+19,z],.3);box('trim',x,z,18.6,9,.4,.5);}
        for(const u of [-3.6,0,3.6])box('darkRock',x+u,cz,17.7,.12,.12,76);}
    };
    yard(...cell(1,7));yard(...cell(0,8));
    hangar(420,900,56,62,18,0);for(const z of [872,900])for(const x of [384,456])truck(x,z,Math.PI/2,0x5d6a58);
    for(const [x,z] of [[219,782],[261,782],[219,902],[261,902]])mast(x,z);
  });

  zone('油槽與轉運管廊',()=>{
    flank(1080,1440);crossWall(1440);pad([0,9],[2,9],[3,9],[0,10],[3,10]);
    // 油槽區：防溢堤、環梯、走道
    const small=(i,j)=>[-21,21].flatMap(u=>[-21,21].map(v=>[cell(i,j)[0]+u,cell(i,j)[1]+v,16]));
    for(const [x,z,R] of [[...cell(0,9),33],[...cell(3,9),33],[...cell(3,10),33],...small(2,9),...small(0,10)]){
      const h=R>20?18:14;
      round('trim',x,z,h/2,R,h);round('concrete',x,z,.6,R+3.2,1.2);b.add('hull',cone,x,y0(x,z)+h+.9,z,R,1.8,R);solid(x,z,R*1.72,R*1.72,h);
      for(let v=2.6;v<h;v+=2.6)round('hull',x,z,v,R+.05,.09);round('hull',x,z,h+.1,R+.5,.4);
      for(let k=0;k<(R>20?26:19);k++){const a=.4+k*(2.4/R+.012);box('hull',x+Math.cos(a)*(R+1),z+Math.sin(a)*(R+1),1+k*.68,1.7,.16,.9,0,-a,0);if(k%3===0)box('hull',x+Math.cos(a)*(R+1.7),z+Math.sin(a)*(R+1.7),2+k*.68,.12,2,.12);}
      for(let k=0;k<(R>20?40:20);k++){const a=k/(R>20?40:20)*Math.PI*2;box('hull',x+Math.cos(a)*(R+.3),z+Math.sin(a)*(R+.3),h+.9,.1,1.3,.1);}round('hull',x,z,h+1.5,R+.34,.08);
      painted(x,z-R-.1,h*.62,R*.28,R*.09,.5,0xd9983b);
    }
    // 跨路管廊沿橫街南側走，機體從下面過，底部淨高 27 公尺
    for(const z of [1103,1183.5,1303.5]){
      for(const x of [20,60,100,152,212,268,330,380,430,470]){for(const s of [-1,1])pipe('hull',[x,y0(x,z),z+s*2.4],[x,y0(x,z)+29,z+s*2.4],.42);for(const v of [7,14,21,28.4])box('hull',x,z,v,.5,.5,5);for(const [p,q] of [[0,7],[14,21]])pipe('trim',[x,y0(x,z)+p,z-2.4],[x,y0(x,z)+q,z+2.4],.18);
        world.addCollider({x0:x-.8,x1:x+.8,z0:z-3,z1:z+3,top:y0(x,z)+29});}
      for(const s of [-1,1])box('hull',245,z+s*2.4,28.6,454,1,.5);
      for(let x=20;x<470;x+=10)box('trim',x,z,29.1,.3,.3,5);
      for(const [v,rad,tone] of [[-1.9,.62,0xb9b4a4],[-.5,.42,0xd9983b],[.6,.5,0x9a9c96],[1.9,.72,0x7f9396]])pipe('cargo',[16,y0(214,z)+30,z+v],[474,y0(214,z)+30,z+v],rad,tone);
      for(let x=16;x<474;x+=6.7)box('trim',x,z-2.7,30.6,.12,2.2,.12);box('trim',245,z-2.7,31.7,458,.12,.12);
    }
    // 街邊的地面管線與閥組
    for(const [x,rad,tone] of [[219.6,.62,0xb9b4a4],[260.4,.62,0x7f9396]])for(const [a,e] of [[1100,1184],[1220,1303]]){pipe('cargo',[x,y0(x,a)+1.4,a],[x,y0(x,a)+1.4,e],rad,tone);for(let z=a+3;z<e;z+=9)box('concrete',x,z,.4,1.7,.8,.7);
      for(let z=a+14;z<e;z+=26){round('hull',x,z,1.4,1.05,.3);round('mark',x,z,2.9,.62,.12);round('hull',x,z,2.4,.12,1.2);}solid(x,(a+e)/2,1.6,e-a,2.1);}
    for(const [x,z] of [[219,1212],[261,1212],[219,1420],[261,1420]])mast(x,z);
  });

  zone('船塢',()=>{
    flank(1440,1920);crossWall(1920);pad([0,12],[0,14]);
    hangar(60,1735,62,56,26,1);cradle(59,1745);
    // 西側乾船塢：塢牆、撐木、整修中的艦體，跨塢門型起重機
    const x=-104,z=1690,L=300,y=y0(-40,z);
    b.box('concrete',x,y-3,z,150,1,L);for(const s of [-1,1]){b.box('concrete',x+s*66,y-1.5,z,18,7,L+20);for(let k=-L/2;k<L/2;k+=15)b.box('hull',x+s*56,y+2.4,z+k,1.4,1.4,1.4);}
    const hull=[[-128,3,15],[-112,10,14],[-80,15,13],[-20,16.5,12.4],[60,16.5,12.2],[112,14.5,12.4],[126,13,12.8]];
    for(let i=1;i<hull.length;i++){const [a,w,h]=hull[i-1],[e,W,H]=hull[i];
      for(const s of [-1,1]){const g=new THREE.BufferGeometry(),P=[[s*w,h,a],[s*W,H,e],[s*W*.55,-1,e],[s*w*.4,-1,a]],T=s>0?[0,1,2,0,2,3]:[0,2,1,0,3,2],pos=[],uv=[];
        for(const t of T){pos.push(...P[t]);uv.push(0,0);}g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.computeVertexNormals();g.setIndex([0,1,2,3,4,5]);b.add('cargo',g,x,y,z,1,1,1,0,0,0,0x6d7a80);g.dispose();}
      b.box('hull',x,y+(h+H)/2-.4,z+(a+e)/2,(w+W),.5,e-a);}
    for(const [v,w,h,d,Y0,t] of [[-20,22,9,58,16.5,0x7c898e],[-26,17,7,34,24,0x87949a],[-32,13,5,16,30,0x7c898e],[46,20,8,44,16,0x7c898e],[44,9,10,14,24,0x5f6b70],[84,17,5,22,14.6,0x87949a]])b.box('cargo',x,y+Y0,z+v,w,h,d,0,0,0,t);
    b.box('glass',x,y+31,z-40.2,12,2,.4);for(const v of [-24,40])for(let k=0;k<5;k++){b.box('trim',x,y+34+k*4,z+v,3.6-k*.5,.4,3.6-k*.5);b.box('hull',x,y+36+k*4,z+v,.7,4,.7);}b.box('trim',x,y+52,z-24,9,3.4,.6);
    for(const v of [-88,-66])b.add('cargo',tube,x,y+15.4,z+v,5,3.4,5,0,0,0,0x6d7a80);b.box('hull',x,y+17,z-96,.8,.8,16);
    for(let k=-110;k<=110;k+=11)for(const s of [-1,1]){b.box('trim',x+s*22,y+8,z+k,.4,20,.4);b.box('trim',x+s*20.4,y+6+((k+110)%3)*3,z+k+5,3.4,.25,11);b.box('mark',x+s*39,y+1.6,z+k,26,.8,.8,0,0,-s*.13);}
    for(const v of [-70,72]){   // 門型起重機
      for(const s of [-1,1]){const X=x+s*68;for(const e of [-9,9]){pipe('cargo',[X,y+2,z+v+e],[X,y+62,z+v+e*.35],1.5,v<0?0xd9983b:0x7d3a2c);b.box('hull',X,y+2.6,z+v+e,5,2.4,6);}for(const h of [20,42])b.box('hull',X,y+h,z+v,1.6,1.6,13);}
      for(const e of [-3.4,3.4]){b.box('cargo',x,y+64,z+v+e,152,5,1.8,0,0,0,v<0?0xd9983b:0x7d3a2c);b.box('trim',x,y+67,z+v+e,152,.3,.3);}
      for(let k=-72;k<=72;k+=12)b.box('hull',x+k,y+64,z+v,1,1,7);b.box('hull',x+(v<0?-14:18),y+60,z+v,9,6,8);b.box('trim',x+(v<0?-14:18),y+44,z+v,.4,28,.4);b.box('mark',x+(v<0?-14:18),y+29,z+v,2.4,3.4,2.4);
    }
    for(let i=0;i<5;i++)for(let j=0;j<2;j++){const X=27+i*16.5,Z=1472+j*26;for(let k=0;k<3;k++)box('trim',X,Z,.8+k*1.5,14,1.1,3.4-k*.5);solid(X,Z,14,3.6,4.8);}   // 鋼板料場
    shed(60,1527);
    for(const [X,Z] of [[219,1502],[261,1622],[219,1742],[261,1862]])mast(X,Z);
  });

  zone('出擊場',()=>{
    flank(1920,2280);crossWall(2280);pad([2,17],[2,18]);
    hangar(300,2092,55,59,23,0);cradle(299,2104);hangar(300,2222,60,60,20,1);
    // 西側彈射道：三條軌道朝海，末端有偏流板；停放中的運輸機
    apron(112,2100,204,328);
    for(const z of [1972,2028,2084]){
      box('darkRock',90,z,.14,200,.1,9);for(const s of [-1,1]){box('trim',90,z+s*3,.28,200,.36,.5);box('mark',90,z+s*5.6,.13,200,.05,.4);}
      box('hull',176,z,5,1.2,11,20,0,0,-.42);for(const s of [-7,0,7])pipe('trim',[181,y0(181,z),z+s],[176,y0(176,z)+9,z+s],.4);solid(177,z,7,20,9);
      for(let x=0;x<176;x+=16)for(const s of [-1,1])box('glass',x,z+s*7,.3,.6,.4,.6);
    }
    for(const [x,z,ry] of [[70,2163,.08],[62,2222,-.06]]){       // 四發運輸機
      const y=y0(x,z)+5.4,c=Math.cos(ry),s=Math.sin(ry),P=(u,v,h)=>[x+u*c+v*s,y+h,z-u*s+v*c],t=0x7d8a8c,part=(k,u,v,h,w,H,d,rz=0,T=t)=>{const p=P(u,v,h);b.box(k,...p,w,H,d,0,ry,rz,T);};
      pipe('cargo',P(-13,0,0),P(13,0,0),2.9,t);b.add('cargo',ball,...P(13,0,0),5.4,2.9,2.9,0,ry,0,t);pipe('cargo',P(-13,0,0),P(-19,0,1.3),2.1,t);b.add('cargo',ball,...P(-19,0,1.4),6,1.8,1.9,0,ry,0,t);
      part('cargo',2,0,3,5.4,.8,44);part('hull',-.9,0,2.9,1.2,.5,43);part('cargo',-21,0,2.6,3.4,.5,15);part('cargo',-21.5,0,6.4,4,8.6,.6,.18);part('glass',16.4,0,1.5,1.6,1,3.2);
      for(const v of [-14,-7.4,7.4,14]){pipe('cargo',P(.5,v,2),P(6.4,v,2),1.05,0x687579);part('darkRock',6.7,v,2,.2,.3,5.2);part('darkRock',6.7,v,2,.2,5.2,.3);}
      for(const v of [-2.6,2.6])for(const u of [-2,1]){part('darkRock',u,v,-4.3,1.7,1.9,.8);part('cargo',u,v,-2.6,3,2,1.6);}part('darkRock',12,0,-4.4,1.4,1.6,1);
      solid(x,z,38,7,8);
    }
    for(let k=0;k<4;k++){const x=30+k*46,z=2122;truck(x,z,0,0x5f6a5c);for(const s of [-.8,.8])box('trim',x-1.4,z+s,5,6.6,1.1,1.1,0,0,.22);}   // 防空飛彈車
    
    // 出擊場管制塔
    round('concrete',200,2142,17,4,34);solid(200,2142,8,8,34);b.add('glass',cone,300,y0(200,2142)+38,2142,8.6,6,8.6,Math.PI);round('trim',200,2142,34.6,7,1);round('trim',200,2142,41.4,9.2,.8);round('hull',200,2142,46,.3,9);b.add('trim',ball,300,y0(200,2142)+44,2142,2.4,2.4,2.4);
    for(const [X,Z] of [[261,1982],[219,2102],[261,2222]])mast(X,Z);
  });

  zone('指揮庭',()=>{
    flank(2280,2652);cube(240,2652,516,4,11);pad([0,21],[1,20],[2,20],[3,21]);apron(240,2580,250,88);
    const [hx]=at.hq;
    // 進場大道兩側：碉堡、旗桿、反戰車椿
    for(const s of [-1,1]){
      const x=240+s*66,z=2452;cube(x,z,34,20,8);box('concrete',x,z,8.8,38,1.7,24);box('darkRock',x,z-10.2,5.6,24,1.7,.4);box('concrete',x,z,11,18,3,13);round('hull',x,z,14,2.6,3);pipe('hull',[x,y0(x,z)+14.4,z-2],[x,y0(x,z)+16,z-13],.42);
      for(let i=0;i<6;i++)for(let j=0;j<2;j++){const X=x-20+i*8+j*4,Z=2426+j*6;b.add('concrete',cone,X,y0(X,Z)+1,Z,1.3,2,1.3,0,Math.PI/4*i,0);}solid(x,2429,52,10,2);
      for(let k=0;k<4;k++){const X=240+s*24,Z=2424+k*24;round('trim',X,Z,11,.2,22);painted(X+1.8,Z,20,3.4,2.2,.06,k%2?0x7d2b22:0x2b3a40);box('concrete',X,Z,.5,2,1,2);}
      block(240+s*180,2580,72,62,5,s<0?0x5f7079:0x6b7b72);
    }
    // 指揮塔：基座、主樓、玻璃戰情層、相位陣列天線
    const tz=2574;cube(hx,tz,63,17,29,'paint');box('hull',hx,tz-1,31,36,14,17);box('glass',hx,tz-10.2,36,38,6,2.8);box('trim',hx,tz-1,40,42,1.5,24);
    for(let v=3;v<28;v+=4.2){box('glass',hx,tz-8.6,v,56,1.8,.2);box('trim',hx,tz-8.9,v-1.4,62,.3,.8);}for(let u=-30;u<=30;u+=6)box('concrete',hx+u,tz-8.8,14.5,.8,29,.7);
    box('hull',hx-5,tz-1,51,.8,19,.8);box('stripe',hx-5,tz-1,54,9,.55,1);
    // 牆後的主堡：從整條基地都看得到的終點地標
    const kz=2694,ky=y0(hx,kz);b.box('concrete',hx,ky+17,kz,150,34,44);b.box('concrete',hx,ky+45,kz+4,96,24,36);b.box('paint',hx,ky+72,kz+6,52,32,28);b.box('glass',hx,ky+82,kz-8.3,46,6,.8);b.box('trim',hx,ky+89,kz+6,58,2,34);
    for(const [w,v,z0] of [[150,34,-22],[96,57,-14],[52,88,-8]])for(let u=-w/2+3;u<w/2;u+=7)b.box('darkRock',hx+u,ky+v-6,kz+z0-.1,2.2,7,.3);
    for(const s of [-1,1]){b.box('concrete',hx+s*62,ky+42,kz-2,18,18,30);b.box('trim',hx+s*62,ky+53,kz-14.5,15,15,1.2,-.24);b.add('trim',ball,hx+s*38,ky+64,kz+4,7,7,7);b.box('hull',hx+s*78,ky+17,kz-8,8,34,62);}
    for(let k=0;k<7;k++){const w=7-k*.8;b.box('hull',hx,ky+94+k*8,kz+6,.9,8,.9);for(const s of [-1,1])pipe('trim',[hx+s*w/2,ky+90+k*8,kz+6],[hx+s*(w-.8)/2,ky+98+k*8,kz+6],.24);b.box('trim',hx,ky+90+k*8,kz+6,w,.3,w);}
    b.box('hull',hx,ky+146,kz+6,.4,14,.4);b.box('mark',hx,ky+153,kz+6,1.4,1.4,1.4);
    for(const X of [219,261])mast(X,2342);
  });

  // 海岸：防風林後的雷達站與消波塊
  zone('海岸雷達站',()=>{
    for(const [x,z,R] of [[-86,520,13],[-128,560,9],[-92,604,10],[-70,1000,11],[-90,2060,12]]){
      round('concrete',x,z,4.5,R*.8,9);b.add('trim',ball,x,y0(x,z)+9+R*.72,z,R,R,R);for(const v of [.35,.72,1.1])round('hull',x,z,9+R*v,R*Math.sqrt(Math.max(.05,1-(v-.72)**2))+.06,.16);solid(x,z,R*1.7,R*1.7,9+R*1.6);
    }
    const tetra=new THREE.CylinderGeometry(.5,1,1.25,5);
    for(let z=420;z<2560;z+=11){if(z>1530&&z<1850)continue;const x=-298+Math.sin(z*.031)*6,h=2.6+r();b.add(r()<.3?'darkRock':'concrete',tetra,x,y0(x,z)+h*.6,z,3.1,h,3.1,r()*.6,r()*6,1+r()*.4);b.add('concrete',tetra,x+5,y0(x+5,z)+1.7,z+4,2.7,h,2.6,1.1,r()*6,.3);}
    tetra.dispose();
  });
  for(const g of [tube,cone,ball,vault])g.dispose();
}

// 隔牆閘門：兩片厚門扇，從兩側塔樓滑出來關上。關上才有碰撞。
export function baseGates(world,root,material) {
  const g=new THREE.BoxGeometry(),n=g.attributes.position.count;g.setAttribute('color',new THREE.Float32BufferAttribute(new Float32Array(n*3).fill(1),3));
  const parts=[[0,1,2.2,0x56666a],[.22,.12,2.7,0xd9983b],[-.3,.08,2.8,0x39444a],[.42,.05,2.6,0x39444a]],mesh=new THREE.InstancedMesh(g,material,BASE_GATES.length*2*parts.length),m=new THREE.Matrix4(),c=new THREE.Color();
  mesh.name='base-seals';mesh.userData.fieldGeometry=true;mesh.castShadow=mesh.receiveShadow=true;mesh.frustumCulled=false;root.add(mesh);
  const X=240,W=BASE_WALL.gap/2,H=15.5,gates=BASE_GATES.map(({z,after},i)=>{const y=world.height(X,z),box={x0:X-W,x1:X+W,z0:z-1.4,z1:z+1.4,top:-1000};world.addCollider(box);return {z,after,i,y,box,shut:0,want:0};});
  const pose=d=>{
    [-1,1].forEach((s,k)=>parts.forEach(([v,h,t,tone],j)=>{const id=(d.i*2+k)*parts.length+j;mesh.setMatrixAt(id,m.makeScale(W,H*h,t).setPosition(X+s*(W/2+(1-d.shut)*(W+1)),d.y+H*(.5+v),d.z));mesh.setColorAt(id,c.setHex(tone));}));
    d.box.top=d.shut>.6?d.y+H:-1000;mesh.instanceMatrix.needsUpdate=true;
  };
  gates.forEach(pose);
  return {gates,
    reset(secured,z){for(const d of gates){d.shut=d.want=Number(d.after.every(id=>secured.includes(id))&&z>d.z+20);pose(d);}},
    close(d){d.want=1;},
    tick(dt){for(const d of gates)if(d.shut!==d.want){d.shut=Math.min(d.want,d.shut+dt*.55);pose(d);}},
  };
}

export function bayDoors(world,root,material) {
  const bays=BASE_OPS.filter(op=>op.bay);
  const geometry=new THREE.BoxGeometry();
  geometry.setAttribute('color',new THREE.Float32BufferAttribute(new Float32Array(geometry.attributes.position.count*3).fill(1),3));
  const mesh=new THREE.InstancedMesh(geometry,material,bays.length*4);
  mesh.userData.fieldGeometry=true;mesh.castShadow=mesh.receiveShadow=true;root.add(mesh);
  const m=new THREE.Matrix4(), color=new THREE.Color();
  const doors=bays.map(({id,bay},i)=>{
    const [x,z]=bay.door,y=world.height(x,z);
    const collider={x0:x-bay.width/2,x1:x+bay.width/2,z0:z-1,z1:z+1,top:0};
    world.addCollider(collider);
    for(let j=0;j<4;j++)mesh.setColorAt(i*4+j,color.setHex([0x879a98,0x546867,0xdeaa57,0x6b7a79][j]));
    return {id,x,z,y,bay,collider,i,open:0,want:0};
  });
  const pose=d=>{
    const {i,x,y,z,bay,open}=d;
    const remaining=1-open,H=bay.height;
    const parts=[[H*remaining+.14,y+H*(1-remaining*.5),z],
      [.5,y+H*open+.24,z-1.07],[.65*remaining+.01,y+H*(.25+.75*open),z-1.09],
      [.35*remaining+.01,y+H*(.75+.25*open),z-1.09]];
    parts.forEach(([h,cy,cz],j)=>mesh.setMatrixAt(i*4+j,m.makeScale(bay.width,h,j?.16:2).setPosition(x,cy,cz)));
    d.collider.top=remaining>.27?y+H:-1000;
    mesh.instanceMatrix.needsUpdate=true;
  };
  doors.forEach(pose);mesh.computeBoundingSphere();
  return {
    reset(captured){for(const d of doors){d.open=d.want=Number(captured.includes(d.id));pose(d);}},
    open(id){const d=doors.find(d=>d.id===id);if(d)d.want=1;},
    tick(dt){for(const d of doors)if(d.open<d.want){d.open=Math.min(d.want,d.open+dt*.72);pose(d);}},
  };
}
