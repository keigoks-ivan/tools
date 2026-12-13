import * as T from 'three';
import { createArchitecture } from './architecture.js';
import { foliage, leafSpray, swifts, instances, paint } from './environment.js';
import { silkPattern } from './brocade.js';
import { clamp } from './traversal.js';

const {PI,abs,sin,cos,exp}=Math;
const earth=0xc69a69,oak=0xad6336,dark=0x512619,iron=0x544538,gold=0xf9bd69;
const sides=[-1,1],bridges=[-29,3,35],channel=70.6;
const crown=x=>.71*Math.max(0,1-(x/68)**2);
const path=x=>3+1.72*sin((x+65)*PI/65)*sin((x+65)*PI/130)+.31*sin((x+65)*PI/13);
const trace=(d,w)=>exp(-((d/w)**2));

// Crown, drainage and the banks are one continuous section. Each ditch has
// sloping earth sides. The pedestrian bridges belong to this fictional errand.
function avenue(s){
  const {mats,rng}=s;
  const soil=mats.dust.clone();
  soil.map=soil.bumpMap=mats.dust.map.clone();soil.map.repeat.set(52,99);
  soil.vertexColors=true;soil.color.setHex(0xe6d4bf);
  const g=new T.PlaneGeometry(168,320,512,256).rotateX(-PI/2);
  const {position:p}=g.attributes,colors=[],tone=new T.Color();
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),z=p.getZ(i),ax=abs(x),d=abs(ax-channel);
    const bank=clamp((1.65-d)/.48,0,1);
    const groove=trace(abs(z-path(x))-.67,.23);
    const ruts=trace(abs(ax-60-.28*sin(z*.26))-.79,.17)+trace(abs(ax-52-.1*sin(z*.45))-.65,.23);
    const wav=.035*sin(z*.41+.73*x)+.022*sin(x*.2-z*.58);
    const dirt=.97+wav+.065*rng()-.19*bank-.16*groove-.1*ruts-.086*trace(ax-66,1.2);
    tone.set(ax<68?0xf0dabe:0xccac85).multiplyScalar(dirt);
    colors.push(tone.r,tone.g,tone.b);
    p.setY(i,crown(x)-.023-2.02*bank+wav*.24-.019*rng()-.02*groove-.024*ruts);
  }
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  g.computeVertexNormals();
  const floor=s.item(g,soil,0,0,0);floor.castShadow=false;
  s.height=crown;
  s.canWalk=(x,z)=>abs(abs(x)-channel)>1.82||bridges.some(a=>abs(a-z)<1.64);
  const water=new T.ShaderMaterial({uniforms:{time:s.wind,sky:{value:mats.sky}},
    vertexShader:`varying vec3 pos;
      void main(){vec4 world=modelMatrix*vec4(position,1.);pos=world.xyz;gl_Position=projectionMatrix*viewMatrix*world;}`,
    fragmentShader:`varying vec3 pos;uniform float time;uniform sampler2D sky;
    void main(){
      float ripple=.06*sin(18.*pos.z+4.*time+sin(16.*pos.x))+.021*sin(38.*pos.z-time*2.);
      vec3 v=normalize(pos-cameraPosition);
      vec3 ray=reflect(v,normalize(vec3(.036*sin(21.*pos.x+time),1.,ripple)));
      vec3 shine=texture2D(sky,vec2(ray.x*.21+.41,.56+ray.y*.33)).rgb;
      vec3 col=mix(vec3(.054,.141,.114),shine,.24+.54*pow(1.-abs(v.y),3.));
      gl_FragColor=vec4(col+vec3(.062,.05,.029)*sin(47.*pos.z+time+ripple*17.),1.);
    }`});
  for(const side of sides){
    const x=channel*side;
    const stream=s.item(new T.PlaneGeometry(2.75,298).rotateX(-PI/2),water,x,-1.16,0);
    stream.castShadow=false;
    for(const z of bridges){
      for(let j=-5;j<=5;j++)s.box(x+.395*j,.019,z,.385,.114,3.78,rng()<.4?0xa9764a:0x92633d);
      for(const edge of sides){
        s.box(x,.096,z+edge*1.873,4.4,.17,.138,dark);
        for(let i=-2;i<=2;i++){
          const u=x+i*1.06,v=z+edge*1.87;
          s.box(u,.422,v,.139,1.07,.139,oak);s.oval(u,.982,v,.087,.067,.087,gold,s.metal);
        }
        s.box(x,.84,z+edge*1.87,4.44,.098,.106,oak);
        s.box(x,.38,z+edge*1.87,4.44,.06,.068,oak);
        s.solid(x,z+edge*1.87,4.46,.132,1);
      }
    }
  }
  // A second, continuous imprint at wheel spacing survives even close to the ground.
  for(const side of sides){
    const geo=new T.PlaneGeometry(1,1,340,1),pos=geo.attributes.position;
    for(let i=0;i<pos.count;i++){
      const x=pos.getX(i)*132;
      pos.setXYZ(i,x,crown(x)-.007,path(x)+side*.673+pos.getY(i)*.084+.024*sin(x*2.3));
    }
    const rut=s.item(geo,new T.MeshBasicMaterial({color:0x6f4424,side:T.DoubleSide,transparent:true,opacity:.38,depthWrite:false}),0,0,0);
    rut.castShadow=false;
  }
}

