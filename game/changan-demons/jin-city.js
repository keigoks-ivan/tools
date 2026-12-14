import * as T from 'three';
import { createArchitecture } from '../changan/architecture.js';
import { createMarket } from '../changan/market.js';
import { foliage, swifts, paint, instances } from '../changan/environment.js';
import { haze } from './breeze.js';

const {sin,cos,PI}=Math;
const sides=[-1,1],cedar=0x63352a,brass=0xd7a056;
export const site={bounds:[-60,57,-111,143],sky:{fog:0xc4937b,density:.0082,
  sun:0xffb66d,power:3.85,ambient:1.39,hemisphere:0xb1caff,earth:0xae7863,angle:[-55,19,-29]},build};

function horizon(s){
  const {sky,mats,item,wind}=s;
  sky.position.y=0;
  sky.material.map=mats.twilight;
  sky.material.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
      vec2 uvSky=vec2(vMapUv.x,.175+.78*(vMapUv.y-.5));
      uvSky.y=max(.19,uvSky.y);
      diffuseColor.rgb=mix(texture2D(map,uvSky).rgb*1.23,vec3(.63,.326,.182),1.-smoothstep(.185,.28,uvSky.y));
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.052,.067,.154),smoothstep(.51,.72,uvSky.y));`);
  };
  for(let layer=0;layer<3;layer++){
    const ridge=new T.PlaneGeometry(510,1,192,9),p=ridge.attributes.position;
    for(let i=0;i<p.count;i++){
      const z=p.getX(i),v=p.getY(i)+.5,a=z*.044+layer*2;
      const h=17+layer*11+sin(a)*6+5*sin(2.3*a)+2*sin(7.35*a)+s.rng()*3;
      p.setXYZ(i,-80-29*layer-v*13+s.rng()*3,h*v-2,z);
    }
    ridge.computeVertexNormals();
    item(ridge,new T.MeshStandardMaterial({color:0x423945,side:T.DoubleSide}),0,0,0).castShadow=false;
  }
  const water=new T.ShaderMaterial({uniforms:{clock:wind,clouds:{value:mats.twilight}},vertexShader:`
    varying vec3 v;void main(){v=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(v,1.);}`,
    fragmentShader:`varying vec3 v;uniform float clock;uniform sampler2D clouds;
    void main(){
      float a=sin(v.x*7.+sin(v.z*.92+clock)+clock)+sin(v.x*16.-clock*1.6+v.z*3.);
      vec3 ref=reflect(normalize(v-cameraPosition),normalize(vec3(a*.045,1.,.06*sin(v.z*3.+a))));
      vec3 sky=texture2D(clouds,vec2(.43+ref.z*.21,.22+ref.y*.67)).rgb;
      vec3 tone=mix(vec3(.023,.051,.086),sky,.22+.36*pow(1.-abs(ref.y),2.));
      tone+=vec3(.9,.45,.16)*smoothstep(1.63,2.,a);
      gl_FragColor=vec4(tone,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`});
  item(new T.PlaneGeometry(110,460).rotateX(-PI/2),water,113,-1,0).castShadow=false;
}

// Sewn field standards. Only the upper binding stays fixed to the crossbar.
function standards(s){
  const map=paint(256,512,c=>{
    c.fillStyle='#ffffff';c.fillRect(0,0,256,512);c.strokeStyle='#e2a441';
    c.lineWidth=6;for(const d of [11,22])c.strokeRect(d,d,256-2*d,512-2*d);
    c.translate(128,235);c.rotate(PI/4);
    for(const r of [59,46,13])c.strokeRect(-r,-r,r*2,r*2);
    for(let i=0;i<4;i++){
      c.rotate(PI/2);c.beginPath();c.arc(0,-42,26,0,PI);c.stroke();
    }
  });
  const geo=new T.PlaneGeometry(1.58,3.72,8,22).translate(0,-1.86,0);
  const cloth=new T.MeshStandardMaterial({map,side:T.DoubleSide,roughness:.88});
  cloth.onBeforeCompile=shader=>{
    shader.uniforms.time=s.wind;
    shader.vertexShader='uniform float time;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      float wave=instanceMatrix[3].z+time*3.4+position.y*2.2+position.x*3.1;
      transformed.z+=(sin(wave)*.16+.22)*(-position.y);
      transformed.x+=position.y*(.21+.07*sin(wave*.73));`);
    shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>','').replace('#include <color_fragment>',`
      #include <color_fragment>
      vec3 fabric=texture2D(map,vMapUv).rgb;
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(1.,.53,.13),1.-fabric.b);`);
  };
  const flags=[];
  for(const z of [-103,-82,-57,-34,-9,14,39,67,91,116,133]){
    for(const side of sides){
      const x=side*(z<-50?22:10),u=x-side*.85;
      s.rod([x,0,z],[x,6.6,z],.092,cedar);
      s.solid(x,z,.21,.21,6.6);
      s.rod([x+side*.23,6.1,z],[x-side*1.86,6.1,z],.055,brass,s.metal);
      s.oval(x,6.65,z,.115,.22,.115,brass,s.metal);
      flags.push([u,6.04,z,1,1,1,z>46?0xae271a:z>-33?0x234255:0x6e1526]);
      if(z!==-82&&z!==-57){
        s.rod([x,0,z+.62],[x,1.38,z+.62],.09,cedar);
        s.lamp(x,1.54,z+.62,2.48);
      }
    }
  }
  instances(s.root,geo,cloth,flags);
}

function encampment(s){
  const {box,oval,rod,metal,solid,mats}=s;
  const roofs=[],ends=[];
  const fabric=mats.cloth.clone();fabric.side=T.DoubleSide;
  const canvas=new T.CylinderGeometry(.43,3.45,2,12,3,true);
  const p=canvas.attributes.position;
  for(let i=0;i<p.count;i++){
    const v=(p.getY(i)+1)/2;
    p.setY(i,p.getY(i)-.22*sin(v*PI));
  }
  canvas.computeVertexNormals();
  const posts=[];
  for(const side of sides){
    for(const z of [124,112,78,43,17,-9,-30,-66,-96]){
      for(const k of [0,1]){
        const x=side*(k?51:z<-50?34:21);
        if(side>0&&k&&z===17)continue;
        const shade=z<-50?0xccb599:z<45?0xc3ba9b:0xf7d6a4;
        roofs.push([x,3.22,z,1,1,1,shade]);
        ends.push([x,1.13,z,1,1,1,shade]);
        solid(x,z,5.89,5.89,4.2);
        for(let j=0;j<12;j++){
          const a=j*PI/6;
          const X=x+3.13*sin(a),Z=z+3.13*cos(a);
          posts.push([X,1.13,Z,.055,2.28,.055,cedar]);
          rod([x+.44*sin(a),4.22,z+.44*cos(a)],[x+1.88*sin(a),3.04,z+1.88*cos(a)],.029,cedar);
          rod([x+1.88*sin(a),3.04,z+1.88*cos(a)],[x+3.49*sin(a),2.2,z+3.49*cos(a)],.029,cedar);
        }
        box(x,1.04,z+3.08,1.53,2.09,.12,0x251821,mats.cloth);
        for(const d of sides)box(x+d*.85,1.13,z+3.14,.25,2.23,.12,0xae3622,mats.cloth,0,0,d*.094);
        s.loop(x,2.15,z,3.15,.079,0x74261f);
        oval(x,4.25,z,.48,.16,.48,brass,metal);
        rod([x,4.32,z],[x,4.95,z],.081,cedar);
      }
    }
  }
  instances(s.root,canvas,fabric,roofs);
  instances(s.root,new T.CylinderGeometry(3.1,3.1,2.25,12),fabric,ends);
  instances(s.root,new T.CylinderGeometry(1,1,1,6),mats.wood,posts);
  for(const [x,z] of [[-31,87],[41,-18],[-27,-48],[0,-104]]){
    for(const d of sides){
      rod([x+d*1.36,0,z-.55],[x+d*1.36,3.65,z-.55],.132,cedar);
      box(x+d*1.36,.18,z-.55,.53,.38,.93,0x948275,mats.stone);
    }
    box(x,3.41,z-.55,3.4,.24,.34,cedar);
    rod([x,1.88,z-.97],[x,1.88,z+.02],1.13,0x922c16,mats.wood);
    rod([x,1.88,z+.01],[x,1.88,z+.09],1.025,0xf6cd88,mats.cloth);
    s.loop(x,1.88,z+.08,1.08,.058,brass,'z');
    for(let k=0;k<24;k++)oval(x+.93*sin(k*PI/12),1.88+.93*cos(k*PI/12),z+.11,.034,.034,.028,brass,metal);
    solid(x,z-.5,3.1,1.21,3.6);
  }
}

function courtyard(s){
  const {mats,box,rod,solid,rng}=s;
  const pavers=[],grass=[];
  for(let x=-13;x<=13;x++)for(let j=-5;j<=6;j++){
    const z=-87+j*3;
    pavers.push([x*3,.006,z,2.978,.026,2.97,rng()>.5?0xc3afa2:0xb9ac9d]);
  }
  const stone=mats.stone.clone();stone.color.setHex(0xfff2ed);
  instances(s.root,new T.BoxGeometry(),stone,pavers,false);
  // The parade ground has a compass medallion aligned with the two muster flags.
  for(const r of [3.41,3.65,7.8,8.1]){
    const ring=new T.RingGeometry(r,r+.109,100).rotateX(-PI/2);
    s.item(ring,new T.MeshStandardMaterial({color:0xd7b175,metalness:.25}),0,.033,-88);
  }
  for(let i=0;i<32;i++){
    const a=i*PI/16;
    box(6.91*sin(a),.035,-88+6.91*cos(a),.154,.013,i%4?.62:1.45,0xe0bb76,s.metal,a);
  }
  for(const sign of sides){
    for(let k=0;k<5;k++){
      const x=sign*(4+k*2.6);
      box(x,.17,-112,2.58,.34,2,0xc4b7a5,mats.stone);
      box(x,.1,-110.6,2.58,.2,1.1,0xc4b7a5,mats.stone);
    }
    for(const z of [-99,-75,51,85,125]){
      const x=sign*(z<0?18:7.9);
      for(let k=0;k<3;k++){
        const a=k*PI*2/3;
        rod([x+.69*sin(a),0,z+.69*cos(a)],[x-.25*sin(a),1.63,z-.25*cos(a)],.081,cedar);
      }
      s.oval(x,1.49,z,.55,.23,.55,0x5b4334,s.metal);
      s.loop(x,1.63,z,.51,.033,brass);
      s.lamp(x,1.81,z,4.6);solid(x,z,1.04,1.04,2);
    }
    for(let i=0;i<2300;i++){
      const x=sign*(6.7+Math.pow(rng(),1.8)*48),z=rng()*204-65;
      if(sin(.55*x-.2*z)+cos(z*.57)<.35)continue;
      const h=.1+.42*rng();
      grass.push([x,.005,z,.57,h,.57,i%2?0xe1b06c:0xa69967,rng()*PI]);
    }
  }
  const v=[];
  for(let i=0;i<14;i++){
    const x=rng()-.5,z=rng()-.5;
    v.push(x-.046,0,z,x+.046,0,z,x+.22,.3+rng(),z+.16);
  }
  const blade=new T.BufferGeometry();
  blade.setAttribute('position',new T.Float32BufferAttribute(v,3));blade.computeVertexNormals();
  instances(s.root,blade,new T.MeshStandardMaterial({side:T.DoubleSide}),grass,false);
  const palace=createArchitecture(T,s.root,mats);
  palace.tower(0,0);
  for(const sign of sides)palace.tower(sign*14,4);
  const crown=palace.finish();
  crown.position.set(0,0,-163);crown.scale.set(3.68,3.75,2.9);
}

function build(s){
  const {root,box,solid,mats,wind}=s;
  const soil=mats.dust.clone();
  soil.map=soil.bumpMap=mats.dust.map.clone();soil.map.repeat.set(74,118);
  soil.color.setHex(0xaea092);
  s.item(new T.PlaneGeometry(206,368).rotateX(-PI/2),soil,-45,0,0);
  horizon(s);
  const town=createArchitecture(T,root,mats),goods=createMarket(T,root,mats);
  const trees=[];
  for(const d of sides){
    for(const z of [116,70,24,-22,-68,-114]){
      town.tower(d*(d>0?97:69),z);
      if(d<0)town.wall(-68,z,46,PI/2);
    }
    for(const z of [132,91,53,25,0,-37,-73,-98]){
      const x=d*56;
      trees.push([x,z,9+s.rng()*5]);solid(x,z,.56,.56,5);
      if(z>40||z<-32)trees.push([d*64,z+4,12]);
    }
    for(const z of [87,35,-37]){
      goods.cart(d*44,z,d*.35);solid(d*44,z,3.4,5.3,3);
      goods.pile(d*48,z-3);solid(d*48,z-3,3,3,1.8);
    }
    for(const z of [136,104,63,37,-26]){
      const x=d*15;
      trees.push([x,z,8+s.rng()*4]);solid(x,z,.5,.5,5);
    }
    if(d===1)for(let k=-17;k<=22;k++){
      box(57.93,.46,k*6,.33,1.15,.33,0xb69975,mats.stone);
      box(57.93,.62,k*6+3,.17,.15,6,cedar);
    }
  }
  box(58,-.95,0,1,1.94,366,0xae835b,mats.stone);
  town.finish();goods.finish();
  for(const z of [-130,161]){
    const gate=createArchitecture(T,root,mats);
    gate.gate(0,0);
    for(const d of sides){
      gate.tower(d*16,0);gate.wall(d*38,0,38);gate.wall(d*9,0,4);
    }
    const group=gate.finish();group.position.z=z;group.scale.setScalar(z<0?2.48:1.84);
  }
  const grove=new T.Group();root.add(grove);
  foliage(grove,mats,trees,wind);
  for(const o of grove.children)if(o.material.alphaTest)o.material.color.setRGB(2.25,.84,.32);
  encampment(s);standards(s);courtyard(s);
  haze(s,'daming',s.small);
  for(const z of [78,-60])s.ticks.push(swifts(root,wind,0,18,z,1.4));
}
