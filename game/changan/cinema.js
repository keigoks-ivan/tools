import * as T from 'three';
import { portraits } from './portrait.js';

// Post-process in linear light. The focus plane is animated in the prologue;
// gameplay keeps the entire street in focus.
export function cinema(renderer,small) {
  const type=renderer.extensions.has('EXT_color_buffer_float')?T.HalfFloatType:T.UnsignedByteType;
  const output=new T.WebGLRenderTarget(4,4,{type,samples:small?0:2,
    depthTexture:new T.DepthTexture(4,4,T.UnsignedIntType)});
  const post=new T.Scene(),screen=new T.OrthographicCamera(-1,1,1,-1,0,1);
  const uniforms={
    image:{value:output.texture},depth:{value:output.depthTexture},pixel:{value:new T.Vector2()},
    projection:{value:1},lens:{value:new T.Vector4()},fade:{value:0},flash:{value:0},elapsed:{value:0},
  };
  const finish=new T.ShaderMaterial({uniforms,depthTest:false,depthWrite:false,
    vertexShader:`varying vec2 st;
      void main(){st=uv;gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader:`varying vec2 st;
    uniform sampler2D image,depth;
    uniform vec2 pixel;
    uniform vec4 lens;
    uniform float fade,flash,elapsed,projection;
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
      // Work in eye-space metres so the contact shading follows the focal length.
      float metresPerPixel=z*pixel.y*projection;
      float r=clamp(.29/max(.0001,metresPerPixel),4.,33.);
      float tilt=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))))*6.283;
      stepVec=vec2(cos(tilt),sin(tilt));
      float grain=fract(sin(dot(gl_FragCoord.xy,vec2(41.3,76.1))+elapsed)*3987.);
      const int N=${small?'6':'12'};
      for(int i=0;i<N;i++){
        stepVec=mat2(-.7374,.6755,-.6755,-.7374)*stepVec;
        float k=sqrt((float(i)+.55)/float(N));
        vec2 d=stepVec*pixel*k;
        if(coc>.3) col+=texture2D(image,st+d*coc).rgb;
        vec3 sampleColor=texture2D(image,st+d*14.).rgb;
        haze+=max(vec3(0.),sampleColor-.7);
        float sep=k*r*metresPerPixel;
        float forward=z-distanceAt(st+d*r);
        float back=z-distanceAt(st-d*r);
        // Sloped roads give opposite angles. A corner occludes in both directions.
        vec2 cuts=vec2(forward,back)-.036*sep;
        vec2 slope=cuts*inversesqrt(cuts*cuts+vec2(sep*sep+.000001));
        float cavity=max(0.,slope.x+slope.y-.052);
        float limit=max(abs(forward),abs(back));
        shade+=cavity*(1.-smoothstep(.55,1.64,limit));
      }
      if(coc>.3)col/=float(N+1);
      // A bounded contrast mask keeps silk threads and roof tiles legible.
      if(coc<.3){
        vec2 offset=pixel*1.12;
        vec3 nearMean=.25*(texture2D(image,st+offset).rgb+texture2D(image,st-offset).rgb+
          texture2D(image,st+vec2(-offset.x,offset.y)).rgb+texture2D(image,st+vec2(offset.x,-offset.y)).rgb);
        col+=clamp(.29*(col-nearMean),-.12*col,.11*col);
      }
      shade*=1.-smoothstep(27.,64.,z);
      col*=1.-min(vec3(.52),vec3(.88,.99,1.10)*shade/float(N));
      col+=haze*(.118/float(N));
      float lum=dot(col,vec3(.299,.587,.114));
      float direct=smoothstep(.046,.82,lum);
      col=mix(vec3(lum),col,.926);
      col*=mix(vec3(.969,1.008,1.067),vec3(1.064,1.021,.969),direct);
      col+=vec3(.003,.006,.009)*(1.-smoothstep(.0,.29,lum));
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
    uniforms.projection.value=2/camera.projectionMatrix.elements[5];
    uniforms.lens.value.set(camera.near,camera.far,focus,blur*dim.y/900);
    uniforms.elapsed.value=t;uniforms.fade.value=fade;uniforms.flash.value=flash;
    renderer.setRenderTarget(output);renderer.render(scene,camera);
    renderer.setRenderTarget(null);renderer.render(post,screen);
  };
}

const {lerp,smoothstep}=T.MathUtils;
export const prologueSeconds=39.5;
export const entryYaw=aspect=>aspect<1.12?-.42:-.09;
export const eyeFov=aspect=>67+16*clamp01((1.35-aspect)/.85);
const clamp01=x=>Math.max(0,Math.min(1,x));

// The interaction point leaves room for the player. The camera focuses on
// the actual objects on the counter, in the water and above the ridge.
export const encounters=[
  {anchor:[-8.81,1.29,24.55],from:[-8.04,1.81,24.29],to:[-8.32,1.68,24.58],caption:'這個「硯」字，怎麼也多了一點？',sound:'paper'},
  {anchor:[20.9,.44,-29.04],from:[20.66,1.92,-28.14],to:[21.09,1.53,-28.61],caption:'我沒動。水裡的我卻動了。',sound:'drop'},
  {anchor:[-25.18,6.02,-13.8],from:[-24.52,6.38,-12.45],to:[-24.98,6.15,-12.87],caption:'風停了。誰還在拉這根繩子？',sound:'chime'},
  {anchor:[0,3.05,-52],from:[-1.6,1.65,-41],to:[.1,1.4,-45],caption:'這扇門……我記得。',sound:'gate'}
];
export const encounterSeconds=2.85;

