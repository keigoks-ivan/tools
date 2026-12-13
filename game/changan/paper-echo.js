import * as T from 'three';
import { paint, random } from './environment.js';

const {sin,cos,exp,PI}=Math,tau=PI*2;
const ease=T.MathUtils.smoothstep;

// The eight-petal motif repeats on the mirror and the seal slips.
function mirrorFace(){
  const map=paint(512,512,c=>{
    c.translate(256,256);
    c.strokeStyle=c.fillStyle='#fff';c.lineCap=c.lineJoin='round';
    const circle=(x,y,r,w=0)=>{
      c.beginPath();c.arc(x,y,r,0,tau);
      if(w){c.lineWidth=w;c.stroke();}else c.fill();
    };
    const shade=c.createRadialGradient(0,0,36,0,0,241);
    shade.addColorStop(0,'#ffffff00');shade.addColorStop(.8,'#ffffff07');
    shade.addColorStop(.92,'#ffffff2e');shade.addColorStop(1,'#ffffff00');
    c.fillStyle=shade;c.fillRect(-256,-256,512,512);c.fillStyle='#fff';
    circle(0,0,212,3.8);circle(0,0,178,2.6);
    for(let i=0;i<64;i++){
      c.rotate(tau/64);circle(0,195,i%4?2:4.8);
    }
    for(let i=0;i<8;i++){
      c.rotate(PI/4);
      c.beginPath();c.arc(0,0,226,.038,.31);c.lineWidth=3;c.stroke();
      c.stroke(new Path2D('M-13 -219 L0 -237 13 -219 M-67 -160 Q-34 -133 0 -171 Q34 -133 67 -160'));
      c.globalAlpha=.37;
      c.stroke(new Path2D('M-40 -96 Q-41 -132 0 -150 Q41 -132 40 -96 Q33 -63 0 -36 Q-33 -63 -40 -96'));
      c.globalAlpha=1;
    }
  });
  map.anisotropy=4;return map;
}

function paperMap(rng){
  const map=paint(160,384,c=>{
    const wash=c.createLinearGradient(0,0,128,384);
    wash.addColorStop(0,'#9c602d');wash.addColorStop(.18,'#fcd796');wash.addColorStop(.61,'#fff1be');wash.addColorStop(1,'#d9965c');
    c.fillStyle=wash;c.fillRect(0,0,160,384);
    for(let j=0;j<1600;j++){
      c.fillStyle=j%3?'#59260b1a':'#fff9ca30';
      c.fillRect(160*rng(),384*rng(),1+rng()*2,1+rng()*7);
    }
    c.strokeStyle='#9f2e19';c.lineJoin=c.lineCap='round';c.lineWidth=4;
    c.strokeRect(14,15,132,353);c.strokeRect(25,24,110,333);
    c.translate(80,100);
    for(let i=0;i<8;i++){
      c.rotate(PI/4);c.stroke(new Path2D('M0 -41Q-22 -28 0 -6Q22 -28 0 -41'));
    }
    c.lineWidth=8;
    c.stroke(new Path2D('M-24 51L31 79L-21 107L28 132L-19 164L21 181 M25 51L-25 77L31 109L-21 135L18 161L-22 183'));
    c.strokeRect(-16,204,32,31);c.lineWidth=4;c.strokeRect(-8,211,16,17);
  });
  map.anisotropy=4;return map;
}

function ring(parent,map,vertical=false){
  const mat=new T.MeshBasicMaterial({map,transparent:true,side:T.DoubleSide,
    blending:T.AdditiveBlending,depthWrite:false,forceSinglePass:true});
  const face=new T.Mesh(new T.PlaneGeometry(1,1),mat);
  if(!vertical)face.rotation.x=-PI/2;
  parent.add(face);return face;
}

