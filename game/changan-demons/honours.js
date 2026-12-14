import * as T from 'three';
import { spirits } from './spirits.js';
import { strokes } from './strokes.js';
import { inscribe } from './inscription.js';

const tau=Math.PI*2,{sin,cos}=Math;
const smooth=x=>T.MathUtils.smoothstep(x,0,1);
const tones={100:0xff5922,500:0x28dfff,1000:0xffc444};

export function honoursShow(overlay,audio,small){
  const root=new T.Group(),sky=new T.Group();
  root.add(sky);
  const apparition=spirits(root,small),brush=strokes(root,small);
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const canvas=overlay.querySelector('canvas');
  const count=small?560:1400;
  const seeds=new Float32Array(count*3);
  for(let i=0;i<seeds.length;i++)seeds[i]=Math.random();
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.BufferAttribute(seeds,3));
  const uniforms={time:{value:0},alpha:{value:0},tint:{value:new T.Color()},tier:{value:0}};
  const sparks=new T.Points(geo,new T.ShaderMaterial({
    uniforms,depthWrite:false,blending:T.AdditiveBlending,transparent:true,
    vertexShader:`
      uniform float time,alpha,tier;
      varying float heat;
      void main(){
        float t=fract(position.y+time*(.35+position.z*.4));
        float a=position.x*6.283+time*(tier==2.?1.7:.37);
        float r=1.+t*(7.+position.z*5.);
        float y=.13+t*(position.z*13.-2.5*t);
        if(tier==2.){r=2.1+2.8*position.z; a+=t*3.; y=11.*t;}
        if(tier==3.){r*=1.33; y=10.-t*t*13.;}
        vec4 v=modelViewMatrix*vec4(cos(a)*r,y,sin(a)*r,1.);
        heat=sin(t*3.14159)*alpha;
        gl_PointSize=clamp((60.+110.*position.z)*heat/max(1.,-v.z),1.,31.);
        gl_Position=projectionMatrix*v;
      }`,
    fragmentShader:`
      uniform vec3 tint;
      varying float heat;
      void main(){
        vec2 p=abs(gl_PointCoord-.5);
        float star=exp(-length(p)*11.)+exp(-min(p.x,p.y)*99.-max(p.x,p.y)*6.);
        gl_FragColor=vec4(tint+.28,star*heat*1.75);
      }`
  }));
  sparks.frustumCulled=false;sparks.renderOrder=7;sky.add(sparks);
  // A gilded sun wheel with three independently rotating bands of filigree.
  const wheel=new T.Group();sky.add(wheel);
  const light=new T.MeshBasicMaterial({color:0xffc04a,transparent:true,depthWrite:false,
    side:T.DoubleSide,blending:T.AdditiveBlending});
  const bands=[0,1,2].map(i=>{
    const r=2.62+i*.39;
    const band=new T.Mesh(new T.RingGeometry(r-.033,r,112),light);
    const n=i===1?36:72;
    const rays=new T.InstancedMesh(new T.OctahedronGeometry(1),light,n);
    const dummy=new T.Object3D();
    for(let j=0;j<n;j++){
      const angle=j*tau/n;
      dummy.position.set(-sin(angle)*r,cos(angle)*r,0);
      dummy.rotation.z=angle;
      dummy.scale.set(i===1?.078:.041,i===2?(j%3?.39:1.58):.166,.044);
      dummy.updateMatrix();rays.setMatrixAt(j,dummy.matrix);
    }
    band.add(rays);wheel.add(band);return band;
  });
  const dawn=new T.Mesh(new T.PlaneGeometry(8,8),new T.ShaderMaterial({
    uniforms,transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`
      varying vec2 p;
      void main(){
        p=uv*2.-1.;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      uniform float time,alpha;
      varying vec2 p;
      void main(){
        float r=length(p),angle=atan(p.y,p.x);
        float fire=.6+.24*sin(angle*17.+time*3.)+.16*cos(angle*39.-time*5.);
        float edge=exp(-abs(r-.44)*48.);
        float halo=exp(-abs(r-.45)*8.)*(.6+fire);
        float sun=(1.-smoothstep(.425,.45,r))*(.45+.35*p.y);
        vec3 gold=vec3(1.,.4,.045)*halo+vec3(1.,.84,.37)*edge;
        gl_FragColor=vec4(gold+vec3(1.,.66,.31)*sun,alpha);
      }`
  }));
  wheel.add(dawn);
  const shot={turn:0,lift:0,pull:0,aim:0,shade:0};
  let medal,time,tier,next;
  function clear(){
    medal=null;root.visible=false;overlay.hidden=true;
    apparition.hide();brush.clear();
  }
  function start(m){
    medal=m;time=next=0;
    tier=m.at===100?1:m.at===500?2:3;
    const tint=uniforms.tint.value.setHex(tones[m.at]);
    uniforms.tier.value=tier;
    wheel.visible=tier===3;
    overlay.style.setProperty('--flare','#'+tint.getHexString());
    inscribe(canvas,m.title,m.name,'#'+tint.getHexString());
    root.visible=true;overlay.hidden=false;
    audio.play('hit_finisher',{rate:tier===1?1.22:.88});
    audio.play(tier===2?'officer_down':'musou_finish',{gain:.82,delay:.16});
    if(tier===1)audio.play('pickup_lamp',{gain:.7,delay:.46});
    if(tier===2)audio.play('boss_slam',{gain:.76,delay:.63});
    if(tier===3){
      audio.play('pickup_crystal',{delay:.91});
      audio.playMusic('victory');
    }
  }
  function update(dt,p,yaw,mounted){
    time+=dt;
    if(time>=medal.duration){clear();return false}
    const final=tier===3,calm=reduced.matches;
    const t=time/medal.duration,open=smooth(t/.24),fade=1-smooth((t-.79)/.21);
    const alpha=smooth(t/.114)*fade,burst=smooth((t-.22)/.36);
    const angle=calm?0:sin(Math.PI*t)*[0,.72,-1.12,Math.PI][tier];
    const portrait=innerHeight>innerWidth;
    shot.turn=angle;
    shot.pull=alpha*(calm?1.8:(portrait?6.5:2.7)+1.3*burst);
    shot.lift=alpha*(calm?0:tier===2?2.8*sin(t*Math.PI):.85-1.56*burst);
    shot.aim=alpha*(final?1.2:.83);
    shot.shade=.57*alpha;
    const facing=yaw+angle;
    const color=tones[medal.at];
    const fxTime=calm?.5:time;
    apparition.show(tier===2?'azure':'amber',fxTime,open,burst,alpha,p,facing,mounted,final?12:8,color);
    sky.position.set(p.x,p.y,p.z);sky.rotation.y=-facing;
    uniforms.alpha.value=alpha*(calm?.36:1);uniforms.time.value=fxTime;
    wheel.position.set(0,2.18+(mounted?.72:0)+burst*.95,-2.7);
    wheel.scale.setScalar(open*(1.1+.32*burst));
    light.opacity=.82*alpha;
    bands.forEach((b,i)=>b.rotation.z=fxTime*(i===1?-.43:.23+i*.16));
    if(alpha>0&&time>=next&&!calm){
      next=time+.135;
      const phase=time*3.7;
      brush.cut(p.x,p.y+.45,p.z,phase,.13*sin(time*4),3+burst*4,4.6,color,.135,.49,alpha);
      for(let i=0;i<6;i++){
        const a=i*tau/6+phase,x=cos(a),z=sin(a);
        if(tier===2){
          let px=p.x+x*4,pz=p.z+z*4;
          for(let j=0;j<5;j++){
            const qx=px+Math.random()-.5,qz=pz+Math.random()-.5;
            brush.line(px,p.y+j*1.64,pz,qx-px,1.64,qz-pz,color,.093,.34,-alpha);
            px=qx;pz=qz;
          }
        }else{
          const r=final?5.4:2.8;
          brush.line(p.x+x*r,p.y+(final?10:.1),p.z+z*r,x*3,final?-10:6,z*3,
            i%2?color:0xffdd8e,.14,.61,alpha);
        }
      }
    }
    brush.update(dt);
    overlay.style.opacity=alpha;
    canvas.style.opacity=smooth((t-.08)/.12);
    canvas.style.transform='scale('+(calm?1:1+.69*(1-smooth((t-.07)/.175))+.054*t)+') rotate(-3deg)';
    return true;
  }
  clear();
  return {root,shot,start,update,clear,get active(){return !!medal}};
}