export async function prologue({studio,camera,scene,draw,light,hero}){
  const portrait=await portraits().catch(()=>null);
  const p=hero.root.position,look=new T.Vector3(),a=new T.Vector3(),b=new T.Vector3();
  function shot(t,start,end,from,to,target,last,fov,fovEnd){
    const k=clamp01((t-start)/(end-start)),s=lerp(k,smoothstep(k,0,1),.43);
    camera.position.lerpVectors(a.fromArray(from),b.fromArray(to),s);
    look.lerpVectors(a.fromArray(target),b.fromArray(last),s);
    camera.fov=lerp(fov,fovEnd,s);
    if(camera.aspect<1.22){
      camera.fov+=Math.min(27,23*(1.22-camera.aspect));
      camera.position.lerp(look,-.13);
    }
    camera.lookAt(look);
  }
  return (t,encounter=-1)=>{
    if(encounter>=0){
      const {anchor,from,to,caption}=encounters[encounter];
      hero.root.visible=false;
      const widePaper=encounter===0&&camera.aspect<.8;
      shot(t,0,encounterSeconds,from,to,widePaper?[-8.81,1.29,24.4]:anchor,anchor,widePaper?55:43,33);
      camera.updateProjectionMatrix();
      light(p,t);
      draw(scene,camera,t,camera.position.distanceTo(look),7,.33*(1-smoothstep(t,0,.26)));
      return {place:'',date:'',caption:t>.23?caption:''};
    }
    let caption='',place='',date='',blur=0;
    const flash=Math.exp(-(((t-15)/.31)**2));
    if(t<15){
      const cam=studio.camera;
      cam.aspect=innerWidth/innerHeight;
      studio.frame(t);
      cam.updateProjectionMatrix();
      draw(studio.scene,cam,t,cam.userData.focus,10,1-smoothstep(t,0,1.3),flash);
      if(t>.8&&t<4.1){place='西安　文物修復室';date='當代　深夜';}
      if(t>4.95&&t<8.35)caption='爸這段話……我一直沒聽完。';
      if(t>8.9&&t<12.55)caption='鏡背這一筆，是我昨天才補上的。';
      return {caption,place,date};
    }

    camera.clearViewOffset();
    hero.root.visible=t>=19.2&&t<24.7;
    if(hero.root.visible)hero.update(t,0,'idle');
    let closeUp;
    if(t<19.2){
      shot(t,15,19.2,[p.x,.18,p.z],[p.x,1.58,p.z],[-3.6,.02,28.4],[-2,1.55,8],47,62);
      blur=13*(1-smoothstep(t,16,18.9));
      if(t>16.5&&t<19.1)caption='這是……開市的鼓聲？';
    }else if(t<24.7){
      shot(t,19.2,24.7,[17,8.7,32],[4.6,14.4,15],[-6,4.85,6],[-13,6,-18],49,55);
      if(t>19.85&&t<24.25){place='京兆府　長安西市';date='大唐　天寶元年　初秋';}
    }else if(t<29.2){
      if(portrait)closeUp=portrait(scene,camera,p,t,false);
      else shot(t,24.7,29.2,[-1,1.6,28],[0,1.6,27],[6,1.3,21],[7,1.3,19],46,41);
      blur=11;
      if(t>25.2&&t<28.95)caption='餅還冒著熱氣。人呢？';
    }else if(t<34.2){
      if(t>=32.36&&portrait)closeUp=portrait(scene,camera,p,t,true);
      else shot(t,29.2,32.36,[-7.9,1.8,24.72],[-8.21,1.67,24.44],
        [-8.81,1.29,24.4],[-8.81,1.29,24.54],37,33);
      blur=closeUp?12:7;
      if(t>30.4&&t<34)caption='沈硯……誰在這裡寫了我的名字？';
    }else{
      // The last shot resolves to the very same eye point and lens as live play.
      const k=smoothstep(t,34.2,39.25),yaw=lerp(-.58,entryYaw(camera.aspect),k);
      camera.position.set(p.x,p.y+lerp(1.46,1.59,k),p.z);
      camera.rotation.set(-lerp(.09,.065,k),-yaw,0,'YXZ');
      camera.fov=lerp(52,eyeFov(camera.aspect),k);
      look.set(-8.81,1.29,24.4);blur=5*(1-k);
      if(t>34.55&&t<38.95){place='第一章　空市';date='沈硯　・　銅鏡的另一面';}
    }
    camera.updateProjectionMatrix();
    light(p,t);
    draw(scene,camera,t,camera.position.distanceTo(closeUp?closeUp.position:look),blur,0,flash);
    if(closeUp)scene.remove(closeUp);
    return {caption,place,date};
  };
}
