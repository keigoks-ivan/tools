import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { X, Z } from './director.js';

const {PI,sin,cos,min,max,hypot,atan2,exp}=Math,tau=PI*2,gold=0xffc766;
const ease=t=>{t=max(0,min(1,t));return t*t*(3-2*t)};
// Value of a hand-drawn curve: pairs of [time, value].
function at(t,keys){
  if(t<=keys[0][0])return keys[0][1];
  for(let i=1;i<keys.length;i++)if(t<keys[i][0]){
    const [a,v]=keys[i-1],[b,w]=keys[i];
    return v+(w-v)*ease((t-a)/(b-a));
  }
  return keys.at(-1)[1];
}
const colors={violet:0xa95cff,azure:0x2fc0ff,amber:0xff5a1e,jade:0x2cf0b4};
const turns={violet:.85,azure:-.95,amber:1.25,jade:-.5};

function cracks(){
  const c=document.createElement('canvas');c.width=c.height=512;
  const g=c.getContext('2d');g.translate(256,256);g.lineCap='round';
  for(const [w,style] of [[9,'#0008'],[3,'#fff']]){
    g.strokeStyle=style;
    for(let i=0;i<17;i++){
      let a=i*tau/17+sin(i*7)*.12,x=0,y=0;
      g.beginPath();g.moveTo(0,0);
      for(let k=1;k<9;k++){
        a+=sin(i*13.7+k*5.1)*.32;
        const step=30*(.72+.28*sin(i*3.1+k));x+=cos(a)*step;y+=sin(a)*step;
        g.lineWidth=w*(1-k/9.4);g.lineTo(x,y);g.stroke();g.beginPath();g.moveTo(x,y);
      }
    }
  }
  return new T.CanvasTexture(c);
}

