import * as T from 'three';
import { instances, paint, trunkMaterial } from './environment.js';
import { createArchitecture } from './architecture.js';
import { createMarket } from './market.js';

const {sin,cos,PI,hypot,exp}=Math,tau=PI*2,both=[-1,1];
const cedar=0xbc7345,dark=0x583225,oak=0xd8ac78,gold=0xe2ad63,bronze=0x84603c,red=0xae3d23;

// The road, pagoda, cart, trees and distant roofs already exist in horizon.
// These additions are an interpretive route in the reflected city. They
// follow that geometry rather than assigning it a real ward or temple name.
function streets(s){
  const {box,rod,solid,mats}=s;
  const walls=createArchitecture(T,s.root,mats);
  function wall(x1,z1,x2,z2){
    const x=(x1+x2)*.5,z=(z1+z2)*.5;
    const w=Math.abs(x2-x1),d=Math.abs(z2-z1),axis=w===0;
    walls.wall(x,z,w+d,axis?PI/2:0);
    solid(x,z,w||.568,d||.568,6.3,'ward');
    const bays=Math.ceil((w+d)/6.1);
    for(let i=0;i<=bays;i++){
      const x=x1+(x2-x1)*i/bays,z=z1+(z2-z1)*i/bays;
      box(x,.241,z,.715,.491,.712,0xb99175,mats.stone);
      box(x,1.508,z,.648,2.117,.651,0xd6bd99,mats.plaster);
      box(x,2.478,z,.664,.057,.664,0xa18467,mats.stone);
    }
  }
  for(const d of both){
    // Close the former northern boundary except for the passage in the
    // existing market gate. Even on a roof there is no gap onto the set.
    solid(30.75*d,-55.328,56.6,.425,13,'ward');
    wall(d*7.129,-55.381,d*7.129,-85.319);
    wall(d*7.129,-85.319,d*19.325,-85.319);
    solid(d*9.28,-70,3.982,30,9,'ward');
    for(const z of [-64.849,-76.37]){
      box(d*6.783,.232,z,.284,.486,2.9,0x998f79,mats.stone);
      box(d*6.837,1.547,z,.184,2.142,2.76,0xd4b390,mats.plaster);
      box(d*6.755,2.421,z,.21,.112,2.834,cedar);
    }
  }
  wall(-19.325,-91.671,-6.93,-91.671);
  wall(-6.93,-91.671,-6.93,-95.76);
  solid(-12,-103,14.94,14.82,39,'pagoda');
  wall(-6.93,-110.343,-6.93,-119.016);
  wall(6.93,-91.671,10.097,-91.671);
  wall(14.971,-91.671,19.325,-91.671);
  wall(10.097,-91.671,10.097,-99.469);
  wall(14.971,-91.671,14.971,-99.469);
  wall(10.097,-99.469,14.971,-99.469);
  wall(6.93,-91.671,6.93,-119.016);
  walls.finish().scale.y=1.312;
  const well=createMarket(T,s.root,mats);
  well.well(12.5,-97.5);well.finish();
  solid(12.5,-97.5,2.318,2.318,1.85,'well');
  // Low crossrail beneath the far gate keeps the road visible beyond it.
  for(let i=-3;i<=3;i++){
    const x=2.208*i;
    box(x,.547,-113.668,.158,1.161,.157,dark);
    box(x,.139,-113.668,.321,.286,.32,0xd0b89c,mats.stone);
    box(x,1.067,-113.668,.173,.084,.179,bronze,s.metal);
    for(const y of [.487,.837])if(i<3)rod([x,y,-113.668],[x+2.208,y,-113.668],.06,cedar);
  }
}

