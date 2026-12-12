import * as T from '../../game/lib/three.module.js';

// The expanding cloud is made of separate, drifting lobes. Sample a slice
// through moving 3D noise in each one as its hot interior cools to ash.
const cloudVertex=`
attribute vec4 center, state;
varying vec2 point;
varying vec4 phase;
void main(){
  point=position.xy;
  phase=state;
  vec3 origin=mat3(viewMatrix)*center.xyz;
  gl_Position=projectionMatrix*vec4(origin+vec3(point*center.w,0.),1.);
}`;

const cloudFragment=`
uniform highp sampler3D field;
varying vec2 point;
varying vec4 phase;
void main(){
  float r=dot(point,point);
  if(r>1.) discard;
  float age=phase.x;
  vec3 p=vec3(point,sqrt(1.-r)*.59)*(.082+.045*age)+phase.y;
  p.z+=age*.068;
  vec3 warp=texture(field,p*.58).rgb-.5;
  p+=.039*warp;
  float gas=dot(texture(field,p).rg,vec2(.47,.17))
           +texture(field,p*2.22).r*.22
           +texture(field,p*4.96).r*.10
           +texture(field,p*10.).r*.04;
  float density=(1.-r)*(.28+1.37*gas);
  float depth=smoothstep(.18,.735,density)*(1.-smoothstep(.44,1.,age));
  float heat=gas+(1.-r)*.37+phase.w-.92*age;
  float burn=smoothstep(.38,.82,heat);
  float live=smoothstep(.62,.95,heat);
  vec3 ash=mix(vec3(.042,.051,.076),vec3(.25,.206,.17),gas*gas);
  vec3 flame=mix(vec3(.93,.171,.023),vec3(1.,.385,.059),phase.z);
  vec3 hot=mix(flame,vec3(1.,.68+.11*phase.z,.31),live);
  hot+=vec3(.33,.32,1.)*smoothstep(.82,1.06,heat);
  // Premultiplied emission allows the transparent ash to dim the scene
  // while still adding light from the white-hot interior and ember seams.
  float opacity=depth*(.49+.19*burn);
  vec3 light=ash*opacity+hot*burn*depth;
  float cinders=smoothstep(.87,.998,texture(field,p*5.+age*.034).g);
  light+=vec3(1.,.43,.08)*depth*cinders*smoothstep(.13,.47,age);
  gl_FragColor=vec4(light,opacity);
}`;

// Keep the launch plane fixed in the world as the pilot banks past it.
const waveVertex=`
attribute vec4 center, state;
attribute vec3 east, north;
varying vec2 radial;
varying vec4 phase;
void main(){
  phase=state;
  radial=position.xy;
  vec3 pos=center.xyz+center.w*(east*position.x+north*position.y);
  gl_Position=projectionMatrix*viewMatrix*vec4(pos,1.);
}`;

const waveFragment=`
uniform highp sampler3D field;
varying vec2 radial;
varying vec4 phase;
void main(){
  float age=phase.x;
  vec3 p=vec3(radial*.21,age*.059)+phase.y;
  float ridges=texture(field,p).r;
  float filaments=texture(field,p*4.).g;
  float d=length(radial)-1.+(ridges-.5)*.014;
  float edge=exp(-abs(d)*115.)+.29*exp(-abs(d)*27.);
  float wake=exp(-abs(d+.057)*32.)*filaments;
  vec3 tint=mix(vec3(1.,.37,.095),vec3(1.,.81,.26),phase.z);
  float alpha=(edge*(.35+.55*ridges+.21*filaments)+wake*.22)*(1.-age)*(1.-age);
  gl_FragColor=vec4(tint+vec3(.47,.47,.73)*edge,alpha*phase.w);
}`;

const capacity=10, lobes=13;
function batch(scene,shape,count,material,attributes) {
  const geo=new T.InstancedBufferGeometry().copy(shape);
  const mesh=new T.Mesh(geo,material);
  mesh.visible=false;
  mesh.frustumCulled=false;
  mesh.renderOrder=2;
  scene.add(mesh);
  for(const [name,size] of Object.entries(attributes)){
    geo.setAttribute(name,new T.InstancedBufferAttribute(new Float32Array(size*count),size).setUsage(T.DynamicDrawUsage));
  }
  return {
    ...geo.attributes,
    draw(n){
      mesh.visible=n>0;
      geo.instanceCount=n;
      if(n) for(const name in attributes) geo.attributes[name].needsUpdate=true;
    }
  };
}

