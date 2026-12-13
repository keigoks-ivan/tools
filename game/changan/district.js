import * as T from 'three';
import { displaySilk } from './brocade.js';
import { storyDetails } from './details.js';
import { createMarket } from './market.js';
import { createArchitecture } from './architecture.js';
import { paint, instances, random } from './environment.js';

// A small, compressed section of the market. A single layout drives the mesh,
// the overhead map and the collision and climbing surfaces.
export function district(scene,mats) {
  const buildings=createArchitecture(T,scene,mats), market=createMarket(T,scene,mats);
  const blocks=[],cover=[],shops=[],trees=[],beams=[],hangings=[];
  const turn=Math.PI/2,wind={value:0};
  function rect(x,z,w,d,angle,kind,height){
    const across=Math.abs(Math.sin(angle))>.5;
    const shape={x,z,hx:(across?d:w)/2,hz:(across?w:d)/2,kind,height};
    blocks.push(shape);
    return shape;
  }
  function roof(x,z,w,d,a,type,top){
    const c=Math.round(Math.cos(a)),s=Math.round(Math.sin(a));
    const r=rect(x,z,w,d,a,type,3.4);
    r.roof=(X,Z)=>{
      const u=(X-x)*c-(Z-z)*s,v=(X-x)*s+(Z-z)*c;
      const tiles=top.roofY(u,v);
      if(type!=='shop'||Math.abs(v)>.74)return tiles;
      // architecture.roof caps the ridge with a 414 mm wide tile. Blend in
      // the step up over one boot length so it is traversable at low FPS.
      const crest=top.roofY(u,0)+.218;
      return Math.max(tiles,crest-Math.max(0,Math.abs(v)-.207)*1.24);
    };
    r.eaveX=s?top.halfD:top.halfW;
    r.eaveZ=s?top.halfW:top.halfD;
    cover.push(r);
    return r;
  }
  const flags=['帛','陶','香','果','餅','酒','穀','染'].map((letter,i)=>{
    const tex=paint(256,640,c=>{
      const rng=random(762+i);
      c.scale(2,2);
      c.fillStyle=['#722624','#d0b072','#253f43','#884128','#a5612e','#853328','#cdb885','#2c4558'][i];
      c.fillRect(0,0,128,320);
      for(let j=0;j<320;j++){
        c.fillStyle=j%2?'#2009031c':'#ffeec214';c.fillRect(0,j,128,.57);
      }
      for(let j=0;j<2300;j++){
        c.fillStyle=j%3?'#3e20112e':'#efcbac36';
        c.fillRect(128*rng(),320*rng(),.96*rng(),3*rng());
      }
      c.strokeStyle=c.fillStyle=(i===6||i===1)?'#35231c':'#f9e1a7';
      c.lineWidth=2;c.strokeRect(7,7,114,306); c.strokeRect(11,11,106,298);
      c.font='97px Clerk, "Kaiti TC",serif';c.textAlign='center';c.textBaseline='middle';
      c.save();c.translate(64,156);c.rotate((i%3-1)*.037);c.scale(.95,1.12);
      c.lineWidth=2.3;c.lineJoin='round';c.strokeText(letter,0,0);c.fillText(letter,0,0);c.restore();
      for(const y of [49,262]){
        c.save();c.translate(64,y);
        c.beginPath();c.arc(0,0,24,0,Math.PI*2);c.stroke();
        for(let n=0;n<24;n++){
          c.beginPath();c.arc(0,28,1.62,0,Math.PI*2);c.fill();
          if(n%3===0){
            c.beginPath();c.moveTo(0,3);c.quadraticCurveTo(-7,12,0,21);
            c.quadraticCurveTo(7,12,0,3);c.fill();
          }
          c.rotate(Math.PI/12);
        }
        c.restore();
      }
    });
    tex.anisotropy=4;
    return new T.MeshStandardMaterial({map:tex,roughness:.8,side:T.DoubleSide});
  });
  function shop(x,z,a,kind,wares=true){
    const w=9.04,d=7.8,s=Math.sin(a),c=Math.cos(a),k=shops.length;
    const at=(right,front)=>[x+right*c+front*s,z-right*s+front*c];
    const variant=(k*5+kind)%8;
    const building=roof(x,z,w,d,a,'shop',buildings.shop(x,z,w,d,a,variant));
    building.frontX=Math.round(s);building.frontZ=Math.round(c);building.variant=variant;
    shops.push(building);
    if(!wares)return;
    if(kind===0||kind===7){
      for(const j of [-1,1]){
        hangings.push([...at(j*2.17,4.07),a,Number((kind===0)===(j>0))]);
        const [bx,bz]=at(j*2.17,4.051);
        beams.push([bx,2.949,bz,1.12,.064,.065,0xd69d52,a]);
      }
    }
    const [sx,sz]=at(.1,4.93);
    market.stall(sx,sz,a,kind);
    rect(sx,sz,3.02,1.58,a,'stall',1.62);
    const [px,pz]=at(3.07,5.32);
    const textile=new T.PlaneGeometry(.63,1.52,6,16),v=textile.attributes.position;
    for(let j=0;j<v.count;j++){
      const y=v.getY(j),u=v.getX(j);
      v.setZ(j,.065*Math.sin(y*6+u*2)+.018*Math.sin(u*18+y));
      v.setX(j,u+.076*(.76-y));
    }
    textile.computeVertexNormals();
    const flag=new T.Mesh(textile,flags[kind]);
    const banner=flags[kind].clone();
    banner.onBeforeCompile=shader=>{
      shader.uniforms.wind=wind;
      shader.vertexShader='uniform float wind;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
        #include <begin_vertex>
        float f = .76 - position.y;
        float wave = wind * 2.1 + modelMatrix[3].x + modelMatrix[3].z + position.x;
        transformed.z += f * (.051 * sin(3.7 * f - wave) + .033 * cos(1.28 * wave));
        transformed.x += f * .026 * sin(wave + f);`);
      shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',
        'diffuseColor *= texture2D(map, vec2(gl_FrontFacing ? vMapUv.x : 1. - vMapUv.x, vMapUv.y));');
    };
    flag.material=banner;
    flag.position.set(px,2.75,pz);flag.rotation.y=a+1.23;
    flag.castShadow=true;flag.receiveShadow=true;scene.add(flag);
    const [bx,bz]=at(2.93,4.69);
    for(const d of [-1,1]){
      const u=px+.27*d*Math.cos(a+1.23),v=pz-.27*d*Math.sin(a+1.23);
      beams.push([u,3.518,v,.033,.214,.032,0xe9c597,a]);
      beams.push([u,3.621,v,.069,.047,.069,0xb47a3a,a]);
    }
    beams.push([bx,3.53,bz,.05,.052,2.25,0xead1ad,a+.19]);
  }
  function wall(x,z,w,a=0){roof(x,z,w,.52,a,'wall',buildings.wall(x,z,w,a));}
  function gate(x,z,a){
    const g=roof(x,z,16,7,a,'gate',buildings.gate(x,z,a));
    g.passage=Math.abs(Math.cos(a))>.5?'x':'z';
  }
  // The frontage spans about 16 m. The two drain centre lines are 15 m apart.
  for(const s of [-1,1])for(const t of [-1,1]){
    const k=(s>0?2:0)+(t>0?1:0);
    for(let j=0;j<4;j++){
      const type=[[4,1,0,7],[2,0,6,3],[7,6,5,0],[5,4,3,1]][k][j];
      shop(13.8*s,(14.5+10*j)*t,-s*turn,type,j!==3);
    }
    for(let j=0;j<3;j++)shop((24.5+10*j)*s,13.8*t,t<0?0:Math.PI,(k+j*3)%8,j!==2);
    // Walled work yards behind the storefronts.
    wall(40*s,50.8*t,24);
    wall(51.2*s,37*t,26,turn);
    wall(31*s,22.6*t,12);
    wall(23*s,35*t,15,turn);
    if(k===0)roof(-36,-33,12,10,0,'tower',buildings.tower(-36,-33,0));
    else {
      shop(34.5*s,43*t,t<0?0:Math.PI,3,false);
      shop(43*s,29.5*t,s<0?turn:-turn,7,false);
    }
    for(const [x,z] of [[19,32],[26,41],[44,20],[34,19]]){
      market.pile(s*x,t*z,0);rect(s*x,t*z,1.7,1.4,0,'pile',1.06);
    }
    for(const [x,z,h] of [[9.4,9.5,7.2],[20,44,8.6],[48,29,7],[26,26,8.3],[50,7,9],[7,51,7.8],[44,47,11]]){
      trees.push([x*s,z*t,h]);rect(x*s,z*t,.48,.48,0,'tree',5);
    }
  }
  gate(0,-52,0);gate(52,0,-turn);
  for(const s of [-1,1]){wall(17*s,-52,18);wall(52,17*s,18,turn);}
  for(const [x,z,a] of [[-5.1,-19,.06],[4.95,17,-.04],[28,-5,turn],[-35,4.8,turn],[31,33,0]]){
    market.cart(x,z,a);rect(x,z,2,4.6,a,'cart',1.62);
  }
  for(const [x,z] of [[21,-29],[-28,31]]){
    market.well(x,z);rect(x,z,2.35,2.35,0,'well',1.8);
  }
  instances(scene,new T.BoxGeometry(),mats.wood,beams);
  buildings.finish();market.finish();
  displaySilk(scene,wind,hangings);
  const ledger=storyDetails(scene,mats,wind);
  return {blocks,cover,trees,wind,ledger};
}