function wardGate(s,d){
  const {box,rod,oval,metal,loop,mats}=s;
  const z=-88.51,x=19.218*d;
  const detail=new T.LOD(),facade=new T.Group();
  detail.position.set(x,0,z);
  detail.addLevel(facade,0).addLevel(new T.Group(),41,.02);s.root.add(detail);
  facade.rotation.y=-d*PI/2;
  const architecture=createArchitecture(T,facade,mats);
  architecture.gate(0,0,0);architecture.finish().scale.set(.459,.633,.544);
  s.solid(19.241*d,z,2.462,7.354,7.731,'ward');
  const door=s.group(0,0,1.167,facade);
  const plank=mats.wood.clone(),inlay=metal.clone();
  plank.emissiveMap=plank.map;plank.emissive.setHex(d<0?0x7c4b32:0x2b1409);
  inlay.emissive.setHex(d<0?0x704528:0x432213);
  box(0,1.373,.013,2.691,2.787,.18,dark,mats.wood,0,0,0,door);
  for(let j=-5;j<5;j++){
    const u=(j+.5)*.234;
    box(u,1.251,.131,.228,2.402,.148,j%3?0x954427:0x80331f,plank,0,0,0,door);
    for(const y of [.307,.534,1.064,1.784,2.153])
      oval(u,y,.216,.027,.026,.014,bronze,inlay,door);
  }
  for(const k of both){
    for(const u of [1.231,1.439]){
      rod([u*k,.097,.27],[u*k,2.791,.27],.1,red,mats.wood,door);
      rod([u*k,.079,.27],[u*k,.285,.27],.133,bronze,metal,door);
    }
    box(.586*k,1.198,.218,1.156,.169,.061,dark,plank,0,0,0,door);
    box(.171*k,1.499,.235,.196,.223,.032,bronze,metal,0,0,PI/4,door);
    oval(.171*k,1.491,.277,.07,.07,.056,gold,inlay,door);
    loop(.171*k,1.413,.329,.086,.017,gold,'z',door);
    loop(.171*k,1.496,.259,.086,.008,gold,'z',door);
    for(let i=0;i<9;i++){
      const a=tau*i/9;
      oval(.171*k+.097*cos(a),1.496+.097*sin(a),.259,.011,.013,.008,gold,inlay,door);
    }
    for(const h of [.366,1.911]){
      box(.982*k,h,.236,.362,.097,.035,bronze,inlay,0,0,0,door);
      for(let j=0;j<3;j++)oval((.882+.097*j)*k,h,.261,.021,.021,.013,gold,inlay,door);
    }
    box(2.171*k,.186,.752,1.24,.307,1.118,0x8b7458,mats.stone,0,0,0,door);
    box(2.171*k,.357,.752,1.296,.065,1.172,0xb49c7b,mats.stone,0,0,0,door);
  }
  box(0,.042,.542,2.891,.109,1.281,0xccab8f,mats.stone,0,0,0,door);
  box(0,.126,.344,2.43,.12,.613,0xd5b995,mats.stone,0,0,0,door);
  box(0,2.448,.258,2.97,.197,.188,cedar,mats.wood,0,0,0,door);
  for(let i=-3;i<=3;i++)
    box(i*.307,2.473,.371,.172,.161,.14,i%2?bronze:dark,mats.wood,0,0,0,door);
  for(const k of both){
    const X=d*17.376,Z=z+k*2.175;
    s.solid(X,Z,1.222,1.285,1.199,'post');
    if(d<0){
      box(X,.533,Z,.336,.287,.362,dark);
      for(const y of [.432,.571,.683])box(X,y,Z,.392,.021,.392,bronze,metal);
      rod([X,.688,Z],[X,1.032,Z],.105,bronze,metal);
      loop(X,.813,Z,.117,.022,gold);
    }else{
      oval(X,.637,Z,.219,.251,.219,0x7b9e8d,metal);
      rod([X,.756,Z],[X,.986,Z],.112,0x6c8476,metal);
      loop(X,.977,Z,.114,.014,gold);
      oval(X,.978,Z,.093,.006,.093,dark,metal);
      loop(X,.773,Z+.187,.114,.021,0xb8bc91,'x');
      rod([X-.019,.667,Z-.134],[X-.026,.929,Z-.323],.053,0xa1a987,metal);
    }
  }
}

// A new surface at the same height as the district. The original tracks
// continue through the join. Secondary wheel marks turn into the west lane.
function earth(s,wind){
  const {mats,rng}=s;
  const shape=new T.PlaneGeometry(40,63,136,206).rotateX(-PI/2);
  const {position:p,uv}=shape.attributes,colors=[];
  const dust=mats.dust.clone();dust.map=dust.bumpMap=mats.dust.map.clone();
  dust.map.repeat.setScalar(.31);dust.vertexColors=true;
  const ink=new T.Color();
  dust.onBeforeCompile=shader=>{
    shader.uniforms.time=wind;
    shader.vertexShader='varying vec3 road;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      road=(modelMatrix*vec4(position,1.)).xyz;
    `);
    shader.fragmentShader='varying vec3 road; uniform float time;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec2 v=road.xz;
      float w=.41*sin(dot(v,vec2(.28,.55))+time*.186)
              +.24*sin(dot(v,vec2(-.613,.19))+time*.121)
              +.12*sin(dot(v,vec2(.523,.754))+time*.238);
      float passing=smoothstep(-.56,.23,w);
      diffuseColor.rgb*=.787+.265*passing;
    `);
  };
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),z=p.getZ(i)-89.63;
    const lane=x-1.2*sin(z*.041)-.067*sin(z*.74);
    const d=Math.min(...[-3.7,-2.35,-.6,.75,2.4,3.75].map(q=>Math.abs(lane-q)));
    const side=Math.abs(Math.abs(z+88.48+.126*cos(.873*x))-.805);
    const rut=Math.min(d,side);
    const track=exp(-((rut/.146)**2));
    const edge=Math.min(Math.abs(Math.abs(x)-6.831),Math.abs(side-2.05));
    const grime=.27*exp(-((edge/.581)**2));
    const bump=.016*sin(2.5*x+.97*z)*cos(2.983*z)+.009*rng();
    p.setY(i,-.012-.028*track+bump-.003*grime);
    uv.setXY(i,67+x,67-z);
    ink.setHex(0xffe1bc).multiplyScalar(.974+3*bump-.428*track-grime);
    colors.push(ink.r,ink.g,ink.b);
  }
  shape.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  shape.computeVertexNormals();
  const ground=s.item(shape,dust,0,0,-89.63);ground.castShadow=false;
  // Shallow edge channels, timber crossings and an uneven stone verge.
  for(const [a,b,d] of [[-56.32,-85.142,-1],[-56.32,-85.142,1],[-91.78,-113.21,1]]){
    const x=d*5.834;
    const length=a-b,middle=(a+b)*.5;
    s.box(x,.011,middle,.35,.016,length,0x485456,s.metal);
    for(let j=0;j<length/.574-1;j++){
      const z=a-.574*(j+.5);
      for(const k of both){
        s.box(x+k*.215,.027,z,.116,.096,.566,.46>rng()?0x8e7e60:0xba9b79,mats.stone);
        s.box(x+k*.518,.001,z,.452,.029,.55,0xa08e74,mats.stone,.045*rng());
      }
      if(Math.abs(z+74)<1.84||Math.abs(z+66)<.844||Math.abs(z+95.58)<.844){
        for(let n=-1;n<=1;n++)
          s.box(x,.092,z+n*.188,.944,.053,.174,0xc7a077,mats.wood,.017*rng());
      }
    }
  }
}

