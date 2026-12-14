import * as T from 'three';
import { X,Z } from './director.js';

function cloth(label){
  const canvas=document.createElement('canvas');
  canvas.width=192;canvas.height=384;
  const c=canvas.getContext('2d');
  c.fillStyle='#691c16';c.fillRect(0,0,192,384);
  c.fillStyle='#ffda8c';c.lineWidth=6;c.strokeStyle=c.fillStyle;
  c.strokeRect(10,10,172,362);
  c.fillStyle='#ffe5a3';c.font='132px serif';c.textAlign='center';c.fillText(label,96,201);
  c.translate(96,275);c.rotate(Math.PI/4);c.strokeRect(-24,-24,48,48);
  const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;
  return map;
}

export function effects(){
  const root=new T.Group(),flags=[],effects=[],warnings=[];
  const mesh=(geo,mat,parent=root)=>{
    const m=new T.Mesh(geo,mat);parent.add(m);return m;
  };
  const moon=mesh(new T.PlaneGeometry(108,108),new T.ShaderMaterial({
    depthWrite:false,transparent:true,
    vertexShader:'varying vec2 v;void main(){v=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`varying vec2 v;
      float hash(vec2 p){return fract(sin(dot(p,vec2(47.23,97.17)))*32473.98);}
      float noise(vec2 p){
        vec2 q=floor(p),t=smoothstep(vec2(0.),vec2(1.),fract(p));
        return mix(mix(hash(q),hash(q+vec2(1.,0.)),t.x),mix(hash(q+vec2(0.,1.)),hash(q+vec2(1.)),t.x),t.y);
      }
      void main(){
        float d=length(v);
        float halo=pow(max(0.,1.-d),3.);
        float maria=.44*noise(12.*v)+.29*noise(34.*v)+.17*noise(75.*v)+.1*noise(163.*v);
        float rim=smoothstep(.29,.395,d);
        float light=smoothstep(.19,.85,maria-.4*v.x+.35*v.y)+rim*.18;
        float disc=1.-smoothstep(.384,.4,d);
        vec3 moon=mix(vec3(.37,.055,.081),vec3(1.,.43,.2),light);
        gl_FragColor=vec4(mix(vec3(1.,.44,.25),moon,disc),max(disc*.93,halo));
      }`
  }));
  const brass=new T.MeshStandardMaterial({color:0xc28a49,metalness:.6,roughness:.42});
  const ring=new T.RingGeometry(.93,1,64).rotateX(-Math.PI/2);
  const flat=(color,opacity=1)=>new T.MeshBasicMaterial({color,transparent:true,opacity,depthWrite:false,side:T.DoubleSide});
  const third=cloth('參');
  for(const label of ['壹','貳','王']){
    const group=new T.Group();root.add(group);
    const mast=mesh(new T.CylinderGeometry(.038,.06,4.6,7),brass,group);mast.position.y=2.3;
    const crown=mesh(new T.OctahedronGeometry(.17),brass,group);crown.scale.y=2;crown.position.y=4.77;
    const flag=mesh(new T.PlaneGeometry(1.14,2.46,12,5).translate(.57,0,0),new T.MeshBasicMaterial({map:cloth(label),side:T.DoubleSide}),group);
    flag.position.y=3.01;
    const circle=mesh(ring,flat(0xff6644,.87),group);
    circle.position.y=.08;
    flags.push({group,flag,circle,map:flag.material.map});
  }
  const jewel=mesh(new T.OctahedronGeometry(.42),new T.MeshStandardMaterial({color:0xffd686,emissive:0x996428,metalness:.75}));
  const orbit=mesh(new T.TorusGeometry(.57,.018,5,36),flat(0xffdc88),jewel);
  const arcGeo=new T.RingGeometry(.82,1,60,1,-1.8,3.6).rotateX(-Math.PI/2);
  const star=new T.OctahedronGeometry(1),dummy=new T.Object3D();
  const contact=new T.InstancedMesh(new T.PlaneGeometry(2,2).rotateX(-Math.PI/2),new T.ShaderMaterial({
    transparent:true,depthWrite:false,
    vertexShader:'varying vec2 q;void main(){q=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}',
    fragmentShader:'varying vec2 q;void main(){gl_FragColor=vec4(.035,.018,.054,.6*pow(max(0.,1.-dot(q,q)),2.));}'}),70);
  contact.frustumCulled=false;root.add(contact);
  const motes=new T.InstancedMesh(star,flat(0xffcb77,.82),270);
  motes.frustumCulled=false;root.add(motes);
  const sparks=new T.InstancedMesh(star,flat(0xffcf76),400);
  sparks.frustumCulled=false;root.add(sparks);
  const trail=[];
  const random=Math.random;
  function burst(x,y,z,n){
    for(let i=0;i<n;i++){
      const a=random()*6.28,s=3+random()*6;
      trail.push({x,y,z,vx:s*Math.sin(a),vy:random()*7-1,vz:s*Math.cos(a),t:0});
    }
    if(trail.length>400)trail.splice(0,trail.length-400);
  }
  function wave(x,y,z,r,color,life,facing=null,side=1){
    const m=mesh(facing===null?ring:arcGeo,flat(color));
    m.position.set(x,y,z);
    m.material.blending=T.AdditiveBlending;
    effects.push({m,r,t:0,life,facing,side});
  }
  function event(e,a){
    if(e.type==='blast'){wave(e.x,a.world.floor(e.x,e.z)+.14,e.z,e.radius,a.area.color,.45);burst(e.x,1,e.z,32);return}
    if(e.type==='aid'){burst(e.target.x,e.target.y+.9,e.target.z,14);return}
    const x=X(e.x??a.hero.x),z=Z(e.y??a.hero.y),y=a.world.floor(x,z),tint=a.heroProfile.tint;
    if(e.type==='hit'||e.type==='kill'||e.type==='guardBreak')burst(x,y+1,z,e.type==='hit'?10:21);
    if(e.type==='swing'&&(a.heroProfile.id!=='jade'||e.flurry)){
      const side=(e.combo+e.index)%2?1:-1;
      for(let i=0;i<2;i++)wave(x,y+1+(a.mounted?.6:0)+i*.126,z,(e.radius||175)/60-i*.21,i?0xffebbe:tint,.26-i*.065,e.facing??a.hero.facing,side);
    }
    if(e.type==='musouFinish'||e.type==='plunge'||e.type==='special'){
      const r=(e.radius||220)/60;
      wave(x,y+.18,z,r,tint,.54);wave(x,y+.33,z,r*.94,0xffefaf,.66);
      burst(x,y+.8,z,65);
    }
  }
  function update(a,dt,p){
    const t=a.time,w=a.world;
    moon.rotation.y=a.area.defense?Math.PI-.14:-.26;
    moon.position.set(p.x+(a.area.defense?-49:91),46+8*Math.sin(t*.012),p.z+(a.area.defense?346:-346));
    flags.forEach(({group,flag,circle,map},i)=>{
      const f=a.posts[i]||a.throne;
      if(i===2)flag.material.map=a.area.defense?third:map;
      group.visible=a.area.defense||i!==2||a.posts.every(post=>post.taken)&&!a.done;
      group.position.set(f.x,w.floor(f.x,f.z),f.z);
      flag.material.color.setHex(f.taken?0x5affce:i===2&&!a.area.defense?0xbd89ff:0xffffff);
      circle.material.color.setHex(f.alert?0xff371a:a.area.defense||f.taken?0x6cf2cf:0xf6ad47);
      circle.scale.setScalar(1.54+.08*Math.sin(t*3));
      const v=flag.geometry.attributes.position;
      for(let j=0;j<v.count;j++)v.setZ(j,v.getX(j)*.21*Math.sin(6*t-5*v.getX(j)+v.getY(j)));
      v.needsUpdate=true;
    });
    jewel.visible=!!a.relic;
    if(a.relic){
      const {x,z}=a.relic;
      jewel.position.set(x,w.floor(x,z)+1.4+.16*Math.sin(t*3),z);jewel.rotation.y=t;orbit.rotation.x=t*2;
    }
    let count=0;
    function warn(x,y,z,r,color){
      const m=warnings[count]??=mesh(ring,flat(color));
      m.visible=true;m.position.set(x,y+.09,z);m.scale.setScalar(r);m.material.color.setHex(color);count++;
    }
    for(const zone of a.hazards){
      const {x,z,radius}=zone;
      warn(x,w.floor(x,z),z,radius,0xff2e15);
      warn(x,w.floor(x,z),z,radius*Math.max(.01,1-(zone.until-t)/1.6),0xffb351);
    }
    contact.count=0;
    for(const e of [a.hero,...a.enemies]){
      const x=X(e.x),z=Z(e.y);
      dummy.position.set(x,e.ground+.036,z);dummy.scale.set(.84,1,.65);
      dummy.rotation.set(0,0,0);dummy.updateMatrix();contact.setMatrixAt(contact.count++,dummy.matrix);
      if(e.action==='telegraph')warn(x,e.ground,z,e.range/60,0xff4422);
    }
    contact.instanceMatrix.needsUpdate=true;
    for(let i=count;i<warnings.length;i++)warnings[i].visible=false;
    for(let i=effects.length-1;i>=0;i--){
      const f=effects[i],v=(f.t+=dt)/f.life,m=f.m;
      if(v>=1){root.remove(m);m.material.dispose();effects.splice(i,1);continue}
      m.material.opacity=(1-v)*.92;m.scale.setScalar(f.r*(.48+.62*Math.sqrt(v)));
      if(f.facing!==null)m.rotation.set(.13*f.side,-f.facing+(v-.5)*f.side*3.1,.29*f.side,'YXZ');
    }
    sparks.count=0;
    for(let i=trail.length-1;i>=0;i--){
      const b=trail[i];b.t+=dt;
      if(b.t>.36){trail.splice(i,1);continue}
      b.vy-=21*dt;
      dummy.position.set(b.x+=b.vx*dt,b.y+=b.vy*dt,b.z+=b.vz*dt);
      dummy.scale.set(.025,.025,.21*(1-b.t/.36));
      dummy.lookAt(b.x+b.vx,b.y+b.vy,b.z+b.vz);dummy.updateMatrix();sparks.setMatrixAt(sparks.count++,dummy.matrix);
    }
    sparks.instanceMatrix.needsUpdate=true;
    const rain=Math.sin(t*.057)>.68;
    motes.material.color.setHex(rain?0xb7dfff:0xffc671);
    motes.material.opacity=rain?.38:.82;
    dummy.scale.set(.012,rain?.14:.027,.01);
    for(let i=0;i<motes.count;i++){
      dummy.position.set(p.x+(i*31.61+t*.72)%24-12,p.y+8-(i*1.56+t*(rain?12:.49))%9,p.z+i*17.34%24-12);
      if(((dummy.position.x-p.x)**2+(dummy.position.z-p.z)**2)<49)dummy.position.y-=13;
      dummy.rotation.set(0,0,rain?-.25:i+t);dummy.updateMatrix();motes.setMatrixAt(i,dummy.matrix);
    }
    motes.instanceMatrix.needsUpdate=true;
  }
  function clear(){
    for(const {m} of effects){root.remove(m);m.material.dispose()}
    trail.length=effects.length=0;
  }
  return {root,update,event,clear};
}
