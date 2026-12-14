import * as T from 'three';
import { createArchitecture } from '../changan/architecture.js';
import { random, instances, skyRing, paint } from '../changan/environment.js';
import { blend, relief, channel, tracks, along, camps, forts, shrines, dist } from './land.js';

const {sin,cos,min,max,abs,PI}=Math;
const tau=PI*2;
const color=hex=>new T.Color(hex);

// Each tree has a woody core and several intersecting, irregular leaf sprays.
// Paint once at load, then instance the canopies by terrain chunk.
function canopy(pine){
  const rng=random(pine?4097:352);
  const map=paint(256,320,c=>{
    const limb=(x,y,u,v,w)=>{
      c.strokeStyle='#664c32';c.lineCap='round';c.lineWidth=w;
      c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.stroke();
    };
    limb(128,319,130,pine?33:115,pine?8:12);
    const clusters=[];
    for(let i=0;i<100;i++){
      const angle=rng()*tau,d=Math.sqrt(rng());
      const y=pine?23+i*2.29:129+90*d*sin(angle);
      const x=128+(pine?(y*.43+7)*cos(angle):91*d*cos(angle));
      const r=pine?7+y*.064:12+rng()*16;
      clusters.push({x,y,r});limb(129,y+(pine?-12:49),x,y,3);
    }
    for(const {x,y,r} of clusters.sort((a,b)=>b.y-a.y)){
      const value=(1-y/450)*.6+.18;
      for(let j=0;j<110;j++){
        const a=rng()*tau,w=r*Math.sqrt(rng()),dx=w*cos(a),dy=w*sin(a)+abs(dx)*(pine?.42:0);
        const tone=Math.round(max(48,min(255,255*(value-.19*dy/r+.42*rng()-.17))));
        c.fillStyle='rgb('+tone+','+tone+','+tone+')';
        c.beginPath();c.ellipse(x+dx,y+dy,2+rng()*4,1+rng()*3,a,0,tau);c.fill();
      }
    }
  });
  const mat=new T.MeshBasicMaterial({map,side:T.DoubleSide,alphaTest:.45});
  return mat;
}

