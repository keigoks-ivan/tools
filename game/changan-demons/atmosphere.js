import * as T from 'three';

// Key light, reflected skylight, aerial perspective and the angle of the moon
// are authored together. Angles are measured east of north in the city grid.
const skies={
  zhuque: {sun:0xffb974,sky:0x9db8fa,fog:0xca8980,density:.010,angle:.435,alt:.193,night:.24,wet:.37},
  market: {sun:0xffbf8b,sky:0xb5bcff,fog:0xb47f83,density:.014,angle:-.17,alt:.133,night:.52,wet:.71},
  pingkang:{sun:0xff976e,sky:0xdeacff,fog:0x8a6286,density:.031,angle:-.31,alt:.267,night:.88,wet:.54},
  qujiang:{sun:0xffe0a9,sky:0xa3edff,fog:0x76b4a9,density:.012,angle:.274,alt:.192,night:.19,wet:.18},
  daming: {sun:0xffab71,sky:0x92acff,fog:0x8a7185,density:.009,angle:.4,alt:.222,night:.86,wet:.68},
  hanyuan:{sun:0xffab65,sky:0xb4a2ff,fog:0xa17893,density:.006,angle:.283,alt:.221,night:.59,wet:.45},
  siege:  {sun:0xff9256,sky:0x91b6ff,fog:0x76618a,density:.0089,angle:3.39,alt:.194,night:.93,wet:.81}
};

export async function pigments(mats){
  const loader=new T.TextureLoader();
  const [dirt,twilight]=await Promise.all(['loess','twilight'].map(n=>loader.loadAsync('./'+n+'.jpg')));
  const old=mats.dust.map;
  dirt.wrapS=dirt.wrapT=twilight.wrapS=T.MirroredRepeatWrapping;
  dirt.colorSpace=twilight.colorSpace=T.SRGBColorSpace;
  dirt.anisotropy=6;dirt.repeat.copy(old.repeat);
  mats.dust.bumpMap=mats.dust.map=dirt;
  mats.twilight=twilight;
  old.dispose();
  return mats;
}
function vault(scene,mats,profile,night,time,id){
  const dome=scene.children.find(o=>o.material?.map===mats.sky);
  const {angle,alt}=profile;
  if(id==='qujiang'){
    // Keep the island shelters and willows in front of both distant ridges.
    // The source scene compresses the sky vertically for its low camera.
    dome.scale.y=1;
    scene.traverse(o=>{
      if(o.geometry?.parameters?.widthSegments!==296||!o.material?.vertexColors)return;
      o.scale.y=.64;
      o.material.transparent=true;o.material.opacity=.52;
      o.material.fog=false;o.material.color.setHex(0x8aa7c5);
    });
  }
  dome.material.dispose();
  dome.material=new T.ShaderMaterial({
    depthWrite:false,side:T.BackSide,
    uniforms:{sky:{value:mats.twilight},night,time,
      centre:{value:new T.Vector3(Math.sin(angle),alt,-Math.cos(angle)).normalize()},
      shift:{value:.66-angle/Math.PI},lake:{value:Number(id==='qujiang')}},
    vertexShader:`varying vec3 sight;
      void main(){
        sight=mat3(modelMatrix)*position+vec3(0.,85.,0.);
        gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*sight,1.);
      }`,
    fragmentShader:`varying vec3 sight;
      uniform sampler2D sky;
      uniform float night,time,shift,lake;
      uniform vec3 centre;
      float hash(vec2 p){
        vec3 q=fract(p.xyx*vec3(.1031,.103,.0973));
        q+=dot(q,q.yzx+33.33);
        return fract((q.x+q.y)*q.z);
      }
      float noise(vec2 v){
        vec2 p=floor(v),t=smoothstep(vec2(0.),vec2(1.),fract(v));
        return mix(mix(hash(p),hash(p+vec2(1,0)),t.x),mix(hash(p+vec2(0,1)),hash(p+1.),t.x),t.y);
      }
      void main(){
        vec3 ray=normalize(sight);
        float y=ray.y;
        float turn=atan(ray.x,-ray.z)/3.14159265;
        vec2 uv=vec2(turn+shift+.007*sin(.016*time),.025+1.36*y);
        uv.x=1.-abs(1.-mod(uv.x,2.));
        vec3 c=pow(texture2D(sky,uv).rgb,vec3(.4545));
        c=mix(c,c.bgr*vec3(.55,.93,1.13)+vec3(.058,.13,.19),lake*.73);
        c=mix(c,c*vec3(.57,.55,.78)+vec3(.008,.015,.041),night);
        c=mix(c,mix(c.bgr*vec3(.39,.79,1.32),c*vec3(.32,.6,1.1),.3),smoothstep(.55,.94,night)*.92);
        c=mix(c,vec3(.053,.076,.18),smoothstep(.51,.72,y));
        vec2 stars=ray.xz*342.;
        float sparkle=step(.994,hash(floor(stars)))*(1.-smoothstep(.023,.2,length(fract(stars)-.5)));
        c+=sparkle*night*smoothstep(.12,.56,y);
        vec3 right=normalize(cross(centre,vec3(0,1,0)));
        vec2 p=vec2(dot(ray,right),dot(ray,cross(right,centre)))/.069;
        float d=length(ray-centre)/.069;
        float mask=1.-smoothstep(.982,1.009,d);
        float rock=.38*noise(p*3.)+.28*noise(p*7.)+.17*noise(p*19.)+.12*noise(p*46.)+.05*noise(p*114.);
        float face=smoothstep(.18,.86,rock+.19*p.y-.12*p.x);
        vec3 disc=mix(vec3(.39,.051,.064),vec3(1.,.547,.28),face);
        disc+=vec3(.56,.42,.24)*pow(min(1.,d),8.);
        disc=mix(disc,vec3(.69,.86,.94)+face*.12,lake*.88);
        float wisp=noise(vec2(5.,22.)*p*.17+time*.015);
        c+=mix(vec3(.99,.31,.14),vec3(.48,.88,1.),lake)*(.28*exp(-.7*d)+.31*exp(-5.*abs(d-1.)));
        c=mix(c,disc,mask*(.97-.34*wisp*wisp));
        gl_FragColor=vec4(c,1.);
      }`
  });
}

