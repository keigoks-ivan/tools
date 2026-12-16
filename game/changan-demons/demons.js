import * as T from 'three';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { createRiggedOni } from '../3d-next/oni.js?v=20261213d';
import { sculpt, BLACK, RED, MANE, SILVER, GILT, gold, ink, thread, sample, tau } from './sculpt.js';
import { humanHead } from './heads.js';
import { guardian } from './guardian.js';

const {sin,cos,abs}=Math;
const cache=new Map();
const white=0xffffff;

export function lineage(enemy,area){
  if(area.id==='dunhuang'&&(enemy.role==='boss'||enemy.image))return 'fox';
  if(enemy.role==='elite'||enemy.secret)return 'lion';
  if(enemy.role==='runner')return 'fox';
  if(enemy.role!=='boss')return 'ghost';
  if(['market','daming','taiyuan','luoyang','liangzhou'].includes(area.id))return 'ghost';
  if(['pingkang','qujiang'].includes(area.id))return 'fox';
  return 'lion';
}

function caravanKing({oval,tube,patch}){
  const head='Head',chest='Spine2',fur=0x7c492b;
  oval(head,fur,0,1.86,.097,.185,.223,.191,0,0,MANE,32);
  oval(head,0x936041,0,1.793,.257,.139,.136,.205,0,.4,MANE,28);
  oval(head,0xb5855d,0,1.724,.377,.123,.086,.108,0,.2,MANE,22);
  oval(head,0x583326,0,1.674,.354,.107,.049,.105,0,0,MANE,20);
  for(let i=0;i<40;i++){
    const a=tau*i/40,x=.182*sin(a),y=1.851+.21*cos(a);
    tube(head,i%3?0x562d20:fur,[[x*.72,y,.052,.057],[x,y-.02,.086,.046],
      [x*1.32,y-.094+.047*sin(i*4),-.018,.003]],MANE,6,7);
  }
  for(const d of [-1,1]){
    oval(head,fur,d*.174,2.014,.05,.074,.139,.055,-d*.74,0,MANE,16);
    oval(head,0x522c20,d*.185,2.023,.09,.042,.098,.028,-d*.74,0,MANE,16);
    oval(head,ink,d*.055,1.751,.467,.031,.013,.01,-d*.41);
    oval(head,ink,d*.129,1.869,.219,.048,.034,.032,-d*.28);
    oval(head,0xffaf23,d*.132,1.868,.244,.025,.019,.012);
    oval(head,ink,d*.132,1.87,.254,.008,.015,.006);
    tube(head,gold,[[0,2.03,.194,.035],[d*.092,1.973,.241,.034],[d*.158,1.917,.228,.02],
      [d*.183,1.831,.156,.011],[d*.177,1.763,.15,.021]],GILT,10,18);
    tube(head,gold,[[0,1.936,.304,.034],[d*.077,1.904,.283,.02],[d*.107,1.839,.307,.013],
      [d*.084,1.796,.397,.009]],GILT,8,13);
    for(let j=0;j<5;j++)oval(head,j===2?0x32d4ca:gold,d*.182,1.787-j*.032,.145,.015,.023,.014,0,0,GILT);
    tube(chest,0xaa2920,[[d*.34,1.603,0,.062],[d*.21,1.66,.082,.096],
      [d*.124,1.6,.166,.063],[0,1.55,.172,.044]],RED,10,14);
    tube(chest,gold,[[d*.239,1.636,.123,.011],[d*.127,1.556,.214,.011],[0,1.525,.221,.014]],GILT,7,12);
  }
  oval(head,gold,0,1.964,.265,.066,.085,.034,0,0,GILT,22);
  oval(head,0x27cfc3,0,1.966,.292,.039,.053,.027,0,0,0,20);
  patch(chest,gold,GILT,32,16,(u,v)=>{
    const a=u*tau,r=.126*(.45+.43*Math.sqrt(v)+.12*v**7);
    return [r*sin(a),1.531-v*.207,.217+r*cos(a),u,v];
  });
  tube(chest,ink,[[.01,1.524,.29,.005],[-.015,1.455,.319,.005],[.008,1.403,.329,.005],[-.023,1.324,.343,.005]]);
  oval(chest,gold,0,1.319,.21,.035,.043,.035,0,0,GILT);
}

