import * as T from 'three';

const {sin,cos,PI,random}=Math;
const soft=()=>{
  const c=document.createElement('canvas');c.width=c.height=64;const g=c.getContext('2d'),r=g.createRadialGradient(32,32,0,32,32,32);
  r.addColorStop(0,'rgba(255,255,255,1)');r.addColorStop(.35,'rgba(255,255,255,.55)');r.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=r;g.fillRect(0,0,64,64);
  return new T.CanvasTexture(c);
};
// Billboards whose whole flight is worked out on the card: one write per particle, ever.
class Motes{
  constructor(scene,size,{glow,map,order=4}){
    this.size=size;this.i=0;this.time={value:0};
    const g=new T.InstancedBufferGeometry();g.index=new T.PlaneGeometry(1,1).index;
    const plane=new T.PlaneGeometry(1,1);g.setAttribute('position',plane.attributes.position);g.setAttribute('uv',plane.attributes.uv);
    const a=(n,k)=>{const b=new T.InstancedBufferAttribute(new Float32Array(size*k),k).setUsage(T.DynamicDrawUsage);g.setAttribute(n,b);return b};
    this.p=a('origin',4);this.v=a('speed',4);this.c=a('tone',4);this.s=a('shape',4);
    this.p.array.fill(-99);g.instanceCount=size;
    const m=new T.ShaderMaterial({transparent:true,depthWrite:false,blending:glow?T.AdditiveBlending:T.NormalBlending,
      uniforms:{time:this.time,map:{value:map},fog:{value:new T.Color(0xc99a63)}},
      vertexShader:`attribute vec4 origin,speed,tone,shape;uniform float time;varying vec4 c;varying vec2 w;varying float k;varying float depth;
        void main(){
          float age=time-origin.w,life=shape.z;k=age/life;
          if(k<0.||k>1.){gl_Position=vec4(2.,2.,2.,1.);return;}
          float drag=speed.w,f=drag>0.?(1.-exp(-drag*age))/drag:age;
          vec3 p=origin.xyz+speed.xyz*f;p.y-=.5*shape.w*age*age;p.y=max(p.y,.04);
          vec4 mv=viewMatrix*vec4(p,1.);
          float s=mix(shape.x,shape.y,k);
          vec2 q=position.xy;
          ${glow?`vec3 vel=speed.xyz*exp(-drag*age)-vec3(0.,shape.w*age,0.);vec2 d=(viewMatrix*vec4(vel,0.)).xy;float l=length(d);
          vec2 u=l>.2?d/l:vec2(0.,1.);q=vec2(u.y*q.x+u.x*q.y*(1.+l*.28),-u.x*q.x+u.y*q.y*(1.+l*.28));`:
          `float a=origin.w*37.+age*(fract(origin.w*91.)-.5);q=mat2(cos(a),sin(a),-sin(a),cos(a))*q;`}
          mv.xy+=q*s;depth=-mv.z;w=uv;c=tone;gl_Position=projectionMatrix*mv;
        }`,
      fragmentShader:`uniform sampler2D map;uniform vec3 fog;varying vec4 c;varying vec2 w;varying float k;varying float depth;
        void main(){float a=texture2D(map,w).a*c.a*(1.-k)*smoothstep(0.,.08,k)${glow?'':'*smoothstep(.3,1.6,depth)'};if(a<.004)discard;
          vec3 col=c.rgb;${glow?'':'col=mix(col,fog,1.-exp(-depth*.008));'}gl_FragColor=vec4(col,a);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`});
    this.mesh=new T.Mesh(g,m);this.mesh.frustumCulled=false;this.mesh.renderOrder=order;scene.add(this.mesh);
  }
  add(x,y,z,vx,vy,vz,{drag=0,size=.2,grow=size,life=.5,fall=0,color=[1,1,1],alpha=1,delay=0}={}){
    const i=this.i++%this.size;
    this.p.setXYZW(i,x,y,z,this.time.value+delay);this.v.setXYZW(i,vx,vy,vz,drag);
    this.c.setXYZW(i,color[0],color[1],color[2],alpha);this.s.setXYZW(i,size,grow,life,fall);this.dirty=true;
  }
  flush(){if(this.dirty){this.p.needsUpdate=this.v.needsUpdate=this.c.needsUpdate=this.s.needsUpdate=true;this.dirty=false}}
}

