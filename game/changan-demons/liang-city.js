import * as T from 'three';
import { createArchitecture } from '../changan/architecture.js';
import { createMarket } from '../changan/market.js';
import { foliage, instances, paint, swifts } from '../changan/environment.js';
import { backdrop, canal, trail, banks, outskirts, tradeRow } from './hexi.js';
import { haze } from './breeze.js';

const {sin,cos,PI}=Math,sides=[-1,1],gold=0xeabb65,red=0x9b3021,blue=0x1f536a,wood=0x76442e;

export async function oasis(){
  const loader=new T.TextureLoader();
  const [peaks,gravel]=await Promise.all(['hexi','trail'].map(key=>loader.loadAsync('./views/'+key+'.jpg')));
  peaks.colorSpace=gravel.colorSpace=T.SRGBColorSpace;
  return {bounds:[-62,62,-116,163],sky:{fog:0xdab18e,density:.0048,
    sun:0xffcf98,power:4.34,ambient:1.61,hemisphere:0xb6d3ff,earth:0xaf8067,angle:[48,19,-24]},
    build(s){
      backdrop(s,peaks);canal(s,peaks);
      channel(s);bazaar(s);banners(s);forecourt(s);
      trail(s,gravel);banks(s);
      for(const d of sides)for(let i=0;i<3;i++)packCamel(s,d,i);
      haze(s,'liangzhou',s.small);
      s.ticks.push(swifts(s.root,s.wind,0,16,51,1.5));
    }};
}

