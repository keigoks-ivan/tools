// 紅圈留在軌道感應板上可提前放行，失去追兵時也能從控制櫃直接拉開。
import * as THREE from 'three';
import { Builder } from './kit.js';

export function createDiversion(root,mats,solid) {
  const yard=new THREE.Group();yard.name='第七機庫・外圍橫移車';root.add(yard);
  const trolley=new THREE.Group();yard.add(trolley);
  const panel=new THREE.Group();yard.add(panel);
  const stop=solid.add({x0:28.68,x1:30.89,y0:0,y1:2.86,z0:-13.41,z1:-7.1,mat:'metal',dead:true});
  // 車身保持在同一格，往上吊起後讓出人行通道。
  const cabinet=solid.add({x0:25.5,x1:26.5,y0:0,y1:1.52,z0:-12.14,z1:-11.82,mat:'metal',dead:true});
  const wheel=new THREE.Group();panel.add(wheel);
  const pad=new THREE.Mesh(new THREE.RingGeometry(1.75,1.86,32).rotateX(-Math.PI/2),
    new THREE.MeshBasicMaterial({color:0xffac4d,transparent:true,opacity:.86}));
  pad.position.set(26,.079,-10.25);yard.add(pad);
  let built=false,k=0;
  function build(){
    const rail=new Builder(mats,solid),load=new Builder(mats,solid);
    for(const x of [28.76,30.78]) {
      rail.deco('metal',x-.05,x+.05,.04,.068,-14.55,-6.65);
      rail.deco('painted',x-.14,x-.1,.036,.041,-14.55,-6.65,{tint:[1,.46,.06]});
    }
    for(let z=-14;z<-6;z+=.54)rail.deco('metal',28.46,31,.032,.045,z,z+.084);
    rail.deco('painted',25.5,26.5,0,1.52,-12.14,-11.82,{tint:[.22,.28,.32]});
    rail.deco('hazard',25.49,26.51,.24,.45,-12.16,-11.8);
    rail.deco('void',25.62,26.38,.89,1.4,-11.83,-11.78);
    rail.deco('lamp',25.69,26.31,1.29,1.35,-11.79,-11.77,{tint:[1.33,.24,.03]});
    for(const z of [-13.37,-7.03]){
      for(const x of [28.36,31.17])rail.deco('metal',x-.13,x+.13,.03,10.35,z-.08,z+.08);
      rail.deco('painted',28.15,31.37,9.6,10.53,z-.14,z+.14,{tint:[.89,.42,.065]});
      rail.deco('lamp',29.38,30.17,9.51,9.6,z-.11,z+.11);
      for(const x of [28.8,30.74])rail.deco('void',x-.035,x+.035,2.84,9.6,z-.032,z+.032);
    }
    rail.deco('metal',29.57,29.99,9.92,10.34,-13.43,-6.94);
    rail.build(panel);
    wheel.position.set(26,1.1,-11.7);
    const lever=new Builder(mats,solid);
    lever.deco('red',-.23,.23,.025,.089,0,.16);lever.deco('metal',-.04,.04,-.1,.1,0,.07);lever.build(wheel);
    load.deco('corr',-1.1,1.1,.27,2.84,-3,3,{tint:[.74,.39,.21]});
    load.deco('metal',-1.17,1.17,.08,.27,-3.08,3.08);
    for(const s of [-1,1]){
      const x=s*1.12;
      for(let z=-2.94;z<=3;z+=.32)load.deco('rust',x-.056,x+.056,.39,2.69,z,z+.072);
      for(const z of [-2.99,2.99])load.deco('metal',x-.074,x+.074,.2,2.89,z-.07,z+.07);
      for(const y of [.28,2.69])load.deco('hazard',x-.09,x+.09,y,y+.155,-3,3);
      load.deco('lamp',x-.1,x+.1,2.45,2.61,-2.94,-2.78,{tint:[1.7,.26,.035]});
    }
    load.build(trolley);
  }
  function place(progress){
    k=progress;
    trolley.position.set(29.78,k*k*5.2,-10.25);
    stop.y0=5.2*k*k;stop.y1=stop.y0+2.86;
    wheel.rotation.x=k*2.15;pad.visible=!k;
  }
  function reset(n,state,done){
    yard.visible=n===4;
    stop.dead=cabinet.dead=!yard.visible;
    if(yard.visible&&!built){build();built=true;}
    if(yard.visible)place(state.diverted||done.has('E0')?1:0);
  }
  function release(G,impact){
    const s=G.journeyState;
    if(s.diverted)return;
    s.diverted=impact?'shock':'manual';
    G.audio.door(pad.position);G.shake(.16);
    G.hud.note(impact?'感應板生效・獵犬失去目標':'強制起吊・走貨櫃下方','#9bf0dd');
  }
  return {reset,release,
    hit(G,p){
      if(!G.journeyState.diverted&&p.distanceToSquared(pad.position)<3.4*3.4)release(G,true);
    },
    tick(G,dt) {
      if(!yard.visible)return;
      pad.material.opacity=.75+.24*Math.sin(G.t*5);
      if(G.journeyState.diverted&&k<1)place(Math.min(1,k+dt*.78));
    },
    hide(){yard.visible=false;stop.dead=cabinet.dead=true;},
  };
}
