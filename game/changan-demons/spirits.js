import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const {PI,sin,cos}=Math,tau=PI*2;
const add={transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide};

function mesh(parent,geometry,material,order=2){
  const object=new T.Mesh(geometry,material);
  material.forceSinglePass=true;
  object.renderOrder=order;
  parent.add(object);
  return object;
}

// A gilded rosette on the paving. The broken outer rim leaves the enemy
// telegraph rings legible, even when their radii happen to coincide.
function rosette(){
  const sheet=document.createElement('canvas');
  sheet.width=sheet.height=1024;
  const c=sheet.getContext('2d');
  c.translate(512,512);
  c.strokeStyle='#fff4ba';c.shadowColor='#ffa531';c.shadowBlur=9;
  function circle(r,w){
    c.lineWidth=w;c.beginPath();c.arc(0,0,r,0,tau);c.stroke();
  }
  circle(208,2);circle(218,5);circle(370,3);circle(410,2);
  for(let j=0;j<12;j++){
    c.rotate(tau/12);
    c.lineWidth=3;
    for(const s of [-1,1]){
      c.beginPath();c.moveTo(0,92);
      c.bezierCurveTo(s*79,228,s*46,282,0,351);
      c.bezierCurveTo(s*18,283,s*5,274,0,240);
      c.stroke();
      c.beginPath();c.moveTo(s*6,442);
      c.quadraticCurveTo(s*84,383,s*110,434);
      c.bezierCurveTo(s*126,480,s*48,453,s*85,431);c.stroke();
    }
    c.beginPath();c.moveTo(0,490);c.lineTo(14,450);c.lineTo(0,422);c.lineTo(-14,450);c.closePath();c.stroke();
    for(let i=-4;i<=4;i++){
      const a=i*tau/108;
      c.beginPath();c.arc(390*sin(a),390*cos(a),i?3:7,0,tau);c.stroke();
    }
  }
  const tex=new T.CanvasTexture(sheet);
  tex.anisotropy=4;
  return tex;
}

