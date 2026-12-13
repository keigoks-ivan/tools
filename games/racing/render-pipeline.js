import * as THREE from 'three';

const vertexShader = `varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}`;
// Half-resolution, depth-aware ambient occlusion. No additional world draw or
// normal buffer is required; low quality retains the direct rendering path.
const occlusionShader = `
  varying vec2 vUv; uniform sampler2D depthMap; uniform mat4 inverseProjection;
  uniform vec2 resolution; uniform float projectionScale; uniform vec3 viewUp; uniform mat4 viewToWorld; uniform float roadLevel;
  vec3 positionAt(vec2 uv){float d=texture2D(depthMap,uv).r;vec4 p=inverseProjection*vec4(uv*2.-1.,d*2.-1.,1.);return p.xyz/p.w;}
  void main(){
    float depth=texture2D(depthMap,vUv).r;
    if(depth>.99999){gl_FragColor=vec4(1.);return;}
    vec3 p=positionAt(vUv);
    // Large road planes use their authored contact shadows. Depth precision
    // over kilometres is insufficient for stable floor occlusion at .05m near.
    if(-p.z>25. && (viewToWorld*vec4(p,1.)).y<roadLevel+1.2){gl_FragColor=vec4(1.,1.,1.,clamp(-p.z/2500.,0.,1.));return;}
    vec2 px=1./resolution;
    vec3 dxA=positionAt(vUv+vec2(px.x,0.))-p,dxB=p-positionAt(vUv-vec2(px.x,0.));
    vec3 dyA=positionAt(vUv+vec2(0.,px.y))-p,dyB=p-positionAt(vUv-vec2(0.,px.y));
    vec3 n=cross(abs(dxA.z)<abs(dxB.z)?dxA:dxB,abs(dyA.z)<abs(dyB.z)?dyA:dyB); n/=max(length(n),.00000001);
    if(dot(n,-p)<0.)n=-n;
    if(-p.z>25. && abs(dot(n,viewUp))>.65){gl_FragColor=vec4(1.,1.,1.,clamp(-p.z/2500.,0.,1.));return;}
    float radius=mix(.52,2.4,smoothstep(9.,30.,-p.z)), total=0., angle=6.2831853*fract(dot(floor(vUv*resolution),vec2(.06711,.005837)));
    vec2 screenRadius=vec2(projectionScale/resolution.x,projectionScale/resolution.y)*radius/max(2.,-p.z);
    screenRadius=min(screenRadius,vec2(.055));
    for(int i=0;i<12;i++){
      float t=(float(i)+.5)/12.,a=angle+float(i)*2.399963;
      vec2 uv=vUv+vec2(cos(a),sin(a))*screenRadius*sqrt(t);
      if(uv.x<0.||uv.x>1.||uv.y<0.||uv.y>1.)continue;
      vec3 delta=positionAt(uv)-p;float distanceToPoint=length(delta);
      float facing=max(0.,dot(n,delta/max(distanceToPoint,.001))-.12);
      total+=facing*(1.-smoothstep(.1,radius,distanceToPoint));
    }
    float ao=clamp(1.-total*.18*(1.-smoothstep(60.,140.,-p.z)),.72,1.);
    gl_FragColor=vec4(ao,ao,ao,clamp(-p.z/2500.,0.,1.));
  }`;
