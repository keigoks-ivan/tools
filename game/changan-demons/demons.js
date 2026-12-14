import * as T from 'three';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { createRiggedOni } from '../3d-next/oni.js?v=20261213d';
import { sculpt, BLACK, RED, SILVER, GILT, gold, ink, thread, sample, tau } from './sculpt.js';
import { humanHead } from './heads.js';
import { guardian } from './guardian.js';

const {sin,cos,abs}=Math;
const cache=new Map();
const white=0xffffff;

export function lineage(enemy,area){
  if(enemy.role==='elite'||enemy.secret)return 'lion';
  if(enemy.role==='runner')return 'fox';
  if(enemy.role!=='boss')return 'ghost';
  if(['market','daming'].includes(area.id))return 'ghost';
  if(['pingkang','qujiang'].includes(area.id))return 'fox';
  return 'lion';
}

function costume(template,fox,royal,variant){
  const key=[fox,royal,variant].join('/');
  if(cache.has(key))return cache.get(key);
  const g=sculpt(template.skeleton.bones.map(b=>b.name.replace('mixamorig','')));
  const {patch,tube,oval}=g;
  const pale=fox&&variant===1;
  const river=pale&&royal;
  const cloth=river?SILVER:fox?RED:BLACK,trim=fox?gold:0x93754f;
  const color=river?0x429fc1:fox?white:[0xf6eade,0xcaccff,0xefb598][variant];
  const skin=fox?0xd09f87:0x8e6853;
  const mantle=pale?0x9eaec8:fox?0xfcdec8:0x251f25;
  const torso=['Spine2','Hips'];
  humanHead(g,fox,royal);
  tube('Neck',skin,[[0,1.567,.008,.088],[0,1.643,.081,.059],[0,1.755,.111,.061]],0,12,6);
  function gown(bone,rows,c,tile,pleat,hem){
    patch(bone,c,tile,royal?48:32,(rows.length-1)*2,(u,v)=>{
      const [y,w,d,z]=sample(rows,v),a=(u-.5)*tau;
      const f=1+pleat*(.55+v)*sin(a*14+v*.63)+.018*sin(a*29);
      const fall=hem*v**4;
      const tip=fox?.039*sin(4*a):.062*sin(a*21)+.053*sin(9*a);
      const sweep=1+fall*.16;
      return [sin(a)*w*f*sweep,y+tip*fall,z+cos(a)*d*f,u,1-v,fall*.85,1+.15*sin(14*a),Array.isArray(bone)?v:0];
    });
  }
  gown(torso,[[1.659,.069,.065,.036],[1.612,.219,.118,.003],[1.502,.207,.149,.006],
    [1.35,.162,.142,-.023],[1.13,.169,.15,-.027]],color,cloth,.024,0);
  const waist=fox?1.361:1.163;
  gown('Hips',[[waist,.174,.158,-.02],[1.069,.222,.214,-.02],[.873,.286,.282,-.01],
    [.666,.328,.324,.041],[.508,.352,.34,.025],[fox?.193:.273,.362,.393,-.053]],color,cloth,.063,1);
  for(const s of [-1,1]){
    const side=s>0?'Left':'Right',arm=side+'Arm',low=side+'ForeArm',hand=side+'Hand';
    tube(side+'Leg',ink,[[.117*s,.436,.006,.064],[.12*s,.236,-.151,.061]],0,8,5);
    tube(side+'Foot',0x211a17,[[.12*s,.319,-.14,.064],[.121*s,.123,-.057,.079],[.125*s,.058,.097,.062],[.125*s,.093,.204,.012]],0,8,7);
    // Tapered cross-over lapels, trailing overskirt and deep sleeve cuffs.
    tube('Spine2',fox?0xc78e5d:0x563425,[[s*.061,1.656,.087,.008],[s*.046,1.582,.159,.011],
      [-s*.042,1.414,.142,.012]],0,6,8);
    patch(torso,mantle,fox?SILVER:BLACK,8,14,(u,v)=>{
      const a=.37+.54*v+u*2.29;
      const w=.172+.072*sin(Math.PI*v);
      return [s*w*sin(a),1.627-v*(fox?.278:.447),-.009+(.157+.017*sin(u*14))*cos(a),u,1-v,0,1,v];
    });
    patch('Hips',river?0x68c0da:fox?0xf2d3ad:color,cloth,10,12,(u,v)=>{
      const a=.26+v*.56+u*2.03;
      return [s*(.184+.27*v)*sin(a),waist-.049-v*(.833+.057*sin(17*u)),.024-.086*v+(.21+.223*v+.03*sin(14*u))*cos(a),u,1-v,v*v];
    });
    patch(['Spine2',arm],river?0x92c6d5:color,cloth,16,8,(u,v)=>{
      const a=tau*u,r=(.068+.041*sin(v*3.14))*(fox?.87:1);
      return [s*(.089+v*.224),1.583+v*.081+r*sin(a),r*cos(a),u,v,0,1,v];
    });
    for(const fore of [false,true]){
      const start=fore?.49:.193,end=fore?.906:.608;
      patch(fore?low:arm,fox?(river?0x4085ac:pale?0x929ac1:0xffcaab):color,cloth,16,10,(u,v)=>{
        const a=tau*u;
        const f=(fore?.074+.056*v:.068+.018*sin(v*3.14))*(1+.09*sin(a*7+v));
        return [s*(start+(end-start)*v-.027*sin(a*3)*v),1.664+f*sin(a),-.01+f*cos(a),u,1-v];
      });
      if(fore)patch(low,trim,GILT,18,1,(u,v)=>{
        const a=tau*u,r=.131*(1+.09*sin(a*7+1));
        return [s*(end-.027*sin(a*3)-v*.009),1.664+r*sin(a),-.01+r*cos(a)];
      });
    }
    oval(hand,skin,.956*s,1.664,0,.077,.036,.052);
    for(let i=0;i<5;i++){
      const z=(i-2)*.021,l=(fox?1.093:1.128)-.014*abs(i-2);
      tube(hand,skin,[[s*.992,1.661,z,.011],[s*(l-.041),1.645,z*1.41,.009],[s*l,1.622,z*1.53,.004]],0,4,4);
    }
    if(fox||royal)patch('Spine2',river?0x55b8ea:fox?thread:0x282228,cloth,4,20,(u,v)=>{
      const w=(u-.5)*.15;
      return [s*(.182+.296*v+.164*sin(v*6)+w),1.631-v*1.02+.096*sin(8*v)+w,-.056-v*.72+w*sin(v*12),u,1-v,v*1.84];
    });
  }
  const band=fox?1.367:1.17;
  for(let i=-1;i<=1;i++){
    const y=band+i*.044;
    gown(fox?'Spine1':'Hips',[[y+.024,.194,.18,-.022],[y-.024,.194,.181,-.022]],i?0x553121:ink,i?GILT:0,0,0);
  }
  for(let i=-3;i<=3;i++){
    const a=i*.336;
    oval(fox?'Spine1':'Hips',i?gold:0x63a098,.198*sin(a),band,-.02+.183*cos(a),i?.018:.048,i?.021:.042,.016,0,0,GILT);
  }
  if(river){
    for(const s of [-1,1]){
      tube('Head',0xc1d3bd,[[s*.082,1.923,.132,.022],[s*.162,2.014,.062,.016],
        [s*.168,2.113,-.027,.01],[s*.237,2.178,-.086,.001]],GILT,9,14);
      tube('Head',gold,[[s*.159,2.046,.043,.012],[s*.215,2.073,.043,.009],
        [s*.237,2.131,.009,.001]],GILT,7,9);
      for(let j=0;j<4;j++)patch('Spine2',j%2?0x2a8ea8:0xa7e5f7,SILVER,5,26,(u,v)=>{
        const w=(u-.5)*.21*sin(v*Math.PI);
        const a=v*4.3+.34*j;
        return [s*(.12+v*.8+w+(j+1)*.081*sin(a)),1.514+.14*j*sin(a)-v*v*1.266+w,-.079-.712*v+w*cos(8*v)-.083*j,u,1-v,2*v];
      });
    }
  }else if(fox){
    const count=royal?9:3;
    for(let i=0;i<count;i++){
      const a=(i-(count-1)/2)*(royal?.486:1.64),dx=sin(a),dy=cos(a);
      const scale=royal?1:.73;
      tube('Hips',pale?0xb6d9eb:0xfff2ea,[[0,1.042,-.146,.064],[dx*.421,.936,-.518,.118],
        [dx*.815*scale,1.118+dy*.62*scale,-.829,.161*scale],[dx*1.086*scale,1.271+dy*.938*scale,-.856,.119*scale],
        [dx*1.16*scale,1.431+dy*1.122*scale,-.716,.051],[dx*1.08*scale,1.507+dy*1.165*scale,-.595,.002]],SILVER,royal?10:7,18,1.65);
    }
  }else if(royal){
    // The money spirit wears a halo of pierced cash, the gate spirit a veil of ribbons.
    for(let i=0;i<14;i++){
      const a=tau*i/14,x=.52*sin(a),y=1.717+.52*cos(a);
      if(variant===0){
        const shape=new T.Shape();shape.absarc(0,0,.092,0,tau,false);
        const hole=new T.Path();hole.moveTo(-.03,-.03);hole.lineTo(-.03,.03);hole.lineTo(.03,.03);hole.lineTo(.03,-.03);hole.closePath();shape.holes.push(hole);
        g.add(new T.ExtrudeGeometry(shape,{depth:.014,bevelEnabled:false,curveSegments:12}).translate(x,y,-.298),'Spine2',gold,GILT);
      }else tube('Spine2',i%2?thread:trim,[[0,1.548,-.127,.046],[x*.75,y,-.27,.031],[x*1.35,y+.1,-.54,.003]],0,6,7,.88);
    }
  }
  const geometry=g.finish();
  cache.set(key,geometry);
  return geometry;
}

export function createDemon(shared,assets,e,area){
  const type=lineage(e,area),boss=e.role==='boss';
  if(type==='lion')return guardian(assets,e,area);
  const fox=type==='fox';
  const variant=boss?Number(['qujiang','daming'].includes(area.id)):e.id%(fox?2:3);
  const mesh=costume(shared.templates[boss?'oni_boss':'oni_grunt'],fox,boss,variant);
  const shape=()=>mesh;
  // Use the quieter idle take so the high sleeves frame the face.
  const clips=new Map(shared.clips);
  clips.set('idle',clips.get('idle2'));
  const actor=createRiggedOni(T,{...shared,clips,art:{geometry:shape,corpseGeometry:shape},material:()=>assets.material},e.role,clone,{appearance:e.id});
  if(boss)actor.onSpawn=()=>actor.update('chase',0,0,e);
  actor.root.traverse(o=>{if(o.material===shared.outline)o.visible=false});
  const model=actor.root.children[0];
  model.scale.x=model.scale.y*(fox?.89:.94);
  if(!fox)model.scale.y*=1.07;
  return actor;
}