function boundary(s){
  const a=createArchitecture(T,s.root,s.mats);
  for(const d of sides){
    const x=d*80.85,angle=-d*PI/2;
    a.gate(x,3,angle);
    for(const i of sides){
      for(let j=0;j<6;j++)a.wall(d*77.76,3+i*(21+j*26),26,angle);
      s.solid(x,3+i*5.53,6.4,5.71);
    }
    for(let i=-8;i<=8;i++){
      const z=i*15.1+3;
      a.shop(d*(92.9+5*s.rng()),z,11.5,7.9,angle,i+9);
    }
    a.tower(d*97,-64,-d*PI/2);
    s.box(x+d*2.23,2.12,3,.24,4.24,5.26,0x8c311f);
    for(let j=-8;j<=8;j++)s.box(x+d*2.07,2.12,3+j*.308,.048,4.24,.022,dark);
    for(const k of sides){
      for(let j=0;j<4;j++)s.box(x+d*2, .36+j*1.12,3+k*1.29,.085,.157,2.51,dark);
      const u=x+d*1.91;
      s.loop(u,1.56,3+k*.34,.141,.024,iron,'x');
      s.oval(u,1.71,3+k*.34,.07,.098,.098,gold,s.metal);
    }
    // The short view towards the south terminates in the five openings of Mingde Gate.
    s.box(d*54.3,4.32,145,53.1,8.64,13,0xb98b5e,s.mats.plaster);
  }
  for(let j=-2;j<=2;j++){
    s.box(j*9.35,7.1,145,9.35,3.2,17.5,0xc8a17a,s.mats.plaster);
    s.box(j*9.35,2.78,146.4,5.44,5.56,.42,0x361914);
  }
  for(let j=-2.5;j<3;j++){
    const edge=abs(j)===2.5,x=edge?Math.sign(j)*24.475:j*9.35,w=edge?6.55:4.35;
    s.box(x,2.81,145,w,5.62,17.5,0xcba87d,s.mats.plaster);
    if(edge)s.box(Math.sign(j)*25.5625,7.1,145,4.375,3.2,17.5,0xc8a17a,s.mats.plaster);
    s.box(x,.74,145,w+.07,1.47,17.63,0xbeb29d,s.mats.stone);
  }
  for(const d of sides){
    s.box(0,8.73,145+d*8.62,55.59,.25,.81,0x8d7057);
    for(let i=-16;i<=16;i++)s.box(i*1.68,9.26,145+d*8.62,.17,1.26,.17,0x924630);
    for(const y of [9.39,9.86])s.box(0,y,145+d*8.62,54,.119,.119,0x973c24);
    for(let i=0;i<32;i++)s.box(d*(28.6+i*1.646),8.99,139.46,1.03,.86,.96,0xc6926b,s.mats.plaster);
  }
  const upper=s.group(0,8.62,145),pavilion=createArchitecture(T,upper,s.mats);
  upper.scale.set(2.68,1.56,1.62);
  pavilion.gate(0,0,PI);pavilion.finish();
  a.finish();
}