function cart(s,answers,wind){
  const {rod,box,loop,oval,metal,mats}=s;
  const body=s.group(6.11,0,-74);
  body.rotation.y=2.96;
  // Continue the visible wheel's sixteen staves rather than placing a
  // second vehicle on the road. The draw bars reach under the verge tree.
  s.solid(6.136,-73.998,2.214,2.173,1.723,'cart');
  s.solid(6.52,-76.201,1.723,2.36,.764,'cart');
  for(const d of both){
    const x=.94*d;
    for(const r of [.576,.647])loop(x,.553,0,r,.019,bronze,'x',body);
    for(let j=0;j<16;j++){
      const a=tau*j/16;
      const Y=.553+.594*sin(a),Z=.594*cos(a);
      rod([x,.553,0],[x,Y,Z],.017,cedar,mats.wood,body);
      oval(x+.049*d,Y,Z,.015,.016,.017,bronze,metal,body);
    }
    rod([x-.138,.551,0],[x+.138,.551,0],.125,dark,mats.wood,body);
    loop(x+d*.129,.553,0,.115,.016,gold,'x',body);
    rod([1.064*d,.553,0],[1.196*d,.553,0],.073,bronze,metal,body);
    for(let i=-1;i<=1;i++){
      const z=.52*i;
      rod([.716*d,1.519,z],[.733*d,1.519,z],.204,i?0xcb874d:0xa46438,mats.wood,body);
      rod([.731*d,1.519,z],[.738*d,1.519,z],.078,dark,mats.wood,body);
      for(const r of [.103,.145,.196])loop(.732*d,1.519,z,r,.008,oak,'x',body);
      for(let k=0;k<3;k++)loop((.449+.015*k)*d,1.52,z,.222,.011,0xd9b783,'x',body);
    }
    for(const k of both)for(let j=0;j<4;j++)
      loop(.778*d,1.418+j*.023,1.024*k,.087,.014,oak,'y',body);
    for(let j=0;j<3;j++){
      const h=.89+.213*j;
      box(d*.868,h,0,.037,.141,2.009,j===1?0x8d4e2e:cedar,mats.wood,0,0,0,body);
      for(const a of both)oval(d*.884,h,a*.927,.012,.022,.022,bronze,metal,body);
    }
    box(0,1.333,1.023*d,1.648,.053,.155,cedar,mats.wood,0,0,0,body);
  }
  const mat=paint(384,512,c=>{
    c.fillStyle='#164558';c.fillRect(0,0,384,512);c.strokeStyle='#ddae64';c.lineWidth=4;
    for(const d of [9,22])c.strokeRect(d,d,384-2*d,512-2*d);
    for(let i=0;i<8;i++)for(let j=0;j<11;j++){
      c.save();c.translate(52+40*i,52+j*40);c.rotate(.77);c.lineWidth=2;
      c.strokeRect(-10,-10,20,20);c.restore();
    }
    c.fillStyle='#ae8f6c46';for(let j=0;j<512;j+=2)c.fillRect(0,j,384,1);
  });
  const cloth=new T.PlaneGeometry(.747,1.804,19,43);
  const {position:p,uv}=cloth.attributes;
  for(let i=0;i<p.count;i++){
    const u=uv.getX(i)-.5,v=1-uv.getY(i);
    const d=1.795*v,h=Math.max(0,d-1.385);
    const along=-.531+Math.min(1.379,d);
    p.setXYZ(i,along+.062*sin(h*6),1.766-h+.025*cos(26*u+v*2)+.017*cos(along*17),u*.815+.547+.016*sin(v*13));
  }
  cloth.computeVertexNormals();
  tiedCloth(s,body,answers,wind);
  s.item(cloth,new T.MeshStandardMaterial({map:mat,emissive:0x172a34,side:T.DoubleSide}),0,0,0,body);
}

