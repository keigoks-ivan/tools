import { autograph } from './handwriting.js';
import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { paint, random } from './environment.js';

const { PI, sin, cos }=Math;
const V=(...a)=>new T.Vector3(...a);

// These are Shen Yan's three fictional clues. Batch by material at each stop
// so a close-up of the paper never draws the ornaments on the far rooftop.
function prop(scene,name,x,y,z,heading=0){
  const group=new T.Group(), batches=new Map();
  group.name=name;group.position.set(x,y,z);group.rotation.y=heading;
  function add(m,geometry,tint,x=0,y=0,z=0){
    const g=geometry.translate(x,y,z);
    const color=new T.Color(tint), rgb=new Float32Array(g.attributes.position.count*3);
    for(let i=0;i<rgb.length;i+=3)color.toArray(rgb,i);
    g.setAttribute('color',new T.BufferAttribute(rgb,3));
    if(!batches.has(m))batches.set(m,[]);
    batches.get(m).push(g);
  }
  function rod(m,tint,a,b,r,r2=r){
    const axis=V(...b).sub(V(...a)), center=V(...a).lerp(V(...b),.5);
    const q=new T.Quaternion().setFromUnitVectors(V(0,1,0),axis.clone().normalize());
    add(m,new T.CylinderGeometry(r2,r,axis.length(),16).applyQuaternion(q),tint,center.x,center.y,center.z);
  }
  function rope(m,tint,points,r,n=24){
    const path=new T.CatmullRomCurve3(points.map(a=>V(...a)));
    add(m,new T.TubeGeometry(path,n,r,6),tint);
  }
  function finish(){
    for(const [material,parts] of batches){
      const mesh=new T.Mesh(mergeGeometries(parts),material);
      mesh.name=name+'-'+material.name;
      mesh.castShadow=mesh.receiveShadow=true;
      group.add(mesh);
      for(const g of parts)g.dispose();
    }
    scene.add(group);
  }
  return {add,rod,rope,finish};
}

function ledger(){
  const rng=random(723);
  const texture=paint(1024,640,(c,w,h)=>{
    const sheet=c.createLinearGradient(0,0,w,0);
    for(const [t,color] of [[0,'#93643c'],[.07,'#d6af76'],[.2,'#f8dfa9'],[.53,'#ebcc95'],[.85,'#f8e1b5'],[1,'#aa7d48']])sheet.addColorStop(t,color);
    c.fillStyle=sheet;c.fillRect(0,0,w,h);
    for(let i=0;i<2700;i++){
      c.fillStyle=i%3?'#67310210':'#fff5ba31';
      c.fillRect(w*rng(),h*rng(),rng()*14,.4+rng()*.9);
    }
    // Faint ruling and changes of ink load in the merchant's columns.
    c.strokeStyle='#64361d4d';c.lineWidth=1.15;
    for(const x of [323,449,572,691,809,932]){
      c.beginPath();c.moveTo(x,44);c.lineTo(x+4*rng()-2,h-57);c.stroke();
    }
    c.textAlign='center';c.textBaseline='middle';
    function line(x,y,size,ink,text,hand='Clerk'){
      c.font=size+'px '+hand+', "Kaiti TC", serif';
      for(const letter of text){
        c.save();c.translate(x+5*rng()-2,y);c.rotate(.099*rng()-.06);
        c.scale(1,.98+rng()*.09);
        const inkLoad=c.createLinearGradient(-.31*size,-.38*size,.24*size,.47*size);
        inkLoad.addColorStop(0,ink);inkLoad.addColorStop(.61,ink+'ef');inkLoad.addColorStop(1,ink+'cf');
        c.fillStyle=c.strokeStyle=inkLoad;c.lineJoin='round';
        c.globalAlpha=.91+.09*rng();c.lineWidth=.6+1.13*rng();
        c.strokeText(letter,0,0);c.fillText(letter,0,0);
        // The brush runs dry along the trailing edge of a stroke.
        c.globalAlpha=.14;c.translate(.85,-.44);c.fillText(letter,0,0);c.restore();
        y+=size*(1.02+rng()*.08);
      }
    }
    line(870,111,67,'#2a1b13','天寶元年七月');
    line(750,115,70,'#302219','西市絹行');
    line(633,132,64,'#38271b','大練壹疋');
    line(513,145,64,'#281b16','小練貳疋');
    line(386,140,66,'#36231a','生絹壹疋');
    c.fillStyle='#21160f';
    autograph(c,217,117,116,true);
    line(208,385,111,'#221910','取鏡','Restorer');
    c.save();c.translate(w*.5,h*.96);c.scale(1,.08);
    const shadow=c.createRadialGradient(0,0,0,0,0,410);
    shadow.addColorStop(0,'#3f1b0375');shadow.addColorStop(1,'#3f1b0300');
    c.fillStyle=shadow;c.fillRect(-420,-420,840,840);
    c.restore();
    for(let i=0;i<2500;i++){
      const x=w*rng(),y=h*rng();
      const worn=Math.min(x,w-x,y,h-y)<40;
      c.fillStyle=worn?'#5727012c':'#6b321416';
      c.fillRect(x,y,1+rng()*3,rng()*2);
    }
  });
  texture.anisotropy=8;
  return texture;
}

