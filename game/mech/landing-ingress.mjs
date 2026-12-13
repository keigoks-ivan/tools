// 港區戰後的兩條入口。空中航標只設最低高度，高空通過也能觸發。
export const BREAK_IN = [
  {x:255,z:123,height:0,name:'地面・裝甲連會合'},
  {x:329,z:0,height:74,name:'空中・岸橋上方 68 m'},
  {x:286,z:178,height:46,name:'南門偵察天線'},
];

export function ingressArt(world,b) {
  const [road,crane,gate]=BREAK_IN;
  const paint=(x,y,z,w,h,d,c,rz=0,ry=0)=>b.box('cargo',x,y,z,w,h,d,0,ry,rz,c);
  const orange=0xf57526,white=0xffefce,ink=0x253b42,teal=0x27b2ad;
  const y=world.height(road.x,road.z);
  for(const s of [-1,1]){
    const x=road.x+s*8;
    paint(x,y+4.7,road.z-17,.42,9.4,.42,ink);
    paint(x,y+8.3,road.z-17,3.5,2.5,.6,teal);
    for(const side of [-1,1])paint(x+side*.56,y+8.3,road.z-17.32,1.62,.32,.1,white,-side*.65);
    for(const dz of [-13,-6,1,8,15])paint(road.x+s*2,y+.26,road.z+dz,4.8,.06,.66,teal,0,s*.58);
  }
  const cy=world.height(crane.x,crane.z)+58.6;
  for(const side of [-1,1]){
    const z=crane.z+side*28;
    paint(crane.x,cy+1,z,6.7,2.3,12,orange);
    for(const dz of [-4.5,4.5]){
      paint(crane.x,cy+4.2,z+dz,.68,5.5,.68,orange);
      paint(crane.x,cy+6.8,z+dz,1.3,.68,1.3,white);
    }
    paint(crane.x,cy+3.3,z,1.6,1.7,9.2,orange);
    for(const dz of [-3,0,3])paint(crane.x-.9,cy+3.3,z+dz,.18,1.8,1.32,white);
    for(let i=0;i<4;i++){
      const p=crane.z+side*(6+i*5);
      paint(crane.x,cy+.15,p,4.45,.45,2.4,i%2?orange:white);
    }
  }
  const gy=world.height(gate.x,gate.z)+17;
  for(const side of [-1,1]){
    const x=247+side*29;
    paint(x,gy+11,gate.z-5.2,6,3.4,.4,ink);
    for(const dz of [-3.7,3.7])paint(x+side*3.72,gy-3,gate.z+dz,.65,27,.9,white);
    for(let i=0;i<4;i++)paint(x,gy+i*1.48,gate.z-5.2,6,.4,.49,ink);
    for(const dx of [-8,8])paint(247+side*17+dx,gy+10.4,gate.z-3.04,.48,5.6,.48,white,-side*.52);
  }
  paint(247,gy+13.7,gate.z,63,.35,5.9,white);
  paint(247,gy+8.6,gate.z-3,60,.9,1.1,ink);
  for(let x=219;x<=276;x+=5)paint(x,gy+13.5,gate.z-2.9,1.7,.73,.7,orange);
  for(const s of [-1,1]){
    paint(gate.x+s*2.65,gy+7.8,gate.z,.72,16,.78,ink,s*.075);
    for(let j=0;j<3;j++)paint(gate.x,gy+2.6+j*5.1,gate.z+s*.38,.39,6.8,.38,orange,s*(j%2?-1:1)*.74);
    paint(gate.x+s*2,gy+17,gate.z,.29,3.9,.29,ink);
    paint(gate.x+s*2,gy+19,gate.z,.44,.57,.44,white);
  }
  paint(gate.x,gy+15,gate.z,16,2.65,2.4,orange);
  for(let j=-4;j<=4;j++)paint(gate.x+j*1.7,gy+15,gate.z-1.27,.35,2.55,.23,white);
}