// Chunk the relief so most triangles and foliage lie outside the view frustum.
function uplands(scene,mats,small){
  const ground=mats.dust.clone();
  ground.map=ground.bumpMap=mats.dust.map.clone();
  ground.map.repeat.set(6,6);
  ground.vertexColors=true;ground.color.setScalar(1.55);ground.bumpScale=.16;
  ground.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
      #include <map_fragment>
      float r=texture2D(map,vMapUv*3.2).r;
      float m=texture2D(map,vec2(vMapUv.y,vMapUv.x)*.55).b;
      float cut=smoothstep(.12,.46,r+.38*m);
      diffuseColor.rgb*=.71+.62*cut;
      float face=1.-max(0.,inverseTransformDirection(normalize(vNormal),viewMatrix).y);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.22,.217,.197)*(.22+1.25*r),smoothstep(.12,.32,face));
    `);
  };
  const leaves=canopy(false),evergreen=canopy(true);
  const crown=new T.PlaneGeometry().translate(0,.5,0);
  const shadow=new T.MeshBasicMaterial({transparent:true,depthWrite:false,map:paint(64,64,c=>{
    const g=c.createRadialGradient(32,32,2,32,32,32);
    g.addColorStop(0,'#191203b8');g.addColorStop(1,'#161c1000');c.fillStyle=g;c.fillRect(0,0,64,64);
  })});
  const shade=new T.PlaneGeometry().rotateX(-PI/2);
  const leafColors=[0x738443,0x62864e,0x9ca750,0xcb962a,0x4b7d50,0xa8b451,0xc97e38];
  const deep=color(0x385540),grass=color(0xaabe62),stone=color(0x6a6a65),road=color(0xe5c797);
  const sand=color(0xd79e61),bank=color(0xa89d7b),snow=color(0xeff4f7),tint=new T.Color();
  const cells=small?52:70,size=48;
  const heights=new Map();
  // Interpolate the exact triangles used by the terrain mesh, including on
  // coarse mobile grids. Props and feet must not hover over steep banks.
  function floor(x,z){
    const i=Math.floor(x/size),j=Math.floor(z/size),pos=heights.get(i*10+j);
    if(!pos)return relief(x,z).h;
    const u=(x-i*size)*cells/size,v=(z-j*size)*cells/size;
    const col=min(cells-1,Math.floor(u)),row=min(cells-1,Math.floor(v)),a=u-col,b=v-row;
    const k=row*(cells+1)+col,low=k+cells+1;
    return a+b<1?(1-a-b)*pos.getY(k)+a*pos.getY(k+1)+b*pos.getY(low):
      (a+b-1)*pos.getY(low+1)+(1-a)*pos.getY(low)+(1-b)*pos.getY(k+1);
  }
  for(let i=-5;i<=5;i++)for(let j=-3;j<=2;j++){
    const rng=random(18267+100*i+j),x0=i*size,z0=j*size;
    const tile=new T.PlaneGeometry(size,size,cells,cells).rotateX(-PI/2);
    const p=tile.attributes.position,colors=[];
    for(let k=0;k<p.count;k++){
      const x=p.getX(k)+x0+24,z=p.getZ(k)+z0+24;
      const {h,rough,b,water,desert,road:d}=relief(x,z);
      p.setY(k,h);
      tint.copy(deep).lerp(grass,blend(.12,.85,b)*.65+.27)
        .lerp(stone,blend(1.7,6,h)).lerp(sand,desert)
        .lerp(bank,1-blend(0,1.65,water)).lerp(road,(1-blend(.72,1.72,d))*blend(-.1,.7,water))
        .lerp(snow,blend(10,18,h+rough*3)*(1-desert));
      tint.multiplyScalar(.66+.39*rough+.14*b);
      colors.push(tint.r,tint.g,tint.b);
    }
    tile.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    tile.computeVertexNormals();
    heights.set(i*10+j,p);
    const mesh=new T.Mesh(tile,ground);mesh.position.set(x0+24,0,z0+24);
    mesh.receiveShadow=true;scene.add(mesh);
    const shadows=[],deciduous=[],pines=[];
    for(let k=0;k<(small?470:830);k++){
      const x=x0+rng()*size,z=z0+rng()*size;
      const {road,water,town,b,desert}=relief(x,z),h=floor(x,z);
      if(h>8||water<.8||road<2.25||town<.25||rng()>b*1.82-.2-desert*.98)continue;
      const conifer=h>1.85||z<-46;
      const height=(.98+rng()*1.86)*(conifer?1.17:1),a=tau*rng();
      const list=conifer?pines:deciduous;
      const c=conifer?(k%2?0x386849:0x518056):leafColors[Math.floor(rng()*leafColors.length)];
      shadows.push([x,h+.08,z,1.49*height,1,1.14*height]);
      for(let m=0;m<3;m++)list.push([x,h-.24,z,height*.84,height,1,c,a+PI*m/3,m===1?.22:-.18]);
    }
    instances(scene,shade,shadow,shadows,false,false);
    instances(scene,crown,leaves,deciduous,false,false);
    instances(scene,crown,evergreen,pines,false,false);
  }
  return floor;
}

function river(scene,mats){
  const drift={value:0};
  const water=new T.ShaderMaterial({
    uniforms:{drift,clouds:{value:mats.sky}},vertexShader:`
    varying vec3 v;
    void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`uniform float drift;uniform sampler2D clouds;varying vec3 v;
    void main(){
      float t=drift;
      vec2 p=v.xz;
      float a=sin(3.1*p.y+sin(2.*p.x+t)+t*1.1)+.45*sin(p.y*11.+t*2.+p.x*3.);
      float b=sin(p.x*4.+a-t)+sin(p.y*21.+p.x*3.+t*1.5);
      vec3 eye=normalize(v-cameraPosition);
      vec3 r=reflect(eye,normalize(vec3(.07*a,1.,.038*b)));
      vec3 sky=texture2D(clouds,vec2(.43+.35*r.x,.4+.37*r.y)).rgb;
      vec3 rgb=mix(vec3(.012,.093,.11),vec3(.048,.208,.225),a*.25+.5);
      rgb=mix(rgb,sky,.07+.36*pow(1.-abs(r.y),2.));
      rgb+=vec3(.65,.55,.38)*pow(max(dot(r,normalize(vec3(.63,.34,-.69))),0.),180.);
      gl_FragColor=vec4(mix(rgb,vec3(.69,.73,.73),smoothstep(70.,164.,distance(cameraPosition,v))),1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`});
  scene.add(new T.Mesh(new T.PlaneGeometry(650,340).rotateX(-PI/2),water));
  return drift;
}

