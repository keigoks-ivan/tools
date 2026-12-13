// Distances in metres, negative Z is north.
import * as T from 'three';
import { createHorizon } from './horizon.js';

export function random(seed) {
  return () => ((seed = Math.imul(seed,1664525)+1013904223 >>> 0)/4294967296);
}
export function paint(width,height,draw) {
  const c=document.createElement('canvas'); c.width=width; c.height=height;
  draw(c.getContext('2d'),width,height);
  const tex=new T.CanvasTexture(c); tex.colorSpace=T.SRGBColorSpace;
  return tex;
}
export async function surfaces() {
  const load = new T.TextureLoader();
  const [atlas,face,sky] = await Promise.all(['materials','traveller','ridge'].map(name=>load.loadAsync('./assets/'+name+'.jpg')));
  face.flipY=false; face.colorSpace=sky.colorSpace=T.SRGBColorSpace;
  sky.wrapS=T.MirroredRepeatWrapping; sky.repeat.x=2;
  const samples=[];
  for(let i=0;i<4;i++) {
    const w=atlas.image.width/2, h=atlas.image.height/2;
    const tex=paint(640,640,ctx=>ctx.drawImage(atlas.image,(i%2)*w+4,Math.floor(i/2)*h+4,w-8,h-8,0,0,640,640));
    tex.wrapS=tex.wrapT=T.MirroredRepeatWrapping;
    tex.anisotropy=4;
    samples.push(tex);
  }
  atlas.dispose();
  function material(i,color,scale,relief) {
    const map=samples[i].clone(); map.repeat.setScalar(scale);
    return new T.MeshStandardMaterial({map,color,roughness:.89,bumpMap:map,bumpScale:relief});
  }
  return {face,sky,wood:material(1,0xf9eee0,1,.028),plaster:material(2,0xfff9f0,.54,.028),
    cloth:material(3,0xffffff,1.5,.008),tile:material(2,0x515960,1.25,.011),
    stone:material(2,0x9b9b9c,1.2,.05),dust:material(0,0xb4c0cc,.29,.055)};
}

