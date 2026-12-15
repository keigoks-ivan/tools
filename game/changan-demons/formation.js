import * as T from 'three';
import { armyLimit } from './thousand.js';
import { X, Z } from './director.js';
import { brocade } from './festival.js';
import { sculpt, BLACK, RED, GILT, gold, ink } from './sculpt.js';

// Only the front ranks need a full skeleton. The remaining actors share
// geometry and advance at their simulation positions, including hit reactions.
function uniform(fox){
  const g=sculpt(['root']),b='root',tile=fox?RED:BLACK;
  const robe=(y,h,top,bottom,color,pattern)=>{
    g.add(new T.CylinderGeometry(top,bottom,h,9,1,true).scale(1,1,.76).translate(0,y,0),b,color,pattern);
  };
  robe(.714,.902,.204,.408,0xffffff,tile);
  robe(.306,.055,.391,.405,gold,GILT);
  robe(1.276,.491,.303,.185,0xffffff,tile);
  robe(1.074,.127,.23,.215,gold,GILT);
  g.oval(b,ink,0,1.675,0,.218,.269,.202);
  g.oval(b,fox?0xffeed4:0x9d6640,0,1.64,.13,.167,.188,.132);
  for(const s of [-1,1]){
    g.tube(b,ink,[[s*.125,.67,0,.088],[s*.15,.043,.036,.09]],0,5,2);
    g.tube(b,0xffffff,[[s*.237,1.409,0,.136],[s*.362,1.191,0,.137],[s*.417,.941,.21,.165]],tile,6,3);
    g.oval(b,fox?0xf9dfce:0x514548,s*.27,1.426,0,.211,.15,.22);
    g.oval(b,gold,s*.282,1.38,0,.214,.043,.218,0,0,GILT);
    g.oval(b,0xff3710,s*.077,1.69,.249,.045,.019,.019,-s*.24,0,GILT);
    g.tube(b,fox?0xf9efce:gold,[[s*.129,1.812,.036,.079],[s*.216,1.941,0,.052],
      [s*.233,2.079,-.073,.003]],fox?0:GILT,5,3);
    if(fox)g.tube(b,0xffe0be,[[0,.75,-.13,.08],[s*.31,1.02,-.375,.13],[s*.48,1.48,-.38,.004]],0,6,5);
  }
  return g.finish();
}

export function formation(root,assets,small){
  const group=new T.Group(),dummy=new T.Object3D();
  root.add(group);
  const batch=(geo,mat)=>{
    const mesh=new T.InstancedMesh(geo,mat,armyLimit);
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    mesh.frustumCulled=false;group.add(mesh);return mesh;
  };
  const cloth=assets.material.clone();
  cloth.customProgramCacheKey=()=> 'marching-ranks';
  cloth.onBeforeCompile=s=>{
    assets.material.onBeforeCompile(s);
    s.vertexShader=s.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      float pace=wind*11.+float(gl_InstanceID)*2.41;
      float side=sign(position.x);
      transformed.z+=side*(sin(pace)*.275*(1.-smoothstep(.08,.85,position.y))
        -sin(pace)*.178*smoothstep(.30,.42,abs(position.x)));
      transformed.y+=.082*abs(cos(pace));
      transformed.z+=.061*position.y;
    `);
  };
  const foot=batch(uniform(false),cloth),scouts=batch(uniform(true),cloth);
  const mast=batch(new T.CylinderGeometry(.022,.039,3.93,6).translate(0,1.965,0),new T.MeshStandardMaterial({color:0xaf8045}));
  const c=document.createElement('canvas');
  c.width=128;c.height=256;
  brocade(c.getContext('2d'),128,256,'令');
  const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;
  const banner=new T.MeshBasicMaterial({map:tex,side:T.DoubleSide});
  banner.onBeforeCompile=s=>{
    s.uniforms.wind=assets.time;
    s.vertexShader='uniform float wind;\n'+s.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      transformed.z+=uv.x*.24*sin(wind*6.-uv.x*5.+uv.y+float(gl_InstanceID));
      transformed.y-=uv.x*.13;
    `);
  };
  const flags=batch(new T.PlaneGeometry(.83,1.84,9,4).translate(.415,2.94,0),banner);
  const all=[foot,scouts,mast,flags];
  const plain=e=>(e.role==='grunt'||e.role==='runner')&&!e.label&&!e.guise&&!e.truth&&!e.fixed&&!e.intangible&&!e.prop&&!e.hidden&&e.ai!=='external';
  function update(a,units,loose,clear){
    for(const m of all)m.count=0;
    const h=a.hero,near=new Set(),close=[];
    for(const e of a.enemies){
      const d=Math.hypot(h.x-e.x,h.y-e.y)/60;
      if(!plain(e)||a.locked===e)near.add(e.id);
      else if(d<12)close.push({e,score:d-(units.has(e.id)?2:0)});
    }
    close.sort((l,r)=>l.score-r.score);
    for(const {e} of close.slice(0,small?14:a.area.rush?32:36))near.add(e.id);
    for(const b of loose){
      const m=b.role==='runner'?scouts:foot;
      if(m.count===armyLimit||!clear(b))continue;
      dummy.position.set(b.x,b.y,b.z);
      dummy.rotation.set(b.tilt,b.yaw,0,'YXZ');
      dummy.scale.setScalar(.97);
      dummy.updateMatrix();m.setMatrixAt(m.count++,dummy.matrix);
    }
    dummy.rotation.order='XYZ';
    for(const e of a.enemies){
      if(e.prop||e.hidden)continue;
      const x=X(e.x),z=Z(e.y);
      const m=e.role==='runner'?scouts:foot;
      dummy.position.set(x,e.ground+(e.lift||0),z);
      if(!near.has(e.id)&&m.count<armyLimit&&clear(dummy.position)){
        dummy.rotation.set(0,Math.PI/2-e.facing,e.action==='hit'?.29:0);
        dummy.scale.setScalar(.94+(e.id%7)*.017);
        dummy.updateMatrix();m.setMatrixAt(m.count++,dummy.matrix);
      }
      if(e.standard&&Math.hypot(h.x-e.x,h.y-e.y)>520){
        dummy.position.set(x+.31,e.ground,z);
        dummy.rotation.set(.03,.25*Math.sin(e.id),-.072);
        dummy.scale.setScalar(1);dummy.updateMatrix();
        for(const m of [mast,flags])m.setMatrixAt(m.count++,dummy.matrix);
      }
    }
    for(const m of all){m.visible=m.count>0;m.instanceMatrix.needsUpdate=true}
    return near;
  }
  return update;
}
