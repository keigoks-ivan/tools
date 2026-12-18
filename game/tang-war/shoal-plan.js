// Where everything stands at 白沙渦, without a line of drawing, so the rules and the tests can use it
// too. The 渦水 comes down from the north-east, turns, and runs south along the west side: the camp
// of seven thousand lies inside the bend, on white sand and dry grass. We come in from the south.
const {abs,sin,cos,min,max,floor,hypot}=Math;
const hash=(x,z)=>{const s=sin(x*127.1+z*311.7)*43758.5453;return s-floor(s)};
const noise=(x,z)=>{const i=floor(x),j=floor(z),f=x-i,g=z-j,u=f*f*(3-2*f),v=g*g*(3-2*g);return (hash(i,j)*(1-u)+hash(i+1,j)*u)*(1-v)+(hash(i,j+1)*(1-u)+hash(i+1,j+1)*u)*v};
const smooth=(a,b,x)=>{const t=min(1,max(0,(x-a)/(b-a)));return t*t*(3-2*t)};
const F={w:34,n:-92,s:46};
// The water's edge: west bank x = west(z), north bank z = north(x). Water is lower than -0.55.
export const west=z=>-38+2.2*sin(z*.045+1)+1.2*sin(z*.13);
export const north=x=>-112+3*sin(x*.05+2)+1.4*sin(x*.17);
// How far a spot is from the water, in metres: below 0 is in the river.
export function shore(x,z){
  const a=x-west(z),b=z-north(x);
  // Round off the corner of the bend, so it is one river and not two.
  return a>0&&b>0?min(a,b,hypot(a,b)*.72+min(a,b)*.28):a<0&&b<0?-hypot(a,b):min(a,b);
}
// The ground. Flat enough to fight on; down into the water; low dunes east; the far bank west.
export function floor_(x,z){
  const d=shore(x,z),dune=smooth(F.w+4,F.w+40,x)*(3+4*noise(x*.05,z*.05)),back=smooth(F.s+16,F.s+90,z)*(2+3*noise(x*.04,z*.04));
  const far=smooth(-104,-150,x)*(6+10*noise(x*.03,z*.03))+smooth(-170,-220,z)*(5+9*noise(x*.03+5,z*.03));
  if(d<0)return -.55-2.2*smooth(0,-7,d)+far*smooth(-30,-60,d);
  // Flat at 0 where people stand, so a body put down anywhere stands on it.
  return -.55*(1-smooth(0,2.6,d))+dune+back;
}
// White sand near the water, dry grass further in.
export const sandy=(x,z)=>shore(x,z)<7+4*noise(x*.13,z*.13);
// Tents: [x,z,r]. Kept where the lookouts and the sleepers were tuned around them.
export const tents=[[-13,20,2.6],[11,14,2.6],[-2,4,2.6],[20,0,2.6],[-21,-2,2.6],[-9,-14,2.6],[9,-20,2.6],[24,-24,2.6],[-24,-28,2.6],[0,-36,3.2],[-13,-46,2.6],[14,-46,2.6],[26,-52,2.6],[-26,-58,2.6],[4,-62,2.6]];
// The big tent of whoever keeps the camp, at the back by the landing.
export const chief=[0,-88,4.2];
// Tents seen but not walked to: past the edges of the field.
export const outer=[[-30,30,2.3],[30,28,2.4],[38,10,2.3],[39,-14,2.5],[38,-40,2.3],[39,-66,2.4],[36,-86,2.3],[22,-96,2.3],[-20,-98,2.3],[14,52,2.2],[-16,54,2.2]];
// Where the men sleep round a fire. The lookouts' beds and the camps that wake up.
export const hearths=[[20,5],[-21,4],[-9,-9],[9,-15],[24,-19],[-24,-23],[-13,-41],[26,-47],[-18,-30],[16,-34],[0,-48],[-20,-60],[20,-62]];
// Lanterns on poles, burning all night: the way in, the chief's tent, the landing.
export const lanterns=[[-6,31],[6,31],[-5,-80],[5,-80],[-4,-102],[4,-102],[-32,-20],[32,-30]];
// Boats pulled up on the sand, and the ones at the landing. [x,z,yaw,size]
export const boats=[[-36.5,18,.15,1],[-37.5,8,-.1,.9],[-36,-14,.2,1.1],[-37,-31,0,1],[-36.4,-52,-.15,.95],[-35.6,-70,.1,1],[-8,-108,1.45,1.1],[8,-109,1.7,1],[-15,-109,1.5,.9],[18,-111,1.6,.9]];
// Nets drying on poles by the water. [x,z,yaw]
export const nets=[[-33.2,-2,.05],[-33.4,-42,-.05],[-32.8,-62,.1]];
// Carts in a ring round the outside, and sacks of grain by them. [x,z,yaw]
export const carts=[[37,22,.3],[37,-2,-.1],[37,-26,.2],[37,-52,-.2],[36,-76,.4],[26,-99,1.2]];
// Open spots inside the reeds, where people hide and talk: [x,z,r].
export const clearings=[[-12.5,38.5,4.6]];
// Willows: along the far side and round the landing.
export const trees=[[44,40],[48,18],[46,-6],[50,-30],[45,-52],[48,-74],[42,-94],[30,-104],[-28,62],[-10,66],[12,64],[30,60],[-48,40],[-52,0],[-50,-40],[-48,-80],[-30,-124],[10,-126],[40,-118]];
const solid=[...tents,chief].map(([x,z,r])=>({x,z,r}));
export const solids=solid;
export const field={...F,solids};
