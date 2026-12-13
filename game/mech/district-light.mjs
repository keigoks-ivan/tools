import * as THREE from 'three';

// Sun vectors follow each approach. Keep enough fill for the cockpit to read a shaded street.
const daylight = {
  // x, y, z, atmospheric extinction, sun power, amber tint, sky fill
  brickfields: [-.61,.68,.41,.00055,3.60,.60,.90],
  market: [.37,.65,-.72,.00049,3.36,.22,.90],
  merdeka: [-.43,.49,-.77,.00043,3.81,.67,.84],
  penang: [.69,.56,-.49,.00035,3.47,.54,.88],
  kampung: [-.32,.52,.80,.00059,3.57,.70,.80],
  bintang: [-.47,.78,-.59,.00052,3.37,.25,1.02],
  titiwangsa: [.39,.62,.68,.00039,3.46,.43,.89],
  klcc: [-.59,.41,.68,.00047,3.97,.96,.92],
  arcade: [-.62,.56,.52,.00061,3.11,.25,1.04],
  river: [.73,.47,-.57,.00044,3.49,.52,.81],
  beitou: [-.54,.69,-.48,.00058,3.34,.27,.92],
  songyan: [.45,.54,.74,.00049,3.68,.63,.82],
  grassland: [-.44,.47,.81,.00034,3.30,.45,.83],
  skyline: [.74,.48,-.42,.00037,3.91,.94,.96],
  lock: [-.33,.52,.78,.00050,3.42,.43,.79],
  tsukuda: [.48,.60,-.65,.00043,3.38,.27,.82],
  toyosu: [.53,.49,.71,.00038,3.47,.61,.90],
  rail: [.57,.68,-.55,.00052,3.63,.48,.84],
  wakasu: [-.52,.49,.70,.00030,3.60,.54,.82],
  aomi: [.61,.39,-.71,.00045,3.91,.99,.91],
};

// 3 m per texel. R is contact occlusion, G projects the skyline past the real-time shadow map.
const GRID=512, STEP=3;
export function stampBlocks(data,boxes,sun) {
  data.fill(0);
  for(const b of boxes){
    if(b.bottom>1 || b.on===false || b.bld?.st || b.top<4 || b.x1-b.x0<5 || b.z1-b.z0<5)continue;
    const cx=(b.x0+b.x1)*.5, cz=(b.z0+b.z1)*.5;
    const w=(b.x1-b.x0)*.5, d=(b.z1-b.z0)*.5;
    const h=Math.min(b.top,105)/sun.y, sx=-sun.x*h, sz=-sun.z*h;
    const radius=Math.min(11,3+b.top*.16);
    const start=(x)=>Math.max(0,Math.floor((x-radius)/STEP+GRID/2));
    const end=(x)=>Math.min(GRID,Math.ceil((x+radius)/STEP+GRID/2));
    const x0=start(b.x0+Math.min(sx,0)), x1=end(b.x1+Math.max(sx,0));
    const z0=start(b.z0+Math.min(sz,0)), z1=end(b.z1+Math.max(sz,0));
    const slopeX=1/(sx||.0001), slopeZ=1/(sz||.0001);
    for(let j=z0;j<z1;j++){
      const z=(j+.5-GRID/2)*STEP-cz, dz=Math.max(0,Math.abs(z)-d);
      const near=Math.max(0,(z-Math.sign(slopeZ)*d)*slopeZ),far=Math.min(1,(z+Math.sign(slopeZ)*d)*slopeZ);
      for(let i=x0;i<x1;i++){
        const k=(j*GRID+i)*2, x=(i+.5-GRID/2)*STEP-cx, dx=Math.max(0,Math.abs(x)-w);
        const gap=dx*dx+dz*dz;
        if(gap<radius*radius)data[k]=Math.max(data[k],255*(1-Math.sqrt(gap)/radius));
        const enter=Math.max(near,(x-Math.sign(slopeX)*w)*slopeX);
        if(enter<Math.min(far,(x+Math.sign(slopeX)*w)*slopeX))data[k+1]=Math.max(data[k+1],255-88*enter);
      }
    }
  }
}

function receiveShadows(m,atlas){
  // The Taipei batches retain some materials across restarts. Hook each material just once.
  const compile=m.onBeforeCompile,key=m.customProgramCacheKey();
  m.customProgramCacheKey=()=>key+'-district-shadow';
  m.onBeforeCompile=shader=>{
    compile.call(m,shader);
    shader.uniforms.blockShade={value:atlas};
    shader.fragmentShader='uniform sampler2D blockShade;\n'+shader.fragmentShader.replace('#include <lights_fragment_end>',`#include <lights_fragment_end>
    #if defined(USE_FOG) && defined(STANDARD)
      {
        vec2 blockUV=vFogWorld.xz/${(GRID*STEP).toFixed(1)}+.5;
        vec2 block=texture2D(blockShade,blockUV).rg;
        float atStreet=(1.-smoothstep(1.,11.,vFogWorld.y))*(1.-smoothstep(.48,.5,max(abs(blockUV.x-.5),abs(blockUV.y-.5))));
        float broad=block.g*smoothstep(136.,225.,vFogDepth)*atStreet;
        float contact=block.r*atStreet;
        reflectedLight.indirectDiffuse*=1.-.43*contact;
        reflectedLight.directDiffuse*=1.-.61*broad;
        reflectedLight.directSpecular*=1.-.72*broad;
      }
    #endif`);
  };
}

export function cityLight(){
  const atlas=new THREE.DataTexture(new Uint8Array(2*GRID*GRID),GRID,GRID,THREE.RGFormat);
  atlas.magFilter=atlas.minFilter=THREE.LinearFilter;
  const bound=new WeakSet();
  let dirty=false;
  function rebuild(world){
    stampBlocks(atlas.image.data,world.boxes,world.lightDir);
    atlas.needsUpdate=true;
    dirty=false;
  }
  return {
    aim(world){
      const shot=daylight[world.fieldRoute?.district];
      if(shot)world.lightDir.set(shot[0],shot[1],shot[2]).normalize();
    },
    illuminate(world){
      const shot=daylight[world.fieldRoute?.district], sky=world.skyDome.material.uniforms;
      const warm=shot?.[5]||0;
      world.scene.fog.color.copy(world.fogColor);
      sky.gain.value=world.skyGain;
      if(shot){
        world.scene.fog.density=shot[3];
        world.sun.intensity=shot[4];
        world.sun.color.setRGB(1,.995-.18*warm,.995-.40*warm);
        world.hemi.intensity=shot[6];
        world.scene.environmentIntensity=.56-.06*warm;
        sky.gain.value*=1.0-.19*warm;
        world.scene.fog.color.multiplyScalar(.84+.10*warm);
        world.scene.fog.color.b*=1.12-.33*warm;
        world.scene.fog.color.r*=.95+.22*warm;
      }
      sky.fogCol.value.copy(world.scene.fog.color);
    },
    prepare(world){
      if(!daylight[world.fieldRoute?.district])return;
      rebuild(world);
      world.fieldGroup.traverse(o=>{
        const m=o.material;
        if(!o.receiveShadow || !m?.isMeshStandardMaterial || !m.fog || m.transparent || o.userData.fieldTree || bound.has(m))return;
        receiveShadows(m,atlas);
        bound.add(m);
      });
    },
    invalidate(){dirty=true;},
    update(world){if(dirty && daylight[world.fieldRoute?.district])rebuild(world);},
  };
}
