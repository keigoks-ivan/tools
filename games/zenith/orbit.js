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
uniform sampler2D surfaceMap, dust;
uniform vec3 planet, sun, lightTint;
uniform vec2 travel;
uniform float radius, elapsed, sector;
varying vec3 ray;

float haze(vec2 p){
  return texture2D(dust,p * .0039).r * .51 +
         texture2D(dust,p * .0124).r * .26 +
         texture2D(dust,p * .032).r * .14 +
         texture2D(dust,p * .104).r * .09;
}

// Parallels and meridians relative to the planet's rotation axis.
vec2 coordinates(vec3 n, vec3 pole){
  vec3 right = normalize(cross(pole,vec3(0.,0.,1.)));
  return vec2(atan(dot(n,right),dot(n,cross(right,pole)))*.159155,
              asin(clamp(dot(n,pole),-1.,1.))*.31831) + .5;
}
// Keep mirrored edges out of the flight path. Three offset samples guarantee
// that at least one is well inside its tile, even where two edges intersect.
float margin(vec2 uv){
  vec2 edge = abs(fract(uv)-.5);
  return smoothstep(.35,.49,max(edge.x,edge.y));
}
vec3 terrain(vec2 uv){
  vec2 offset = vec2(1./3.);
  vec3 base = texture2D(surfaceMap,uv).rgb;
  vec3 left = texture2D(surfaceMap,uv+offset).rgb;
  vec3 right = texture2D(surfaceMap,uv-offset).rgb;
  return mix(base,mix(left,right,margin(uv+offset)),margin(uv));
}

