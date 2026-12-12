import * as T from '../../game/lib/three.module.js';

// The entire atmosphere is evaluated along a world-space ray. Keeping the
// planet at optical infinity prevents loss of depth precision near the ship.
const vertex = `
varying vec3 ray;
void main() {
  ray = position;
  gl_Position = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.);
  gl_Position.z = gl_Position.w;
}`;

const fragment = `
uniform sampler2D cloudMap, dust;
uniform vec3 planet, sun, lightTint;
uniform float radius, elapsed, sector;
varying vec3 ray;
float haze(vec2 p){
  return texture2D(dust,p * .0039).r * .51 +
         texture2D(dust,p * .0124).r * .26 +
         texture2D(dust,p * .032).r * .14 +
         texture2D(dust,p * .104).r * .09;
}
void main() {
  vec3 d = normalize(ray);
  float a = dot(d,planet);
  float delta = a*a + radius*radius - 1.;
  float edge = a - sqrt(1. - radius*radius);
  float s = length(d-sun);
  vec3 n = normalize(d*(a-sqrt(max(0.,delta)))-planet);
  float mu = max(0., dot(-d,n));
  float distanceToSun = 1./(1.+s*s*5.);
  vec3 blue = vec3(.085,.425,1.);
  if (sector==1.) blue = vec3(.97,.32,.105);
  if (sector==2.) blue = vec3(.55,.41,1.);
  if (sector==3.) blue = vec3(.03,.87,.79);
  if (sector==4.) blue = vec3(.33,.3,.88);
  if (sector==5.) blue = vec3(.99,.54,.28);
  vec3 col = vec3(.012,.022,.045);
  if (edge<.001) {
    vec2 st = vec2(d.x + d.z*.47,d.y - d.z*.13)*6.;
    float mist = haze(st);
    float nebula = max(0., .49 + mist*.4 - 1.8*abs(dot(d,normalize(vec3(.42,1.,.27)))+.5*(mist-.5)));
    col += (vec3(.032,.052,.078) + blue*.019) * mist;
    col += mix(blue.bgr,blue,mist) * (.18*nebula*(.24+mist));
    col += (blue + vec3(.09,.14,.15)*distanceToSun)*(.13*exp(min(0.,edge*39.))+.63*exp(min(0.,edge*206.)));
    if(sector==3.) {
      float t = elapsed*.1;
      float fold = .048*sin(d.x*9.+t)+.026*sin(d.x*14.-t*.5);
      float curtain = edge+.105+fold;
      float beams = texture2D(dust, vec2(d.x*.75+t*.04+edge*.02,.02)).r;
      col += vec3(.08,.98,.62) * (.18+.37*beams)*exp(-abs(curtain)*15.)*smoothstep(-.02,.01,curtain);
    }
    if(sector==2. || sector==5.) {
      vec3 plane = sector==2. ? normalize(vec3(-.39,1.,.54)) : normalize(vec3(.72,1.,-.3));
      float t = dot(planet,plane)/dot(d,plane);
      float r = length(d*t - planet);
      if(t > 0. && r>1.14 && r<1.64) {
        float grit = texture2D(dust,vec2(r*1.9,.3)).r;
        float bands = smoothstep(1.14,1.18,r)*(1.-smoothstep(1.36,1.4,r)) + .49*smoothstep(1.425,1.437,r)*(1.-smoothstep(1.55,1.64,r));
        col+= lightTint*bands*(.1+grit*.18);
      }
    }
  }
  if (edge>0.) {
    vec2 uv = n.xz * vec2(1.21,2.42) + vec2(.49+elapsed*.00038,-.42) + vec2(.08,.225)*sector;
    vec3 clouds = texture2D(cloudMap,uv).rgb;
    vec3 micro = texture2D(cloudMap,uv*3.85+.8).rgb;
    float vapor = texture2D(cloudMap,uv*11.7+.4).g;
    clouds = clouds * (.66 + .48*micro.g + .30*vapor) + micro*.115 + vapor*.059;
    float f = clouds.g;
    vec3 base = clouds * vec3(.88,.95,1.04);
    if(sector==1.) base = mix(vec3(.34,.115,.05),vec3(.98,.71,.48),f);
    if(sector==2. || sector==5.){
      float ribbons = sin(n.z*60.+2.*clouds.r+clouds.b*6.)*.07;
      base = mix(blue*.41,vec3(1.,.91,.92),clamp(.05+.85*f+ribbons,0.,1.));
    }
    if(sector==3.) base = mix(vec3(.01,.13,.19),vec3(.67,.99,.94),f);
    float day = smoothstep(-.31,.41,dot(n,sun));
    vec3 earth = base*(vec3(.119,.168,.255)+day*vec3(.82,.85,.89)*lightTint);
    float spec = max(dot(reflect(d,n),sun),0.);
    earth += (.19*pow(spec,17.)+.77*pow(spec,116.)) * lightTint * (.97-f*.63);
    if(sector==4.) earth*=.34;
    earth += blue * (.42*exp(-mu*13.) + .07*exp(-mu*3.));
    earth += vec3(.69,.81,1.) * exp(-mu*9.)*(.51+.55*distanceToSun);
    col = mix(col,earth,smoothstep(0.,.001,edge));
  }
  float visibility = smoothstep(-.035,.04,sqrt(1.-radius*radius)-dot(sun,planet));
  vec3 warm = lightTint*vec3(1.,.84,.67);
  float halo = .048/(.048+s*s)*.34 + .0019/(s*s+.0017);
  float flare = exp(-abs(d.y-sun.y)*330.)*exp(-s*5.1);
  col += visibility*(warm*(halo+1.35*exp(-s*s*1750.))+vec3(.41,.6,1.)*flare*.49);
  col += visibility*vec3(1.,.965,.9)*(1.-smoothstep(.009,.014,s));
  if(sector==4.) {
    float eclipse = length(d-normalize(sun+vec3(.003,-.004,0.)));
    col = mix(vec3(.018,.017,.039),col*.62,smoothstep(.066,.068,eclipse));
    col += vec3(.72,.83,1.)*exp(-abs(eclipse-.067)*300.);
    col += vec3(.89,.62,.35)*exp(-length(d-sun-vec3(-.05,.037,0.))*67.);
  }
  gl_FragColor = vec4(col,1.);
}`;

