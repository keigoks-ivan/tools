import * as T from 'three';
import { createArchitecture } from '../changan/architecture.js';
import { createMarket } from '../changan/market.js';
import { autumnGrove } from './liang-market.js';
import { river, freight, innerCourt } from './riverfront.js';
import { lanterns } from './festival.js';
import { swifts, instances, random, paint } from '../changan/environment.js';
import { haze } from './breeze.js';

// Compressed south–north axis. See STORY.md for the archaeological references.
const site={bounds:[-61,61,-119,190],sky:{fog:0xc6beb0,density:.0084,sky:0xf7ebdb,
  sun:0xffe0ad,power:3.56,ambient:1.92,hemisphere:0xbbd2ec,earth:0xb99b86,angle:[53,28,-29]}};

// Load the scanned surfaces only when entering Luoyang. Both banks share
// one material pair, disposed with this instance of the battlefield.
export async function easternCapital(){
  const loader=new T.TextureLoader();
  const [earth,rock]=await Promise.all(['dirt_floor','grey_stone_path'].map(async name=>{
    const [map,normalMap]=await Promise.all(['','_normal'].map(async suffix=>{
      const tex=await loader.loadAsync('./luo/'+name+suffix+'.jpg');
      tex.wrapS=tex.wrapT=T.RepeatWrapping;
      tex.anisotropy=4;
      return tex;
    }));
    map.colorSpace=T.SRGBColorSpace;
    return new T.MeshStandardMaterial({map,normalMap,roughness:.93});
  }));
  return {...site,build:s=>build(s,earth,rock)};
}

