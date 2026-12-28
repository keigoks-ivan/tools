import * as THREE from 'three';
// Each row maps local x,z (metres in the mission) to east or north in the source image.
const frames={
  arcade:[[-4,0,-500],[0,4,-1200]],
  river:[[-1.68,-3.64,-4900],[3.64,-1.68,5600]],
  beitou:[[-3,0,-705],[0,3,7450]],
  songyan:[[-4,0,4630],[0,4,-2780]],
  grassland:[[-2,0,5940],[0,2,10900]],
  skyline:[[4,0,5300],[0,-4,-1890]],
};
// Mapzen Terrarium z10, NASA SRTM. Signed little-endian metres, south-to-north rows.
// Grid centred at 25.069 N, 121.515 E. 161 samples at 250 m cover a 40 km square.
export async function loadBasin(){
  const response=await fetch(new URL('./basin.bin',import.meta.url));
  if(!response.ok)throw Error('無法載入台北盆地高程');
  const data=new DataView(await response.arrayBuffer());
  if(data.byteLength!==161*161*2)throw Error('台北盆地高程格式錯誤');
  const get=(x,z)=>data.getInt16((z*161+x)*2,true);
  const sample = (x,z,district)=>{
    const [east,north]=frames[district] || frames.arcade;
    const coord=row=>Math.max(0,Math.min(159.999,80+(x*row[0]+z*row[1]+row[2])/250));
    const u=coord(east),v=coord(north),i=Math.floor(u),j=Math.floor(v),a=u-i,b=v-j;
    const elevation=(get(i,j)*(1-a)+get(i+1,j)*a)*(1-b)+(get(i,j+1)*(1-a)+get(i+1,j+1)*a)*b;
    return Math.max(0,elevation-5)*.66;
  };
  // Resolve each reference to the high point of its own summit neighbourhood on this grid.
  const peaks=[[121.553,25.171,'陽明山・七星山'],[121.52139,25.17611,'陽明山・大屯山']].map(([lon,lat,name])=>{
    const ci=Math.round(80+(lon-121.515)*100720/250),cj=Math.round(80+(lat-25.069)*111195/250);
    let hi=-Infinity,east,north;
    for(let j=cj-2;j<=cj+2;j++)for(let i=ci-2;i<=ci+2;i++)if(get(i,j)>hi){hi=get(i,j);east=(i-80)*250;north=(j-80)*250;}
    return {name,east,north};
  });
  sample.peaks=district=>peaks.map(({name,east,north})=>{
    const [e,n]=frames[district],det=e[0]*n[1]-e[1]*n[0];
    const dx=east-e[2],dz=north-n[2];
    const x=(dx*n[1]-dz*e[1])/det,z=(e[0]*dz-n[0]*dx)/det;
    return {name,p:new THREE.Vector3(x,sample(x,z,district)+8,z)};
  });
  return sample;
}

