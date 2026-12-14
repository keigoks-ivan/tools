import * as T from 'three';
import { createArchitecture } from '../changan/architecture.js';
import { createMarket } from '../changan/market.js';
import { autumnGrove } from './liang-market.js';
import { river, freight, innerCourt } from './riverfront.js';
import { lanterns } from './festival.js';
import { swifts, instances, random, paint } from '../changan/environment.js';
import { haze } from './breeze.js';

// Compressed south–north axis. See STORY.md for the archaeological references.
export const site={bounds:[-61,61,-119,190],sky:{fog:0xc99980,density:.0072,sky:0xd3dbea,
  sun:0xffcc87,power:4.78,ambient:1.64,hemisphere:0xb0ccff,earth:0x947177,angle:[-18,21,-73]},build};

// The disc, bridge highlights and shadow camera share one dawn direction.
function dawn(s){
  const sky=s.sky.material;
  sky.map=s.mats.twilight;
  s.sky.position.y=0;
  sky.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec3 sight;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      sight=(modelMatrix*vec4(position,1.)).xyz-cameraPosition;`);
    shader.fragmentShader='varying vec3 sight;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
      vec3 view=normalize(sight);
      float altitude=max(0.,view.y);
      vec3 clouds=texture2D(map,vec2(vMapUv.x,.201+.67*altitude)).rgb;
      float delta=distance(view,normalize(vec3(-18.,21.,-73.)));
      float halo=exp(-delta*3.7);
      vec3 horizon=mix(vec3(.57,.318,.226),vec3(1.38,.69,.277),halo);
      vec3 morning=mix(horizon,clouds*vec3(1.1,.91,1.04),smoothstep(.008,.185,altitude));
      morning+=vec3(1.62,.74,.21)*halo*halo;
      morning+=vec3(6.,4.,2.)*(1.-smoothstep(.027,.031,delta));
      diffuseColor.rgb=mix(morning,vec3(.063,.117,.25),smoothstep(.38,.83,altitude));`);
  };
}