function avenue(s,soil,stone){
  const rng=random(431),tufts=[],gravel=[];
  soil.color.setHex(0xd6c9b6);
  soil.normalScale.setScalar(.64);
  stone.normalScale.setScalar(.74);
  stone.color.setHex(0xb3a58e);
  // Bake local contact shade in world space, after placing the street furniture.
  soil.aoMap=paint(1024,1024,c=>{
    c.fillStyle='#fff';c.fillRect(0,0,1024,1024);
    c.translate(512,512);c.scale(3.2,3.2);c.translate(0,-35);
    for(const {x,z,hx,hz} of s.blocks){
      c.save();c.translate(x,z);c.scale(hx+1.52,hz+1.52);
      const g=c.createRadialGradient(0,0,0,0,0,1);
      g.addColorStop(0,'#15100bea');g.addColorStop(.42,'#201a145c');g.addColorStop(1,'#34201400');
      c.fillStyle=g;c.fillRect(-1,-1,2,2);c.restore();
    }
  });
  soil.aoMap.colorSpace=T.NoColorSpace;
  soil.aoMap.channel=1;
  soil.onBeforeCompile=shader=>{
    shader.uniforms.noiseMap={value:s.mats.dust.map};
    shader.vertexShader='varying vec2 street;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      street=(modelMatrix*vec4(position,1.)).xz;`);
    shader.fragmentShader='varying vec2 street; uniform sampler2D noiseMap;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
      #include <map_fragment>
      float soil=texture2D(noiseMap,street*.054).r;
      float sand=texture2D(noiseMap,street*.43).g;
      float chips=texture2D(map,street.yx*.39).r;
      float x=abs(street.x+.17*sin(.31*street.y)+.14*soil);
      float outer=smoothstep(8.,14.,x+soil*3.);
      float track=min(abs(abs(x-3.45)-.79),abs(abs(x-6.3+.28*cos(street.y*.14))-.82));
      float rut=(1.-smoothstep(.038,.158,track+.06*sand))*(.88-.54*soil);
      float edge=exp(-2.*abs(abs(street.x)-11.65));
      float verge=1.-smoothstep(1.,6.,abs(x-17.)+1.5*soil);
      diffuseColor.rgb*=mix(vec3(1.,1.,1.07),vec3(.52,.63,.51),outer);
      diffuseColor.rgb*=.58+.85*soil+.4*sand+.55*chips;
      diffuseColor.rgb*=1.-.35*rut-.36*edge-.19*verge;
    `).replace('#include <roughnessmap_fragment>',`
      #include <roughnessmap_fragment>
      roughnessFactor=clamp(.95-.21*soil-.13*rut,.58,1.);`);
  };
  for(const [z,length] of [[145,236],[-120,186]]){
    const plane=new T.PlaneGeometry(256,length).rotateX(-Math.PI/2);
    const uv=plane.attributes.uv,contact=uv.clone(),pos=plane.attributes.position;
    for(let i=0;i<uv.count;i++)contact.setXY(i,.5+pos.getX(i)/320,.5-(z+pos.getZ(i)-35)/320);
    plane.setAttribute('uv1',contact);
    for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*43,uv.getY(i)*length/6);
    s.item(plane,soil,0,0,z).castShadow=false;
  }
  for(const d of [-1,1])for(const [first,last] of [[-115,-32],[32,190]]){
    const strip=new T.PlaneGeometry(1.21,last-first).rotateX(-Math.PI/2),uv=strip.attributes.uv;
    for(let i=0;i<uv.count;i++)uv.setY(i,uv.getY(i)*(last-first)/2.48);
    s.item(strip,stone,d*11.65,.009,(first+last)/2).castShadow=false;
    for(let z=first;z<last;z+=1.24){
      for(const x of [10.95,12.35])s.box(x*d,.015,z,.215,.074+rng()*.039,1.222,0x91846f,s.mats.stone);
    }
    for(let i=0;i<(last-first)*(s.small?6:12);i++){
      const z=first+rng()*(last-first),x=(12.46+7.8*rng()**2)*d;
      const size=.1+rng()*.33;
      if(Math.sin(z*.54+x*.74)+rng()>.27)tufts.push([x,-.018,z,size,size,size,
        i%3?0x8a863e:0xb9995c,rng()*6]);
      gravel.push([x-d*(.32+4*rng()),0,z,size*.19,size*.065,size*.1,0x886d51,rng()*6]);
    }
  }
  const blades=[];
  for(let j=0;j<13;j++){
    const a=j*2.4,x=.42*Math.sin(a),z=.42*Math.cos(a);
    blades.push(x-.057,0,z,x+.057,0,z,x*1.87,.22+rng()*.68,z*1.6);
  }
  const turf=new T.BufferGeometry();
  turf.setAttribute('position',new T.Float32BufferAttribute(blades,3));turf.computeVertexNormals();
  instances(s.root,turf,new T.MeshLambertMaterial({side:T.DoubleSide}),tufts,false);
  instances(s.root,new T.OctahedronGeometry(),s.plain,gravel,false);
}

function build(s,earth,rock){
  const {root,mats,box,solid,rng}=s;
  const town=createArchitecture(T,root,mats),goods=createMarket(T,root,mats);
  const bank=27,trees=[],posts=[],offset=random(376),f=lanterns(s,'luoyang');
  // The two rows of lamps have separate reflections, broken by the current.
  function lantern(x,z,y){
    box(x,y+.63,z,.48,.85,.48,0xc7a779,s.plain);
    for(const h of [.19,1.06])box(x,y+h,z,.65,.093,.65,0x532e23);
    for(const a of [-.24,.24])for(const b of [-.24,.24])box(x+a,y+.63,z+b,.04,.88,.04,0x77341d);
    box(x,y+.094,z,.29,.2,.29,0x482d20);
    for(const h of [.31,.96])box(x,y+h,z,.51,.032,.51,0x875027);
  }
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
    for(let z=-109;z<199;z+=22){
      if(Math.abs(z)>36)town.wall(side*67,z,22,Math.PI/2);
    }
    // Stand the houses back from the landing, tents and both mission approaches.
    for(const [width,z] of [[44,-91],[56,-53],[31,51],[31,66],[31,87],[31,102],[31,117],[43,134],[27,164],[29,179]]){
      const x=side*width+(z>=164&&side>0?2:0);
      town.shop(x,z,14,7,-side*Math.PI/2,Math.abs(z+side)%7);
      solid(x,z,7,14,4.5);
      if(z===164)shopfront(s,goods,x,side<0?162:167,side,side<0?0:5);
      if(z===179)shopfront(s,goods,x,side<0?177:181,side,side<0?1:7);
    }
    for(const z of [-75,71,161])town.tower(side*67,z);
    for(const z of [-68,-40,43,103,151]){
      const x=side*51;
      goods.cart(x,z,side*.27);solid(x,z,3,5,2.7);
      goods.pile(x+side*5,z-3);solid(x+side*5,z-3,3.4,3,1.6);
    }
    for(let z=-109;z<184;z+=11){
      if(Math.abs(z)<33)continue;
      const x=side*(15+(z>=155?1.9:4)*rng());
      const v=z+(offset()-.5)*5;
      trees.push([x,v,8+rng()*6]);solid(x,v,.55,.55,5);
      if(z%2===0)trees.push([side*63,z,9+rng()*6]);
      const u=side*14;
      if(z%2!==0){
        const post=side*10.1,lampZ=z>46?z+side*3:z;
        posts.push([post,lampZ]);
        box(post,.31,lampZ,1.06,.62,1.06,0xa09683,mats.stone);
        box(post,1.58,lampZ,.22,2.1,.22,0x6b261c);
        lantern(post,lampZ,2.51);solid(post,lampZ,1,1,3.8);
        const pile=side*(z>=155?16:z>34&&z<125?25:32);
        goods.pile(pile,z+4);solid(pile,z+4,2.1,1.9,1.6);
      }
      if((Math.abs(z)<80&&z%2===0)||z===166||z===100){
        f.standard(u,0,z,6.2,side);solid(u,z,.18,.18,5);
      }
    }
  }
  waystations(s,f,goods);
  bridgeLamps(s,f);
  freight(s,lantern);causeway(s,trees,posts);f.finish();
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
  autumnGrove(s,trees,[0x506336,0x9a973f,0x6c7942,0x718050,0x819054]);
  avenue(s,earth,rock);
  acts(s);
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
  // Roofs beyond Dingding Gate keep the exit from looking onto the edge of the ground.
  const suburb=createArchitecture(T,root,mats);
  for(const d of [-1,1]){
    suburb.shop(10*d,237,18,6,-d*Math.PI/2,1);
    for(let k=0;k<4;k++){
      const z=213+k*9;
      box(d*6,1.57,z,.21,3.14,.21,0x653523);
      box(d*6,3.44,z,.79,.92,.79,0xffbd64,s.light);
      for(const y of [2.95,3.97])box(d*6,y,z,.95,.14,.95,0x392921);
    }
  }
  suburb.tower(0,256);
  const outskirts=suburb.finish();
  s.ticks.push((t,r,p)=>{outskirts.visible=p.z>66});
  const hall=createArchitecture(T,root,mats);
  hall.tower(0,0);
  const palace=hall.finish();palace.scale.set(5.4,3.7,3);palace.position.set(0,-20.1,-179);
  innerCourt(s,-134,-179,2.45);
  haze(s,'daming',s.small);
  s.ticks.push(swifts(root,s.wind,0,18,4,1.7),swifts(root,s.wind,4,15,120,1.12));
}

// Props that make the acts read differently. Nothing here stands on the avenue
// (|x|<10), the bridge, the landings or the ritual courtyard; spilled rice is a scatter of grains.
function acts(s){
  const {box,oval,solid,mats}=s,r=random(918);
  // Act one: grain that did not reach the granary, piled and spilled beside the carter's road.
  for(const d of [-1,1])for(let k=0;k<5;k++){
    const x=d*(12.9+.5*r()),z=94.5+k*11.4;
    for(const [u,v,lift] of [[-.4,-.25,0],[.4,-.2,0],[0,.45,0],[0,0,.4]]){
      oval(x+u,.2+lift,z+v+.1*r(),.42,.23,.3,[0xd6c08e,0xc4ac78,0xe0cf9f][(k+(u>0?1:0))%3],mats.cloth);
    }
    solid(x,z,1.7,1.3,.9);
  }
  for(let i=0;i<9;i++){
    const x=(i%2?-1:1)*(1.5+4.5*r()),z=88+i*6.4+2*r(),w=.5+.7*r();
    for(let j=0;j<34;j++){
      const a=r()*6.28,q=w*(.2+1.3*r());
      oval(x+q*Math.cos(a),.02,z+q*Math.sin(a)*.8,.045+.02*r(),.025,.035,j%3?0xe2c98a:0xf0dca4,s.plain);
    }
  }
  // Act three: black lacquered armour on stands before the palace gate.
  const K=1.4;
  for(const d of [-1,1])for(const n of [13.5,20.5,27.5]){
    const x=d*n,z=-123;
    const bx=(u,y,v,w,h,e,c,m,a=0,b=0,g=0)=>box(x+u*K,y*K,z+v*K,w*K,h*K,e*K,c,m,a,b,g);
    const bo=(u,y,v,w,h,e,c,m)=>oval(x+u*K,y*K,z+v*K,w*K,h*K,e*K,c,m);
    for(const k of [-1,1]){bx(k*.72,1.05,0,.09,2.1,.1,0x1b1613,mats.wood);bx(k*.72,.04,0,.12,.08,.9,0x1b1613,mats.wood)}
    bx(0,2.02,0,1.6,.08,.1,0x1b1613,mats.wood);bx(0,1.0,0,1.5,.06,.08,0x1b1613,mats.wood);
    for(let i=0;i<5;i++)bx(0,.82+i*.2,0,.7,.17,.28,i%2?0x2b282e:0x201e23,mats.stone);
    for(const k of [-1,1]){bx(k*.46,1.52,0,.3,.2,.3,0x2b282e,mats.stone,0,0,-k*.35);bx(k*.4,1.0,.2,.12,.5,.12,0x2b282e,mats.stone)}
    for(const y of [.9,1.1,1.3])bx(0,y,.15,.5,.03,.02,0x8a2c20,mats.cloth);
    bo(0,1.82,0,.2,.18,.2,0x2b282e,mats.stone);bx(0,2.04,0,.05,.2,.05,0x9a2d20,mats.cloth);
    solid(x,z,2.2,1.2,2.9);
  }
}

function shopfront(s,goods,x,z,d,type){
  const {rod,solid,mats}=s;
  const outer=x-8.2*d,inner=x-3.9*d;
  const canopy=new T.PlaneGeometry(4.3,6,10,34).rotateX(-Math.PI/2);
  const p=canopy.attributes.position,tones=[];
  for(let i=0;i<p.count;i++){
    const u=.5-d*p.getX(i)/4.3,v=p.getZ(i);
    const sag=.24*Math.sin(Math.PI*u)+.12*u*(1-v*v/9);
    p.setY(i,3.03-.68*u-sag+.035*Math.cos(v*13));
    tones.push(...(Math.abs(v)>2.65&&Math.abs(v)<2.9?[2.1,1.8,1.4]:[1,1,1]));
  }
  canopy.setAttribute('color',new T.Float32BufferAttribute(tones,3));
  canopy.computeVertexNormals();
  const cloth=mats.cloth.clone();
  cloth.color.setHex(({0:0x965534,1:0x456363,5:0xb48953,7:0x813826})[type]);
  cloth.vertexColors=true;cloth.side=T.DoubleSide;
  s.item(canopy,cloth,(outer+inner)/2,0,z);
  for(const k of [-1,1]){
    const v=z+2.92*k;
    rod([outer,0,v],[outer,2.45,v],.075,0x503024);
    solid(outer,v,.17,.17,2.45);
    rod([outer,2.32,v],[inner,3,v],.057,0x603524);
  }
  rod([outer,2.21,z-3.2],[outer,2.21,z+3.2],.065,0x603524);
  goods.stall(outer+d,z,-d*Math.PI/2,type);
  solid(outer+d,z,1,2.9,1.25);
}

// Story props sit beside the order circles. The west quay receives grain,
// while the east quay has dyed cloth and the north camp keeps the ledger.
function waystations(s,f,goods){
  const {box,rod,solid,mats,metal}=s;
  const shades=[],sides=[-1,1];
  // Schematic of the river crossing displayed at the command tables.
  const chart=paint(384,224,c=>{
    c.fillStyle='#edcd90';c.fillRect(0,0,384,224);
    c.strokeStyle='#a97742';c.lineWidth=1.4;
    for(let x=12;x<380;x+=24)for(let y=12;y<210;y+=24)c.strokeRect(x,y,24,24);
    c.strokeStyle='#47716d';c.lineWidth=17;c.beginPath();c.moveTo(0,114);
    c.bezierCurveTo(130,163,232,60,384,97);c.stroke();
    c.strokeStyle='#794324';c.lineWidth=6;c.strokeRect(114,23,156,56);
    for(const x of [181,203]){c.beginPath();c.moveTo(x,80);c.lineTo(x,224);c.stroke()}
    c.fillStyle='#a21f12';
    for(const [x,y] of [[91,162],[261,129],[201,52]])c.fillRect(x,y,16,16);
  });
  const parchment=new T.MeshLambertMaterial({map:chart,emissive:0x523c19,side:T.DoubleSide});
  function shelter(x,z,color){
    shades.push([x,0,z,1,1,1,color]);
    for(const d of sides){
      for(const k of sides){
        const u=x+3.15*d,v=z+1.86*k;
        rod([u,0,v],[u,3.41,v],.102,0x633224);
        box(u,.22,v,.38,.44,.38,0x988474,mats.stone);
        solid(u,v,.38,.38,3.4);
        rod([u,3.21,v],[u-.72*d,3.21,v],.055,0x693328);
        f.lamp(u-.65*d,2.83,v,.205,0xb59271);
      }
      rod([x-3.59,3.34,z+1.86*d],[x+3.59,3.34,z+1.86*d],.089,0x653022);
      rod([x+d*3.15,3.35,z-1.86],[x+d*3.15,3.35,z+1.86],.082,0x713326);
      rod([x+d*3.15,3.34,z],[x+d*3.15,4.47,z],.081,0x673621);
    }
    rod([x-3.76,4.46,z],[x+3.76,4.46,z],.077,0x623625);
    box(x,.49,z,4.98,.16,1.4,0x883e22);
    solid(x,z,5.03,1.49,1.54);
    for(const d of sides)for(const k of sides)box(x+2.23*d,.22,z+.52*k,.16,.49,.16,0x5e3022);
    if(z<0){
      s.item(new T.PlaneGeometry(3.84,2.24),parchment,x,2.04,z-.56);
      for(const h of [.9,3.18])rod([x-2.07,h,z-.56],[x+2.07,h,z-.56],.065,0x45210d);
      for(const d of sides){
        rod([x+d*1.68,3.18,z-.56],[x+d*1.68,4.47,z],.027,0x684627);
        for(let j=0;j<4;j++)rod([x+1.42*d,.664,z-.33+j*.22],[x+2.14*d,.664,z-.33+j*.22],.092,0xf5db97,mats.cloth);
        f.standard(x+d*4.41,0,z,5.46,d);solid(x+d*4.41,z,.24,.24,5.46);
      }
      for(let i=0;i<5;i++)box(x,.62+i*.107,z+.1,1.26,.1,.61,i%2?0xbd8c44:0xab4422,mats.cloth,i*.026);
      return;
    }
    for(let j=-2;j<=2;j++){
      const u=x+j*.9;
      for(let k=0;k<3;k++){
        const y=.74+(k===2?.34:0),v=z+(k-1)*.32-(k===2?.48:0);
        if(x<0)s.oval(u,y,v,.49,.23,.33,j%2?0xcd9a60:0xb79369,mats.cloth);
        else rod([u-.41,y,v],[u+.41,y,v],.162,[0x923626,0xe0bd7f,0x24505a][k],mats.cloth);
        for(const d of sides)box(u+d*.26,y,v,.046,x<0?.446:.33,x<0?.59:.32,0x78542f);
      }
    }
  }
  shelter(-31,142,0x9a3824);shelter(32,149,0x365869);
  shelter(-40,32,0xa15f2d);shelter(41,33,0x294659);
  shelter(40,-68,0x873328);shelter(-42,-60,0x344555);
  const shade=new T.PlaneGeometry(7.33,5.3,26,24).rotateX(-Math.PI/2);
  const p=shade.attributes.position,tones=[];
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),z=p.getZ(i),u=Math.abs(z),v=Math.min(u,2);
    p.setXYZ(i,x,4.59-v*.55-.18*Math.sin(v*1.57)+.035*Math.cos(11*x)-Math.max(0,u-2)*.91,
      Math.sign(z)*(v+Math.max(0,u-2)*.15));
    const stripe=u>2.33&&u<2.61||Math.abs(x)>3.31;
    tones.push(...(stripe?[2.2,4.3,3.1]:[1,1,1]));
  }
  shade.setAttribute('color',new T.Float32BufferAttribute(tones,3));shade.computeVertexNormals();
  const silk=mats.cloth.clone();silk.vertexColors=true;silk.side=T.DoubleSide;
  instances(s.root,shade,silk,shades);
  for(const d of sides){
    for(const z of [128,151]){
      const x=d*29;
      goods.cart(x,z,0);solid(x,z,2.18,4.42,2.1);
    }
    for(const z of [97,116,156,174,-37,-69]){
      f.standard(36*d,0,z,8.2,-d);solid(36*d,z,.2,.2,8.2);
    }
    // Landing platforms and mooring bollards stay on the water side.
    for(const n of [37,59]){
      const x=n*d;
      for(let i=-7;i<=7;i++)box(x+i*.4,-.067,25.35,.392,.125,3.55,i%3?0x7d4f35:0x956447);
      for(const sign of sides){
        const u=x+sign*2.62;
        rod([u,-1.73,23.88],[u,1.12,23.88],.18,0x5c3828);
        for(let i=0;i<5;i++)rod([u,.46+i*.081,23.88],[u,.53+i*.081,23.88],.205,0xad874f,mats.cloth);
        box(u,1.15,23.88,.39,.09,.39,0xab8051,metal);
      }
      for(const k of [-1,0,1]){
        box(x+k,.42,25.54,.95,.84,1.04,k?0xae8359:0x704722);
        for(const u of [-.29,.29])box(x+k+u,.43,25.54,.066,.881,1.071,0x533821);
      }
    }
    for(const z of [-112,-100,-88]){
      f.beacon(12*d,0,z,2.27,.53);
      solid(12*d,z,.91,.91,2.9);
    }
  }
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
      f.lamp(end,h-1.27,z,.32,sign===1?0xbc7e6e:0xc3a580);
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
      float stains=texture2D(dust,world*.155+fine*.069).r;
      diffuseColor.rgb*=(.52+seed*.34+grain*.15+fine*.79+stains*.35)*(1.-.45*wet);
      diffuseColor.rgb*=mix(vec3(1.),vec3(.51,.53,.39),smoothstep(.31,.52,stains+.28*rail));
      diffuseColor.rgb*=1.-.38*rail-.13*wear-.47*grout*min(1.,.057/max(.001,aa));
      diffuseColor.rgb+=vec3(.048,.036,.021)*smoothstep(.013,.023,joint)*(1.-smoothstep(.023,.05,joint));
    `).replace('#include <roughnessmap_fragment>',`
      #include <roughnessmap_fragment>
      roughnessFactor=mix(.9,.61,wet);`).replace('#include <opaque_fragment>',`
      vec3 ray=normalize(vec3(world.x,0.,world.y)-cameraPosition);
      vec3 reflected=reflect(ray,normalize(vec3(.072*(fine-.21),1.,.04*(coarse-.22))));
      vec2 post=world+reflected.xz*1.82/max(.025,reflected.y);
      float glow=exp(-1.48*abs(abs(post.x)-9.)-.38*abs(mod(post.y+4.,8.)-4.))*step(abs(post.y),27.);
      float sunset=pow(max(0.,dot(reflected,normalize(vec3(53.,28.,-29.)))),69.);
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
function causeway(s,trees,posts){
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
  }
  for(const [x,z] of posts){
    spills.push([x,.015,z,4.7,5.2,1,0x281c0e,0,-Math.PI/2]);
    for(const y of [.73,2.28,2.45])box(x,y,z,.39,.094,.39,0xd19c56,s.metal);
    box(x,2.51,z,.53,.13,.53,0x974128);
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