// Only the gate's footprint and five openings are measured. The screen
// walls, joinery and compressed northern wards are an interpretive backdrop.
function roofline(s){
  const {box,rod,mats,root}=s;
  for(let j=-2;j<=2;j++){
    const x=9.35*j;
    box(x,5.68,136.22,5.94,.36,.47,0x77321c);
    box(x,5.97,136.23,6.45,.18,.64,0x9c4430);
    for(const d of sides){
      for(let n=0;n<6;n++)rod([x+d*2.4,.08,136.56+n*1.67],[x+d*2.4,5.63,136.56+n*1.67],.184,0x772d1f);
      box(x+d*1.22,2.73,145.6,2.43,5.44,.29,0x8e3822);
    }
  }
  for(const d of sides){
    for(let j=0;j<7;j++){
      const x=d*(j+.5)*2.95;
      box(x,12.62,139.2,2.95,6.47,.32,0x662a1c);
      for(let n=-4;n<=4;n++)box(x+n*.31,13.44,138.983,.091,4.21,.13,0xa44525);
      for(const y of [11.32,15.4])box(x,y,138.91,2.95,.13,.25,0xc18952);
    }
    box(d*92,4,-147,138,8,6,0xb3845a,mats.plaster);
  }
  const distant=s.group(0,2.8,-144);
  distant.scale.set(2.89,1.52,1.63);
  const hall=createArchitecture(T,distant,mats);
  hall.gate(0,0,0);hall.finish();
  box(0,2.77,-145,53,5.55,9.29,0xbd9268,mats.plaster);
  for(const d of sides){
    const courtyard=s.group(107*d,0,d*51);
    const wards=createArchitecture(T,courtyard,mats);
    courtyard.scale.set(1.31,1.32,1.14);
    wards.tower(0,0,-d*PI/2);wards.finish();
  }
  // A screen of lower roofs and trees behind the ward walls.
  const canopies=[],posts=[];
  for(const d of sides)for(let i=0;i<55;i++){
    const z=(i-27)*4.34,x=d*(92.3+9*s.rng()),h=5.97+s.rng()*4.6;
    posts.push([x,h*.41,z,.22,h*.82,.22,0x774e2c]);
    for(let n=0;n<21;n++)canopies.push([x+1.43*sin(n*2.4),h-1.83*s.rng(),z+1.43*cos(n*2.4),
      3.88,3.54+s.rng(),1,[0x889454,0x7b8734,0x577435][(i+n)%3],n*.56,n*.26,i*.41]);
  }
  instances(root,new T.CylinderGeometry(.6,1,1,5),mats.wood,posts,false);
  const leaves=new T.MeshLambertMaterial({map:leafSpray(s.rng),side:T.DoubleSide,alphaTest:.34});
  instances(root,new T.PlaneGeometry(),leaves,canopies,false);
}

function banks(s){
  const {root,plain,rng}=s;
  const rushes=[],silts=[],petals=[];
  const spray=paint(256,256,c=>{
    for(let j=0;j<32;j++){
      const x=34+rng()*184,y=rng()*136,b=104+rng()*48;
      c.fillStyle=['#f3cb78','#e4de95','#90813f','#719051'][j%4];
      c.beginPath();c.moveTo(b-3,256);c.quadraticCurveTo(x,31+y*.7,x+rng()*41-20,y);
      c.quadraticCurveTo(x+7,41+y*.7,b+4,256);c.fill();
    }
  });
  const tufts=new T.MeshLambertMaterial({map:spray,side:T.DoubleSide,alphaTest:.52});
  for(const side of sides){
    for(let i=0;i<1960;i++){
      const z=rng()*201-100,edge=rng()<.5?-1:1;
      if(bridges.some(p=>abs(z-p)<2.1))continue;
      const x=side*(channel+edge*(1.66+rng()*.27));
      const size=.12+.36*rng()*(1+sin(z*.68)*.65);
      rushes.push([x,size*.36-.02,z,.2+size*.48,size,1,0xc8bf87,.81*rng()+PI/2,.42*rng()]);
      silts.push([x-side*edge*.019,-.062,z,.059+rng()*.13,.065+rng()*.142,.109+rng()*.28,
        i%3?0x866048:0x9c785a,i,.81*rng(),rng()]);
      if(i%4===0)petals.push([side*channel+rng()*1.68-.84,-1.14,z,.021,.004,.058,0xb49a4c,z]);
    }
  }
  instances(root,new T.IcosahedronGeometry(1),plain,silts,false);
  instances(root,new T.PlaneGeometry(),tufts,rushes,false);
  instances(root,new T.OctahedronGeometry(1),plain,petals,false);
}

