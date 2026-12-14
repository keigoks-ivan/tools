import * as T from 'three';

// Curved wakes, streaks and the falling shafts share one draw call. Use the
// instance transform as a local sweep plane, or as the endpoints of a line.
export function strokes(root,small){
  const max=small?56:104;
  const geometry=new T.PlaneGeometry(1,1,small?28:52,1);
  const params=new T.InstancedBufferAttribute(new Float32Array(max*4),4).setUsage(T.DynamicDrawUsage);
  geometry.setAttribute('brush',params);
  const mat=new T.ShaderMaterial({
    transparent:true,blending:T.AdditiveBlending,depthWrite:false,side:T.DoubleSide,
    vertexShader:`
      attribute vec4 brush;
      varying vec3 coord,tint;
      varying float fade;
      void main(){
        float age=brush.x,u=uv.x,v=uv.y*2.-1.;
        vec3 p=vec3(0.);
        float taper=sin(3.14159*u);
        float width=brush.y*(.085+.915*taper)*(.95-.53*age);
        float sweep=brush.z;
        if(sweep!=0.){
          float a=(u-.5)*sweep+(age-.32)*sign(sweep)*1.35;
          float r=(.76+.36*sqrt(age))*(1.+.057*sin(3.14*u))+.65*v*width;
          p=vec3(cos(a)*r,width*v*.78+.09*sin(6.28*u),sin(a)*r);
          gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(p,1.);
        }else{
          vec4 s=modelViewMatrix*vec4(instanceMatrix[3].xyz,1.);
          vec4 d=modelViewMatrix*vec4(instanceMatrix[0].xyz,0.);
          float t=u*.61+age*.62-.18;
          if(brush.w<0.)t=u;
          vec4 eye=s+d*t;
          eye.xy+=normalize(vec2(d.y,-d.x)+vec2(.0001))*width*v;
          gl_Position=projectionMatrix*eye;
        }
        coord=vec3(u,v,age);
        tint=instanceColor;
        fade=abs(brush.w)*(1.-smoothstep(.06,1.,age))*smoothstep(.0,.12,taper);
      }`,
    fragmentShader:`
      varying vec3 coord,tint;
      varying float fade;
      void main(){
        float x=coord.x,y=coord.y,t=coord.z;
        float curl=.024*sin(x*19.-t*7.)+.012*sin(x*37.+t*14.);
        float d=abs(y-curl);
        float edge=exp(-d*19.);
        float grain=.76+.24*cos(y*82.+sin(21.*x)-18.*t);
        float tail=exp(-abs(y+.42+.22*sin(x*5.1+t*2.))*54.);
        vec3 glow=tint*grain*(.49*pow(max(0.,1.-d),2.)+.54*exp(-5.*d));
        vec3 light=glow+edge*(vec3(1.,.88,.62)+tint*.55)+tail*vec3(.93,.62,.26);
        gl_FragColor=vec4(light,fade);
      }`
  });
  mat.forceSinglePass=true;
  const batch=new T.InstancedMesh(geometry,mat,max);
  batch.frustumCulled=false;batch.renderOrder=5;
  batch.instanceMatrix.setUsage(T.DynamicDrawUsage);
  root.add(batch);
  const pool=Array.from({length:max},()=>({matrix:new T.Matrix4(),color:new T.Color(),life:0}));
  const pose=new T.Object3D();
  let cursor=0;
  function prepare(color,width,sweep,life,power,delay){
    const item=pool[cursor++%max];
    item.color.setHex(color,T.LinearSRGBColorSpace);
    item.time=-delay;item.life=life;item.sweep=sweep;item.width=width;item.power=power;
    return item.matrix;
  }
  function cut(x,y,z,facing,tilt,r,sweep,color,width=.22,life=.36,power=1,delay=0){
    pose.position.set(x,y,z);
    pose.rotation.set(tilt,-facing,0,'YXZ');
    pose.scale.setScalar(r);pose.updateMatrix();
    prepare(color,width,sweep,life,power,delay).copy(pose.matrix);
  }
  function line(x,y,z,dx,dy,dz,color,width,life,power=1,delay=0){
    prepare(color,width,0,life,power,delay).set(dx,0,0,x,dy,1,0,y,dz,0,1,z,0,0,0,1);
  }
  function update(dt){
    let n=0;
    for(const item of pool){
      if(!item.life)continue;
      item.time+=dt;
      if(item.time>=item.life){item.life=0;continue}
      if(item.time<0)continue;
      params.setXYZW(n,item.time/item.life,item.width,item.sweep,item.power);
      batch.setMatrixAt(n,item.matrix);batch.setColorAt(n++,item.color);
    }
    batch.visible=!!n;
    batch.count=n;
    if(n)params.needsUpdate=batch.instanceMatrix.needsUpdate=batch.instanceColor.needsUpdate=true;
  }
  function clear(){
    for(const item of pool)item.life=0;
    batch.visible=false;
  }
  clear();
  return {cut,line,update,clear};
}
