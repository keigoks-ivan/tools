import * as T from 'three';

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
// The daylight districts use their own ridge panoramas and sun angles.
function watchSky(scene,mats){
  const dome=scene.children.find(o=>o.material?.map===mats.sky);
  dome.material.map=mats.twilight;
  dome.material.color.setHex(0x7581b9);
  dome.material.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
      #include <map_fragment>
      vec3 cloud=diffuseColor.rgb;
      diffuseColor.rgb=mix(cloud.bgr*vec3(.34,.59,1.)+vec3(.009,.013,.043),
        vec3(.017,.028,.082),smoothstep(.39,.72,vMapUv.y));`);
  };
}

// Mix the coarse wetness pattern in metres and the close grain in the
// original road UVs. The avenues keep their drainage slopes and wheel ruts.
function earth(scene,mats,wet,night){
  const visited=new Set();
  scene.traverse(o=>{
    const m=o.material;
    if(!m?.isMeshStandardMaterial||m.map?.source!==mats.dust.map.source||visited.has(m))return;
    visited.add(m);
    m.bumpScale=.029;
    m.onBeforeCompile=shader=>{
      Object.assign(shader.uniforms,{lanterns:{value:scene.userData.lamplight??null},dusk:{value:Number(night)},bank:{value:night?mats.twilight:mats.sky},wet:{value:wet}});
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
          float fire=dusk*texture2D(lanterns,street/216.+.5).a;
          outgoingLight+=vec3(1.,.37,.085)*fire*(.034+.77*diffuseColor.r+.12*film);
          outgoingLight+=reflected*(.044+.21*fresnel)*film*(1.-.53*dusk);
          #include <opaque_fragment>`);
    };
    m.customProgramCacheKey=()=> 'changan-rain';
  });
}

export function atmosphere(world,mats,id){
  const {scene}=world,night=id==='siege';
  const sun=scene.children.find(o=>o.isDirectionalLight);
  const ambient=scene.children.find(o=>o.isHemisphereLight);
  if(night){
    watchSky(scene,mats);
    sun.color.setHex(0xffb785);
    ambient.color.setHex(0xa2baff);
    ambient.groundColor.setHex(0x926968);
    ambient.intensity=1.32;
    scene.fog.color.setHex(0x585672);
    scene.fog.density=.0089;
    const edge=new T.DirectionalLight(0xffce8e,.7);
    edge.position.set(24,29,26);
    scene.add(edge);
    // The inherited rain pools reflect a midday sky. Tint only these
    // shared planes and leave the nearby canals and seal shaders alone.
    scene.traverse(o=>{
      const pool=o.material;
      if(!pool?.isShaderMaterial||!pool.transparent||!pool.fragmentShader.includes('vec4(c,alpha)'))return;
      pool.fragmentShader=pool.fragmentShader.replace('vec4(c,alpha)',
        'vec4(c*vec3(.11,.13,.23)+vec3(.015,.007,.009),alpha*.76)');
    });
  }
  if(['zhuque','market','daming'].includes(id)){
    const dome=scene.children.find(o=>o.material?.map===mats.sky);
    dome.material.color.setHex(id==='market'?0xebf6ff:0xf4faff);
    scene.fog.color.lerp(new T.Color(0xd4dae1),.34);
  }
  // Preserve the colour of each site's daylight as clouds pass. Only the
  // night watch uses firelight, with rain still visible around the gates.
  const power=night?1.58:sun.intensity;
  const wet=night?.76:id==='luoyang'?.63:id==='daming'?.42:id==='market'?.19:.09;
  earth(scene,mats,wet,night);
  if(id==='luoyang'){
    scene.traverse(o=>{
      const m=o.material;
      if(!m?.isMeshStandardMaterial||m.map?.source!==mats.dust.map.source)return;
      const surface=m.onBeforeCompile;
      m.customProgramCacheKey=()=> 'luo-ground';
      m.onBeforeCompile=shader=>{
        surface(shader);
        shader.fragmentShader=shader.fragmentShader.replace('float film=wetness*wet;',`
          float rut=abs(abs(street.x+.11*sin(street.y*.3)+.17*grit)-3.7);
          float tracks=1.-smoothstep(.058,.17,abs(rut-1.03));
          float verge=smoothstep(7.,18.,abs(street.x)+2.4*grit);
          float chips=texture2D(map,street*.74+.16*bed).r;
          diffuseColor.rgb*=mix(vec3(1.41,1.19,.92),vec3(.71,.78,.58),verge);
          diffuseColor.rgb*=.74+chips*.83-tracks*.31;
          float film=wetness*wet*(1.-.7*verge);`);
      };
    });
  }
  if(id==='taiyuan'){
    const soil=scene.children.flatMap(o=>o.children).find(o=>o.material?.map?.source===mats.dust.map.source)?.material;
    if(soil){
      const surface=soil.onBeforeCompile;
      soil.customProgramCacheKey=()=> 'jin-ground';
      soil.onBeforeCompile=shader=>{
        surface(shader);
        shader.fragmentShader=shader.fragmentShader.replace('float film=wetness*wet;',`
          float tracks=abs(abs(street.x+.135*sin(street.y*.33)+.11*grit)-1.23);
          float groove=1.-smoothstep(.04,.16,tracks);
          float film=wetness*.51;
          float edge=smoothstep(4.,9.,abs(street.x)+grit*6.);
          diffuseColor.rgb*=mix(vec3(1.24,1.17,1.05),vec3(.57,.64,.46),edge*.72);
          diffuseColor.rgb*=.77+texture2D(map,street*.87).b*.76-groove*.34;
        `);
      };
    }
  }
  world.cycle=t=>{
    sun.intensity=power*(.965+.055*Math.cos(.11*t)+.024*Math.sin(.23*t));
  };
}
