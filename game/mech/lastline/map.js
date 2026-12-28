// 續作獨立港區：實際可通行的海關、冷藏場、修船棚與貨運碼頭。
// 共用掃描材質；靜態結構按材質合併，海面不建立反射攝影機。
import * as ridgeModule from '../ridge.js';
import * as THREE from 'three';
import { Builder } from '../zero/kit.js';
import { car, carMaterials } from '../zero/props.js';
import { JAPANESE_FONT, PORT_LABELS, civicMaterial, shopMaterial, harborWater, streetGlassMaterial } from '../urban.js';
import { japaneseBuilder } from '../japan.js';
import { kobeStreetDetails, kobeBlockStreets } from '../kobe-street.mjs';
import { buildAutumnTrees } from '../kobe-autumn.js';
import { KOBE_RELIEF, kobeCityHeight } from '../kobe-relief.mjs';
import { kobeHarborScenery, harborWindow } from '../kobe-harbor.mjs';
import { ENCOUNTERS, RELAY_CUSTOMS, RELAY_RESTORE } from './script.js';
import { createConvoy } from './convoy.js';
import { portJourney } from './port-journey.mjs';
import { kitanoBuilder, kitanoSignMaterial, kitanoSignUV } from '../kobe-kitano.js';
import { kitanoGardenMaterial } from '../kobe-garden.mjs';
import { kitanoHeritageMaterial } from '../kobe-heritage.mjs';

export const SHORE = 680;
// 同一張單通道遮蔽圖供兩種尺度使用，換成機甲時依新路線重投影一次。
// 使用實際碰撞外框，牆腳、機械底座與成排貨櫃在陰影距離外仍有接地感。
function yardShade() {
  const size=512, data=new Uint8Array(size*size);
  const texture=new THREE.DataTexture(data,size,size,THREE.RedFormat);
  texture.minFilter=texture.magFilter=THREE.LinearFilter;
  texture.name='lastline-yard-shade';
  const region=new THREE.Vector4();
  const bake=(boxes,mech=false)=>{
    data.fill(0);
    const x0=mech?-28:-248,z0=mech?-602:-248,step=mech?1.66:.75;
    region.set(x0,z0,1/(step*size),mech?1:0);
    for(const b of boxes) {
      const height=b.top??b.y1;
      if(b.dead||b.noMove||b.y0>.52||height<.48||b.x1-b.x0>150||b.z1-b.z0>150)continue;
      const soft=Math.min(mech?9:2.3,.86+height*.22);
      const xa=Math.max(0,Math.floor((b.x0-soft-x0)/step)), xb=Math.min(size,Math.ceil((b.x1+soft-x0)/step));
      const za=Math.max(0,Math.floor((b.z0-soft-z0)/step)), zb=Math.min(size,Math.ceil((b.z1+soft-z0)/step));
      const strength=height>3?220:156;
      for(let j=za;j<zb;j++){
        const z=z0+(j+.5)*step,dz=Math.max(0,b.z0-z,z-b.z1);
        for(let i=xa;i<xb;i++){
          const x=x0+(i+.5)*step,dx=Math.max(0,b.x0-x,x-b.x1);
          const shade=Math.max(0,1-Math.sqrt(dx*dx+dz*dz)/soft),k=j*size+i;
          data[k]=Math.max(data[k],strength*shade*shade);
        }
      }
    }
    texture.needsUpdate=true;
  };
  return {texture,region,bake};
}