export function createNova(scene){
  const noise=new T.Data3DTexture(Uint8Array.from({length:32**3*4},()=>Math.random()*256),32,32,32);
  noise.magFilter=noise.minFilter=T.LinearFilter;
  noise.wrapS=noise.wrapT=noise.wrapR=T.RepeatWrapping;
  noise.needsUpdate=true;
  const shared={uniforms:{field:{value:noise}},depthWrite:false,transparent:true};
  const cloud=batch(scene,new T.PlaneGeometry(2,2),capacity*lobes,new T.ShaderMaterial({
    ...shared,vertexShader:cloudVertex,fragmentShader:cloudFragment,premultipliedAlpha:true
  }),{center:4,state:4});
  const wave=batch(scene,new T.RingGeometry(.75,1.14,96),capacity*2,new T.ShaderMaterial({
    ...shared,vertexShader:waveVertex,fragmentShader:waveFragment,side:T.DoubleSide,
    forceSinglePass:true,blending:T.AdditiveBlending
  }),{center:4,state:4,east:3,north:3});
  const pool=Array.from({length:capacity},()=>({
    origin:new T.Vector3(),velocity:new T.Vector3(),east:new T.Vector3(),north:new T.Vector3(),
    plume:Array.from({length:lobes},()=>new T.Vector3()),duration:0
  }));
  let cursor=0;
  const point=new T.Vector3(), axis=new T.Vector3(), pos=new T.Vector3();
  function reset(){
    for(const item of pool) item.duration=0;
    cloud.draw(0);
    wave.draw(0);
  }
  function burst(p,v,big=false,arc=false){
    const item=pool[cursor++%capacity];
    item.origin.copy(p);
    item.velocity.copy(v).multiplyScalar(.46);
    item.duration=big?2.08:1.19;
    item.size=big?2.68:1;
    item.arc=Number(arc);
    item.age=0;
    item.seed=Math.random();
    item.plume.forEach((plume,i)=>plume.randomDirection().multiplyScalar(i===0?0:5+Math.random()*13));
  }

  function update(dt,eye,camera){
    let clouds=0,waves=0;
    for(const item of pool){
      if(!item.duration) continue;
      if(item.age===0){
        axis.set(0,0,1);
        item.east.set(1,0,0).applyAxisAngle(axis,item.seed*1.3-.65);
        item.north.set(0,1,0).applyAxisAngle(axis,item.seed*1.3-.65)
          .applyAxisAngle(item.east,.87+.33*item.seed).applyQuaternion(camera.quaternion);
        item.east.applyQuaternion(camera.quaternion);
      }
      item.age+=dt;
      const t=item.age/item.duration;
      if(t>=1){item.duration=0;continue;}
      pos.subVectors(item.origin,eye).addScaledVector(item.velocity,item.age);
      const {seed,size,arc}=item;
      const scale=size*T.MathUtils.smoothstep(pos.length()/size,13,47);
      if(scale<.01) continue;
      for(let i=0;i<lobes;i++){
        // The flagship breaks up across the hull before the fires coalesce.
        const cascade=size>1 && i>=8;
        const delay=cascade?.077*(i-7):.019*(i%6);
        const age=(t-delay)/(1-delay);
        if(age<=0) continue;
        const drift=(cascade?.64:0)+(1-Math.exp(-age*5))*.78+age*.63;
        point.copy(pos).addScaledVector(item.plume[i],scale*drift);
        const radius=(i===0?13:5.4+1.4*(i%4))*scale*(.096+.9*(1-Math.exp(-age*10))+.47*age);
        cloud.center.setXYZW(clouds,point.x,point.y,point.z,radius);
        cloud.state.setXYZW(clouds++,age,seed+.073*i,arc,i===0?.218:.032*(i%4)-.051);
      }
      const rings=arc||size>1?2:1;
      for(let i=0;i<rings;i++){
        const age=(t-.094*i)/.62;
        if(age<0||age>=1) continue;
        const radius=scale*(5+(arc?55:42)*(1-(1-age)**2));
        wave.center.setXYZW(waves,pos.x,pos.y,pos.z,radius);
        wave.state.setXYZW(waves,age,seed,arc,i===0?.82+.48*arc:.54);
        wave.east.setXYZ(waves,item.east.x,item.east.y,item.east.z);
        wave.north.setXYZ(waves,item.north.x,item.north.y,item.north.z);
        waves++;
      }
    }
    cloud.draw(clouds);
    wave.draw(waves);
  }
  return {burst,update,reset};
}
