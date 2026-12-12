import * as T from '../../game/lib/three.module.js';

const vertexShader=`
varying vec2 screen;
void main(){
  screen=position.xy*.5+.5;
  gl_Position=vec4(position.xy,0.,1.);
}`;

// The sky, meshes and particle shaders already share the canvas's display
// space. Work on its resolved pixels so their exposure and MSAA stay intact.
const extract=`
uniform sampler2D film;
uniform vec2 pixel;
varying vec2 screen;
vec3 bright(vec2 offset){
  vec3 c=texture2D(film,screen+pixel*offset).rgb;
  float energy=dot(c,vec3(.26,.57,.17))*.67+max(c.r,max(c.g,c.b))*.33;
  return c*c*smoothstep(.57,.98,energy);
}
void main(){
  gl_FragColor=vec4((bright(vec2(-1.,-1.))+bright(vec2(1.,-1.))+
                      bright(vec2(-1.,1.))+bright(vec2(1.,1.)))*.25,1.);
}`;

// Two low-resolution diffusion scales, using bilinear taps between texels.
const diffuse=`
uniform sampler2D source;
uniform vec2 stepUV;
varying vec2 screen;
void main(){
  vec2 d=stepUV;
  vec3 c=texture2D(source,screen).rgb*4.;
  c+=2.*(texture2D(source,screen+vec2(d.x,0.)).rgb+texture2D(source,screen-vec2(d.x,0.)).rgb
        +texture2D(source,screen+vec2(0.,d.y)).rgb+texture2D(source,screen-vec2(0.,d.y)).rgb);
  c+=texture2D(source,screen+d).rgb+texture2D(source,screen-d).rgb;
  d.y=-d.y;
  c+=texture2D(source,screen+d).rgb+texture2D(source,screen-d).rgb;
  gl_FragColor=vec4(c*.0625,1.);
}`;

const streak=`
uniform sampler2D source;
uniform float spread;
varying vec2 screen;
void main(){
  vec3 flare=texture2D(source,screen).rgb*7.;
  for(int i=1;i<=6;i++){
    vec2 offset=vec2(float(i)*spread,0.);
    flare+=(7.-float(i))*(texture2D(source,screen+offset).rgb+texture2D(source,screen-offset).rgb);
  }
  gl_FragColor=vec4(flare/49.,1.);
}`;

const compositeShader=`
uniform sampler2D film, halo, aura, flare;
uniform float boost, arc;
varying vec2 screen;
void main(){
  vec3 c=texture2D(film,screen).rgb;
  vec2 ray=screen-.5;
  // Radial shutter blur only at the outer edge of the frame. The player
  // and the reticle stay crisp even at full thrust or during a burst.
  float speed=smoothstep(.085,.31,dot(ray,ray))*min(1.,boost+.68*arc);
  if(speed>.01){
    vec2 stride=ray*speed*.006;
    // Offset the taps per pixel to keep bright pinpoints from splitting
    // into a row of repeated images across a long exposure.
    float offset=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837))));
    vec3 motion=vec3(0.);
    for(int i=0;i<7;i++) motion+=texture2D(film,screen-stride*(float(i)+offset)).rgb;
    c=mix(c,motion/7.,.68*speed);
  }
  vec3 glow=.35*texture2D(halo,screen).rgb+.62*texture2D(aura,screen).rgb;
  vec3 streak=texture2D(flare,screen).rgb;
  vec3 tint=mix(vec3(.43,.76,1.),vec3(1.,.68,.3),arc);
  glow+=streak*tint*(.53+.33*arc);
  gl_FragColor=vec4(c+glow*(1.-c)*(.89+.1*boost+.14*arc),1.);
}`;

export function createOptics(renderer){
  const camera=new T.Camera();
  const size=new T.Vector2(), pixel=new T.Vector2();
  const triangle=new T.BufferGeometry();
  triangle.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,3,-1,0,-1,3,0],3));
  const target=()=>new T.WebGLRenderTarget(1,1,{depthBuffer:false});
  const bright=target(), halo=target(), aura=target(), line=target(), flare=target();
  const film={value:null};
  function pass(fragmentShader,uniforms){
    const material=new T.ShaderMaterial({
      vertexShader,fragmentShader,uniforms,depthTest:false,depthWrite:false,blending:T.NoBlending
    });
    const mesh=new T.Mesh(triangle,material);
    mesh.frustumCulled=false;
    return mesh;
  }
  const high=pass(extract,{film,pixel:{value:pixel}});
  const soft=pass(diffuse,{source:{value:bright.texture},stepUV:{value:new T.Vector2()}});
  const wide=pass(diffuse,{source:{value:halo.texture},stepUV:{value:new T.Vector2()}});
  const lens=pass(streak,{source:{value:bright.texture},spread:{value:0}});
  const anamorphic=pass(streak,{source:{value:line.texture},spread:{value:0}});
  const mix=pass(compositeShader,{film,boost:{value:0},arc:{value:0},
    halo:{value:halo.texture},aura:{value:aura.texture},flare:{value:flare.texture}});
  function draw(mesh,out){
    renderer.setRenderTarget(out);
    renderer.render(mesh,camera);
  }
  function begin(){
    const {x:w,y:h}=renderer.getDrawingBufferSize(size);
    if(film.value?.image.width===w && film.value.image.height===h) return;
    film.value?.dispose();
    film.value=new T.FramebufferTexture(w,h);
    film.value.minFilter=film.value.magFilter=T.LinearFilter;
    pixel.set(1/w,1/h);
    bright.setSize(Math.ceil(w/4),Math.ceil(h/4));
    halo.setSize(Math.ceil(w/8),Math.ceil(h/8));
    aura.setSize(Math.ceil(w/24),Math.ceil(h/24));
    line.setSize(Math.ceil(w/12),bright.height);
    flare.setSize(Math.ceil(w/24),bright.height);
    soft.material.uniforms.stepUV.value.copy(pixel).multiplyScalar(6);
    wide.material.uniforms.stepUV.value.copy(pixel).multiplyScalar(17);
    lens.material.uniforms.spread.value=5/w;
    anamorphic.material.uniforms.spread.value=Math.max(12/w,.016);
  }
  function finish(boost=0,arc=0){
    renderer.copyFramebufferToTexture(film.value);
    draw(high,bright);
    draw(soft,halo);
    draw(wide,aura);
    draw(lens,line);
    draw(anamorphic,flare);
    mix.material.uniforms.boost.value=boost;
    mix.material.uniforms.arc.value=arc;
    draw(mix,null);
  }
  return {begin,finish};
}