function faceless({oval,tube,patch}){
  const bone='Head',iron=0x3b3740;
  oval(bone,0xf3e4c8,0,1.794,.142,.11,.157,.105,0,0,0,36);
  const crack=[];
  for(let k=0;k<16;k++){
    const y=1.658+k*.014,x=.006*sin(2.3*k)+.003*sin(k*5);
    crack.push([x,y,.143+.105*Math.sqrt(1-((y-1.794)/.157)**2-(x/.11)**2),.0028]);
  }
  tube(bone,0xe8a842,crack,GILT,6,35);
  oval(bone,iron,0,1.921,.098,.164,.139,.177,0,0,BLACK,28);
  for(const y of [1.893,1.919]){
    const rim=Array.from({length:33},(_,k)=>[.166*sin(k*tau/32),y,.1+.181*cos(k*tau/32),.007]);
    tube(bone,gold,rim,GILT,6,42);
  }
  oval(bone,gold,0,1.909,.28,.029,.042,.016,0,0,GILT,12);
  oval(bone,0xaa3121,0,1.913,.294,.014,.024,.012);
  for(let j=-4;j<=4;j++){
    const x=j*.009;
    tube(bone,thread,[[0,2.041,.09,.023],[x,2.174,.058,.025],[2*x,2.188,-.096,.026],
      [2*x,2.094,-.287,.022],[3*x,1.866+.065*sin(j),-.381,.002]],RED,7,15,.42);
  }
  for(const d of [-1,1]){
    for(let j=0;j<6;j++){
      const y=1.881-.046*j;
      patch(bone,iron,BLACK,15,3,(u,v)=>{
        const a=.83+u*2.37,w=.163+.007*j+.012*v;
        return [d*w*sin(a),y-v*.058,.088+w*cos(a),u,v];
      });
      for(let k=0;k<6;k++){
        const a=.89+k*.39,w=.184+j*.007;
        oval(bone,gold,d*w*sin(a),y-.033,.088+w*cos(a),.006,.006,.006,0,0,GILT);
      }
    }
    for(let i=0;i<5;i++){
      const x=d*(.215+i*.047);
      oval(d>0?'LeftArm':'RightArm',iron,x,1.682-.013*i,0,.092,.117-.007*i,.157-.009*i,0,0,BLACK,16);
      oval(d>0?'LeftArm':'RightArm',gold,x,1.713-.013*i,.135-.008*i,.009,.011,.01,0,0,GILT);
    }
    for(let i=0;i<3;i++)tube('Spine2',thread,[[d*.075,1.62,.116,.036],[d*.18,1.61,-.102,.043],
      [d*.32,1.476,-.351,.048],[d*(.43+i*.08),1.088,-.63-i*.093,.031],[d*.61,.67+i*.15,-.77,.003]],RED,8,18,1);
  }
}

// She has stepped off the wall: a nimbus of mineral rings, loops of scarf that never
// settle, and a fan of the brushes that she took from her painters.
function borrowed({oval,tube,patch}){
  const azure=0x2f7fb0,jade=0x4aa585,cinnabar=0xc3402b,flesh=0xf0d6a4;
  const disc=(outer,inner,z,c,tile)=>patch('Head',c,tile,44,2,(u,v)=>{
    const a=u*tau,r=outer+(inner-outer)*v;
    return [r*sin(a),1.865+r*cos(a),z-.02*v,u,v];
  });
  disc(.468,.418,-.15,gold,GILT);disc(.418,.341,-.152,azure,0);disc(.341,.322,-.146,gold,GILT);
  disc(.322,.237,-.15,cinnabar,0);disc(.237,.221,-.144,gold,GILT);disc(.221,.01,-.148,jade,0);
  for(let i=0;i<24;i++){
    const a=tau*i/24,s=sin(a),c=cos(a);
    tube('Head',i%2?gold:cinnabar,[[.462*s,1.865+.462*c,-.15,.019],[.53*s,1.865+.53*c,-.158,.013],[.588*s,1.865+.588*c,-.17,.001]],GILT,5,6);
    if(i%2)oval('Head',flesh,.379*s,1.865+.379*c,-.141,.017,.017,.006,0,0,0,8);
  }
  // A three-peaked crown sits in front of the tall knot of hair.
  oval('Head',0x17111a,0,2.077,.052,.082,.128,.083,0,0,MANE,18);
  oval('Head',0x17111a,0,2.185,.02,.105,.056,.065,0,0,MANE,16);
  for(let i=-2;i<=2;i++){
    const a=i*.46,h=.145-.028*abs(i);
    tube('Head',gold,[[.112*sin(a),1.945,.075+.126*cos(a),.021],[.125*sin(a),1.945+h*.6,.068+.134*cos(a),.026],[.121*sin(a),1.945+h,.06+.129*cos(a),.002]],GILT,7,8);
    oval('Head',i%2?azure:cinnabar,.13*sin(a),1.945+h*.45,.072+.148*cos(a),.013,.02,.009);
  }
  for(const d of [-1,1]){
    for(let j=0;j<5;j++)oval('Head',j%2?jade:gold,d*(.15+.004*j),1.865-j*.039,.085,.012,.016,.012,0,0,GILT,8);
    // Scarves leave the shoulders, circle high overhead and stream away behind.
    for(const [k,c] of [[0,jade],[1,cinnabar],[2,azure]])patch('Spine2',c,SILVER,4,40,(u,v)=>{
      const w=(u-.5)*(.17-.09*v),a=-.5+v*(4.6-.35*k),r=.35+.17*k+.4*v;
      return [d*(.16+r*sin(a)*.85+v*.2+w*cos(a)),1.62+.1*k+r*(1-cos(a))*.62-v*v*.75+w*sin(a),-.2-.1*k-.38*v+.06*sin(a*3),u,1-v,1.5*v*v];
    });
    tube('Spine2',gold,[[d*.15,1.585,.09,.011],[d*.1,1.5,.168,.013],[0,1.455,.185,.015]],GILT,7,10);
    for(let j=0;j<3;j++){
      const a=.34+j*.3,x=sin(a)*d,y=cos(a);
      tube('Spine2',0x4b2619,[[-.14*x,1.22,-.205,.017],[.72*x,1.22+.79*y,-.315,.021]],0,7,5);
      tube('Spine2',gold,[[.7*x,1.22+.77*y,-.312,.031],[.75*x,1.22+.82*y,-.318,.031]],GILT,8,3);
      tube('Spine2',[cinnabar,azure,jade][j],[[.74*x,1.22+.81*y,-.317,.03],[.83*x,1.22+.91*y,-.323,.048],[.98*x,1.22+1.07*y,-.33,.002]],MANE,9,8);
    }
  }
  oval('Spine2',cinnabar,0,1.437,.196,.028,.032,.014);
}