function silkShop(scene,wood,bronze,matte){
  const {add,rod,rope,finish}=prop(scene,'story-ledger',-8.81,1.286,24.4,PI/2);
  const paper=new T.MeshStandardMaterial({map:ledger(),roughness:.96,side:T.DoubleSide});
  paper.name='paper';
  const angle=-1.2, at=(x,y,z)=>V(x,y,z).applyAxisAngle(V(1,0,0),angle).toArray();
  const board=(x,y,z,w,h,d,c)=>add(wood,new T.BoxGeometry(w,h,d).rotateX(angle),c,...at(x,y,z));
  // Sloped writing board resting on the stack of folded silk.
  board(0,0,-.014,.644,.382,.022,0xb06945);
  board(0,-.184,.004,.648,.014,.046,0x743724);
  add(wood,new T.BoxGeometry(.46,.023,.045),0x663626,0,-.098,.16);
  for(const s of [-1,1]){
    rod(wood,0x713c2c,[s*.185,-.11,-.14],at(s*.185,.142,-.02),.02);
    board(0,s*.169,-.002,.639,.003,.002,0xffdf89);
    const x=s*.253;
    rod(matte,0xe4c58f,at(x,-.162,.032),at(x,.162,.032),.033);
    for(const k of [-1,1]){
      rod(wood,0x50251c,at(x,k*.162,.032),at(x,k*.193,.032),.016);
      rod(bronze,0xf5c581,at(x,k*.172,.032),at(x,k*.178,.032),.018);
      for(let j=0;j<3;j++){
        const r=.014+j*.006;
        add(matte,new T.TorusGeometry(r,.00095,3,16).rotateX(angle+PI/2),0x926134,...at(x,k*.1625,.032));
      }
    }
  }
  const page=new T.PlaneGeometry(1,1,48,12), {uv,position}=page.attributes;
  for(let i=0;i<position.count;i++){
    const u=uv.getX(i)-.5,v=uv.getY(i)-.5;
    const lift=.024*(2*u)**16+.0014*sin(31*u+v)*cos(7*v)+.003*(2*v)**8;
    position.setXYZ(i,u*.451,v*.318,.003+lift);
  }
  page.computeVertexNormals();
  add(paper,page.rotateX(angle),0xffffff);
  const handle=(u,h)=>at(.006+u,-.144+.04*u,h);
  rod(wood,0xc68a48,handle(-.078,.013),handle(.127,.013),.0078,.006);
  for(const u of [-.048,.082])rod(matte,0x966136,handle(u,.013),handle(u+.003,.013),.0081,.0078);
  rod(matte,0x31211b,handle(-.086,.013),handle(-.074,.013),.0084);
  rod(matte,0xd3aa7e,handle(-.086,.013),handle(-.093,.013),.0072,.0081);
  rod(matte,0x624535,handle(-.093,.013),handle(-.102,.012),.0081,.0075);
  rod(matte,0x30231d,handle(-.102,.012),handle(-.116,.009),.0075,.0038);
  rod(matte,0x211913,handle(-.116,.009),handle(-.127,.006),.0038,.0002);
  rope(matte,0xb63419,[at(.269,.18,.036),at(.296,.094,.017),at(.303,-.151,.01),[.285,-.09,.21],[.34,-.24,.19]],.0038);
  finish();
  return paper.map.image;
}

