// 使用公尺座標，讓道路分段處的磨耗與補丁連續。沿用現有瀝青、法線和陰影。
export function streetSurface(material,layout='plain'){
  const compile=material.onBeforeCompile,key=material.customProgramCacheKey();
  const grid=layout==='tokyo'||layout==='kl'||layout==='penang',tokyo=layout==='tokyo';
  const lanes=grid?`
    vec2 gridDist=abs(mod(stP+vec2(80.,${tokyo?'20.':'80.'}),160.)-80.);
    float across=min(gridDist.x,gridDist.y),along=max(gridDist.x,gridDist.y);
    float edge=${tokyo?'11.':'14.'},lane=edge*.47;
    float span=smoothstep(edge,edge+.3,along)*step(.08,vFogWorld.y);
    float d=abs(mod(across,lane)-lane*.5);
    float tracks=1.-smoothstep(.17,.7,abs(d-1.05+stWear*.21));
    float stripe=step(edge+5.,along)*stBand(across-lane,.094,pixel)*stBand(mod(along,10.)-5.,2.1,pixel);
    float curb=stBand(across-edge+.32,.27,pixel);
    float stCover=stBand(mod(along,20.)-9.,.57,pixel)*curb;
    float grate=stCover*(.6+.34*cos(along*46.)*(1.-smoothstep(.02,.13,pixel)));
    diffuseColor.rgb*=1.-span*(tracks*.21+.25*curb+grate);
    roughnessFactor-=span*(.085*tracks+.14*stCover);
    ${tokyo?'':`
    float bars=stBand(along-17.8,1.82,pixel)*stBand(mod(across+.81,1.62)-.81,.41,pixel)*step(across,12.);
    float stopBar=stBand(along-21.,.23,pixel)*step(across,12.);
    stripe=max(stripe*step(22.,along),max(bars,stopBar));
    float yellow=stBand(across-${layout==='penang'?'11.8':'13.1'},.107,pixel);
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.64,.405,.064),yellow*span*stPaint);`}
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.63,.62,.53),stripe*span*stPaint);
  `:'';
  material.onBeforeCompile=shader=>{
    compile.call(material,shader);
    shader.fragmentShader=shader.fragmentShader.replace('#include <common>',`#include <common>
      float stBand(float d,float w,float aa){
        return (1.-smoothstep(w-aa,w+aa,abs(d)))*min(1.,w*1.6/aa);
      }`).replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
      #if defined(USE_FOG) && defined(USE_MAP)
        {
        vec2 stP=vFogWorld.xz;
        float pixel=max(.002,max(length(dFdx(stP)),length(dFdy(stP)))*.58);
        vec3 stScan=texture2D(map,mat2(.12,.083,-.083,.12)*stP).rgb;
        float stWear=clamp((stScan.g-.09)*4.,-.32,.48);
        float stPaint=clamp(.72+stWear,.33,.92);
        vec2 stCell=stP/vec2(7.8,13.4);
        float seed=fract(sin(dot(floor(stCell),vec2(13.21,73.71)))*17234.);
        vec2 patchDist=abs(fract(stCell)-.5)*vec2(7.8,13.4)-vec2(1.1+seed,.9+seed*3.);
        float joint=max(patchDist.x,patchDist.y)+stWear*.076;
        float repair=step(.78,seed)*(1.-smoothstep(-pixel,pixel,joint));
        float tar=step(.78,seed)*stBand(joint,.042,pixel);
        diffuseColor.rgb=mix(diffuseColor.rgb,stScan*.76+vec3(.019,.021,.022),${grid?'.53':'.32'});
        diffuseColor.rgb*=1.+stWear*.33-repair*.16-tar*.42;
        roughnessFactor=clamp(roughnessFactor+.1*stWear-.10*repair-.20*tar,.46,.96);
        ${lanes}
        }
      #endif`);
  };
  material.customProgramCacheKey=()=>key+'-street-'+layout;
  return material;
}

// 錯縫石板按實際尺寸排列，遠處淡去細縫，避免移動時閃爍。
export function sidewalkSurface(material){
  const compile=material.onBeforeCompile,key=material.customProgramCacheKey();
  material.onBeforeCompile=shader=>{
    compile.call(material,shader);
    shader.fragmentShader=shader.fragmentShader.replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
      #ifdef USE_FOG
      {
        vec2 cell=vFogWorld.xz/vec2(.86,.46);
        vec2 pixel=max(fwidth(cell),vec2(.002));
        cell.x+=.5*mod(floor(cell.y),2.);
        vec2 d=.5-abs(fract(cell)-.5);
        vec2 seam=1.-smoothstep(vec2(.012)-pixel,vec2(.012)+pixel,d);
        float fade=1.-smoothstep(.10,.64,max(pixel.x,pixel.y));
        float tone=fract(sin(dot(floor(cell),vec2(67.12,13.73)))*29834.);
        diffuseColor.rgb*=1.+fade*((tone-.5)*.21-.46*max(seam.x,seam.y));
        roughnessFactor-=.12*tone*fade;
      }
      #endif`);
  };
  material.customProgramCacheKey=()=>key+'-sidewalk';
  return material;
}
