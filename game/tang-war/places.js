import * as T from 'three';
import { createLand, level } from './land.js';

// Streets borrowed whole from our older Tang game. region is what its builder asks for; dz slides
// the street so that our field lies on the part we want; w is how far out the player may walk.
const streets={
  changan:{region:()=>import('../changan-demons/regions.js').then(m=>m.regions.find(r=>r.id==='daming')),dz:0,sky:'ember'},
  luoyang:{region:()=>import('../changan-demons/luoyang.js').then(m=>m.capital),dz:125,sky:'leaf'},
  taiyuan:{region:()=>import('../changan-demons/taiyuan.js').then(m=>m.jin),dz:58,sky:'ember'},
  liangzhou:{region:()=>import('../changan-demons/liangzhou.js').then(m=>m.liang),dz:-18,sky:'leaf'}
};
// The older builders name their pictures as if the page stood in their own folder.
const home=new URL('../changan-demons/',import.meta.url).href;
const near=u=>/^(\.\/)?\w[\w/-]*\.(jpg|png|webp)$/.test(u)?home+u.replace('./',''):u,M=T.DefaultLoadingManager,set=M.setURLModifier.bind(M);
M.setURLModifier=f=>{set(u=>near(f?f(u):u));return M};
const kept=new Map();
async function street(id,war,renderer,small){
  const way=streets[id],F=war.field;
  let p=kept.get(id);
  if(!p){
    const {scenery}=await import('../changan-demons/scenery.js'),world=await scenery(await way.region(),renderer,small),scene=world.scene;
    // Slide the whole street under our field, lights and all.
    const shift=new T.Group();shift.position.z=-way.dz;for(const c of [...scene.children])shift.add(c);scene.add(shift);
    const x=-F.w-5,z=F.n-6,w=Math.ceil(F.w*2+10),h=Math.ceil(F.s-F.n+12),data=new Uint8Array(w*h);
    for(let j=0;j<h;j++)for(let i=0;i<w;i++)if(!world.pass(x+i+.5,z+j+.5+way.dz))data[j*w+i]=1;
    kept.set(id,p={world,scene,shift,walls:{x,z,w,h,data}});
  }
  level();war.walls=p.walls;
  const state={dusk:.35,posts:[],time:0},at={x:0,y:0,z:0};let t=0;
  return {scene:p.scene,theme:{air:way.sky,haze:p.scene.fog?.color.getHex()},reserve:false,
    sees:(a,b)=>p.world.visible?p.world.visible({x:a.x,y:a.y,z:a.z+way.dz},{x:b.x,y:b.y,z:b.z+way.dz}):true,
    update(focus,camera,dt=.016){t+=dt;at.x=focus.x;at.z=focus.z+way.dz;p.world.update(t,state,at);p.world.cycle?.(t)},
    dispose(){}
  };
}
export async function createPlace(id,war,renderer,{quality=1,small=false}={}){
  return streets[id]?street(id,war,renderer,small):createLand(war,id,{quality});
}