function ridgeBell(scene,wood,metal,thread,wind){
  const bronze=metal.clone(),matte=thread.clone();
  const grain=paint(256,256,(c,w,h)=>{
    const rng=random(1374);
    c.fillStyle='#eedcbc';c.fillRect(0,0,w,h);
    for(let i=0;i<9400;i++){
      const x=w*rng(),y=h*rng();
      c.fillStyle=i%5?'#ffe7ad48':'#37260b4d';
      if(sin(x*.09)+cos(y*.27)+sin(x*.16-y*.08)>1.22)c.fillStyle='#40776776';
      c.fillRect(x,y,1+rng()*.65,1+rng()*.65);
    }
  });
  grain.wrapS=grain.wrapT=T.RepeatWrapping;grain.repeat.set(2,1.5);
  bronze.map=bronze.bumpMap=grain;bronze.bumpScale=.00048;
  // Rock the bell under its suspension loop. Tie and frame stay put.
  for(const m of [bronze,matte])m.onBeforeCompile=shader=>{
    shader.uniforms.wind=wind;
    shader.vertexShader='uniform float wind;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      if(abs(position.x)<.165 && position.y<.47){
        float swing=.101*sin(4.3*wind+.5*sin(1.2*wind));
        float slack=smoothstep(-.04,.07,position.y);
        transformed.x+=swing*(.47-position.y)*slack;
        transformed.y+=swing*(position.x+.5*swing*(.47-position.y))*slack;
      }`);
  }
  const {add,rod,rope,finish}=prop(scene,'story-bell',-25.18,5.758,-13.8);
  const gold=0xf2ba68,old=0xac662e,cord=0xbe2914;
  // The crosspiece and ties straddle the coping. A red line runs from the
  // clapper, around the lip of the cap tile and down the sloping roof.
  for(const s of [-1,1]){
    add(wood,new T.BoxGeometry(.105,.052,.361),0x884827,s*.205,.026,0);
    rod(wood,0xb56e42,[s*.205,.041,0],[s*.196,.541,0],.026,.022);
    for(const h of [.057,.477,.532]){
      rod(bronze,gold,[s*(.205-.016*h),h,0],[s*(.205-.016*h),h+.012,0],.03);
    }
    for(const k of [-1,1])rod(wood,0x874425,[s*.205,.042,k*.152],[s*.2,.229,0],.012);
  }
  rod(wood,0xa66338,[-.274,.504,0],[.274,.504,0],.025);
  for(let j=-4;j<=4;j++){
    add(matte,new T.TorusGeometry(.026,.0043,4,14).rotateY(PI/2),cord,j*.008, .504,0);
  }
  const profile=[[0,.405],[.055,.405],[.085,.383],[.097,.336],[.107,.219],[.123,.184],[.139,.176],
    [.139,.161],[.126,.161],[.114,.178],[.095,.216],[.074,.344],[.044,.376],[0,.376]];
  add(bronze,new T.LatheGeometry(profile.reverse().map(a=>new T.Vector2(...a)),40),old);
  add(bronze,new T.TorusGeometry(.047,.0105,8,30),gold,0,.449,0);
  for(const [r,h,w] of [[.078,.389,.006],[.1,.33,.006],[.104,.276,.003],[.105,.266,.002],[.113,.208,.003],[.139,.17,.005]]){
    add(bronze,new T.TorusGeometry(r,w,5,40).rotateX(PI/2),gold,0,h,0);
  }
  for(let j=0;j<18;j++){
    const a=PI*j/9;
    add(bronze,new T.SphereGeometry(.007,6,4),gold,.103*sin(a),.304,.103*cos(a));
    add(bronze,new T.TorusGeometry(.015,.0026,4,10).rotateY(a),gold,.108*sin(a),.237,.108*cos(a));
  }
  rod(bronze,old,[0,.089,0],[0,.39,0],.008);
  add(bronze,new T.SphereGeometry(.034,16,10),gold,0,.114,0);
  rope(matte,cord,[[0,.11,0],[.062,.061,.08],[.12,.016,.197],[.149,-.039,.227],
    [.108,-.326,.29],[.15,-.568,.78],[.21,-.703,1.02],[.14,-.97,1.61],[.3,-1.25,2.15]],.009,42);
  for(let j=-2;j<=2;j++){
    add(matte,new T.TorusGeometry(.018,.004,5,14).rotateX(PI/2),cord,0,.079+j*.006,0);
  }
  finish();
}

// One disk, with the frame reflected in the ripple around the rope.
// The damaged mirror sits just beneath the surface and shifts with parallax.
function well(scene,wind,sky){
  const material=new T.ShaderMaterial({
    uniforms:{wind,sky:{value:sky}},
    vertexShader:`
      varying vec3 point;
      varying vec2 local;
      void main(){
        point=(modelMatrix*vec4(position,1.)).xyz;
        local=position.xz;
        gl_Position=projectionMatrix*viewMatrix*vec4(point,1.);
      }`,
    fragmentShader:`
      varying vec3 point;
      varying vec2 local;
      uniform float wind;
      uniform sampler2D sky;
      void main(){
        vec3 eye=normalize(cameraPosition-point);
        vec2 delta=local-vec2(.165,.13);
        float r=length(delta);
        float wave=sin(89.*r-4.*wind)*.018/(.28+r);
        vec2 slope=delta*wave/max(r,.005)+.011*sin(local.yx*55.+wind*1.3+cos(local*83.-wind));
        vec3 ray=reflect(-eye,normalize(vec3(slope.x,1.,slope.y)));
        vec2 beam=local+ray.xz/max(.1,ray.y)*1.08;
        vec3 light=texture2D(sky,vec2(.13+.23*ray.x,.76+.21*ray.z)).rgb;
        float bar=smoothstep(.08,.11,abs(beam.y)+step(1.04,abs(beam.x)));
        vec3 color=vec3(.006,.024,.033)+mix(vec3(.04,.022,.011),light,bar)*vec3(.044,.075,.088);
        vec2 shard=local+vec2(.094,.026)+.042*ray.xz+.049*slope;
        float a=atan(shard.y,shard.x), d=length(shard);
        float edge=.19+.014*cos(8.*a)-d;
        float crack=shard.x-.083-.42*shard.y+.007*sin(85.*shard.y)+.003*sin(145.*shard.y);
        float rim=min(edge,max(-crack,crack-.013));
        if(rim>0.){
          float sheen=.5+.5*cos(9.*shard.x+11.*shard.y+ray.z*3.+ray.x*4.+slope.x);
          vec3 gold=vec3(.88,.44,.122);
          vec3 pale=vec3(.088,.105,.114);
          color=mix(pale,gold,.046+.1*sheen)+light*sheen*.33;
          float lotus=abs(d-.057-.015*cos(8.*a));
          float flourish=abs(length(vec2(d-.099,.029*cos(4.*a)))-.023);
          if(lotus<.003||flourish<.003||d<.019||edge<.016||abs(d-.139)<.003||abs(d-.146)<.002)
            color=mix(vec3(.205,.101,.031),gold,sheen)+gold*.5*smoothstep(.58,1.,cos(59.*a));
          float tarnish=sin(159.*shard.x+cos(61.*shard.y))*cos(203.*shard.y+sin(103.*shard.x));
          color*=.82+.13*tarnish;
          color+=vec3(1.2,.78,.39)*(1.-smoothstep(.001,.004,rim));
        }
        color+=vec3(.66,.88,1.)*pow(max(0.,slope.y*13.),4.)*.22;
        color*=1.-.94*smoothstep(.285,.49,length(local));
        gl_FragColor=vec4(color,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  const water=new T.Mesh(new T.CircleGeometry(.5,48).rotateX(-PI/2),material);
  water.name='story-well';water.position.set(21,.433,-29);
  scene.add(water);
}

export function storyDetails(scene,mats,wind){
  const wood=mats.wood.clone();
  wood.name='timber';wood.vertexColors=true;
  const bronze=new T.MeshStandardMaterial({name:'bronze',vertexColors:true,metalness:.32,roughness:.32});
  const matte=new T.MeshStandardMaterial({name:'cord',vertexColors:true,roughness:.84});
  const sheet=silkShop(scene,wood,bronze,matte);
  ridgeBell(scene,wood,bronze,matte,wind);
  well(scene,wind,mats.sky);
  return sheet;
}
