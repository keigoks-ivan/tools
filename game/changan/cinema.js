import * as T from 'three';

// Post-process in linear light. The focus plane is animated in the prologue;
// gameplay keeps the entire street in focus.
export function cinema(renderer,small) {
  const type=renderer.extensions.has('EXT_color_buffer_float')?T.HalfFloatType:T.UnsignedByteType;
  const output=new T.WebGLRenderTarget(4,4,{type,samples:small?0:2,
    depthTexture:new T.DepthTexture(4,4,T.UnsignedIntType)});
  const post=new T.Scene(),screen=new T.OrthographicCamera(-1,1,1,-1,0,1);
  const uniforms={
    image:{value:output.texture},depth:{value:output.depthTexture},pixel:{value:new T.Vector2()},
    lens:{value:new T.Vector4()},fade:{value:0},flash:{value:0},elapsed:{value:0},
  };
  const finish=new T.ShaderMaterial({uniforms,depthTest:false,depthWrite:false,
    vertexShader:`varying vec2 st;
      void main(){st=uv;gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader:`varying vec2 st;
    uniform sampler2D image,depth;
    uniform vec2 pixel;
    uniform vec4 lens;
    uniform float fade,flash,elapsed;
    float distanceAt(vec2 p){
      return lens.x*lens.y / (lens.y-texture2D(depth,p).r*(lens.y-lens.x));
    }
    void main(){
      float z=distanceAt(st);
      float coc=min(1.,abs(z-lens.z)/max(.05,z))*lens.w;
      vec3 col=texture2D(image,st).rgb;
      vec3 haze=vec3(0.);
      float shade=0.;
      vec2 stepVec=vec2(.83,.55);
      float r=clamp(60./max(.01,z),3.,22.);
      float grain=fract(sin(dot(gl_FragCoord.xy,vec2(41.3,76.1))+elapsed)*3987.);
      const int N=${small?'6':'12'};
      for(int i=0;i<N;i++){
        stepVec=mat2(-.7374,.6755,-.6755,-.7374)*stepVec;
        float k=sqrt((float(i)+.55)/float(N));
        vec2 d=stepVec*pixel*k;
        if(coc>.3) col+=texture2D(image,st+d*coc).rgb;
        vec3 sampleColor=texture2D(image,st+d*14.).rgb;
        haze+=max(vec3(0.),sampleColor-.7);
        float diff=z-distanceAt(st+d*r);
        shade+=smoothstep(.012,.15,diff)*(1.-smoothstep(.2,.94,diff));
      }
      if(coc>.3)col/=float(N+1);
      col+=haze*(.11/float(N));
      col*=1.-.59*shade/float(N);
      float lum=dot(col,vec3(.299,.587,.114));
      col=mix(vec3(lum),col,.88);
      col+=vec3(.006,.011,.015)*(1.-smoothstep(.0,.28,lum));
      col*=1.-.32*dot(st-.5,st-.5);
      col=mix(col,vec3(2.35,1.57,.89),flash);
      gl_FragColor=vec4(col,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      gl_FragColor.rgb=(gl_FragColor.rgb+(grain-.5)*.013)*(1.-fade);
    }`});
  post.add(new T.Mesh(new T.PlaneGeometry(2,2),finish));
  const dim=new T.Vector2();
  return (scene,camera,t,focus=0,blur=0,fade=0,flash=0)=>{
    renderer.getDrawingBufferSize(dim);
    output.setSize(dim.x,dim.y);
    uniforms.pixel.value.set(1/dim.x,1/dim.y);
    uniforms.lens.value.set(camera.near,camera.far,focus,blur*dim.y/900);
    uniforms.elapsed.value=t;uniforms.fade.value=fade;uniforms.flash.value=flash;
    renderer.setRenderTarget(output);renderer.render(scene,camera);
    renderer.setRenderTarget(null);renderer.render(post,screen);
  };
}

const {lerp,smoothstep}=T.MathUtils;
export function prologue({studio,camera,scene,draw,light,hero}){
  const p=hero.root.position,look=new T.Vector3(),a=new T.Vector3(),b=new T.Vector3();
  return t=>{
    let caption='',place='',date='',blur=0,fade=0;
    const flash=Math.exp(-(((t-8.48)/.23)**2));
    if(t<8.5){
      const cam=studio.camera;
      cam.aspect=innerWidth/innerHeight;
      studio.frame(t);
      cam.updateProjectionMatrix();
      draw(studio.scene,cam,t,cam.userData.focus,14,1-smoothstep(t,0,1),flash);
      if(t>.85&&t<4.05){place='西安　文物修復室';date='當代　深夜';}
      if(t>4.15&&t<7.8)caption='鏡背這一筆，是我昨天才補上的。';
      return {caption,place,date};
    }
    function shot(start,end,from,to,target,last,fov,fovEnd){
      const k=(t-start)/(end-start),s=lerp(k,smoothstep(k,0,1),.36);
      camera.position.lerpVectors(a.fromArray(from),b.fromArray(to),s);
      look.lerpVectors(a.fromArray(target),b.fromArray(last),s);
      camera.fov=lerp(fov,fovEnd,s);
    }
    hero.root.rotation.y=Math.PI+.28*smoothstep(t,17.6,19)-.46*smoothstep(t,19.5,21.6)+.18*smoothstep(t,22.1,24);
    hero.update(t,0,t>=17.6&&t<22.1?'look':'idle',(t-17.6)/4.5);
    camera.clearViewOffset();
    if(t<12.4){
      shot(8.5,12.4,[-2.95,.125,15.6],[-2.3,.77,10.2],[-3.07,0,14.55],[-3,1.2,3],44,53);
      blur=11-9*smoothstep(t,10.5,12.4);if(t>9.6)caption='這是……開市的鼓聲？';
    }else if(t<17.6){
      shot(12.4,17.6,[16,9.7,28],[4.6,13.8,12],[-6,6.65,4],[-13,7.4,-18],50,55);
      if(t>13.1&&t<17.22){place='京兆府　長安西市';date='大唐　天寶元年　初秋';}
    }else if(t<22.1){
      shot(17.6,22.1,[p.x-1.45,1.32,p.z-1.73],[p.x+.37,1.66,p.z-1.05],
        [p.x,1.445,p.z],[p.x,1.634,p.z],34,30);
      blur=11;
      if(t>18.3&&t<21.7)caption='餅還冒著熱氣。人呢？';
    }else{
      shot(22.1,26,[p.x+1.25,1.69,p.z+1.38],[p.x-.35,2.35,p.z+3.84],
        [p.x-.25,1.51,p.z],[p.x,1.32,p.z],40,53);
      blur=6*(1-smoothstep(t,22.1,25.9));
      if(t>22.8&&t<25.5){place='第一章　空市';date='沈硯　・　銅鏡的另一面';}
    }
    if(camera.aspect<1.22){
      camera.fov+=Math.min(27,21*(1.22-camera.aspect));
      if(t>17.6)camera.position.lerp(look,-.16);
    }
    camera.lookAt(look);camera.updateProjectionMatrix();
    light(p,t);
    draw(scene,camera,t,camera.position.distanceTo(look),blur,fade,flash);
    return {caption,place,date};
  };
}