vec3 earth(vec3 n,vec3 d,float mu,float solar){
  vec2 uv = (n.xz+travel)*vec2(1.21,2.42)+vec2(.49+elapsed*.00038,-.42);
  vec3 clouds = terrain(uv);
  // Intersect a second, higher cloud shell so its fine wisps pass faster.
  float gap = sqrt(mu*mu+.019)-mu;
  vec2 upper = uv-d.xz*gap*vec2(1.21,2.42);
  vec3 micro = texture2D(surfaceMap,upper*3.85+.8).rgb;
  float vapor = texture2D(surfaceMap,upper*11.7+.4).g;
  clouds = clouds*(.66+.48*micro.g+.30*vapor)+micro*.115+vapor*.059;
  vec3 base = clouds*vec3(.88,.95,1.04);
  float day = smoothstep(-.31,.41,dot(n,sun));
  vec3 col = base*(vec3(.119,.168,.255)+day*vec3(.82,.85,.89)*lightTint);
  float spec = max(dot(reflect(d,n),sun),0.);
  col += (.19*pow(spec,17.)+.77*pow(spec,116.))*lightTint*(.97-clouds.g*.63);
  col += vec3(.085,.425,1.)*(.42*exp(-mu*13.)+.07*exp(-mu*3.));
  return col + vec3(.69,.81,1.)*exp(-mu*9.)*(.51+.55*solar);
}
vec3 bands(vec3 col,vec3 d,float firstHit,vec3 pole){
  // Intersect the annulus separately so it can pass both in front and behind.
  float t = dot(planet,pole)/dot(d,pole);
  if(t<=0. || t>=firstHit) return col;
  vec3 q = (d*t-planet)/radius;
  float r = length(q);
  if(r<1.21 || r>2.28) return col;
  float density = smoothstep(1.21,1.36,r)*(1.-smoothstep(1.76,1.79,r))
                + .61*smoothstep(1.81,1.84,r)*(1.-smoothstep(2.09,2.26,r));
  density *= 1.-.72*exp(-410.*abs(r-1.98))-.52*exp(-240.*abs(r-1.51));
  float grooves = .115*sin(r*177.)+.54*texture2D(dust,vec2(r*.55,.5)).r;
  vec3 rLight = normalize(sun+vec3(-.55,.2,.89));
  float occlusion = length(q-rLight*max(0.,dot(q,rLight)));
  float shade = .18+.82*smoothstep(.94,1.08,occlusion);
  vec3 grit = mix(vec3(.79,.67,.92),vec3(1.,.91,.71),smoothstep(1.32,1.77,r));
  return mix(col,grit*(.55+grooves*.52)*shade,density*(.53+grooves*.33));
}
vec3 northernLights(vec3 d){
  float phase = elapsed*.089;
  float x = atan(d.x,-d.z);
  float fold = .086*sin(x*4.+phase)+.027*sin(x*12.-phase*.52)+.021*sin(x*7.+phase*1.2);
  float v = d.y-.075-fold;
  float beams = texture2D(dust,vec2(x*.76+v*.06+phase*.037,.08)).r;
  float p = smoothstep(-.078,.014,v)*exp(-abs(v)*6.);
  float fine = texture2D(dust,vec2(x*3.45+v*.2+phase*.14,.7)).r;
  vec3 color = mix(vec3(.01,.96,.57),vec3(.19,.21,.9),smoothstep(.04,.35,v));
  return color*p*(.30+beams*.35+fine*.14)
       + vec3(.04,.46,.68)*exp(-abs(v-.1-.08*sin(x*6.))*14.)*beams;
}
// A tidally lit moon on the opposite side of the battlefield.
vec3 satellite(vec3 sky, vec3 d, vec3 axis, float size){
  float a = dot(d,axis);
  float edge = a-sqrt(1.-size*size);
  vec3 tint = sector==1. ? vec3(.98,.63,.38) : vec3(.51,.72,.98);
  if(edge<0.) return sky+tint*.08*exp(edge*480.);
  vec3 n = normalize((a-sqrt(max(0.,a*a+size*size-1.)))*d-axis);
  float day = smoothstep(-.08,.81,dot(n,normalize(sun+vec3(.6,.24,.1))));
  float grit = haze(n.xy*10.)+.22*haze(n.xy*58.);
  return tint*grit*(.08+1.21*day)+tint*.41*exp(-edge*1250.);
}
vec3 corona(vec3 d, vec3 col){
  vec3 delta = d-sun;
  float dist = length(delta);
  float r = dist/radius;
  if(r>2.7) return col;
  vec2 axis = normalize(delta.xy + vec2(.0001));
  float plumes = haze(axis*25.+elapsed*.06);
  float edge = r-1.;
  col += vec3(1.,.32,.065)*exp(-max(edge,0.)*2.5)*(.07+.4*plumes);
  col += vec3(1.,.42,.034)*exp(-abs(edge)*12.)*plumes*plumes;
  if(r>1. && r<1.6) {
    // Coronal loops traced above the limb.
    float theta = atan(delta.y,delta.x);
    vec2 arc = vec2(theta-2.66,edge-.021);
    float strand = abs(length(arc)-.173+(plumes-.5)*.044);
    col += vec3(1.,.36,.018)*exp(-strand*58.)*(.09+plumes);
    col += vec3(1.,.41,.055)*exp(-abs(edge)*75.)*(1.08+plumes);
  }
  col += vec3(1.,.68,.18)*exp(-abs(edge)*192.);
  if(r<=1.) {
    float z = sqrt(max(0.,1.-r*r));
    vec2 p = delta.xy/radius;
    float drift = .032*sin(elapsed*.08);
    float flow = haze(p*8.+vec2(0.,elapsed*.07));
    vec2 uv = p*(.48-.14*z)+vec2(.5+drift,.5);
    vec3 plasma = texture2D(surfaceMap,uv+flow*.009).rgb;
    vec3 fire = plasma*vec3(1.,1.17,.96)*(.75+.29*z)+vec3(.06,.076,.018);
    fire += vec3(.53,.45,.25)*exp(-abs(edge)*58.);
    col = mix(col,fire,smoothstep(0.,.005,-edge));
  }
  return col;
}
void main() {
  vec3 d = normalize(ray);
  float a = dot(d,planet);
  float delta = a*a + radius*radius - 1.;
  float edge = a - sqrt(1. - radius*radius);
  float s = length(d-sun);
  float solar = 1./(1.+s*s*5.);
  vec3 blue = vec3(.085,.425,1.);
  if (sector==1.) blue = vec3(.97,.32,.105);
  if (sector==2.) blue = vec3(.55,.41,1.);
  if (sector==3.) blue = vec3(.03,.87,.79);
  if (sector==4.) blue = vec3(.64,.19,.68);
  if (sector==5.) blue = vec3(.99,.54,.28);
  vec2 st = vec2(d.x + d.z*.47,d.y - d.z*.13)*6.;
  float mist = haze(st);
  float nebula = max(0., .49+mist*.4-1.8*abs(dot(d,normalize(vec3(.42,1.,.27)))+.5*(mist-.5)));
  vec3 col = vec3(.012,.022,.045)+(vec3(.032,.052,.078)+blue*.019)*mist;
  col += mix(blue.bgr,blue,mist)*(.18*nebula*(.24+mist));
  if(sector==5.) {
    col = corona(d,col);
    // A cool, unlit satellite in transit across the sun.
    float transit = length(d-normalize(sun+vec3(-.088+.058*sin(elapsed*.038),.066,.02)));
    col = mix(vec3(.053,.019,.015),col,smoothstep(.038,.040,transit));
    col += vec3(1.,.34,.08)*.7*exp(-800.*abs(transit-.04));
  } else if(sector==4.) {
    vec2 dustUV = vec2(.5+d.x*.625,.46+d.y*.91);
    col += texture2D(surfaceMap,dustUV).rgb*.88;
    float eclipse = length(d-sun);
    float rayGlow = haze(normalize((d-sun).xy+vec2(.0001))*18.+elapsed*.06);
    float limb = abs(eclipse-radius);
    col += vec3(.66,.55,1.)*(.23+rayGlow*.7)*exp(-limb*24.);
    col = mix(vec3(.009,.005,.026),col,smoothstep(radius-.001,radius+.003,eclipse));
    col += vec3(.9,.84,1.)*exp(-limb*300.);
    vec3 glint = normalize(sun+normalize(cross(sun,vec3(.79,.62,.0)))*radius);
    col += vec3(1.,.72,.43)*1.7*exp(-length(d-glint)*69.);
  } else {
    vec3 pole = normalize(vec3(-.35,.94,-.17));
    if(sector==1.) {
      float sand = haze(st*2.+vec2(0.,elapsed*.032));
      col += vec3(.4,.158,.079)*sand*sand*exp(-abs(d.y-.25*d.x)*4.);
    }
    if(sector==3.) col += northernLights(d);
    col += (blue+vec3(.09,.14,.15)*solar)*(.13*exp(-abs(edge)*51.)+.63*exp(-abs(edge)*232.));
    float t = 100.;
    if(edge>0.) {
      t = a-sqrt(max(0.,delta));
      vec3 n = normalize(d*t-planet);
      float mu = max(0.,dot(-d,n));
      vec3 body;
      if(sector==0.) {
        body = earth(n,d,mu,solar);
      } else if(sector==1.) {
        vec2 uv = coordinates(n,vec3(0.,1.,0.));
        uv = (uv-.5)*vec2(1.42,1.16)+vec2(.41+.035*sin(elapsed*.029),.53);
        vec3 rock = texture2D(surfaceMap,uv).rgb;
        float day = smoothstep(-.16,.73,dot(n,normalize(vec3(-.82,.58,.22))));
        body = rock*(vec3(.12,.088,.12)+day*vec3(1.17,1.,.87));
        body += vec3(1.,.38,.13)*exp(-mu*9.)*(.35+day);
      } else if(sector==2.) {
        vec2 uv = coordinates(n,pole);
        uv.x += .14+.017*sin(elapsed*.042+uv.y*4.);
        vec3 gas = texture2D(surfaceMap,uv).rgb;
        float light = smoothstep(-.18,.87,dot(n,normalize(vec3(.79,.43,.34))));
        body = gas*(vec3(.12,.095,.22)+light*vec3(.91,.88,1.13));
        body += blue*(.15+.43*light)*exp(-mu*6.);
      } else {
        vec2 uv = (n.xz+travel)*vec2(.69,1.38)+vec2(.62,-.18);
        vec3 ice = terrain(uv);
        float crevasse = clamp(.8-ice.g,0.,1.);
        body = ice*ice*vec3(.22,.67,.84)+vec3(.02,.39,.53)*crevasse;
        body += vec3(.16,.72,1.)*exp(-mu*8.);
        body *= .5+.87*smoothstep(-.46,.28,dot(n,sun));
      }
      col = mix(col,body,smoothstep(0.,.001,edge));
    }
    if(sector==2.) col=bands(col,d,t,pole);
    float visibility = smoothstep(-.035,.04,sqrt(1.-radius*radius)-dot(sun,planet));
    vec3 warm = lightTint*vec3(1.,.84,.67);
    float halo = .048/(.048+s*s)*.34+.0019/(s*s+.0017);
    float flare = exp(-abs(d.y-sun.y)*330.)*exp(-s*5.1);
    col += visibility*(warm*(halo+1.35*exp(-s*s*1750.))+vec3(.41,.6,1.)*flare*.49);
    col += visibility*vec3(1.,.965,.9)*(1.-smoothstep(.009,.014,s));
  }
  if(d.z>0. && sector!=4. && (sector==5. || edge<0.)) {
    vec3 axis=normalize(vec3(.19,.18,1.));
    if(sector==1.) axis=normalize(vec3(-.33,.06,1.));
    if(sector==2.) axis=normalize(vec3(.31,-.23,1.));
    if(sector==3.) axis=normalize(vec3(-.45,.36,1.));
    float latitude=dot(d,normalize(vec3(-.39,1.,.16)));
    float wisps=haze((d.xy+d.z*vec2(.5,.2))*19.);
    float lane=exp(-abs(latitude+.32*(mist-.5))*6.);
    col+=mix(blue.bgr,blue,wisps)*lane*(.06+.21*wisps)*smoothstep(0.,.42,d.z);
    col=satellite(col,d,axis,sector==0. ? .049 : sector==5. ? .19 : .134);
    if(sector==2.) col=satellite(col,d,normalize(vec3(-.35,.21,1.)),.043);
  }
  gl_FragColor = vec4(col,1.);
}`;

// Planet direction, angular size, sun and the key light for each location.
const orbits = [
  [[-.105,-.88,-.47], .923, [.113,.22,-1], 0xfff4de],
  [[.34,.08,-1], .328, [-.22,.30,-1], 0xffcfab],
  [[-.30,-.15,-1], .329, [.036,.295,-1], 0xe3edff],
  [[.22,-.76,-.63], .838, [.44,.285,-1], 0xc1fff9],
  [[.186,.162,-1], .146, [.186,.162,-1], 0xd5c4ff],
  [[.35,.22,-1], .278, [.35,.22,-1], 0xffc285]
];
const dir = v => new T.Vector3(...v).normalize();
export function createOrbit(scene, onReady) {
  const textures=new Map();
  function mapFor(index){
    const path=['clouds','badlands','tempest','floe','veil','helios'][index];
    if(!textures.has(path)){
      const done = path==='clouds' ? onReady : undefined;
      const tex = new T.TextureLoader().load('./'+path+'.jpg',done,undefined,done);
      tex.wrapS=tex.wrapT=T.MirroredRepeatWrapping;
      textures.set(path,tex);
    }
    return textures.get(path);
  }
  const noise = new T.DataTexture(Uint8Array.from({length:65536},()=>Math.random()*256),256,256,T.RedFormat);
  noise.magFilter = noise.minFilter = T.LinearFilter;
  noise.wrapS = noise.wrapT = T.RepeatWrapping;
  noise.needsUpdate = true;
  const uniforms = {
    surfaceMap:{value:mapFor(0)}, dust:{value:noise}, planet:{value:dir(orbits[0][0])},
    sun:{value:dir(orbits[0][2])}, radius:{value:0}, elapsed:{value:0}, sector:{value:0},
    lightTint:{value:new T.Color()}, travel:{value:new T.Vector2()}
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
      if(sector>=4. && distance(position,sun)<radius) power=0.;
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
  sky.layers.set(1);
  stars.layers.set(1);
  for(const light of [hemi,key,rim]) light.layers.enable(1);
  scene.add(sky,stars,hemi,key,rim);
  const home = new T.Vector3();
  let size;
  function select(index,portrait) {
    const [p,r,s,tint]=orbits[index];
    uniforms.surfaceMap.value=mapFor(index);
    uniforms.planet.value.copy(dir(portrait && index===1 ? [.103,.035,-1] : portrait && index===2 ? [-.12,-.15,-1] : p));
    uniforms.radius.value=portrait ? [r,.206,.24,r,.091,.17][index] : r;
    uniforms.sector.value=index;
    const compactSun = index===4 ? [.025,.172,-1] : index===5 ? [.072,.105,-1] : [s[0]*.36,s[1]*.62,s[2]];
    uniforms.sun.value.copy(dir(portrait ? compactSun : s));
    if(index>=4) uniforms.planet.value.copy(uniforms.sun.value);
    home.copy(uniforms.planet.value);
    size=uniforms.radius.value;
    const tone=[0xd2dcff,0xffb998,0xe0ceff,0x89edff,0xb89bff,0xffad69][index];
    hemi.color.set(tone);
    rim.color.set([0x92c4ff,0x9fb5f5,0x9bb1ff,0x89ffea,0xff83c9,0x8faaff][index]);
    uniforms.lightTint.value.set(tint);
    key.color.set(tint);
    key.position.set(-.64,.85,-.87);
  }
  function update(time,battle){
    uniforms.elapsed.value=time;
    const index=uniforms.sector.value;
    const center=uniforms.planet.value.copy(home);
    const travel=uniforms.travel.value.set(0,0);
    uniforms.radius.value=size;
    if(!battle || index>=4) return;
    const p=battle.p;
    if(index===0 || index===3){
      // Follow the local orbital tangent. Horizontal motion carries the terrain
      // past the pilot, while climbs and dives change the apparent horizon.
      travel.set(p.x,p.z).multiplyScalar(1/(index===0 ? 2650 : 1610));
      center.y-=.022*Math.tanh(p.y/370);
    } else {
      // Distant planets shift much less. Bound the displacement on long runs.
      center.addScaledVector(p,-1/Math.hypot(17600,8*p.length()));
    }
    const distance=center.length();
    center.divideScalar(distance);
    uniforms.radius.value=size/distance;
  }
  select(0,false);
  return {select,update};
}
