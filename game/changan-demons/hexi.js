import * as T from 'three';
import { instances, paint, random } from '../changan/environment.js';

const {PI,sin,cos}=Math;

// Use the same height and azimuth for the mountains and their reflection.
const skyline=`
  vec3 horizon(sampler2D atlas,vec3 dir){
    float u=.5+asin(clamp(dir.x,-1.,1.))*.31831;
    float v=.063+dir.y*2.18;
    vec3 ridge=texture2D(atlas,vec2(u,v)).rgb;
    float mist=.52*(1.-smoothstep(.05,.43,v));
    vec3 c=mix(ridge,vec3(.69,.445,.26),mist);
    return mix(c,vec3(.055,.164,.237),smoothstep(.86,1.31,v));
  }
`;

export function backdrop(s,peaks){
  const sky=s.sky;
  sky.position.y=0;sky.rotation.y=0;
  sky.material.map=peaks;
  sky.material.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec3 vista;\n'+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\n vista=position;');
    shader.fragmentShader='varying vec3 vista;\n'+shader.fragmentShader.replace('void main()',skyline+'void main()')
      .replace('#include <map_fragment>','diffuseColor.rgb=horizon(map,normalize(vista));');
  };
}

// Bake the soft contact under trees and awnings once. The moving shadow
// camera only covers the ground immediately around the player.
export function trail(s,gravel){
  const shade=paint(768,1536,c=>{
    c.fillStyle='#fff';c.fillRect(0,0,768,1536);
    c.translate(384,768);c.scale(4,4);
    function shadow(x,z,w,d,a){
      c.save();c.translate(x,z);c.scale(w,d);
      const grad=c.createRadialGradient(0,0,0,0,0,1);
      grad.addColorStop(0,'rgba(19,15,20,'+a+')');
      grad.addColorStop(1,'rgba(19,15,20,0)');
      c.fillStyle=grad;c.fillRect(-1,-1,2,2);c.restore();
    }
    for(const b of s.blocks){
      shadow(b.x,b.z,b.hx+1.5,b.hz+1.5,.51);
      shadow(b.x-1.6,b.z+.6,b.hx+3.2,b.hz+3.2,.18);
    }
    for(const d of [-1,1]){
      for(const z of [-58,-3,34,83,117,145])shadow(d*(z>60?35:49)-3,z-2,12,7,.54);
      for(let z=-120;z<=180;z+=12)shadow(d*67,z,12,17,.31);
    }
  });
  shade.colorSpace=T.NoColorSpace;
  gravel.wrapS=gravel.wrapT=T.MirroredRepeatWrapping;
  gravel.anisotropy=s.small?2:8;
  const soil=new T.MeshStandardMaterial({map:gravel,bumpMap:gravel,bumpScale:.042,roughness:.96});
  soil.addEventListener('dispose',()=>shade.dispose());
  soil.onBeforeCompile=shader=>{
    shader.uniforms.shadowBed={value:shade};
    shader.uniforms.loess={value:s.mats.dust.map};
    shader.fragmentShader='uniform sampler2D shadowBed,loess;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
      vec2 roadUV=vMapUv*5.3;
      float wash=texture2D(loess,roadUV*.048).r;
      float silt=texture2D(loess,roadUV*.16+.28*wash).g;
      vec3 chips=texture2D(map,vMapUv).rgb;
      vec3 layer=texture2D(map,mat2(.81,.58,-.58,.81)*vMapUv*.62).rgb;
      vec3 dry=mix(chips,layer,smoothstep(.125,.29,wash));
      float lane=min(abs(roadUV.x),abs(abs(roadUV.x)-20.));
      float groove=abs(lane+.2*sin(roadUV.y*.26)+.21*wash-1.12);
      float worn=1.-smoothstep(.04,.19,groove+chips.g*.044);
      float verge=smoothstep(3.,10.,lane+wash*7.+2.*silt);
      float damp=1.-smoothstep(10.8,14.9,abs(roadUV.y-58.)-2.*silt);
      vec3 bed=mix(dry,vec3(.48,.325,.193)*(.54+1.7*silt),.21+.2*worn);
      bed*=mix(vec3(1.),vec3(.57,.645,.44),verge*.83);
      float contact=texture2D(shadowBed,vec2(.5+roadUV.x/192.,.5-roadUV.y/384.)).r;
      diffuseColor.rgb=bed*(.7+.92*wash+.48*silt)*(.99-.36*worn-.34*damp)*contact;
    `);
  };
  for(const [z,length] of [[157,176],[-72,238]]){
    const plane=new T.PlaneGeometry(330,length).rotateX(-PI/2);
    const {position,uv}=plane.attributes;
    for(let i=0;i<uv.count;i++)uv.setXY(i,position.getX(i)/5.3,(z+position.getZ(i))/5.3);
    s.item(plane,soil,0,0,z).castShadow=false;
  }
}

export function canal(s,peaks){
  const water=new T.ShaderMaterial({uniforms:{clock:s.wind,atlas:{value:peaks},noiseMap:{value:s.mats.dust.map}},
    vertexShader:`varying vec3 p;void main(){
      p=(modelMatrix*vec4(position,1.)).xyz;
      gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
    }`,
    fragmentShader:`varying vec3 p;uniform float clock;uniform sampler2D atlas,noiseMap;
    ${skyline}
    float stream(vec2 q){
      vec2 drift=vec2(clock*.061,clock*.009);
      float a=texture2D(noiseMap,q*vec2(.11,.39)-drift).r;
      float b=texture2D(noiseMap,q*vec2(.27,.66)+drift*.77).g;
      return (a+b)*.55;
    }
    void main(){
      vec2 q=p.xz;
      float r=stream(q);
      vec3 n=normalize(vec3(.14*(stream(q+vec2(.13,0.))-r),1.,.37*(stream(q+vec2(0.,.06))-r)));
      vec3 ray=normalize(p-cameraPosition);
      vec3 bounce=reflect(ray,n);
      vec3 reflected=horizon(atlas,bounce);
      float bank=abs(q.y-58.);
      float span=abs(abs(q.x)-20.);
      float edge=smoothstep(7.6,11.,bank+2.*r);
      // Project rails and the far quay onto the rippled surface.
      float wall=(bounce.z>0.?69.-q.y:q.y-47.)/max(.001,abs(bounce.z));
      float column=q.x+wall*bounce.x;
      float quay=wall*bounce.y;
      float post=abs(fract(column*.093+.5)-.5);
      reflected=mix(reflected,vec3(.071,.045,.03),1.-smoothstep(.72,1.02,quay));
      reflected*=1.-.55*(1.-smoothstep(.025,.11,post))*(1.-smoothstep(2.,6.,quay));
      float cover=smoothstep(4.9,8.4,span+r);
      float fresnel=pow(1.-max(0.,-ray.y),3.);
      vec3 base=mix(vec3(.018,.103,.11),vec3(.148,.149,.079),edge);
      vec3 c=mix(base,reflected,.19+.68*fresnel)*(.39+.61*cover);
      float spark=pow(max(0.,dot(bounce,normalize(vec3(.88,.31,-.4)))),270.);
      c+=vec3(1.7,1.09,.49)*spark*(.4+2.*r);
      c=mix(c,vec3(.57,.379,.235),smoothstep(45.,156.,length(p-cameraPosition)));
      gl_FragColor=vec4(c,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`});
  s.item(new T.PlaneGeometry(320,22).rotateX(-PI/2),water,0,-.75,58).castShadow=false;
}

// Beyond the collision bounds, these layered roofs break up the skyline.
// The canal and the southern approach stay open to the two caravans.
// Broad tile courses and timber bays for buildings on the far bank. A single
// batched hip roof replaces individual tiles and bracket sets at this distance.
function skylineHalls(s){
  const {mats,box}=s,roofs=[];
  const shape=new T.PlaneGeometry(2,2,20,12);
  const {position:p,uv}=shape.attributes;
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),z=p.getY(i),slope=Math.max(Math.abs(z),Math.abs(x)*1.62-.62);
    p.setXYZ(i,x,(1-slope)**1.55+.22*(x*z)**4,-z);
    uv.setXY(i,x*1.8,z*1.2);
  }
  shape.computeVertexNormals();
  const roof=(x,y,z,w,h,d)=>{
    roofs.push([x,y,z,w,h,d,0x999aa0]);
    box(x,y+h,z,w*.95,.29,.34,0x61584f,mats.stone);
    for(const sign of [-1,1]){
      box(x+sign*w*.47,y+h+.14,z,.28,.68,.38,0x6a5540,mats.stone,0,0,-sign*.27);
      box(x,y-.11,z+sign*d*.92,1.96*w,.29,.31,0x733826);
    }
  };
  for(const d of [-1,1]){
    for(const z of [-70,9,106]){
      const x=98*d;
      box(x,4,z,11,8,11,0xc99b70,mats.plaster);
      box(x,10,z,9,5,9,0x6c3522);
      box(x,8.1,z,14,.39,13,0x804329);
      for(let i=-2;i<=2;i++)box(x-d*4.64,10,z+1.97*i,.31,4.12,.29,0xd48a4b);
      roof(x,12,z,8.6,3.54,7);
    }
    for(const z of [-151,-168,175]){
      const x=d*15;
      box(x,2.14,z,12,4.28,14,0xe3bb8a,mats.plaster);
      box(x-6*d,1.71,z,.17,3.4,12,0x483328);
      for(let i=-3;i<=3;i++)box(x-d*6.28,2.12,z+i*2.1,.29,4.24,.26,0x97412a);
      roof(x,4,z,8,2.76,7.78);
    }
    for(const z of [36,79]){
      const x=d*70;
      box(x,1.63,z,11,3.26,8,0xb28054,mats.plaster);
      for(const sign of [-1,1]){
        box(x,1.88,z+sign*4.03,10.76,2.78,.11,0x402c24);
        for(let k=-3;k<=3;k++)box(x+1.75*k,2,z+sign*4.16,.21,4,.21,0xaf512f);
      }
      roof(x,3.48,z,7.48,2.42,5.43);
    }
  }
  for(const d of [-1,1])for(let i=0;i<9;i++){
    const x=d*(81+9*cos(i*2.7)),z=-112+i*34,h=6+3*sin(i*2.7);
    box(x,h*.5,z,13,h,17,0xba885f,mats.plaster);
    roof(x,h,z,9,3.6,9.8);
  }
  const mat=mats.tile.clone();mat.side=T.DoubleSide;
  instances(s.root,shape,mat,roofs);
}

export function outskirts(s,town,trees){
  skylineHalls(s);
  const {box,mats}=s;
  town.gate(0,183,PI);town.gate(0,-184);
  for(const d of [-1,1]){
    town.wall(d*39,183,63);
    town.wall(d*39,-184,63);
    for(const z of [-155,-142,174])trees.push([d*8,z,9+(z+164)%5]);
    for(const z of [-103,-58,3,89,135,172]){
      const x=d*(106+7*sin(z));
      box(x,1.98,z,24,4,32,0xc59c70,mats.plaster);
      for(const k of [-1,1])box(x+k*6,6,z,14,.41,35,0x514a42,mats.tile,0,0,-k*.32);
    }
    town.gate(d*87,58,-d*PI/2);
    for(const z of [35,81])town.wall(d*87,z,31,PI/2);
    for(const z of [43,73])trees.push([d*73,z,14],[d*79,z,9]);
  }
  // A tapering brick pagoda with projecting eaves, inset doorways and a finial.
  for(const [x,z,size] of [[-33,-159,1.22],[52,185,.87],[97,17,.69]]){
    const g=s.group(x,0,z);
    g.scale.setScalar(size);g.rotation.y=.21;
    const block=(x,y,z,w,h,d,color,angle=0,roll=0)=>box(x,y,z,w,h,d,color,mats.plaster,angle,0,roll,g);
    block(0,2,0,16,4,16,0x937052);
    let y=4;
    for(let j=0;j<7;j++){
      const r=5.75-.48*j,h=6.2-.36*j;
      block(0,y+h*.5,0,r*2,h,r*2,0xe1b88a);
      for(let k=0;k<4;k++){
        const a=k*PI*.5,c=cos(a),u=sin(a);
        block(c*(r+.046),y+h*.39,-u*(r+.046),.14,h*.68,r*.32,0x392d26,a);
        block(c*(r+.71),y+h+.22,-u*(r+.71),1.96,.26,2*r+3.15,0x474644,a,-.34);
        for(const t of [-.9,-.58,.58,.9]){
          block(c*r+u*r*t,y+h*.5,c*r*t-u*r,.18,h,.27,0xb87d53,a);
        }
      }
      for(const [dy,w,color] of [[-.65,.2,0xb98e64],[-.35,.58,0x674534],[0,1.1,0x533e30]])
        block(0,y+h+dy,0,(r+w)*2,.31,(r+w)*2,color);
      y+=h+.54;
    }
    s.rod([0,y,0],[0,y+6,0],.18,0xae8351,s.metal,g);
    for(let j=0;j<7;j++)s.oval(0,y+.41*j,0,1.13-j*.12,.15,1.13-j*.12,0x9a7445,s.metal,g);
  }
}

export function banks(s){
  const {box,mats,rod,root}=s,rng=random(1347),stones=[],reeds=[],leaves=[];
  const sides=[-1,1];
  for(const sign of sides){
    const edge=58+sign*11;
    for(let x=-82;x<82;x+=.42+rng()*.54){
      if(Math.abs(Math.abs(x)-20)<6.2)continue;
      const reach=.48+1.6*(.5+.5*cos(x*.37));
      const depth=rng()*reach;
      stones.push([x,-.39-rng()*.18,edge-sign*depth,.45+rng()*.76,.32+rng()*.61,.58+rng()*.47,
        [0x977e60,0x766756,0x776e5f,0xa69374][Math.floor(rng()*4)],rng()*6,.19,rng()*.43]);
      if(rng()<.56){
        for(let i=0;i<22;i++){
          const h=.54+rng()*.95;
          reeds.push([x+rng()*.92,-.41+h*.4,edge-sign*(.28+rng()*.87),.036+rng()*.036,h,.032,
            i%4?0xb3934d:0x797336,rng()*6,rng()*.47,rng()-.5]);
        }
      }
    }
    for(const side of sides){
      const x=20*sign+side*6;
      box(x,-.25,58,.51,.46,22.5,0x664434);
      for(let j=0;j<6;j++){
        const z=47+j*22/6;
        box(x,.1,z+1.83,.24,.19,3.68,0x684329);
        for(const t of [.08,.23,1.19])box(x,t,z,.37,.11,.37,0x9f7c40,s.metal);
        for(const f of [-1,1]){
          rod([x,.39,z+1.83+f*.67],[x,.985,z+1.83],.046,0x884828);
          rod([x,.985,z+1.83+f*.67],[x,.39,z+1.83],.039,0x884828);
        }
        for(const dx of [-.81,.81])box(x,.71,z+1.83+dx,.085,.65,.085,0x743826);
      }
      for(let j=0;j<44;j++){
        const z=47.25+j*.5;
        box(x-side*.46,.012,z,.068,.022,.066,0x413428,s.metal);
      }
    }
  }
  const bankStone=mats.plaster.clone();bankStone.color.setHex(0xe3d1b8);
  const rock=new T.IcosahedronGeometry(1,1);
  rock.attributes.normal.copy(rock.attributes.position);
  instances(root,rock,bankStone,stones,false);
  // Keep the centres clear. Leaf litter gathers near tree bases, on the
  // outside of the ruts and against the bridge rails.
  for(const b of s.blocks){
    if(b.height<5||b.hx>.4||b.hz>.4)continue;
    for(let j=0;j<(s.small?34:74);j++){
      const a=rng()*PI*2,r=.2+4.8*rng()**2;
      const x=b.x+r*sin(a)-rng()*1.7,z=b.z+r*cos(a);
      if(z>47&&z<69)continue;
      if(b.height===6&&j<30)reeds.push([x,.021,z,.042,.26+rng()*.38,.025,0x938033,a,.38,rng()]);
      const size=.052+.13*rng();
      leaves.push([x,z<-76?.056:.023,z,size,.013,size*.57,
        [0x9a5124,0xe0942c,0xcc7730,0xf2b34b][j%4],a,.06,rng()*.13]);
    }
  }
  for(const d of sides){
    for(let j=0;j<185;j++){
      const z=rng()*234-75;
      if(z>46&&z<70)continue;
      const x=d*(j%3===0?7+rng()*5:26+rng()*31);
      const base=rng()*.27+.14;
      for(let k=0;k<24;k++){
        const h=base*(.55+rng());
        reeds.push([x+2*rng(),.32*h,z+rng(),.046,h,.06,k%3?0xb09c4e:0x999048,rng()*6,.47*rng(),rng()-.5]);
      }
    }
  }
  const blade=new T.BufferGeometry();
  blade.setAttribute('position',new T.Float32BufferAttribute([-1,-.5,0,1,-.5,0,.8,.55,.4],3));
  blade.computeVertexNormals();
  instances(root,blade,new T.MeshLambertMaterial({side:T.DoubleSide}),reeds,false);
  const leaf=new T.PlaneGeometry(1.8,1.4).rotateX(-PI/2);
  leaf.attributes.position.setZ(0,.12);
  instances(root,leaf,new T.MeshLambertMaterial(),leaves,false);
}

export function tradeRow(s,goods){
  const {box,rod,mats,solid}=s;
  for(const [x,z,wares] of [[-11,137,7],[11,100,2],[11,79,0],[-10,34,1],[12,21,3],[-16,-18,0],[16,-36,5],[-19,-58,4]]){
    const side=Math.sign(x),dyed=side>0?0x9e3b24:0x285366;
    goods.stall(x,z+.9,0,wares);
    solid(x,z+.9,3.12,1.15,1.4);
    for(const k of [-1,1]){
      const u=x+2.3*k;
      rod([u,0,z-1.32],[u,3.69,z-1.32],.089,0x774329);
      rod([u,0,z+1.55],[u,3.03,z+1.55],.083,0x673c24);
      rod([u,3.39,z-1.55],[u,2.77,z+1.87],.069,0x4e2c18);
      solid(u,z-1.32,.18,.18,3.69);solid(u,z+1.55,.18,.18,3.03);
      box(u,2.53,z+1.56,.33,.46,.33,0xb0471e,mats.cloth);
      for(const y of [2.28,2.77])box(u,y,z+1.56,.4,.06,.4,0xc59452);
    }
    box(x,2.78,z+1.62,5.23,.14,.17,0x6c3a22);
    box(x,3.07,z+.14,5.22,.046,3.48,dyed,mats.cloth,0,.18);
    box(x,2.57,z+1.82,5.2,.41,.04,dyed,mats.cloth);
    for(const y of [2.41,2.69])box(x,y,z+1.85,5.22,.03,.02,0xefbb6b,mats.cloth);
    for(let j=-5;j<=5;j++)box(x+j*.45,2.55,z+1.866,.13,.13,.019,0xffd289,mats.cloth,0,0,.785);
    for(let j=0;j<5;j++){
      const u=x+side*(.26+j*.4),height=1.46+.58*sin(j*3.4+x);
      box(u,3.24-height*.5,z-.98,.41,height,.05,[0xcda24d,0x772f26,0x325968,0xcfc6a3,0x9c5633][j],mats.cloth);
      box(u,3.32-height,z-.94,.41,.056,.02,0xd4ac6c,mats.cloth);
    }
  }
}