export function basinSurface(A){
  const material=new THREE.MeshStandardMaterial({map:A.grassD,normalMap:A.grassN,roughness:.97});
  const pasture={value:0},imagery={value:null},east={value:new THREE.Vector3()},north={value:new THREE.Vector3()};
  material.userData.setBasinView=(district,texture)=>{
    pasture.value=district==='grassland'?1:0;
    const frame=frames[district];
    east.value.fromArray(frame[0]);north.value.fromArray(frame[1]);imagery.value=texture;
  };
  material.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,{crowns:A.forestCanopy,imagery,east,north,pasture});
    shader.vertexShader='varying vec3 basinPos; varying vec3 basinNormal;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nbasinPos=position;basinNormal=normal;');
    shader.fragmentShader='uniform float pasture;uniform sampler2D crowns,imagery;uniform vec3 east,north;varying vec3 basinPos;varying vec3 basinNormal;\nfloat gh(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}\nfloat gn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(gh(i),gh(i+vec2(1,0)),f.x),mix(gh(i+vec2(0,1)),gh(i+vec2(1,1)),f.x),f.y);}\nfloat gf(vec2 p){return gn(p)*.5+gn(p*2.1+7.)*.3+gn(p*4.3+3.)*.2;}\n'+shader.fragmentShader.replace('#include <map_fragment>',`
      vec2 p=basinPos.xz;
      float grove=texture2D(crowns,p/549.0).g;
      vec2 crownUv=p/146.0 + normalize(basinNormal).xz*.21 + vec2(grove*.24);
      vec3 clumps=texture2D(crowns,crownUv).rgb;
      float canopy=clamp(dot(clumps,vec3(.21,.61,.18))*2.8,.12,1.0);
      vec3 green=mix(vec3(.033,.077,.065),vec3(.12,.185,.112),canopy);
      green*=.72+.54*grove;
      // 兩個角度、兩種大小交錯的草地，再加上乾草、踩出來的泥地與遠處的明暗
      vec2 gq=mat2(.8,.6,-.6,.8)*p;
      float mixG=smoothstep(.36,.64,gn(p/3.7)*.5+gn(p/11.3)*.5),macro=gf(p/140.),dry=gf(p/47.+7.);
      // 樹冠：兩種大小，加上朝光面與背光面的明暗、山溝的深色，遠看才有起伏
      float reach=length(basinPos-cameraPosition),fineT=1.-smoothstep(500.,1500.,reach);
      vec2 cq=p/52.+vec2(grove*.3),lean=vec2(.0085,.0062);
      float c0=texture2D(crowns,cq).g,c1=texture2D(crowns,cq+lean).g,b0=texture2D(crowns,p/173.+.4).g,b1=texture2D(crowns,p/173.+.4+lean).g;
      float relief=clamp((c0-c1)*3.4*fineT+(b0-b1)*3.2,-.55,.8),gully=gf(vec2(dot(p,vec2(.8,.6)),dot(p,vec2(-.6,.8))*.38)/83.);
      green*=(1.+relief)*mix(.42,.98,smoothstep(.28,.70,gully))*vec3(1.06,.96,.74);
      green=mix(green,green*vec3(1.42,1.20,.62),smoothstep(.55,.72,gf(p/61.+19.))*.55);
      vec3 field=mix(texture2D(map,p/5.).rgb,texture2D(map,gq/7.3+.37).rgb,mixG)*1.30;
      field=mix(vec3(dot(field,vec3(.3,.6,.1))),field,.82)*mix(.70,1.20,macro);
      field=mix(field,field*vec3(1.45,1.16,.88),smoothstep(.44,.66,dry)*(.55+.4*pasture));
      float bare=smoothstep(.60,.70,gf(gq/19.+31.))*(1.-.5*pasture);
      field=mix(field,vec3(.105,.080,.052)*(.6+.8*gn(p*2.3)),bare*.75);
      vec3 earth=mix(field,green,smoothstep(2.0,48.0,basinPos.y));
      if(pasture>.5){
        vec3 slope=normalize(basinNormal);
        vec2 rolling=p*vec2(.0091,.018)+slope.xz*.25;
        float drift=texture2D(crowns,rolling).g;
        vec3 stalk=mix(vec3(.66,1.07,.69),vec3(1.86,1.45,.84),smoothstep(.11,.62,drift+.24*grove));
        float rock=smoothstep(.08,.48,1.-slope.y);
        vec3 grass=field*mix(vec3(1.),stalk,.34)*(.80+.42*drift);
        grass=mix(grass,clumps*.69+vec3(.047,.038,.031),rock*.78);
        earth=mix(earth,grass,1.0-smoothstep(470.0,920.0,length(p)));
      }
      vec3 local=vec3(p,1.0);
      vec2 geoUv=.5+vec2(dot(east,local),dot(north,local))/40000.0;
      float border=max(abs(geoUv.x-.5),abs(geoUv.y-.5));
      float extent=(1.0-smoothstep(.455,.50,border))*smoothstep(540.0,880.0,length(p));
      vec3 landcover=pow(texture2D(imagery,geoUv).rgb,vec3(.75))*1.16;
      // 空照圖只用在平地；山坡上偏白的雲影與房舍改成樹林
      float wood=smoothstep(10.,60.,basinPos.y)*(1.-pasture*.35),pale=smoothstep(.17,.30,dot(landcover,vec3(.3,.6,.1)));
      landcover=mix(landcover,green*1.25+landcover*.10,wood*(.62+.38*pale));
      earth=mix(earth,landcover*(.86+.26*canopy),extent*.95);
      diffuseColor.rgb*=earth;
    `).replace('vec3 mapN = texture2D( normalMap, vNormalMapUv ).xyz * 2.0 - 1.0;',`
      vec3 mapN=mix(texture2D(normalMap,p/5.).xyz,texture2D(normalMap,gq/7.3+.37).xyz,mixG)*2.-1.;
      mapN.xy*=(1.-smoothstep(2.,48.,basinPos.y)*(1.-pasture))*(1.-smoothstep(160.,520.,distance(basinPos,cameraPosition)));
    `).replace('#include <fog_fragment>',`#include <fog_fragment>
      float air=(1.0-exp(-max(0.0,length(basinPos-cameraPosition)-320.0)*.00020))*smoothstep(6.0,70.0,basinPos.y);
      gl_FragColor.rgb=mix(gl_FragColor.rgb,vec3(.40,.53,.60),air*.76);
    `);
  };
  return material;
}