function structures(scene,mats,floor){
  // Reuse our detailed Tang tower and bracketed gate at miniature scale.
  const model=new T.Group(),a=createArchitecture(T,model,mats);
  a.tower(0,0);
  const watch=a.finish();
  a.gate(0,0);
  const doors=a.finish();
  const halls=[];
  for(const f of forts){
    const precinct=new T.Group();
    precinct.position.set(f.x,.62,f.z);
    precinct.rotation.y=f.yaw;
    const scale=f.id==='changan'||f.id==='luoyang'?.37:.29;
    const palace=watch.clone(),front=doors.clone();
    palace.position.set(0,0,-1.4);
    palace.scale.set(scale,scale*.87,scale);
    front.position.set(0,0,4.56);front.scale.setScalar(.219);
    precinct.add(palace,front);
    scene.add(precinct);
    halls.push(precinct);
  }
  const rng=random(742),boxes=[],poles=[],tiles=[],tips=[],fields=[],rocks=[];
  const wood=0x7f3420,wall=0xe2c698,tile=0x273139;
  function roof(x,y,z,w,d,h,shade=tile){
    for(const side of [-1,1]){
      for(let i=0;i<3;i++){
        const frac=(i+.5)/3,angle=[.61,.43,.22][i];
        const lift=[.8,.41,.13][i]*h;
        tiles.push([x,y+lift,z+side*d*.5*frac,w*(.77+.25*frac),.105,d*.195,shade,0,side*angle]);
      }
      tips.push([x+side*w*.39,y+h+.12,z,.34,.1,.13,0xc89752,0,0,side*.72]);
    }
    tiles.push([x,y+h,z,w*.79,.15,.15,shade]);
  }
  for(const f of forts){
    const base=boxes.length,pt=poles.length,top=tiles.length,fin=tips.length;
    const capital=['changan','luoyang'].includes(f.id);
    const trim=['dunhuang','liangzhou'].includes(f.id)?0xbd885a:wall;
    const glaze=capital?0x1c373b:tile;
    function hall(x,y,z,w,d,h){
      boxes.push([x,y+.1,z,w+.18,.22,d+.22,0xb9a68b],[x,y+.48*h,z,w*.91,h*.91,d*.9,wood]);
      for(const sign of [-1,1]){
        boxes.push([x,y+h*.85,z+sign*d*.48,w,.12,.12,0xe59745]);
        for(let k=-2;k<=2;k++)poles.push([x+k*w*.23,y+h*.52,z+sign*d*.49,.105,h,.105,0xb9361c]);
      }
      roof(x,y+h,z,w+.89,d+.79,.31*d,glaze);
    }
    boxes.push([0,.41,0,11.42,.59,9.86,0x8a775c],[0,1.11,4.55,1.49,1.32,.4,0x783022]);
    for(let i=-10;i<=10;i++){
      boxes.push([i*.52,1.92,-4.61,.32,.31,.4,trim]);
      if(abs(i)>2)boxes.push([i*.52,1.94,4.55,.32,.31,.4,trim]);
    }
    for(const side of [-1,1]){
      for(let k=-8;k<=8;k++)boxes.push([side*5.32,1.94,k*.51,.39,.31,.3,trim]);
      boxes.push([side*3.1,.67,4.75,4.64,.37,.35,0x8c7461]);
      poles.push([side*1.54,1.59,5.08,.075,2.7,.075,wood]);
      boxes.push([side*1.54,2.45,5.08,.48,.95,.057,0xab2014]);
    }
    for(const side of [-1,1]){
      boxes.push([side*5.32,1.1,0,.37,1.36,9.4,trim],[side*3.05,1.1,4.55,4.6,1.36,.39,trim]);
      boxes.push([side*5.32,1.86,0,.5,.14,9.4,glaze],[side*3.05,1.86,4.55,4.6,.14,.5,glaze]);
      for(const z of [-4.45,4.45]){
        boxes.push([side*5.25,1.32,z,1.19,1.76,1.26,trim]);
        hall(side*5.25,2.14,z,1.15,1.1,.72);
      }
      for(let j=0;j<4;j++)for(let k=0;k<2;k++){
        const x=side*(2.35+k*1.55),z=2.9-1.81*j;
        boxes.push([x,1,z,1.24,.68,.89,j%2?trim:wood]);
        roof(x,1.4,z,1.63,1.32,.36);
      }
    }
    boxes.push([0,1,-4.62,10.5,1.42,.41,trim]);
    for(let i=-5;i<=5;i++)boxes.push([i*.104,1.08,4.78,.06,.99,.09,0x511e13]);
    for(const side of [-1,1])for(let k=0;k<3;k++)
      boxes.push([side*3.25,.96+k*.32,4.76,4.04,.036,.07,0xab9168]);
    for(const group of [boxes,poles,tiles,tips]){
      const offset=group===boxes?base:group===poles?pt:group===tiles?top:fin;
      for(let k=offset;k<group.length;k++){
        const row=group[k],x=row[0],z=row[2];
        row[0]=f.x+x*cos(f.yaw)+z*sin(f.yaw);
        row[2]=f.z-x*sin(f.yaw)+z*cos(f.yaw);
        row[7]=f.yaw;
      }
    }
  }
  for(const s of shrines){
    for(let k=0;k<5;k++){
      const y=.48+k*1.15,w=2.22-.28*k;
      boxes.push([s.x,y+.44,s.z,w,.97,w,wood]);
      roof(s.x,y+.96,s.z,w+1,w+1,.39,0x344843);
    }
    poles.push([s.x,6.76,s.z,.1,1.59,.1,0xe7b35d]);
  }
  for(const r of tracks){
    let left=null;
    for(let t=0;t<=r.d;t+=.25){
      const p=along(r,t/r.d);
      if(channel(p.x,p.z)<1.3){left??=t;continue}
      if(left===null)continue;
      const at=along(r,(t+left)/2/r.d),len=t-left,yaw=Math.atan2(-r.az,r.ax);
      boxes.push([at.x,.32,at.z,len,.39,3.46,0x8e5135,yaw]);
      for(let k=left;k<t;k+=.38){
        const q=along(r,k/r.d);
        boxes.push([q.x,.51,q.z,.36,.06,3.46,0xc28d58,yaw]);
      }
      for(const side of [-1,1]){
        boxes.push([at.x-r.az*1.68*side,1.1,at.z+r.ax*1.68*side,len,.103,.13,wood,yaw]);
        for(let k=left;k<t;k+=1.47){
          const q=along(r,k/r.d);
          poles.push([q.x-r.az*1.68*side,.39,q.z+r.ax*1.68*side,.19,1.82,.19,wood]);
        }
      }
      left=null;
    }
  }
  for(let k=0;k<3200;k++){
    const x=rng()*415-189,z=rng()*218-105;
    const g=relief(x,z);
    if(g.water<-.5||g.road<1.9||g.town<1)continue;
    if(g.h<.55&&g.water>3&&g.desert<.25&&g.road>4&&g.road<8&&g.town>3){
      for(let j=-7;j<=7;j++)fields.push([x+j*.19,.5,z,.17,.035,2.15,k%3?0xa58741:0x738538]);
    }else if(g.h>3||g.water<.7){
      const h=.44+1.58*rng();
      rocks.push([x,floor(x,z)-.38*h,z,h*1.2,h,h*.81,g.desert>.3?0xb46c43:0x6f7164,rng()*6,.32]);
    }
  }
  const box=new T.BoxGeometry(),mat=new T.MeshStandardMaterial({roughness:.86});
  for(const parts of [boxes,tiles,tips,fields])instances(scene,box,mat,parts,parts!==fields);
  instances(scene,new T.CylinderGeometry(.5,.54,1,7),mat,poles);
  instances(scene,new T.DodecahedronGeometry(.75),mat,rocks);
  return halls;
}