function towerSteps(s){
  const {box,rod,oval,mats,metal,loop}=s;
  const z=-103;
  // The eastern arch of the distant brick tower gains a recessed timber
  // screen, stone balusters and a low offering shelf at the roadside.
  for(let j=-5;j<=5;j++){
    const v=z+j*.159;
    box(-6.326,3.416,v,.122,3.99,.127,j%3?dark:cedar);
    for(const h of [2.156,2.617,3.689,5.09])
      oval(-6.253,h,v,.029,.035,.034,bronze,metal);
  }
  for(const d of both){
    rod([-6.246,1.457,z+d*.918],[-6.246,5.569,z+d*.918],.118,red);
    for(const y of [1.524,1.677,5.41])loop(-6.246,y,z+d*.918,.124,.012,bronze);
    for(let j=0;j<11;j++){
      const t=PI*j/21;
      box(-6.28,5.251+1.049*sin(t),z+d*1.049*cos(t),.176,.152,.202,0xcbb496,mats.stone,0,-t*d);
    }
    if(d===1)for(let i=-5;i<=5;i++){
      const u=z+i*.93;
      if(Math.abs(i)<2)continue;
      const x=-5.26;
      box(x,1.916,u,.177,.868,.173,0xe0cdb7,mats.stone);
      box(x,2.35,u,.234,.121,.235,0xcbb39e,mats.stone);
      oval(x,2.428,u,.102,.091,.106,0xe4d6bf,mats.stone);
      if(i>=-4&&i<=-2||i>=3)for(const h of [1.687,2.188])
        box(x,h,u-.46,.129,.124,.926,0xd5b693,mats.stone);
    }
    const x=-5.391,v=z+1.279*d;
    rod([x,1.46,v],[x,2.244,v],.065,bronze,metal);
    for(const y of [1.461,1.611,2.204])loop(x,y,v,.092,.024,gold);
    s.lamp(x,2.459,v,1.986);
  }
  for(let i=0;i<6;i++){
    box(-3.21-i*.247,.116+.118*i,z-2.55,.256,.232+.236*i,2.076,0xbaa885,mats.stone);
    box(-3.21-i*.247,.236+.236*i,z-2.55,.29,.045,2.158,0xd6c2a9,mats.stone);
  }
  s.solid(-3.86,z-2.55,1.592,2.158,1.525,'steps');
  for(let i=0;i<15;i++)for(let j=0;j<5;j++){
    const v=z+(i-7)*.901;
    box(-4.663,.162+j*.269,v,.118,.25,.893,j%2?0xb69872:0xc7a67e,mats.stone);
  }
  for(const d of both){
    const v=z+(d>0?1.422:-3.972);
    box(-4.444,.339,v,.51,.68,.535,0xd5bea4,mats.stone);
    box(-4.444,.691,v,.564,.084,.563,0xd5bea4,mats.stone);
    s.oval(-4.444,.79,v,.148,.119,.148,bronze,metal);
    loop(-4.444,.818,v,.149,.014,gold);
    s.solid(-4.448,v,.572,.55,.99,'post');
  }
}