function eclipse(group,u,ring){
  const frame=mesh(group,new T.PlaneGeometry(3.9,3.9),new T.MeshBasicMaterial({...add,map:ring,color:0xffd58e}));
  const disc=mesh(group,new T.PlaneGeometry(4.4,4.4),new T.ShaderMaterial({
    uniforms:u,transparent:true,depthWrite:false,side:T.DoubleSide,
    vertexShader:`varying vec2 p;
      void main(){p=(uv-.5)*3.6;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`
      varying vec2 p;
      uniform float clock,alpha,surge;
      float hash(vec2 v){return fract(sin(dot(v,vec2(43.15,27.21)))*47453.43);}
      float noise(vec2 q){
        vec2 a=floor(q),t=smoothstep(vec2(0.),vec2(1.),fract(q));
        return mix(mix(hash(a),hash(a+vec2(1,0)),t.x),mix(hash(a+vec2(0,1)),hash(a+1.),t.x),t.y);
      }
      void main(){
        float r=length(p);
        float maria=.4*noise(p*4.)+.27*noise(p*11.)+.22*noise(p*21.)+.11*noise(p*89.);
        float phase=length(p-vec2(.43+.14*sin(clock),.22));
        float lit=smoothstep(.88,1.01,phase+surge);
        float rim=exp(-37.*abs(1.-r));
        float rays=.76+.24*sin(atan(p.y,p.x)*31.+maria*4.+clock);
        float halo=exp(-5.*abs(r-1.))*rays;
        vec3 color=mix(vec3(.12,.05,.28),vec3(.99,.77,1.2),lit)*(.45+maria);
        color+=vec3(1.,.7,.94)*rim+vec3(.47,.12,1.)*halo;
        gl_FragColor=vec4(color,alpha*min(1.,max(halo+rim,(1.-smoothstep(.995,1.,r))*(.46+.34*lit))));
      }`
  }),3);
  return (t,open,burst,alpha,s)=>{
    frame.rotation.z=t*.4;
    frame.material.opacity=alpha*(.71+.2*sin(t*4));
    // It climbs behind the field until it fills the sky, then comes down on it.
    const up=s.grow,down=s.draw*s.draw;
    frame.position.set(.3*sin(t*2)*(1-up)-2.4*up*(1-down),2.6+6.2*up-7.1*down,-1.3-8*up+7.6*down);
    disc.position.copy(frame.position);disc.position.z+=.016;
    const size=open*(.8+2.5*up-.9*down);
    frame.scale.setScalar(size*(1+burst*.9));
    disc.scale.setScalar(size*(1+burst*.5));
  };
}

// Feather shafts are bent in 3D along the vane. A single instanced grid
// carries both the phoenix's two wing joints and the peacock's radial fan.
function plumage(group,u,fan,small){
  const count=fan?27:36;
  const geo=new T.PlaneGeometry(1,1,4,small?14:23);
  const seed=new Float32Array(count*2);
  for(let i=0;i<count;i++){
    seed[2*i]=fan?i/(count-1)*2-1:(i%9)/8;
    seed[2*i+1]=fan?i%2:(i<18?-1:1)*(1+Math.floor(i/9)%2);
  }
  geo.setAttribute('plume',new T.InstancedBufferAttribute(seed,2));
  const material=new T.ShaderMaterial({
    uniforms:u,transparent:true,depthWrite:false,side:T.DoubleSide,
    defines:{FAN:fan?1:0},
    vertexShader:`
      attribute vec2 plume;
      varying vec2 q;
      varying float shade;
      uniform float clock,unfold,surge;
      void main(){
        float v=uv.y,w=uv.x*2.-1.,k=plume.x;
        q=vec2(w,v);
        float width=(.22+.78*pow(max(.0,sin(v*3.14159)),.65))*w;
        float wave=sin(clock*5.+k*5.);
        vec3 p;
        #if FAN
          float a=k*(.25+1.51*unfold)+.046*wave*v;
          float radius=(3.78-.48*plume.y+.14*wave)*(.1+.9*unfold)*v;
          float off=width*(.13+.29*v);
          p=vec3(sin(a)*radius+cos(a)*off,1.04+.9*cos(a)*radius-sin(a)*off,-.54-v*.92+v*v*(.3*wave-.38*plume.y));
          shade=.8+.2*cos(k*16.+clock*3.);
        #else
          float side=sign(plume.y),tier=abs(plume.y)-1.;
          float flap=sin(5.2*clock-2.7*k);
          float a=.72+k*1.46+.21*flap-.55*(1.-unfold);
          float span=(3.42-.92*k-tier*1.07)*unfold;
          float off=width*(.32-.08*tier);
          float root=smoothstep(0.,.44,v);
          float x=.13+.77*unfold*root+sin(a)*span*v+cos(a)*off*root;
          float y=1.22+unfold*root*(.73-.76*k+.36*flap)+v*span*cos(a)-sin(a)*off*root;
          y+=v*v*.54-.39*sin(v*3.14159);
          p=vec3(x*side,y,-.21-v*(.67+1.04*k)-tier*.27+.45*flap*v);
          shade=.72+.22*wave+tier*.14;
        #endif
        p.xy+=surge*vec2(p.x*.61,1.45*v);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`
      uniform float alpha,clock,surge;
      varying vec2 q;
      varying float shade;
      void main(){
        float x=q.x,v=q.y,d=abs(x);
        float barb=.5+.5*cos((v-.092*d+.03*d*d)*157.);
        float fiber=.56+.44*barb;
        float line=exp(-24.*d);
        float rim=smoothstep(.72,.96,d);
        float a=smoothstep(.0,.076,v)*(1.-smoothstep(.84+.12*barb,1.,d));
        vec3 gold=vec3(1.26,.86,.34);
        #if FAN
          vec3 color=mix(vec3(.008,.18,.21),vec3(.12,1.,.76),v)*fiber;
          float eye=length(vec2(x*1.24,(v-.79)*7.));
          color=mix(color,gold,smoothstep(.08,.16,v)*(1.-smoothstep(.68,.73,eye)));
          color=mix(color,vec3(.05,.88,.91),1.-smoothstep(.48,.53,eye));
          color=mix(color,vec3(.05,.07,.38),1.-smoothstep(.3,.35,eye));
          color+=gold*(.74*line*(1.-smoothstep(.61,.71,v))+.6*rim);
          color+=vec3(.55,1.,.85)*exp(-40.*abs(v-fract(clock*.66)));
          a*=.75+.22*smoothstep(.49,.79,v);
        #else
          float flame=.5+.5*sin(32.*v+4.*x-15.*clock);
          vec3 color=mix(vec3(1.,.082,.017),gold,pow(1.-v,.85))*fiber;
          color+=gold*(rim*.8+line+.16*flame)+vec3(.29,.12,.01)*v;
          a*=.82+.18*flame;
          color+=vec3(.36,.24,.05)*pow(.5+.5*sin(10.*v-11.*clock+sin(x*2.)),3.);
        #endif
        gl_FragColor=vec4(color*shade+surge*.55,alpha*a*(.76+.22*line));
      }`
  });
  material.forceSinglePass=true;
  const feathers=new T.InstancedMesh(geo,material,count);
  feathers.frustumCulled=false;feathers.renderOrder=2;
  group.add(feathers);
  return (t,open,burst,alpha,s)=>{
    if(fan){feathers.scale.setScalar((.43+.57*open)*(1+.75*s.grow+.5*burst));return}
    // Wings ride on the back. On the last blow the bird leaves the hero and climbs.
    feathers.scale.setScalar((.43+.57*open)*(1+.2*s.grow+.45*s.draw+1.5*burst));
    feathers.position.set(0,s.height*.82+6*burst-.4*s.draw,-1.5*burst);
  };
}

// A single coloured mesh for the head, antlers, teeth and whiskers.
function dragonHead(){
  const parts=[],gold=0xffc353,ice=0xa4ffff,blue=0x188bc3,deep=0x0b3067;
  function part(geo,tint){
    const a=geo.index?geo.toNonIndexed():geo;
    const c=new T.Color(tint),rgb=new Float32Array(a.attributes.position.count*3);
    for(let i=0;i<rgb.length;i+=3)c.toArray(rgb,i);
    a.setAttribute('color',new T.BufferAttribute(rgb,3));
    parts.push(a);
  }
  function oval(x,y,z,w,h,d,color,angle=0){
    part(new T.SphereGeometry(1,14,10).scale(w,h,d).rotateZ(angle).translate(x,y,z),color);
  }
  function curl(color,r,...points){
    const curve=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)));
    const geo=new T.TubeGeometry(curve,16,r,6,false),v=geo.attributes.position;
    const p=new T.Vector3();
    for(let i=0;i<v.count;i++){
      const t=geo.attributes.uv.getX(i);
      p.fromBufferAttribute(v,i).lerp(curve.getPointAt(t),t*t);
      v.setXYZ(i,p.x,p.y,p.z);
    }
    part(geo,color);
  }
  oval(0,0,0,.45,.41,.57,blue);
  oval(0,-.03,.43,.37,.22,.56,0x38c5df);
  oval(0,-.29,.47,.31,.09,.43,ice);
  oval(0,-.18,.38,.31,.088,.39,deep);
  oval(0,.024,.86,.34,.152,.17,0x128cbd);
  for(const s of [-1,1]){
    const x=k=>k*s;
    oval(x(.162),.092,.95,.061,.041,.078,deep);
    oval(x(.282),.127,.4,.135,.083,.148,deep,s*.27);
    oval(x(.268),.134,.453,.117,.047,.126,0xffed7e,s*.28);
    curl(ice,.083,[x(.118),.158,.556],[x(.37),.281,.384],[x(.596),.35,.092],[x(.85),.254,-.32]);
    curl(gold,.1,[x(.218),.283,-.112],[x(.393),.64,-.264],[x(.658),.884,-.412],[x(.862),1.145,-.642]);
    curl(gold,.058,[x(.46),.693,-.31],[x(.456),.975,-.327],[x(.516),1.17,-.381]);
    curl(ice,.055,[x(.218),-.085,.779],[x(.203),-.234,.82],[x(.189),-.291,.761]);
    curl(gold,.027,[x(.241),.04,.839],[x(.497),-.061,.992],[x(.991),.12,.748],[x(1.31),.03,.47],[x(1.51),-.19,.82]);
    for(let i=0;i<9;i++){
      const j=i/8,y=.39-.81*j;
      curl(i%3===1?gold:i%2?ice:0x2ca3df,.125,[x(.225),y,.1],[x(.41),y*1.28,-.184],
        [x(.56+.145*sin(i*2.4)),y*1.62,-.365],[x(.72+.11*cos(i*2.4)),y*1.64-.23,-.99]);
    }
  }
  for(let i=-2;i<=2;i++)curl(ice,.044,[i*.058,-.26,.71],[i*.076,-.52,.62],[i*.145,-.783,.434]);
  return mergeGeometries(parts);
}

