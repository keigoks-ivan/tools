import * as T from 'three';
import { instances, paint, random } from '../changan/environment.js';

const drift={
  zhuque:[0xb19d55,0xe2d999,.53],
  market:[0xb79d68,0xe4c991,.42],
  pingkang:[0xff9dbd,0xffddce,.51],
  qujiang:[0xeaf9a3,0xaffaff,.46],
  daming:[0xbe9957,0xd1b486,.61],
  hanyuan:[0xe3ce96,0xddc694,.56],
  luoyang:[0xd1e7e8,0xffdc94,.46],
  liangzhou:[0xf9bd59,0xffde95,.92],
  dunhuang:[0xe8cf9a,0xfff0c4,.72],
  taiyuan:[0xe3a253,0xffbe5d,.83],
  siege:[0xff6535,0xffce68,1.84]
};

// One local layer of petals, bronze leaves, cinders or willow seeds.
// The field follows the player, but individual motes move in world space.
export function breeze(root,small){
  const rng=random(176);
  const items=Array.from({length:small?185:390},()=>[rng(),rng(),rng(),1,1,1]);
  const uniforms={time:{value:0},start:{value:new T.Vector3()},tone:{value:new T.Color()},
    glint:{value:new T.Color()},speed:{value:1},form:{value:0}};
  const material=new T.ShaderMaterial({
    uniforms,transparent:true,depthWrite:false,
    vertexShader:`uniform float time,speed,form;
      uniform vec3 start,tone,glint;
      varying vec2 p;
      varying float fade,shape;
      varying vec3 hue;
      void main(){
        vec3 seed=instanceMatrix[3].xyz;
        float t=time*speed,phase=seed.x*73.+seed.y*52.;
        vec3 zone=vec3(32.,11.,32.);
        float rain=form>1.5?smoothstep(.66,.76,sin(.057*time)):0.;
        vec3 wind=vec3(t*1.75+sin(phase+t*1.22)*.75,form>1.5?t:-t*.85,cos(phase+.71*t)+t*.38);
        wind.y+=sin(phase+t*2.4)*.24;
        if(rain>.45)wind.y=-12.*time;
        vec3 q=mod(seed*zone+wind-start,zone)-zone*.5;
        q.y+=4.8;
        vec4 centre=viewMatrix*vec4(start+q,1.);
        float dist=length(q.xz);
        fade=smoothstep(2.4,5.,-centre.z)*(1.-smoothstep(11.,16.,dist))*smoothstep(.0,.65,q.y);
        shape=mix(form,3.,step(.45,rain));
        fade*=smoothstep(.0,.36,abs(rain-.45));
        float turn=phase+2.1*t;
        vec2 d=position.xy*(.068+.09*seed.z);
        if(shape>2.5){
          d*=vec2(.068,2.8);
          turn=.19;
        }else if(form<.5){
          d.x*=.54+.43*sin(phase+t*4.);
        }else d*=form>1.5?.63:1.35;
        centre.xy+=mat2(cos(turn),sin(turn),-sin(turn),cos(turn))*d;
        p=uv*2.-1.;
        hue=mix(tone,glint,seed.y);
        fade*=.79+.21*sin(turn*2.);
        gl_Position=projectionMatrix*centre;
      }`,
    fragmentShader:`varying vec2 p;
      varying float fade,shape;
      varying vec3 hue;
      void main(){
        vec3 c=hue;
        float alpha=1.-smoothstep(.5,1.,dot(p,p));
        if(shape>2.5){
          c=vec3(.65,.78,1.);alpha*=.54;
        }else if(shape>.5){
          float r=length(p);
          c+=.47*(1.-smoothstep(.0,.35,r));
          alpha=exp(-4.5*r)+.84*exp(-34.*r*r);
        }else{
          alpha*=smoothstep(-.87,.09,p.y-abs(p.x)+.49);
          c*=.9+p.x*.26;
        }
        gl_FragColor=vec4(c,fade*alpha);
      }`
  });
  const field=instances(root,new T.PlaneGeometry(),material,items,false,false);
  field.frustumCulled=false;
  return (id,t,p)=>{
    const [leaf,light,rate]=drift[id];
    uniforms.time.value=t;
    uniforms.speed.value=rate;
    uniforms.tone.value.setHex(leaf).convertLinearToSRGB();
    uniforms.glint.value.setHex(light).convertLinearToSRGB();
    uniforms.start.value.set(p.x,p.y,p.z);
    field.count=id==='siege'?items.length:Math.floor(items.length*(id==='pingkang'?.34:id==='qujiang'?.2:.062));
    uniforms.form.value=id==='siege'?2:0;
  };
}

export function haze(s,id,small){
  const rng=random(108),items=[],fire=id==='siege',lake=id==='qujiang';
  const fog=paint(256,128,c=>{
    c.scale(1,.5);
    for(let i=0;i<67;i++){
      const x=66+rng()*124,y=83+rng()*90;
      const g=c.createRadialGradient(x,y,0,x,y,rng()*43+16);
      g.addColorStop(0,'#ffffff58');g.addColorStop(1,'#ffffff00');
      c.fillStyle=g;c.fillRect(0,0,256,256);
    }
  });
  const mat=new T.ShaderMaterial({
    uniforms:{mist:{value:fog},time:s.wind},transparent:true,depthWrite:false,
    vertexShader:`varying vec2 p;
      varying vec3 shade;
      varying float a;
      uniform float time;
      void main(){
        vec4 at=instanceMatrix[3];
        float q=at.x*9.26+at.z*1.31;
        float f=fract(time*.067+q);
        vec2 size=vec2(instanceMatrix[0].x,instanceMatrix[1].y);
        float rise=step(9.,size.y);
        at.x+=sin(time*.19+q)*2.+rise*f*9.;
        at.y+=.39*sin(q+time*.15)+rise*f*13.;
        vec4 v=modelViewMatrix*at;
        v.xy+=position.xy*size*(1.+rise*f*.46);
        gl_Position=projectionMatrix*v;
        shade=instanceColor;
        a=smoothstep(5.,14.,-v.z)*mix(.078,.82*sin(3.14159*f),rise);
        p=uv;
      }`,
    fragmentShader:`varying vec2 p;
      varying vec3 shade;
      varying float a;
      uniform sampler2D mist;
      void main(){gl_FragColor=vec4(shade,a*texture2D(mist,p).a);}`
  });
  const extent=id==='pingkang'?14:lake?33:id==='market'?52:96;
  const tint=lake?0xd9e3de:0xb6a4c3;
  for(let i=0;i<(small?28:56);i++){
    const x=(rng()*2-1)*extent,z=lake?-rng()*30:(rng()*2-1)*extent;
    items.push([x,.64+rng()*1.3,z,extent*.23+6,2.3+rng()*4.3,1,tint]);
  }
  if(fire)for(let i=0;i<30;i++){
    items.push([rng()*84-42,2,53+rng()*8,11+rng()*15,12+rng()*17,1,i%3?0x5e4256:0xb65f43]);
  }
  mat.addEventListener('dispose',()=>fog.dispose());
  instances(s.root,new T.PlaneGeometry(),mat,items,false,false);
}