function build(s){
  dawn(s);
  const {root,mats,box,solid,rng}=s;
  const town=createArchitecture(T,root,mats),goods=createMarket(T,root,mats);
  const bank=27,trees=[],f=lanterns(s,'luoyang');
  // The two rows of lamps have separate reflections, broken by the current.
  function lantern(x,z,y){
    box(x,y+.63,z,.61,1.05,.61,0xffca72,s.light);
    for(const h of [.09,1.16])box(x,y+h,z,.83,.13,.83,0x532e23);
    for(const a of [-.3,.3])for(const b of [-.3,.3])box(x+a,y+.63,z+b,.044,1.1,.044,0x77341d);
    f.glow(x,y+.61,z,4.1);
    for(const h of [.24,1.03])box(x,y+h,z,.64,.044,.64,0x875027);
  }
  function ground(z,length){
    const soil=mats.dust.clone();
    soil.map=soil.bumpMap=mats.dust.map.clone();
    soil.map.repeat.set(64,length/4);
    const plane=new T.PlaneGeometry(256,length).rotateX(-Math.PI/2);
    s.item(plane,soil,0,0,z);
  }
  ground(145,236);ground(-120,186);
  river(s,false);
  s.canWalk=(x,z)=>Math.abs(z)>=bank||Math.abs(x)<8.8;
  stoneDeck(s);
  for(const side of [-1,1]){
    box(0,-1,side*27.4,256,1.98,.8,0x948576,mats.stone);
    for(let k=-13;k<=13;k++){
      box(side*9,.54,k*2,.3,1.3,.3,0xd0c4ab,mats.stone);
      if(k%4===0)lantern(side*9,k*2,1.19);
    }
    for(const h of [.4,.95])box(side*9,h,0,.23,.15,53,0x9e3922);
    for(const z of [-105,-81,-55,-36,39,61,91,119,148,176]){
      town.wall(side*67,z,23,Math.PI/2);
      town.shop(side*77,z,18,7,-side*Math.PI/2,Math.abs(z)%5);
      if(Math.abs(z)>60)town.wall(side*101,z,24,Math.PI/2);
    }
    for(const z of [-75,71,161])town.tower(side*67,z);
    for(const z of [-68,-40,43,103,151]){
      const x=side*51;
      goods.cart(x,z,side*.27);solid(x,z,3,5,2.7);
      goods.pile(x+side*5,z-3);solid(x+side*5,z-3,3.4,3,1.6);
    }
    for(let z=-109;z<184;z+=11){
      if(Math.abs(z)<33)continue;
      const x=side*(19+3*rng());
      trees.push([x,z,7+rng()*5]);solid(x,z,.55,.55,5);
      if(z%2===0)trees.push([side*63,z,9+rng()*6]);
      const u=side*14;
      if(z%2!==0){
        const post=side*9;
        box(post,.31,z,1.06,.62,1.06,0xa09683,mats.stone);
        box(post,1.58,z,.22,2.1,.22,0x6b261c);
        lantern(post,z,2.51);solid(post,z,1,1,3.8);
        goods.pile(side*32,z+4);solid(side*32,z+4,3.4,3,1.6);
      }
      if(Math.abs(z)<80||z%2===0){
        f.standard(u,0,z,6.2,side);solid(u,z,.18,.18,5);
      }
    }
  }
  bridgeLamps(s,f);
  freight(s,lantern);causeway(s,trees);f.finish();
  const flowers=[];
  for(const d of [-1,1])for(const end of [-1,1]){
    for(const [x,z,h] of [[14,28.5,11],[22,30,8],[29,28.7,12]]){
      flowers.push([x*d,z*end,h+end*d]);
      solid(x*d,z*end,.53,.53,5);
    }
  }
  autumnGrove(s,flowers,[0xf9b4c4,0xffdee4,0xffadbd,0xffefdd]);
  const sprays=[],bloom=random(617);
  for(const [x,z,h] of flowers){
    for(let i=0;i<64;i++){
      const a=i*2.4,r=h*(.1+.25*bloom()),size=.44+.69*bloom();
      sprays.push([x+Math.cos(a)*r,h*(.86+.21*bloom())-.4*r,z+Math.sin(a)*r,
        size,size,1,i%3?0xffd8da:0xffaabc,a,bloom()*Math.PI]);
    }
  }
  const petals=paint(96,96,c=>{
    for(let i=0;i<63;i++){
      const a=6.28*bloom(),r=bloom()*41;
      c.fillStyle=i%3?'#fff5ed':'#da8c9f';
      c.beginPath();c.arc(48+r*Math.cos(a),48+r*Math.sin(a),1+4*bloom(),0,2*Math.PI);c.fill();
    }
  });
  instances(s.root,new T.PlaneGeometry(),new T.MeshLambertMaterial({map:petals,alphaTest:.42,side:T.DoubleSide,emissive:0x41161d}),sprays,false);
  autumnGrove(s,trees,[0x607d35,0x9baf42,0x6f913f,0x69904e,0xb6ac51]);
  town.finish();goods.finish();
  for(const [z,size] of [[201,1.9],[-134,2.45]]){
    const gate=createArchitecture(T,root,mats);
    gate.gate(0,0);
    for(const d of [-1,1]){
      gate.tower(d*16,0);
      gate.wall(d*38,0,34);
      gate.wall(d*9,0,3);
      if(z<0)gate.tower(d*28,7);
    }
    const group=gate.finish();group.position.z=z;group.scale.setScalar(size);
  }
  const hall=createArchitecture(T,root,mats);
  hall.tower(0,0);
  const palace=hall.finish();palace.scale.set(5.4,3.7,3);palace.position.set(0,-20.1,-179);
  innerCourt(s,-134,-179,2.45);
  haze(s,'daming',s.small);
  s.ticks.push(swifts(root,s.wind,0,18,4,1.7),swifts(root,s.wind,4,15,120,1.12));
}

