import * as T from 'three';
import { breeze } from './forge.js';

// Fire with a shape: tongues that lick upward, hot at the root and torn at the tip.
// Every blaze is a handful of upright cards that turn to the lens.
export function createFlames(scene,{size=96}={}){
  const g=new T.InstancedBufferGeometry(),q=new T.PlaneGeometry(1,1,1,6).translate(0,.5,0);g.index=q.index;g.attributes.position=q.attributes.position;g.attributes.uv=q.attributes.uv;
  const spot=new T.InstancedBufferAttribute(new Float32Array(size*4),4).setUsage(T.DynamicDrawUsage),kind=new T.InstancedBufferAttribute(new Float32Array(size*2),2).setUsage(T.DynamicDrawUsage);g.setAttribute('spot',spot);g.setAttribute('kind',kind);g.instanceCount=0;
  const m=new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.OneMinusSrcAlphaFactor,uniforms:{t:breeze},
    vertexShader:`attribute vec4 spot;attribute vec2 kind;varying vec2 w;varying float s;uniform float t;
      void main(){w=uv;s=kind.x;vec3 r=normalize(vec3(viewMatrix[0][0],0.,viewMatrix[2][0]));float bow=uv.y*uv.y;
        vec3 p=spot.xyz+r*(position.x*spot.w*kind.y+bow*spot.w*.16*sin(t*1.7+s))+vec3(.28*bow*spot.w,position.y*spot.w*1.55,0.);gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
    fragmentShader:`varying vec2 w;varying float s;uniform float t;
      float h(vec2 p){vec3 q=fract(p.xyx*vec3(.1031,.103,.0973));q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
      float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
      float fb(vec2 p){return .55*n(p)+.29*n(p*2.1+7.)+.16*n(p*4.3+3.);}
      void main(){float y=w.y,x=(w.x-.5)*2.,rim=1.-smoothstep(.72,1.,abs(x));vec2 q=vec2(x*1.7+s*3.1,y*2.1-t*1.55-s);
        float warp=fb(q*1.1+vec2(0.,t*.2))-.5;x+=warp*(.25+1.1*y);
        float tongues=fb(vec2(x*2.6+s,y*1.3-t*1.9)),body=1.-pow(abs(x),1.6)*(.95+1.5*y),a=body*1.25-y*(.75+1.35*(1.-tongues))-.42*(1.-tongues);
        a*=smoothstep(-.10,.05,y+.10*warp-.05*abs(x));float f=smoothstep(.0,.40,a),core=smoothstep(.42,1.15,a+.10*(1.-y)+.35*warp);
        vec3 c=mix(vec3(.30,.018,.002),vec3(.86,.165,.012),smoothstep(.03,.50,a));c=mix(c,vec3(1.15,.50,.075),core);
        f*=rim*smoothstep(0.,.075,y)*(1.-smoothstep(.8,1.,y));
        gl_FragColor=vec4(c*f,f*.78);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`});
  const mesh=new T.Mesh(g,m);mesh.frustumCulled=false;mesh.renderOrder=4;scene.add(mesh);let n=0;
  const put=(x,y,z,tall,seed,wide)=>{if(n>=size)return;spot.setXYZW(n,x,y,z,tall);kind.setXY(n++,seed,wide)};
  return {update(list,height=()=>0){n=0;
    for(const f of list){const r=f.r||1.5,k=f.s<.6?3:Math.max(4,Math.min(9,Math.round(r*3))),grow=Math.min(1,f.t===undefined?1:.3+f.t*1.2);
      for(let i=0;i<k;i++){const a=i*2.4+f.x,d=i?r*(.22+.55*((i*.37)%1)):0,x=f.x+Math.sin(a)*d,z=f.z+Math.cos(a)*d*.6;put(x,(f.y??height(x,z))-.05,z,(i?.75+.5*((i*.61+f.x*.13)%1+1)%1:1.25)*(.8+r*.33)*grow*(f.s||1),(f.x*1.3+f.z*.7+i*1.9)%17,1.25)}}
    g.instanceCount=n;mesh.visible=n>0;spot.needsUpdate=kind.needsUpdate=true}};
}
