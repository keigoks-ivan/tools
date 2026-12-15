import * as T from 'three';
import { foliage, swifts } from '../changan/environment.js';
import { haze } from './breeze.js';
import { silkCart } from './silk-art.js';

// Three fictional stretches of the post roads, sharing an open combat footprint.
export function frontier(region){
  const sand=region.land==='sand',pass=region.land==='pass';
  const sky=sand?{fog:0xf0b176,sun:0xffbb76,angle:[-52,20,36]}:
    pass?{fog:0xa9c2d4,hemisphere:0xa5cded,sun:0xffead4,angle:[33,27,-57]}:
    {fog:0xe0e1c8,angle:[-36,35,45]};
  return {bounds:[-15,15,-21,21],sky:{...sky,density:.013},build(s){
    const {rng,mats,box,rod,oval}=s;
    if(region.quest){
      const cart=s.group(0,0,0);
      cart.rotation.y=.5;
      silkCart(s,cart);
      s.solid(0,0,1.9,2.3,1.5,'cart');
    }
    const g=new T.PlaneGeometry(300,300,240,240).rotateX(-Math.PI/2);
    const pos=g.attributes.position,colors=[],color=new T.Color();
    for(let i=0;i<pos.count;i++){
      const x=pos.getX(i),z=pos.getZ(i);
      const side=Math.max(0,Math.abs(x)-16),end=Math.max(0,Math.abs(z)-23);
      const d=Math.hypot(side,end),a=Math.atan2(x,z);
      const ridge=Math.sin(a*11+d*.09)*.21+Math.sin(a*5-d*.045)*.25+Math.cos(2*a)*.12;
      const h=d*(sand?.13:pass?.56:.28)*(.82+ridge)+Math.min(1,d/9)*rng()*(sand?.5:3.5);
      pos.setY(i,h);
      const bank=T.MathUtils.smoothstep(Math.abs(x-1.3*Math.sin(z*.17))+rng()*3,6,17);
      color.setHex(sand?0xf3cd9a:0xdec4a6).lerp(new T.Color(sand?0xc07d51:pass?0x686758:0x768853),bank);
      color.multiplyScalar(.86+.18*rng()+h*.007);
      colors.push(color.r,color.g,color.b);
    }
    g.setAttribute('color',new T.Float32BufferAttribute(colors,3));g.computeVertexNormals();
    const earth=mats.dust.clone();
    earth.map=earth.bumpMap=mats.dust.map.clone();earth.map.repeat.set(72,72);
    earth.vertexColors=true;
    s.item(g,earth,0,0,0);
    const trees=[];
    for(const sign of [-1,1]){
      for(let i=0;i<24;i++){
        const z=i*2-23,x=sign*(16.7+rng()*3.4);
        if(!sand&&i%2===0)trees.push([x,z,5+rng()*7]);
        const r=.35+rng()*(pass?3:1);
        oval(x,r*.21,z,r*1.45,r,r*1.2,sand?0xa87552:0x635e53,mats.stone);
      }
      for(let i=0;i<320;i++){
        const x=sign*(10+rng()*7),z=rng()*44-22;
        for(let j=0;j<4;j++)rod([x,0,z],[x+rng()*.46-.23,.1+rng()*.38,z+rng()*.25],.017,sand?0xcda053:0x808042);
      }
      // Timber trestles, a tiled relay gate and pairs of pennants along the verge.
      const z=sign*24;
      for(const side of [-1,1]){
        const x=side*4;
        box(x,2.5,z,.49,5,.49,0x8b3923);
        box(x,4.8,z,2,.3,2.4,0x754334);
        for(let i=-1;i<=1;i++)box(x+i*.51,5.08,z,.21,.48,2.9,0x74492c);
        for(let j=0;j<4;j++){
          const u=side*15.6,v=j*11-16;
          rod([u,0,v],[u,4.9,v],.067);
          rod([u,4.4,v],[u,4.4,v+1.18],.048);
          box(u,3.12,v+.63,.045,2.48,1,sand?0x85301a:0x98402b);
          for(const h of [2.1,4.13])box(u,h,v+.63,.053,.074,1,0xeac788);
        }
      }
      box(0,4.49,z,10,.44,.55,0x993c25);
      for(const d of [-1,1])box(0,5.56,z+d*1.12,12,.26,2.53,0x423d3e,mats.stone,0,d*.36);
      box(0,6.08,z,12.4,.32,.31,0x47404a,mats.stone);
    }
    if(trees.length)foliage(s.root,mats,trees,s.wind);
    s.ticks.push(swifts(s.root,s.wind,0,12,-13));
    haze(s,region.id,s.small);
  }};
}