function costume(template,fox,royal,variant){
  const key=[fox,royal,variant].join('/');
  if(cache.has(key))return cache.get(key);
  const g=sculpt(template.skeleton.bones.map(b=>b.name.replace('mixamorig','')));
  const {patch,tube,oval}=g;
  const pale=fox&&variant===1;
  const river=pale&&royal,muse=fox&&royal&&variant===2;
  const cloth=river?SILVER:fox?RED:BLACK,trim=fox?gold:0x93754f;
  const color=muse?0xd8683f:river?0x429fc1:fox?white:[0xf6eade,0xcaccff,0xefb598,0x64b5b6,0x4983a6][variant];
  const skin=fox?0xd09f87:0x8e6853;
  const mantle=muse?0x3f9a82:pale?0x9eaec8:fox?0xfcdec8:0x251f25;
  const torso=['Spine2','Hips'];
  if(royal&&variant===4)caravanKing(g);
  else if(royal&&!fox&&variant===2)faceless(g);
  else humanHead(g,fox,royal);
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
  }else if(muse)borrowed(g);
  else if(fox){
    const count=royal?9:3;
    for(let i=0;i<count;i++){
      const a=(i-(count-1)/2)*(royal?.486:1.64),dx=sin(a),dy=cos(a);
      const scale=royal?1:.73;
      tube('Hips',pale?0xb6d9eb:0xfff2ea,[[0,1.042,-.146,.064],[dx*.421,.936,-.518,.118],
        [dx*.815*scale,1.118+dy*.62*scale,-.829,.161*scale],[dx*1.086*scale,1.271+dy*.938*scale,-.856,.119*scale],
        [dx*1.16*scale,1.431+dy*1.122*scale,-.716,.051],[dx*1.08*scale,1.507+dy*1.165*scale,-.595,.002]],SILVER,royal?10:7,18,1.65);
    }
  }else if(royal&&variant!==2&&variant!==4){
    // The money spirit wears a halo of pierced cash, the gate spirit a veil of ribbons.
    for(let i=0;i<14;i++){
      const a=tau*i/14,x=.52*sin(a),y=1.717+.52*cos(a);
      if(variant===3){
        // Seized pages of the ledger fan out behind the registrar.
        const leaf=new T.BoxGeometry(.138,.312,.011).rotateZ(-a).translate(x,y,-.316);
        g.add(leaf,'Spine2',i%2?0xe7c889:0xffefc5,0);
        const seal=new T.BoxGeometry(.058,.065,.015).rotateZ(-a).translate(x*1.12,y+.12*(y-1.717),-.31);
        g.add(seal,'Spine2',0x9c2619,0);
      }else if(variant===0){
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
  const type=lineage(e,area),boss=e.role==='boss'||!!e.image;
  if(type==='lion')return guardian(assets,e,area);
  const fox=type==='fox';
  const variant=boss&&area.id==='dunhuang'?2:boss&&area.id==='liangzhou'?4:boss&&area.id==='taiyuan'?2:boss&&area.id==='luoyang'?3:boss?Number(['qujiang','daming'].includes(area.id)):(e.look??e.id)%(fox?2:3);
  const mesh=costume(shared.templates[boss?'oni_boss':'oni_grunt'],fox,boss,variant);
  const shape=()=>mesh;
  // Use the quieter idle take so the high sleeves frame the face.
  const clips=new Map(shared.clips);
  clips.set('idle',clips.get('idle2'));
  const actor=createRiggedOni(T,{...shared,clips,art:{geometry:shape,corpseGeometry:shape},material:()=>assets.material},boss?'boss':e.role,clone,{appearance:e.look??e.id});
  if(boss)actor.onSpawn=()=>actor.update('chase',0,0,e);
  actor.root.traverse(o=>{if(o.material===shared.outline)o.visible=false});
  const model=actor.root.children[0];
  model.scale.x=model.scale.y*(fox?.89:.94);
  if(!fox)model.scale.y*=1.07;
  return actor;
}