// Paired lantern brackets sit on the existing outer curb, clear of the bridge lane.
function bridgeLamps(s,f){
  const {box,rod,metal}=s;
  for(const d of [-1,1])for(const z of [-26,-12,12,26]){
    const x=d*9,h=Math.abs(z)===26?7.6:5.72;
    f.pole(x,1.21,z,h-1.21,.136);
    for(const sign of [-1,1]){
      const end=x+d*sign*1.37;
      rod([x,h-1.57,z],[end,h-.38,z],.068,0x81301f);
      rod([end,h-.34,z],[end,h-.84,z],.025,0xad7945,metal);
      f.lamp(end,h-1.27,z,.364,sign===1?0xffab90:0xffedca);
      box(x+sign*1.76,h-.24,z,.39,.16,.26,0xd89845,metal,0,0,sign*.42);
    }
    box(x,h-.32,z,3.46,.2,.25,0x68251c);
    box(x,h-.21,z,3.38,.048,.27,0xc78b46,metal);
    s.oval(x,h+.2,z,.17,.32,.17,0xc38c46,metal);
  }
}

// One continuous deck lets the joints, damp edges and two worn tracks
// cross the supporting piers without a visible texture reset at each span.
function stoneDeck(s){
  const surface=s.mats.stone.clone();
  surface.color.setHex(0xad9c90);
  const stone=s.mats.stone.map.clone();
  stone.repeat.set(8,24);stone.anisotropy=6;
  surface.map=surface.bumpMap=stone;surface.bumpScale=.032;
  surface.onBeforeCompile=shader=>{
    shader.uniforms.dust={value:s.mats.dust.map};
    shader.fragmentShader='uniform sampler2D dust;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
      #include <map_fragment>
      vec2 deck=(vMapUv-vec2(4.,12.))*2.25;
      float row=floor(deck.y/.75);
      vec2 cell=vec2(deck.x/1.8+.5*mod(row,2.),deck.y/.75);
      float seed=fract(sin(dot(floor(cell),vec2(53.79,17.31)))*5327.2);
      float grain=texture2D(map,deck*.26+seed*.16).r;
      vec2 bevel=(.5-abs(fract(cell)-.5))*vec2(1.8,.75);
      float joint=min(bevel.x,bevel.y);
      float aa=max(fwidth(deck.x),fwidth(deck.y));
      float grout=1.-smoothstep(.004,.016+aa*.4,joint);
      float rail=smoothstep(6.8,9.,abs(deck.x)+grain*.17);
      vec2 world=vec2(deck.x,-deck.y);
      float coarse=texture2D(dust,world*.057).r;
      float fine=texture2D(dust,world*.46+seed*.1).g;
      float wet=smoothstep(.14,.30,.54*coarse+.34*fine+.125*seed);
      float wear=1.-smoothstep(.065,.29,abs(abs(abs(deck.x)-3.7)-1.03)+.047*sin(deck.y)+grain*.05);
      diffuseColor.rgb*=(.68+seed*.27+grain*.15+fine*.57)*(1.-.45*wet);
      diffuseColor.rgb*=1.-.38*rail-.13*wear-.47*grout*min(1.,.057/max(.001,aa));
      diffuseColor.rgb+=vec3(.048,.036,.021)*smoothstep(.013,.023,joint)*(1.-smoothstep(.023,.05,joint));
    `).replace('#include <roughnessmap_fragment>',`
      #include <roughnessmap_fragment>
      roughnessFactor=mix(.82,.485,wet);`).replace('#include <opaque_fragment>',`
      vec3 ray=normalize(vec3(world.x,0.,world.y)-cameraPosition);
      vec3 reflected=reflect(ray,normalize(vec3(.072*(fine-.21),1.,.04*(coarse-.22))));
      vec2 post=world+reflected.xz*1.82/max(.025,reflected.y);
      float glow=exp(-1.48*abs(abs(post.x)-9.)-.38*abs(mod(post.y+4.,8.)-4.))*step(abs(post.y),27.);
      float sunset=pow(max(0.,dot(reflected,normalize(vec3(-18.,21.,-73.)))),69.);
      vec3 glint=vec3(.26,.23,.27)+vec3(1.29,.58,.19)*sunset+vec3(2.4,1.14,.37)*glow;
      outgoingLight=outgoingLight/(1.+.77*outgoingLight);
      outgoingLight+=glint*pow(1.-abs(ray.y),3.)*(.045+.38*wet)*(1.-grout);
      #include <opaque_fragment>`);
  };
  s.item(new T.PlaneGeometry(18,54).rotateX(-Math.PI/2),surface,0,0,0).castShadow=false;
  s.box(0,-.3,0,18,.595,54,0x968775,s.mats.stone);
  for(let i=-4;i<=4;i++)s.box(0,-1.3,i*6,19,1.7,1.2,0x807569,s.mats.stone);
}