export function buildMap(scene, mats, solid, PL, A, world) {
  // 港區地坪共用既有掃描圖；道路、排水與標線在同一個材質內，沒有反射攝影機。
  const ground = mats.floor.clone(), compileFloor = mats.floor.onBeforeCompile;
  ground.name = 'harbor-ground'; ground.userData.tile = mats.floor.userData.tile || 4;
  const contactAtlas=yardShade();
  const medicalBay = { value: 1 };
  ground.onBeforeCompile = sh => {
    compileFloor(sh);
    Object.assign(sh.uniforms, { medicalBay, yardAO:{value:contactAtlas.texture}, yardRect:{value:contactAtlas.region}, portAsphalt: { value: A.asphD }, portAsphaltN: { value: A.asphN } });
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vPort;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvPort=(modelMatrix*vec4(transformed,1.0)).xz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      varying vec2 vPort; uniform float medicalBay; uniform sampler2D portAsphalt, portAsphaltN, yardAO; uniform vec4 yardRect;
      float portLine(float d, float width) { float aa=max(fwidth(d),.001); return 1.0-smoothstep(width-aa,width+aa,d); }
      float portRange(float x, float a, float b) { return smoothstep(a-.3,a+.3,x)*(1.0-smoothstep(b-.3,b+.3,x)); }`)
      .replace('#include <map_fragment>', `#include <map_fragment>
        float roadH=portLine(abs(vPort.y+120.0),12.0)*portRange(vPort.x,174.0,612.0);
        float roadV=portLine(abs(vPort.x-360.0),12.0)*portRange(vPort.y,-372.0,120.0);
        float roadNorth=portLine(abs(vPort.y+360.0),12.0)*portRange(vPort.x,114.0,612.0);
        float roadYard=portLine(abs(vPort.x-126.0),12.0)*portRange(vPort.y,-532.0,-348.0);
        float roadDike=portLine(abs(vPort.y+520.0),12.0)*portRange(vPort.x,92.0,661.0);
        roadNorth=max(roadNorth,max(roadYard,roadDike));
        float roadExit=portLine(abs(vPort.x-600.0),12.0)*portRange(vPort.y,-580.0,290.0);
        float roadCross=portLine(abs(vPort.y-120.0),12.0)*portRange(vPort.x,348.0,612.0);
        float roadOld=portLine(abs(vPort.y+240.0),6.0)*portRange(vPort.x,-234.0,-144.0);
        float portRoad=max(roadOld,max(roadNorth,max(max(roadH,roadV),max(roadExit,roadCross))));
        vec2 panel=mod(vPort+vec2(2.0,3.0),vec2(6.0,8.0));
        float joint=max(portLine(min(panel.x,6.0-panel.x),.018),portLine(min(panel.y,8.0-panel.y),.018))*(1.0-portRoad);
        vec3 asphalt=mix(texture2D(portAsphalt,vPort/2.8).rgb*.62,vec3(.075,.078,.079),.28);
        vec3 pavement=mix(sampledDiffuseColor.rgb,asphalt,portRoad);
        float oldWalk=portRange(vPort.x,-234.0,-144.0)*portRange(abs(vPort.y+240.0),6.0,8.2);
        float customsApron=portRange(vPort.x,-218.0,-146.0)*portRange(vPort.y,-234.0,-205.5)*(1.0-portRoad);
        float warehouseWalk=portRange(vPort.x,-218.0,-146.0)*portRange(vPort.y,-234.0,-229.5);
        float promenade=portRange(vPort.x,514.0,678.0)*portRange(vPort.y,314.0,477.0);
        float footPaving=max(oldWalk,max(warehouseWalk,promenade));
        vec2 paver=vec2(vPort.x+mod(floor(vPort.y/.3),2.0)*.3,vPort.y),cell=mod(paver,vec2(.6,.3));
        float seam=max(portLine(min(cell.x,.6-cell.x),.004),portLine(min(cell.y,.3-cell.y),.004));
        float stoneTone=fract(sin(dot(floor(paver/vec2(.6,.3)),vec2(127.1,311.7)))*43758.5453);
        vec3 stone=vec3(.24,.235,.21)*(.86+stoneTone*.23)*(1.0-seam*.23);
        stone*=mix(1.0,.62,warehouseWalk);
        pavement=mix(pavement,sampledDiffuseColor.rgb*.27,customsApron);
        pavement=mix(pavement,stone,footPaving);joint*=1.0-footPaving;
        diffuseColor.rgb/=max(sampledDiffuseColor.rgb,vec3(.005));
        float replacedSurface=max(customsApron,max(portRoad,footPaving));
        diffuseColor.rgb/=mix(vec3(1.0),max(diffuse,vec3(.01)),replacedSurface);
        diffuseColor.rgb*=pavement*(1.0-joint*.38);
        float tyre=max(roadH*portLine(abs(abs(vPort.y+120.0)-3.2),.55),roadV*portLine(abs(abs(vPort.x-360.0)-3.2),.55));
        tyre=max(tyre,max(roadExit*portLine(abs(abs(vPort.x-600.0)-3.2),.55),roadCross*portLine(abs(abs(vPort.y-120.0)-3.2),.55)));
        float damp=portRoad*smoothstep(.18,.73,sin(vPort.x*.23+sin(vPort.y*.19))*cos(vPort.y*.13)+sampledDiffuseColor.g);
        // 裝卸坪與露天通道留有碎水膜，室內地板仍乾燥。沿用既有掃描與風化雜訊。
        float yard=max(customsApron,portRange(vPort.x,-220.,-149.)*portRange(vPort.y,-130.,-78.));
        yard=max(yard,portRange(vPort.x,-113.,-95.)*portRange(vPort.y,-128.,-80.));
        yard=max(yard,portRange(vPort.x,-109.,80.)*portRange(vPort.y,-79.,52.)*
          (1.-portRange(vPort.x,10.,36.)*portRange(vPort.y,-51.,-23.)));
        vec3 film=texture2D(grimeMap,vPort*.024).rgb;
        float water=yard*smoothstep(.435,.59,film.r*.65+film.b*.35+sampledDiffuseColor.r*.24);
        diffuseColor.rgb*=1.0-tyre*.16-damp*.20;
        diffuseColor.rgb*=mix(vec3(1.),vec3(.44,.51,.58)*(1.-.50*water),yard);
        // 通訊室高窗倒影。把視線鏡射回西牆，再用水面紋理打散窗格。
        vec3 reflected=vec3(0.);
        if(water>.001 && vPort.x< -149. && cameraPosition.x<vPort.x){
          float t=(-149.-vPort.x)/max(vPort.x-cameraPosition.x,.001);
          vec2 hit=vec2(vPort.y+(vPort.y-cameraPosition.z)*t,cameraPosition.y*t)+(film.gb-.5)*vec2(1.1,4.2)+vec2(0.,(sampledDiffuseColor.g-.25)*3.8);
          float span=abs(hit.x+100.);
          float row=max(portRange(span,7.,10.95),portRange(span,17.,20.95))*portRange(hit.y,3.3,5.4);
          float broken=smoothstep(.25,.64,film.b+.12*film.r+.25*sampledDiffuseColor.g);
          float pane=.5+.5*smoothstep(.0,.12,abs(mod(span-7.,.78)-.39));
          reflected=vec3(.37,.17,.058)*water*row*broken*pane;
        }
        // 海關門口兩盞工作燈在濕地的倒影。沿鏡射方向投到入口，讓水痕把色帶打散。
        if (customsApron>.01) {
          vec2 local=vPort+vec2(180.,205.);
          float side=abs(local.x);
          float bayLine=portLine(abs(side-5.4),.079)*portRange(local.y,-23.,0.);
          float stripe=portLine(abs(mod(local.y+local.x*.46,1.44)-.72),.146)
            *portRange(side,5.4,6.83)*portRange(local.y,-23.,0.);
          float worn=smoothstep(.21,.77,film.b+.32*sampledDiffuseColor.r);
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.53,.30,.058),.84*worn*max(bayLine,stripe)*customsApron);
          if(water>.001 && cameraPosition.z<vPort.y) {
            float t=(-205.8-vPort.y)/max(.01,vPort.y-cameraPosition.z);
            vec2 hit=vec2(local.x+(vPort.x-cameraPosition.x)*t,cameraPosition.y*t-3.65);
            hit+=(film.rb-.5)*vec2(1.4,3.8)+(sampledDiffuseColor.rb-.16)*vec2(1.25,3.);
            float shape=1.-smoothstep(.43,1.48,abs(abs(hit.x)-6.5)+.16*abs(hit.y));
            reflected+=mix(vec3(.17,.41,.59),vec3(.91,.32,.044),step(0.,hit.x))*shape*water*(.33+.67*worn);
          }
          if(medicalBay>0.5) {
            // 僅在兩輛車仍停靠時投地面接觸影。
            vec2 d1=abs(vPort+vec2(187.,221.))-vec2(1.66,4.98);
            vec2 d2=abs(vPort+vec2(194.2,225.))-vec2(1.66,4.98);
            float shade=smoothstep(-.12,.84,min(max(d1.x,d1.y),max(d2.x,d2.y)));
            diffuseColor.rgb*=mix(.19,1.,shade);
            reflected*=shade;
          }
        }
        // 冷藏站拉門與修船棚吊燈。把燈位投在地坪上，水漬分割高光。
        vec3 fill=vec3(0.);
        if(vPort.x>-95. && vPort.x< -40. && vPort.y>-128. && vPort.y< -80.){
          vec2 local=vPort+vec2(66.,104.);
          float dx=abs(mod(local.x+5.5,11.)-5.5);
          float dist=length(vec2(dx,local.y*.61));
          float light=1.-smoothstep(0.,5.8,dist);
          float loadBay=abs(abs(local.y)-11.5);
          float racks=abs(mod(vPort.x+76.5,19.)-9.5);
          float edgeLamp=1.-smoothstep(1.,6.,length(vec2(racks,loadBay)));
          float lane=portLine(abs(abs(local.y)-4.9),.104);
          float bars=portLine(abs(mod(local.x+local.y*.52,1.5)-.75),.19)*portRange(abs(local.y),4.9,6.3);
          float wear=smoothstep(.20,.75,film.b+sampledDiffuseColor.r*.45);
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.56,.32,.058),max(lane,bars)*wear*.84);
          diffuseColor.rgb*=.72+light*.48+edgeLamp*.28;
          fill=vec3(.039,.073,.095)*light+vec3(.058,.114,.152)*edgeLamp;
          float sourceX=vPort.x+(vPort.x-cameraPosition.x)*6.45/max(cameraPosition.y,.2);
          float sourceZ=vPort.y+(vPort.y-cameraPosition.z)*6.45/max(cameraPosition.y,.2);
          float reflection=(1.-smoothstep(.15,.83,abs(mod(sourceX+5.5,11.)-5.5)))*portRange(sourceX,-89.,-43.)*portRange(sourceZ,-105.3,-102.7);
          fill+=vec3(.23,.37,.42)*reflection*wear;
          water=max(water,wear*.45);
        }
        if(vPort.x>10. && vPort.x<70. && vPort.y>52. && vPort.y<112.){
          vec2 local=vPort-vec2(40.,103.);
          float apron=length(local*vec2(.86,1.2));
          float bay=abs(abs(local.x)-13.);
          float spot=1.-smoothstep(0.,13.,length(vec2(bay,abs(mod(vPort.y-6.,12.)-6.))));
          float wash=1.-smoothstep(0.,14.,apron);
          fill=vec3(.042,.066,.087)*spot+vec3(.087,.108,.139)*wash;
          float mech=1.-smoothstep(.3,3.5,length(vec2(abs(local.x)-2.8,local.y*.76)));
          diffuseColor.rgb*=1.-mech*.81;
          fill*=1.-mech*.88;
          water=max(water,smoothstep(.4,.74,film.b+.14*sampledDiffuseColor.g)*.75);
        }
        if(vPort.x>90.){
          float trace=portLine(abs(abs(mod(vPort.y+60.,120.)-60.)-3.2),.68);
          float skid=portLine(abs(abs(vPort.y+520.)-3.2),.65);
          float pool=smoothstep(.54,.84,film.b*.26+film.r*.74+sampledDiffuseColor.g*.17);
          float apron=portRange(vPort.x,106.,595.)*portRange(vPort.y,-575.,-272.);
          float edge=min(abs(abs(vPort.y+520.)-16.),abs(abs(vPort.y+360.)-16.));
          float grate=portLine(edge,.38)*step(.25,mod(vPort.x,.56));
          float lines=portLine(abs(edge-3.),.17)*portRange(mod(vPort.x,22.),1.,17.);
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.036,.042,.046),grate*apron);
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.52,.43,.23),lines*apron*.68);
          float dampYard=.32+.68*pool;
          diffuseColor.rgb*=mix(vec3(1.),vec3(.41,.49,.54),.59*dampYard);
          diffuseColor.rgb*=1.-portRoad*max(trace,skid)*.21;
          water=max(water,pool*.57);
          fill+=vec3(.009,.015,.021)*pool*pool;
        }
        vec2 shadeUV=(vPort-yardRect.xy)*yardRect.z;
        vec2 inside=min(shadeUV,1.-shadeUV);
        float contact=1.-texture2D(yardAO,shadeUV).r*smoothstep(0.,.01,min(inside.x,inside.y));
        diffuseColor.rgb*=contact;
        reflected=(reflected+fill)*contact;
        // 沿裝卸坪兩側標記舊引導線，積水與磨損打散漆面。
        float lane=portLine(abs(abs(vPort.y+100.)-5.4),.075)*portRange(vPort.x,-205.,-149.);
        float internal=portLine(abs(abs(vPort.x+180.)-5.4),.08)*portRange(vPort.y,-205.,-130.);
        float wear=smoothstep(.27,.68,film.b+sampledDiffuseColor.r*.5);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.45,.28,.085),.8*wear*max(lane,internal));
        // 岸邊長排水溝與鋼格柵；以實際尺寸繪製，遠處由導數抗鋸齒。
        float drain=portLine(abs(vPort.x-623.0),.22);
        float grate=portLine(abs(mod(vPort.y,.32)-.16),.025);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.025,.032,.034),drain*(1.0-grate*.65));
        float edge=max(roadOld*portLine(abs(abs(vPort.y+240.0)-5.45),.06),max(roadExit*portLine(abs(abs(vPort.x-600.0)-10.8),.09),roadH*portLine(abs(abs(vPort.y+120.0)-10.8),.09)));
        vec2 bay=mod(vPort-vec2(215.0,-66.0),vec2(20.0,26.0));
        float loading=portRange(vPort.x,215.0,525.0)*portRange(vPort.y,-66.0,64.0)*(1.0-portRoad);
        float paint=max(edge,loading*max(portLine(min(bay.x,20.0-bay.x),.07),portLine(min(bay.y,26.0-bay.y),.07)));
        diffuseColor.rgb=mix(diffuseColor.rgb,mix(vec3(.43,.30,.07),vec3(.51,.52,.47),roadOld),paint*.75);`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        roughnessFactor=mix(roughnessFactor,.91-.33*damp-.1*tyre,portRoad);
        roughnessFactor=mix(roughnessFactor,.83,footPaving);
        roughnessFactor=mix(roughnessFactor,.82,paint);
        roughnessFactor=mix(roughnessFactor,.32,water);`)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=reflected;')
      .replace('#include <opaque_fragment>', 'outgoingLight-=reflectedLight.directSpecular*yard*.84;\n#include <opaque_fragment>')
      .replace('vec3 mapN = texture2D( normalMap, vNormalMapUv ).xyz * 2.0 - 1.0;', `vec3 mapN = texture2D( normalMap, vNormalMapUv ).xyz * 2.0 - 1.0;
        mapN=mix(mapN,(texture2D(portAsphaltN,vPort/2.8).xyz*2.0-1.0)*vec3(.2,.2,1.0),portRoad);mapN.xy*=mix(1.0,.14,max(footPaving,water));`);
  };
  ground.customProgramCacheKey = () => 'harbor-ground-v9';
  mats = { ...mats, portGround: ground, portGlass: streetGlassMaterial() };
  // 工業燈與窗格共用玻璃桶，以 HDR 頂點色標記實際發光的燈片。
  const compileGlass=mats.portGlass.onBeforeCompile;
  mats.portGlass.onBeforeCompile=sh=>{
    compileGlass(sh);
    sh.fragmentShader=sh.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      if(max(vColor.r,vColor.b)>2.){
        float transmission=.72+.19*sgRear+.09*sgSlat;
        totalEmissiveRadiance+=vColor.rgb*transmission*mix(.32,.84,smoothstep(4.,9.,vColor.r));
      }`);
  };
  mats.portGlass.customProgramCacheKey=()=> 'port-glass-worklights-v1';
  // 貨櫃、起重機與屋面是塗裝鋼材：漆面使用非金屬反射，保留原掃描與風化。
  for (const key of ['metal', 'corr', 'rust']) {
    const original = mats[key], painted = original.clone();
    painted.onBeforeCompile = original.onBeforeCompile;
    painted.metalnessMap = null; painted.metalness = key === 'rust' ? .18 : .08;
    painted.color.set(0xe1e2df); mats[key] = painted;
  }
  mats.civic = civicMaterial();
  mats.sign = shopMaterial();
  mats.landmarkPaint = new THREE.MeshStandardMaterial({ color: 0xffffff, normalMap: mats.concrete.normalMap, normalScale: new THREE.Vector2(.12, .12), roughness: .78, metalness: 0, vertexColors: true });
  mats.landmarkPaint.userData.tile = 2;
  mats.kitanoSigns=kitanoSignMaterial();
  mats.kitanoGarden=kitanoGardenMaterial();
  mats.kitanoHeritage=kitanoHeritageMaterial();
  const b = new Builder(mats, solid);
  const portMat=col=>col[4]===8?'portGround':col[4]===7?'brick':col[4]===4?'portGlass':col[4]===1?'concrete':col[4]===3?'corr':col[4]===5?'rust':col[4]===2?'metal':'landmarkPaint';
  const portArt={face:(a,c,d,e,col)=>{
    const n=new THREE.Vector3().subVectors(new THREE.Vector3(...c),new THREE.Vector3(...a)).cross(new THREE.Vector3().subVectors(new THREE.Vector3(...d),new THREE.Vector3(...a))).normalize().toArray();
    b.B[portMat(col)].quad(a,c,d,e,n,[1,1,1,1],null,col.slice(0,3));
  }};
  const M = { b, lights: [], zones: {}, marks: {}, targets: {}, items: {}, operationProps: {}, cars: [], layout: 'harbor-v1' };
  const V = (x, z, y = 0) => new THREE.Vector3(x, y, z);
  const metal = [0.54, 0.6, 0.64], paint = [0.3, 0.44, 0.49];
  const box = (mat, x0, x1, y0, y1, z0, z1, o = {}) => b.block(mat, x0, x1, y0, y1, z0, z1, { ground: Math.min(0, y0), skip: y0 <= .05 ? 'ny' : '', ...o });
  // 置中的高幾何不能套用 Builder 的底部原點明暗，否則下半部會出現負值顏色。
  const mesh = (mat, g, x, y, z, ry = 0, o = {}) => b.mesh(mat, g, x, y, z, ry, { shade: () => 1, ...o });
  const beam = (a, c, r = .08, mat = 'metal', tint = metal) => {
    const p = new THREE.Vector3(...a), q = new THREE.Vector3(...c), d = q.clone().sub(p);
    const g = new THREE.CylinderGeometry(r, r, d.length(), r <= .07 ? 4 : 6, 1, true);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()));
    mesh(mat, g, ...p.add(q).multiplyScalar(.5).toArray(), 0, { tint }); g.dispose();
  };
  const pipe = (x, y, z, r, h, mat = 'metal', tint = metal) => {
    // 小管線與護柱用八邊截面，將三角形預算留給近景。
    const g = new THREE.CylinderGeometry(r, r, h, r <= .3 ? 8 : 16);
    mesh(mat, g, x, y + h / 2, z, 0, { tint }); g.dispose();
  };
  function roof(x0, x1, z0, z1, h, rise, segments = 12) {
    const mid = (x0 + x1) / 2, radius = (x1 - x0) / 2;
    for (let j = 0; j < segments; j++) {
      const a = Math.PI * j / segments, c = Math.PI * (j + 1) / segments;
      const xa = mid - radius * Math.cos(a), xb = mid - radius * Math.cos(c);
      const ya = h + rise * Math.sin(a), yb = h + rise * Math.sin(c);
      b.B.corr.quad([xa, ya, z0], [xa, ya, z1], [xb, yb, z1], [xb, yb, z0],
        [Math.sin((a + c) / 2 - Math.PI / 2), Math.sin((a + c) / 2), 0], [1, 1, 1, 1], null, metal);
      b.B.corr.quad([xb, yb - .12, z0], [xb, yb - .12, z1], [xa, ya - .12, z1], [xa, ya - .12, z0],
        [-Math.sin((a + c) / 2 - Math.PI / 2), -Math.sin((a + c) / 2), 0], [.7, .7, .7, .7], null, metal);
      for (const [z, n] of [[z0, -1], [z1, 1]]) {
        const pts = [[xa, h, z], [xb, h, z], [xb, yb, z], [xa, ya, z]];
        if (n < 0) pts.reverse();
        b.B.corr.quad(...pts, [0, 0, n], [1, 1, 1, 1], null, metal);
        if(x0<100)b.B.corr.quad(...pts.reverse(), [0,0,-n], [.7,.7,.7,.7],null,metal);
      }
      for (const z of [z0, z1]) beam([xa, ya - .15, z], [xb, yb - .15, z], .12);
    }
  }
  function shed(x0, x1, z0, z1, h, doors = 'z', rise = 3, masonry = false) {
    const door = 6, midX = (x0 + x1) / 2, midZ = (z0 + z1) / 2;
    const drydock = x0 === 10 && z0 === 52;
    if (doors === 'z') {
      if (drydock) {
        box('brick', x0, x0 + .45, 0, h, z0, 102);
        box('brick', x0, x0 + .45, 0, h, 107, z1);
        box('brick', x0, x0 + .45, 0, 12.25, 102, 107);
        box('brick', x0, x0 + .45, 14.8, h, 102, 107);
      } else box('brick', x0, x0 + .45, 0, h, z0, z1);
      box('brick', x1 - .45, x1, 0, h, z0, z1);
      for (const z of [z0, z1 - .4]) {
        const width = drydock && z === z0 ? 10 : door;
        const height = drydock && z === z0 ? 22 : Math.min(4.8, h - .4);
        box(masonry ? 'brick' : 'wall', x0, midX - width, 0, h, z, z + .4); box(masonry ? 'brick' : 'wall', midX + width, x1, 0, h, z, z + .4);
        box('metal', midX - width, midX + width, height, h, z, z + .4);
      }
    } else {
      box('wall', x0, x1, 0, h, z0, z0 + .4); box('wall', x0, x1, 0, h, z1 - .4, z1);
      for (const x of [x0, x1 - .4]) {
        box('brick', x, x + .4, 0, h, z0, midZ - door); box('brick', x, x + .4, 0, h, midZ + door, z1);
        box('metal', x, x + .4, Math.min(4.8,h-.4), h, midZ - door, midZ + door);
      }
    }
    if (masonry) {
      // 神戶港舊倉庫的紅磚山牆、深色雙坡屋面與磚造扶壁；門口仍沿用原貨運通道。
      for(const [a,c,ya,yc] of [[x0-.7,midX,h,h+rise],[midX,x1+.7,h+rise,h]]) {
        const n=new THREE.Vector3(ya-yc,c-a,0).normalize().toArray();
        b.B.corr.quad([a,ya,z0-.6],[a,ya,z1+.6],[c,yc,z1+.6],[c,yc,z0-.6],n,[1,1,1,1],null,[.28,.31,.32]);
        b.B.corr.quad([c,yc-.12,z0-.6],[c,yc-.12,z1+.6],[a,ya-.12,z1+.6],[a,ya-.12,z0-.6],n.map(v=>-v),[1,1,1,1],null,[.28,.31,.32]);
      }
      for(const [z,n] of [[z0,-1],[z1,1]]) {
        const p=[[x0,h,z],[x1,h,z],[midX,h+rise,z],[midX,h+rise,z]];if(n<0)p.reverse();
        b.B.brick.quad(...p,[0,0,n],[1,1,1,1]);
        b.B.brick.quad(...p.reverse(),[0,0,-n],[.7,.7,.7,.7]);
        for(let x=x0+2;x<x1;x+=6)if(Math.abs(x-midX)>door+.3) {
          box('brick',x-.18,x+.18,0,h,z-.18,z+.18,{solid:false});
          box('concrete',x-.22,x+.22,h-.22,h,z-.24,z+.24,{solid:false});
        }
      }
    } else roof(x0 - .7, x1 + .7, z0 - .6, z1 + .6, h, rise);
    for (let z = z0 + 2; z < z1; z += 6) for (const x of [x0 + .7, x1 - .7]) {
      box('metal', x - .13, x + .13, 0, h, z - .16, z + .16, { tint: metal });
      beam([x, h - .8, z], [x < midX ? x + 3 : x - 3, h - .15, z], .075);
    }
    box('floor', x0, x1, -.2, 0, z0, z1, { solid: false });
    // 挑簷、排水管與混凝土踢腳，尺寸以公尺計。
    for (const x of [x0, x1]) {
      if(doors==='x')for(const [a,c] of [[z0,midZ-door],[midZ+door,z1]])box('concrete',x-.16,x+.16,0,.55,a,c);
      else box('concrete', x - .16, x + .16, 0, .55, z0, z1);
      beam([x, h, z0], [x, h, z1], .12, 'rust'); pipe(x, 0, z0 + 1, .08, h, 'rust');
    }
    // 工業高窗、窗框與窗台；玻璃共用一個材質，不用住宅立面貼圖。
    const wy = h * .55, wh = Math.min(2.2, h * .22);
    for (const z of [z0 - .012, z1 + .012]) for (let x = x0 + 3; x < x1 - 4; x += 6) {
      if (drydock && z < z0 && x + 4.12 > midX - 10 && x - .12 < midX + 10) continue;
      if (doors === 'z' && Math.abs(x + 2 - midX) < door + 1 && wy < 5) continue;
      if(masonry) {
        harborWindow(portArt,x+2,z,{ry:z<midZ?Math.PI:0,base:wy-.2,spring:wy+1.1,radius:1.1});
        continue;
      }
      // 省下嵌入牆內與被交叉窗框包住的面，留給通訊室設備。
      const back=z<midZ?'pz':'nz';
      b.deco('portGlass', x, x + 4, wy, wy + wh, z - .025, z + .025,{skip:'px nx py ny '+back});
      for (const xx of [x, x + 2, x + 4]) b.deco('metal', xx - .05, xx + .05, wy - .07, wy + wh + .07, z - .06, z + .06, { tint: metal, skip:'py ny '+back });
      for (const y of [wy, wy + wh / 2, wy + wh]) b.deco('metal', x - .07, x + 4.07, y - .05, y + .05, z - .06, z + .06, { tint: metal, skip:'px nx '+back });
      b.deco('concrete', x - .12, x + 4.12, wy - .12, wy - .04, z - .16, z + .16, { skip:back });
    }
    for (let z = z0 + 4; z < z1 - 4; z += 8) {
      const x = midX, y = h + rise;
      b.deco('portGlass', x - 3, x + 3, y + .015, y + .025, z, z + 2);
      for (const xx of [x - 3, x, x + 3]) b.deco('metal', xx - .06, xx + .06, y + .02, y + .1, z - .1, z + 2.1, { tint: metal });
    }
  }
  function container(x, z, tint, y = 0, length = 12.2, covered = false) {
    box('corr', x - 1.22, x + 1.22, y, y + 2.6, z - length / 2, z + length / 2, { tint, skip:covered?'ny py':'ny' });
    for (const dx of [-1.19, 1.19]) for (const dz of [-length / 2, length / 2])
      box('metal', x + dx - .045, x + dx + .045, y, y + 2.64, z + dz - .08, z + dz + .08, { tint: metal, skip: (covered?'py ny ':'ny ') + (dx < 0 ? 'px' : 'nx') + ' ' + (dz < 0 ? 'pz' : 'nz') });
    // 門鎖用四面鋼條，省下小圓柱端蓋與背面，把幾何留給近景作業設備。
    for (const dx of [-.7, .7]) b.deco('metal', x + dx - .025, x + dx + .025, y + .2, y + 2.4, z + length / 2 + .01, z + length / 2 + .06, { tint: metal, skip: 'nz ny py' });
    box('metal', x - 1.2, x + 1.2, y + 2.55, y + 2.65, z - length / 2, z - length / 2 + .12, { tint: metal, skip: covered?'ny py nx px pz':'ny nx px' });
  }
  function stairs(x0, x1, z0, z1, y0, y1) {
    const n = Math.ceil((y1 - y0) / .18);
    for (let i = 0; i < n; i++) b.deco('metal', x0, x1, y0 + (y1 - y0) * (i + 1) / n - .06,
      y0 + (y1 - y0) * (i + 1) / n, z0 + (z1 - z0) * i / n, z0 + (z1 - z0) * (i + 1) / n, { tint: metal });
    solid.add({ x0, x1, z0, z1, y0, y1, mat: 'metal', ramp: { axis: 'z', dir: 1 } });
    for (const x of [x0, x1]) {
      beam([x, y0 - .05, z0], [x, y1 - .05, z1], .1);
      beam([x, y0 + 1, z0], [x, y1 + 1, z1], .035);
      for (let i = 0; i <= 4; i++) {
        const y = y0 + (y1 - y0) * i / 4, z = z0 + (z1 - z0) * i / 4;
        beam([x, y, z], [x, y + 1, z], .025);
      }
    }
  }
  function deck(x0, x1, z0, z1, y) {
    box('metal', x0, x1, y - .15, y, z0, z1, { tint: metal });
    for (const x of [x0, x1]) for (const z of [z0, z1]) pipe(x, 0, z, .12, y);
  }
  function prop(name, x, z, y = 0, ry = 0, extra = {}) { return PL.add(name, x, y, z, ry, { solid: true, ...extra }); }
  function civilianCar(x, z, ry = 0) {
    const g = car(1, false), materials = carMaterials(), group = new THREE.Group(), meshes = [];
    for (const [key, mat] of [['body', 'carPaint'], ['dark', 'carDark'], ['metal', 'carMetal'], ['glass', g.hull ? 'carWindow' : 'carGlass'], ['lights', 'carLights']]) if (g[key]) {
      const m = new THREE.Mesh(g[key], materials[mat]); m.name = 'civilian-car-' + key;
      m.castShadow = !materials[mat].userData.noCast; m.receiveShadow = true; group.add(m); meshes.push(m);
    }
    group.position.set(x, 0, z); group.rotation.y = ry; group.updateMatrix(); group.matrixAutoUpdate = false; scene.add(group);
    const bb = new THREE.Box3();
    const hulls = g.hull ? ['body', 'dark', 'metal', 'glass', 'lights'].map(k => g.hull[k]).filter(Boolean) : meshes.map(m => m.geometry);   // 碰撞與子彈判定用 hull
    for (const h of hulls) { h.computeBoundingBox(); bb.union(h.boundingBox); }
    bb.applyMatrix4(group.matrix);
    const box = solid.add({ x0: bb.min.x, x1: bb.max.x, y0: bb.min.y, y1: bb.max.y, z0: bb.min.z, z1: bb.max.z, mat: 'metal' });
    if (PL.reg) PL.reg.push({ name: 'covered_car', h: { mat: group.matrix, geometries: hulls, hide() { group.visible = false; box.dead = true; } }, box });
    const triangles = meshes.reduce((sum, mesh) => sum + (mesh.geometry.index?.count || mesh.geometry.attributes.position.count) / 3, 0);
    M.cars.push({ x, y: 0, z, ry, profile: g.profile, meshes, triangles });
  }
  // 任務道具寫進既有材質桶；只在拿取／重玩時更新自己的頂點範圍，不依賴掃描模型下載。
  function visual(draw) {
    const buckets = [b.B.landmarkPaint, b.B.metal], starts = buckets.map(bucket => bucket.p.length);
    draw();
    const ranges = buckets.map((bucket, i) => ({ bucket, start: starts[i], positions: bucket.p.slice(starts[i]), colors: bucket.c.slice(starts[i]) })).filter(r => r.positions.length);
    const bounds=new THREE.Box3();for(const r of ranges)for(let i=0;i<r.positions.length;i+=3)bounds.expandByPoint(new THREE.Vector3(...r.positions.slice(i,i+3)));
    let visible = true;
    const write = (r, attr, values) => {
      const target = r.bucket.mesh?.geometry.attributes[attr];
      if (target) { target.array.set(values, r.start); target.needsUpdate = true; }
      else { const a = attr === 'position' ? r.bucket.p : r.bucket.c; for (let i = 0; i < values.length; i++) a[r.start + i] = values[i]; }
    };
    return {
      ranges, bounds, triangles: ranges.reduce((n, r) => n + r.positions.length / 9, 0),
      get visible() { return visible; }, set visible(value) { value ? this.show() : this.hide(); },
      hide() { if (!visible) return; visible = false; for (const r of ranges) write(r, 'position', new Float32Array(r.positions.length)); },
      show() { if (visible) return; visible = true; for (const r of ranges) write(r, 'position', r.positions); },
      tint(color) { for (const r of ranges) write(r, 'color', r.colors.map((v, i) => color[i % 3])); },
      resetTint() { for (const r of ranges) write(r, 'color', r.colors); },
      reset() { this.show();this.resetTint(); },
    };
  }
  const enamel = [.42,.49,.46], darkPanel = [.065,.085,.085], paper = [.8,.79,.68], brass = [.57,.4,.15];
  const detail = (x,y,z,w,h,d,tint=enamel) => b.deco('landmarkPaint',x-w/2,x+w/2,y,y+h,z-d/2,z+d/2,{tint,skip:'ny'});
  function cylinder(x,y,z,r,h,tint,axis='y') {
    const g = new THREE.CylinderGeometry(r,r,h,8);
    if(axis==='z')g.rotateX(Math.PI/2);
    mesh('landmarkPaint',g,x,y,z,0,{tint});g.dispose();
  }
  function table(x,z,y=.76,w=1.1,d=.7) {
    detail(x,y-.05,z,w,.05,d,[.36,.39,.36]);
    for(const dx of [-w*.39,w*.39])detail(x+dx,0,z,.045,y-.05,d*.75,[.26,.29,.28]);
  }
  function documents(x,y,z,map=false) {
    detail(x,y,z,.56,.025,.43,map?[.63,.68,.55]:[.28,.38,.42]);
    detail(x+.02,y+.026,z,.49,.009,.36,paper);
    if(map) {
      detail(x-.06,y+.037,z,.025,.006,.29,[.39,.47,.48]);
      detail(x,y+.037,z+.025,.39,.006,.018,[.39,.47,.48]);
      detail(x+.15,y+.044,z+.025,.1,.006,.025,[.63,.25,.17]);
    } else for(let i=0;i<3;i++)detail(x+.025,y+.037,z-.08+i*.07,.33-i*.045,.006,.012,[.28,.32,.31]);
    detail(x-.19,y+.041,z-.17,.12,.012,.025,brass);
  }
  function radio(x,y,z) {
    detail(x,y,z,.54,.3,.3,[.24,.32,.26]);
    detail(x-.13,y+.09,z+.156,.18,.13,.015,darkPanel);
    for(const dx of [.055,.125,.195])detail(x+dx,y+.065,z+.16,.023,.16,.016,[.1,.13,.11]);
    detail(x+.18,y+.3,z-.1,.015,.49,.015,darkPanel);
  }
  function cartridge(x,y,z,axis='z') {
    cylinder(x,y+.1,z,.07,.36,[.78,.79,.7],axis);
    for(const d of [-.17,.17])cylinder(x,y+.1+(axis==='y'?d:0),z+(axis==='z'?d:0),.08,.045,brass,axis);
  }
  function item(id, name, x, z, y = 0) {
    if(name === null) { M.items[id]={h:null,p:V(x,z,y)};return; }
    if(id==='fuse') {
      detail(x,.04,z,.78,.27,.54,[.39,.3,.18]);detail(x,.315,z,.66,.025,.43,darkPanel);
      detail(x,.32,z-.29,.78,.35,.055,[.39,.3,.18]);
      for(const dx of [-.19,.19])detail(x+dx,.34,z,.11,.05,.38,brass);
    } else table(x+(id==='port_call'?.2:0),z,y-.035,id==='port_call'?1.55:1.1);
    const isRadio=id==='radio'||id==='port_call';
    const h=visual(()=>{
      if(isRadio||id==='rec_c')radio(x,y,z);
      else if(id==='fuse')cartridge(x,.34,z);
      else documents(x,y,z,id==='smap');
      if(id==='port_call')documents(x+.52,y,z);
    });
    if(isRadio) {
      const signal=visual(()=>detail(x-.16,y+.21,z+.168,.06,.025,.012,[.64,.34,.12])),show=h.show.bind(h),hide=h.hide.bind(h);
      let connected=false;Object.defineProperty(h,'installed',{get:()=>connected});
      h.signal=signal;h.triangles+=signal.triangles;
      h.show=()=>{show();signal.show();};h.hide=()=>{hide();signal.hide();};
      h.install=()=>{connected=true;h.show();signal.tint([.18,.65,.32]);};h.reset=()=>{connected=false;h.show();signal.resetTint();};
    }
    M.items[id]={h,p:V(x,z,y),pin:h.bounds.getCenter(new THREE.Vector3()),persistent:isRadio,kind:isRadio?'radio':id==='rec_c'?'recorder':id==='fuse'?'fuse':id==='smap'?'map':'documents'};
  }
  function operationProp(point,kind) {
    const x=point[0],z=point[1]+.8;
    const body=visual(()=>{
      if(['terminal','manifest','relay','medicine'].includes(kind)) {
        table(x,z);
        if(kind==='medicine') {
          detail(x,.77,z,.65,.2,.42,[.53,.25,.2]);detail(x,.98,z-.235,.65,.29,.035,[.53,.25,.2]);
          detail(x,.99,z-.25,.04,.2,.018,paper);detail(x,.99+.08,z-.25,.2,.04,.019,paper);
          for(const dx of [-.16,.16]) { detail(x+dx,.98,z,.08,.17,.08,paper);detail(x+dx,1.15,z,.07,.035,.07,[.24,.43,.35]); }
        } else {
          detail(x,.78,z+.1,.57,.035,.19,darkPanel);
          detail(x,1,z-.1,.65,.43,.055,[.25,.3,.3]);detail(x,1.04,z-.065,.55,.31,.016,darkPanel);
          detail(x,.92,z-.1,.045,.14,.09,[.25,.3,.3]);
          if(kind==='manifest')documents(x+.35,.78,z);
          if(kind==='relay')detail(x+.4,.77,z-.15,.018,.88,.018,darkPanel);
        }
      } else if(kind==='customsLog'||kind==='transferFax') {
        table(x,z,.76,1.32,.78);
        documents(x-.34,.76,z+.05);
        if(kind==='customsLog') {
          detail(x+.27,.76,z+.045,.57,.085,.49,[.35,.4,.34]);
          detail(x+.27,.845,z+.15,.55,.38,.22,enamel);
          detail(x+.27,.92,z+.031,.40,.23,.02,darkPanel);
          detail(x+.24,1.062,z+.014,.24,.037,.012,[.34,.52,.42]);
          for(const dz of [-.125,-.065,0])detail(x+.27,.849,z+dz,.43,.016,.032,[.25,.28,.27]);
        } else {
          detail(x+.29,.76,z+.08,.57,.20,.48,[.53,.55,.49]);
          detail(x+.29,.806,z-.173,.42,.06,.025,darkPanel);
          detail(x+.29,.795,z-.26,.38,.012,.20,paper);
          detail(x+.29,.961,z+.03,.44,.047,.29,enamel);
          detail(x+.29,1.008,z+.018,.31,.013,.042,darkPanel);
          detail(x+.12,1.009,z+.11,.055,.013,.10,[.22,.26,.24]);
        }
      } else if(kind==='portableRelay') {
        // 折疊架、提把和天線直接併入巡檢區原有的材質桶。
        detail(x,.035,z,.75,.11,.49,darkPanel);
        for(const dx of [-.26,.26])detail(x+dx,.145,z,.045,.79,.33,enamel);
        detail(x,.84,z,.7,.055,.46,enamel);
        detail(x,.895,z,.67,.39,.4,[.29,.36,.29]);
        detail(x,1.285,z,.7,.065,.43,enamel);
        detail(x,1.355,z,.30,.045,.045,darkPanel);
        for(const dx of [-.13,.13])detail(x+dx,1.349,z,.035,.05,.045,darkPanel);
        detail(x,1.015,z-.21,.57,.24,.025,darkPanel);
        detail(x-.115,1.108,z-.23,.23,.092,.01,[.33,.44,.39]);
        for(const dx of [-.21,.03,.085])detail(x+dx,1.049,z-.235,.028,.027,.014,brass);
        detail(x+.17,1.044,z-.228,.105,.039,.024,[.7,.36,.17]);
        detail(x+.24,.19,z+.08,.024,.70,.024,darkPanel);
        detail(x+.25,1.34,z+.13,.055,.10,.055,brass);
        detail(x+.25,1.44,z+.13,.018,.50,.018,darkPanel);
      } else if(kind==='oxygen') {
        detail(x,.06,z,.55,.09,.46,darkPanel);cylinder(x,.68,z,.17,1.08,[.28,.43,.34]);
        cylinder(x,1.25,z,.095,.1,brass);detail(x,1.29,z,.28,.045,.045,brass);
        detail(x+.16,1.2,z-.1,.18,.16,.08,[.72,.73,.62]);detail(x+.16,1.23,z-.145,.12,.1,.016,darkPanel);
        detail(x+.25,.3,z-.1,.023,.9,.023,darkPanel);
      } else if(kind==='pump') {
        detail(x,.05,z,1.05,.13,.55,enamel);cylinder(x,.48,z,.22,.55,[.33,.4,.4],'z');
        cylinder(x-.32,.38,z,.08,.7,brass);detail(x+.33,.18,z,.22,.73,.27,enamel);
        detail(x+.33,.64,z-.145,.15,.17,.025,darkPanel);
      } else {
        const lock=kind==='lock',crane=kind==='crane';
        detail(x,0,z,.72,.12,.43,darkPanel);
        detail(x,.12,z,lock?.12:crane?.28:.62,lock?.85:crane?.73:.46,.23,enamel);
        detail(x,lock?.97:crane?.85:.58,z,lock?.38:crane?.75:.88,lock?.48:crane?.25:1.05,.27,enamel);
        const faceY=lock?1.08:crane?.88:.81;
        detail(x,faceY,z-.145,lock?.28:crane?.64:.72,lock?.25:crane?.16:.55,.023,darkPanel);
        if(crane)for(const dx of [-.2,.2]) { detail(x+dx,.97,z-.07,.025,.25,.025,[.32,.35,.33]);detail(x+dx,1.2,z-.07,.09,.06,.07,[.53,.25,.17]); }
        else for(const dx of [-.18,0,.18])detail(x+dx,lock?1.13:.93,z-.165,lock?.035:.075,lock?.12:.18,.035,brass);
        if(kind==='fuse')for(const dx of [-.12,.12])detail(x+dx,.95,z-.18,.06,.05,.15,[.68,.69,.59]);
      }
    });
    const lampY=['terminal','manifest','relay'].includes(kind)?1.38:kind==='medicine'?1.12:kind==='oxygen'?1.35:kind==='pump'?.85:kind==='lock'?1.4:kind==='crane'?1.04:1.5;
    const lamp=visual(()=>{
      if(kind==='portableRelay')detail(x+.173,1.126,z-.248,.06,.035,.015,[.64,.34,.12]);
      else if(kind==='customsLog')detail(x+.491,.88,z+.027,.05,.026,.014,[.64,.34,.12]);
      else if(kind==='transferFax')detail(x+.475,1.009,z+.11,.038,.012,.034,[.64,.34,.12]);
      else detail(x+(kind==='lock'?.1:kind==='pump'?.33:kind==='oxygen'?.16:.2),lampY,z-(kind==='medicine'?.26:.17),.075,.04,.035,[.64,.34,.12]);
    });
    const installed=kind==='fuse'?visual(()=>cartridge(x,1,z-.185,'y')):null;
    installed?.hide();let complete=false;
    const h={p:V(point[0],point[1]),reader:lamp.bounds.getCenter(new THREE.Vector3()),pin:body.bounds.getCenter(new THREE.Vector3()),kind,body,lamp,installedPart:installed,get installed(){return complete;},
      install(){complete=true;body.show();lamp.show();lamp.tint([.18,.65,.32]);installed?.show();},
      reset(){complete=false;body.show();lamp.show();lamp.resetTint();installed?.hide();},
      hide(){body.hide();lamp.hide();installed?.hide();},show(){body.show();lamp.show();if(complete)installed?.show();},
      triangles:body.triangles+lamp.triangles+(installed?.triangles||0)};
    return h;
  }
  function target(id, x, z) {
    const h = prop('portable_generator', x, z, 0, 0, {restorable:true});
    M.targets[id] = { h, hp: 80, kind: 'generator' };
  }

  // 同頁重玩與讀檔共用物件。只依該段是否通關還原任務目標，不重建場景。
  M.syncTargets=(encounters,done)=>{
    for(const E of encounters)for(const id of E.targets||[]){
      const o=M.targets[id]?.obj;
      if(!o)continue;
      const alive=!done.has(E.id);
      if(alive!==o.alive){
        if(alive)o.handle.show();
        else o.handle.hide();
      }
      o.alive=alive;o.hp=alive?o.hp0:0;
      if(o.box)o.box.dead=!alive;
    }
  };

  // 港區地面取代住宅道路網；海側地形裁掉，露出同一片海面。
  if (world) {
    world.battlefield = 'harbor'; world.terrainMesh.material.userData.battlefield.value = 6;
    const coast = (x, z) => {
      // 遠方山麓逐步伸向海岸；不能把數公里外的整座山壓在 500 m 內，形成直立切面。
      const start = 180 - 1800 * THREE.MathUtils.smoothstep(Math.abs(z), 650, 2100);
      const t = THREE.MathUtils.clamp((x - start) / (SHORE - start), 0, 1);
      return 1 - t * t * (3 - 2 * t);
    };
    const height = A.relief ? (x,z)=>kobeCityHeight(A.relief,-z+KOBE_RELIEF.anchorX,x-SHORE+KOBE_RELIEF.anchorZ) : world.terrain.source;
    const source = (x,z)=>height(x,z)*coast(x,z)*(A.relief?1:.68);
    world.terrain.source=source;
    const T=world.terrain;
    for(let j=0;j<=T.seg;j++)for(let i=0;i<=T.seg;i++)T.h[j*(T.seg+1)+i]=source(-T.size/2+i*T.cell,-T.size/2+j*T.cell);
    world.height = (x, z) => x > SHORE ? -10 : world.terrain.height(x,z);
    for (const mesh of [world.terrainMesh, world.mountainMesh]) {
      const p = mesh.geometry.attributes.position;
      for (let i = 0; i < p.count; i++) p.setY(i,source(p.getX(i),p.getZ(i)));
      p.needsUpdate = true; mesh.geometry.computeVertexNormals(); mesh.geometry.computeBoundingSphere();
    }
    world.terrainTiles?.userData.refresh();
    const floor = solid.floorAt.bind(solid);
    solid.floorAt = (x, z, ...args) => { const y = floor(x, z, ...args); return x > SHORE && y === 0 ? -10 : y; };
    const material = world.terrainMesh.material, compile = material.onBeforeCompile;
    material.onBeforeCompile = sh => {
      compile(sh);
      sh.fragmentShader = sh.fragmentShader.replace('vec2 cityP=', `if(vTW.x > ${SHORE.toFixed(1)} || (vTW.x > -249. && vTW.z > -589. && vTW.z < 319.)) discard;   // 港區鋪面（portGround）底下不畫，遠看才不會互相閃爍\n        vec2 cityP=`);
    };
    material.customProgramCacheKey = () => 'lastline-coast-v3'; material.needsUpdate = true;
    scene.fog.color.setRGB(.39, .47, .52); scene.fog.density = .0003;
    world.sun.color.setRGB(1, .85, .67); world.sun.intensity = 2.25;
    world.skyDome.material.uniforms.gain.value *= .39;
    world.hemi.color.setRGB(.44, .57, .74); world.hemi.intensity = .98;
    scene.environmentIntensity = .95;
    world.skyDome.material.uniforms.fogCol.value.copy(scene.fog.color);
    world.buildKobeBackdrop({harbor:true});
    if (A.ridge && A.relief) { const r = ridgeModule.buildRidge(A.ridge, A.relief); r.rotation.y = Math.PI / 2; r.position.set(SHORE - KOBE_RELIEF.anchorZ, 0, KOBE_RELIEF.anchorX); scene.add(r); world.ridge = r; world.terrainMesh.material.userData.ridgeSink.value = 1; }
  }
  b.B.portGround.quad([-250,.025,320], [SHORE,.025,320], [SHORE,.025,-590], [-250,.025,-590], [0,1,0]);
  // 海堤有厚度與潮痕，沒有穿越海面的隱形地板。
  box('concrete', SHORE - 1.2, SHORE, -4, .85, -590, 320, { tint: [.48, .53, .54] });
  const water = harborWater('x', SHORE);
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(5600, 9000).rotateX(-Math.PI / 2), water);
  const uv = sea.geometry.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 600, uv.getY(i) * 900);
  sea.onBeforeRender = () => { water.userData.seaTime.value = performance.now() * .001; };
  sea.position.set(SHORE + 2800, -1, 0); sea.name = 'lastline-sea'; sea.receiveShadow = true; scene.add(sea);

  // 第 1 章：不是住宅後巷，而是貨運鐵道、海關倉庫與通訊室。
  M.marks.start = V(-180, -232); M.marks.ch2 = V(-105, -100); M.marks.ch3 = V(0, 5);
  item('port_call', 'radio', -183, -224, .8);
  // 與機甲章同款醫療車；名單交接才離開這個停車點。
  const openingConvoy=M.openingConvoy=createConvoy(scene);
  openingConvoy.update(null,0,()=>0,i=>({pos:[-187-7.2*i,-221-4*i],yaw:0}));
  const openingTruckBoxes=openingConvoy.trucks.map((truck,i)=>{
    truck.name=`lastline-waiting-medical-${i+1}`;
    const {min,max}=new THREE.Box3().setFromObject(truck);
    return solid.add({x0:min.x,x1:max.x,y0:0,y1:max.y,z0:min.z,z1:max.z,mat:'metal',openingTruck:true});
  });
  const showOpeningConvoy=on=>{
    medicalBay.value=on?1:0;
    openingConvoy.trucks.forEach((truck,i)=>{truck.visible=on;openingTruckBoxes[i].dead=!on;});
  };
  for (const x of [-228, -226.5]) beam([x, .04, -320], [x, .04, 280], .065, 'rust');
  for (let z = -315; z < 280; z += 1.2) b.deco('rust', -229, -225.5, .025, .08, z, z + .15, {skip:'ny nx px nz pz'});
  for (const z of [-96, -80, 24, 40]) {
    box('metal', -229.8, -224.2, .7, 1.2, z - 6.7, z + 6.7, { tint: metal });
    // 漏斗車傾斜側壁與下部卸料口，有別於貨櫃的平直輪廓。
    for (const x of [-229.7, -224.3]) {
      const inner = x < -227 ? x + 1.1 : x - 1.1, n = x < -227 ? -1 : 1;
      const pts = [[inner, 1.3, z - 6], [x, 4.2, z - 6], [x, 4.2, z + 6], [inner, 1.3, z + 6]];
      if (n < 0) pts.reverse();
      b.B.rust.quad(...pts, [n, -.35, 0], [1, 1, 1, 1], null, [.65, .55, .43]);
      for (let zz = z - 5; zz < z + 6; zz += 2) beam([inner, 1.3, zz], [x, 4.2, zz], .06, 'rust');
    }
    for (const zz of [z - 6, z + 6]) box('rust', -229.7, -224.3, 1.3, 4.2, zz - .12, zz + .12);
    for (const zz of [z - 4.8, z - 3, z + 3, z + 4.8]) for (const x of [-228.8, -225.2]) {
      const g = new THREE.CylinderGeometry(.45, .45, .3, 12).rotateZ(Math.PI / 2);
      mesh('metal', g, x, .45, zz, 0, { tint: [.22, .25, .26] }); g.dispose();
    }
    solid.add({ x0: -229.8, x1: -224.2, z0: z - 6.7, z1: z + 6.7, y0: 0, y1: 4.2, mat: 'metal' });
  }
  shed(-208, -152, -205, -130, 8, 'z', 3, true);
  // 南門的值勤隔間。靠著南牆到值班桌時，倉庫主走道的巡邏看不到桌面。
  box('corr', -197, -183.5, 0, 2.65, -197.35, -196.95, { tint: [.54, .58, .52] });
  for (const x of [-197, -192.5, -188, -183.5])
    box('metal', x - .055, x + .055, 0, 2.68, -197.4, -196.9, { tint: [.49, .55, .5], solid: false });
  box('metal', -197.12, -183.38, 2.61, 2.73, -197.43, -196.87, { tint: [.53, .58, .54], solid: false });
  // 裝卸車道的防撞墩給東側繞行者兩個蹲低停靠的位置。
  for (const x of [-166.2, -154.6]) {
    box('concrete', x - 3.2, x + 3.2, 0, 1.3, -123.35, -122.72, { tint: [.62, .62, .58] });
    box('concrete', x - 3.24, x + 3.24, 0, .16, -123.42, -122.67, { tint: [.49, .48, .43], solid: false });
    for (const dx of [-2.7, 2.7])
      box('rust', x + dx - .20, x + dx + .20, 1.28, 1.34, -123.19, -122.89, { tint: [.7, .51, .23], solid: false });
  }
  shed(-149, -113, -122, -78, 6.2, 'x', 1.8);
  // 通訊室屋頂的分瓣反射面、背肋和饋源架。兩座天線都併入既有靜態材質。
  const oxide=[.25,.33,.37], slate=[.07,.095,.12], ivory=[.63,.70,.72];
  const amber=[6.3,2.7,.74], pearl=[3.7,5.8,6.4], redBeacon=[14,.32,.09];
  const lightPanel=(x,y,z,w,h,d,tint,skip='')=>b.deco('portGlass',x-w/2,x+w/2,y,y+h,z-d/2,z+d/2,{tint,skip});
  function relayDish(x,z,y,r,yaw,tilt,sectors,base=7) {
    const pivot=new THREE.Vector3(x,y,z);
    const axis=new THREE.Quaternion().setFromEuler(new THREE.Euler(tilt,yaw,0,'YXZ'));
    const point=(angle,t,offset=0)=>new THREE.Vector3(Math.cos(angle)*t,.235*t*t+offset,Math.sin(angle)*t)
      .multiplyScalar(r).applyQuaternion(axis).add(pivot).toArray();
    const step=2*Math.PI/sectors;
    for(let i=0;i<sectors;i++){
      const a=i*step,c=a+step;
      if(base>7){
        beam(point(a,1),point(c,1),.062,'metal',slate);
        if(i%3===0) for(let k=0;k<3;k++)
          beam(point(a,.16+.28*k,.012),point(a,.44+.28*k,.012),.019,'metal',oxide);
      }
      for(let j=0;j<4;j++){
        const t=j/4,u=(j+1)/4;
        const tint=i%4 ? ivory:[.54,.60,.63];
        portArt.face(point(c,u),point(a,u),point(a,t),point(c,t),tint);
        portArt.face(point(a,u,-.025),point(c,u,-.025),point(c,t,-.025),point(a,t,-.025),oxide);
      }
      portArt.face(point(a,1),point(c,1),point(c,1,-.025),point(a,1,-.025),slate);
      if(i%2===0){
        const joint=point(a,.56,-.053);
        beam(point(a,.17,-.12),joint,r*.013,'metal',oxide);
        beam(joint,point(a,.97,-.031),r*.013,'metal',oxide);
      }
      if(i%(sectors/3)===0)beam(point(a,.80),point(0,0,.84),r*.009,'landmarkPaint',slate);
    }
    beam(point(0,0,-.14),point(0,0,.03),r*.12,'metal',slate);
    beam(point(0,0,.72),point(0,0,.86),r*.055,'metal',oxide);
    lightPanel(...point(0,0,.86),.18,.2,.18,redBeacon);
    pipe(x,base+.2,z,r*.225,y-base-.2,'metal',oxide);
    for (const h of [base+1.2,y-2.5,y-1.1])pipe(x,h,z,r*.26,.22,'metal',slate);
    for(const s of [-1,1]){
      beam([x+s*r*.45,base,z],[x+s*r*.10,y-1,z],.19,'metal',oxide);
      beam([x,base,z+s*r*.38],[x,y-1,z+s*r*.11],.16,'metal',oxide);
    }
  }
  relayDish(-141,-102,15.5,8.4,-1.82,.73,30);
  relayDish(-134,-117,12.5,4.8,-2.84,.98,18);

  // 南門屋頂是備援微波站；天線柱基和斜撐從斜屋頂起算，避免伸進巡邏通道。
  relayDish(-166,-197,14.9,6.5,-2.58,.99,24,9.52);
  // 醫療車旁的簽到棚。篷柱貼在桌背，第一章玩家接近的南、東兩側均留空。
  const navy=[.05,.13,.17], teal=[.10,.31,.33];
  const deskX=-182.89;
  for (const x of [deskX-.97,deskX+.97]) {
    detail(x,.02,-223.46,.28,.08,.34,slate);
    beam([x,.08,-223.46],[x,2.83,-223.46],.056,'metal',oxide);
    beam([x,1.92,-223.46],[x,2.56,-224.71],.046,'metal',oxide);
    beam([x,2.77,-223.06],[x,2.44,-225.15],.051,'metal',oxide);
    for (const y of [.43,1.49,2.43]) detail(x,y,-223.46,.14,.085,.135,brass);
    detail(x,2.44,-225.13,.16,.17,.16,slate);
    lightPanel(x,2.49,-225.22,.12,.084,.04,amber);
  }
  for (const [z,y] of [[-225.12,2.45],[-223.08,2.76]]) beam([deskX-.97,y,z],[deskX+.97,y,z],.055,'metal',oxide);
  for (let i=0;i<9;i++){
    const a=deskX-1.26+.28*i, c=a+.28, tint=i<1||i>7?navy:i===1||i===7?teal:ivory;
    const top=(x,z,h)=>[x,h+.072*Math.cos((x-deskX)*3.1),z];
    const A=top(a,-225.21,2.57),B=top(c,-225.21,2.57),C=top(c,-222.96,2.93),D=top(a,-222.96,2.93);
    portArt.face(A,D,C,B,tint);portArt.face(B,C,D,A,tint);
    const F=[a,A[1]-.181,A[2]],G=[c,B[1]-.181,B[2]];
    portArt.face(A,B,G,F,teal);portArt.face(F,G,B,A,teal);
  }
  detail(deskX,2.42,-224.49,1.26,.095,.16,slate);
  lightPanel(deskX,2.382,-224.49,1.14,.063,.13,pearl,'py');
  M.lights.push({p:V(deskX,-224.43,2.27),c:0xb5efff,i:12,d:6});
  // 倉庫拱窗內的局部值勤燈。每個窗格獨立遮光，窗框和拱頂留在前面。
  for(const [x,lit] of [[-155,2],[-161,3],[-173,1],[-191,2],[-203,3]]) {
    for(const dx of [-.545,.545])for(const y of [4.263,4.92]) {
      if((lit===1 && y<4.9) || (lit===2 && dx>.1))continue;
      lightPanel(x+dx,y,-205.115,.976,.52,.043,lit===3?[3.32,1.82,.59]:[2.42,1.27,.45],'nx px pz ny py');
    }
  }
  // 海關入口雨棚。吊桿、門棧與發光條都在淨空以上，避開既有疏散牌。
  b.deco('corr',-188.2,-171.8,4.82,4.98,-207.65,-205,{tint:oxide});
  // 把疏散牌立在雨棚前緣，近看也不遮住底行日文。
  b.deco('metal',-185.07,-174.93,5.06,10.11,-207.63,-207.48,{tint:oxide});
  for (const dx of [-3.83,-1.25,1.25,3.83]) beam([-180+dx,9.35,-207.48],[-180+dx,6.4,-204.94],.086,'metal',slate);
  b.deco('metal',-188.3,-171.7,4.80,5.06,-207.69,-207.51,{tint:oxide});
  for (const d of [-1,1]) {
    const x=-180+d*6.1;
    for(const dx of [0,1.62]){
      const a=x+dx*d;
      beam([a,6.68,-205],[a,4.99,-207.54],.063,'metal',slate);
      detail(a,6.53,-205.25,.18,.29,.42,oxide);
      beam([a,4.84,-205.25],[a,4.84,-207.6],.073,'metal',slate);
    }
    b.deco('metal',x-.13,x+.13,.02,4.84,-205.26,-205.033,{tint:oxide});
    for(let i=0;i<6;i++){
      const y=.32+i*.39;
      portArt.face([x+.13,y,-205.27],[x-.13,y+.14,-205.27],[x-.13,y+.29,-205.27],[x+.13,y+.15,-205.27],[.89,.5,.061]);
    }
    for (let i=0;i<4;i++) {
      const a=-180+d*(2.8+.64*i);
      lightPanel(a,4.85,-207.70,.47,.078,.04,[2.84,2.05,1.17],'py ny nx px pz');
    }
    // 側牆的海鹽風化線、折板挑簷和沿牆配線。
    const x0=-180+d*8.27,x1=-180+d*27.98;
    b.deco('concrete',x0,x1,.02,.36,-205.21,-205.01,{skip:'pz ny',tint:oxide});
    b.deco('corr',x0,x1,7.03,7.12,-206.08,-205.02,{tint:oxide});
    beam([x0,7.03,-206.07],[x1,7.03,-206.07],.089,'metal',slate);
    for(let k=0;k<=4;k++) {
      const a=x0+d*(.35+k*4.76);
      beam([a,6.26,-205],[a,7.02,-205.98],.052,'metal',oxide);
      beam([a,7.01,-205],[a,7.01,-206.08],.072,'metal',oxide);
      if(k%2===0) lightPanel(a,6.89,-205.83,1.4,.055,.27,[2.41,1.64,.59],'py');
    }
  }
  // 鉚接格構塔與懸垂電纜，最低點在屋脊以上。
  function radioMast(x,z,base,h) {
    const leg=(i,j)=>[x+Math.cos(i*2.0944)*(1.2-j*.14),base+h*j/6,z+Math.sin(i*2.0944)*(1.2-j*.14)];
    for(let i=0;i<3;i++){
      beam(leg(i,0),leg(i,6),.073,'metal',oxide);
      for(let j=0;j<6;j++){
        beam(leg(i,j),leg((i+1)%3,j),.044,'metal',oxide);
        beam(leg(i,j+(j%2)),leg((i+1)%3,j+1-(j%2)),.041,'metal',oxide);
      }
    }
    beam([x,base+h-.5,z],[x,base+h+2.1,z],.078);
    lightPanel(x,base+h+2,z,.24,.28,.24,redBeacon);
    for(const dh of [1.2,3.4])detail(x,base+h-dh,z,.75,.16,.75,ivory);
  }
  radioMast(-144,-114,7,18);
  radioMast(-132,-86,7,21);
  radioMast(-193,-201,8.5,13);
  function cables(start,end,sag) {
    const wire=(t,i)=>[start[0]+t*(end[0]-start[0]),start[1]+(end[1]-start[1])*t-4*t*(1-t)*(sag+.43*i)-i*.23,start[2]+(end[2]-start[2])*t];
    for(let i=0;i<3;i++)for(let k=0;k<8;k++)beam(wire(k/8,i),wire((k+1)/8,i),i===0?.056:.033,'landmarkPaint',slate);
  }
  cables([-183,10,-130],[-144,15,-114],2.8);
  cables([-154,8,-130],[-144,17,-114],1.3);
  cables([-144,11,-114],[-132,12,-86],1.3);
  cables([-193,14,-201],[-155,8,-205],1.95);

  // 倉庫西面的透光毛玻璃、鋼製遮雨板與分色管線。
  function dockFace(x,z,cold) {
    for(const side of [-1,1]){
      const base=z+side*14;
      b.deco('corr',x-.058,x,2.85,5.95,base-7.85,base+7.85,{tint:oxide,skip:'py ny px'});
      for(let k=-1;k<=1;k++){
        const center=base+k*5;
        detail(x-.14,3.18,center,.32,.13,4.12,oxide);
        for(let i=0;i<5;i++)for(let row=0;row<2;row++){
          const bright=(k!==0||cold) && !(i===3 && k===side);
          const power=bright ? .86+.13*Math.sin(i+k*3+row*4) : .04;
          lightPanel(x-.085,3.36+row*.95,center-1.56+i*.78,.055,.87,.7,
            (cold?pearl:[4.4,2.4,1.0]).map(c=>c*power),'px py ny pz nz');
        }
        detail(x-.21,5.35,center,.47,.14,4.16,slate);
      }
      for(let i=0;i<=3;i++)detail(x-.1,.08,base-7.55+i*5,.25,5.95,.21,oxide);
      for(const [y,col] of [[1.32,[.72,.27,.11]],[1.87,[.27,.48,.51]]]){
        const p=[x-.28,y,base-7.55],q=[x-.28,y,base+7.55];
        beam(p,q,.164,'landmarkPaint',col);
        for(const dz of [-7.42,-3.7,0,3.7,7.42])beam([p[0],y,base+dz-.082],[p[0],y,base+dz+.082],.202,'metal',oxide);
      }
    }
    detail(x-.6,5.38,z,1.45,.21,12.82,oxide);
    for(const side of [-1,1]){
      const zz=z+side*5.8;
      beam([x,6,zz],[x-1.27,5.54,zz],.045);
      detail(x-.22,4.6,zz,.55,.25,1.58,slate);
      lightPanel(x-.51,4.61,zz,.06,.19,1.39,side>0?pearl:amber);
    }
    for(const side of [-1,1])M.lights.push({p:V(x-1.5,z+side*5.8,4.52),c:side===1?0xa0e7ff:0xffa04c,i:62,d:13});
  }
  dockFace(-149,-100,false);
  dockFace(-95,-104,true);
  // 冷藏站的吊燈照亮中央過道。
  for(const x of [-88,-77,-66,-55,-44]){
    beam([x,7.7,-104],[x,6.55,-104],.035);
    detail(x,6.5,-104,.36,.13,2.2,slate);
    lightPanel(x,6.44,-104,.32,.06,2.1,pearl,'py');
  }
  M.lights.push({p:V(-88,-104,6.35),c:0xd5f0ff,i:166,d:16});
  for(const z of [-205,-130]){
    const side=z===-205?-1:1;
    for(const x of [-186.5,-173.5]){
      detail(x,3.60,z+side*.35,1.96,.34,.82,slate);
      lightPanel(x,3.61,z+side*.8,1.75,.23,.13,x< -180?pearl:amber);
      M.lights.push({p:V(x,z+side*1.1,3.46),c:x< -180?0xbae9ff:0xffa450,i:69,d:12});
    }
    for(const dx of [-1,1])for(let i=0;i<2;i++){
      const y=1.13+i*.57;
      for(const part of [1,-1]){
        const zz=z+part*.42;
        beam([-180+dx*6.65,y,zz],[-180+dx*27.9,y,zz],.153,'landmarkPaint',i?oxide:[.59,.22,.12]);
        for(let k=7;k<28;k+=4){
          const x=-180+dx*k;
          beam([x-.14,y,zz],[x+.14,y,zz],.196,'metal',oxide);
        }
      }
    }
  }
  for(const z of [-191,-179,-143]){
    M.lights.push({p:V(-180,z,6.5),c:z===-179?0xffbb76:0xb9ddfa,i:128,d:16});
  }
  // 倉內高窗反射工作燈，給側翼巡邏留出明暗層次。
  for(const side of [-1,1])for(const z of [-191,-179,-167,-155,-143]){
    const x=side>0?-152.5:-207.5;
    for(let i=0;i<6;i++)lightPanel(x,5.63,z+i-2.5,.05,1.2,.9,
      z===-155||z===-191?[2.9,1.74,.86]:[.94,1.67,2.1],
      'py ny pz nz '+(side>0?'px':'nx'));
    detail(x-side*.11,5.45,z,.24,.18,6.25,oxide);
  }
  // 西翼拘留室與臨時救護站有自己的門路，任務不靠站在空地上讀文字。
  shed(-222,-210,-184,-153,5.2,'z',1.6);
  shed(-140,-116,-56,-34,3.6,'z',.8);
  prop('metal_office_desk',-135,-38);prop('metal_office_desk',-122,-38);
  prop('metal_jerrycan_green',-136,-49);prop('propane_tank',-137,-48);
  for(const x of [-131,-128.8,-126.6]) {
    box('metal',x-.36,x+.36,.67,.72,-42,-40.1,{tint:metal});
    box('wall',x-.33,x+.33,.72,.8,-41.97,-40.13,{tint:[.78,.8,.75]});
    for(const dx of [-.29,.29])for(const z of [-41.8,-40.3])box('metal',x+dx-.025,x+dx+.025,0,.67,z-.025,z+.025,{tint:metal});
    b.deco('wall',x-.28,x+.28,.8,.9,-41.92,-41.6,{tint:[.86,.87,.81]});
  }
  for (const [x, z] of [[-197, -182], [-163, -170], [-195, -149], [-140, -89], [-197, -176], [-197, -170], [-162, -158], [-162, -149]]) {
    // 掃描貨架原始高度 21.4 m，縮成 3 m；箱底對齊四層承板，避免穿屋頂與懸空。
    prop('steel_frame_shelves_01', x, z, 0, 0, { scale: .14 });
    for (const dx of [-.47, 0, .47]) for (const y of [.16, .87, 1.58, 2.29])
      prop('cardboard_box_01', x + dx, z, y, .1 * dx, { solid: false, scale: .92 + ((y * 100 + x) % 3 + 3) % 3 * .06 });
    prop('wooden_military_crate', x + 2, z + 3); prop('hand_truck', x + 3, z - 1);
  }
  for (const z of [-191, -179, -167, -155, -143]) {
    beam([-207,7.7,z],[-153,7.7,z],.11);
    beam([-207,7.7,z],[-180,10.7,z],.07); beam([-180,10.7,z],[-153,7.7,z],.07);
    for (const x of [-194,-180,-166]) {
      beam([x,7.7,z],[x,6.9,z],.018);
      b.deco('metal',x-.65,x+.65,6.79,6.93,z-.11,z+.11,{tint:[.65,.67,.63]});
      b.B.portGlass.quad([x-.6,6.78,z-.08],[x+.6,6.78,z-.08],[x+.6,6.78,z+.08],[x-.6,6.78,z+.08],[0,-1,0],[1,1,1,1],null,[3.3,4.5,5.1]);
    }
  }
  for (const z of [-190,-174,-158,-142]) {
    for(const zz of [z-5.5,z,z+5.5])for(const x of [-205,-201]) {
      box('metal',x-.08,x+.08,0,5.2,zz-.08,zz+.08,{tint:[.52,.43,.28]});
      beam([x,.4,zz],[x,4.85,zz+1.2],.035);
    }
    for(const y of [.4,1.95,3.5]) {
      for(const x of [-205,-201]) b.deco('metal',x-.09,x+.09,y,y+.13,z-5.5,z+5.5,{tint:[.68,.4,.22]});
      b.deco('metal',-205,-201,y+.13,y+.18,z-5.5,z+5.5,{tint:metal});
      for(let i=0;i<4;i++) {
        const zz=z-4.6+i*2.6;
        b.deco('wall',-204.65,-201.4,y+.18,y+1.25,zz-.8,zz+.8,{tint:[.68,.58,.41]});
        for(const x of [-204.0,-202.0]) b.deco('metal',x-.025,x+.025,y+.18,y+1.27,zz-.82,zz+.82,{tint:[.22,.25,.26]});
      }
    }
    solid.add({x0:-205.1,x1:-200.9,y0:0,y1:5.2,z0:z-5.6,z1:z+5.6,mat:'metal'});
  }
  prop('concrete_road_barrier_02', -177, -216); civilianCar(-158, -225, .2);
  for (const [x, z] of [[-203, -192], [-156, -182], [-204, -143], [-90, -122], [-46, -92], [65, 56]]) {
    prop('barrel_03', x, z); prop('Barrel_01', x + 1.2, z + .2); prop('old_tyre', x + .4, z + 1.6, 0, .3);
  }
  prop('metal_office_desk', -133, -108); prop('utility_box_02', -143, -117, 0, 0, { noBreak: true });
  item('radio', 'metal_jerrycan_green', -135, -106, .8); item('codes', 'cardboard_box_01', -130, -106, .8); item('smap', 'cardboard_box_01', -125, -106, .8);
  target('westScrambler', -153, -103); target('eastScrambler', -108, -103);
  // 通訊室兩側門楣下的警戒燈與引導線，讓門口從室內也容易辨識。
  for (const x of [-148.47,-113.53]) {
    detail(x,4.5,-100,.16,.16,10,oxide);
    for (const z of [-104,-96]) lightPanel(x,4.35,z,.22,.12,1.4,redBeacon);
    for (const d of [-1,1]) detail(x+d*2,.036,-103,3.8,.008,.095,brass);
  }
  // 第 2 章：冷藏貨運站的鋼屋架、儲槽與低掩體。
  shed(-95, -40, -128, -80, 8, 'x', 4);
  // 冷藏管線成對繞過門樑，冷風機與出貨口的工作燈沿同一列梁柱佈置。
  for(const z of [-115,-92]){
    for(const y of [5.4,5.9])beam([-94,y,z],[-41,y,z],.17,'metal',ivory);
    for(const x of [-86,-67,-48]){
      detail(x,4.43,z,5.3,.88,1.42,oxide);
      for(let j=0;j<4;j++)detail(x,4.51+j*.17,z+(z<-100?.73:-.73),4.62,.065,.08,ivory);
      lightPanel(x,4.34,z,3.8,.08,.68,pearl);
      for(const d of [-2,2])beam([x+d,5.3,z],[x+d,7.96,z],.048);
    }
  }
  // 內側高窗及壓縮機維修道，沿牆安裝不縮減可走動寬度。
  for(const side of [-1,1]){
    const z=side<0?-127.54:-80.46,back=side<0?'nz':'pz';
    const panel=(k,x,y,w,h,d,offset,tint)=>{
      const c=z-side*offset;
      b.deco(k,x-w/2,x+w/2,y,y+h,c-d/2,c+d/2,{skip:'px nx py ny '+back,tint});
    };
    panel('metal',-67.5,.03,54.7,.43,.08,.03,slate);
    panel('metal',-67.5,2.9,54.7,.32,.08,.03,oxide);
    for(const x of [-90,-81,-72,-63,-54,-45]){
      panel('corr',x,.47,8.38,2.37,.1,.06,[.48,.64,.68]);
      for(let j=0;j<6;j++){
        const lit=(Math.abs(x)+j+side)%7;
        panel('portGlass',x-3.4+j*1.36,3.36,1.24,1.66,.1,.07,lit===0?slate:lit<3?[2.5,1.35,.55]:[1.5,2.24,2.81]);
      }
      panel('metal',x,5.06,8.52,.24,.2,.1,oxide);
      for(const dx of [-4.27,4.27])panel('metal',x+dx,.05,.19,7.87,.19,.1,metal);
    }
    const face=side<0?'nx':'px',x=side<0?10.56:69.44;
    const wall=(k,z,y,h,d,off,tint)=>{
      const a=x-side*off;
      b.deco(k,a-.03,a+.03,y,y+h,z-d/2,z+d/2,{skip:'py ny pz nz '+face,tint});
    };
    for(let i=0;i<7;i++){
      if(side<0&&i===6)continue; // 西牆接駕駛艙平台，保留外廊入口。
      const z=56+i*7.9;
      wall('corr',z,4.2,5.6,7.68,.1,oxide);
      for(let j=0;j<5;j++)for(let k=0;k<2;k++)
        wall('portGlass',z-2.9+j*1.44,12.7+k*1.94,1.78,1.32,.13,
          (i+j)%9===0?slate:(i+side)%3===0?[3.05,1.94,.84]:[1.35,2.36,3.14]);
      wall('metal',z,11.6,.58,7.72,.19,metal);
      wall('metal',z-3.87,0,18,.3,.19,[.59,.45,.2]);
    }
    for(const y of [3.13,3.72,10.54])wall('metal',82,y,.33,58.7,.29,y===3.72?brass:oxide);
  }
  for(const x of [-90,-75,-55])for(const dx of [-.47,.47])for(const y of [.16,.87,1.58,2.29])
    prop('cardboard_box_01',x+dx,-88,y,dx*.15,{solid:false,scale:(x===-75?.77:.94)});
  for(const x of [-81,-64,-47]){
    detail(x,.05,-127.25,8.8,2.8,.22,oxide);
    for(let k=0;k<6;k++)detail(x,.56+k*.31,-127.06,7.92,.12,.17,slate);
    for(const dx of [-4.2,4.2])detail(x+dx,.32,-127.,.18,2.27,.26,brass);
  }
  // 同款箱籠各自有碰撞與破壞判定。保持兩門間的主通道及巡邏點暢通。
  for(const [x,z] of [[-82,-105],[-77,-95],[-67,-112],[-58,-105],[-52,-93],[28,69],[32,82],[20,74],[55.5,74]]){
    for(const d of [-.65,.65])for(const y of [0,.55])prop('wooden_military_crate',x+d,z,y,0,{scale:1.2,hit:'wood'});
    prop('plastic_crate_02',x+.4,z,1.1,.17);
    prop('barrel_03',x+1.7,z);
  }
  for (const x of [-90, -75, -55]) { prop('plastic_crate_02', x, -117); prop('steel_frame_shelves_01', x, -88, 0, 0, { scale: .14 }); }
  for (const [x, z, c] of [[-95, -50, [.55, .38, .3]], [-60, -52, paint], [-20, -74, [.63, .58, .4]], [30, -85, paint]]) container(x, z, c);
  for (const [x, z] of [[-78, -64], [-42, -59], [-8, -63], [22, -58], [0, 24], [29, 35]]) prop('concrete_road_barrier_02', x, z, 0, Math.PI / 2);
  // 第 3 章起點前方的掩體，留出中間往起重架的路。
  for (const [x, z] of [[-3.5, 10.4], [-1.9, 10.4], [-7, 14.5], [-5.4, 14.5]]) prop('concrete_road_barrier_02', x, z, 0, 0);
  target('jam1', -71, -71); target('jam2', -38, -71); target('jam3', -4, -71);
  shed(10, 36, -51, -23, 5.2, 'z', 1.4);
  prop('metal_office_desk', 25, -31); item('rec_a', 'cardboard_box_01', 20, -31, .8);
  item('rec_b', 'cardboard_box_01', 25, -31, .8); item('rec_c', 'cardboard_box_01', 30, -31, .8);
  target('exitLock',26,-18);
  M.marks.key = V(25, -37, .8);
  table(25,-37,.76,.8,.6);
  M.keyMesh = M.keyHandle = visual(()=>{
    detail(25,.8,-37,.33,.035,.2,[.58,.68,.66]);detail(25,.837,-37,.28,.007,.16,darkPanel);
    for(let i=0;i<4;i++)detail(24.9+i*.065,.845,-36.945,.035,.006,.055,brass);
    detail(25,.845,-37.025,.16,.009,.06,[.58,.68,.66]);
  });
  // 第 3 章：修船棚的圓拱輪廓與機體維修架，樓梯可從地面一路走到胸前。
  shed(10, 70, 52, 112, 24, 'z', 7);
  // 修船棚只畫可見的翼板、桁架腹板與地面標線，沿用靜態批次。
  const safety=[.78,.46,.095],girder=[.23,.29,.32];
  const sheet=(pts,n,tint)=>b.B.landmarkPaint.quad(...pts,n,[1,1,1,1],null,tint);
  const stripe=(x,z,w,d)=>sheet([[x,.045,z],[x,.045,z+d],[x+w,.045,z+d],[x+w,.045,z]],[0,1,0],safety);
  for(const side of [-1,1]){
    const edge=40+side*28.7;
    detail(edge,18,82,1.24,.69,58,girder);
    stripe(40+side*9,53,.23,58);
    for(let z=54;z<111;z+=6){
      stripe(side<0?28.6:49.3,z,2.1,.20);
      for(let k=0;k<3;k++){
        const x=40+side*29.15,y=.34+k*.54,d=side*.18;
        sheet([[x,y,z-d],[x,y,z+d],[x,y+.25,z+d],[x,y+.25,z-d]],[-side,0,0],safety);
      }
    }
    for(let i=0;i<6;i++){
      const x=40+side*(7+i*4);
      sheet([[x,0,111.48],[x,23,111.48],[x+.39,23,111.48],[x+.39,0,111.48]],[0,0,-1],girder);
    }
    for(const y of [5,11,17,22]){
      const x=40+side*17.6;
      sheet([[x-11.5,y,111.39],[x-11.5,y+.37,111.39],[x+11.5,y+.37,111.39],[x+11.5,y,111.39]],[0,0,-1],girder);
    }
  }
  for(const z of [66,90,108]){
    detail(40,20,z,58.6,.42,.68,girder);
    for(const x of [29.3,56.7]){
      beam([x,20,z],[x,16.2,z],.061);
      detail(x,16.1,z,1.33,.61,1.77,slate);
      lightPanel(x,16.29,z-.93,1.06,.19,.06,amber);
    }
    detail(40,23.72,z,58.6,.35,.45,girder);
    for(let i=0;i<14;i++){
      const x=11.3+i*4.1,a=i%2?23.8:20.15,c=i%2?20.15:23.8;
      sheet([[x,a,z],[x,a+.28,z],[x+4.1,c+.28,z],[x+4.1,c,z]],[0,0,-1],metal);
    }
    for(const x of [18,28,52,62])lightPanel(x,19.93,z,3.08,.065,.64,pearl,'nx px nz pz py');
  }
  box('brick', 70, 120, 0, 11, 76, 112); roof(70, 120, 76, 112, 11, 4);
  M.marks.mech = V(40, 103); M.marks.hatch = V(40, 99.8, 12.4);
  M.marks.mechPath = [V(134, -45), V(134, 40), V(134, 130)];
  stairs(2, 6, 60, 74, 0, 7); deck(2, 6, 74, 90, 7); stairs(2, 6, 90, 102, 7, 12.4);
  deck(2, 32, 102, 107, 12.4); deck(30, 34, 98, 107, 12.4); deck(32, 43, 98, 101.5, 12.4);
  for (const x of [2, 6]) beam([x, 8, 74], [x, 8, 90], .035);
  beam([2, 13.4, 107], [32, 13.4, 107], .035);
  // 懸臂走道的鋼索與導引燈沿兩側佈置，保持樓梯及駕駛艙前方淨空。
  for(const x of [8,15,22,29,36,42]){
    const z=x<34?102:98;
    beam([x,12.2,z],[x,19.9,108],.058);
    detail(x,12.18,z-.15,.52,.22,.36,brass);
    lightPanel(x,12.19,z-.35,.36,.095,.1,x<34?amber:pearl,'nx px pz py ny');
  }
  for(const side of [-1,1]){
    const x=40+side*17.7;
    for(let j=0;j<4;j++){
      const y=3.6+j*4.35;
      b.deco('corr',x-10,x+10,y,y+1.9,111.33,111.4,{skip:'nx px pz py ny',tint:oxide});
      for(let k=0;k<7;k++){
        const a=x-9.6+k*2.8;
        lightPanel(a,y+.16,111.28,2.62,1.54,.07,(k+j)%3===0?slate:j<2?[.53,.64,.75]:[1.3,2.14,2.64],'nx px pz py ny');
      }
    }
    for(const dx of [-10.1,10.1])detail(x+dx,.025,111.15,.47,22.8,.27,girder);
    for(let k=0;k<8;k++)detail(x,1.05+k*.12,111.28,19.9,.063,.33,oxide);
  }
  prop('tool_cart', 20, 86); prop('steel_frame_shelves_01', 60, 98, 0, 0, { scale: .14 }); prop('propane_tank', 57, 58);
  item('fuse', 'old_military_crate', 19, 40); item('panel1', null, 18, 62); item('panel2', null, 62, 62);
  prop('utility_box_02', 18, 61, 0, 0, { noBreak: true }); prop('utility_box_02', 62, 61, 0, 0, { noBreak: true });
  target('tow1', 58, 90); target('tow2', 23, 91);
  target('override',64,82);
  const operationKinds={B3:['alarm','alarm'],B4:['lock'],C4:['terminal','terminal'],C6:['oxygen','medicine'],C7:['manifest'],
    D2:['power','lock'],D2C:['relay'],KEY2:['terminal','terminal'],F3:['crane','crane'],G3:['fuse','fuse','pump']};
  for(const E of ENCOUNTERS)if(E.operation?.kind==='console')
    M.operationProps[E.id]=E.operation.points.map((point,i)=>operationProp(point,operationKinds[E.id]?.[i]||'terminal'));
  // 駕駛員通過時由琥珀轉綠，掃描器收至地坪，不會擋住之後離棚的蒼焰。
  M.operationProps.G4=ENCOUNTERS.find(e=>e.id==='G4').operation.points.map(([x,z],i)=>{
    const axis=i===1;
    const body=visual(()=>{
      for(const side of [-1,1]){
        const X=x+(axis?side*2.5:0),Z=z+(axis?0:side*2.5);
        detail(X,0,Z,.42,.21,.42,slate);
        detail(X,.21,Z,.18,1.15,.18,oxide);
        detail(X,1.36,Z,.25,.5,.25,[1.7,.74,.12]);
      }
    });
    const strip=visual(()=>{for(const d of [-.22,.22])detail(x+(axis?0:d),.04,z+(axis?d:0),axis?4.8:.09,.02,axis?.09:4.8,[1.7,.74,.12]);});
    let installed=false;
    return {p:V(x,z),pin:V(x,z,1.2),body,lamp:strip,get installed(){return installed;},
      install(){installed=true;body.hide();strip.tint([.12,1.35,.58]);},
      reset(){installed=false;body.show();strip.resetTint();}};
  });
  const restoreProps=RELAY_RESTORE.operation.points.map(point=>operationProp(point,'portableRelay'));
  const intactProps=RELAY_CUSTOMS.intact.operation.points.map(point=>operationProp(point,'customsLog'));
  const damagedProps=RELAY_CUSTOMS.damaged.operation.points.map(point=>operationProp(point,'transferFax'));
  for(const h of [...restoreProps,...intactProps,...damagedProps])h.hide();
  M.setRelayOpening=relay=>{
    const id=RELAY_RESTORE.id, active=!!M.operationProps[id];
    if(relay==='damaged'&&!active){M.operationProps[id]=restoreProps;for(const h of restoreProps)h.reset();}
    else if(relay!=='damaged'&&active){delete M.operationProps[id];for(const h of restoreProps)h.hide();}
    const customsId=RELAY_CUSTOMS.intact.id, previous=M.operationProps[customsId];
    const next=relay==='intact'?intactProps:relay==='damaged'?damagedProps:undefined;
    if(next===previous)return;
    for(const h of previous||[])h.hide();
    if(next){M.operationProps[customsId]=next;for(const h of next)h.reset();}
    else delete M.operationProps[customsId];
  };
  const manifest=M.operationProps.C7[0],installManifest=manifest.install,resetManifest=manifest.reset;
  manifest.install=()=>{installManifest();showOpeningConvoy(false);};
  manifest.reset=()=>{resetManifest();showOpeningConvoy(true);};
  for (const z of [57, 70, 84, 98]) {
    beam([11, 22, z], [69, 22, z], .17); beam([11, 23.5, z], [69, 23.5, z], .14);
    for (let x = 11; x < 68; x += 6) beam([x, 22, z], [x + 6, 23.5, z], .075);
  }
  // 導向線和機位邊框直接併入幾何，不新增貼圖。
  for (const x of [28, 52]) b.deco('metal', x, x + .1, .03, .035, 72, 108, { tint: [.9, .64, .15] });
  for (const [x, z] of [[-180, -163], [-130, -99], [-70, -100], [40, 75], [40, 95]])
    M.lights.push({ p: V(x, z, x === 40 ? 20 : 5), c: 0xc6dce3, i: x === 40 ? 300 : 45, d: x === 40 ? 38 : 13 });

  // 後兩章的尺度重新設計：貨櫃堆場、散裝筒倉、門式起重機、海船與出口。
  shed(214, 325, -267, -175, 18, 'x', 8); shed(407, 534, -275, -180, 16, 'x', 5);
  // 運輸道裝卸棚的遮雨簷、換氣格柵與月台號燈，以外牆一面併入原材質。
  for(const [a,c,z] of [[214,325,-175],[407,534,-180]]){
    for(let x=a+8;x<c-6;x+=17){
      b.deco('corr',x-6,x+6,0,7.4,z+.035,z+.07,{skip:'nx px nz py ny',tint:oxide});
      b.deco('metal',x-6.6,x+6.6,7.25,7.67,z,z+3.45,{skip:'nz',tint:metal});
      for(const y of [1,2.2,3.4,4.6,5.8])
        b.deco('metal',x-5.97,x+5.97,y,y+.18,z+.095,z+.14,{skip:'nx px nz py ny',tint:slate});
      for(const d of [-1,1]){
        detail(x+d*6.13,0,z+.19,.42,7.36,.52,oxide);
        detail(x+d*6.13,.06,z+.46,.4,1.85,.2,brass);
        lightPanel(x+d*3.9,7.05,z+2.6,3.2,.22,.27,d===1?amber:pearl);
      }
    }
  }
  for (const x of [155, 183, 211]) {
    pipe(x, 0, 195, 10, 31, 'metal', [.68, .7, .66]);
    const g = new THREE.ConeGeometry(10, 6, 16); mesh('metal', g, x, 34, 195, 0, { tint: [.64, .66, .61] }); g.dispose();
    for (const y of [2, 8, 16, 24, 30]) {
      const ring = new THREE.TorusGeometry(10.07, .08, 4, 16).rotateX(Math.PI / 2);
      mesh('rust', ring, x, y, 195, 0); ring.dispose();
    }
    beam([x, 30, 195], [x, 30, 236], .45);
    solid.add({ x0: x - 10, x1: x + 10, y0: 0, y1: 37, z0: 185, z1: 205, mat: 'metal' });
  }
  const colors = [[.4,.66,.69], [.88,.37,.25], [.77,.70,.55], [.28,.45,.66], [.69,.59,.33]];
  for (const x0 of [230, 420]) for (let row = 0; row < 5; row++) for (let col = 0; col < 18; col++) {
    const x = x0 + col * 5, z = -53 + row * 26;
    for (let level = 0; level < 1 + (row + col) % 3; level++) container(x, z, colors[(3*row+7*col+level*3) % colors.length], level * 2.6, 12.2, level < (row + col) % 3);
  }
  for (const z of [-210, -60, 15, 75, 175]) for (let j = 0; j < 4; j++) {
    container(555 + j * 5, z, colors[j], 0); if (j % 2) container(555 + j * 5, z, colors[j], 2.6);
  }
  // 岸邊轉運棚：坡屋面、裝卸月台、斜撐與通風百葉形成不同於堆場的輪廓。
  // x=600 的撤離車道與敵機落點保留；設備只在既有碼頭的作業帶內。
  for (const [z0, z1] of [[-168, -135], [-20, 10], [82, 103]]) {
    box('concrete', 625, 666, 0, 1.2, z0, z1, { tint: [.67,.65,.59] });
    box('brick', 647, 666, 1.2, 8.6, z0, z1);
    for (const z of [z0-.12, z1+.12]) {
      box('metal', 647, 666, 8.6, 9, z-.15, z+.15, { tint: [.61,.65,.65] });
      for (let x=649; x<665; x+=3) {
        b.deco('portGlass', x,x+2,5.8,7.2,z-.025,z+.025);
        for (const y of [5.8,6.5,7.2]) b.deco('metal',x,x+2,y-.035,y+.035,z-.06,z+.06,{tint:metal});
      }
    }
    b.B.corr.quad([624,7.4,z1+.8],[666.7,9.2,z1+.8],[666.7,9.2,z0-.8],[624,7.4,z0-.8],[-.042,.999,0],[1,1,1,1],null,[.65,.68,.65]);
    b.B.corr.quad([624,7.34,z0-.8],[666.7,9.14,z0-.8],[666.7,9.14,z1+.8],[624,7.34,z1+.8],[.042,-.999,0],[.7,.7,.7,.7],null,[.65,.68,.65]);
    for (const z of [z0+1,z1-1]) {
      box('metal',625,625.22,1.2,7.45,z-.11,z+.11,{tint:metal});
      beam([625,5.9,z],[628.5,7.6,z],.08);
      beam([624,7.4,z],[666.7,9.2,z],.1); pipe(666.3,0,z,.12,9,'rust');
    }
    for (let z=z0+4; z<z1-2; z+=8) {
      b.deco('corr',646.88,646.98,1.2,5.7,z,z+5,{tint:[.46,.55,.57]});
      for (const zz of [z,z+5]) b.deco('metal',646.72,647,1.2,5.9,zz-.1,zz+.1,{tint:metal});
      box('metal',626,628,1.2,1.4,z,z+4,{tint:[.25,.27,.26],solid:false});
      for (const zz of [z+.7,z+3.3]) b.deco('metal',624.85,625.04,.35,.95,zz-.4,zz+.4,{tint:[.12,.14,.15]});
    }
    for (let z=z0+2; z<z1-2; z+=6) {
      box('metal',664.9,665.7,9.2,9.5,z,z+3,{tint:[.52,.57,.56],solid:false});
      for (let k=0;k<4;k++) b.deco('metal',664.75,665.85,9.5+k*.13,9.55+k*.13,z,z+3,{tint:metal});
    }
  }
  // 管線支架和閥件；不是一排沒有接頭的巨型方塊。
  for (const z0 of [-302, 132]) {
    for (const y of [2.2,3.2]) beam([626,y,z0],[626,y,z0+34],.23,'metal',[.56,.61,.58]);
    for (let z=z0;z<=z0+34;z+=8) {
      box('concrete',624.8,627.2,0,.5,z-.55,z+.55);
      beam([626,0,z],[626,3.4,z],.12); beam([624.9,2,z],[627.1,2,z],.08);
    }
    for (const z of [z0+4,z0+27]) {
      pipe(626,3.2,z,.12,.65,'metal');
      const g=new THREE.TorusGeometry(.36,.045,4,12).rotateX(Math.PI/2);
      mesh('metal',g,626,3.87,z,0,{tint:[.58,.28,.18]});g.dispose();
    }
  }
  function forklift(x,z) {
    const base=1.2;
    const ochre=[.78,.49,.14], rubber=[.14,.16,.17];
    box('metal',x-1,x+1,.6+base,1.3+base,z-1.5,z+1.3,{tint:ochre});
    box('metal',x-.95,x+.95,1.3+base,1.7+base,z-.9,z-.3,{tint:ochre});
    b.deco('metal',x-.43,x+.43,1.25+base,1.4+base,z-.25,z+.4,{tint:rubber});
    b.deco('metal',x-.43,x+.43,1.4+base,2.05+base,z-.3,z-.15,{tint:rubber});
    for(const dx of [-1,1])for(const dz of [-.95,.9]) {
      const g=new THREE.CylinderGeometry(.48,.48,.27,12).rotateZ(Math.PI/2);
      mesh('metal',g,x+dx,.5+base,z+dz,0,{tint:rubber});g.dispose();
    }
    for(const dx of [-.82,.82])for(const dz of [-.55,.85])beam([x+dx,1.3+base,z+dz],[x+dx,2.85+base,z+dz],.055);
    box('metal',x-.93,x+.93,2.85+base,2.97+base,z-.7,z+1,{tint:ochre,solid:false});
    for(const dx of [-.55,.55]) {
      box('metal',x+dx-.09,x+dx+.09,.3+base,3.3+base,z+1.45,z+1.6,{tint:metal});
      b.deco('metal',x+dx-.12,x+dx+.12,.28+base,.37+base,z+1.5,z+3.15,{tint:metal});
    }
    beam([x-.65,.65+base,z+1.56],[x+.65,.65+base,z+1.56],.08);
  }
  forklift(634,-143);forklift(633,92);
  for(const [x,z] of [[637,-158],[632,-6],[640,87]]) {
    for(const y of [1.2,2.35]) {
      for(let i=0;i<4;i++)b.deco('rust',x-1.3,x+1.3,y,y+.12,z-.9+i*.5,z-.62+i*.5,{tint:[.72,.59,.4]});
      for(const dx of [-.95,.95])b.deco('rust',x+dx-.12,x+dx+.12,y-.18,y,z-.9,z+1,{tint:[.66,.5,.32]});
    }
    box('corr',x-1.15,x+1.15,1.32,2.3,z-.8,z+.85,{tint:[.65,.62,.51]});
  }
  // 港務辦公樓：磚構、逐層玻璃與屋頂水箱，不用住宅樓體輪廓。
  box('brick', 500, 546, 0, 20, 240, 278);
  for (const z of [239.95, 278.05]) for (const y of [3, 7.5, 12, 16.5]) for (let x = 503; x < 542; x += 6) {
    const back=z<250?'pz':'nz';
    b.deco('portGlass', x, x + 3.4, y, y + 2.1, z - .025, z + .025,{skip:'px nx py ny '+back});
    for (const xx of [x, x + 1.7, x + 3.4]) b.deco('metal', xx - .035, xx + .035, y - .05, y + 2.15, z - .06, z + .06,{skip:'py ny '+back});
    b.deco('concrete', x - .15, x + 3.55, y - .18, y - .06, z - .2, z + .2,{skip:'ny '+back});
  }
  // 辦公樓的側面同樣有窗台、豎梃與分層線；石質牆腳、入口雨庇和排水管具有實際厚度。
  for(const x of [499.95,546.05])for(const y of [3,7.5,12,16.5])for(let z=243;z<273;z+=6) {
    const back=x<520?'px':'nx';
    b.deco('portGlass',x-.025,x+.025,y,y+2.1,z,z+3.4,{skip:'pz nz py ny '+back});
    for(const zz of [z,z+1.7,z+3.4])b.deco('metal',x-.06,x+.06,y-.05,y+2.15,zz-.035,zz+.035,{skip:'py ny '+back});
    b.deco('concrete',x-.2,x+.2,y-.18,y-.06,z-.15,z+3.55,{skip:'ny '+back});
  }
  b.deco('concrete',499.8,546.2,.025,.65,239.8,278.2,{skip:'py ny',tint:[.69,.67,.59]});
  for(const x of [500,546])for(const z of [240,278]) {
    b.deco('concrete',x-.16,x+.16,.65,20,z-.16,z+.16,{skip:'py ny',tint:[.7,.69,.63]});
    pipe(x+1,0,z,.055,20,'metal');
  }
  b.deco('portGlass',520.9,525.1,.65,3.1,239.82,239.84,{skip:'px nx py ny pz'});
  for(const x of [520.9,523,525.1])b.deco('metal',x-.04,x+.04,.65,3.12,239.75,239.87,{skip:'py ny pz'});
  b.deco('metal',519.8,526.2,3.15,3.27,238.1,240,{tint:paint,skip:'pz'});
  for(const x of [520,526])beam([x,2.7,239.8],[x,3.18,238.3],.045);
  for (const y of [4.5, 9, 13.5, 20]) b.deco('concrete', 499.8, 546.2, y, y + .18, 239.8, 278.2, { skip: 'py ny', tint: [.72, .73, .7] });
  box('concrete', 499.5, 546.5, 20, 20.3, 239.5, 278.5); pipe(519, 20.3, 262, 3, 4, 'metal');
  roof(498.5, 547.5, 238.5, 243, 22, 1.2);
  // 補修路面、行車磨耗與裝卸泊位線直接合併進既有材質。
  for (let i = 0; i < 58; i++) {
    const x = -220 + ((i * 137) % 860), z = -560 + ((i * 233) % 820);
    b.deco('floor', x, x + 2 + i % 7, .031, .034, z, z + 1 + i % 4, { tint: [.65, .68, .69] });
  }
  for (const z of [-148, -92, 96, 144]) for (let x = 180; x < 580; x += 35) {
    b.deco('floor', x, x + 22, .033, .036, z, z + .12, { tint: [.71, .58, .32] });
    b.deco('floor', x, x + .12, .033, .036, z, z + 8, { tint: [.71, .58, .32] });
  }
  for (const z of [-240, -60, 210]) {
    // 兩腿落在道路外側，橫樑與斜拉桁架跨過岸邊。
    for (const x of [637, 672]) for (const dz of [-12, 12]) {
      beam([x, 0, z + dz], [x + 4, 52, z + dz], .65, 'metal', paint);
      beam([x, 2, z + dz], [x + 4, 24, z - dz], .28, 'metal', paint);
      box('metal', x - 2, x + 3, 0, 2, z + dz - 4, z + dz + 4, { tint: paint });
      solid.add({ x0: x - 1, x1: x + 5, z0: z + dz - 1, z1: z + dz + 1, y0: 0, y1: 52, mat: 'metal' });
    }
    for (const dz of [-3.5, 3.5]) {
      box('metal', 637, 781, 51.2, 52.8, z + dz - .6, z + dz + .6, { tint: paint, solid: false });
      beam([637, 54, z + dz], [781, 54, z + dz], .05);
      for (let x = 637; x < 781; x += 9) beam([x, 52.8, z + dz], [x, 54, z + dz], .045);
    }
    for (let x = 637; x < 781; x += 9) beam([x, 51.8, z - 3.5], [x + 9, 51.8, z + 3.5], .11, 'metal', paint);
    box('metal', 713, 719, 50, 51.2, z - 4.8, z + 4.8, { tint: metal, solid: false });
    beam([637, 62, z], [748, 54, z], .26, 'metal', paint);
    for (let x = 640; x < 780; x += 12) beam([x, 51, z], [x + 12, 54, z], .14, 'metal', paint);
    for (const dz of [-8, 8]) beam([715, 52, z + dz], [715, 5, z + dz], .035, 'rust');
    box('metal', 636, 679, 49, 51, z - 3, z + 3, { tint: paint });
    box('corr', 645, 651, 44, 49, z + 2, z + 7, { tint: [.62, .68, .68] });
    b.deco('portGlass', 645.3, 650.7, 46, 48.6, z + 7.01, z + 7.03);
    for (const x of [638, 639]) beam([x, 2, z - 12], [x, 49, z - 12], .04);
    for (let y = 2; y < 49; y += .6) beam([638, y, z - 12], [639, y, z - 12], .025);
  }
  // 船體以輪廓拉伸，有收尖船首、船舷和多層艦橋，避免另一個巨大方盒。
  const hull = new THREE.Shape(); hull.moveTo(-16, -65); hull.lineTo(16, -65); hull.lineTo(16, 38); hull.quadraticCurveTo(15, 60, 0, 73); hull.quadraticCurveTo(-15, 60, -16, 38); hull.closePath();
  const hullG = new THREE.ExtrudeGeometry(hull, { depth: 9, bevelEnabled: true, bevelSegments: 1, steps: 1, bevelSize: 1, bevelThickness: 1, curveSegments: 8 }).rotateX(-Math.PI / 2).rotateY(Math.PI);
  mesh('rust', hullG, 735, -4, 45, 0, { tint: [.37, .3, .27], solid: true }); hullG.dispose();
  box('metal', 722, 748, 5, 5.4, -13, 80, { tint: metal, solid: false });
  for (let level = 0; level < 3; level++) box('wall', 722 + level, 748 - level, 5 + level * 4, 9 + level * 4, -17 + level, 6 - level, { tint: [.73, .78, .77], solid: false });
  for (let i = 0; i < 12; i++) container(728 + (i % 3) * 5, 23 + Math.floor(i / 3) * 16, colors[i % 4], 5.5);
  for (const x of [718.8,751.2]) {
    b.deco('metal',x-.08,x+.08,2.8,3.2,-17,80,{tint:[.73,.73,.64]});
    for(const z of [0,12,24,36,48,60,72]) {
      const ring=new THREE.TorusGeometry(.35,.065,4,10).rotateY(Math.PI/2);
      mesh('metal',ring,x,1.8,z,0,{tint:[.12,.15,.17]});ring.dispose();
    }
  }
  beam([734, 17, -10], [734, 33, -10], .14); beam([724, 28, -10], [745, 28, -10], .07);
  for (const x of [723, 747]) for (let z = 8; z < 88; z += 5) {
    beam([x, 5.5, z], [x, 6.6, z], .035);
    beam([x, 6.6, z], [x, 6.6, z + 5], .035);
  }
  for (const z of [-17.05, 6.05]) for (let x = 724; x < 746; x += 3) b.deco('portGlass', x, x + 2.2, 14.4, 16.2, z - .02, z + .02);
  for (const x of [724.95, 745.05]) for (const z of [-11, -6, -1]) b.deco('portGlass', x - .02, x + .02, 14.4, 16.2, z, z + 3);
  pipe(735, 17, -6, 1.8, 7, 'rust', [.42, .37, .32]); pipe(728, 5.5, 93, .45, 5, 'metal');
  for (const z of [-50, 15, 80]) {
    // 錨樁、纜繩與船舷護胎均是合併低面數幾何。
    pipe(677, 0, z, .3, 1, 'rust'); beam([677, .5, z], [719, 4.6, z + 7], .04, 'rust');
    const g = new THREE.TorusGeometry(.8, .22, 5, 12).rotateY(Math.PI / 2);
    mesh('metal', g, 717.6, 2, z + 4, 0, { tint: [.18, .19, .2] }); g.dispose();
  }

  // 疏散路保留寬度給兩輛車；標線、岸邊護柱與防波堤消波塊都是共用材質。
  for (let x = 190; x < 585; x += 14) b.deco('floor', x, x + 7, .03, .035, -120.06, -119.94, { tint: [.7, .72, .65], skip: 'ny nx px nz pz' });
  for (const z of [-360,-520]) for(let x=114;x<644;x+=16)
    b.deco('floor',x,x+7,.03,.035,z-.07,z+.07,{tint:[.78,.69,.53],skip:'ny nx px nz pz'});
  for (let z = -570; z < 280; z += 14) b.deco('floor', 599.94, 600.06, .03, .035, z, z + 7, { tint: [.7, .72, .65], skip: 'ny nx px nz pz' });
  for (let z = -570; z < 280; z += 18) {
    pipe(676, 0, z, .3, .8, 'rust');
    const g = new THREE.CylinderGeometry(.6, 1.3, 5, 5).rotateZ(.8);
    mesh('concrete', g, 684, -1.2, z, 0, { tint: [.64, .67, .66] });
    g.rotateX(Math.PI / 2); mesh('concrete', g, 684, -1.2, z, 0, { tint: [.62, .65, .64] }); g.dispose();
  }
  for (const [x,z] of [[574,-290],[573,145],[620,-380],[620,240]]) {
    pipe(x,0,z,.2,18,'metal',[.66,.68,.65]);
    box('concrete',x-.65,x+.65,0,.7,z-.65,z+.65);
    beam([x-2,18,z],[x+2,18,z],.09);
    for(const dx of [-1.5,-.5,.5,1.5]) {
      b.deco('metal',x+dx-.35,x+dx+.35,17.8,18.3,z-.4,z+.35,{tint:metal});
      b.deco('portGlass',x+dx-.28,x+dx+.28,17.88,18.23,z+.351,z+.36,{tint:[1.3,1.4,1.25]});
    }
  }
  // 海堤的分段壓頂與潮線，遠看也能區分乾燥作業坪和濕潤岸壁。
  for(let z=-585;z<315;z+=8) {
    b.deco('concrete',678.6,680.2,.82,1.02,z,z+7.92,{tint:[.69,.7,.64]});
    b.deco('concrete',679.99,680.02,-1.8,-.35,z,z+7.92,{tint:[.31,.38,.33],shade:()=>1});
  }
  // 神戶港客船泊位與岸壁附件。留在 x=680 海側，不侵入 x=600 的撤離車道。
  kobeHarborScenery(portArt,{launches:[[694,-430,0,1.1]],quays:[[SHORE,-270,384,Math.PI/2]],
    moorings:[[[679,.85,-459],[689,1.4,-442]],[[679,.85,-395],[689,1.4,-418]]],
  });
  for (const [x, z] of [[560, -340], [640, -320], [540, -130], [558, 132], [555, -420]]) {
    const g = new THREE.CylinderGeometry(1, 1.8, 3.4, 6); mesh('concrete', g, x, 1.7, z, 0, { tint: [.68, .66, .6] }); g.dispose();
    solid.add({ x0: x - 1.8, x1: x + 1.8, y0: 0, y1: 3.4, z0: z - 1.8, z1: z + 1.8, mat: 'concrete' });
  }
  for (const z of [-360, -335, -295]) for (const x of (z===-360?[650]:[550,650])) {
    box('concrete', x - 4, x + 4, 0, 2.4, z - 1.2, z + 1.2, { tint: [.63, .65, .6] });
    beam([x - 2, 0, z - 1], [x + 2, 3, z + 1], .23, 'rust'); beam([x + 2, 0, z - 1], [x - 2, 3, z + 1], .23, 'rust');
  }
  pipe(650, 0, -510, 3.5, 25, 'wall', [.75, .77, .7]); pipe(650, 25, -510, 4, 2, 'metal');
  for (const x of [646.5, 653.5]) beam([x, 27, -510], [x, 30, -510], .15);
  box('portGlass', 646.5, 653.5, 27, 30, -513.5, -506.5, { solid: false });
  const cap = new THREE.ConeGeometry(5, 3, 16); mesh('metal', cap, 650, 31.5, -510, 0, { tint: [.46, .4, .32] }); cap.dispose();
  for (const d of [-1,1]){
    detail(190+4*d,0,-142.18,.24,9,.22,oxide);
    detail(602.25,0,-520+d*4,.26,11,.26,oxide);
  }
  // 一張 512×256 指示牌共用到三處；遠景仍能辨識港口而非住宅城。
  if (typeof document !== 'undefined') {
    const cv = document.createElement('canvas'); cv.width = 512; cv.height = 256;
    const cx = cv.getContext('2d'); cx.fillStyle = '#233a40'; cx.fillRect(0, 0, 512, 256);
    cx.strokeStyle = '#97aeb0'; cx.lineWidth = 6; cx.strokeRect(8, 8, 496, 240);
    const draw = () => {
      cx.fillStyle = '#233a40'; cx.fillRect(0, 0, 512, 256); cx.strokeStyle = '#97aeb0'; cx.lineWidth = 6; cx.strokeRect(8, 8, 496, 240);
      cx.textAlign = 'center'; cx.fillStyle = '#dfdfc8'; cx.font = 'bold 48px ' + JAPANESE_FONT; cx.fillText(PORT_LABELS[0], 256, 90);
      cx.font = '32px ' + JAPANESE_FONT; cx.fillText(PORT_LABELS[1], 256, 155);
      cx.font = '24px ' + JAPANESE_FONT; cx.fillText(PORT_LABELS[2], 256, 212);
    }; draw();
    const texture = new THREE.CanvasTexture(cv); texture.colorSpace = THREE.SRGBColorSpace; texture.name = 'port-signs';
    document.fonts?.load('bold 48px "Noto Sans JP"', PORT_LABELS.join('')).then(() => { draw(); texture.needsUpdate = true; }).catch(() => {});
    const mat = new THREE.MeshStandardMaterial({ map: texture, roughness: .8 });
    const g = new THREE.PlaneGeometry(10, 5);
    for (const [x, y, z, ry] of [[-180, 7.56, -207.665, Math.PI], [190, 7, -142, 0], [602, 9, -520, -Math.PI/2]]) {
      const sign = new THREE.Mesh(g, mat); sign.position.set(x, y, z); sign.rotation.y = ry; scene.add(sign);
    }
  }
  M.japanSites = { tower: [640, 400, 1, 0], maritime: [570, 405, 1, 0], waterfront: [514,SHORE,320,477], shrine: [-243, -275, .75, 0], streets: [
    [-211,-208,Math.PI,0,4],[-211,-130,Math.PI/2,0,0],[-111,-124,0,0,6],
    [-111,-72,0,0,5],[9,-5,0,0,1],[176,-135,0,0,4],
    [344,-138,Math.PI/2,0,0],[344,-200,Math.PI/2,0,6],[344,-265,Math.PI/2,0,4],
    [614,138,0,0,7],[614,66,0,0,6],[614,-8,0,0,5],
  ], shops: [[-216,-162,-251,1]], crossings: [[360,-143,0,22],[600,143,Math.PI,22]] };
  japaneseBuilder(b, M.japanSites);
  kobeStreetDetails(portArt,[[-190,-240,0,40,12],[566,320,0,72,12],[600,250,Math.PI/2,56,24,0,false]]);
  M.streetSites={frontages:[
    {x:-189,z:-251,ry:0,length:54,depth:5,ground:.12,kind:'shopping'},
    {x:-200,z:-205,ry:Math.PI,length:16,depth:2.1,ground:.12,kind:'service'},
    {x:-160,z:-205,ry:Math.PI,length:16,depth:2.1,ground:.12,kind:'service'},
    {x:-113,z:-100,ry:Math.PI/2,length:34,depth:1.3,kind:'service',gaps:[[-7,7]]},
    {x:-40,z:-100,ry:Math.PI/2,length:40,depth:1.2,kind:'service',gaps:[[-7,7]]},
    {x:36,z:-37,ry:Math.PI/2,length:22,depth:1.3,kind:'service'},
    {x:70,z:66,ry:Math.PI/2,length:20,depth:1.2,kind:'service'},
    {x:523,z:239.8,ry:Math.PI,length:46,depth:2.4,ground:.12,gaps:[[-4,4]]},
    {x:523,z:278.2,ry:0,length:46,depth:2.2,ground:.12,kind:'residential'},
    {x:615,z:-225,ry:-Math.PI/2,length:170,depth:3.5,kind:'service'},
    {x:615,z:35,ry:-Math.PI/2,length:140,depth:3.5,kind:'service'},
    {x:565,z:316,ry:0,length:94,depth:2.8,ground:.08,kind:'shopping'},
  ],parking:[{x:-159.5,z:-227.5,ry:0,stalls:3,bayWidth:2.8},{x:548,z:244,ry:Math.PI/2,stalls:4}],
  service:[{x:-182,z:-209,ry:Math.PI,length:12,width:4.4},{x:-98,z:-100,ry:-Math.PI/2,length:17,width:3},
    {x:380,z:-180,length:26,width:4.2},{x:566,z:-305,length:30,width:4},{x:640,z:142,length:26,width:4}],
  bicycles:[{x:-213,z:-250.4,count:2,ground:.12},{x:510,z:239.1,ry:Math.PI,count:2,ground:.12}],
  planters:[{x:-201,z:-250.25,length:2},{x:-183,z:-250.25,length:2},{x:-164,z:-250.25,length:1.7},
    {x:506,z:238.8,length:2.2},{x:540,z:238.8,length:2.2},{x:536,z:317.5,length:2.4},{x:603,z:317.5,length:2.4}],
  utilities:[{x:-208.3,z:-197,ry:-Math.PI/2,kind:'power'},{x:-96,z:-119,ry:-Math.PI/2,kind:'power'},
    {x:36,z:-47,ry:Math.PI/2},{x:546.2,z:264,ry:Math.PI/2,kind:'power'},{x:647,z:-162,ry:-Math.PI/2,kind:'power'}]};
  M.streetscape=kobeBlockStreets(portArt,M.streetSites);
  M.baseColliders=solid.list.length;
  const kitanoStart=[...new Set(Object.values(b.B))].reduce((n,bucket)=>n+bucket.p.length/9,0);
  M.kitano=kitanoBuilder(b,{x:-169,z:-278,yaw:Math.PI,ground:0,detail:true});
  M.kitano.triangles=[...new Set(Object.values(b.B))].reduce((n,bucket)=>n+bucket.p.length/9,0)-kitanoStart;
  const connectorStart=b.B.landmarkPaint.p.length,signStart=b.B.kitanoSigns.p.length;
  for(const [x0,x1,z0,z1]of [[-154,-146,-272,-237],[-173,-154,-272,-264],[-173,-165,-278,-272]])
    b.deco('landmarkPaint',x0,x1,.026,.04,z0,z1,{tint:[.36,.37,.34],skip:'ny nx px nz pz'});
  b.deco('landmarkPaint',-154.1,-154,.04,2.7,-241,-240.9,{tint:[.22,.26,.23],skip:'ny'});
  b.B.kitanoSigns.quad([-157,2,-240.8],[-153.8,2,-240.8],[-153.8,2.8,-240.8],[-157,2.8,-240.8],[0,0,1],[1,1,1,1],kitanoSignUV(0));
  M.kitanoConnector={route:[[-150,0,-240],[-150,.04,-268],[-169,.04,-268],[-169,.035,-278]],triangles:(b.B.landmarkPaint.p.length-connectorStart+b.B.kitanoSigns.p.length-signStart)/9};
  M.autumn=buildAutumnTrees(scene,[[-216,-232,.76],[-200,-232,.73],[-174,-232,.81],[-166,-232,.72],
    [-238,-270,.7],[-249,-263,.76],[530,313,.82],[554,313,.83],[578,313,.79],[603,313,.86],
    [626,313,.8],[626,350,.86],[626,385,.81],[626,432,.8],[626,465,.82],...M.kitano.treePoints],
    (x,z)=>x>=M.kitano.bounds.x0&&x<=M.kitano.bounds.x1&&z>=M.kitano.bounds.z0&&z<=M.kitano.bounds.z1?(M.kitano.heightAt?.(x,z)??solid.floorAt(x,z,40)):0,{solid});
  const meshes = b.build(scene); M.meshes = meshes;
  M.triangles = meshes.reduce((sum, mesh) => sum + (mesh.geometry.index?.count || mesh.geometry.attributes.position.count) / 3, 0);
  M.carTriangles = M.cars.reduce((sum, car) => sum + car.triangles, 0);
  M.totalTriangles = M.triangles + M.carTriangles; M.totalMeshes = M.meshes.length + M.cars.reduce((sum, car) => sum + car.meshes.length, 0);
  M.baseTriangles=M.totalTriangles-M.kitano.triangles-M.kitanoConnector.triangles;
  contactAtlas.bake(solid.list);
  ground.userData.bakeContacts=contactAtlas.bake;
  // 沿用最近三盞燈的配置，照亮吊具和修船棚入口。
  M.lights.push({p:V(4,21.5,10.8),c:0xffcc8e,i:215,d:20},{p:V(12,29.5,10.8),c:0xcfefff,i:168,d:17});
  M.journey=portJourney(scene,solid,mats);
  scene.userData.lastlineLayout = M.layout;
  return M;
}