function shade(s){
  const {rng,root,mats}=s;
  const loc=[],foot=[],grass=[],petals=[];
  const mask=paint(128,128,c=>{
    const g=c.createRadialGradient(64,64,0,64,64,64);
    g.addColorStop(0,'#25100df8');g.addColorStop(.45,'#36240880');g.addColorStop(1,'#30220800');
    c.fillStyle=g;c.fillRect(0,0,128,128);
  });
  for(const d of sides){
    for(let i=-11;i<=11;i++){
      const z=i*11.25-3.1,x=d*(65.66+rng()*.46);
      if(bridges.some(k=>abs(z-k)<3.6))continue;
      loc.push([x,z,7.65+rng()*2.45]);
      foot.push([x,crown(x)-.005,z,6.3,1,5.41]);
      s.solid(x,z,.55,.55,8.1);
      for(let j=0;j<7;j++){
        const a=rng()*PI*2;
        s.rod([x,.25+rng()*.41,z],[x+.78*cos(a),.03,z+.81*sin(a)],.09,0x644c34);
      }
    }
    for(let j=0;j<2300;j++){
      const x=d*(64+rng()*11),z=rng()*128-64;
      if(abs(abs(x)-channel)<1.67||bridges.some(k=>abs(z-k)<2.19))continue;
      const col=[0x95934b,0x82632e,0x6a793e][j%3];
      grass.push([x,crown(x)+.018,z,.034,.085+rng()*.32,.024,col,rng()*6,rng()-.5,rng()-.5]);
      petals.push([x,crown(x)-.004,z,.027+rng()*.028,.007,.093,rng()<.3?0xffefc3:0x9e732e,rng()*6]);
    }
  }
  foliage(root,mats,loc,s.wind);
  s.ticks.push(swifts(root,s.wind,-38,13.9,64,.96));
  instances(root,new T.PlaneGeometry().rotateX(-PI/2),new T.MeshBasicMaterial({
    map:mask,transparent:true,opacity:.65,depthWrite:false}),foot,false,false);
  instances(root,new T.ConeGeometry(.82,1,3),s.plain,grass,false);
  instances(root,new T.BoxGeometry(),s.plain,petals,false);
  const motes=new T.BufferGeometry(),verts=[];
  for(let i=0;i<3300;i++)verts.push(rng()*155,rng()*8,rng()*135);
  motes.setAttribute('position',new T.Float32BufferAttribute(verts,3));
  const points=new T.Points(motes,new T.PointsMaterial({color:0xffedbc,size:.023,opacity:.62,transparent:true,depthWrite:false}));
  root.add(points);
  s.ticks.push(t=>points.position.set(-77.5+sin(t*.29)*2,.34*cos(t*.9),-68+sin(.45*t)));
}

function wheel(s,parent,x,y,z){
  const w=s.group(x,y,z,parent);
  for(const r of [.451,.482,.508])s.loop(0,0,0,r,.019,r===.508?iron:oak,'z',w);
  for(let j=0;j<14;j++){
    const a=j*PI/7;
    s.rod([0,0,0],[.46*cos(a),.46*sin(a),0],.022,oak,s.mats.wood,w);
    s.oval(.426*cos(a),.426*sin(a),.008,.019,.019,.029,gold,s.metal,w);
  }
  s.rod([0,0,-.146],[0,0,.146],.091,dark,s.mats.wood,w);
  for(const d of sides){
    s.loop(0,0,d*.149,.083,.014,gold,'z',w);
    s.box(0,.333,.036*d,.055,.252,.022,0xd34b26,s.plain,0,0,0,w);
  }
  return w;
}

