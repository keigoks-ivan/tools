// Where everything stands in 長安's street, without a line of drawing, so the rules and the tests can
// use it too. South to north: the lane 照月 lives in, the market square, the avenue, 開遠門.
// A plot: x,z the middle of its front, yaw the way it looks (0 = south), w wide, d deep, h to the eaves.
const {sin,cos,PI,abs,round,floor,ceil}=Math;
const W=PI/2,E=-PI/2;// shops on the left hand look east (+x), those on the right look west
export const plots=[],edge={lane:12,square:26,road:15},gateZ=-107;
const row=(x,yaw,list)=>{for(const [z,w,kind,o={}] of list)plots.push({x,z,yaw,w,kind,d:8,h:4.1+.5*((abs(z)*.37+abs(x))%1),two:false,...o})};
// The lane. The noodle stall is at z 42 on the left, 飛紅's bakery across from it.
row(-12,W,[[57,8.6,'shut'],[48,8.6,'wine',{two:true}],[39,8.6,'home',{h:4.2}],[27.6,8.8,'silk',{two:true,d:5}]]);
row(12,E,[[57,8.6,'silk'],[48,8.6,'shut',{two:true}],[38.4,8.6,'cake',{h:4.2}],[27.6,8.8,'wine',{d:5}]]);
// Round the square.
for(const [x,w,kind,two] of [[-21.4,8.4,'wine',1],[21.4,8.4,'silk',1]])plots.push({x,z:22,yaw:PI,w,kind,d:8,h:4.3,two:!!two});
for(const [x,w,kind,two] of [[-20.8,9.6,'silk',1],[20.8,9.6,'wine',1]])plots.push({x,z:-26,yaw:0,w,kind,d:5.5,h:4.3,two:!!two});
row(-26,W,[[14.6,9,'shut'],[-14.6,9,'wine',{two:true}]]);
row(26,E,[[14.6,9,'wine',{two:true}],[-14.6,9,'shut']]);
// The avenue: shops first, then the long walls of the wards.
row(-15,W,[[-39,9,'wine',{two:true}],[-48.4,9,'shut'],[-60.6,9,'silk',{two:true}]]);
row(15,E,[[-39,9,'shut'],[-48.4,9,'silk',{two:true}],[-60.6,9,'wine']]);
// Ward walls: [x0,z0,x1,z1].
export const walls=[[-15.6,-65.6,-15.6,-106],[15.6,-65.6,15.6,-106],[-12.6,61.6,-12.6,68],[12.6,61.6,12.6,68],[-13,68,13,68],[-26.6,22,-26.6,19],[26.6,22,26.6,19],[-26.6,-19,-26.6,-26],[26.6,-19,26.6,-26]];
export const trees=[[-19,-70],[18.6,-75],[-18.4,-82],[19.2,-87],[-19,-95],[18.4,-99],[-24.4,17.6],[24.4,-21.5]];
// Small things with a round foot that nobody walks through: [kind,x,z,r].
export const things=[['stall',-8.7,41,2.2],['oven',9.6,39.6,1.1],['cart',8.9,55,1.5],['cart',-18,12,1.5],['cart',19,-12,1.5],['well',-19,-14,1.5],['rack',17.5,14,1.3],['rack',-22,-8,1.3],['cart',-12.4,-34,1.4],['cart',12.2,-54,1.4],
  ['fire',-12.6,24.5,.5],['fire',12.6,24.5,.5],['fire',-13.4,-29,.5],['fire',13.4,-29,.5],['fire',-12.8,-65,.5],['fire',12.8,-65,.5],['fire',-8.6,-100,.5],['fire',8.6,-100,.5]];
const F={w:26,n:-103.5,s:65};
// One-metre squares nobody can enter.
function grid(){
  const x=-F.w-12,z=F.n-8,w=(F.w+12)*2,h=ceil(F.s-F.n+18),data=new Uint8Array(w*h);
  const wide=z=>z>22?edge.lane:z>-26?edge.square:edge.road;
  for(let j=0;j<h;j++)for(let i=0;i<w;i++){
    const X=x+i+.5,Z=z+j+.5;let open=abs(X)<wide(Z)-.2&&Z<67;
    // Alleys between the houses, and the two streets that lead out of the square.
    if(!open&&abs(Z)<9.6&&abs(X)<F.w+9)open=true;
    if(!open&&abs(X)<21)for(const a of [33,-54.5,-33])if(abs(Z-a)<1.1)open=true;
    if(!open)data[j*w+i]=1;
  }
  return {x,z,w,h,data};
}
export const solids=things.map(([,x,z,r])=>({x,z,r})).concat(trees.map(([x,z])=>({x,z,r:.7})));
export const field={...F,walls:grid(),solids};
// Can a lens float here? Only over the street, or above the roofs.
const g=field.walls;
export const shut=(x,z)=>{const i=floor(x-g.x),j=floor(z-g.z);return i<0||j<0||i>=g.w||j>=g.h||g.data[j*g.w+i]===1};
