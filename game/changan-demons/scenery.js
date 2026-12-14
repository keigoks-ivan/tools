import { watch } from './watch.js';
import * as T from 'three';
import { buildSite } from '../changan/city-world.js';
import { createEnvironment, surfaces } from '../changan/environment.js';
import { district } from '../changan/district.js';
import { slide, pathClear, climbTarget, roofBelow } from '../changan/traversal.js';

let materials, market;
export function atlas(){
  T.DefaultLoadingManager.setURLModifier(url=>url.startsWith('./assets/')?'../changan/'+url.slice(2):url);
  return materials??=surfaces();
}

function west(mats,renderer,small){
  const scene=new T.Scene(), world=district(scene,mats);
  const light=createEnvironment(scene,renderer,mats,world.trees,small);
  const state={steps:0,running:false,clock:0};
  return {scene,bounds:[-54,54,-54,54],floor:()=>0,
    pass:(x,z)=>pathClear(world,{x,z,y:0},{x,z,y:0},.34),
    visible:(a,b)=>pathClear(world,a,b,.06),
    move:(p,dx,dz)=>slide(world,p,dx,dz),
    climb:(p,x,z)=>climbTarget(world,p,x,z),
    roof:(x,z,y)=>roofBelow(world,x,z,y),
    update(t,r,p){world.wind.value=t;state.clock=t;light(p,t,state)},
    dispose(){}};
}
export async function scenery(region,renderer,small){
  const mats=await atlas(),id=region.defense?'daming':region.id;
  let world;
  if(region.id==='market')world=market??=west(mats,renderer,small);
  else{
    const {site}=await import('../changan/'+id+'.js');
    let stage;
    world=buildSite({...site,build(s){stage=s;site.build(s);if(region.defense)watch(s,region.flags)}},mats,small);
    world.bounds=site.bounds;
    world.visible=(a,b)=>pathClear({blocks:stage.blocks},a,b,.06);
  }
  if(world.cycle)return world;
  const {scene}=world, sun=scene.children.find(o=>o.isDirectionalLight);
  const ambient=scene.children.find(o=>o.isHemisphereLight);
  const fog=scene.fog?.color.clone(), day=sun.color.clone(), power=sun.intensity;
  const sky=ambient.color.clone(), strength=ambient.intensity;
  const night=new T.Color(0x535069), cool=new T.Color(0x849dff), warm=new T.Color(0xff9873);
  const skyDome=scene.children.find(o=>o.material?.map===mats.sky);
  const original=skyDome?.material.color.clone();
  const indigo=new T.Color(0x494777);
  const nightStart=['pingkang','daming'].includes(id);
  world.cycle=t=>{
    const dusk=.5-.5*Math.cos(t*.027+(nightStart?Math.PI:1.48));
    if(skyDome)skyDome.material.color.copy(original).lerp(indigo,dusk);
    sun.color.copy(day).lerp(warm,.35+dusk*.65);
    sun.intensity=power*(1-.54*dusk);
    ambient.color.copy(sky).lerp(cool,dusk*.6);
    ambient.intensity=strength*(1-.35*dusk);
    if(fog)scene.fog.color.copy(fog).lerp(night,.08+.72*dusk);
  };
  return world;
}
