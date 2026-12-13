import * as T from 'three';
import { setBuilder } from './river-scene.js';
import { skyRing } from './environment.js';
import { clamp } from './traversal.js';

export function buildSite(site,mats,small){
  const scene=new T.Scene(),s=setBuilder(mats);
  const lighting={fog:0xdcccb9,density:.0068,sun:0xffe1be,power:3.1,hemisphere:0xb0cfff,
    earth:0xd2a780,ambient:1.65,sky:0xffffff,angle:[-49,43,24],...site.sky};
  const sky=skyRing(scene,mats);
  sky.material.color.setHex(lighting.sky);
  scene.background=new T.Color(lighting.fog);
  scene.fog=new T.FogExp2(lighting.fog,lighting.density);
  const sun=new T.DirectionalLight(lighting.sun,lighting.power);
  const ambient=new T.HemisphereLight(lighting.hemisphere,lighting.earth,lighting.ambient);
  sun.castShadow=true;
  sun.shadow.mapSize.setScalar(small?1024:2048);
  const radius=small?23:34;
  const offset=new T.Vector3(...lighting.angle);
  Object.assign(sun.shadow.camera,{left:-radius,right:radius,top:radius,bottom:-radius,near:.25,far:offset.length()+66});
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.bias=-.00024;sun.shadow.normalBias=.025;
  scene.add(sun,sun.target,ambient,s.root);
  Object.assign(s,{scene,sun,ambient,sky,small,wind:{value:0}});
  site.build(s);
  s.finish();
  const [west,east,north,south]=site.bounds;
  const floor=s.height||(()=>0);
  function pass(x,z){
    return (!s.canWalk||s.canWalk(x,z))&&!s.blocks.some(b=>
      Math.abs(x-b.x)<b.hx+.26&&Math.abs(z-b.z)<b.hz+.26&&b.height>floor(x,z)+.15);
  }
  function move(p,dx,dz){
    const steps=Math.max(1,Math.ceil(Math.hypot(dx,dz)/.135));
    for(let i=0;i<steps;i++){
      const x=clamp(p.x+dx/steps,west,east),z=clamp(p.z+dz/steps,north,south);
      if(dx&&pass(x,p.z))p.x=x;
      if(dz&&pass(p.x,z))p.z=z;
    }
    p.y=floor(p.x,p.z);
  }
  function update(t,r,p){
    s.wind.value=t;
    sky.position.x=p.x;sky.position.z=p.z;
    sun.target.position.set(p.x,p.y||0,p.z);sun.position.copy(sun.target.position).add(offset);
    for(const tick of s.ticks)tick(t,r,p);
  }
  // Site meshes are disposable. Keep the market's atlas and shared materials alive.
  const shared=new Set(Object.values(mats));
  for(const m of Object.values(mats))if(m.isMaterial)for(const v of Object.values(m))if(v?.isTexture)shared.add(v);
  function dispose(){
    const owned=new Set();
    scene.traverse(o=>{
      if(o.geometry&&!o.isSprite)owned.add(o.geometry);
      if(o.shadow)owned.add(o.shadow);
      if(o.isInstancedMesh)owned.add(o);
      for(const m of [o.material].flat()){
        if(!m||shared.has(m))continue;
        owned.add(m);
        for(const v of Object.values(m))if(v?.isTexture&&!shared.has(v))owned.add(v);
      }
    });
    for(const obj of owned)obj.dispose();
  }
  return {scene,update,move,pass,floor,dispose};
}