// Batch small details sharing a mesh, including the varied grain of timber.
export function instances(scene,shape,material,items,casts=true,receives=true) {
  if(!items.length)return;
  const batch=new T.InstancedMesh(shape,material,items.length), dummy=new T.Object3D();
  items.forEach(([x,y,z,w,h,d,color=0xffffff,ry=0,rx=0,rz=0],i)=>{
    dummy.position.set(x,y,z);dummy.rotation.set(rx,ry,rz,'YXZ');dummy.scale.set(w,h,d);dummy.updateMatrix();
    batch.setMatrixAt(i,dummy.matrix); batch.setColorAt(i,new T.Color(color));
  });
  batch.castShadow=casts;batch.receiveShadow=receives;scene.add(batch);
  return batch;
}
function terrain(scene,mats) {
  const rng=random(719), ground=new T.PlaneGeometry(134,134,268,268).rotateX(-Math.PI/2);
  const pos=ground.attributes.position, colors=[], tint=new T.Color();
  const lane = (x,z) => {
    const ax=Math.abs(x);
    const rut = x-1.2*Math.sin(z*.041)-.067*Math.sin(z*.74);
    const track = Math.min(...[-3.7,-2.35,-.6,.75,2.4,3.75].map(m=>Math.abs(rut-m)));
    const wheel = Math.exp(-((track/.115)**2));
    const groove = ax>=7.25 && ax<=7.75 && Math.abs(z)>8 ? 1:0;
    return [wheel,groove];
  };
  for(let i=0;i<pos.count;i++){
    const x=pos.getX(i),z=pos.getZ(i);
    const [east,channelX]=lane(x,z),[west,channelZ]=lane(z,x);
    const wheel=Math.max(east,west),gutter=Math.max(channelX,channelZ);
    const shade=.95+.038*Math.sin(x*.87+z*.11)+.04*Math.sin(.45*z+.68*x)+.11*rng()-.18*wheel-.55*gutter;
    const grit=Math.sin(z*2.75-x)*Math.cos(.86*x+z*.34);
    pos.setY(i,-.021+.018*rng()+.009*grit-.028*wheel-.22*gutter);
    const road=Math.min(Math.abs(x),Math.abs(z))<6.8;
    tint.set(road?0xfceee4:0xdfcbb7).multiplyScalar(shade);
    colors.push(tint.r,tint.g,tint.b);
  }
  ground.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  ground.computeVertexNormals();
  const mat=mats.dust;
  mat.map.repeat.setScalar(134*.31); mat.vertexColors=true;
  const soil=new T.Mesh(ground,mat);
  soil.receiveShadow=true;scene.add(soil);
  const timber=[],water=[],pebbles=[],straw=[];
  for(const side of [-1,1]) for(const end of [-1,1]) for(const turned of [false,true]){
    const add=(list,a,b,c,w,h,d,color)=>list.push([turned?c:a,b,turned?a:c,w,h,d,color,turned?Math.PI/2:0]);
    add(water,side*7.5,-.128,end*31,.54,.018,46);
    for(const edge of [-.29,.29]) {
      for(let k=0;k<23;k++)add(timber,side*7.5+edge,-.088,end*(9+2*k),.064,.21,1.98,0xcab89b);
      for(let k=0;k<32;k++)add(timber,side*7.5+edge*.73,-.083,end*(8.25+k*1.45),.075,.22,.075,0x695751);
    }
    for(const mid of [9.3,14.4,19.5,24.5,34.5,42.5,49.4]){
      const size=mid===9.3?11:7;
      for(let k=0;k<size;k++)add(timber,side*7.5,.042,end*(mid+.23*(k-size/2)),1.23+rng()*.09,.087,.221,0xf1dfca);
    }
  }
  for(let i=0;i<7000;i++){
    const x=rng()*108-54,z=rng()*108-54,b=.014+rng()**3*.074;
    if(Math.abs(Math.min(Math.abs(x),Math.abs(z))-7.5)<.35)continue;
    pebbles.push([x,-.012,z,b,.52*b,b*.79,rng()>.5?0x9a785d:0xc69e77,x]);
    if(i%3===0)straw.push([x,.003,z,.006,.005,.03+.17*rng(),0xd1ad79,z]);
  }
  const box=new T.BoxGeometry();
  instances(scene,box,mats.wood,timber);
  instances(scene,box,new T.MeshStandardMaterial({color:0x414c47,roughness:.24,metalness:.27}),water,false);
  instances(scene,new T.IcosahedronGeometry(.83),new T.MeshStandardMaterial(),pebbles,false);
  instances(scene,box,new T.MeshStandardMaterial(),straw,false);
}