function channel(s){
  const {mats,box,rod,solid}=s;
  const deck=mats.wood.clone();
  deck.color.setHex(0xbcbab6);
  deck.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
      vec2 woodUV=vec2(vMapUv.x*3.,vMapUv.y*.3);
      vec3 grain=texture2D(map,woodUV).rgb;
      float worn=smoothstep(.1,.35,texture2D(map,woodUV*.4).r);
      vec3 plank=mix(grain,vec3(dot(grain,vec3(.39,.46,.15))),.57);
      diffuseColor.rgb*=plank*(.93+.37*worn);
    `);
  };
  s.canWalk=(x,z)=>z<=47||z>=69||Math.abs(Math.abs(x)-20)<5.76;
  for(const d of sides){
    box(0,-.74,58+d*11.2,320,1.46,.46,0x9d947b,mats.stone);
    for(let j=0;j<44;j++)box(d*20,-.15,47.25+j*.5,12,.3,.486,j%2?0xfde3c4:0xdbc8ae,deck);
    for(const k of sides){
      const x=d*20+k*6;
      for(let i=0;i<=6;i++){
        const z=47+i*22/6;
        rod([x,-1.3,z],[x,1.36,z],.137,wood);
        box(x,1.35,z,.33,.16,.33,gold,s.metal);
        if(!i||i===6){solid(x,z,.4,.4,1.6);s.lamp(x,1.64,z,2)}
      }
      for(const y of [.41,1])box(x,y,58,.158,.159,22,red);
    }
  }
}

function bazaar(s){
  const {mats,box,rod,solid,root,rng}=s;
  const town=createArchitecture(T,root,mats),goods=createMarket(T,root,mats);
  const trees=[];
  for(const d of sides){
    for(let j=0;j<7;j++){
      const z=25-j*18;
      town.shop(d*69,z,17,7,-d*PI/2,j%5);
    }
    for(const z of [-58,-3,34,83,117,145]){
      const x=d*(z>60?35:49);
      goods.cart(x,z,.24*d);solid(x,z,3.2,5.4,2.3);
      goods.pile(x+d*5,z-2);solid(x+d*5,z-2,3.4,3,1.8);
      for(const k of sides){
        const u=x+7*k;
        rod([u,0,z],[u,4.7,z],.085,wood);solid(u,z,.2,.2);
        rod([u,0,z-7],[u,3.62,z-7],.085,wood);solid(u,z-7,.2,.2);
      }
      for(let j=0;j<14;j++){
        const u=x-6.5+j;
        box(u,4.15,z-3.5,1.01,.065,7.24,j%4===1?0xdcbc84:d>0?red:blue,mats.cloth,0,-.15);
        box(u,4.35,z,1,.68,.062,j%4===1?0xffdaa3:d>0?red:blue,mats.cloth);
        box(u,4.11,z+.04,1,.067,.03,gold,mats.cloth);
      }
    }
    for(const z of [151,133,105,91,75,40,20,2,-21,-41,-67]){
      const x=d*(z>60?11:23);
      trees.push([x,z,8+rng()*5]);solid(x,z,.58,.58,6);
      trees.push([d*58,z,10+rng()*6]);solid(d*58,z,.58,.58,6);
      if(z>60){
        town.wall(d*60,z,21,PI/2);
        town.shop(d*72,z,17,8,-d*PI/2,2);
      }
    }
    box(d*71,4.6,-129,116,9.2,10,0xd2a36b,mats.plaster);
    for(let k=0;k<43;k++)box(d*(14+k*2.6),9.73,-124.8,1.55,1.15,1.61,0xc99559,mats.plaster);
    for(let k=0;k<3;k++)box(d*(30+36*k),4.8,-123,8,9.6,5,0xb98654,mats.plaster);
  }
  outskirts(s,town,trees);tradeRow(s,goods);
  town.finish();goods.finish();
  const gate=createArchitecture(T,root,mats);
  gate.gate(0,0);
  for(const d of sides)gate.tower(d*23,0);
  const g=gate.finish();g.scale.setScalar(1.92);g.position.z=-128;
  const grove=new T.Group();root.add(grove);
  foliage(grove,mats,trees,s.wind);
  for(const o of grove.children)if(o.geometry.type==='CylinderGeometry'){
    o.geometry.dispose();
    o.geometry=new T.CylinderGeometry(.65,1,1,s.small?4:6,1,true);
  }else if(o.material.alphaTest){
    o.material.color.setHex(0xffd26e);
    for(let i=0;i<o.count;i++)o.setColorAt(i,new T.Color(i%4===0?0xc58441:i%5?0xc99a45:0xb2a949));
  }
}

function forecourt(s){
  const {root,mats,box,rng}=s,slabs=[],pebbles=[];
  for(let x=-16;x<=16;x++)for(let j=-6;j<=6;j++)
    slabs.push([x*3,.0,-95+j*3,2.978,.032,2.977,rng()>.4?0x9f8571:0xaa9179]);
  const paving=mats.stone.clone();
  paving.map=paving.bumpMap=mats.stone.map.clone();
  paving.map.repeat.setScalar(.65);paving.bumpScale=.064;
  paving.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec2 joint;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      joint=uv;`);
    shader.fragmentShader='varying vec2 joint;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
      #include <map_fragment>
      vec2 d=min(joint,1.-joint);
      float edge=min(d.x,d.y);
      float wear=texture2D(map,joint*.47).r;
      diffuseColor.rgb*=.83+wear*.37+.073*sin(wear*38.);
      diffuseColor.rgb*=.54+.46*smoothstep(.0,.015+wear*.024,edge);`);
  };
  instances(root,new T.BoxGeometry(),paving,slabs,false);
  for(let j=0;j<2400;j++){
    const x=110*rng()-55,z=239*rng()-76,r=.022+.126*rng();
    if(z>46&&z<70)continue;
    pebbles.push([x,-r*.08,z,r,r*.4,r*.73,j%3?0xa38465:0xcba776,rng()*6]);
  }
  instances(root,new T.OctahedronGeometry(1),new T.MeshStandardMaterial(),pebbles,false);
  const textile=paint(512,512,c=>{
    c.fillStyle='#762d22';c.fillRect(0,0,512,512);
    c.fillStyle='#293f48';c.fillRect(12,0,61,512);c.fillRect(439,0,61,512);
    c.strokeStyle='#dba858';c.lineWidth=5;
    for(const x of [9,19,66,76,436,446,493,503])c.strokeRect(x,-6,1,528);
    for(let i=0;i<8;i++)for(const x of [42,470]){
      c.save();c.translate(x,i*64+32);c.rotate(PI/4);c.strokeRect(-12,-12,24,24);c.restore();
    }
    c.translate(256,256);c.fillStyle='#2d484b';
    for(let k=0;k<16;k++){
      c.rotate(PI/8);c.beginPath();c.ellipse(0,87,22,79,0,0,2*PI);c.fill();c.stroke();
    }
    for(const r of [70,78,171]){c.beginPath();c.arc(0,0,r,0,2*PI);c.stroke()}
    for(let y=-256;y<256;y+=3){c.fillStyle='#311c1d40';c.fillRect(-256,y,512,1)}
  });
  textile.wrapT=T.RepeatWrapping;textile.repeat.y=6;textile.anisotropy=8;
  const runner=new T.MeshStandardMaterial({map:textile,roughness:.94});
  s.item(new T.PlaneGeometry(5,30).rotateX(-PI/2),runner,0,.024,-104);
  for(const d of sides){
    for(const k of [6,12,19,25]){
      const x=d*k;
      box(x,5.1,-119.2,2.1,7.9,.06,k%2?blue:red,mats.cloth);
      for(const h of [1.5,8.6])box(x,h,-119.15,2.12,.12,.05,gold,s.metal);
      for(const w of [.96,.63])box(x,5.1,-119.08,w,w,.07,w>.7?gold:blue,mats.cloth,0,0,PI/4);
      box(x,9.18,-119.19,2.66,.16,.16,wood);
    }
    for(const z of [-111,-103,-95,-87]){
      const x=d*5.1;
      box(x,.32,z,.86,.64,.86,0xbca893,mats.stone);
      box(x,1.24,z,.21,1.46,.21,wood);s.solid(x,z,.85,.85,2);
      s.oval(x,1.96,z,.48,.21,.48,0x8f5f31,s.metal);s.lamp(x,2.23,z,3.7);
    }
  }
  for(let i=0;i<3;i++){
    const map=paint(384,384,c=>{
      c.translate(192,192);c.fillStyle=['#9c4225','#225b69','#514066'][i];
      c.beginPath();c.arc(0,0,187,0,2*PI);c.fill();
      c.strokeStyle='#f1ce8e';c.lineWidth=5;
      for(const r of [131,168,183]){c.beginPath();c.arc(0,0,r,0,2*PI);c.stroke()}
      for(let j=0;j<24;j++){c.rotate(PI/12);c.strokeRect(-5,144,10,10)}
      c.fillStyle='#ffda92';c.beginPath();
      if(i===1){
        c.arc(0,0,94,PI*.32,PI*1.68);
        c.arc(93,0,90,-2.057,2.057,true);
      }else for(let j=0;j<32;j++){
        const r=i===0?(j%2?61:105):(j%4===0?114:48);
        c.lineTo(sin(j*PI/16)*r,cos(j*PI/16)*r);
      }
      c.fill();
    });
    map.anisotropy=8;
    s.item(new T.PlaneGeometry(8,8).rotateX(-PI/2),new T.MeshStandardMaterial({map,alphaTest:.4}),
      (i-1)*15,.038,i===1?-81:-99);
  }
}

function banners(s){
  const {box,rod,solid,root,wind}=s;
  const pennants=[],markers=[];
  const map=paint(256,512,c=>{
    c.fillStyle='#fff';c.fillRect(0,0,256,512);
    c.strokeStyle=c.fillStyle='#bd8921';
    for(const [n,width] of [[7,6],[14,2],[32,3],[37,1]]){
      c.lineWidth=width;c.strokeRect(n,n,256-n*2,512-n*2);
    }
    for(const x of [23,233])for(let y=22;y<500;y+=13){
      c.save();c.translate(x,y);c.rotate(PI/4);c.fillRect(-3,-3,6,6);c.restore();
    }
    c.translate(128,248);
    for(const r of [74,81,86]){
      c.lineWidth=r===81?1.5:3;c.beginPath();c.arc(0,0,r,0,2*PI);c.stroke();
    }
    for(let j=0;j<32;j++){
      c.rotate(PI/16);c.beginPath();c.arc(0,77.5,2,0,2*PI);c.fill();
    }
    for(let j=0;j<8;j++){
      c.rotate(PI/4);c.beginPath();c.moveTo(0,12);
      c.bezierCurveTo(-21,24,-17,51,0,66);c.bezierCurveTo(17,51,21,24,0,12);c.stroke();
      c.beginPath();c.ellipse(0,35,6,18,0,0,2*PI);c.fill();
      c.beginPath();c.arc(24,57,3.8,0,2*PI);c.fill();
    }
    for(const sign of sides){
      c.save();c.scale(1,sign);
      for(let j=0;j<4;j++){
        c.beginPath();c.moveTo(0,92+j*18);c.bezierCurveTo(24,125+j*15,70,100+j*11,75,147+j*12);
        c.stroke();
        c.scale(-1,1);
      }
      c.restore();
    }
    for(let y=-247;y<262;y+=3){c.fillStyle='#76543128';c.fillRect(-128,y,256,1)}
  });
  map.anisotropy=4;
  const mat=new T.MeshStandardMaterial({map,side:T.DoubleSide});
  mat.onBeforeCompile=shader=>{
    shader.uniforms.time=wind;
    shader.vertexShader='uniform float time;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      float flutter=sin(time*3.6+instanceMatrix[3].z+position.y*2.07+position.x*.39);
      transformed.x+=position.y*(.146+.045*flutter);
      transformed.z-=position.y*(.09+.082*flutter);`);
    shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>','').replace('#include <color_fragment>',`
      #include <color_fragment>
      diffuseColor.rgb=mix(vec3(.95,.49,.13),diffuseColor.rgb,texture2D(map,vMapUv).b);
      diffuseColor.rgb*=.88+.13*sin(vMapUv.x*29.+vMapUv.y*5.)+.06*cos(vMapUv.y*52.);`);
  };
  for(const d of sides)for(const z of [143,118,89,71,45,18,-12,-43,-70,-106]){
    const x=d*(z>40?8.3:z<-65?27:14);
    rod([x,0,z],[x,6.9,z],.09,wood);solid(x,z,.17,.17,6.7);
    rod([x-d*.3,6.34,z],[x+d*2.3,6.34,z],.062,gold,s.metal);
    pennants.push([x+d,6.3,z,1,1,1,d>0?red:blue]);
    if(z>40||z<-65){
      box(x,1.18,z+1,.22,2.37,.22,wood);
      s.lamp(x,2.58,z+1,3.4);
    }
  }
  instances(root,new T.PlaneGeometry(1.85,4,10,18).translate(0,-2,0),mat,pennants);
  for(const [x,z] of [[-15,-99],[0,-81],[15,-99]]){
    const cloth=new T.MeshBasicMaterial({color:0xe4ae62});
    const mark=s.item(new T.OctahedronGeometry(.46),cloth,x,4,z);
    markers.push(mark);
  }
  s.ticks.push((time,r)=>markers.forEach((o,i)=>{
    const q=r.bells?.[i];o.visible=!!q;
    if(q){o.rotation.y=time*2;o.position.y=3.8+.25*sin(time*4);o.material.color.setHex(q.color)}
  }));
}

// The gait is tied to distance travelled, so stopping the convoy plants the feet.
function packCamel(s,d,index){
  const {rod,group,oval,box,mats,metal}=s;
  const beast=group(d*(20+[0,1.7,.6][index]),0,113+index*4.5),back=group(0,0,0,beast),head=group(0,1.48,-.79,back);
  const wool=index===1?0x9f673a:0xaa724d,coat=index===1?0x704122:0x77492d;
  const rug=d>0?red:blue,legs=[];
  const hide=mats.cloth.clone();
  hide.roughness=.94;
  for(const sign of sides){
    for(let i=0;i<7;i++){
      const z=(i-3)*.182;
      rod([sign*.511,1.19,z],[sign*.519,1.08-.067*sin(i),z],.017,i%2?gold:rug,undefined,back);
    }
    box(sign*.388,1.47,.76,.112,.62,.04,rug,mats.cloth,0,0,0,back);
    for(let i=0;i<3;i++)box(sign*.388,1.27+i*.18,.79,.08,.08,.03,gold,mats.cloth,0,0,PI/4,back);
  }
  oval(0,1.39,0,.47,.56,1.04,wool,hide,back);
  for(const side of sides){
    oval(0,1.93,side*.45,.316,.49,.34,wool,hide,back);
    oval(0,2.241,side*.45,.173,.226,.22,coat,undefined,back);
    box(side*.45,1.52,0,.13,.79,1.4,rug,mats.cloth,0,0,0,back);
    for(const y of [1.21,1.78])box(side*.525,y,0,.02,.06,1.4,gold,mats.cloth,0,0,0,back);
    for(let k=-1;k<=1;k++){
      const z=k*.42;
      oval(side*.52,1.64,z,.25,.33,.222,k?0xc0804a:0xf0bc75,hide,back);
      rod([side*.68,1.34,z],[side*.75,1.92,z],.029,wood,undefined,back);
    }
    for(const end of sides){
      const leg=group(.245*side,1.38,end*.661,beast),knee=group(0,-.69,.063*end,leg);
      legs.push({leg,knee,offset:(side<0?PI:0)+(end<0?.64:0)});
      oval(0,-.228,0,.169,.368,.186,wool,undefined,leg);
      rod([0,-.26,0],[0,-.69,end*.063],.08,wool,undefined,leg);
      oval(0,0,0,.104,.129,.104,coat,undefined,knee);
      rod([0,0,0],[0,-.61,-.063*end],.059,wool,undefined,knee);
      oval(0,-.61,-.063*end-.041,.095,.086,.163,0x45312a,undefined,knee);
    }
  }
  rod([0,0,0],[0,.09,-.47],.231,wool,undefined,head);
  rod([0,.092,-.43],[0,.92,-.66],.187,wool,undefined,head);
  oval(0,.076,-.46,.225,.309,.268,wool,undefined,head);
  oval(0,.938,-.68,.184,.219,.22,coat,undefined,head);
  oval(0,.888,-.883,.147,.139,.245,wool,undefined,head);
  oval(0,.855,-1.064,.132,.104,.111,0x563728,undefined,head);
  for(const side of sides){
    oval(side*.149,.98,-.795,.044,.047,.043,0x19151b,undefined,head);
    oval(side*.109,1.127,-.595,.054,.138,.066,wool,undefined,head);
    rod([side*.131,.88,-1.02],[side*.179,.872,-.563],.019,rug,undefined,head);
  }
  rod([0,.878,-.619],[0,.31,-.842],.021,rug,undefined,head);
  oval(0,.29,-.852,.1,.135,.1,gold,metal,head);
  rod([0,1.57,.877],[0,.8,1.16],.037,coat,undefined,back);
  oval(0,.782,1.168,.066,.198,.066,coat,undefined,back);
  s.ticks.push((t,r)=>{
    const train=r.caravans?.find(q=>q.x===d*20);
    if(!train)return;
    const phase=(113-train.z)*2.9+index*1.4;
    beast.position.z=train.z+index*4.5;
    back.position.y=.033*cos(phase*2);
    back.rotation.z=train.walking?.042*sin(phase):0;
    head.rotation.x=.072*sin(phase)+.04*sin(t*2+index);
    head.rotation.y=.11*sin(t*1.2+index*2);
    for(const {leg,knee,offset} of legs){
      const lift=Math.max(0,sin(phase+offset));
      leg.rotation.x=.42*cos(phase+offset)-lift*.18;
      knee.rotation.x=lift*.42;
      leg.position.y=1.38-.108*Math.abs(cos(phase+offset));
    }
  });
}
