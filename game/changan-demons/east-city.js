import * as T from 'three';
import { createArchitecture } from '../changan/architecture.js';
import { createMarket } from '../changan/market.js';
import { foliage, swifts } from '../changan/environment.js';
import { haze } from './breeze.js';

// Compressed south–north axis. See STORY.md for the archaeological references.
export const site={bounds:[-61,61,-119,190],sky:{fog:0x8897b3,density:.0063,sky:0x9baaca,
  sun:0xffd7ad,power:2.46,ambient:1.8,hemisphere:0xbbd7ff,earth:0x897b89,angle:[-47,17,24]},build};

function build(s){
  const {root,mats,box,solid,rng,rod}=s;
  const town=createArchitecture(T,root,mats),goods=createMarket(T,root,mats);
  const bank=27,trees=[];
  // The two rows of lamps have separate reflections, broken by the current.
  function lantern(x,z,y){
    box(x,y+.63,z,.61,1.05,.61,0xffda89,mats.cloth);
    for(const h of [.09,1.16])box(x,y+h,z,.83,.13,.83,0x532e23);
    for(const a of [-.3,.3])for(const b of [-.3,.3])box(x+a,y+.63,z+b,.044,1.1,.044,0x77341d);
    s.lamp(x,y+.66,z,2.86);
  }
  function ground(z,length){
    const soil=mats.dust.clone();
    soil.map=soil.bumpMap=mats.dust.map.clone();
    soil.map.repeat.set(64,length/4);
    const plane=new T.PlaneGeometry(256,length).rotateX(-Math.PI/2);
    s.item(plane,soil,0,0,z);
  }
  ground(145,236);ground(-120,186);
  const river=new T.ShaderMaterial({
    uniforms:{time:s.wind},vertexShader:`varying vec3 p;void main(){
      p=(modelMatrix*vec4(position,1.)).xyz;
      gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
    }`,fragmentShader:`varying vec3 p;uniform float time;
    void main(){
      vec2 q=p.xz;
      float swell=sin(.75*q.x+.37*q.y+time*.63)+.46*cos(1.9*q.x-.57*q.y-time);
      float a=sin(5.3*q.y+2.6*swell+time*.8)+.37*sin(q.y*11.+q.x*1.8+time+3.*swell);
      float ripple=sin(q.x*4.+q.y*.45+time*.82+swell);
      vec3 ray=normalize(p-cameraPosition);
      vec3 ref=reflect(ray,normalize(vec3(.036*ripple,1.,.049*a)));
      vec3 c=mix(vec3(.016,.043,.082),vec3(.22,.3,.42),pow(1.-abs(ref.y),3.));
      c*=.82+.13*swell+.09*a;
      float shore=smoothstep(.0,.12,ref.y+.017*ripple);
      c=mix(vec3(.074,.065,.077),c,shore);
      float path=exp(-.68*abs(abs(q.x)-9.-.62*a));
      float lamp=exp(-abs(mod(q.y-1.7+2.*a,8.)-4.)*.52);
      c+=vec3(1.35,.61,.18)*path*lamp*(.64+.28*ripple);
      c+=vec3(.44,.31,.21)*exp(-abs(q.x+19.+swell*2.)*.15)*smoothstep(.94,1.36,a);
      gl_FragColor=vec4(c,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`});
  s.item(new T.PlaneGeometry(420,55).rotateX(-Math.PI/2),river,0,-1.42,0);
  s.canWalk=(x,z)=>Math.abs(z)>=bank||Math.abs(x)<8.8;
  for(let i=-13;i<=13;i++){
    for(let j=-4;j<=4;j++)box(j*2,-.28,i*2,1.995,.56,1.99,i%2?0xb7afa4:0xc6bbab,mats.stone);
    if(i%3===0)box(0,-1.3,i*2,19,1.7,1.2,0x807569,mats.stone);
  }
  for(const side of [-1,1]){
    box(0,-1,side*27.4,256,1.98,.8,0x948576,mats.stone);
    for(let k=-13;k<=13;k++){
      box(side*9,.54,k*2,.3,1.3,.3,0xd0c4ab,mats.stone);
      if(k%4===0)lantern(side*9,k*2,1.19);
    }
    for(const h of [.4,.95])box(side*9,h,0,.23,.15,53,0x9e3922);
    for(const z of [-105,-81,-55,-36,39,61,91,119,148,176]){
      town.wall(side*67,z,23,Math.PI/2);
      town.shop(side*77,z,18,7,-side*Math.PI/2,Math.abs(z)%5);
      if(Math.abs(z)>60)town.wall(side*101,z,24,Math.PI/2);
    }
    for(const z of [-75,71,161])town.tower(side*67,z);
    for(const z of [-68,-40,43,103,151]){
      const x=side*51;
      goods.cart(x,z,side*.27);solid(x,z,3,5,2.7);
      goods.pile(x+side*5,z-3);solid(x+side*5,z-3,3.4,3,1.6);
    }
    for(let z=-109;z<184;z+=11){
      if(Math.abs(z)<33)continue;
      const x=side*(19+3*rng());
      trees.push([x,z,7+rng()*5]);solid(x,z,.55,.55,5);
      if(z%2===0)trees.push([side*63,z,9+rng()*6]);
      const u=side*14;
      if(z%2!==0){
        const post=side*9;
        box(post,.31,z,1.06,.62,1.06,0xa09683,mats.stone);
        box(post,1.58,z,.22,2.1,.22,0x6b261c);
        lantern(post,z,2.51);solid(post,z,1,1,3.8);
        goods.pile(side*32,z+4);solid(side*32,z+4,3.4,3,1.6);
      }
      if(Math.abs(z)<80||z%2===0){
        rod([u,0,z],[u,5.5,z],.095);solid(u,z,.18,.18,5);
        rod([u-side*.2,5.2,z],[u+side*1.75,5.2,z],.052);
        box(u+side*.8,3.69,z,1.45,2.88,.055,z<0?0x262e46:0xb1361f,mats.cloth);
        for(const y of [2.48,4.86])box(u+side*.8,y,z,1.46,.1,.07,0xf6ca76);
        box(u+side*.8,3.7,z,.66,.66,.07,0xdeab65,mats.cloth,0,0,.785);
      }
    }
    // Moored freighters along the south quay.
    for(const x of [28,49,73]){
      const u=x*side;
      box(u,-.88,22,13,1.12,3.6,0x58392a);
      for(const d of [-1,1]){
        box(u+d*7,-.42,22,2,.55,3.45,0x60402d,mats.wood,0,0,d*.37);
        box(u,-.21,22+d*1.75,13.4,.46,.13,0x754125);
      }
      box(u,.62,22,6,1.82,3,0xbda17b,mats.cloth);
      box(u,1.6,22,6.6,.23,3.65,0x75452b);
      lantern(u-5,22,-.22);
      rod([u+4,0,22],[u+4,7,22],.11);
      rod([u+4,7,22],[u-6,0,22],.036);
    }
  }
  foliage(root,mats,trees,s.wind);
  town.finish();goods.finish();
  for(const [z,size] of [[201,1.9],[-134,2.45]]){
    const gate=createArchitecture(T,root,mats);
    gate.gate(0,0);
    for(const d of [-1,1]){
      gate.tower(d*16,0);
      gate.wall(d*38,0,34);
      gate.wall(d*9,0,3);
      if(z<0)gate.tower(d*28,7);
    }
    const group=gate.finish();group.position.z=z;group.scale.setScalar(size);
  }
  const hall=createArchitecture(T,root,mats);
  hall.tower(0,0);
  const palace=hall.finish();palace.scale.set(5.4,3.7,3);palace.position.z=-182;
  haze(s,'daming',s.small);
  s.ticks.push(swifts(root,s.wind,0,18,4,1.7),swifts(root,s.wind,4,15,120,1.12));
}