function marker(root,face,paper){
  const ground=ring(root,face);
  const slips=[];
  for(let i=0;i<2;i++){
    const seal=new T.Mesh(new T.PlaneGeometry(.061,.164),new T.MeshBasicMaterial({
      map:paper,transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true}));
    slips.push(seal);root.add(seal);
  }
  return (s,b,e,t)=>{
    const threat=e===s.threat;
    const wind=threat?T.MathUtils.clamp(e.windup||0,0,1):0;
    const pulse=.5+.5*sin(3*t+(e.index||0));
    const r=1.562-.311*wind+.036*pulse;
    ground.position.copy(e.p);ground.position.y+=.028;
    ground.scale.setScalar(r);
    ground.rotation.z=.107*t+wind*.28;
    ground.material.color.setHex(threat?0xff431c:0xffc674);
    ground.material.opacity=threat?.77+.22*wind:.415+.09*pulse+.22*(b.impact||0);
    const facing=s.p?Math.atan2(s.p.x-e.p.x,s.p.z-e.p.z):0;
    for(let i=0;i<2;i++){
      const tag=slips[i];
      tag.visible=i<(e.ward||0);
      if(!tag.visible)continue;
      const side=i?1:-1,tide=sin(t*2.87+side);
      const a=facing+side*(1.42+.46*sin(t+side));
      tag.position.set(e.p.x+.434*sin(a),e.p.y+1.026+.064*tide,e.p.z+.434*cos(a));
      tag.rotation.set(.18*tide,facing,.16*tide-.21*side,'YXZ');
      tag.material.color.setHex(threat?0xff7941:0xfff4ce);
      tag.material.opacity=.72+.15*pulse;
    }
  };
}

// The actor's shared wardrobe stays untouched. A second pass, bound to its
// existing skeleton, turns the animated silhouette to foil before the actor
// is hidden at 0.86 s. After that point the foil itself breaks into islands.
function imprint(parent){
  const veil=new T.Group();parent.add(veil);
  const mat=new T.ShaderMaterial({
    uniforms:{age:{value:0},mirror:{value:0}},
    polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2,
    side:T.DoubleSide,
    vertexShader:`
      #include <common>
      #include <skinning_pars_vertex>
      varying vec3 fibre;
      uniform float age;
      void main(){
        #include <skinbase_vertex>
        #include <begin_vertex>
        #include <skinning_vertex>
        fibre=position;
        vec4 world=modelMatrix*vec4(transformed,1.);
        float drift=smoothstep(.883,1.22,age);
        world.xyz+=drift*vec3(.082*sin(position.y*18.),.245,.063*cos(position.x*15.));
        gl_Position=projectionMatrix*viewMatrix*world;
      }`,
    fragmentShader:`
      #ifdef CAST_SHADOW
        #include <packing>
      #endif
      varying vec3 fibre;
      uniform float age,mirror;
      float hash(vec3 p){
        vec3 q=fract(p*.1031);
        q+=dot(q,q.zxy+31.32);
        return fract((q.x+q.z)*q.y);
      }
      void main(){
        vec3 uvw=fibre*vec3(21.,14.,20.);
        uvw.y+=.36*sin(uvw.x*1.2)+.71*cos(uvw.z);
        uvw.x+=.65*sin(uvw.y*.83);
        float threshold=.59*hash(floor(uvw))+.16*hash(floor(uvw*4.))+.25*clamp(fibre.y*.58,.0,1.);
        float coverage=smoothstep(.586,.832,age)*(1.-smoothstep(.898,1.186,age));
        if(coverage<threshold)discard;
        #ifdef CAST_SHADOW
          gl_FragColor=packDepthToRGBA(gl_FragCoord.z);
        #else
          float edge=1.-smoothstep(.0,.13,coverage-threshold);
          float flash=exp(-pow(abs(age-.864)*15.,2.));
          float gleam=.5+.5*cos(6.28*threshold+fibre.y*9.+age*22.);
          vec3 deep=mix(vec3(.39,.034,.009),vec3(.047,.219,.232),mirror);
          vec3 metal=mix(vec3(1.62,.741,.146),vec3(.54,1.15,1.29),mirror);
          vec3 shade=mix(deep,metal,gleam)+edge*vec3(1.7,.83,.33);
          shade+=flash*(.25+gleam)*vec3(1.52,1.13,.654);
          gl_FragColor=vec4(shade,1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        #endif
      }`
  });
  // Keep the ground shadow, including the same holes as the last flecks.
  const depth=new T.ShaderMaterial({defines:{CAST_SHADOW:1},uniforms:mat.uniforms,
    vertexShader:mat.vertexShader,fragmentShader:mat.fragmentShader});
  let previous;
  function bind(e,pieces){
    const parts=e.actor?.root?.children?.filter(m=>m.isSkinnedMesh)??[];
    const pick=random(786+(e.index||0));
    // The cloth, face and hands have different vertex densities. Stratify
    // by height in the rest pose to keep flecks along the full silhouette.
    const rows=Array.from({length:24},()=>[]);
    for(const m of parts){
      const proxy=new T.SkinnedMesh(m.geometry,mat);
      proxy.bind(m.skeleton,m.bindMatrix);proxy.frustumCulled=false;
      proxy.customDepthMaterial=depth;proxy.castShadow=m.castShadow;
      veil.add(proxy);
      const pos=m.geometry.attributes.position;
      for(let i=0;i<pos.count;i+=3){
        const h=T.MathUtils.clamp(Math.floor(pos.getY(i)*13.2),0,23);
        rows[h].push([m,i]);
      }
    }
    for(let j=0;j<pieces.length;j++){
      const item=pieces[j],row=rows[(j*13)%24];
      item.sample=row[Math.floor(pick()*row.length)];
    }
  }
  return (e,age,mirror,pieces)=>{
    if(e!==previous){veil.clear();bind(e,pieces);previous=e;}
    mat.uniforms.age.value=age;mat.uniforms.mirror.value=mirror?1:0;
    veil.visible=age>.586&&age<1.19;
  };
}

