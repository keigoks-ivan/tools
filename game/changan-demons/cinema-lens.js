import * as T from 'three';

// Depth-aware focus pulls. Keep the live battle renderer out of this pass.
export function cinemaLens(renderer,small){
  const size=new T.Vector2(),screen=new T.Scene(),eye=new T.OrthographicCamera(-1,1,1,-1,0,1);
  const buffer=new T.WebGLRenderTarget(1,1,{
    type:renderer.extensions.has('EXT_color_buffer_float')?T.HalfFloatType:T.UnsignedByteType,
    depthTexture:new T.DepthTexture(1,1)
  });
  const uniforms={frame:{value:buffer.texture},depth:{value:buffer.depthTexture},
    pixel:{value:new T.Vector2()},focus:{value:0},aperture:{value:0},time:{value:0},tint:{value:new T.Color()}};
  const quad=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
    uniforms,depthTest:false,depthWrite:false,
    vertexShader:`varying vec2 vUv;
      void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader:`varying vec2 vUv;
      uniform sampler2D frame,depth;
      uniform vec2 pixel;
      uniform float focus,aperture,time;
      uniform vec3 tint;
      void main(){
        vec2 p=vUv-.5;
        float z=.07*650./(650.-texture2D(depth,vUv).r*(650.-.07));
        float radius=smoothstep(.11,.85,abs(1.-focus/z))*aperture;
        vec3 c=texture2D(frame,vUv).rgb;
        const int N=${small?7:14};
        if(radius>.25){
          vec2 disc=vec2(1.,0.);
          for(int i=0;i<N;i++){
            disc=mat2(-.73737,.67549,-.67549,-.73737)*disc;
            vec2 uv=vUv+disc*pixel*radius*sqrt((float(i)+1.)/float(N));
            c+=texture2D(frame,uv).rgb;
          }
          c/=float(N+1);
        }
        c=mix(vec3(dot(c,vec3(.21,.71,.08))),c,1.12);
        c=max(c,vec3(0.))*tint;
        c*=1.1-.98*dot(p,p);
        gl_FragColor=vec4(c,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        float grain=fract(sin(dot(gl_FragCoord.xy+mod(time,29.),vec2(12.9898,78.233)))*43758.5453);
        gl_FragColor.rgb+=vec3(.017,.027,.046)*(1.-gl_FragColor.rgb)+.019*(grain-.5);
      }`
  }));
  screen.add(quad);
  return {
    draw(scene,camera,t,dist,blur,color){
      renderer.getDrawingBufferSize(size);
      const k=Math.min(1,(small?950:1728)/Math.max(size.x,size.y));
      const w=Math.round(k*size.x),h=Math.round(k*size.y);
      buffer.setSize(w,h);
      uniforms.pixel.value.set(1/w,1/h);
      uniforms.aperture.value=blur*h/810;
      uniforms.focus.value=dist;
      uniforms.time.value=t;
      uniforms.tint.value.setRGB(...color);
      renderer.setRenderTarget(buffer);
      try{renderer.render(scene,camera)}finally{renderer.setRenderTarget(null)}
      renderer.render(screen,eye);
    },
    dispose(){buffer.dispose();quad.geometry.dispose();quad.material.dispose()}
  };
}