// Mix the coarse wetness pattern in metres and the close grain in the
// original road UVs. The avenues keep their drainage slopes and wheel ruts.
function earth(scene,mats,profile,night){
  const visited=new Set();
  scene.traverse(o=>{
    const m=o.material;
    if(!m?.isMeshStandardMaterial||m.map?.source!==mats.dust.map.source||visited.has(m))return;
    visited.add(m);
    m.bumpScale=.029;
    m.onBeforeCompile=shader=>{
      Object.assign(shader.uniforms,{lanterns:{value:scene.userData.lamplight},dusk:night,bank:{value:mats.twilight},wet:{value:profile.wet}});
      shader.fragmentShader='uniform sampler2D bank,lanterns;uniform float dusk,wet;\n'+shader.fragmentShader
        .replace('#include <map_fragment>',`#include <map_fragment>
          vec3 worldEye=inverseTransformDirection(normalize(vViewPosition),viewMatrix);
          vec2 street=cameraPosition.xz-worldEye.xz*length(vViewPosition);
          float grit=texture2D(map,street*.075+vec2(.19,.54)).r;
          float bed=texture2D(map,street*.028+grit*.012).g;
          float wetness=smoothstep(.204,.287,.34*grit+.6*bed+.08*diffuseColor.r+.033*wet);
          float film=wetness*wet;
          diffuseColor.rgb*=mix(vec3(.79,.84,.91),vec3(.46,.44,.56),film)*(1.32-grit);
        `)
        .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
          roughnessFactor=mix(.88,.39,film);
        `)
        .replace('#include <opaque_fragment>',`
          vec3 up=inverseTransformDirection(normal,viewMatrix);
          vec3 shine=reflect(-worldEye,up);
          float fresnel=pow(clamp(1.-worldEye.y,0.,1.),3.);
          vec2 uv=vec2(.5+.45*shine.x+.09*shine.z,.12+shine.y*.84+.035*grit);
          vec3 reflected=texture2D(bank,uv,1.7).rgb*vec3(.8,.87,1.)+vec3(.049,.081,.155);
          float fire=texture2D(lanterns,street/216.+.5).a;
          outgoingLight+=vec3(1.,.37,.085)*fire*(.034+.77*diffuseColor.r+.12*film);
          outgoingLight+=reflected*(.044+.21*fresnel)*film*(1.-.53*dusk);
          #include <opaque_fragment>`);
    };
    m.customProgramCacheKey=()=> 'changan-rain';
  });
}

export function atmosphere(world,mats,id){
  const {scene}=world,profile=skies[id];
  const sun=scene.children.find(o=>o.isDirectionalLight);
  const ambient=scene.children.find(o=>o.isHemisphereLight);
  const night={value:profile.night},time={value:0};
  const horizon=new T.Color(profile.fog),blue=new T.Color(0x515881);
  const sky=new T.Color(profile.sky),cool=new T.Color(0x91aaff);
  const edge=new T.DirectionalLight(0xffce8e,1.2);
  edge.position.set(24,29,-26);
  if(id==='siege')edge.position.z=26;
  scene.add(edge);
  sun.color.setHex(profile.sun);
  ambient.groundColor.setHex(id==='qujiang'?0x8aa18d:0xaf837f);
  scene.fog.density=profile.density;
  if(id==='siege'||id==='daming'){
    // The inherited rain pools reflect a midday sky. Tint only these
    // shared planes and leave the nearby canals and seal shaders alone.
    scene.traverse(o=>{
      const pool=o.material;
      if(!pool?.isShaderMaterial||!pool.transparent||!pool.fragmentShader.includes('vec4(c,alpha)'))return;
      pool.fragmentShader=pool.fragmentShader.replace('vec4(c,alpha)',
        'vec4(c*vec3(.11,.13,.23)+vec3(.015,.007,.009),alpha*.76)');
    });
  }
  vault(scene,mats,profile,night,time,id);
  earth(scene,mats,profile,night);
  const phase=Math.acos((.56-profile.night)/.4);
  world.cycle=t=>{
    const dusk=night.value=.56-.4*Math.cos(t*.027+phase);
    time.value=t;
    sun.intensity=3.18-1.57*dusk;
    edge.intensity=1.02-.36*dusk;
    ambient.color.copy(sky).lerp(cool,.34*dusk);
    ambient.intensity=1.71-.38*dusk;
    scene.fog.color.copy(horizon).lerp(blue,.62*dusk);
  };
}