// Canal-side tile edges, timber fretwork and the shadows of the lamp bases.
function causeway(s,trees){
  const {mats,box}=s,rng=random(88),leaves=[],spills=[];
  for(const d of [-1,1]){
    for(let k=-13;k<=13;k++){
      const z=k*2;
      box(d*9,1.16,z,.41,.12,.41,0xb7a18c,mats.stone);
      box(d*9,.13,z,.52,.26,.52,0x998777,mats.stone);
      if(k%4){
        box(d*9,1.31,z,.27,.16,.27,0x9c7443,s.metal,Math.PI/4);
        s.oval(d*9,1.44,z,.108,.165,.108,0xc79b58,s.metal);
      }
      if(k===13)continue;
      box(d*9,.98,z+1,.25,.036,1.85,0xdda251,s.metal);
      for(const a of [-.67,.67])box(d*9,.68,z+1+a,.1,.52,.081,0x843725);
      box(d*9,.68,z+1,.106,.353,.353,0x963d21,mats.wood,0,Math.PI/4);
      box(d*8.94,.68,z+1,.034,.195,.195,0xe0af60,s.metal,0,Math.PI/4);
      for(const v of [-.42,.42])box(d*9,.68,z+1+v,.088,.066,.53,0x8b3522);
      box(d*8.43,.038,z+1,.32,.08,1.99,0x8d7861,mats.stone);
    }
    for(let z=-109;z<184;z+=11){
      if(Math.abs(z)<33||z%2===0)continue;
      const x=d*9;
      spills.push([x,.015,z,4.7,5.2,1,0x281c0e,0,-Math.PI/2]);
      for(const y of [.73,2.28,2.45])box(x,y,z,.39,.094,.39,0xd19c56,s.metal);
      box(x,2.51,z,.53,.13,.53,0x974128);
    }
  }
  for(const [x,z] of trees){
    if(Math.abs(x)>46)continue;
    for(let j=0;j<(s.small?46:97);j++){
      const angle=rng()*Math.PI*2,r=.5+rng()**2*7,size=.055+rng()*.146;
      const v=z+r*Math.sin(angle);
      if(Math.abs(v)<27.5)continue;
      leaves.push([x+Math.cos(angle)*r+rng()*1.7,.013,v,size,size*.55,1,
        j%3?0x8d7031:0xb79451,rng()*6,-Math.PI/2]);
    }
  }
  const leaf=new T.CircleGeometry(1,5);
  instances(s.root,leaf,new T.MeshLambertMaterial(),leaves,false);
  const map=paint(96,96,c=>{
    const g=c.createRadialGradient(48,48,3,48,48,48);
    g.addColorStop(0,'#ffffffe1');g.addColorStop(.5,'#ffffff37');g.addColorStop(1,'#ffffff00');
    c.fillStyle=g;c.fillRect(0,0,96,96);
  });
  instances(s.root,new T.PlaneGeometry(),new T.MeshBasicMaterial({map,transparent:true,depthWrite:false}),spills,false,false);
}