function cargo(s,parent,x,y,z){
  const pot=s.item(new T.LatheGeometry([[.079,0],[.085,.012],[.115,.069],[.109,.139],[.077,.162],
    [.072,.19],[.081,.194],[.081,.21],[.058,.21]].map(([x,y])=>new T.Vector2(x,y)),38),
    new T.MeshStandardMaterial({color:0x607f65,roughness:.24}),x,y,z,parent);
  for(const dy of [.161,.208])s.loop(x,y+dy,z,.081,.005,gold,'y',parent);
  s.oval(x,y+.212,z,.079,.02,.079,0x8c693a,s.mats.wood,parent);
  s.rod([x-.121,y+.11,z],[x+.121,y+.11,z],.006,0xc89962,s.plain,parent);
  return pot;
}

function props(s){
  const cart=s.group(-65.25,.025,3);
  const wheels=sides.map(d=>wheel(s,cart,0,.535,d*.665));
  const {box,rod,loop,oval,mats}=s;
  rod([0,.535,-.72],[0,.535,.72],.075,iron,s.metal,cart);
  for(let i=-4;i<=4;i++)box(0,.683,i*.121,1.55,.083,.117,i%2?oak:0x98633a,mats.wood,0,0,0,cart);
  for(const d of sides){
    box(-.624,.615,d*.392,3.04,.09,.091,oak,mats.wood,0,0,.038,cart);
    for(let i=0;i<8;i++)loop(-1.987+.028*i,.564,d*.392,.059,.011,0xb39568,'x',cart);
    for(const y of [.8,.96]){
      box(0,y,.534*d,1.57,.134,.042,oak,mats.wood,0,0,0,cart);
      box(.747*d,y,0,.043,.134,1.021,dark,mats.wood,0,0,0,cart);
    }
    for(let i=-1;i<=1;i++){
      box(.721*i,.863,d*.557,.053,.476,.052,dark,mats.wood,0,0,0,cart);
      for(let j=0;j<4;j++)box(i*.721,.98+j*.014,d*.557,.072,.011,.071,0xc69458,s.plain,0,0,0,cart);
    }
  }
  const parcel=s.group(0,.737,0,cart);
  for(const x of [-.394,.082,.451])for(const z of [-.293,.251]){
    const group=s.group(x,0,z,parcel);group.scale.setScalar(1.5);
    cargo(s,group,0,0,0);
  }
  const crate=s.group(-.245,1.148,.008,cart);
  const wrap=silkPattern(true);
  wrap.map.repeat.set(2.4,1);
  const bundle=new T.SphereGeometry(1,56,26),fold=bundle.attributes.position;
  for(let i=0;i<fold.count;i++){
    const x=fold.getX(i),y=fold.getY(i),z=fold.getZ(i),a=Math.atan2(x,z);
    const pleat=1+.037*sin(16*a+.41*y)+.019*cos(22*a-y);
    const square=t=>Math.sign(t)*abs(t)**.55;
    fold.setXYZ(i,.416*pleat*square(x),.137*square(y)+.026*cos(a*7)*abs(x*z),.372*pleat*square(z));
  }
  bundle.computeVertexNormals();
  s.item(bundle,wrap,0,.021,0,crate);
  for(const d of sides){
    const binding=s.group(0,0,0,crate);binding.rotation.y=d*.66;
    for(let j=-1;j<=1;j++){
      rod([-.447,.143,j*.015],[0,.181,j*.015],.012,0xc89850,mats.cloth,binding);
      rod([.447,.143,j*.015],[0,.181,j*.015],.012,0xd8b471,mats.cloth,binding);
      for(const k of sides)rod([.447*k,.143,j*.015],[.481*k,-.172,j*.015],.012,0xb68845,mats.cloth,binding);
    }
    loop(0,.213,.061,.056,.013,gold,'x',binding);
    oval(0,.174,0,.048,.049,.053,gold,mats.cloth,binding);
  }
  const peg=s.group(.01,.535,.828,cart);
  box(0,0,0,.056,.251,.042,gold,s.metal,0,0,0,peg);
  const latch=s.group(.01,1.154,.644,cart);
  box(0,0,0,.05,.121,.024,0xee3527,mats.cloth,0,0,0,latch);
  const obstruction=s.solid(-65.25,3,1.63,1.22,1.05);
  // A pair of covered medicine stands, visually distinct on the two banks.
  const paper=paint(512,768,c=>{
    c.fillStyle='#e7c994';c.fillRect(0,0,512,768);
    for(let i=0;i<4800;i++){
      c.fillStyle=i%3?'#69390522':'#fff5c84d';
      c.fillRect(512*s.rng(),768*s.rng(),1+7*s.rng(),.5+1.26*s.rng());
    }
    c.strokeStyle='#9a572e';c.lineWidth=5;c.strokeRect(19,19,474,730);
    c.fillStyle='#36231b';c.textAlign='center';c.font='90px JourneyInk,Clerk,"Kaiti TC",serif';
    [...'送東街'].forEach((a,i)=>c.fillText(a,362,155+105*i));
    [...'阿耶收'].forEach((a,i)=>c.fillText(a,224,267+102*i));
    c.fillStyle='#a2381c';c.font='72px JourneyInk,Clerk,serif';c.fillText('禾',111,667);
    c.lineWidth=6;c.strokeStyle='#a2381c';c.strokeRect(66,593,94,94);
  });
  const table=[];
  for(const side of sides){
    const west=side<0,x=side*74.16,z=west?5.55:1.03;
    const stand=s.group(x,0,z);
    if(west)stand.rotation.y=PI;
    box(0,.829,0,1.67,.096,.851,oak,mats.wood,0,0,0,stand);
    for(const i of sides){
      box(.68*i,.287,0,.061,.08,.7,dark,mats.wood,0,0,0,stand);
      for(const j of sides)box(.68*i,.406,.3*j,.083,.82,.083,dark,mats.wood,0,0,0,stand);
      const column=.9*i;
      rod([column,0,-.34],[column,2.62,-.34],.047,dark,mats.wood,stand);
      rod([column,2.06,-.34],[column,2.24,.61],.031,oak,mats.wood,stand);
    }
    box(0,2.42,.083,2.32,.039,1.58,west?0x416f7c:0x842721,mats.cloth,0,.26,0,stand);
    for(let j=-6;j<=6;j++){
      const col=west?0x325468:0x982f21;
      box(.174*j,2.088,.832,.171,.254,.028,col,mats.cloth,0,0,0,stand);
      box(.174*j,1.99,.85,.171,.018,.009,0xe5ae56,mats.cloth,0,0,0,stand);
    }
    for(let i=0;i<4;i++)cargo(s,stand,-.57+.304*i,.878,-.204);
    const mat=new T.MeshStandardMaterial({map:paper,roughness:.85});
    const note=s.item(new T.PlaneGeometry(.345,.517),mat,.121,.892,.137,stand);
    note.rotation.set(-1.53,.021,-.175);
    table.push(note);
    for(let j=0;j<4;j++)rod([.427,.911+.027*j,.247],[.689,.911+.027*j,.153],.031,earth,mats.cloth,stand);
    s.solid(x,z,1.97,.91,2.65);
  }
  s.ticks.push((t,r)=>{
    const x=r.step>=3?65:r.step===2?r.travel??-65.25:-65.25;
    cart.position.set(x,crown(x),r.step===2?r.lane??3:3);
    obstruction.x=x;obstruction.z=cart.position.z;
    for(const w of wheels)w.rotation.z=r.step<2?-(r.turn??4)*PI/6:-(x+65.25)/.524;
    latch.visible=r.step<2;peg.visible=r.step>=2;
    crate.visible=parcel.visible=r.step<4;
    table[0].visible=r.step===0;table[1].visible=r.step>=3;
  });
}