// Water appears just under the timber lip; a piece of sky bends around
// the moving wake. The bucket and ladle are deliberately outside the lane.
function courtyard(s,time,answers){
  const {box,rod,oval,loop,metal,mats,rng}=s;
  const x=12.5,z=-97.5;
  const water=new T.ShaderMaterial({
    uniforms:{sky:{value:mats.sky},time},
    vertexShader:`
      varying vec3 p;
      varying vec2 q;
      void main(){
        q=uv-.5;p=(modelMatrix*vec4(position,1.)).xyz;
        gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`
      varying vec3 p;
      varying vec2 q;
      uniform sampler2D sky;
      uniform float time;
      void main(){
        float d=length(q);
        float k=cos(154.*d-4.53*time)*exp(-4.3*d);
        vec3 ray=reflect(normalize(p-cameraPosition),normalize(vec3(.073*k,1.,.132*k)));
        vec3 glow=texture2D(sky,vec2(.413+.23*ray.x,.739+.25*ray.z)).rgb;
        vec3 water=vec3(.018,.034,.043)+glow*vec3(.171,.31,.328);
        gl_FragColor=vec4(water*(1.-.83*smoothstep(.21,.487,d)),1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  s.item(new T.CircleGeometry(.485,64).rotateX(-PI/2),water,x,.554,z);
  const X=x-1.159,Z=z+.773;
  for(let j=0;j<19;j++){
    const a=tau*j/19;
    box(X+.211*sin(a),.213,Z+.211*cos(a),.067,.426,.026,j%3?cedar:oak,mats.wood,a);
  }
  for(const h of [.092,.297,.419])loop(X,h,Z,.221,.017,bronze);
  rod([X,.011,Z],[X,.059,Z],.203,dark);
  loop(X,.422,Z,.207,.014,oak,'x');
  const dipper=s.group(X,.473,Z);
  rod([-.084,.026,-.133],[.312,-.041,.197],.018,oak,mats.wood,dipper);
  oval(-.09,.013,-.14,.132,.083,.117,0xda9d54,metal,dipper);
  const drink=s.group(0,0,0,dipper);
  oval(-.09,.028,-.14,.103,.069,.089,0x596555,metal,drink);
  const damp=s.group(x,.702,z+.542);
  for(let i=0;i<24;i++)oval(.164*rng()-.172,.002,rng()*.085-.064,.006+.038*rng(),
    .003,.012+.034*rng(),0x8c5e3d,metal,damp);
  damp.visible=false;
  answers.push((seen,delivered)=>{
    dipper.rotation.x=delivered?PI:0;
    dipper.position.y=delivered?.516:.473;
    drink.visible=!delivered;damp.visible=seen.has(3);
  });
  // A bamboo screen with the rolled edge and bound joints visible from the well.
  for(let i=-26;i<=26;i++){
    const u=x+i*.077;
    const cap=3.41+.11*sin(i*4.81);
    rod([u,.29,-99.11],[u,cap,-99.11],.036,i%3?0xd3a360:0xc99859,mats.wood);
    for(let k=0;k<4;k++){
      const y=.56+k*.752+.116*cos(i);
      rod([u,y,-99.11],[u,y+.027,-99.11],.04,0x8f692a,s.plain);
    }
  }
  for(const y of [.43,1.89,3.12]){
    rod([x-2.089,y,-99.048],[x+2.089,y,-99.048],.046,cedar);
    for(let j=-4;j<=4;j++)for(const a of both){
      const u=x+j*.475;
      rod([u-.071,y+a*.104,-99.09],[u+.071,y-a*.104,-98.98],.012,dark);
    }
  }
  const grass=[];
  for(let j=0;j<420;j++){
    const a=j*2.38,u=x+1.88*sin(a)+rng()*.42-.21;
    grass.push([u,.08,-99.018+rng()*.377,.023,.134+.226*rng(),.024,j%2?0x867d38:0x81762f,a,.24,.7*sin(a)]);
  }
  instances(s.root,new T.ConeGeometry(1,1,4),s.plain,grass,false);
  for(let j=0;j<9;j++)box(x-1.72+j*.436,.012,z+.707*sin(j*1.963),.435,.044,.613,0xa68e6a,mats.stone,j*.27);
  for(let j=-1;j<=1;j++){
    const tx=x+1.593,tz=z+j*.458;
    oval(tx,.24,tz,.194,.234,.196,j?0x81492c:0x414d49,metal);
    rod([tx,.368,tz],[tx,.496,tz],.116,0x8c4828,metal);
    loop(tx,.491,tz,.119,.014,bronze);
    oval(tx,.493,tz,.112,.008,.112,0x211d1a);
  }
  s.solid(x+1.591,z,.461,1.37,.55,'pile');
}

function avenueTrees(s,wind){
  const {rng,mats}=s;
  const sites=[[-5.47,-62.91,7.08],[5.18,-67.38,6.314],[-5.297,-77.45,8.634],
    [5.301,-82.17,7.348],[5.366,-97.519,7.345],[5.157,-109.684,6.984]];
  const willow=paint(384,512,c=>{
    for(let k=-4;k<=4;k++){
      const x=191+k*21,y=473+18*rng();
      c.beginPath();c.moveTo(192,11);c.quadraticCurveTo(x*1.72-133,184,x,y);
      c.strokeStyle='#80624a';c.lineWidth=2;c.stroke();
      for(let j=0;j<32;j++){
        const t=(j+1)/32,u=1-t;
        const px=u*u*192+2*u*t*(x*1.72-133)+t*t*x;
        const py=u*u*11+2*u*t*184+t*t*y;
        c.save();c.translate(px,py);
        c.rotate((j%2?1:-1)*(.19+rng()*.491));
        const a=Math.round(123+rng()*130);
        c.fillStyle='rgb('+a+','+a+','+Math.floor(a*.714)+')';
        c.beginPath();c.ellipse(0,15,2.4+rng()*3,18+rng()*11,0,0,tau);c.fill();
        c.restore();
      }
    }
  });
  const crown=paint(256,256,c=>{
    for(let i=0;i<15;i++){
      const a=2.38*i,r=61+59*rng(),x=125+r*cos(a),y=128+r*sin(a);
      c.lineWidth=2.51;c.strokeStyle='#776046';
      c.beginPath();c.moveTo(125,128);c.lineTo(x,y);c.stroke();
      for(let j=0;j<43;j++){
        const t=.29+.73*rng(),v=a+rng()*2.8-1.4;
        const z=Math.round(136+119*rng());c.fillStyle='rgb('+z+','+z+','+Math.floor(z*.742)+')';
        c.beginPath();c.ellipse(125+r*t*cos(a)+9*sin(41*j),128+r*t*sin(a)+15*cos(37*j),4+3*rng(),9+6*rng(),v,0,tau);c.fill();
      }
    }
  });
  const sticks=[],fronds=[],leaves=[],under=[];
  function segment(a,b,r){
    const [x,y,z]=a,[X,Y,Z]=b,dx=X-x,dy=Y-y,dz=Z-z;
    sticks.push([(x+X)/2,(y+Y)/2,(z+Z)/2,r,hypot(dx,dy,dz),r,0xcfbda7,
      Math.atan2(dx,dz),Math.atan2(hypot(dx,dz),dy)]);
  }
  for(const [x,z,h] of sites){
    const offset=.24*sin(z);
    segment([x,-.08,z],[x+offset,h*.408,z+.076],.211);
    segment([x+offset,h*.382,z+.076],[x-.153,h*.808,z+.229],.139);
    s.solid(x,z,.46,.432,4.49,'tree');
    const fall=x<0?0xaaa34b:0xccab4d;
    for(let i=0;i<10;i++){
      const a=i*2.4+x-z,r=1.425+1.28*rng();
      const q=[x+r*.64*cos(a),h*(.619+.21*rng()),z+r*.64*sin(a)];
      segment([x+offset,h*(.399+.0218*i),z+.076],q,.092);
      for(let j=0;j<4;j++){
        const v=a+j*.614-.947;
        const tip=[q[0]+1.512*cos(v),q[1]+.277+1.264*rng(),q[2]+1.312*sin(v)];
        segment(q,tip,.039);
        for(let m=0;m<3;m++){
          const tone=[0x566335,0x909040,fall,0x748538][Math.floor(rng()*4)];
          leaves.push([tip[0]+rng()-.5,tip[1]+.71*rng(),tip[2]+rng()-.5,1.839,1.648,1,tone,
            6.28*rng(),-.66+rng()*1.32,6.28*rng()]);
        }
        if(j%2===0){
          const len=1.506+1.8*rng();
          fronds.push([tip[0],tip[1]-.476*len,tip[2],1.641,len,1,fall,v-.257,.213*rng(),.12*sin(i)]);
        }
      }
      segment([x+.697*cos(a),-.043,z+.687*sin(a)],[x,.357,z],.061);
    }
    for(let j=0;j<107;j++){
      const u=x+(rng()-.567)*3.712,v=z+6.51*(rng()-.5);
      if(Math.abs(u)>6.576)continue;
      const pos=.014+.006*rng()+(Math.abs(u)>5.558?.093:0);
      under.push([u,pos,v,.016+.024*rng(),.007,.061*rng()+.013,j%3?0xa16d35:0xdbb05b,
        rng()*6.28,rng()*.23,rng()*.17]);
    }
  }
  const wood=trunkMaterial();
  instances(s.root,new T.CylinderGeometry(.56,1,1,8),wood,sticks);
  instances(s.root,new T.SphereGeometry(1,5,3),s.plain,under,false);
  const crownMat=new T.MeshLambertMaterial({map:crown,alphaTest:.36,side:T.DoubleSide});
  const tails=crownMat.clone();tails.map=willow;
  tails.onBeforeCompile=shader=>{
    shader.uniforms.outerWind=wind;
    shader.vertexShader='uniform float outerWind;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      float freeEdge=1.-uv.y;
      float phase=outerWind*1.43+instanceMatrix[3].x*.16+instanceMatrix[3].z;
      transformed.x+=freeEdge*(.075*sin(phase+freeEdge*2.)+.04*cos(phase*1.51));
      transformed.z+=freeEdge*.115*cos(phase+freeEdge);
    `);
  };
  instances(s.root,new T.PlaneGeometry(),crownMat,leaves);
  instances(s.root,new T.PlaneGeometry(1,1,1,5),tails,fronds,false);
}

function moteLight(s,wind){
  const {rng}=s;
  const dust=[],seeds=[];
  for(let j=0;j<728;j++){
    dust.push(10.55*(rng()-.5),rng()*5,-55.8-rng()*57.212);
    seeds.push(rng());
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(dust,3));
  g.setAttribute('seed',new T.Float32BufferAttribute(seeds,1));
  const motes=new T.Points(g,new T.ShaderMaterial({
    uniforms:{time:wind},transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`
      attribute float seed;
      uniform float time;
      varying float glow;
      void main(){
        float n=seed*63.38;
        vec3 p=position+vec3(.51*sin(time*.53+n),0.,.479*sin(time*.414+n*.47));
        p.y=mod(position.y+(seed*.043+.031)*time,4.82);
        vec4 eye=modelViewMatrix*vec4(p,1.);
        gl_Position=projectionMatrix*eye;
        gl_PointSize=clamp((6.+8.*seed)/max(1.,-eye.z),1.05,5.);
        glow=(.4+.31*sin(1.75*time+n))*(1.-smoothstep(5.,18.,-eye.z))*smoothstep(.0,.52,p.y);
      }`,
    fragmentShader:`
      varying float glow;
      void main(){
        float d=length(gl_PointCoord-.5);
        gl_FragColor=vec4(1.,.56,.192,glow*(1.-smoothstep(.08,.5,d)));
      }`
  }));
  s.root.add(motes);
  const veil=new T.ShaderMaterial({
    transparent:true,side:T.DoubleSide,forceSinglePass:true,depthWrite:false,
    blending:T.AdditiveBlending,uniforms:{time:wind},
    vertexShader:`
      varying vec2 v;
      varying vec3 p;
      void main(){
        v=uv;p=(modelMatrix*vec4(position,1.)).xyz;
        gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`
      uniform float time;
      varying vec2 v;
      varying vec3 p;
      void main(){
        float d=length(p-cameraPosition);
        float fade=smoothstep(.44,3.66,d)*(1.-smoothstep(19.,33.,d));
        float u=v.x;
        float layers=.62+.25*sin(34.*u+time*.44)+.11*sin(98.*u-time*.56);
        float edge=sin(v.y*3.14159)*sin(v.x*3.14159);
        gl_FragColor=vec4(1.,.516,.178,.158*edge*layers*fade);
      }`
  });
  const lances=new T.PlaneGeometry(3.89,6.82).rotateY(.9);
  const p=lances.attributes.position;
  for(let i=0;i<p.count;i++){
    p.setX(i,p.getX(i)-p.getY(i)*1.143);
    p.setZ(i,p.getZ(i)+p.getY(i)*.562);
  }
  for(const z of [-63,-76.9,-92.63,-103.41])
    s.item(lances,veil,-.779,3.423,z);
}

// Cloth, wicks, water and the last morsel follow the optional errand.
// The book supplies its state so a saved visit is reflected on first sight.
function tiedCloth(s,body,answers,wind){
  const map=paint(312,744,c=>{
    c.fillStyle='#24424a';c.fillRect(0,0,312,744);
    c.strokeStyle='#f4c371';c.lineCap='round';c.lineJoin='round';
    c.lineWidth=5;c.setLineDash([8,3]);
    c.strokeRect(14,13,284,716);c.strokeRect(23,23,266,699);
    c.fillStyle='#f0d48a';c.lineWidth=8;
    for(let j=0;j<2;j++){
      c.save();c.translate(154,229+j*229);c.rotate(j?.117:-.176);c.scale(j?.79:1,j?.75:1);
      c.stroke(new Path2D('M-102 -45 Q-86 34 -28 52 L-30 67 L36 67 L28 52 Q67 48 105 -47 Q12 -72 -102 -45 Z M-85 -42 Q-21 -26 91 -46 M-27 52 L28 52 M-64 -16 Q-27 11 7 8 Q42 9 68 -12'));
      c.restore();
    }
    for(let i=0;i<744;i+=3){c.fillStyle='#f4c27422';c.fillRect(0,i,312,1);}
  });
  const geo=new T.PlaneGeometry(.228,.693,12,31);
  const {uv,position:p}=geo.attributes;
  for(let i=0;i<p.count;i++){
    const u=uv.getX(i)-.5,v=1-uv.getY(i);
    p.setXYZ(i,.026*sin(9*v+4*u)+.137*Math.sin(v*2.88),-.699*v+.016*v*sin(27*u),u*.251);
  }
  geo.computeVertexNormals();
  const mat=new T.MeshStandardMaterial({map,emissiveMap:map,emissive:0x888169,roughness:.72,side:T.DoubleSide});
  mat.onBeforeCompile=shader=>{
    shader.uniforms.time=wind;
    shader.vertexShader='uniform float time;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      float v=1.-uv.y;transformed.z+=.047*v*sin(3.51*time+v*5.);
      transformed.x+=.029*v*cos(2.*time+v*7.);
    `);
  };
  const strip=s.item(geo,mat,.996,1.518,.406,body);
  const knot=s.group(.971,1.527,.406,body);
  for(const d of both){
    s.rod([.732,1.438,.406+d*.166],[.995,1.516,.406+d*.128],.013,oak,s.mats.wood,body);
    const path=[[.753,1.579,.477],[1.016,1.476,.479],[1.045,1.128,.482],
      [1.085,.784,.235],[1.129,.47,.058],[1.164,.607,-.08],[1.1,.724,.044]];
    const cord=new T.CatmullRomCurve3(path.map(([x,y,z])=>new T.Vector3(x,y,z+d*.012)));
    s.item(new T.TubeGeometry(cord,47,.009,6),new T.MeshStandardMaterial({color:0xc68c41}),0,0,0,body);
    s.loop(.041,.019,.044*d,.039,.009,gold,'x',knot);
  }
  s.rod([.985,1.521,.236],[.985,1.521,.577],.015,oak,s.mats.wood,body);
  answers.push(seen=>{knot.visible=strip.visible=!seen.has(0);});
}

function offerings(s,answers,flatbread,vapour,wind){
  const {box,oval,loop,metal,mats}=s;
  const lamps=[],halos=[];
  for(const d of both){
    const z=-88.51+d*2.175;
    lamps.push(s.lamp(-17.376,1.191,z,1.629));
    halos.push(s.glow(-17.196,1.246,z,1.883,0xffaa45,.226));
  }
  const x=17.284,z=-88.247;
  s.solid(x,z,.524,.953,1.074,'post');
  box(x,.894,z,.493,.059,.939,cedar);
  box(x,.928,z,.468,.023,.888,0x482220,mats.cloth);
  for(const d of both){
    box(x,.393,z+d*.328,.352,.796,.106,dark);
    box(x,.806,z+d*.326,.441,.146,.128,cedar);
    box(x,.124,z+d*.326,.392,.044,.127,bronze,metal);
    box(x+d*.242,.911,z,.017,.026,.942,gold,metal);
  }
  box(x,.312,z,.059,.092,.731,cedar);
  const fill=[];
  for(const d of both){
    const Y=.942,k=d===1?.743:1,Z=z+d*.186;
    const bowl=new T.LatheGeometry([[0,0],[.074,0],[.071,.026],[.077,.039],
      [.122,.065],[.144,.12],[.159,.176],[.149,.183],[.133,.123],[.092,.078],[0,.063]]
      .map(p=>new T.Vector2(...p)),44);
    const glaze=metal.clone();glaze.color.setHex(d===1?0x9eccb1:0xd9ddbd);
    glaze.emissive.setHex(0x36281a);glaze.roughness=.185;
    const cup=s.item(bowl,glaze,x,Y,Z);cup.scale.setScalar(k);
    for(const [h,r] of [[.019,.073],[.161,.154],[.178,.155]])loop(x,Y+h*k,Z,r*k,.004,gold);
    const water=s.group(x,Y+.149*k,Z);
    oval(0,0,0,.139*k,.004,.139*k,0x6a9f98,metal,water);
    loop(0,.005,0,.118*k,.002,0xd8cc9b,'y',water);
    const ripple=new T.Mesh(new T.TorusGeometry(.106*k,.0023,5,36),new T.MeshBasicMaterial({
      color:0xffedc7,transparent:true,depthWrite:false
    }));
    ripple.rotation.x=PI/2;ripple.position.y=.006;water.add(ripple);
    fill.push({water,ripple,k});
    water.visible=false;
  }
  const meal=flatbread(s,0);
  meal.position.set(17.678,.192,-89.024);meal.rotation.y=.87;
  const steam=vapour(s,wind,17.677,.236,-89.026,.538,.836);
  steam.visible=meal.visible=false;
  const glimmer=s.glow(17.127,1.167,z,.836,0xffb448,.27);
  answers.push((seen,delivered,elapsed=3)=>{
    const bright=seen.has(1);
    lamps[0].visible=bright;
    lamps[1].scale.x=bright?1:.612;
    for(const h of halos)h.material.opacity=bright?.624:.11;
    glimmer.material.opacity=bright?.461:.042;
    for(const {water,ripple,k} of fill){
      const t=elapsed-(k===1?0:1.27);
      water.visible=delivered&&t>0;
      if(!water.visible)continue;
      const depth=T.MathUtils.smoothstep(t,0,.57);
      water.position.y=.942+k*(.069+.08*depth);
      water.scale.setScalar(.5+.5*depth);
      ripple.visible=t<.95;
      ripple.scale.setScalar(.16+.83*T.MathUtils.smoothstep(t,0,.95));
      ripple.material.opacity=.84*(1-T.MathUtils.smoothstep(t,.32,.95));
    }
    steam.visible=meal.visible=delivered&&elapsed>2;
  });
}

export function beyondGate(s,scene,world,flatbread,vapour){
  const answers=[];
  streets(s);
  for(const d of both)wardGate(s,d);
  earth(s,world.wind);cart(s,answers,world.wind);courtyard(s,world.wind,answers);towerSteps(s);
  offerings(s,answers,flatbread,vapour,world.wind);
  avenueTrees(s,world.wind);moteLight(s,world.wind);
  s.finish();
  // Let the old skyline take over beyond the range where the north
  // passage reveals near detail. This also excludes it from shadow passes.
  const close=new T.LOD();
  close.name='Outer wards walk';
  close.position.z=-84;s.root.position.z=84;
  close.addLevel(s.root,0).addLevel(new T.Group(),77,.025);
  let previous;
  function enter(){
    previous=world.north;
    world.north=-113;
    scene.add(close);world.blocks.push(...s.blocks);
  }
  function leave(){
    if(previous===undefined)delete world.north;
    else world.north=previous;
    scene.remove(close);
    for(const b of s.blocks){
      const i=world.blocks.indexOf(b);
      if(i>=0)world.blocks.splice(i,1);
    }
  }
  const sun=scene.children.find(o=>o.isDirectionalLight);
  const sky=scene.children.find(o=>o.material?.map===s.mats.sky);
  const ambient=scene.children.find(o=>o.isHemisphereLight);
  const haze=new T.Color(0xe4b174),air=new T.Color(0xb2c3dc),beam=new T.Color(0xffbf79);
  const dusk=new T.Color(0xffba8a);
  function update(t,palette){
    const k=T.MathUtils.smoothstep(-sun.target.position.z,50,63);
    scene.fog.color.set(palette[0]).lerp(haze,.607*k);
    scene.fog.density=palette[1]-.0021*k;
    ambient.color.set(palette[4]).lerp(air,.864*k);
    ambient.intensity=palette[6]+.407*k;
    sun.color.set(palette[2]).lerp(beam,.572*k);
    sun.intensity=palette[3]+k*(.521+.144*sin(.71*t));
    sky.material.color.set(palette[7]).lerp(dusk,.608*k);
    for(const tick of s.ticks)tick(t);
  }
  function roadside(seen,delivered,elapsed){
    for(const apply of answers)apply(seen,delivered,elapsed);
  }
  roadside(new Set(),false);
  return {enter,leave,update,roadside};
}