export function landscape(mats,small){
  const scene=new T.Scene();
  scene.background=color(0xdce2df);
  scene.fog=new T.FogExp2(0xdce1db,.012);
  const sky=skyRing(scene,mats);
  const sun=new T.DirectionalLight(0xffe2b5,3.25);
  const fill=new T.HemisphereLight(0xe2eeff,0xbda582,1.83);
  sun.castShadow=true;
  const s=small?1024:2048;
  sun.shadow.mapSize.set(s,s);
  Object.assign(sun.shadow.camera,{left:-24,right:24,bottom:-24,top:24,near:1,far:118});
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.normalBias=.032;sun.shadow.bias=-.00025;
  scene.add(sun,sun.target,fill);
  const floor=uplands(scene,mats,small);
  const halls=structures(scene,mats,floor);
  const drift=river(scene,mats);
  // Opaque fog obscures distant chunks. Skip drawing their thousands of trees.
  const chunks=scene.children.filter(o=>o.isInstancedMesh&&o.geometry.type==='PlaneGeometry'||o.geometry?.type==='PlaneGeometry'&&o.material.vertexColors);
  for(const m of chunks){
    if(m.isInstancedMesh)m.computeBoundingSphere();
    else m.geometry.computeBoundingSphere();
  }
  const flags=camps.map(c=>{
    const root=new T.Group();
    root.position.set(c.x,.49,c.z);
    const mat=new T.MeshStandardMaterial({color:0xb32b13,side:T.DoubleSide});
    const flag=new T.Mesh(new T.PlaneGeometry(1.5,1.12,7,1),mat);
    flag.position.set(.72,2.79,0);
    const pole=new T.Mesh(new T.CylinderGeometry(.047,.072,3.6,6),new T.MeshStandardMaterial({color:0x31211a}));
    pole.position.y=1.8;
    root.add(flag,pole);scene.add(root);
    return {flag,root};
  });
  return {scene,floor,update(p,camera,time,t){
    for(const m of chunks){
      const sphere=m.isInstancedMesh?m.boundingSphere:m.geometry.boundingSphere;
      m.visible=Math.hypot(camera.position.x-m.position.x-sphere.center.x,camera.position.z-m.position.z-sphere.center.z)<135+sphere.radius;
    }
    for(const hall of halls)hall.visible=dist(hall.position,p)<95;
    sky.position.x=camera.position.x;sky.position.z=camera.position.z;
    sun.target.position.set(p.x,0,p.z);sun.position.set(p.x+33,39,p.z-23);
    drift.value=time;
    flags.forEach(({flag,root},i)=>{
      root.visible=dist(camps[i],p)<110;
      if(!root.visible)return;
      flag.material.color.setHex(t.won[i]?0x318983:0xb32b13);
      const pos=flag.geometry.attributes.position;
      for(let k=0;k<pos.count;k++)pos.setZ(k,(pos.getX(k)+.75)*sin(6*time-5*pos.getX(k))*.17);
      pos.needsUpdate=true;
    });
  }};
}