// Direction, angular extent, key light and color grade per orbit.
const orbits = [
  [[-.105,-.88,-.47], .923, [.113,.22,-1], 0xfff4de],
  [[.265,-.87,-.41], .94, [-.39,.27,-1], 0xffdec9],
  [[-.37,-.77,-.52], .868, [.24,.29,-1], 0xe3edff],
  [[.075,-.8,-.59], .88, [.39,.18,-1], 0xc1fff9],
  [[.125,-.77,-.63], .83, [.171,.20,-1], 0xb5c5ff],
  [[-.29,-.8,-.54], .891, [.16,.235,-1], 0xffe3c4]
];
const dir = v => new T.Vector3(...v).normalize();
export function createOrbit(scene, onReady) {
  const tex = new T.TextureLoader().load('./clouds.jpg', onReady, undefined, onReady);
  tex.wrapS = tex.wrapT = T.MirroredRepeatWrapping;
  const noise = new T.DataTexture(Uint8Array.from({length:65536},()=>Math.random()*256),256,256,T.RedFormat);
  noise.magFilter = noise.minFilter = T.LinearFilter;
  noise.wrapS = noise.wrapT = T.RepeatWrapping;
  noise.needsUpdate = true;
  const uniforms = {
    cloudMap:{value:tex}, dust:{value:noise}, planet:{value:dir(orbits[0][0])},
    sun:{value:dir(orbits[0][2])}, radius:{value:0}, elapsed:{value:0}, sector:{value:0},
    lightTint:{value:new T.Color()}
  };
  const sky = new T.Mesh(new T.BoxGeometry(2,2,2), new T.ShaderMaterial({
    vertexShader:vertex, fragmentShader:fragment, side:T.BackSide, uniforms, depthWrite:false
  }));
  sky.frustumCulled = false;
  sky.renderOrder = -100;
  const geo = new T.BufferGeometry();
  const verts=[],sizes=[];
  for(let i=0;i<7200;i++) {
    const v=new T.Vector3().randomDirection();
    verts.push(v.x,v.y,v.z);
    sizes.push(.58+Math.random()**6*1.9);
  }
  geo.setAttribute('position',new T.Float32BufferAttribute(verts,3));
  geo.setAttribute('brightness',new T.Float32BufferAttribute(sizes,1));
  const stars = new T.Points(geo,new T.ShaderMaterial({
    uniforms, depthWrite:false, transparent:true, blending:T.AdditiveBlending,
    vertexShader:`uniform vec3 planet;
    uniform float radius, sector;
    uniform vec3 sun;
    attribute float brightness;
    varying float power;
    void main() {
      power = (1.-smoothstep(-.09,0.,dot(planet,position)-sqrt(1.-radius*radius)))*brightness*.41;
      if(sector==4. && distance(position,sun)<.067) power=0.;
      gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);
      gl_Position.z=gl_Position.w;
      gl_PointSize=brightness;
    }`,
    fragmentShader:`varying float power;
    void main() { gl_FragColor=vec4(.78,.88,1.,power*(1.-smoothstep(.08,.5,length(gl_PointCoord-.5)))); }`
  }));
  stars.frustumCulled = false;
  stars.renderOrder = -99;
  const hemi = new T.HemisphereLight(0xd2dcff,0x6d91bf,1.08);
  const key = new T.DirectionalLight(0xfff2de,3.9);
  const rim = new T.DirectionalLight(0x92c4ff,1.13);
  rim.position.set(1,.22,.65);
  scene.add(sky,stars,hemi,key,rim);
  function select(index,portrait) {
    const [p,r,s,tint]=orbits[index];
    uniforms.planet.value.copy(dir(p));
    uniforms.radius.value=r;
    uniforms.sector.value=index;
    uniforms.sun.value.copy(dir(portrait ? [s[0]*.36,s[1]*.62,s[2]] : s));
    uniforms.lightTint.value.set(tint);
    key.color.set(tint);
    key.position.set(-.64,.85,-.87);
  }
  select(0,false);
  return {select, update(time){uniforms.elapsed.value=time;}};
}
