import * as T from 'three';
import { createArchitecture } from '../changan/architecture.js';
import { random, instances, skyRing, paint, swifts } from '../changan/environment.js';
import { silkRoad } from './silk-art.js';
import { herd } from './tale.js';
import { blend, relief, channel, tracks, along, camps, forts, shrines, dist, garrison } from './land.js';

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
  mat.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec3 sunward;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      vec3 limb=mat3(instanceMatrix)*vec3(position.x,position.y-.55,0.);
      float rim=smoothstep(-.41,.79,dot(limb,normalize(vec3(-36.,24.,-19.))));
      sunward=mix(vec3(.52,.64,.77),vec3(1.92,1.43,.89),rim);
    `);
    shader.fragmentShader='varying vec3 sunward;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      diffuseColor.rgb*=sunward;`);
  };
  return mat;
}

// Chunk the relief so most triangles and foliage lie outside the view frustum.
function uplands(scene,mats,small){
  // A repeatable low-frequency erosion map keeps mineral veins visible at travel height.
  const grain=random(217);
  const stoneNoise=new T.DataTexture(Uint8Array.from({length:128*128},()=>grain()*256),128,128,T.RedFormat);
  stoneNoise.wrapS=stoneNoise.wrapT=T.RepeatWrapping;
  stoneNoise.minFilter=stoneNoise.magFilter=T.LinearFilter;
  stoneNoise.needsUpdate=true;
  const ground=mats.dust.clone();
  ground.map=ground.bumpMap=mats.dust.map.clone();
  ground.map.repeat.set(6,6);
  ground.vertexColors=true;ground.color.setScalar(1.55);ground.bumpScale=.16;
  ground.onBeforeCompile=shader=>{
    shader.uniforms.cliff={value:mats.stone.map};
    shader.uniforms.erosion={value:stoneNoise};
    shader.vertexShader='attribute float verge;varying vec4 land;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      land=vec4((modelMatrix*vec4(position,1.)).xyz,verge);
    `);
    shader.fragmentShader='uniform sampler2D cliff,erosion;varying vec4 land;\n'+shader.fragmentShader;
    shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
      #include <map_fragment>
      float r=texture2D(map,vMapUv*3.2).r;
      float m=texture2D(map,vec2(vMapUv.y,vMapUv.x)*.55).b;
      float cut=smoothstep(.12,.46,r+.38*m);
      diffuseColor.rgb*=.71+.62*cut;
      // Sample both cliff faces. Planar ground UVs stretch into bands on steep slopes.
      vec3 n=abs(inverseTransformDirection(normalize(vNormal),viewMatrix));
      float face=1.-n.y;
      vec2 warp=vec2(m,r)*.36;
      vec2 a=land.zy*vec2(.18,.105)+warp;
      vec2 b=land.xy*vec2(.18,.105)-warp;
      float grit=mix(texture2D(cliff,b).r,texture2D(cliff,a).r,n.x/(.001+n.x+n.z));
      vec2 crag=vec2(land.x-.62*land.z+.29*land.y,land.y+.31*land.z);
      crag+=texture2D(erosion,.0029*(land.xz+land.y*.48)).r*vec2(2.6,1.8);
      float block=texture2D(erosion,.0039*crag).r;
      float strata=texture2D(erosion,.013*crag+block*.008).r;
      float grit2=texture2D(erosion,.039*crag+strata*.007).r;
      float mineral=block*.34+strata*.34+grit2*.17+.15*texture2D(erosion,land.xz*.013).r;
      float seams=texture2D(map,vec2(land.x-.72*land.z,land.y+.31*land.x)*.36+.09*grit).r;
      float west=smoothstep(49.,134.,-land.x)*smoothstep(-18.,28.,-land.z);
      vec3 granite=mix(vec3(.14,.173,.163),vec3(.41,.198,.085),west);
      granite*=.38+1.74*smoothstep(.12,.76,grit+.59*seams)+.47*r;
      granite+=vec3(.11,.082,.042)*smoothstep(.09,.38,seams);
      granite*=.39+.97*smoothstep(.29,.69,mineral);
      granite+=vec3(.071,.062,.05)*smoothstep(.54,.72,strata);
      float slope=smoothstep(.073,.43,face+seams*.2+.19*(mineral-.44));
      float cloud=texture2D(erosion,land.xz*.00047).r;
      diffuseColor.rgb*=(.74+.49*mineral)*mix(vec3(.54,.65,.82),vec3(1.19,1.13,1.),smoothstep(.18,.67,cloud));
      diffuseColor.rgb=mix(diffuseColor.rgb,granite,slope);
      float ice=smoothstep(11.,18.,land.y+3.*grit+4.*r-face*7.+7.*(mineral-.6))*(1.-west);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.88,.925,.96)*(.63+.58*mineral),ice);
      diffuseColor.rgb*=.81+.34*smoothstep(.054,.34,seams);
      float lane=abs(land.w-.67+sin(land.x*.91+land.z)*.046+.13*(m-.5));
      diffuseColor.rgb*=1.-.29*(1.-smoothstep(.025,.125,lane));
      diffuseColor.rgb*=.90+.25*smoothstep(.2,.6,texture2D(map,land.xz*.045).r);

    `);
  };
  const leaves=canopy(false),evergreen=canopy(true);
  const crown=new T.PlaneGeometry().translate(0,.5,0);
  const shadow=new T.MeshBasicMaterial({transparent:true,depthWrite:false,map:paint(64,64,c=>{
    const g=c.createRadialGradient(32,32,2,32,32,32);
    g.addColorStop(0,'#191203b8');g.addColorStop(1,'#161c1000');c.fillStyle=g;c.fillRect(0,0,64,64);
  })});
  const shade=new T.PlaneGeometry().rotateX(-PI/2);
  const leafColors=[0x58814b,0x49714f,0x9ba94f,0xd39e44,0x68865a,0x839b4f,0xc17337];
  const deep=color(0x285549),grass=color(0x91bb6a),stone=color(0x516a54),road=color(0xe5c797);
  const sand=color(0xd79e61),bank=color(0xa89d7b),snow=color(0xeff4f7),tint=new T.Color();
  const cells=small?56:80,size=48;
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
  const bluff=new T.DodecahedronGeometry(.91);
  const stonePos=bluff.attributes.position,tones=[];
  for(let i=0;i<stonePos.count;i++){
    const x=stonePos.getX(i),y=stonePos.getY(i),z=stonePos.getZ(i);
    const r=.95-.37*y+.16*sin(15*x+13*z+7*y),t=.61+.42*y+.12*cos(x*17-z*7);
    stonePos.setXYZ(i,x*r+.21*y,y*.74+.108*sin(8*x+5*z),z*r-.19*y);
    tones.push(t,t,t*.96);
  }
  bluff.setAttribute('color',new T.Float32BufferAttribute(tones,3));bluff.computeVertexNormals();
  const shale=new T.MeshLambertMaterial({map:mats.stone.map,vertexColors:true,flatShading:true});
  for(let i=-5;i<=5;i++)for(let j=-3;j<=2;j++){
    const rng=random(18267+100*i+j),x0=i*size,z0=j*size;
    const tile=new T.PlaneGeometry(size,size,cells,cells).rotateX(-PI/2);
    const p=tile.attributes.position,colors=[],verge=[];
    for(let k=0;k<p.count;k++){
      const x=p.getX(k)+x0+24,z=p.getZ(k)+z0+24;
      const {h,rough,b,water,desert,road:distance,town}=relief(x,z);
      // Extend the wheel ruts from the travel node to the miniature gate.
      let d=distance;
      if(town<=0)for(const f of forts){
        const u=x-f.x,v=z-f.z,t=u*sin(f.yaw)+v*cos(f.yaw);
        if(t>4&&t<(f.id==='changan'?13:10))d=min(d,abs(u*cos(f.yaw)-v*sin(f.yaw)));
      }
      // Fracture only the inaccessible peaks. Use world coordinates on both
      // edges of every tile so the silhouette stays continuous.
      const fold=sin(.74*x+.31*z)+.48*sin(x*2.4-z*1.03)+.39*cos(x+z*2.73);
      p.setY(k,h+blend(4.7,13,h)*(fold*1.31+1.54*(rough-.5)));verge.push(d);
      tint.copy(deep).lerp(grass,blend(.12,.85,b)*.65+.27)
        .lerp(stone,blend(1.7,6,h)).lerp(sand,desert)
        .lerp(bank,1-blend(0,1.65,water)).lerp(road,(1-blend(.72,1.72,d))*blend(-.1,.7,water))
        .lerp(snow,blend(10,18,h+rough*3)*(1-desert));
      tint.multiplyScalar(.66+.39*rough+.14*b);
      colors.push(tint.r,tint.g,tint.b);
    }
    tile.setAttribute('verge',new T.Float32BufferAttribute(verge,1));
    tile.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    tile.computeVertexNormals();
    heights.set(i*10+j,p);
    const mesh=new T.Mesh(tile,ground);mesh.position.set(x0+24,0,z0+24);
    mesh.receiveShadow=true;scene.add(mesh);
    const shadows=[],deciduous=[],pines=[],crags=[],scatter=random(5100+17*i+j);
    for(let n=0;n<(small?93:146);n++){
      const x=x0+2+scatter()*44,z=z0+2+scatter()*44,h=floor(x,z);
      if(h<4.9||h>16)continue;
      const dx=floor(x+1,z)-floor(x-1,z),dz=floor(x,z+1)-floor(x,z-1);
      if(Math.hypot(dx,dz)<2)continue;
      const a=Math.atan2(dx,dz),dry=x<-87&&z<0;
      for(let k=-1;k<=1;k++){
        const u=x+cos(a)*k*.79,v=z-sin(a)*k*.79,y=floor(u,v);
        if(y<4.3)continue;
        const height=2.1+scatter()*2.95+(k?0:1.65),w=.93+scatter()*1.14;
        crags.push([u,y-height*.24,v,w,height,w*.79,dry?0xbd7e50:k?0x56625c:0x747d74,a,.18,.24*k]);
        if(!dry&&scatter()<.31){
          const size=.72+scatter()*1.52;
          for(let l=0;l<3;l++)pines.push([u,y+height*.22,v,size*.86,size,1,0x304d42,a+l*PI/3]);
        }
      }
    }
    const cliffs=instances(scene,bluff,shale,crags,false);
    if(cliffs)cliffs.userData.ridge=true;
    for(let k=0;k<(small?630:1080);k++){
      const x=x0+rng()*size,z=z0+rng()*size;
      const {road,water,town,b,desert}=relief(x,z),h=floor(x,z);
      if(h>9||water<.62||road<2||town<.18||rng()>b*2-.18-desert*.95)continue;
      if(h>1.1&&Math.hypot(h-floor(x+.57,z),h-floor(x,z+.57))>.57)continue;
      const blossom=water<3.6&&desert<.2&&h<2.4&&sin(.37*x+.19*z)>-.35;
      const conifer=!blossom&&(h>1.85||z<-46);
      const height=(.81+rng()*2.27)*(conifer?1.17:1),a=tau*rng();
      const list=conifer?pines:deciduous;
      const c=desert>.53?(k%2?0xb4823d:0xc5984d):blossom?(k%2?0xffbcba:0xf18c91):conifer?(k%2?0x325543:0x59704a):leafColors[Math.floor(rng()*leafColors.length)];
      // Room for the halted camels beside the road.
      if(x>herd.x-5&&x<herd.x+herd.length+2&&abs(z-herd.z-1)<4)continue;
      if(h<1.2)shadows.push([x,h+.048,z,1.49*height,1,1.14*height]);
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
    uniforms:{drift,clouds:{value:mats.sky},grain:{value:mats.dust.map}},vertexShader:`
    varying vec3 v;
    void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`uniform float drift;uniform sampler2D clouds,grain;varying vec3 v;
    void main(){
      float t=drift;
      vec2 p=v.xz;
      float trunk=abs(p.x-24.-5.*sin(p.y*.096)-3.*sin(p.y*.242))-4.8;
      float west=max(p.x-24.,abs(p.y+20.+6.*max(0.,1.-abs(p.x)/25.)+4.*sin(p.x*.111)+2.*sin(p.x*.33)))-2.9;
      float coast=215.-p.x+5.*sin(p.y*.12)+4.*sin(p.y*.25);
      float bank=min(trunk,min(west,coast));
      vec2 q=west<trunk?p.yx:p;
      vec2 flow=vec2(.017,.093)*t;
      float ripple=texture2D(grain,q*vec2(.17,.61)+flow).r;
      float chop=texture2D(grain,q*.38-flow.yx+ripple*.14).r;
      float wave=sin(q.x*2.72-q.y*1.42+t)+cos(q.y*3.5+t*.74);
      float a=sin(q.y*12.+14.*chop+wave*2.74+t*2.1);
      float b=sin(q.x*3.6+q.y*4.6+13.*ripple-t);
      vec3 eye=normalize(v-cameraPosition);
      vec3 r=reflect(eye,normalize(vec3(.032*b+.11*(chop-.21),1.,.038*a+.13*(ripple-.21))));
      vec3 sky=texture2D(clouds,vec2(.43+.35*r.x,.2+.32*r.y)).rgb;
      float edge=smoothstep(-2.6,.2,bank+.26*a+.4*ripple);
      vec3 rgb=mix(vec3(.008,.094,.113),vec3(.086,.245,.198),edge);
      rgb=mix(rgb,sky*vec3(.49,.79,.96),.043+.22*pow(1.-abs(r.y),2.));
      rgb+=vec3(.12,.19,.22)*smoothstep(.81,1.,.5*a+.5*b)*smoothstep(-.4,1.8,wave);
      rgb*=.86+.41*chop+.53*ripple+.072*b;
      // The opening bridge crosses the main channel at the angle of the road.
      float crossRoad=abs(dot(p,vec2(${-tracks[0].az},${tracks[0].ax}))+.22*a);
      rgb*=1.-.54*(1.-smoothstep(1.35,2.65,crossRoad))*step(0.,p.x)*step(p.x,50.);
      rgb+=vec3(.36,.35,.22)*smoothstep(-.52,.07,bank+.36*ripple)*smoothstep(.28,.61,chop);
      rgb+=vec3(.78,.55,.26)*pow(max(dot(r,normalize(vec3(-.76,.5,-.4))),0.),165.);
      gl_FragColor=vec4(mix(rgb,vec3(.69,.73,.73),smoothstep(70.,164.,distance(cameraPosition,v))),1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`});
  scene.add(new T.Mesh(new T.PlaneGeometry(650,340).rotateX(-PI/2),water));
  return drift;
}

// One tiled hip roof for all miniature halls. Rings follow the raised corners
// from the ridge down to a narrow fascia under the eaves.
function hipRoof(){
  const g=new T.BufferGeometry(),points=[],uv=[],index=[],tones=[];
  for(let face=0;face<4;face++){
    const start=points.length/3;
    for(const v of [0,.32,.68,1,1.01]){
      for(let i=0;i<=8;i++){
        const u=i/4-1,t=min(1,v),x=.34+.16*t,z=.004+.496*t;
        const eave=t*t*abs(u)**3;
        const y=(1-t)**1.46+.215*eave-(v>1?.16:0);
        const edge=v===0?1.38:v>1?.44:1;
        const a=face%2?x:u*x,b=face%2?-u*z:z,sign=face<2?1:-1;
        points.push(sign*a,y,sign*b);
        tones.push(edge,edge,edge);
        uv.push((1+u)*2,t);
        const j=points.length/3-1;
        if(i&&j-start>=9)index.push(j-10,j-1,j,j-10,j,j-9);
      }
    }
  }
  g.setAttribute('position',new T.Float32BufferAttribute(points,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  g.setAttribute('color',new T.Float32BufferAttribute(tones,3));
  g.setIndex(index);g.computeVertexNormals();
  return g;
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
    const scale=f.id==='changan'||f.id==='luoyang'?.436:.29;
    const palace=watch.clone(),front=doors.clone();
    palace.position.set(0,0,-1.72);
    palace.scale.set(scale,scale*.87,scale);
    front.position.set(0,.62,4.56);front.scale.setScalar(.248);
    precinct.add(palace,front);
    scene.add(precinct);
    halls.push(precinct);
  }
  const rng=random(742),boxes=[],poles=[],tiles=[],tips=[],fields=[],rocks=[];
  const wood=0x7f3420,wall=0xe2c698,tile=0x273139;
  function roof(x,y,z,w,d,h,shade=tile){
    tiles.push([x,y,z,w,h,d,shade]);
    for(const side of [-1,1])tips.push([x+side*w*.35,y+h+.05,z,.20,.074,.11,0xba955e,0,0,side*.67]);
    boxes.push([x,y+h,z,w*.72,.085,.11,shade]);
  }
  for(const f of forts){
    const base=boxes.length,pt=poles.length,top=tiles.length,fin=tips.length;
    const capital=['changan','luoyang'].includes(f.id);
    const trim=['dunhuang','liangzhou'].includes(f.id)?0xbd885a:wall;
    const glaze=capital?0x27484b:f.id==='dunhuang'?0x5e4744:f.id==='chengdu'?0x2e5050:tile;
    function hall(x,y,z,w,d,h){
      boxes.push([x,y+.1,z,w+.18,.22,d+.22,0xb9a68b],[x,y+.48*h,z,w*.91,h*.91,d*.9,wood]);
      for(const sign of [-1,1]){
        boxes.push([x,y+h*.85,z+sign*d*.48,w,.12,.12,0xe59745]);
        for(let k=-2;k<=2;k++)poles.push([x+k*w*.23,y+h*.52,z+sign*d*.49,.105,h,.105,0xb9361c]);
      }
      roof(x,y+h,z,w+.89,d+.79,.31*d,glaze);
    }
    // Read each town by its skyline, even when the labels are hidden.
    const frontier=f.id==='liangzhou'||f.id==='dunhuang';
    const ridge=f.id==='taiyuan'||f.id==='xiangyang';
    const beam=frontier?0x83452b:0x913323;
    const silk={changan:0xa12820,luoyang:0x315465,taiyuan:0x521d2d,liangzhou:0xad4825,
      dunhuang:0x277779,xiangyang:0x415a43,chengdu:0x98557d,guangling:0x276480}[f.id];
    const towers={changan:[5,5],luoyang:[6,0],dunhuang:[0,5],chengdu:[3,0],guangling:[0,4]};
    for(const side of [-1,1]){
      const levels=towers[f.id]?.[side<0?0:1]||0;
      if(levels){
        const x=side*4.11;
        boxes.push([x,1.07,-2.44,2.05,.81,2.05,trim]);
        for(let i=0;i<levels;i++){
          const w=1.86-i*.183,y=1.45+i*.91;
          boxes.push([x,y+.41,-2.44,w*.86,.85,w*.86,frontier?0xc48a4e:beam]);
          boxes.push([x,y+.44,-2.44,w*.88,.38,w*.88,0x462c23]);
          for(const j of [-1,0,1])poles.push([x+.38*w*j,y+.45,-2.44+w*.44,.062,.74,.062,0xe2ad69]);
          roof(x,y+.78,-2.44,w+.75,w+.75,.41,glaze);
        }
        const tip=1.75+levels*.91;
        poles.push([x,tip+.35,-2.44,.069,.84,.069,0xf4b54a]);
        for(let k=0;k<4;k++)poles.push([x,tip+k*.14,-2.44,.39-k*.075,.055,.39-k*.075,0xc99a51]);
      }else if(ridge||frontier||f.id==='luoyang'){
        const x=side*4.03;
        boxes.push([x,1.75,-2.49,1.78,2.41,1.79,trim]);
        hall(x,2.91,-2.49,1.78,1.59,.86);
        if(f.id==='taiyuan')hall(x,4.16,-2.49,1.31,1.27,.73);
      }
      if(f.id==='liangzhou'||f.id==='xiangyang')hall(side*5.27,1.9,.02,1.45,1.26,.86);
      if(f.id==='chengdu'||f.id==='guangling')hall(side*3.45,1.56,.73,2.25,1.21,.82);
      // Gate lamps, banner bindings, stone footings and raised parapets.
      boxes.push([side*3.28,.58,4.83,4.35,.21,.23,0x82715c]);
      boxes.push([side*3.28,1.68,4.79,4.14,.087,.16,beam]);
      boxes.push([side*1.54,2.45,5.08,.53,1,.075,silk]);
      for(const y of [2.04,2.86])boxes.push([side*1.54,y,5.08,.54,.044,.093,0xdca550]);
      for(const y of [.62,.81,.998])boxes.push([side*.92,y,5.31-(y-.62)*.92,.22,.22,.51,0xc7ae8c]);
      for(const z of [-4.45,4.45]){
        boxes.push([side*5.25,.61,z,1.27,.23,1.37,0x846d56]);
        boxes.push([side*5.25,1.94,z,1.29,.13,1.42,beam]);
      }
      for(let j=-1;j<=1;j++)boxes.push([side*5.25+j*.31,1.55,5.095,.102,.29,.051,0x3c2824]);
      const u=side*.84;
      poles.push([u,1.64,5.41,.042,.44,.042,beam],[u,1.34,5.41,.22,.33,.22,0xffb84f]);
      for(const y of [1.17,1.52])boxes.push([u,y,5.41,.24,.044,.24,0x51291c]);
    }
    if(capital){
      for(const side of [-1,1]){
        hall(side*2.89,1.59,2.54,1.9,1.29,.82);
        for(let i=0;i<7;i++)boxes.push([side*1.09,.68+i*.14,3.47-i*.27,.13,.43,.34,trim]);
      }
      for(let i=0;i<9;i++)boxes.push([0,.64+i*.145,3.48-i*.275,2.1,.18,.31,trim]);
      hall(0,2.08,4.58,2.99,1.04,.91);
    }
    for(let j=0;j<4;j++)boxes.push([0,.495+j*.051,5.95-j*.29,1.68,.068,.31,0xc3ac90]);
    boxes.push([0,.27,0,11.42,.89,9.86,0x8a775c],[0,1.11,4.55,1.49,1.32,.4,0x783022]);
    for(let i=-10;i<=10;i++){
      boxes.push([i*.52,1.92,-4.61,.32,.31,.4,trim]);
      if(abs(i)>2)boxes.push([i*.52,1.94,4.55,.32,.31,.4,trim]);
    }
    for(const side of [-1,1]){
      for(let k=-8;k<=8;k++)boxes.push([side*5.32,1.94,k*.51,.39,.31,.3,trim]);
      boxes.push([side*3.1,.67,4.75,4.64,.37,.35,0x8c7461]);
      poles.push([side*1.54,1.59,5.08,.075,2.7,.075,wood]);
    }
    for(const side of [-1,1]){
      boxes.push([side*5.32,1.1,0,.37,1.36,9.4,trim],[side*3.05,1.1,4.55,4.6,1.36,.39,trim]);
      boxes.push([side*5.32,1.86,0,.5,.14,9.4,glaze],[side*3.05,1.86,4.55,4.6,.14,.5,glaze]);
      for(const z of [-4.45,4.45]){
        boxes.push([side*5.25,1.32,z,1.19,1.76,1.26,trim]);
        hall(side*5.25,2.14,z,1.15,1.1,.72);
      }
      for(let j=0;j<4;j++)for(let k=0;k<2;k++){
        if(capital&&(j===0||j===3&&k===1))continue;
        const x=side*(2.35+k*1.55),z=2.9-1.81*j;
        boxes.push([x,1,z,1.24,.68,.89,j%2?trim:wood]);
        roof(x,1.4,z,1.63,1.32,.36);
      }
    }
    for(const side of [-1,1]){
      for(let k=0;k<6;k++){
        const x=side*(1.62+k*.63);
        boxes.push([x,1.15,4.78,.095,1.37,.14,0xad845a]);
      }
      for(let i=0;i<3;i++){
        const z=-1.8+i*1.8;
        boxes.push([side*5.54,1.11,z,.08,1.35,.13,0xbd9465]);
      }
      if(!capital)hall(side*1.4,1.4,2.4,1.25,1.02,.64);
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
  // Twin pavilions mark the capital side of the opening crossing.
  // The pillars stand outside the road and the saddle-height sightline.
  function landing(r,q,yaw){
    for(const side of [-1,1]){
      const at=(u,y,v)=>[q.x+r.ax*u-r.az*v*side,y,q.z+r.az*u+r.ax*v*side];
      boxes.push([...at(0,-.33,3.32),2.83,2.24,2.47,0x807360,yaw]);
      boxes.push([...at(0,.87,3.32),2.96,.17,2.62,0xc9ac82,yaw]);
      for(const d of [-1,1]){
        for(const v of [2.31,4.33]){
          poles.push([...at(d*1.14,2.33,v),.184,2.83,.184,0xa62b16]);
          for(const h of [1.08,3.32])poles.push([...at(d*1.14,h,v),.237,.13,.237,0xd8a250]);
          boxes.push([...at(d*1.14,3.52,v),.57,.21,.59,0x632e23,yaw]);
        }
        boxes.push([...at(d*1.14,3.71,3.32),.22,.22,2.92,0x962513,yaw]);
        boxes.push([...at(d*1.14,1.54,3.32),.096,.094,2.06,0x922d1a,yaw]);
        for(const v of [2.71,3.12,3.53,3.94])
          boxes.push([...at(d*1.14,1.24,v),.062,.61,.065,0x932f1d,yaw]);
      }
      for(let i=0;i<3;i++)
        boxes.push([...at(0,.52+i*.122,1.6+i*.2),1.74,.22,.235,0xb09776,yaw]);
      for(const v of [2.26,4.38]){
        boxes.push([...at(0,3.56,v),3.03,.13,.19,0x742317,yaw]);
        boxes.push([...at(0,3.43,v),2.7,.064,.22,0xcda459,yaw]);
      }
      boxes.push([...at(0,3.81,3.32),3.47,.19,3.08,0x783123,yaw]);
      tiles.push([...at(0,3.88,3.32),4.47,1.22,3.86,0x213539,yaw]);
      boxes.push([...at(0,5.14,3.32),3.21,.123,.16,0x484037,yaw]);
      for(const d of [-1,1]){
        boxes.push([...at(d*1.58,5.26,3.32),.42,.12,.15,0xc29752,yaw,0,d*.77]);
        poles.push([...at(d*.69,3.26,2.07),.34,.61,.34,0xffbc5a]);
        poles.push([...at(d*.69,3.31,2.07),.046,1.22,.046,0xa45117]);
      }
    }
  }
  for(const r of tracks){
    let left=null;
    for(let t=0;t<=r.d;t+=.25){
      const p=along(r,t/r.d);
      if(channel(p.x,p.z)<1.3){left??=t;continue}
      if(left===null)continue;
      const at=along(r,(t+left)/2/r.d),len=t-left,yaw=Math.atan2(-r.az,r.ax);
      if(r.i===0)landing(r,along(r,(left-1.98)/r.d),yaw);
      boxes.push([at.x,.32,at.z,len,.39,3.46,0x8e5135,yaw]);
      for(let k=left;k<t;k+=.38){
        const q=along(r,k/r.d);
        boxes.push([q.x,.51,q.z,.369,.071,3.46,k%1>.6?0x885538:0x986142,yaw]);
      }
      for(const side of [-1,1]){
        for(const inset of [.74,1.41]){
          boxes.push([at.x-r.az*inset*side,.55,at.z+r.ax*inset*side,len,.029,.116,0x633921,yaw]);
        }
        for(const y of [.72,1.1])boxes.push([at.x-r.az*1.68*side,y,at.z+r.ax*1.68*side,len,.095,.13,wood,yaw]);
        for(let k=left;k<t;k+=1.47){
          const q=along(r,k/r.d);
          const x=q.x-r.az*1.68*side,z=q.z+r.ax*1.68*side;
          poles.push([x,.18,z,.157,2.33,.157,wood],[x,1.31,z,.21,.12,.21,0xdfb461]);
          if(Math.round((k-left)/1.47)%4===0){
            tiles.push([x,2.54,z,.81,.27,.82,0x283539,yaw]);
            for(const offset of [-.18,.18])boxes.push([x+offset*r.ax,2.2,z+offset*r.az,.035,.57,.46,0x5c301e,yaw]);
            poles.push([x,1.71,z,.091,1.04,.091,wood]);
            boxes.push([x,2.21,z,.42,.49,.42,0xffdf83,yaw]);
            for(const y of [1.92,2.51])boxes.push([x,y,z,.55,.09,.55,0x362419,yaw]);
          }
        }
      }
      left=null;
    }
  }
  // Keep the space between the two tents open at the interaction point.
  const linen=new T.MeshStandardMaterial({map:mats.cloth.map,color:0xf8ddaa,side:T.DoubleSide});
  const tent=new T.BufferGeometry();
  tent.setAttribute('position',new T.Float32BufferAttribute([-.94,0,0,.94,0,0,0,1.54,0],3));
  tent.setAttribute('uv',new T.Float32BufferAttribute([0,0,1,0,.5,1],2));
  tent.computeVertexNormals();
  for(const side of [-1,1]){
    const x=garrison.x+side*1.32;
    for(const dir of [-1,1]){
      const panel=new T.Mesh(tent,linen);
      panel.position.set(x,.47,dir*.88);
      scene.add(panel);
      boxes.push([x+dir*.47,1.24,0,.082,1.83,1.93,0xc9aa77,0,0,dir*.55]);
      for(const z of [-.9,0,.9])boxes.push([x+dir*.49,1.25,z,.089,1.85,.066,0x933726,0,0,dir*.55]);
    }
    boxes.push([x,2.03,0,.11,.12,2.28,wood],[x,.94,.895,.57,.96,.04,0x3b2823]);
    poles.push([x+.66*side,1.49,1.14,.068,2.38,.068,wood]);
    const banner=x+.66*side+.36;
    boxes.push([banner,2.16,1.14,.69,.91,.05,0x9e221c],[banner,2.16,1.14,.29,.29,.069,0xedb453,0,0,.78]);
    for(const y of [1.81,2.49])boxes.push([banner,y,1.14,.71,.048,.063,0xdfb466]);
    for(let j=-5;j<=5;j++)poles.push([garrison.x+j*.44,.83,-1.18+side*.085,.17,.99,.17,0x75422c]);
  }
  for(let k=0;k<3200;k++){
    const x=rng()*415-189,z=rng()*218-105;
    const g=relief(x,z);
    if(g.water<-.5||g.road<1.9||g.town<1)continue;
    if(g.h<.55&&g.water>3&&g.desert<.25&&g.road>4&&g.road<8&&g.town>3){
      for(let j=-7;j<=7;j++)fields.push([x+j*.19,.5,z,.17,.035,2.15,k%3?0xa58741:0x738538]);
    }else if(g.h>3||g.water<.7){
      const h=.34+1.05*rng();
      const a=rng()*6;
      if(g.water<.7||g.h>2.5&&g.h<10&&Math.abs(g.h-floor(x+.8,z))<.81){
        for(let j=-1;j<=1;j++){
          const u=x+.49*h*j,v=z+.35*j;
          rocks.push([u,floor(u,v)-.62*h,v,h*.84,h*(j?1.43:2.29),h*.87,
            g.desert>.3?0xb46c43:j?0x535449:0x61645a,a,.13+j*.08,.17]);
        }
      }
    }
  }
  const box=new T.BoxGeometry(),mat=new T.MeshStandardMaterial({roughness:.86,map:mats.plaster.map,color:new T.Color(1.8,1.8,1.8)});
  const ceramics=mat.clone();ceramics.vertexColors=true;ceramics.side=T.DoubleSide;
  ceramics.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
      #include <map_fragment>
      vec2 pitch=vMapUv*vec2(4.,6.);
      vec2 amplitude=1.-smoothstep(vec2(.24),vec2(.86),fwidth(pitch));
      float barrel=cos(6.283*pitch.x);
      float course=1.-smoothstep(.035,.22,fract(pitch.y));
      diffuseColor.rgb*=1.16+.28*barrel*amplitude.x-.38*course*amplitude.y;
      diffuseColor.rgb+=vec3(.071,.085,.084)*pow(max(0.,barrel),4.)*amplitude.x;`);
  };
  instances(scene,hipRoof(),ceramics,tiles);
  for(const parts of [boxes,tips,fields])instances(scene,box,mat,parts,parts!==fields);
  instances(scene,new T.CylinderGeometry(.5,.54,1,7),mat,poles);
  const outcrop=new T.DodecahedronGeometry(.75),rock=outcrop.attributes.position;
  for(let i=0;i<rock.count;i++){
    const x=rock.getX(i),y=rock.getY(i),z=rock.getZ(i);
    rock.setXYZ(i,x*(.93-.36*y),y+sin(6*x+3*z)*.132,z*(.86-.4*y));
  }
  outcrop.computeVertexNormals();
  instances(scene,outcrop,mat,rocks,false);
  return halls;
}

// Small groups of reeds, flowering grasses, orchards and freight boats.
function valley(scene,floor,clock,small){
  const rng=random(1773),sprigs=[],groves=[],boats=[],spars=[],sails=[],wakes=[],hulls=[];
  const blades=[],shades=[];
  for(let k=0;k<(small?18:34);k++){
    const a=tau*rng(),r=rng()*.42,x=r*cos(a),z=r*sin(a),h=.48+rng()*.49-r*.51;
    const u=cos(4*a)*.052,v=sin(4*a)*.052;
    blades.push(x-u,0,z-v,x+u,0,z+v,x*1.43+.06,h,z*1.43);
    shades.push(.096,.132,.032,.22,.32,.072,.67,.81,.24);
  }
  const tuft=new T.BufferGeometry();
  tuft.setAttribute('position',new T.Float32BufferAttribute(blades,3));
  tuft.setAttribute('color',new T.Float32BufferAttribute(shades,3));
  for(const r of tracks){
    for(let i=0;i<r.d*(small?3:6);i++){
      const q=along(r,rng()),side=(rng()<.5?1:-1)*(1.64+rng()**2*3.26);
      const x=q.x-r.az*side,z=q.z+r.ax*side,h=floor(x,z),g=relief(x,z);
      if(g.water<.54||g.road<1.53||g.desert>.6||h>2.7||g.town<-1.6)continue;
      const size=.2+rng()*.54;
      sprigs.push([x,h-.06,z,size*1.4,size*.89,size*1.4,0xf6ecac,rng()*PI]);
    }
  }
  for(let i=0;i<3200;i++){
    const z=rng()*208-100,x=24+5*sin(z*.096)+3*sin(z*.242)+(i%2?1:-1)*(4.82+rng()*1.15);
    const h=floor(x,z),g=relief(x,z);
    if(h<-.19||g.road<2.1||g.town<0)continue;
    sprigs.push([x,h-.07,z,.83,.56+.86*rng(),.87,0xbde498,rng()*PI]);
  }
  const shape=new T.PlaneGeometry().translate(0,.5,0);
  instances(scene,tuft,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}),sprigs,false,false);
  for(const f of forts){
    for(let i=0;i<85;i++){
      const a=rng()*tau,d=6.72+rng()*1.87,x=f.x+sin(a)*d,z=f.z+cos(a)*d,g=relief(x,z);
      if(g.water<.7||g.road<2.6||g.desert>.52||cos(a-f.yaw)>.78)continue;
      const h=floor(x,z),w=.83+rng()*1.35;
      const pigment=sin(a*4)>.16?(i%2?0xffb9b1:0xe88781):(i%2?0x54804a:0x3e7959);
      for(let j=0;j<3;j++)groves.push([x,h-.08,z,w,w*1.19,1,pigment,a+j*PI/3,.18]);
    }
  }
  instances(scene,shape,canopy(false),groves,false,false);
  for(const z of [-78,-51,-16,-9,8,20,39,58,77,88]){
    const x=24+5*sin(z*.096)+3*sin(z*.242)+sin(z)*1.73;
    if(relief(x,z).road<4.6)continue;
    const a=Math.atan(.48*cos(z*.096)+.726*cos(z*.242));
    wakes.push([x,.021,z,3.2,1,6.9,0x183533,a]);
    hulls.push([x,0,z,1,1,1,0x955232,a]);
    const at=(u,y,v)=>[x+u*cos(a)+v*sin(a),y,z+v*cos(a)-u*sin(a)];
    for(let j=-5;j<=5;j++){
      const t=j/5;
      boats.push([...at(0,.417+.12*t**4,t*1.56),1.16-.34*t**4,.047,.306,j%2?0xb77a48:0x9e6339,a]);
    }
    const boom=a+(z>0?1.02:-.34);
    sails.push([...at(0,0,.1),1,1,1,z>0?0xffda93:0xede2c0,boom]);
    spars.push([...at(0,1.99,.1),.073,3.4,.073,0x462718]);
    for(const sign of [-1,1]){
      spars.push([...at(0,1.95,.1+sign*.78),.023,3.26,.023,0x4e3526,a,-sign*.495]);
      boats.push([...at(0,.51,sign*1.35),.64,.28,.52,0x814320,a]);
      boats.push([...at(sign*.57,.49,0),.055,.088,2.17,0xc5884f,a]);
    }
    for(let j=0;j<=7;j++){
      const t=j/7;
      boats.push([...at(0,1.04+t*2.37,.1),1.95-.73*t,.042,.047,0x66381d,boom]);
    }
    boats.push([...at(0,3.58,.42),.036,.18,.66,0xaf2b19,a]);
    for(let j=-4;j<=4;j++){
      const t=j*PI/8;
      boats.push([...at(.405*sin(t),.49+.4*cos(t),-.78),.178,.055,.91,0xb5875b,a,0,-t]);
    }
  }
  // A continuous sheer line carries the deck around the tapered bow.
  const hull=new T.PlaneGeometry(2,1,18,8),hp=hull.attributes.position,colors=[];
  for(let i=0;i<hp.count;i++){
    const u=hp.getX(i),v=(Math.floor(i/19)%8)/7,edge=v===1||v===0;
    const h=.39+.28*u**4;
    hp.setXYZ(i,(.61-.60*u**4)*cos(PI*v),h-.71*sin(PI*v),u*2.14);
    const tone=edge?2.2:1.26-.53*sin(v*PI);
    colors.push(tone,tone,tone);
  }
  hull.computeVertexNormals();
  instances(scene,hull,new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide}),hulls);
  const sail=new T.PlaneGeometry(1,1,10,35),cloth=sail.attributes.position;
  for(let i=0;i<cloth.count;i++){
    const u=cloth.getX(i),v=cloth.getY(i)+.5;
    cloth.setXYZ(i,u*(1.86-.73*v),1.04+v*2.37,.128*abs(sin(7*PI*v))*(1-2*u*u));
  }
  sail.computeVertexNormals();
  const wake=paint(64,96,c=>{
    c.scale(1,1.5);
    const g=c.createRadialGradient(32,32,2,32,32,32);
    g.addColorStop(0,'#ffffffed');g.addColorStop(.46,'#ffffff99');g.addColorStop(1,'#ffffff00');
    c.fillStyle=g;c.fillRect(0,0,64,64);
  });
  instances(scene,new T.PlaneGeometry().rotateX(-PI/2),new T.MeshBasicMaterial({map:wake,transparent:true,depthWrite:false}),wakes,false,false);
  const timber=new T.MeshStandardMaterial();
  instances(scene,new T.BoxGeometry(),timber,boats);
  instances(scene,new T.CylinderGeometry(.5,.6,1,5),timber,spars);
  instances(scene,sail,new T.MeshStandardMaterial({side:T.DoubleSide,emissive:0x59331a}),sails);
  const birds=swifts(scene,clock,0,27,-34,1.7);
  const veil=paint(256,96,c=>{
    for(let i=0;i<150;i++){
      const x=25+rng()*206,y=34+rng()*28;
      const g=c.createRadialGradient(x,y,0,x,y,24);
      g.addColorStop(0,'#fff9e638');g.addColorStop(1,'#ffdbaa00');
      c.fillStyle=g;c.fillRect(x-24,y-24,48,48);
    }
  });
  const mist=new T.SpriteMaterial({map:veil,transparent:true,opacity:.36,depthWrite:false});
  const wisps=[];
  for(let i=0;i<95;i++){
    const x=rng()*412-184,z=rng()*205-96,y=floor(x,z);
    if(y<3)continue;
    const w=new T.Sprite(mist);
    w.scale.set(23+rng()*28,4+rng()*4,1);w.position.set(x,y*.61+1,z);
    scene.add(w);wisps.push({w,x});
  }
  return p=>{
    birds();
    for(const {w,x} of wisps){
      const d=dist(w.position,p);
      w.visible=d>22&&d<104;
      w.position.x=x+sin(clock.value*.12+x)*4;
    }
  };
}