// The path a blade really took through the air, smoothed between frames.
const N=16,SUB=4;
class Trail{
  constructor(scene){
    this.points=[];const count=(N-1)*SUB+1,g=new T.BufferGeometry();
    this.pos=new T.BufferAttribute(new Float32Array(count*2*3),3).setUsage(T.DynamicDrawUsage);
    this.mix=new T.BufferAttribute(new Float32Array(count*2*2),2).setUsage(T.DynamicDrawUsage);
    g.setAttribute('position',this.pos);g.setAttribute('mixer',this.mix);
    const idx=[];for(let i=0;i<count-1;i++)idx.push(i*2,i*2+1,i*2+2,i*2+1,i*2+3,i*2+2);g.setIndex(idx);
    this.material=new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,
      uniforms:{color:{value:new T.Color(1,.7,.35)},power:{value:1}},
      vertexShader:'attribute vec2 mixer;varying vec2 m;void main(){m=mixer;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader:`uniform vec3 color;uniform float power;varying vec2 m;void main(){
        float age=clamp(m.x,0.,1.),across=clamp(m.y,0.,1.);float a=pow(1.-age,1.7)*smoothstep(0.,.75,across);
        float edge=smoothstep(.80,.99,across)*(1.-age);
        float streak=.72+.28*sin(across*46.+age*5.);
        gl_FragColor=vec4((color*a*1.15*streak+mix(color,vec3(1.,.95,.85),.6)*edge*1.5)*power,1.);
        #include <colorspace_fragment>
      }`});
    this.mesh=new T.Mesh(g,this.material);this.mesh.frustumCulled=false;this.mesh.renderOrder=5;scene.add(this.mesh);
    this.a=new T.Vector3();this.b=new T.Vector3();
  }
  push(base,tip,dt,on){
    for(const p of this.points)p.age+=dt/.17;
    this.points=this.points.filter(p=>p.age<1);
    if(on)this.points.unshift({base:base.clone(),tip:tip.clone(),age:0});
    if(this.points.length>N)this.points.length=N;
    const L=this.points;this.mesh.visible=L.length>1;if(!this.mesh.visible)return;
    const total=(N-1)*SUB;let k=0;
    const cr=(p0,p1,p2,p3,t,o)=>{const t2=t*t,t3=t2*t;for(const c of ['x','y','z'])o[c]=.5*(2*p1[c]+(p2[c]-p0[c])*t+(2*p0[c]-5*p1[c]+4*p2[c]-p3[c])*t2+(3*p1[c]-p0[c]-3*p2[c]+p3[c])*t3)};
    for(let i=0;i<=total;i++){
      const u=Math.min(L.length-1.0001,i/SUB),j=Math.floor(u),t=u-j,g=n=>L[Math.max(0,Math.min(L.length-1,n))];
      cr(g(j-1).base,g(j).base,g(j+1).base,g(j+2).base,t,this.a);cr(g(j-1).tip,g(j).tip,g(j+1).tip,g(j+2).tip,t,this.b);
      const age=Math.min(1,g(j).age+(g(j+1).age-g(j).age)*t+(i/SUB>L.length-1?1:0));
      this.pos.setXYZ(k,this.a.x,this.a.y,this.a.z);this.mix.setXY(k++,age,0);
      this.pos.setXYZ(k,this.b.x,this.b.y,this.b.z);this.mix.setXY(k++,age,1);
    }
    this.pos.needsUpdate=this.mix.needsUpdate=true;
  }
}

export function createEffects(scene,{height=()=>0,quality=1}={}){
  const map=soft(),glow=new Motes(scene,quality<1?700:1800,{glow:true,map}),dust=new Motes(scene,quality<1?260:700,{glow:false,map,order:3});
  const rings=[],cracks=[],pillars=[];
  const ringMat=new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide,uniforms:{k:{value:0},color:{value:new T.Color(1,.6,.25)}},
    vertexShader:'varying vec2 p;void main(){p=position.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`uniform float k;uniform vec3 color;varying vec2 p;void main(){float d=length(p),r=1.-pow(max(0.,1.-k),3.);
      float a=smoothstep(r-.28,r-.02,d)*(1.-smoothstep(r-.02,r+.015,d));a*=.6+.4*sin(atan(p.y,p.x)*17.+d*9.);
      gl_FragColor=vec4(color*a*(1.-k)*1.15,1.);
      #include <colorspace_fragment>
    }`});
  const crackMat=new T.ShaderMaterial({transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,uniforms:{k:{value:0},seed:{value:0},heat:{value:new T.Color(1,.42,.1)}},
    vertexShader:'varying vec2 p;void main(){p=position.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`uniform float k,seed;uniform vec3 heat;varying vec2 p;
      float h(float n){return fract(sin(n*91.7+seed)*4375.5);}
      void main(){float d=length(p),a=atan(p.y,p.x)/6.2832+.5;float n=11.,crack=0.;
        for(int i=0;i<2;i++){float q=a*n+float(i)*.37,c=floor(q),f=fract(q)-.5;f+=(h(c+floor(d*7.)*3.)-.5)*.42+(h(c*1.7)-.5)*.3;
          float len=.45+.55*h(c*3.1);crack=max(crack,(1.-smoothstep(.0,.055*(1.1-d)/max(d,.16),abs(f)))*step(d,len));n=19.;}
        float shade=crack*(1.-smoothstep(.6,1.,k));float hot=crack*(1.-smoothstep(0.,.28,k));
        float scorch=(1.-smoothstep(.1,.95,d))*.34*(1.-smoothstep(.5,1.,k));
        gl_FragColor=vec4(mix(vec3(.05,.03,.02),heat*1.6,hot),max(shade*.85,scorch));
        #include <colorspace_fragment>
      }`});
  const disc=new T.RingGeometry(.02,1.02,48,6).rotateX(-PI/2);
  const pillarMat=new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide,uniforms:{k:{value:0},color:{value:new T.Color(1,.6,.2)}},
    vertexShader:'varying vec2 w;void main(){w=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`uniform float k;uniform vec3 color;varying vec2 w;void main(){float a=pow(clamp(1.-w.y,0.,1.),1.6)*(1.-k)*smoothstep(0.,.12,k);
      a*=.5+.5*sin(w.x*75.+w.y*3.);gl_FragColor=vec4(color*a*.55,1.);
      #include <colorspace_fragment>
    }`});
  const tube=new T.CylinderGeometry(1,1.25,1,40,1,true).translate(0,.5,0);
  function make(list,geo,mat,x,y,z,r,life,tall=1,color){
    const m=new T.Mesh(geo,mat.clone());m.position.set(x,y,z);m.scale.set(r,tall,r);m.renderOrder=2;
    if(mat.uniforms.seed)m.material.uniforms.seed.value=random()*50;if(color)(m.material.uniforms.color||m.material.uniforms.heat).value.set(...color);
    scene.add(m);list.push({m,t:0,life});if(list.length>14){const o=list.shift();scene.remove(o.m);o.m.material.dispose()}
  }
  const gold=[1,.50,.13];
  const trails=new Map();
  const api={
    trail(key){if(!trails.has(key))trails.set(key,new Trail(scene));return trails.get(key)},
    sparks(x,y,z,n,{color=[1,.72,.35],speed=7,dir=null}={}){
      for(let i=0;i<n;i++){const a=dir==null?random()*PI*2:dir+(random()-.5)*2.2,v=speed*(.35+random()),u=random()*.9-.1;
        glow.add(x,y,z,sin(a)*v,u*speed*.8,cos(a)*v,{drag:3.2,size:.085+random()*.06,grow:.01,life:.2+random()*.35,fall:9,color})}
    },
    flash(x,y,z,size=1.2,color=[1,.8,.5],life=.1){glow.add(x,y,z,0,0,0,{size,grow:size*1.8,life,color,alpha:.8})},
    blood(x,y,z,n=5){for(let i=0;i<n;i++){const a=random()*PI*2,v=2+random()*4;dust.add(x,y,z,sin(a)*v,1+random()*3,cos(a)*v,{drag:2,size:.07,grow:.22,life:.35,fall:9,color:[.34,.03,.02],alpha:.75})}},
    dust(x,z,n=6,{r=.5,up=1.2,speed=2.2,size=.5,grow=1.9,life=1,alpha=.34,color=[.62,.47,.30]}={}){
      for(let i=0;i<n;i++){const a=random()*PI*2,v=speed*(.4+random()*.8);dust.add(x+sin(a)*r,.15+height(x,z),z+cos(a)*r,sin(a)*v,up*random(),cos(a)*v,{drag:2.6,size,grow,life:life*(.7+random()*.6),color,alpha})}
    },
    quake(x,z,r,{foe=false,heavy=true,color=null}={}){
      const y=height(x,z),c=foe?[1,.22,.10]:color||gold;
      make(rings,disc,ringMat,x,y+.16,z,r*1.15,.5,1,c);make(cracks,disc,crackMat,x,y+.05,z,r*.66,2.4,1,foe?[1,.2,.06]:color||[1,.38,.08]);
      const n=heavy?20:10;for(let i=0;i<n;i++){const a=i/n*PI*2,v=r*1.9;dust.add(x+sin(a)*r*.25,.2+y,z+cos(a)*r*.25,sin(a)*v,1.2+random()*2,cos(a)*v,{drag:3.4,size:.7,grow:2.4,life:.9+random()*.5,color:[.60,.45,.29],alpha:.42})}
      for(let i=0;i<n;i++){const a=random()*PI*2,v=2+random()*r;dust.add(x+sin(a)*r*.4,.2+y,z+cos(a)*r*.4,sin(a)*v,5+random()*6,cos(a)*v,{drag:.6,size:.12+random()*.12,grow:.1,life:.9,fall:17,color:[.24,.16,.10],alpha:1})}
    },
    pillar(x,z,{r=1.2,tall=7,life=.6,color=gold}={}){make(pillars,tube,pillarMat,x,height(x,z),z,r,life,tall,color)},
    burst(x,z,color=gold){
      api.pillar(x,z,{r:1.5,tall:9,life:.8,color});make(rings,disc,ringMat,x,height(x,z)+.2,z,6,.6,1,color);
      for(let i=0;i<70;i++){const a=random()*PI*2,v=3+random()*9;glow.add(x,1,z,sin(a)*v,2+random()*8,cos(a)*v,{drag:1.6,size:.13,grow:.02,life:.6+random()*.8,fall:4,color})}
    },
    heal(x,z){for(let i=0;i<26;i++){const a=random()*PI*2,r=.4+random()*.5;glow.add(x+sin(a)*r,random()*.6,z+cos(a)*r,0,1.6+random()*1.6,0,{size:.12,grow:.02,life:.9,color:[.45,1,.5]})}},
    ember(x,y,z){glow.add(x,y,z,(random()-.3)*1.4,.8+random()*1.4,(random()-.5)*1.2,{size:.06,grow:.02,life:2.4,color:[1,.45,.14],drag:.2})},
    smoke(x,y,z){dust.add(x,y,z,.9+random()*.6,1.7+random(),.2,{drag:.1,size:1.4,grow:6.5,life:6,color:[.16,.13,.12],alpha:.3})},
    flake(x,y,z){dust.add(x,y,z,.5+random()*.9,-1.3-random()*.7,(random()-.5)*.9,{size:.06,grow:.06,life:4.5,color:[1,1,1],alpha:.95})},
    leaf(x,y,z){dust.add(x,y,z,1.2+random()*1.6,-.5-random()*.5,(random()-.5)*1.4,{size:.11,grow:.11,life:5,color:[.86,.58,.12],alpha:.95})},
    aura(x,y,z,color=gold){const a=random()*PI*2,r=.5+random()*.35;glow.add(x+sin(a)*r,y+random()*.4,z+cos(a)*r,0,2.6+random()*2.4,0,{size:.15,grow:.02,life:.45,color,alpha:.75})},
    update(dt){
      glow.time.value+=dt;dust.time.value+=dt;glow.flush();dust.flush();
      for(const list of [rings,cracks,pillars])for(let i=list.length-1;i>=0;i--){const e=list[i];e.t+=dt;const k=e.t/e.life;if(k>=1){scene.remove(e.m);e.m.material.dispose();list.splice(i,1)}else e.m.material.uniforms.k.value=k}
    }
  };
  return api;
}
