import * as THREE from 'three';

// Static waterfront colour and height, sampled along the reflected view ray.
// The water can reflect the actual jetties without a second scene render.
export function tidalWater(mesh){
  const width=128,height=256,x0=216,z0=-512,dx=2.5,dz=4;
  const data=new Uint8Array(width*height*4),map=new THREE.DataTexture(data,width,height);
  map.magFilter=map.minFilter=THREE.LinearFilter;map.needsUpdate=true;
  function footprint(x,z,w,d,h,tint){
    const left=Math.max(0,Math.floor((x-w/2-x0)/dx)),right=Math.min(width,Math.ceil((x+w/2-x0)/dx));
    const back=Math.max(0,Math.floor((z-d/2-z0)/dz)),front=Math.min(height,Math.ceil((z+d/2-z0)/dz));
    const level=Math.min(255,Math.round(h*8));
    for(let j=back;j<front;j++)for(let i=left;i<right;i++){
      const k=(j*width+i)*4;
      if(data[k+3]>level)continue;
      data[k]=tint>>16;data[k+1]=(tint>>8)&255;data[k+2]=tint&255;data[k+3]=level;
    }
  }
  const time={value:0},vessels={value:[new THREE.Vector4(),new THREE.Vector4()]};
  const rippleMap=typeof document==='undefined'?null:new THREE.TextureLoader(new THREE.LoadingManager()).load(new URL('./strait-ripples.webp',import.meta.url).href);
  if(rippleMap)rippleMap.wrapS=rippleMap.wrapT=THREE.RepeatWrapping;
  const material=mesh.material;
  material.normalMap=null;material.roughness=.24;material.metalness=.30;
  material.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,{tideTime:time,rippleMap:{value:rippleMap},waterfront:{value:map},ferryPose:vessels});
    shader.vertexShader='varying vec3 tidePos;\n'+shader.vertexShader.replace('#include <worldpos_vertex>','#include <worldpos_vertex>\ntidePos=(modelMatrix*vec4(transformed,1.)).xyz;');
    shader.fragmentShader='varying vec3 tidePos; uniform float tideTime; uniform sampler2D waterfront,rippleMap; uniform vec4 ferryPose[2];\n'+shader.fragmentShader;
    shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec2 sea=tidePos.xz;
      vec2 wind=texture2D(rippleMap,sea*.041+tideTime*vec2(.011,-.007)).rg*2.-1.;
      vec2 chop=texture2D(rippleMap,vec2(sea.y,-sea.x)*.173+tideTime*vec2(-.022,.013)+.024*wind).gr*2.-1.;
      float swell=wind.x,crosswave=chop.y;
      float detail=1.-smoothstep(140.,450.,distance(tidePos,cameraPosition));
      vec2 slope=.20*wind+(.08+.10*detail)*chop;
      vec3 reflected=reflect(normalize(tidePos-cameraPosition),normalize(vec3(slope.x,1.,slope.y)));
      vec2 ray=reflected.xz/max(reflected.y,.10);
      float shoal=1.-smoothstep(0.,110.,sea.x-339.+swell*1.2);
      diffuseColor.rgb=mix(vec3(.075,.196,.204),vec3(.135,.224,.188),shoal);
      diffuseColor.rgb*=.91+.07*swell+.045*crosswave;
      for(int j=0;j<3;j++){
        float level=2.+float(j)*3.2;
        vec2 uv=(sea+ray*level-vec2(216.,-512.))/vec2(320.,1024.);
        vec4 coast=texture2D(waterfront,uv);
        float inMap=step(0.,min(uv.x,uv.y))*step(max(uv.x,uv.y),1.);
        float coverage=smoothstep(level-.9,level+.7,coast.a*31.875)*inMap;
        diffuseColor.rgb=mix(diffuseColor.rgb,pow(coast.rgb,vec3(2.2))*.68,coverage*.45);
      }
      float foam=0.;
      for(int j=0;j<2;j++){
        vec4 boat=ferryPose[j];
        vec2 delta=sea-boat.xy,along=vec2(-sin(boat.z),-cos(boat.z));
        float rear=-dot(delta,along),across=abs(dot(delta,vec2(-along.y,along.x)));
        float path=max(0.,rear-11.);
        float wake=(1.-smoothstep(.3,2.1,abs(across-(4.+path*.22)+swell*.6)));
        foam=max(foam,wake*smoothstep(11.,18.,rear)*(1.-smoothstep(22.,68.,rear))*boat.w);
      }
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.44,.54,.48),foam*(.52+.20*crosswave));
    `).replace('#include <normal_fragment_maps>','#include <normal_fragment_maps>\nnormal=normalize(normal+mat3(viewMatrix)*vec3(slope.x,0.,slope.y));');
  };
  mesh.onBeforeRender=()=>{time.value=(performance.now()*.001)%4096;};
  material.addEventListener('dispose',()=>{map.dispose();rippleMap?.dispose();});
  return {footprint,vessel(i,pose,moving){vessels.value[i].set(pose.position.x,pose.position.z,pose.rotation.y,moving?1:0);}};
}