export function finaleArt(root,small,brush,spirit){
  const {line,cut}=brush,calm=matchMedia('(prefers-reduced-motion: reduce)'),portrait=matchMedia('(max-aspect-ratio: 3/4)');
  const shot={turn:0,lift:0,pull:0,aim:0,shade:0};
  const add={transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide};
  const u={time:{value:0},life:{value:0},tint:{value:new T.Color()}};
  const mesh=(geo,mat,order=3)=>{const m=new T.Mesh(geo,mat);m.visible=false;m.frustumCulled=false;m.renderOrder=order;root.add(m);return m};
  const vary='varying vec2 q;void main(){q=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}';
  // A column of light where the blow lands.
  const pillar=mesh(new T.CylinderGeometry(1,1.25,1,48,1,true).translate(0,.5,0),new T.ShaderMaterial({...add,uniforms:u,vertexShader:vary,fragmentShader:`
    varying vec2 q;uniform float time,life;uniform vec3 tint;
    void main(){
      float s=.5+.5*sin(q.x*88.+sin(q.x*31.)*4.);s*=.55+.45*sin(q.x*201.+time*9.);
      float rise=smoothstep(0.,.14,q.y+.1)*(1.-smoothstep(.25,1.,q.y));
      float a=(.3+.9*s*s)*rise*life;
      gl_FragColor=vec4(mix(tint,vec3(1.,.96,.86),.35+.4*s)*1.5,a);
    }`}),4);
  // The wall of air that throws the field outward.
  const wallOfAir=mesh(new T.CircleGeometry(1,72).rotateX(-PI/2),new T.ShaderMaterial({...add,uniforms:u,vertexShader:vary,fragmentShader:`
    varying vec2 q;uniform float life;uniform vec3 tint;
    void main(){
      vec2 p=q*2.-1.;float r=length(p),a=atan(p.y,p.x);
      float ragged=.045*sin(a*17.)+.03*sin(a*41.+2.);
      float edge=exp(-34.*abs(r-.86-ragged*.5)),wash=smoothstep(.1,.86,r)*(1.-smoothstep(.86,.95,r));
      float rays=pow(.5+.5*sin(a*53.+sin(a*9.)*3.),4.);
      gl_FragColor=vec4(tint*(wash*(.35+rays))+vec3(1.,.9,.72)*edge,(edge+.75*wash)*life);
    }`}));
  const dome=mesh(new T.SphereGeometry(1,40,20,0,tau,0,PI/2),new T.ShaderMaterial({...add,side:T.FrontSide,uniforms:u,
    vertexShader:'varying float f;void main(){vec4 p=modelViewMatrix*vec4(position,1.);f=1.-abs(dot(normalize(normalMatrix*normal),normalize(-p.xyz)));gl_Position=projectionMatrix*p;}',
    fragmentShader:'varying float f;uniform float life;uniform vec3 tint;void main(){float e=pow(f,3.5);gl_FragColor=vec4(tint*e+vec3(1.)*pow(f,14.),e*life);}'}));
  const scar=mesh(new T.PlaneGeometry(2,2).rotateX(-PI/2),new T.MeshBasicMaterial({map:cracks(),transparent:true,depthWrite:false,toneMapped:false}),1);
  // Burning strokes on the ground. Eight of them close into a star.
  const trails=new T.InstancedMesh(new T.PlaneGeometry(1,1,20,1).rotateX(-PI/2),new T.ShaderMaterial({...add,uniforms:u,vertexShader:`
      varying vec2 q;varying float seed;
      void main(){q=uv;seed=float(gl_InstanceID);gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}`,
    fragmentShader:`
      varying vec2 q;varying float seed;uniform float time,life;
      void main(){
        float y=abs(q.y*2.-1.),w=.35+.2*sin(q.x*23.-time*11.+seed)+.16*sin(q.x*57.+time*17.+seed*3.);
        float core=exp(-9.*y),body=smoothstep(w+.4,w*.2,y)*smoothstep(0.,.05,q.x)*smoothstep(1.,.95,q.x);
        gl_FragColor=vec4(mix(vec3(1.,.16,.02),vec3(1.,.82,.36),core),body*(.65+core)*(.6+life));
      }`}),8);
  trails.frustumCulled=false;trails.renderOrder=3;trails.count=0;root.add(trails);
  // Arrows that hang in the air until the string is released.
  const shafts=new T.InstancedMesh(mergeGeometries([
    new T.CylinderGeometry(.018,.018,1.5,4).translate(0,.95,0),new T.ConeGeometry(.07,.34,4).rotateX(PI).translate(0,.16,0),
    new T.ConeGeometry(.11,.46,4,1,true).rotateX(PI).translate(0,1.56,0)]),
    new T.MeshBasicMaterial({color:0x63ffcf,toneMapped:false,side:T.DoubleSide}),small?44:96);
  // A glow at the hero's back, so the figure stays readable while the field is dark.
  const aura=mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({...add,uniforms:{...u,power:{value:0}},vertexShader:vary,fragmentShader:`
    varying vec2 q;uniform float time,power;uniform vec3 tint;
    void main(){
      vec2 p=q*2.-1.;float r=length(p),a=atan(p.y,p.x);
      float rays=.7+.3*sin(a*14.+time*3.)*sin(a*9.-time*2.);
      float g=pow(max(0.,1.-r),2.2)*rays;
      gl_FragColor=vec4(mix(tint,vec3(1.,.95,.86),pow(max(0.,1.-r*1.6),2.)),g*power);
    }`}),2);
  shafts.frustumCulled=false;shafts.renderOrder=4;shafts.count=0;root.add(shafts);
  const pose=new T.Object3D(),stage={};
  let cast=null,after=null;

  function burst(x,y,z,id,r,color){
    const n=small?18:34;
    for(let i=0;i<n;i++){
      const a=i*tau/n+.1*sin(i*7),d=r*(.55+.5*sin(i*5.3)**2),h=1+4.4*sin(i*2.7)**2;
      line(x+.6*cos(a),y+.2,z+.6*sin(a),d*cos(a),h,d*sin(a),i%3?color:gold,.2,.5+.2*(i%3)/3,1,(i%4)*.012);
    }
    for(const s of [-1,1])cut(x,y+.9,z,s*.7,s*.13,r*.66,s*6,s>0?color:gold,.14,.5,1);
  }
  function event(e,a){
    const id=a.heroProfile.id,color=colors[id],x=X(e.x??a.hero.x),z=Z(e.y??a.hero.y),y=a.world.floor(x,z);
    if(e.type==='finale'&&e.phase==='start'){
      cast={id,t:0,hold:e.hold,impact:e.impact,duration:e.duration,r:e.reach/60,arrows:[],trail:[],x,y,z,kick:0};
      after=null;trails.count=shafts.count=0;u.tint.value.setHex(color);
      for(let i=0;i<14;i++){const k=i*tau/14;line(x+cos(k)*4.4,y+.2,z+sin(k)*4.4,-cos(k)*4,1.2,-sin(k)*4,i%3?color:gold,.1,.3,1,i*.008)}
    }else if(e.type==='finale'&&e.phase==='hold'&&cast){
      // The last breath: light runs back to the hero from all over the field.
      for(let i=0;i<(small?14:26);i++){
        const k=i*2.4,d=cast.r*(.55+.4*((i*.618)%1));
        line(x+cos(k)*d,y+.3+3*((i*.38)%1),z+sin(k)*d,-cos(k)*d*.9,1.1,-sin(k)*d*.9,i%3?color:gold,.11,.3,1,i*.006);
      }
    }else if(e.type==='musouFinish'){
      burst(x,y,z,id,e.radius/60,color);
      after={id,t:0,x,y,z,r:e.radius/60};
      pillar.position.set(x,y,z);wallOfAir.position.set(x,y+.2,z);dome.position.set(x,y,z);scar.position.set(x,y+.05,z);
      if(cast)cast.kick=1;
    }else if(e.type==='swing'&&e.flurry&&cast){
      const r=e.radius/60,s=e.index%2?1:-1,h=1.1+(e.index%4)*.5;
      cast.kick=max(cast.kick,e.extra?.25:.55);
      if(e.extra){
        const k=e.index*2.4,d=2.2+1.6*((e.index*.618)%1);
        cut(x+cos(k)*d,y+1.5+1.4*((e.index*.38)%1),z+sin(k)*d,k,s*.7,1.9,s*4,e.index%2?gold:color,.2,.26,1);
        return;
      }
      if(id==='violet'){
        cut(x,y+h,z,e.index*1.26,s*(.3+.12*e.index),r*.72,s*5.6,color,.26,.46,1);
        cut(x,y+h+.25,z,e.index*1.26+PI,-s*.22,r*.56,s*4.2,gold,.14,.34,.9,.04);
      }else if(id==='azure'){
        const n=small?8:14;
        for(let i=0;i<n;i++){const k=i*tau/n+e.index*.4,d=r*(.28+.13*e.index);line(x+d*cos(k),y-.2,z+d*sin(k),.5*cos(k),2.6+1.5*e.index,.5*sin(k),i%3?color:gold,.3,.5,1,i%3*.02)}
        cut(x,y+.3,z,0,.03,r*.7,6.1,color,.24,.5,1);
      }else if(id==='amber'){
        if(e.from){
          const ox=X(e.from.x),oz=Z(e.from.y);
          cast.trail.push([ox,oz,x,z]);
          for(const o of [-.3,0,.3])line(ox,y+1+o,oz,x-ox,o,z-oz,o?color:gold,o?.26:.1,.32,-1);
        }
        cut(x,y+1,z,e.facing,s*.75,2.5,s*4.4,color,.26,.36,1);
      }else{
        // Five arrows go up for every one that is heard.
        const n=small?7:16;
        for(let i=0;i<n;i++){
          const j=cast.arrows.length,k=j*2.39996,d=cast.r*.86*Math.sqrt((((j*37)%(6*n))+.5)/(6*n));
          cast.arrows.push({x:x+d*cos(k)+.5*sin(j*5),z:z+d*sin(k)+.5*sin(j*9),y:4.4+2.6*((j*.5698)%1),born:cast.t+.012*i});
        }
        for(let i=0;i<5;i++)line(x+.2*(i-2),y+1.6,z,1.1*(i-2),7,.6*sin(i*9),i%2?color:gold,.12,.3,1,i*.02);
      }
    }else if(e.type==='musouEnd'&&cast)cast.ended=true;
  }
  function stills(){
    const c=cast;
    trails.count=0;
    for(const [ox,oz,x,z] of c.trail.slice(0,8)){
      pose.position.set((ox+x)/2,c.y+.13,(oz+z)/2);pose.rotation.set(0,-atan2(z-oz,x-ox),0);
      pose.scale.set(hypot(x-ox,z-oz),1,1.5);pose.updateMatrix();trails.setMatrixAt(trails.count++,pose.matrix);
    }
    trails.instanceMatrix.needsUpdate=true;
    const fall=c.t>c.impact-.1?(c.t-c.impact+.1)/.1:0;
    shafts.count=0;
    for(const s of c.arrows){
      if(shafts.count>=shafts.instanceMatrix.count||c.t<s.born)continue;
      const up=ease((c.t-s.born)/.3);
      pose.position.set(s.x,c.y+(fall?max(-.12,s.y*(1-fall*fall)):1.2+(s.y-1.2)*up+.06*sin(c.t*6+s.x)),s.z);
      pose.rotation.set(.12*sin(s.x*7),s.x*3,.12*sin(s.z*7));pose.scale.set(1,1.1*up*(fall&&fall<1?2.2:1),1);pose.updateMatrix();shafts.setMatrixAt(shafts.count++,pose.matrix);
    }
    if(shafts.count)shafts.instanceMatrix.needsUpdate=true;
  }
  function update(a,dt,p,yaw){
    shot.turn=shot.lift=shot.pull=shot.aim=shot.shade=0;shot.home=null;aura.visible=false;
    u.time.value+=dt;
    if(after){
      const q=after;q.t+=dt;
      const k=min(1,q.t/.5),out=1-(1-k)**3;
      u.life.value=cast?max(.15,(1-k)**1.5):(1-k)**1.5;
      pillar.visible=wallOfAir.visible=dome.visible=k<1;
      pillar.scale.set(.6+q.r*.42*out,11*(.5+.5*out),.6+q.r*.42*out);
      wallOfAir.scale.setScalar(.5+q.r*1.35*out);dome.scale.setScalar(.5+q.r*1.02*out);
      scar.visible=true;scar.scale.setScalar(q.r*.62*min(1,.5+q.t*5));
      scar.material.color.setHex(colors[q.id]).lerp(white,max(0,.6-q.t));
      scar.material.opacity=max(0,1-q.t/1.7);
      if(q.t>1.7){after=null;scar.visible=false}
    }else u.life.value=0;
    if(!cast)return false;
    const c=cast,t=c.t+=dt,{id,hold,impact,duration}=c;
    c.kick*=exp(-dt*8);
    if(a.heroProfile.id!==id||a.hero.hp<=0||a.hero.action!=='special'){
      // Ended early: let the camera glide home instead of snapping.
      c.gone=(c.gone||0)+dt;
      if(c.gone>.45||a.hero.hp<=0){spirit.hide();trails.count=shafts.count=0;cast=null;return false}
    }
    const back=1-ease((c.gone||0)/.45);
    stills();
    if(t>impact+.2)trails.count=0;
    const open=ease((t-.12)/.6),draw=ease((t-hold)/(impact-hold)),blow=max(0,t-impact),alpha=ease(t/.16)*(1-ease((blow-.06)/.32))*back;
    stage.t=t;stage.grow=ease((t-.2)/(hold-.2));stage.draw=draw;stage.blow=blow;stage.height=a.hero.height||0;
    const present=()=>{
      spirit.show(id,t,open,ease(blow/.28),alpha,p,yaw+shot.turn,a.mounted,c.r,colors[id],stage);
      const power=alpha*(blow?0:.34+.66*draw),away=yaw+shot.turn;
      aura.visible=power>.01;aura.material.uniforms.power.value=power;
      aura.position.set(p.x+.7*sin(away),p.y+1.15+stage.height+(a.mounted?.7:0),p.z-.7*cos(away));
      aura.rotation.y=-away;aura.scale.setScalar(1.5+1.5*draw+.1*sin(t*16));
    };
    if(calm.matches){shot.shade=.2*alpha;present();return true}
    const wide=portrait.matches?2.2:0,end=duration+.5;
    shot.turn=turns[id]*at(t,[[0,0],[.13,.18],[hold,.9],[impact,1],[end,0]])*back;
    shot.pull=(at(t,[[0,0],[.1,-2.1],[.18,-2],[.5,1.7+wide],[hold,3+wide],[hold+.12,1.6+wide],[impact-.02,1.9+wide],[impact+.06,5.4+wide],[impact+.3,5.2+wide],[end,0]])+c.kick*.5)*back;
    shot.lift=at(t,[[0,0],[.12,-.75],[.2,-.7],[.55,.9],[hold,.5],[hold+.14,-.6],[impact,-.5],[impact+.07,2.4],[impact+.28,2.2],[end,0]])*back;
    shot.aim=at(t,[[0,0],[.12,.15],[.5,.7],[hold,1.2],[hold+.14,id==='azure'||id==='violet'?2.5:1.7],[impact-.04,1.4],[impact+.07,.3],[end,0]])*back;
    shot.shade=at(t,[[0,0],[.06,.6],[.2,.62],[.5,.66],[hold,.7],[hold+.1,.86],[impact-.01,.88],[impact+.02,-.12],[impact+.09,.42],[impact+.3,.34],[end,0]])*back;
    // The dash covers the whole star, so the lens stays on its centre.
    if(id==='amber'&&!c.gone)shot.home=c;
    present();
    return true;
  }
  function clear(){aura.visible=false;shot.home=null;cast=after=null;trails.count=shafts.count=0;for(const m of [pillar,wallOfAir,dome,scar])m.visible=false}
  return {event,update,clear,shot,get active(){return !!cast}};
}
const white=new T.Color(0xffffff);