// The wheels polish paired tracks in the loess. The ribbons follow the same
// wandering road centre as the shallow relief on the terrain.
function roadWear(scene) {
  const rng=random(1092),vertices=[],uv=[],ids=[];
  for (const turned of [false,true]) for(const offset of [-3.7,-2.35,-.6,.75,2.4,3.75]){
    for(let i=0;i<=480;i++){
      const d=-60+i*.25;
      const mid=offset+1.2*Math.sin(d*.041)+.067*Math.sin(d*.74)+.049*Math.sin(d*(.64+.14*offset));
      const w=.125+rng()*.045+.04*Math.sin(d*.67);
      const n=vertices.length/3;
      for(const side of [-1,1]){
        const x=mid+side*w;
        vertices.push(turned?d:x,.010,turned?x:d);uv.push((side+1)/2,d/3+offset);
      }
      if(i)ids.push(n-2,n,n+1,n-2,n+1,n-1);
    }
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(ids);
  const map=paint(96,512,c=>{
    for(let j=0;j<512;j++){
      const fade=.76+.17*Math.sin(j*.087)+.07*Math.cos(j*.151);
      for(let i=0;i<96;i++){
        const x=(i-48)/48;
        const a=rng()*.25+.75;
        c.fillStyle='rgba(52,30,14,'+Math.exp(-6*x*x)*a*fade*.24+')';
        c.fillRect(i,j,1,1);
        if(x>.3&&x<.75){c.fillStyle='rgba(244,203,143,'+(1-Math.abs(x-.48)*4)*.088*a+')';c.fillRect(i,j,1,1);}
      }
    }
  });
  map.wrapT=T.RepeatWrapping;map.anisotropy=8;
  scene.add(new T.Mesh(g,new T.MeshBasicMaterial({map,transparent:true,depthWrite:false,side:T.DoubleSide})));
}

function scatter(scene,locations){
  const rng=random(341),patches=[],blades=[];
  const shadow=paint(128,128,c=>{
    const fade=c.createRadialGradient(64,64,0,64,64,64);
    fade.addColorStop(0,'#170c01ae');fade.addColorStop(.57,'#2313004a');fade.addColorStop(1,'#130b0000');
    c.fillStyle=fade;c.fillRect(0,0,128,128);
  });
  const material=new T.MeshBasicMaterial({map:shadow,transparent:true,depthWrite:false});
  const plane=new T.PlaneGeometry().rotateX(-Math.PI/2);
  for(const [x,z] of locations){
    patches.push([x,.018,z,3.3,1,2.8]);
    for(let i=0;i<89;i++){
      const r=rng()*1.6,a=rng()*Math.PI*2;
      blades.push([x+r*Math.cos(a),.05,z+r*Math.sin(a),.017,.12+rng()*.3,.024,rng()<.45?0x818030:0xa48338,a,rng()*1.38]);
    }
  }
  instances(scene,plane,material,patches,false,false);
  instances(scene,new T.ConeGeometry(.8,1,3),new T.MeshLambertMaterial({side:T.DoubleSide}),blades,false);
  const boot=new T.Mesh(plane,material.clone());
  scene.add(boot);
  return boot;
}


function skyline(scene,mats) {
  createHorizon(T,scene,mats);
  const plain=new T.Mesh(new T.PlaneGeometry(520,520).rotateX(-Math.PI/2),new T.MeshBasicMaterial({color:0xa39173}));
  plain.position.y=-.32;scene.add(plain);
  // Place the single sun on the western arc. Fold only the cloud bank.
  const ring=new T.CylinderGeometry(193,193,252,144,8,true);
  const uv=ring.attributes.uv;
  for(let i=0;i<uv.count;i++){
    const a=Math.abs(uv.getX(i)*2-1);
    // Close the top above the tower without moving the horizon or sun.
    if(uv.getY(i)===1){
      ring.attributes.position.setXYZ(i,0,171,0);
      uv.setX(i,.25);
    }else uv.setX(i,.5*(.057+.943*a));
  }
  const sky=new T.Mesh(ring,new T.MeshBasicMaterial({map:mats.sky,side:T.BackSide,fog:false}));
  sky.position.y=85;sky.rotation.y=2.025;scene.add(sky);
  return sky;
}

function foliage(scene,mats,locations) {
  const rng=random(687), branches=[],leaves=[],vines=[];
  const spray=paint(512,512,c=>{
    function stem(x,y,a,len,depth){
      const u=x+Math.sin(a)*len,v=y-Math.cos(a)*len;
      c.lineWidth=depth+.8;c.strokeStyle='#6b552a';c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.stroke();
      if(depth>0){
        for(let i=0;i<3;i++)stem(u,v,a+(i-1)*(.46+rng()*.6),len*(.55+.18*rng()),depth-1);
      }else for(let j=0;j<10;j++){
        const f=rng(),col=112+Math.floor(135*rng());
        c.fillStyle='rgb('+col+','+col+','+Math.floor(.73*col)+')';
        c.beginPath();c.ellipse(x+(u-x)*f+32*rng()-16,y+(v-y)*f+24*rng()-12,3+rng()*6,8+rng()*10,a+rng()*2-1,0,7);c.fill();
      }
    }
    for(let j=0;j<6;j++)stem(256,491,(j-2.5)*.23,145,3);
  });
  function branch(x,y,z,u,v,w,r) {
    const l=Math.hypot(u-x,w-z),d=Math.hypot(l,v-y);
    branches.push([(x+u)/2,(y+v)/2,(z+w)/2,r,d,r,0xffffff,Math.atan2(u-x,w-z),Math.atan2(l,v-y)]);
  }
  for(const [x,z,h] of locations){
    branch(x,0,z,x+.18,h*.66,z+.09,.26);
    for(let i=0;i<10;i++){
      const a=i*2.4+x-z, d=rng()*.29*h+1;
      const u=x+d*Math.cos(a),v=h*(.67+rng()*.32),w=z+d*Math.sin(a);
      branch(x+.12,h*(.43+.02*i),z+.06,u,v,w,.108);
      for(let j=0;j<5;j++){
        const b=u+rng()*2-1,c=v+rng()*1.5,f=w+rng()*2-1;
        branch(u,v,w,b,c,f,.044);
        for(let k=0;k<4;k++)leaves.push([b+rng()-.5,c+rng()*.6,f+rng()-.5,1.73,1.95,1,[0x919b56,0xb89d43,0x667337,0x72873f][j%4],rng()*6.28,rng()*1.8-.9,rng()*2-1]);
        if(j===1) vines.push([b,c-.54,f,1.2,1.95,1,0x839239,rng()*6,0,3.06]);
      }
    }
  }
  instances(scene,new T.CylinderGeometry(.6,1,1,7),mats.wood,branches);
  const mat=new T.MeshLambertMaterial({map:spray,alphaTest:.48,side:T.DoubleSide});
  instances(scene,new T.PlaneGeometry(),mat,leaves.concat(vines));
}

// Two soft puffs rise from the most recent footfalls on the loess.
function roadDust(scene) {
  const map=paint(64,64,c=>{
    const g=c.createRadialGradient(32,32,1,32,32,31);
    g.addColorStop(0,'#fff3dc');g.addColorStop(1,'#dfb88500');
    c.fillStyle=g;c.fillRect(0,0,64,64);
  });
  const clouds=Array.from({length:3},()=>{
    const sprite=new T.Sprite(new T.SpriteMaterial({map,color:0xd5b795,transparent:true,depthWrite:false}));
    sprite.visible=false;scene.add(sprite);
    return {sprite,start:-1};
  });
  let step=0;
  return (player,state)=>{
    if(!state)return;
    if(step!==state.steps){
      step=state.steps;
      if(state.running&&state.action==='walk'&&player.y<.14){
        const cloud=clouds[step%3],a=state.hero.root.rotation.y;
        const side=step%2?.11:-.11;
        cloud.sprite.position.set(player.x+side*Math.cos(a),.07,player.z-side*Math.sin(a));
        cloud.start=state.clock;
      }
    }
    for(const {sprite,start} of clouds){
      const phase=(state.clock-start)/.62;
      sprite.visible=phase>=0&&phase<1;
      if(!sprite.visible)continue;
      sprite.material.opacity=.31*(1-phase)**2;
      sprite.position.y=.067+phase*.22;
      sprite.scale.set(.3+.65*phase,.17+.56*phase,1);
    }
  };
}

export function createEnvironment(scene,renderer,mats,trees,small) {
  scene.fog=new T.FogExp2(0xdcccb9,.0068);
  const sun=new T.DirectionalLight(0xffe1be,3.1);
  sun.castShadow=true;sun.shadow.mapSize.setScalar(small?1024:2048);
  const radius=small?21:36;
  Object.assign(sun.shadow.camera,{left:-radius,right:radius,top:radius,bottom:-radius,near:.5,far:125});
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.bias=-.00026;sun.shadow.normalBias=.029;
  scene.add(sun,sun.target,new T.HemisphereLight(0xb0cfff,0xd2a780,1.65));
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.type=T.PCFSoftShadowMap;
  renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.06;
  terrain(scene,mats);
  roadWear(scene);
  const boot=scatter(scene,trees),sky=skyline(scene,mats);
  foliage(scene,mats,trees);
  const rng=random(820),pts=[];
  for(let i=0;i<1800;i++)pts.push(rng()*100-50,rng()*8,rng()*100-50);
  const dust=new T.BufferGeometry();dust.setAttribute('position',new T.Float32BufferAttribute(pts,3));
  const pollen=new T.Points(dust,new T.PointsMaterial({color:0xffe6ad,size:.024,opacity:.47,transparent:true,depthWrite:false}));
  scene.add(pollen);
  const kick=roadDust(scene);
  return (player,t,state)=>{
    kick(player,state);
    const x=player.x,z=player.z;
    boot.visible=player.y<1.8;
    boot.position.set(x,.023,z);boot.scale.set(.82+player.y,1,.57+player.y);
    boot.material.opacity=Math.max(0,1-player.y*.62);
    sun.position.set(x-49,43,z+24);sun.target.position.set(x,0,z);
    sky.position.x=player.x;sky.position.z=player.z;
    pollen.position.set(Math.sin(.16*t)*4,.8*Math.cos(t*.3),Math.sin(t*.26));
  };
}