function launch(item,e){
  if(item.sample){
    const [part,index]=item.sample;
    part.getVertexPosition(index,item.origin).applyMatrix4(part.matrixWorld);
  }else{
    item.origin.set(e.p.x+.192*cos(item.a),e.p.y+item.b*1.72,e.p.z+.147*sin(item.a));
  }
  item.loose=true;
}

function tornPaper(){
  const g=new T.PlaneGeometry(1,1,4,8);
  const p=g.attributes.position;
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i);
    p.setXYZ(i,x+.016*cos(i*5),y+.021*sin(i*8),.119*cos(5.9*y)+.067*sin(x*5+y*7));
  }
  g.computeVertexNormals();return g;
}

function fragments(parent,map,rng){
  const matrix=new T.Object3D(),tint=new T.Color(),pieces=[];
  const flat=tornPaper();
  function batch(kind,size){
    const material=new T.MeshBasicMaterial({
      map:kind===2?map:null,side:T.DoubleSide,forceSinglePass:true,transparent:true,depthWrite:false
    });
    const mesh=new T.InstancedMesh(flat,material,size);
    mesh.frustumCulled=false;mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);parent.add(mesh);
    for(let j=0;j<size;j++){
      const u=rng(),v=rng(),a=tau*rng(),b=rng();
      const launch=j%3?.811+rng()*.109:.581+rng()*.243;
      pieces.push({kind,mesh,u,v,a,b,launch,end:1.27+rng()*.339,
        width:kind===0?.011+.035*u:kind===1?.029+.063*u:.051+.052*u,
        height:kind===0?.015+.068*v:kind===1?.069+.105*v:.133+.138*v,
        origin:new T.Vector3(),loose:false});
    }
    mesh.count=0;return mesh;
  }
  const layers=[batch(0,223),batch(1,54),batch(2,31)];
  function step(e,age,mirror,reset){
    for(const layer of layers){layer.count=0;layer.visible=false;}
    if(reset)for(const f of pieces)f.loose=false;
    if(age<.58)return;
    if(age<1.05)e.actor?.root?.updateMatrixWorld(true);
    for(const f of pieces){
      if(age<=f.launch||age>=f.end)continue;
      if(!f.loose)launch(f,e);
      const {mesh,kind,u,v,a,b,origin}=f;
      const dt=age-f.launch;
      const fade=1-ease(age,f.end-.235,f.end);
      const r=(1-exp(-dt*3.84))*(.38+1.92*b)*(kind===0?1:.716);
      const theta=a+dt*(.24+.91*v);
      const lift=(kind===0?2.02:1.49)*(.347+u)*(1-exp(-dt*2.21));
      const gravity=kind===0?2.25:1.73;
      matrix.position.set(origin.x+sin(theta)*r,origin.y+lift-gravity*dt*dt,origin.z+cos(theta)*r*.741);
      if(matrix.position.y<e.p.y+.019)continue;
      const size=fade*ease(dt,0,.068);
      const rotation=dt*(kind===0?18:7.3);
      const glint=Math.pow(.5+.5*cos(a+rotation*1.83),3);
      matrix.rotation.set(.55*sin(12*dt+a)+rotation*v,
        tau*b+rotation*(u-.43),a+rotation*(b-.566),'YXZ');
      matrix.scale.set(f.width*size,f.height*size,.094*size);
      matrix.updateMatrix();
      if(kind===0){
        if(mirror&&v<.42)tint.setRGB(.344+.8*glint,1.17+glint,1.23+glint);
        else tint.setRGB(1.34+3*glint,.477+1.51*glint,.045+.39*glint);
      }else if(kind===1)tint.setRGB(.33+.716*glint,.029+.095*v,.012+.041*u);
      else tint.setScalar(.64+.773*glint);
      mesh.setMatrixAt(mesh.count,matrix.matrix);mesh.setColorAt(mesh.count++,tint);
    }
    for(const m of layers){
      m.visible=m.count>0;
      if(!m.visible)continue;
      m.instanceMatrix.needsUpdate=true;m.instanceColor.needsUpdate=true;
      m.material.opacity=1-ease(age,1.33,1.62);
    }
  }
  return {pieces,step};
}