function repair(el,r,api){
  el.innerHTML='<p>轉動木輪，讓紅漆輪輻對準上方的朱色記號，再插入木銷。</p>'+
    '<div class="axle"><button aria-label="向左轉">↶ 左轉</button><output aria-live="polite"></output><button aria-label="向右轉">右轉 ↷</button></div>'+
    '<button class="fixWheel">插入木銷</button>';
  r.turn??=4;
  const [left,right,lock]=el.querySelectorAll('button');
  function refresh(){
    const label=['上','右上','右上','右','右下','右下','下','左下','左下','左','左上','左上'][r.turn];
    el.querySelector('output').textContent=r.turn===0?'兩線相合':'輪輻朝'+label;
    lock.disabled=r.turn!==0;
  }
  function turn(d){r.turn=(r.turn+d+12)%12;api.sound('tile');refresh();api.save();}
  left.onclick=()=>turn(-1);right.onclick=()=>turn(1);
  lock.onclick=()=>{if(!r.turn)api.finish();};
  refresh();
}

function drive(el,r,api){
  el.innerHTML='<p>扶穩車把。按住左右箭頭或 A、D 貼著車轍走。離開車轍，腳步就會放慢。</p>'+
    '<button class="wheelGo">推車上路</button>';
  el.querySelector('button').onclick=()=>{
    el.closest('article').classList.add('onRoad');
    el.innerHTML='<div class="cartRun"><output aria-live="off"></output><div class="rut"><i></i></div>'+
      '<div><button aria-label="向左推">◀ 左</button><span>循轍送藥</span><button aria-label="向右推">右 ▶</button></div></div>';
    const controls=el.querySelectorAll('button'),gauge=el.querySelector('i'),read=el.querySelector('output');
    let steer=0,turn=0,speed=0,rolled=0,finished=false;
    const held=new Set();
    controls.forEach((node,i)=>{
      node.onpointerdown=e=>{node.setPointerCapture(e.pointerId);steer=i?1:-1;};
      node.onlostpointercapture=node.onpointercancel=()=>{steer=0;};
    });
    r.travel=-65.25;r.lane=3;
    api.live((dt,t)=>{
      const x=r.travel;
      const delta=path(x)-r.lane;
      const key=Number(held.has('KeyD')||held.has('ArrowRight'))-Number(held.has('KeyA')||held.has('ArrowLeft'));
      turn+=((steer||key)*2.7-turn)*(1-exp(-dt*8));
      const onTrack=abs(delta)<.89;
      const pull=x>54?2.1:.16;
      r.lane=clamp(r.lane+dt*(turn+pull*delta),-.27,6.27);
      speed+=(Math.min(7,1.4+(x+65.25)*1.5,1.6+(65-x)*.85)*(onTrack?1:.46)-speed)*(1-exp(-dt*5));
      rolled+=speed*dt;
      if(rolled>2.56){rolled=0;api.sound(onTrack?'run':'tile',clamp(delta*.25,-1,1));}
      r.travel=Math.min(65,x+speed*dt);
      gauge.style.left=clamp(50-delta*12,2,98)+'%';
      read.value='東溝　'+Math.ceil(65-x)+' m　·　'+(onTrack?'車行平穩':delta>0?'向右靠轍':'向左靠轍');
      if(r.travel>=65&&!finished){
        finished=true;delete r.travel;delete r.lane;
        api.finish({x:66.92,z:3,yaw:PI/2,pitch:.04});
      }
      const y=crown(x)+1.642+.018*sin(t*10);
      return [x-2.31,y,r.lane,x+5.5,y-1.32,r.lane+.3*turn,62];
    },e=>{
      if(['KeyD','KeyA','ArrowRight','ArrowLeft'].includes(e.code)){
        e.preventDefault();if(e.type==='keydown')held.add(e.code);else held.delete(e.code);
      }
      if(e.type==='blur')held.clear();
    },()=>{delete r.travel;delete r.lane;});
  };
}

