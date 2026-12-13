// A compressed playable plan: the towers and mall are northwest of the lake,
// with the convention centre and Traders on the southern edge.
const stone=0xc7bba7, steel=0xb7c3c3, glass=0x6a9299, timber=0x977557;
const lakeX=162,lakeZ=148;
function shoreline(angle){
  const lobe=1+.12*Math.cos(angle*2-.7)+.11*Math.sin(3*angle+.8);
  return [lakeX+55*lobe*Math.cos(angle),lakeZ+37*lobe*Math.sin(angle)];
}
export function buildPark(p){
  const {box,put,beam,ground,ribbon,wall,cityWall,roof,sign,tree}=p;
  const oval=(x,z,rx,rz)=>Array.from({length:49},(_,i)=>[x+rx*Math.cos(i*Math.PI/24),z+rz*Math.sin(i*Math.PI/24)]);
  const edge=Array.from({length:73},(_,i)=>shoreline(i*Math.PI/36));
  p.lake(edge.slice(0,-1),0x638b82);
  ribbon('pavement',edge,2.4,.43,0xc9c5b9,3);
  const promenade=edge.map(([x,z])=>[lakeX+(x-lakeX)*1.12,lakeZ+(z-lakeZ)*1.18]);
  ribbon('pavement',promenade,6,.36,0xe4d5ba,3);
  ribbon('road',[[0,232],[320,232]],17,.30,0xe0ddd1,6);
  for(const z of [222,242])ribbon('pavement',[[0,z],[320,z]],3,.32,stone,3);
  ribbon('pavement',[[0,160],[90,160],[108,146],[118,135]],15,.32,0xddd3c0,4);
  const loop=[[219,89],[244,78],[266,87],[285,112],[294,146],[283,175],[254,200],[214,210],[167,209],[129,203],[107,188],[84,185],[52,193],[27,190],[14,176],[15,156],[33,145]];
  ribbon('road',loop,4.5,.34,0xb77e6b,3);
  ribbon('pavement',[[294,146],[306,159],[319,161]],4,.34,stone,3);
  ribbon('pavement',[[167,209],[181,218],[190,231]],5,.35,stone,3);
  // Recessed glazed shopfronts below Suria's pale horizontal fascia and lake-facing canopy.
  for(let i=0;i<13;i++){
    const a=.12+i*.102,b=a+.102;
    const point=t=>[79+63*Math.cos(t),75+68*Math.sin(t)];
    const [x,z]=point(a),[u,v]=point(b),mid=[(x+u)/2,(z+v)/2];
    beam([x,7.9,z],[u,7.9,v],2.8,15.3,glass);
    for(const y of [2,8.3,13.6,16.2])beam([x,y,z],[u,y,v],3,.64,stone);
    box(x,7.9,z,.62,15.5,.62,steel);
    beam([x+2.1,5.25,z+1.4],[u+2.1,5.25,v+1.4],5,.34,steel);
    box(mid[0]+2.8,2.55,mid[1]+1.8,.24,5,.24,steel);
  }
  // Span the curved gallery to the western and northern street fronts, leaving
  // an open, stepped viewing terrace between the mall and the fountain basin.
  const rim=[[28,23],[28,138],[84,138]];
  for(let j=13;j>=0;j--){
    const a=.12+j*.102;
    rim.push([79+63*Math.cos(a),75+68*Math.sin(a)]);
  }
  rim.push([137,23]);
  for(let j=0;j<rim.length;j++){
    const [x,z]=rim[j],[u,v]=rim[(j+1)%rim.length];
    const a=[x,16.16,z],b=[u,16.16,v],c=[78,16.16,79];
    p.panel([a,b,c,c],3,0xd7d3c5,p.towerFaces);
    beam(a,b,.68,.93,steel);
    if(j>1&&j<rim.length-2)continue;
    const length=Math.hypot(x-u,z-v),n=Math.ceil(length/16);
    for(let k=0;k<n;k++){
      const pt=(i,y)=>[x+(u-x)*i/n,y,z+(v-z)*i/n];
      p.panel([pt(k,0),pt(k+1,0),pt(k+1,16),pt(k,16)],1,0xc9d3c8,p.towerFaces);
      beam(pt(k,0),pt(k,16),.55,.61,stone);
    }
  }
  for(let j=0;j<6;j++){
    const x=54+j*8;
    box(x,16.74,117,6.91,1.15,17,0x7e9aa1);
    for(let i=0;i<4;i++)box(x,17.37,111+i*4,6.89,.2,.21,steel);
  }
  for(let i=0;i<3;i++){
    const x=104+i*7;
    box(x,17.05,100,5.91,1.7,20,0x7f999e);
    for(const z of [92,96,100,104,108])box(x,17.94,z,5.95,.16,.22,steel);
  }
  for(let j=0;j<10;j++){
    const a=.08+j*.112,b=a+.112;
    const arc=(t,r,y)=>[79+(66+r)*Math.cos(t),y,75+(71+r)*Math.sin(t)];
    for(let k=0;k<3;k++)beam(arc(a,k*1.2,.7-k*.12),arc(b,k*1.2,.7-k*.12),1.3,.46,stone);
    if(j%2===0){const [x,,z]=arc(a,3.3,0);tree(x,z,.66,true);p.shrub(x,z,.51);}
  }
  for(let j=0;j<10;j++){
    const x=142+j*4;
    box(x,.64,202,3.86,.59,2.3,stone);p.shrub(x,202,.61);
  }
  sign('SURIA KLCC',97,10,143,0,21);
  // The pedestrian bridge crosses a narrow finger of the lake. The shallow arch
  // and closely spaced balusters remain readable from the pilot's eye level.
  const abutment=t=>{
    const [x,z]=shoreline(t);
    return [lakeX+(x-lakeX)*1.12,lakeZ+(z-lakeZ)*1.18];
  };
  const [ax,az]=abutment(-.91),[bx,bz]=abutment(.70),span=Math.hypot(bx-ax,bz-az);
  const deck=j=>[ax+(bx-ax)*j/18,.63+3.65*Math.sin(j*Math.PI/18),az+(bz-az)*j/18];
  for(let i=0;i<18;i++){
    const a=deck(i),b=deck(i+1);
    beam(a,b,4.4,.48,0xc1b79f);
    wall((a[0]+b[0])/2,(a[2]+b[2])/2,Math.abs(b[0]-a[0])+3.3,Math.abs(b[2]-a[2])+2.1,
      Math.max(a[1],b[1])+.24,Math.min(a[1],b[1])-.24);
    if(i===4||i===13)box(a[0],a[1]/2,a[2],1.7,a[1],1.45,stone);
    for(const side of [-1,1]){
      const dx=(bz-az)*2.02/span*side,dz=(ax-bx)*2.02/span*side;
      box(a[0]+dx,a[1]+.75,a[2]+dz,.13,1.4,.13,steel);
      beam([a[0]+dx,a[1]+1.42,a[2]+dz],[b[0]+dx,b[1]+1.42,b[2]+dz],.15,.15,steel);
    }
  }
  for(let i=0;i<23;i++){
    const a=i*Math.PI*2/23,x=156+21*Math.cos(a),z=148+9*Math.sin(a);
    put('jet',x,.34,z,2.4,2.4+(i%4)*.55,2.4,0xc7e3e0,-a);
  }
  for(let i=0;i<7;i++)put('jet',155,.34,148,1.55,7.2,1.55,0xe1efea,i*.898);
  // Layered groves leave the paths, bridge, water and service road clear.
  for(const [x,z,rx,rz] of [[60,175,29,7],[150,199,31,4],[213,69,21,11],[264,126,16,20],[253,179,12,8],[50,210,21,5],[107,260,18,7],[271,209,20,4]]){
    for(let i=0;i<17;i++){
      const a=i*2.399,r=Math.sqrt((i+.5)/17);
      tree(x+rx*r*Math.cos(a),z+rz*r*Math.sin(a),1.05+(i%5)*.13,i%8===0);
    }
  }
  for(let i=1;i<loop.length-2;i+=2){
    const [x,z]=loop[i];
    box(x+2.9,.9,z,3.2,.22,.73,timber);
    for(const j of [-1,1])box(x+2.9+j,.5,z,.24,.75,.56,stone);
    put('pole',x-3.2,2.3,z,.12,4.6,.12,steel);box(x-3.2,4.68,z,.72,.23,.72,stone);
  }
  // Rain trees and planting islands fill the interior as well as the edges. The
  // low ground cover darkens beneath the crowns even when distant shadows fade.
  for(const [x,z,rx,rz] of [[199,47,37,18],[274,52,29,20],[163,64,23,13],[242,85,13,10],[283,188,17,11],[71,198,17,6],[39,170,12,7],[198,187,10,4],[103,201,11,4]]){
    ribbon('grass',oval(x,z,rx*.74,rz*.74),Math.min(rx,rz)*.7,.27,0x819864,4);
    for(let i=0;i<15;i++){
      const a=i*2.4,r=Math.sqrt((i+.5)/15),xx=x+r*rx*Math.cos(a),zz=z+r*rz*Math.sin(a);
      tree(xx,zz,.58+(i%6)*.19,i%7===0);
      if(i%3===0)p.shrub(xx+1.1,zz-.9,.84);
    }
  }
  for(let i=0;i<9;i++){
    const x=43+i*22.6;
    box(x,.64,218,18.7,.65,3.21,stone);
    for(const k of [-1,0,1])p.shrub(x+5.3*k,218,1.08);
    put('pole',x+10,3.8,218,.115,7.58,.115,steel);
    box(x+10,7.6,218,.68,.32,1.6,stone);
  }
  for(let i=0;i<8;i++){
    const x=28+i*9;
    box(x,.50,148,6.9,.39,4.2,stone);
    put('spire',x,4.24,148,3.37,1.35,3.38,i%2?0x8fa29e:0xe1ceb1);
    put('pole',x,2.23,148,.115,3.66,.115,timber);
    for(const offset of [-2,2])box(x+offset,.94,148,1,.56,1,timber);
  }
  // Children's splash terrace, sun shelters and compact play structures on the east lawn.
  ribbon('pavement',oval(267,101,11,6),2.3,.35,0xe2d0ad,2);
  p.lake(oval(267,101,10.5,5.5).slice(0,-1),0x79c4ba,'戲水池',.33);
  for(const [x,z] of [[267,155],[280,159],[274,165]]){
    for(const side of [-1,1])box(x+side*1.7,2.0,z,.23,3.8,.23,timber);
    put('spire',x,4.1,z,3.4,1.8,3.4,0xac6655);box(x,1.7,z,4.3,.34,3.1,timber);
    beam([x,1.7,z+1.4],[x,.4,z+5.8],1.1,.22,0xc29155);
  }
  sign('TAMAN KLCC',16,3.5,165,Math.PI/2,12);
  function building(name,x,z,w,d,h,style,tint){
    cityWall(x,z,w,d,h,style===0?1:0,tint);wall(x,z,w,d,h);
    box(x,h+.32,z,w+.55,.65,d+.55,steel);
    sign(name,x,7,z-d/2-.25,Math.PI,Math.min(w*.8,32));
  }
  // Mandarin Oriental: warm masonry, paired wings and a recessed central bay.
  building('MANDARIN ORIENTAL',43,264,60,20,15,1,0xdfc6a3);
  for(const side of [-1,1]){
    const x=43+side*15;
    buildingWing(x,264,25,17,82,0xdabfa5);
    buildingWing(x,264,20,14,7,0xcbb9a3,82);
    for(let off=-9;off<11;off+=4.6)box(x+off,44,255.25,.62,73,.67,0xd1ba9b);
  }
  // Long, low exhibition halls, a glazed foyer and gently vaulted metal roofs.
  building('KUALA LUMPUR CONVENTION CENTRE',151,281,128,35,15,0,0xcadbd9);
  for(let i=0;i<6;i++){
    const z=263+i*6.3,y=16+3.8*Math.sin((i+.5)*Math.PI/6);
    box(151,y,z,131,.65,6.8,steel,0,-.27*Math.cos((i+.5)*Math.PI/6));
  }
  for(let i=0;i<15;i++){
    const x=91+i*8.3;
    box(x,7.6,262.75,.45,15,.55,steel);
    beam([x,10,262.5],[x,7.4,256.3],.37,.37,steel);
  }
  box(151,7.5,258.7,131,.43,7.3,0x98b5b5);
  // Traders' slim tower and dark glazed park-facing window band.
  building('TRADERS HOTEL',245,275,38,22,94,1,0xcbbba5);
  box(245,49,263.65,15,88,.75,glass);
  for(let y=9;y<94;y+=4)box(245,y,263.1,34,.38,.43,stone);
  box(245,96,275,33,4,17,0xb3aa99);
  function buildingWing(x,z,w,d,h,tint,base=0){
    cityWall(x,z,w,d,h,0,tint,base);
    wall(x,z,w,d,base+h);
    roof(x,z,w,d,base+h+.05);
  }
}