export function landscape(mats,small){
  const scene=new T.Scene();
  scene.background=color(0xd1e4de);
  scene.fog=new T.FogExp2(0xf2d7b8,.0125);
  const sky=skyRing(scene,mats);
  const sun=new T.DirectionalLight(0xffcd88,4.7);
  const fill=new T.HemisphereLight(0xc5dcff,0xaf8c77,1.42);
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
  const breeze=valley(scene,floor,drift,small);
  // Opaque fog obscures distant chunks. Skip drawing their thousands of trees.
  const chunks=scene.children.filter(o=>o.userData.ridge||o.isInstancedMesh&&o.geometry.type==='PlaneGeometry'||o.geometry?.type==='PlaneGeometry'&&o.material.vertexColors);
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
  const silk=silkRoad(scene,floor,mats);
  return {scene,floor,update(p,camera,time,t){
    silk(t,p,time);
    for(const m of chunks){
      const sphere=m.isInstancedMesh?m.boundingSphere:m.geometry.boundingSphere;
      m.visible=Math.hypot(camera.position.x-m.position.x-sphere.center.x,camera.position.z-m.position.z-sphere.center.z)<(m.userData.ridge?75:135)+sphere.radius;
    }
    for(const hall of halls)hall.visible=dist(hall.position,p)<95;
    sky.position.x=camera.position.x;sky.position.z=camera.position.z;
    sun.target.position.set(p.x,0,p.z);sun.position.set(p.x-36,24,p.z-19);
    drift.value=time;breeze(p);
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
