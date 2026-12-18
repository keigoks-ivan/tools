// Where everything stands below the walls of 雍丘, without a line of drawing, so the rules and the
// tests can use it too. South to north: the town wall, the ground the straw men looked down on,
// 令狐潮's stockade and his camp behind it.
const {abs,floor,ceil,hypot}=Math;
export const wallZ=48;               // the face of the town wall
export const fenceZ=-16;             // the stockade in front of the camp
// Ways through the stockade: [x0,x1]. One on each lane.
export const gaps=[[-25,-15],[-7.5,7.5],[15,25]];
// Tents: [x,z,r]. The middle of the camp is left open, and so are the grain and the officers' spots.
export const tents=[[-30,-25,2.2],[30,-27,2.2],[-16,-46,2],[-31,-46,2.3],[30,-50,2.2],[16,-56,2],[-30,-70,2.3],[31,-62,2.1],[-14,-81,2],[-27,-87,2.2],[27,-88,2.3],[13,-91,1.9]];
// 砲: the stone-throwers that knocked the battlements down. [x,z,yaw]
export const engines=[[-31,-7,.15],[31,-9,-.12],[-12,-11,.05],[12,-12,-.05]];
export const towers=[[-35,-17],[35,-17]];
// Camp fires: [x,z]. Only light and smoke; they do not burn anybody.
export const hearths=[[-9,-24],[9,-31],[-22,-53],[23,-58],[-5,-75],[6,-85],[-21,-37],[24,-76]];
// Ladders that did not get to the top, and ones still leaning on the wall: [x,z,yaw,lean]
export const ladders=[[-26,43,.3,0],[17,40,-.5,0],[-6,33,1.2,0],[29,36,.9,0],[-15,46.4,0,1],[8,46.4,0,1],[24,46.4,0,1],[-33,46.4,0,1]];
const F={w:34,n:-96,s:44};
function grid(){
  const x=-F.w-8,z=F.n-8,w=(F.w+8)*2,h=ceil(F.s-F.n+16),data=new Uint8Array(w*h);
  for(let j=0;j<h;j++)for(let i=0;i<w;i++){
    const X=x+i+.5,Z=z+j+.5;
    if(abs(Z-fenceZ)<.7&&!gaps.some(([a,b])=>X>a&&X<b))data[j*w+i]=1;
  }
  return {x,z,w,h,data};
}
export const solids=[...tents.map(([x,z,r])=>({x,z,r})),...engines.map(([x,z])=>({x,z,r:2})),...towers.map(([x,z])=>({x,z,r:1.4}))];
export const field={...F,walls:grid(),solids};
