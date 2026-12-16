import { decorate } from './district-art.js';
import { setBuilder } from '../changan/river-scene.js';
import { atmosphere, pigments } from './atmosphere.js';
import { watch } from './watch.js';
import * as T from 'three';
import { buildSite } from '../changan/city-world.js';
import { createEnvironment, surfaces } from '../changan/environment.js';
import { district } from '../changan/district.js';
import { slide, pathClear, climbTarget, roofBelow } from '../changan/traversal.js';

let materials, market;
export function atlas(){
  T.DefaultLoadingManager.setURLModifier(url=>url.startsWith('./assets/')?'../changan/'+url.slice(2):url);
  return materials??=surfaces().then(pigments);
}

function west(mats,renderer,small){
  const scene=new T.Scene(), world=district(scene,mats);
  const light=createEnvironment(scene,renderer,mats,world.trees,small);
  const marketArt=setBuilder(mats);
  scene.add(marketArt.root);
  Object.assign(marketArt,{scene,wind:world.wind,small});
  decorate(marketArt,'market');
  marketArt.finish();
  const state={steps:0,running:false,clock:0};
  return {scene,bounds:[-54,54,-54,54],floor:()=>0,
    pass:(x,z)=>pathClear(world,{x,z,y:0},{x,z,y:0},.34),
    visible:(a,b)=>pathClear(world,a,b,.06),
    move:(p,dx,dz)=>slide(world,p,dx,dz),
    climb:(p,x,z)=>climbTarget(world,p,x,z),
    roof:(x,z,y)=>roofBelow(world,x,z,y),
    update(t,r,p){
      world.wind.value=t;state.clock=t;light(p,t,state);
      for(const tick of marketArt.ticks)tick(t,r,p);
    },
    dispose(){}};
}
export async function scenery(region,renderer,small){
  const mats=await atlas(),id=region.defense?'daming':region.id;
  let world;
  if(region.id==='market')world=market??=west(mats,renderer,small);
  else{
    const site=id==='dunhuang'?await (await import('./dun-city.js')).grottoes():id==='liangzhou'?await (await import('./liang-city.js')).oasis():id==='taiyuan'?(await import('./jin-city.js')).site:region.capital?await (await import('./east-city.js')).easternCapital():region.land?(await import('./frontier.js')).frontier(region):(await import('../changan/'+id+'.js')).site;
    let stage;
    world=buildSite({...site,build(s){
      stage=s;site.build(s);
      if(region.defense)watch(s,region.flags);
      if(!region.land)decorate(s,region.id);
    }},mats,small);
    world.bounds=site.bounds;
    const cameraBlocks=stage.blocks.slice();
    if(id==='pingkang')cameraBlocks.push({x:0,z:15.27,hx:15,hz:.13,height:4.5});
    world.visible=(a,b)=>pathClear({blocks:cameraBlocks},a,b,id==='qujiang'?.24:.06);
  }
  if(world.cycle)return world;
  atmosphere(world,mats,region.id);
  if(world!==market){
    const dispose=world.dispose;
    world.dispose=()=>{world.scene.userData.lamplight?.dispose();dispose()};
  }
  return world;
}