function dragon(group,u){
  const head=mesh(group,dragonHead(),new T.ShaderMaterial({
    uniforms:u,vertexColors:true,transparent:true,
    vertexShader:`varying vec3 tint,norm,eye;
      void main(){
        tint=color;
        norm=normalMatrix*normal;
        vec4 p=modelViewMatrix*vec4(position,1.);
        eye=-p.xyz;
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader:`varying vec3 tint,norm,eye;
      uniform float alpha,surge;
      void main(){
        vec3 n=normalize(norm);
        float edge=pow(1.-max(0.,dot(n,normalize(eye))),2.);
        vec3 light=mix(vec3(.22,.87,1.),vec3(1.,.84,.23),tint.r);
        vec3 col=sqrt(tint)*(.72+.28*n.y)+light*(edge+.28*surge);
        if(tint.r>.93&&tint.g>.7)col+=vec3(.9,.61,.15);
        gl_FragColor=vec4(col,alpha*.98);
      }`
  }),3);
  const body=mesh(group,new T.PlaneGeometry(1,1,108,22),new T.ShaderMaterial({
    uniforms:u,transparent:true,side:T.FrontSide,depthWrite:false,
    vertexShader:`
      uniform float clock,unfold,surge,coil,dive,course;
      varying vec2 q;
      varying float facing;
      vec3 spine(float v){
        float a=v*7.4+clock*1.78;
        float r=(2.41+.42*sin(v*5.))*(1.+.75*coil)+surge;
        vec3 ring=vec3(r*cos(a),.32+v*(2.81+3.4*coil)+.52*sin(a*1.5)+surge*1.13,.7*r*sin(a)-.63);
        float s=clamp(course-(1.-v)*.62,0.,1.);
        vec3 fall=vec3(2.3*sin(s*5.2)*(1.-s),9.6*pow(max(0.,sin(3.14159*pow(s,.82))),.8)+.25,-7.5*(1.-s)+.4);
        return mix(ring,fall,dive);
      }
      void main(){
        q=uv;
        float a=uv.y*6.28318;
        vec3 p=spine(uv.x);
        vec3 t=normalize(spine(uv.x+.003)-p);
        vec3 n=normalize(cross(t,vec3(0.,1.,0.)));
        float r=(.024+.37*sqrt(uv.x))*unfold*(1.+.7*coil);
        float ridge=pow(max(0.,sin(a)),30.)*(.4+.37*cos(uv.x*171.));
        vec3 normalAt=cos(a)*n+sin(a)*cross(n,t);
        p+=r*(1.+ridge)*normalAt;
        facing=abs((normalMatrix*normalAt).z);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`
      varying vec2 q;
      varying float facing;
      uniform float alpha,surge,clock;
      void main(){
        float v=q.y*6.28318;
        float row=q.y*14.;
        float f=fract(q.x*42.+.5*mod(floor(row),2.)+.18*cos(row*6.28318));
        float scales=pow(f,7.);
        vec3 color=mix(vec3(.025,.18,.47),vec3(.19,.96,1.1),.42+.34*sin(v)+.38*scales);
        color+=vec3(.4,.47,.48)*pow(1.-abs(cos(v)),6.);
        if(sin(v)>.91)color=mix(color,vec3(1.,.78,.29),.77);
        float edge=pow(1.-facing,1.64);
        float front=smoothstep(.15,.8,sin(q.x*7.4+clock*1.78));
        color+=vec3(.4,.83,1.)*(edge*1.8+.54*scales);
        gl_FragColor=vec4(color+surge*.41,alpha*(.84+.13*scales-.56*front+.3*edge));
      }`
  }));
  body.frustumCulled=false;
  const ahead=new T.Vector3(),fall=(s,v)=>v.set(2.3*sin(s*5.2)*(1-s),9.6*Math.max(0,Math.sin(PI*s**.82))**.8+.25,-7.5*(1-s)+.4);
  const drop=new T.Vector3(),turn=new T.Quaternion(),way=new T.Euler(0,0,0,'YXZ');
  return (time,open,burst,alpha,s)=>{
    // Coils around the field, rears up behind it, and comes down headfirst.
    const coil=s.grow,dive=Math.min(1,s.draw*2.4),course=Math.min(1,.42+.58*s.draw**1.7);
    u.coil.value=coil;u.dive.value=dive;u.course.value=course;
    const a=7.4+time*1.78,r=(2.41+.42*sin(5))*(1+.75*coil)+burst;
    head.position.set(r*cos(a),3.13+3.4*coil+.52*sin(a*1.5)+burst*1.13,.7*r*sin(a)-.63);
    head.rotation.set(.36+.19*cos(a),-.95*sin(a)-.33*cos(a),-.13*cos(a),'YXZ');
    if(dive){
      fall(Math.min(.995,course),drop);fall(Math.min(1,course+.01),ahead).sub(drop);
      head.position.lerp(drop,dive);
      way.set(-Math.atan2(ahead.y,Math.hypot(ahead.x,ahead.z)),Math.atan2(ahead.x,ahead.z),0);
      head.quaternion.slerp(turn.setFromEuler(way),dive);
    }
    head.scale.setScalar(open*(1+.7*coil+.27*burst));
  };
}

export function spirits(parent,small){
  const root=new T.Group(),sky=new T.Group();
  root.add(sky);parent.add(root);
  const u={clock:{value:0},alpha:{value:0},unfold:{value:0},surge:{value:0},coil:{value:0},dive:{value:0},course:{value:0}};
  const ring=rosette();
  const seal=mesh(root,new T.PlaneGeometry(2,2).rotateX(-PI/2),new T.MeshBasicMaterial({...add,map:ring}),1);
  const glow=mesh(root,new T.PlaneGeometry(2,2).rotateX(-PI/2),new T.MeshBasicMaterial({...add,map:ring}),1);
  const iris=mesh(parent,new T.PlaneGeometry(2,2),new T.MeshBasicMaterial({...add,map:ring,color:0x52ffc3}));
  iris.visible=false;
  function aim(p,hero,mounted,t,release,heavy){
    const d=hero.facing;
    iris.visible=t>0;
    iris.position.set(p.x+cos(d)*1.15,p.y+1.35+(mounted?.75:0)+(hero.height||0),p.z+sin(d)*1.15);
    iris.rotation.set(0,PI/2-d,t*1.24,'YXZ');
    iris.material.opacity=(.38+.35*t)*(1-release);
    iris.scale.setScalar((heavy?1.13:.7)*(.58+.46*t+.53*release));
  }
  const modes={};
  for(const id of ['violet','azure','amber','jade']){
    const group=new T.Group();sky.add(group);
    const pose=id==='violet'?eclipse(group,u,ring):id==='azure'?dragon(group,u):plumage(group,u,id==='jade',small);
    modes[id]={group,pose};
  }
  // Motes wind up from the outer petals. At impact the spiral opens out.
  const seed=new Float32Array((small?150:340)*3);
  for(let i=0;i<seed.length;i++)seed[i]=Math.random();
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.BufferAttribute(seed,3));
  const sparks=new T.Points(geo,new T.ShaderMaterial({
    ...add,uniforms:{...u,tint:{value:seal.material.color}},
    vertexShader:`
      uniform float clock,unfold,surge;
      varying float heat;
      void main(){
        float t=fract(position.y+clock*(.29+.31*position.z));
        float a=position.x*6.283+clock+t+position.y;
        float r=unfold*(1.2+position.z*2.8-t*.54+surge*3.2);
        vec4 p=modelViewMatrix*vec4(cos(a)*r,t*(2.4+position.x*2.2),sin(a)*r,1.);
        heat=sin(t*3.14159);
        gl_PointSize=clamp((31.+67.*position.x)*heat/max(1.,-p.z),1.,24.);
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader:`
      uniform float alpha;
      uniform vec3 tint;
      varying float heat;
      void main(){
        vec2 d=abs(gl_PointCoord*2.-1.);
        float star=pow(max(0.,1.-sqrt(d.x)-sqrt(d.y)),2.);
        gl_FragColor=vec4(tint+.36,alpha*heat*(star*3.+.45*exp(-5.*length(d))));
      }`
  }));
  sparks.frustumCulled=false;sparks.renderOrder=4;root.add(sparks);
  root.visible=false;
  function show(id,t,open,burst,alpha,p,yaw,mounted,radius,color,s){
    root.visible=alpha>.01;
    root.position.set(p.x,p.y,p.z);
    sky.rotation.y=-yaw;
    sky.position.y=(mounted?.69:0)+(id==='azure'?.62:0);
    u.clock.value=t;u.unfold.value=open;u.surge.value=burst;u.alpha.value=alpha;
    for(const k in modes)modes[k].group.visible=k===id;
    modes[id].pose(t,open,burst,alpha,s);
    seal.material.color.setHex(color);
    seal.material.opacity=alpha*.82;glow.material.opacity=alpha*.44;
    const size=open*(radius*(.5+burst*.52)+.13*sin(t*6));
    seal.scale.setScalar(size);glow.scale.setScalar(size*.68);
    seal.position.y=.076;glow.position.y=.11;
    seal.rotation.y=t*.53;glow.rotation.y=-t*.71;
  }
  return {show,aim,hide(){root.visible=iris.visible=false}};
}