const compositeShader = `
  varying vec2 vUv; uniform sampler2D colorMap; uniform sampler2D depthMap; uniform sampler2D aoMap;
  uniform vec2 texel; uniform vec2 aoTexel; uniform float useAO; uniform vec2 cameraRange;
  uniform mat4 sceneProjection, sceneInverse;
  uniform vec3 viewUp;
  uniform float focus, speed;
  float luma(vec3 c){return dot(c,vec3(.2126,.7152,.0722));}
  float metres(float d){return cameraRange.x*cameraRange.y/(cameraRange.y-d*(cameraRange.y-cameraRange.x));}
  // The opaque asphalt pass stores the water coverage in the unused alpha
  // channel. Ray march only those pixels. Misses retain the environment probe.
  vec3 wetReflection(vec3 base, float film, float depth, vec3 point, vec3 plane){
    vec3 incident=normalize(point);
    vec3 normal=dot(plane,viewUp)>.98 ? normalize(mix(viewUp,plane,.65)) : viewUp;
    vec3 ray=reflect(incident,normal);
    if(ray.z>-.12)return base;
    vec4 endPoint=sceneProjection*vec4(point+ray*65.,1.);
    vec2 delta=.5*endPoint.xy/endPoint.w+.5-vUv;
    float lo=0.,hi=0.;
    for(int i=1;i<=14;i++){
      float t=float(i)/14.;
      t=t*(.33+.67*t);
      vec2 uv=vUv+delta*t;
      if(any(lessThan(uv,vec2(0.)))||any(greaterThan(uv,vec2(1.))))return base;
      float d=metres(texture2D(depthMap,uv).r);
      if(d+.04<1./mix(1./depth,1./endPoint.w,t)){hi=t;break;}
      lo=t;
    }
    if(hi==0.)return base;
    for(int i=0;i<4;i++){
      float t=(lo+hi)*.5;
      float d=metres(texture2D(depthMap,vUv+delta*t).r);
      if(d<1./mix(1./depth,1./endPoint.w,t))hi=t;else lo=t;
    }
    vec2 uv=vUv+delta*hi;
    float hit=metres(texture2D(depthMap,uv).r);
    float gap=1./mix(1./depth,1./endPoint.w,hi)-hit;
    float confidence=(1.-smoothstep(.22,1.15,gap/max(1.,hit*.07)))*smoothstep(.01,.09,hi);
    float grain=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837))))-.5;
    vec2 blur=vec2(.0015,.011)*(1.2-film*.78);
    uv+=blur*grain;
    vec3 light=texture2D(colorMap,uv).rgb*.5+
      .25*(texture2D(colorMap,uv+blur).rgb+texture2D(colorMap,uv-blur).rgb);
    float fresnel=pow(1.-clamp(dot(-incident,normal),0.,1.),4.);
    return mix(base,min(light,vec3(2.)),film*confidence*(.32+.39*fresnel));
  }
  void main(){
    vec4 surface=texture2D(colorMap,vUv);
    vec3 center=surface.rgb;
    vec3 n=texture2D(colorMap,vUv+vec2(0.,texel.y)).rgb,s=texture2D(colorMap,vUv-vec2(0.,texel.y)).rgb;
    vec3 e=texture2D(colorMap,vUv+vec2(texel.x,0.)).rgb,w=texture2D(colorMap,vUv-vec2(texel.x,0.)).rgb;
    float low=min(luma(center),min(min(luma(n),luma(s)),min(luma(e),luma(w))));
    float high=max(luma(center),max(max(luma(n),luma(s)),max(luma(e),luma(w))));
    float edge=smoothstep(.04,.18,(high-low)/max(.15,high));
    vec3 color=mix(center,(center*4.+n+s+e+w)/8.,edge*.42);
    float depth=texture2D(depthMap,vUv).r,ao=1.;
    float distanceM=metres(depth),linearDepth=distanceM/2500.;
    vec4 viewPoint=sceneInverse*vec4(vUv*2.-1.,depth*2.-1.,1.);
    vec3 point=viewPoint.xyz/viewPoint.w;
    vec3 plane=normalize(cross(dFdx(point),dFdy(point)));
    if(useAO>.5 && surface.a<.985 && distanceM<48.){
      color=wetReflection(color,(1.-surface.a)*(1.-smoothstep(28.,48.,distanceM)),distanceM,point,plane);
    }
    if(useAO>.5 && depth<.99999){
      float weight=0.,sum=0.;
      for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++){
        vec4 sampleAO=texture2D(aoMap,vUv+vec2(float(x),float(y))*aoTexel);
        float valid=exp(-abs(sampleAO.a-linearDepth)*900.);
        sum+=sampleAO.r*valid;weight+=valid;
      }
      ao=weight>1e-5?sum/weight:1.;
    }
    color*=mix(1.,ao,.88);
    // Focus on the car in the garage. Prevent its outline bleeding into the
    // background by rejecting nearer depth samples. Driving has no defocus.
    if(focus>0. && distanceM>focus+2.4){
      float radius=smoothstep(focus+2.4,focus+18.,distanceM)*.0048;
      vec2 span=vec2(texel.x/texel.y,1.)*radius;
      vec3 sum=color;float weight=1.;
      for(int i=0;i<12;i++){
        float a=float(i)*2.39996;
        vec2 uv=vUv+span*vec2(cos(a),sin(a))*sqrt((float(i)+.5)/12.);
        float w=smoothstep(focus+1.5,focus+3.,metres(texture2D(depthMap,uv).r));
        sum+=min(texture2D(colorMap,uv).rgb,vec3(4.))*w;weight+=w;
      }
      color=sum/weight;
    }else if(speed>13.){
      vec2 r=vUv-vec2(.5,.56);
      float motion=smoothstep(13.,66.,speed)*smoothstep(.24,.62,length(r))*smoothstep(1.8,4.,distanceM);
      if(motion>.01){
        vec3 streak=vec3(0.);
        for(int i=1;i<=5;i++)streak+=texture2D(colorMap,vUv-r*motion*float(i)*.006).rgb;
        color=mix(color,streak*.2,motion*.75);
      }
    }
    float luminance=luma(color);
    color=mix(vec3(luminance),color,1.085);
    color=mix(color,vec3(.52,.65,.78),.18*smoothstep(32.,280.,distanceM)*(1.-step(.99999,depth)));
    // Gentle warm highlights, cooler shadow fill and optical edge falloff.
    color*=mix(vec3(.92,1.01,1.08),vec3(1.065,1.015,.955),smoothstep(.09,.8,luminance));
    vec2 lens=(vUv-.5)*vec2(1.,.8);color*=1.-dot(lens,lens)*.44;
    color=max(vec3(0.),color);
    gl_FragColor=vec4(color,1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;

export function createRenderPipeline(renderer, { mobile = false } = {}) {
  const target = new THREE.WebGLRenderTarget(1,1,{type:THREE.HalfFloatType,depthBuffer:true});
  target.samples = Math.min(mobile ? 2 : 4, renderer.capabilities.maxSamples);
  target.depthTexture = new THREE.DepthTexture(1,1,THREE.UnsignedIntType);
  target.depthTexture.minFilter=target.depthTexture.magFilter=THREE.NearestFilter;
  const aoTarget=new THREE.WebGLRenderTarget(1,1,{depthBuffer:false,type:THREE.HalfFloatType});
  const scene=new THREE.Scene(),camera=new THREE.OrthographicCamera(-1,1,1,-1,0,1),geometry=new THREE.PlaneGeometry(2,2);
  const aoMaterial=new THREE.ShaderMaterial({uniforms:{depthMap:{value:target.depthTexture},inverseProjection:{value:new THREE.Matrix4()},resolution:{value:new THREE.Vector2(1,1)},projectionScale:{value:1},viewUp:{value:new THREE.Vector3(0,1,0)},viewToWorld:{value:new THREE.Matrix4()},roadLevel:{value:0}},vertexShader,fragmentShader:occlusionShader,depthTest:false,depthWrite:false,toneMapped:false});
  const finalMaterial=new THREE.ShaderMaterial({uniforms:{
    colorMap:{value:target.texture},depthMap:{value:target.depthTexture},aoMap:{value:aoTarget.texture},
    texel:{value:new THREE.Vector2(1,1)},aoTexel:{value:new THREE.Vector2(1,1)},useAO:{value:0},cameraRange:{value:new THREE.Vector2(.05,4200)},
    sceneProjection:{value:new THREE.Matrix4()},sceneInverse:aoMaterial.uniforms.inverseProjection,viewUp:aoMaterial.uniforms.viewUp,
    focus:{value:0},speed:{value:0},
  },vertexShader,fragmentShader:compositeShader,depthTest:false,depthWrite:false});
  const quad=new THREE.Mesh(geometry,finalMaterial);quad.frustumCulled=false;scene.add(quad);
  let quality=mobile?'medium':'high',width=1,height=1,disposed=false;
  function resize(w,h){
    width=Math.max(1,Math.floor(w));height=Math.max(1,Math.floor(h));target.setSize(width,height);
    const aoWidth=Math.max(1,Math.ceil(width/2)),aoHeight=Math.max(1,Math.ceil(height/2));aoTarget.setSize(aoWidth,aoHeight);
    aoMaterial.uniforms.resolution.value.set(width,height);finalMaterial.uniforms.texel.value.set(1/width,1/height);finalMaterial.uniforms.aoTexel.value.set(1/aoWidth,1/aoHeight);
  }
  return {
    resize,
    setQuality(level){quality=level;finalMaterial.uniforms.useAO.value=level==='high'&&!mobile?1:0;},
    render(world,camera3d,roadLevel=0,focus=0,speed=0){
      if(disposed)return;
      if(quality==='low'){renderer.render(world,camera3d);return;}
      finalMaterial.uniforms.cameraRange.value.set(camera3d.near,camera3d.far);
      finalMaterial.uniforms.focus.value=focus;
      finalMaterial.uniforms.speed.value=speed;
      finalMaterial.uniforms.sceneProjection.value.copy(camera3d.projectionMatrix);
      finalMaterial.uniforms.sceneInverse.value.copy(camera3d.projectionMatrixInverse);
      const previous=renderer.getRenderTarget();renderer.setRenderTarget(target);renderer.render(world,camera3d);
      if(finalMaterial.uniforms.useAO.value){
        aoMaterial.uniforms.viewToWorld.value.copy(camera3d.matrixWorld);
        aoMaterial.uniforms.roadLevel.value=roadLevel;
        aoMaterial.uniforms.viewUp.value.set(0,1,0).transformDirection(camera3d.matrixWorldInverse);
        aoMaterial.uniforms.projectionScale.value=camera3d.projectionMatrix.elements[5]*height*.5;
        quad.material=aoMaterial;renderer.setRenderTarget(aoTarget);renderer.render(scene,camera);
      }
      quad.material=finalMaterial;renderer.setRenderTarget(previous);renderer.render(scene,camera);
    },
    dispose(){if(disposed)return;disposed=true;target.dispose();aoTarget.dispose();target.depthTexture.dispose();geometry.dispose();aoMaterial.dispose();finalMaterial.dispose();},
  };
}