function radiance(parent,face){
  const map=paint(128,128,c=>{
    const wash=c.createRadialGradient(64,64,0,64,64,64);
    for(const [at,a] of [[0,1],[.14,.69],[.45,.208],[.75,.043],[1,0]])
      wash.addColorStop(at,'rgba(255,255,255,'+a+')');
    c.fillStyle=wash;c.fillRect(0,0,128,128);
  });
  const light=new T.Sprite(new T.SpriteMaterial({map,blending:T.AdditiveBlending,
    color:0xffb651,depthWrite:false,transparent:true}));
  parent.add(light);
  const floor=ring(parent,face),crest=ring(parent,face,true);
  return (e,age,mirror,player)=>{
    const peak=exp(-((age-.865)**2)*137);
    const rise=ease(age,.48,.887),tail=1-ease(age,.871,1.615);
    floor.position.copy(e.p);floor.position.y+=.031;
    floor.scale.setScalar(1.64+.42*rise+1.46*ease(age,.852,1.61));
    floor.material.color.setHex(mirror?0x96f4ed:0xffc36e);
    floor.material.opacity=(.313+.377*rise)*tail;
    floor.rotation.z=.426*age;
    if(e.actor?.backMount)e.actor.backMount.getWorldPosition(crest.position);
    else crest.position.set(e.p.x,e.p.y+1.128,e.p.z);
    crest.position.y+=.254*ease(age,.89,1.54);
    if(player)crest.rotation.y=Math.atan2(player.x-e.p.x,player.z-e.p.z);
    crest.rotation.z=-.614*age;
    crest.scale.setScalar(.38+1.182*ease(age,.541,1.19));
    crest.material.color.setHex(0x84e5ed);crest.material.opacity=rise*tail*(mirror?.48:.234);
    light.position.copy(crest.position);
    light.position.x+=.23*sin(crest.rotation.y);light.position.z+=.23*cos(crest.rotation.y);
    light.material.color.setHex(mirror?0xb9f6ed:0xffb358);
    light.material.opacity=.29*rise*tail+.87*peak;light.scale.setScalar(1.48+peak*.714);
  };
}

export function paperEcho(scene){
  const group=new T.Group();group.name='paper-echo';group.visible=false;scene.add(group);
  const rng=random(784),face=mirrorFace(),paper=paperMap(rng);
  const signal=new T.Group(),end=new T.Group();group.add(signal,end);
  const show=marker(signal,face,paper),burn=imprint(end);
  const scatter=fragments(end,paper,rng),flare=radiance(end,face);
  let last=null,lastAge=-1;
  return function update(s,dt,now){
    const battle=s?.battle,finish=battle?.finish,enemy=finish?.enemy;
    signal.visible=!!(battle?.active&&battle.target&&battle.target.alive!==false&&!finish&&!s.dead);
    end.visible=!!(enemy&&finish.age<(finish.duration??1.62));
    group.visible=signal.visible||end.visible;
    if(signal.visible)show(s,battle,battle.target,now);
    if(end.visible){
      // The battle clock advances in real seconds during slow motion.
      const {age,mirror}=finish;
      burn(enemy,age,mirror,scatter.pieces);
      scatter.step(enemy,age,mirror,last!==enemy||age<lastAge);
      flare(enemy,age,mirror,s.p);
      last=enemy;lastAge=age;
    }else last=null;
  };
}