export const site={
  id:'zhuque',name:'朱雀大街',title:'一街兩縣',subtitle:'槐蔭 · 西轍東行',reward:'朱漆車銷',
  intro:'藥鋪的小禾每天推車過街。今日軸銷落了，車停在長安縣這頭，等藥的父親卻住在萬年縣那頭。沈硯聽見一聲輕叩，像是有人在敲修復室的門。',
  history:'朱雀大街南通明德門、北抵皇城朱雀門。街西歸長安縣，街東歸萬年縣。研究整理的街寬約為 150 至 155 公尺，路心較高，路側有明溝。此處取南段的橫向尺度，坊牆相隔約 155 公尺，兩旁土溝口寬約 3.3 公尺。遊戲只截取一段，南端明德門按遺址設五門道，墩臺按發掘報告所載尺寸，東西 55.5、南北 17.5 公尺，每條門道寬 5 公尺。門樓上部、槐樹疏密、木橋、藥案與小禾的故事均為推想。',
  sources:[['西安交通大學｜校園歷史述要，醫學校區','https://archives.xjtu.edu.cn/__local/2/CA/43/F61B7CA0604DCCBC889F30CB07B_9AF89A28_298956.pdf?e=.pdf#page=7'],
    ['央廣網｜明德門遺址歷次調查','https://www.cnr.cn/sxpd/sx/20180617/t20180617_524273303.shtml'],
    ['香港中文大學｜唐代長安城建築規模與設計規劃初探，頁 114–115','https://www.cuhk.edu.hk/ics/journal/articles/v26p111.pdf#page=4']],
  spawn:{x:-75.97,z:2.2,yaw:1.94,pitch:.065},bounds:[-76.85,76.85,-54,55],
  opening:[-60.14,5.04,-12,-61,3.05,21,57],
  sky:{fog:0xf2dabc,density:.00415,sun:0xffe2b3,power:3.55,hemisphere:0xb6d1ea,earth:0xc7a48b,ambient:1.54,
    sky:0xffebce,angle:[-47,28,18]},
  build(s){avenue(s);boundary(s);shade(s);props(s);roofline(s);banks(s);},
  points:[
    {x:-74.16,z:4.53,y:1.16,title:'槐下藥案',hint:'長安縣一側，尋青布簷下的藥單。',
      shot:[-73.77,1.5,4.65,-74.257,.927,5.409,46],text:'小禾在紙背描了一個小小的車輪。「阿耶說，過了這一條街，就算出了縣。我還沒自己出過縣呢。」單角壓著一支新削的木銷。',
      button:'捎上藥單與車銷',sound:'hushPaper',result:'兩縣共用一條大街。沈硯收好藥單，走過西溝上的木板橋。樹下的小車歪了一隻輪子。'},
    {x:-65.25,z:4.34,y:.98,title:'缺銷的車輪',hint:'走過西溝，查看木車右輪。',shot:[-65.25,.746,5.39,-65.25,.68,3.665,53],
      text:'輪子上的朱漆只剩一抹。小禾畫了一根朝上的輪輻，和車沿下的紅布正好對得上。',play:repair,sound:'knock1',
      result:'木銷咬合。輪子轉過一圈，車上的藥罐一聲也沒響。車尾正朝著西溝，從橋那端握住車把。'},
    {x:-67.83,z:3,y:1.14,title:'推車過街',hint:'到車後扶把，沿東西向車轍送藥。',shot:[-68.195,1.56,3,-65.12,1.057,3,57],
      afterShot:[63.214,1.475,5.06,66.1,1.1,2.746,55],
      text:'小禾的紙上還有一行字。「街心比兩邊高，過了街心，記得慢一點。」',play:drive,sound:'hushBell',
      result:'東溝邊，輪子恰好停在橋前。對面朱色布簷下，桌上還有一張一模一樣的紙。'},
    {x:74.17,z:2.23,y:1.23,title:'萬年縣的回條',hint:'過東溝，在朱色布簷下交還藥罐。',shot:[73.86,1.47,2.04,74.211,.95,1.12,48],
      text:'兩張紙合在一起，車輪才畫全。另一半是父親的字。「小禾，這次我等你過來。」',button:'把藥放到回條旁',sound:'echo',
      result:'橋板咚、咚響了兩聲。一個孩子正學著大人推空車回家。沈硯把那枚換下的舊車銷收在掌心，指腹沾了一點紅。'}
  ]
};
