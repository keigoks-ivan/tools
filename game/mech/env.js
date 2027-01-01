// 世界：真實天空（HDR 照明 + 高解析天空圖）、高度霧、地形與道路、城市、可踩倒的街道物件、碰撞查詢。
import * as THREE from 'three';
import { RGBELoader } from 'three/addons/loaders/RGBELoader.js';
import { ImprovedNoise } from 'three/addons/math/ImprovedNoise.js';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { makeFacade, FACADE_TILE, japaneseFacade } from './textures.js';
import { buildJapaneseCar } from './japanese-cars.mjs';
import { instancedCarMaterial } from './car-material.js';
import { facadeSigns } from './town-signs.mjs';
import { shopMaterial, shopUV, civicMaterial, civicUV, harborWater, streetGlassFragment } from './urban.js';
import { roofline } from './roofline.js';
import { streetfront, frontageProfile, frontageDetails } from './streetfront.js';
import { japaneseScenery } from './japan.js';
import { recessedFacade, storefrontOpenings, kobeStreetDetails, kobeBlockStreets } from './kobe-street.mjs';
import { autumnTreeTint, buildAutumnTrees, forestCanopy } from './kobe-autumn.js';
import { streetTreeGeometry, streetTreeMaterials, treeWind } from './street-trees.mjs';
import { decodeKobeRelief, kobeCityHeight, kobeElevation } from './kobe-relief.mjs';
import { loadRidge, buildRidge } from './ridge.js';
import { dressTower, dressRoof, landmarkHeight } from './tower.js';
import { kobeCityBlocks, kobeRailway, kobeWaterfront, KOBE_CITY } from './kobe-city.mjs';
import { kitanoScenery, kitanoSignMaterial, kitanoSignUV } from './kobe-kitano.js';
import { kitanoGardenMaterial } from './kobe-garden.mjs';
import { kitanoHeritageMaterial } from './kobe-heritage.mjs';
import { Solid } from './zero/kit.js';
import { buildMountainSortie } from './mountain-sorties.mjs?v=7';
import { BAY, inBay, BATTLEFIELDS, fieldHeight, fieldLayout, routeDistance, fieldGridCoordinate, fieldGridIndex, inClearing, inVault, inRiver, RIVER, RIVER_BED } from './battlefields.js';
import { buildAlleyBuildings, chipAlleyFace, resetAlleyFaces, settleAlley } from './hillside-street.mjs';
import { buildHillside } from './hillside-art.mjs';
import { buildLandingSite } from './landing-art.mjs?v=10';
import { SHORE_GLSL } from './landing-layout.mjs?v=7';
import { AVENUE, avenuePlan, avenueHeight, buildDepotBlock, dressAvenue } from './avenue.mjs';
import { Fracture, FRACTURE } from './fracture.mjs?v=1';
import { wallTint, roomLight, GLASS_TINT, GLASS_TILT, GLASS_SHINE, fireTime, fireSeat, woundSeat, FIRE_HEAD, fireSoot, FIRE_ROOM, FIRE_GLOW } from './facade-look.mjs?v=2';
import { Turf } from './turf.mjs?v=4';
import { SkyRoom, fogSun, shareFogSun } from './skies.mjs?v=3';
import { SKYLINE, skylinePlan, skylineHeight, dressSkyline } from './skyline.mjs';
import { BAYSIDE, AIRSIDE_GROUND, baysidePlan, baysideHeight, dressBayside } from './bayside.mjs';
import { NAVAL, navalPlan, dressNaval } from './naval-base.mjs';
import { BASE_LEVEL } from './landing-layout.mjs?v=7';
import { WANGAN, wanganPlan, wanganHeight, dressWangan } from './wangan.mjs';
// 各關專用的長條城區：範圍、街廓表、地形、街上的東西
const STRIPS = {
  avenue: { S: AVENUE, plan: avenuePlan, height: avenueHeight, dress: dressAvenue },
  wangan: { S: WANGAN, plan: wanganPlan, height: wanganHeight, dress: dressWangan },
  skyline: { S: SKYLINE, plan: skylinePlan, height: skylineHeight, dress: dressSkyline },
  bayside: { S: BAYSIDE, plan: baysidePlan, height: baysideHeight, dress: dressBayside },
  // 戶外場地的街區附屬區：地面由場地自己整平
  naval: { S: NAVAL, plan: navalPlan, height: () => BASE_LEVEL, dress: dressNaval },
};
import { CITY_GROUND_GLSL, CITY_GROUND_MAIN } from './city-ground.mjs';

import { beside, trace } from './field-kit.mjs';
import { PLANT_GROUND } from './landforms.mjs';
import { crowd } from './instance-crowd.mjs';
import { canopyAtlas, fieldTreeGeometry, fieldShrubGeometry, fieldRockGeometry, fieldArchitecture, fieldLeafMaterial, fieldRadar, fieldGroundMask, FIELD_MASK } from './fieldart.js';

const ASSET = './assets/';
const COMPACT = new URL('./zero/assets/env/', import.meta.url).href;
export const CITY = { block: 120, road: 14, walk: 18, half: 740 };
const FROST = new THREE.Color(1.15, 1.34, 1.62);   // 針葉上的薄霜
const CITY_BOUNDS = { x0: -700, x1: 700, z0: -700, z1: 700 }, CITY_ROADS = { i0: -5, i1: 5, j0: -5, j1: 5 };
const KITANO_MAIN = { x: -800, z: -240, yaw: Math.PI };
const SKY_RANGE = 2.2;    // 天空圖存的是亮度除以這個值，日輪旁的雲邊才不會爆掉
const SKY_ELEV_MIN = -10; // 天空圖裁到 -10°

function rng(seed) {
  let s = seed >>> 0 || 1;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// ---------------------------------------------------------------- 資源載入
const loadSky = (name) => new THREE.TextureLoader().loadAsync(ASSET + `sky-${name}.webp`).then((t) => { t.wrapS = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; });
export async function loadAssets(renderer, onProgress = () => {}, compact = true, kobe = true, facades = kobe) {
  const tl = new THREE.TextureLoader();
  let done = 0; const total = 14 + FACADES.length * 3 + 4;
  const step = (x) => { done++; onProgress(done / total); return x; };
  const T = (name, srgb = false, rep = 1) => (compact ? tl.loadAsync(COMPACT + name.replace(/\.jpg$/, '.webp')).catch(() => tl.loadAsync(ASSET + name)) : tl.loadAsync(ASSET + name)).then((t) => {
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    return step(t);
  });
  const hdrP = new RGBELoader().setDataType(THREE.FloatType).loadAsync(ASSET + 'env.hdr').then(step);
  const skyP = loadSky('dusk').then(step);
  // 草地、林床與草叢：dev/ground-src 烘的 5 公尺見方貼圖
  const G = (name, srgb = true) => tl.loadAsync(ASSET + `ground-${name}.webp`).then((t) => { if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(3, 3); t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy()); return step(t); });
  const [hdr, sky, grassD, grassN, floorD, tuftD, asphD, asphN, asphA, rubD, rubN, rockD, rockN, rockA, relief] = await Promise.all([
    hdrP, skyP,
    G('meadow-c'), G('meadow-n', false), G('floor-c'), G('tufts').then((t) => { t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; t.repeat.set(1, 1); return t; }),
    T('asphalt_diff.jpg', true), T('asphalt_nor.jpg'), T('asphalt_arm.jpg'),
    T('rubble_diff.jpg', true), T('rubble_nor.jpg'),
    T('rock_diff.jpg', true), T('rock_nor.jpg'), T('rock_arm.jpg'),
    kobe ? fetch(new URL('./assets/kobe-relief-v1.bin',import.meta.url)).then(r=>{if(!r.ok)throw new Error('Kobe relief unavailable');return r.arrayBuffer();}).then(decodeKobeRelief).catch(()=>null) : null,
  ]);
  const ridge = kobe && relief ? await loadRidge(tl) : null;
  // 四種立面用離線烘的模型圖（zero/dev/facades-src）；舊居留地石造樓仍用畫的。載入失敗就全部用畫的
  const bakedFacade = (n) => Promise.all(['c', 'n', 'r'].map((k) => tl.loadAsync(ASSET + `facade-${n}-${k}.webp`).then((t) => {
    if (k === 'c') t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy()); t.userData.baked = true; return t; }))).catch(() => null);
  const baked = facades ? await Promise.all(['glass', 'office', null, 'mansion', 'corridor'].map((n) => n && bakedFacade(n))) : [];
  const fac = kobe ? FACADES.map((f,i) => (baked[i] || japaneseFacade(i)).map(step)) : facades ? FACADES.map((f, i) => baked[i] || []) : [];   // 外傳城市只用離線烘的四種
  for (const f of fac.slice(2, 5)) if (f[0]) f[0].userData.keepImage = true;   // 住宅街進場時還要從這三張取色（hillside-architecture.mjs）
  const [wearM, wearN, frameM, frameN] = await Promise.all([T('wear_mask.jpg'), T('wear_nor.jpg'), T('frame_mask.jpg'), T('frame_nor.jpg')]);
  return { hdr, sky, grassD, grassN, floorD, tuftD, asphD, asphN, asphA, rubD, rubN, rockD, rockN, rockA, fac, wearM, wearN, frameM, frameN, relief, ridge };
}

// 立面：tile＝一張貼圖代表幾公尺；rows/cols＝窗格數（算亮燈用）
export const FACADES = [
  { name: 'glass', w: 36, h: 36, cols: 16, rows: 10, lit: 0.018 },
  { name: 'office', w: 28.8, h: 28.8, cols: 12, rows: 8, lit: 0.025 },
  { name: 'brick', w: 20.4, h: 20.4, cols: 6, rows: 6, lit: 0.05 },
  { name: 'concrete', w: 20.4, h: 20.4, cols: 6, rows: 6, lit: 0.04 },
  { name: 'brick2', w: 20.4, h: 20.4, cols: 6, rows: 6, lit: 0.05 },
];

// 從 HDR 找太陽方向（最亮像素），與 three.js 的 equirect 對應一致
function findSun(hdr) {
  const { width: w, height: h, data } = hdr.image;
  let best = -1, bi = 0, bj = 0;
  for (let j = 0; j < h / 2; j++) for (let i = 0; i < w; i++) {
    const p = (j * w + i) * 4;
    const L = data[p] * 0.2126 + data[p + 1] * 0.7152 + data[p + 2] * 0.0722;
    if (L > best) { best = L; bi = i; bj = j; }
  }
  const u = (bi + 0.5) / w, v = 1 - (bj + 0.5) / h;
  const az = (u - 0.5) * Math.PI * 2, el = (v - 0.5) * Math.PI;
  return new THREE.Vector3(Math.cos(az) * Math.cos(el), Math.sin(el), Math.sin(az) * Math.cos(el)).normalize();
}

// 從天空圖取地平線顏色（給霧用），回傳線性色
function horizonColors(skyTex, sunDir, gain) {
  const img = skyTex.image;
  const W = 512, H = Math.round(512 * img.height / img.width);
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const x = c.getContext('2d'); x.drawImage(img, 0, 0, W, H);
  const elev = 1.5;
  const row = Math.round((1 - (elev - SKY_ELEV_MIN) / (90 - SKY_ELEV_MIN)) * (H - 1));
  const d = x.getImageData(0, row, W, 1).data;
  const sunU = Math.atan2(sunDir.z, sunDir.x) / (Math.PI * 2) + 0.5;
  const all = [0, 0, 0], near = [0, 0, 0]; let nn = 0;
  const lin = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
  for (let i = 0; i < W; i++) {
    const r = lin(d[i * 4]), g = lin(d[i * 4 + 1]), b = lin(d[i * 4 + 2]);
    all[0] += r; all[1] += g; all[2] += b;
    let du = Math.abs(i / W - sunU); du = Math.min(du, 1 - du);
    if (du < 0.04) { near[0] += r; near[1] += g; near[2] += b; nn++; }
  }
  const fog = new THREE.Color(all[0] / W, all[1] / W, all[2] / W).multiplyScalar(gain);
  const sunFog = new THREE.Color(near[0] / nn, near[1] / nn, near[2] / nn).multiplyScalar(gain);
  return { fog: fog.multiplyScalar(SKY_RANGE), sunFog: sunFog.multiplyScalar(SKY_RANGE) };
}

// ---------------------------------------------------------------- 高度霧（改寫全域 fog chunk）
const standardLighting = THREE.ShaderChunk.lights_fragment_end;
function installHeightFog(sunDir, sunFog) {
  const S = THREE.ShaderChunk;
  fogSun.value.copy(sunFog); shareFogSun();
  const v3 = (v) => `vec3(${v.x.toFixed(5)},${v.y.toFixed(5)},${v.z.toFixed(5)})`;
  const c3 = (c) => `vec3(${c.r.toFixed(5)},${c.g.toFixed(5)},${c.b.toFixed(5)})`;
  S.fog_pars_vertex = '#ifdef USE_FOG\n varying float vFogDepth;\n varying vec3 vFogWorld;\n#endif';
  S.fog_vertex = `#ifdef USE_FOG
    vFogDepth = - mvPosition.z;
    vec4 fogWP = vec4( transformed, 1.0 );
    #ifdef USE_INSTANCING
      fogWP = instanceMatrix * fogWP;
    #endif
    vFogWorld = ( modelMatrix * fogWP ).xyz;
  #endif`;
  S.fog_pars_fragment = `#ifdef USE_FOG
    uniform vec3 fogColor;
    uniform vec3 fogSun;
    varying float vFogDepth;
    varying vec3 vFogWorld;
    #ifdef FOG_EXP2
      uniform float fogDensity;
    #else
      uniform float fogNear;
      uniform float fogFar;
    #endif
    #if defined(STANDARD) && NUM_DIR_LIGHTS > 0
      #define FOG_SUN_DIR inverseTransformDirection(directionalLights[0].direction, viewMatrix)
    #else
      #define FOG_SUN_DIR ${v3(sunDir)}
    #endif
    #define FOG_SUN_COL fogSun
    vec3 heightFog( vec3 col, vec3 wp, vec3 sun ) {
      vec3 ray = wp - cameraPosition;
      float dist = length( ray );
      vec3 dir = ray / max( dist, 1e-3 );
      float hf = 0.0045;
      float h0 = max( cameraPosition.y, -20.0 );
      float dy = ray.y * hf;
      float t = abs( dy ) > 1e-4 ? ( 1.0 - exp( -dy ) ) / dy : 1.0;
      #ifdef FOG_EXP2
        float od = fogDensity * exp( -hf * h0 ) * t * dist;
      #else
        float od = fogDensity * dist;
      #endif
      // 較清澈的近景、低地氣溶膠和高空的偏藍散射分開計算。
      float farAir = smoothstep(45., 720., dist);
      float sunDot = max(dot(dir, sun), 0.);
      float scatter = pow(sunDot, 8.);
      vec3 ambient = fogColor * mix(vec3(.72,.86,1.04), vec3(.66,.74,.86), farAir);
      vec3 fc = mix(ambient, FOG_SUN_COL * vec3(1.18,1.04,.88), scatter);
      fc += FOG_SUN_COL * ${c3(new THREE.Color(.45 / sunFog.r, .31 / sunFog.g, .16 / sunFog.b))} * scatter*scatter*scatter;
      float depth = max(0., od * mix(.65,1.35,farAir) + max(0.,dist-180.)*.000055);
      #ifdef FOG_EXP2
        float cap = 1.1 + fogDensity * 220.;   // 再遠也留一點輪廓，不會整片糊成一個顏色；雨霧濃的章節遮得多
        depth = cap * (1. - exp(-depth / cap));
      #endif
      vec3 transmit = exp(-depth * vec3(.87,.98,1.13));
      return mix(fc, col, transmit);
    }
  #endif`;
  // 世界空間雲影只衰減直射光。取樣位置投在同一片雲底，轉動鏡頭時不跟著游移。
  S.lights_fragment_end = standardLighting + `
    #if defined(USE_FOG) && defined(STANDARD) && NUM_DIR_LIGHTS > 0
      {
      vec3 daylight = FOG_SUN_DIR;
      vec2 skyPos = vFogWorld.xz - vFogWorld.y * daylight.xz / max(.22,daylight.y);
      vec2 bands = mat2(.84,-.54,.54,.84) * skyPos;
      float cover = sin(bands.x*.019 + .8*sin(bands.y*.022)) + .56*sin(bands.y*.034 + bands.x*.013)
                  + .23*sin(bands.x*.061 - bands.y*.053);
      float lightPatch = mix(.62,1.12,smoothstep(-1.35,.56,cover));
      reflectedLight.directDiffuse *= lightPatch;
      reflectedLight.directSpecular *= lightPatch;
      }
    #endif`;
  S.fog_fragment = `#ifdef USE_FOG
    gl_FragColor.rgb = heightFog( gl_FragColor.rgb, vFogWorld, FOG_SUN_DIR );
  #endif`;
}

// ---------------------------------------------------------------- 天空穹頂
// 天空照片只涵蓋地平線下十度。繞 Y 軸旋轉可避免把照片底邊拉成垂直條紋。
function skyBearing(dir, source) {
  return Math.atan2(dir.z, dir.x) - Math.atan2(source.z, source.x);
}

function skyAlignment(dir, source) {
  return new THREE.Matrix4().makeRotationFromQuaternion(new THREE.Quaternion().setFromUnitVectors(dir,source));
}

function makeSkyDome(sky, sunDir, fog, sunFog, gain, sourceSun = sunDir) {
  const geo = new THREE.SphereGeometry(1, 64, 32);
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      map: { value: sky }, gain: { value: gain }, sunDir: { value: sunDir.clone() },
      fogCol: { value: fog.clone() }, sunFog: { value: sunFog.clone() }, environmentCapture: { value: 0 }, disc: { value: new THREE.Color(1, .80, .54) },
      skyRotation: { value: new THREE.Matrix3().setFromMatrix4(skyAlignment(sunDir,sourceSun)) },
      skyLevel: { value: new THREE.Matrix3().setFromMatrix4(new THREE.Matrix4().makeRotationY(skyBearing(sunDir,sourceSun))) },
    },
    vertexShader: `varying vec3 vDir;
      void main(){ vDir = position; vec4 p = projectionMatrix * modelViewMatrix * vec4(position,1.0); gl_Position = p.xyww; }`,
    fragmentShader: `uniform sampler2D map; uniform float gain, environmentCapture; uniform vec3 sunDir, fogCol, sunFog, disc; uniform mat3 skyRotation,skyLevel; varying vec3 vDir;
      #define PI 3.14159265
      void main(){
        vec3 d = normalize(vDir);
        vec3 skyRay = skyLevel*d;
        float u = atan(skyRay.z, skyRay.x) / (2.0*PI) + 0.5;
        float el = asin(clamp(skyRay.y,-1.0,1.0)) * 180.0 / PI;
        float v = clamp((el - (${SKY_ELEV_MIN.toFixed(1)})) / (90.0 - (${SKY_ELEV_MIN.toFixed(1)})), 0.002, 0.999);
        // 經度跨過 0/1 時維持同一層 mip，避免天空出現一條垂直亮線。
        vec2 dx=dFdx(vec2(u,v)),dy=dFdy(vec2(u,v));
        dx.x-=floor(dx.x+.5);dy.x-=floor(dy.x+.5);
        vec3 c = textureGrad(map,vec2(u,v),dx,dy).rgb * (gain * ${SKY_RANGE.toFixed(1)});
        float sd = max(dot(d, sunDir), 0.0);
        // 日輪：烘好的光暈在圖裡；圓盤只在雲縫露出來，厚雲擋住時看不到
        float open = smoothstep(.55,1.5,dot(c,vec3(.2126,.7152,.0722))/max(gain,.2));
        c += disc * gain * (pow(sd, 9000.) * 14. + pow(sd, 900.) * .9) * open;
        float s = pow(sd, 7.0);
        vec3 fc = mix(fogCol, sunFog, s);
        c = mix(c, fc, (1.0 - smoothstep(-.012,.052,d.y)) * .90);
        c=mix(c,vec3(.045,.038,.027),environmentCapture*smoothstep(0.0,.35,-d.y));
        gl_FragColor = vec4(c, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    depthWrite: false, side: THREE.BackSide, fog: false,
  });
  const m = new THREE.Mesh(geo, mat);
  m.scale.setScalar(9000);
  m.frustumCulled = false;
  m.renderOrder = -1000;
  m.onBeforeRender = (r, s, cam) => m.position.copy(cam.position);
  return m;
}

// ---------------------------------------------------------------- 地形高度
const noise = new ImprovedNoise();
// 六甲山系的東西向山脊：山側集中在城北，港灣側保留開闊水平線。
const MOUNTAIN_PEAKS = [
  [-3900, -2500, 700, 1100, 900], [-2700, -2900, 850, 1000, 850],
  [-1500, -2500, 920, 1050, 850], [-200, -2800, 780, 1050, 900],
  [1000, -2600, 930, 1100, 900], [2400, -2900, 830, 1100, 950],
  [3600, -2500, 720, 1200, 900], [-4500, -1400, 520, 1000, 1100],
];
function fbm(x, z, oct, seed = 0) {
  let s = 0, a = 1, f = 1, n = 0;
  for (let i = 0; i < oct; i++) { s += a * noise.noise(x * f, seed + i * 17.1, z * f); n += a; a *= 0.5; f *= 2.03; }
  return s / n;
}
function rawHeight(x, z) {
  const r = Math.hypot(x, z);
  let h = fbm(x / 900, z / 900, 3) * 60 + fbm(x / 260, z / 260, 2, 5) * 10;
  h *= smooth(820, 1250, r);
  const m = smooth(1500, 3300, r);
  // 彎曲主稜線與支稜，讓山谷接到山麓，避免等高的一圈尖丘。
  if (m > 0) {
    const wx = x + fbm(x / 1800, z / 1800, 2, 31) * 420;
    const wz = z + fbm(x / 1800, z / 1800, 2, 43) * 420;
    let mass = 0;
    for (const [px, pz, summit, rx, rz] of MOUNTAIN_PEAKS) {
      const dx = (wx - px) / rx, dz = (wz - pz) / rz;
      mass += summit * Math.exp(-(dx * dx + dz * dz));
    }
    const n = noise.noise(wx / 1050, 7.3, wz / 1050);
    const ridge = Math.max(0, (0.95 - Math.sqrt(n * n + 0.04)) / 0.75);
    const spur = fbm(wx / 420, wz / 420, 3, 21);
    h += m * (mass * (0.62 + ridge * ridge * 0.38) + ridge * ridge * 110 + spur * 85 * (1 - ridge * 0.7) + 45);
    const gullies=Math.abs(noise.noise(wx/290,17,wz/290));
    h+=m*smooth(150,650,mass)*(fbm(wx/180,wz/180,2,61)*110-gullies*95);
  }
  // 主幹道兩條往外延伸：路面整平
  const onRoad = Math.max(1 - smooth(20, 70, Math.abs(x)), 1 - smooth(20, 70, Math.abs(z)));
  if (onRoad > 0 && r > 700) h = THREE.MathUtils.lerp(h, h * 0.35, onRoad * (1 - m));
  return h;
}

class Terrain {
  constructor(size = 10000, seg = 320, source = rawHeight) {
    this.size = size; this.seg = seg; this.cell = size / seg;
    this.source = source;
    const n = seg + 1;
    this.h = new Float32Array(n * n);
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const x = -size / 2 + i * this.cell, z = -size / 2 + j * this.cell;
      this.h[j * n + i] = source(x, z);
    }
  }
  // 頂點分布：false＝平均；true＝集中在中央；[起,訖]＝集中在長條場地那一段
  axis(k) { return this.detailed ? this.focus?.[k] ?? true : false; }
  height(x, z) {
    const { size, seg, cell, h } = this;
    const n = seg + 1;
    const fx = fieldGridIndex(x, seg, size, this.axis('x')), fz = fieldGridIndex(z, seg, size, this.axis('z'));
    const i = Math.min(seg - 1, Math.max(0, Math.floor(fx))), j = Math.min(seg - 1, Math.max(0, Math.floor(fz)));
    const u = Math.min(1, Math.max(0, fx - i)), v = Math.min(1, Math.max(0, fz - j));
    const ha = h[j * n + i], hb = h[(j + 1) * n + i], hc = h[(j + 1) * n + i + 1], hd = h[j * n + i + 1];
    if (u + v <= 1) return ha + (hd - ha) * u + (hb - ha) * v;
    return hc + (hb - hc) * (1 - u) + (hd - hc) * (1 - v);
  }
  geometry() {
    const { size, seg, cell, h } = this;
    const n = seg + 1;
    const pos = new Float32Array(n * n * 3), uv = new Float32Array(n * n * 2);
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const k = j * n + i, x = -size / 2 + i * cell, z = -size / 2 + j * cell;
      pos[k * 3] = x; pos[k * 3 + 1] = h[k]; pos[k * 3 + 2] = z;
      uv[k * 2] = x / 15; uv[k * 2 + 1] = z / 15;
    }
    const idx = new Uint32Array(seg * seg * 6);
    let p = 0;
    for (let j = 0; j < seg; j++) for (let i = 0; i < seg; i++) {
      const a = j * n + i, b = (j + 1) * n + i, c = (j + 1) * n + i + 1, d = j * n + i + 1;
      idx[p++] = a; idx[p++] = b; idx[p++] = d;
      idx[p++] = b; idx[p++] = c; idx[p++] = d;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    g.setIndex(new THREE.BufferAttribute(idx, 1));
    g.computeVertexNormals();
    return g;
  }
  backdropGeometry() {
    // 與原地形邊界逐點接合；遠山只用 12 圈網格，不增加碰撞或逐幀更新。
    const { size, seg } = this, count = seg * 4, rings = 12;
    const pos = new Float32Array((rings + 1) * (count + 1) * 3), uv = new Float32Array((rings + 1) * (count + 1) * 2);
    for (let j = 0; j <= rings; j++) for (let i = 0; i <= count; i++) {
      const side = Math.floor((i % count) / seg), t = (i % seg) / seg * 2 - 1;
      const bx = [t, 1, -t, -1][side], bz = [-1, t, 1, -t][side];
      const half = size / 2 + j / rings * 9000, x = bx * half, z = bz * half;
      const edge = this.height(bx * size / 2, bz * size / 2);
      const far = this.source(x,z);
      const h = THREE.MathUtils.lerp(edge, far, smooth(0, 1800, half - size / 2));
      const k = j * (count + 1) + i;
      pos.set([x, h, z], k * 3); uv.set([x / 15, z / 15], k * 2);
    }
    const idx = new Uint32Array(rings * count * 6); let p = 0;
    for (let j = 0; j < rings; j++) for (let i = 0; i < count; i++) {
      const a = j * (count + 1) + i, b = a + count + 1;
      idx.set([a, a + 1, b, a + 1, b + 1, b], p); p += 6;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    g.setIndex(new THREE.BufferAttribute(idx, 1)); g.computeVertexNormals();
    return g;
  }
}

// 地形切成 cut×cut 塊：頂點共用，每塊只有自己的索引與外接球
export function terrainTiles(mesh, seg, cut = 3) {
  const g = new THREE.Group(), n = seg + 1; g.name = 'terrain-tiles';
  for (let b = 0; b < cut; b++) for (let a = 0; a < cut; a++) {
    const i0 = Math.round(a * seg / cut), i1 = Math.round((a + 1) * seg / cut), j0 = Math.round(b * seg / cut), j1 = Math.round((b + 1) * seg / cut);
    const idx = new Uint32Array((i1 - i0) * (j1 - j0) * 6); let p = 0;
    for (let j = j0; j < j1; j++) for (let i = i0; i < i1; i++) { const k = j * n + i; idx.set([k, k + n, k + 1, k + n, k + n + 1, k + 1], p); p += 6; }
    const t = new THREE.BufferGeometry(); for (const [name, at] of Object.entries(mesh.geometry.attributes)) t.setAttribute(name, at);
    t.setIndex(new THREE.BufferAttribute(idx, 1));
    const m = new THREE.Mesh(t, mesh.material); m.receiveShadow = true; m.userData.corner = [i0, i1, j0, j1]; g.add(m);
  }
  g.userData.refresh = () => {
    const at = mesh.geometry.attributes.position, box = new THREE.Box3(), v = new THREE.Vector3();
    for (const m of g.children) {
      const [i0, i1, j0, j1] = m.userData.corner; box.makeEmpty();
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) box.expandByPoint(v.fromBufferAttribute(at, j * n + i));
      m.geometry.boundingSphere = box.getBoundingSphere(m.geometry.boundingSphere || new THREE.Sphere());
    }
  };
  g.userData.refresh();
  // 地形換了幾何（前傳挖開樓梯口、續作裁海岸）：畫面上的分塊改用新的頂點，三角形按中心點分到各塊
  g.userData.adopt = () => {
    const src = mesh.geometry, at = src.attributes.position, ix = src.index.array, step = (at.getX(n * n - 1) - at.getX(0)) / seg, x0 = at.getX(0), z0 = at.getZ(0);
    const cell = (v) => Math.min(seg - 1, Math.max(0, Math.floor(v / step))), lists = g.children.map(() => []);
    for (let q = 0; q < ix.length; q += 3) {
      const a = ix[q], b = ix[q + 1], c = ix[q + 2];
      const i = cell((at.getX(a) + at.getX(b) + at.getX(c)) / 3 - x0), j = cell((at.getZ(a) + at.getZ(b) + at.getZ(c)) / 3 - z0);
      lists[g.children.findIndex(({ userData: { corner: [i0, i1, j0, j1] } }) => i >= i0 && i < i1 && j >= j0 && j < j1)].push(a, b, c);
    }
    g.children.forEach((m, k) => {
      const t = new THREE.BufferGeometry(); for (const [name, q] of Object.entries(src.attributes)) t.setAttribute(name, q);
      t.setIndex(new THREE.BufferAttribute(new Uint32Array(lists[k]), 1)); m.geometry.dispose(); m.geometry = t;
    });
    g.userData.refresh();
  };
  return g;
}

// 地面材質：草地／岩壁／柏油路／人行道／空地，道路標線全部在 shader 裡算
function terrainMaterial(A) {
  const mat = new THREE.MeshStandardMaterial({
    map: A.grassD, normalMap: A.grassN, roughnessMap: A.floorD,   // 粗糙度這一格借來放林床顏色，貼圖數量不變
    normalScale: new THREE.Vector2(1.1, 1.1), roughness: 1, metalness: 0,
  });
  mat.userData.battlefield = { value: 0 };
  mat.userData.hillside = { value: 0 };
  mat.userData.ridgeSink = { value: 0 };   // 1＝有遠山網格：150 公尺以上的原地形往下沉，不從山體穿出來
  mat.userData.bayCrossing = { value: 0 };
  mat.userData.canal = { value: 0 };
  mat.userData.fieldMask = { value: null };
  mat.userData.maskRect = { value: new THREE.Vector4(-1400, -1400, 2800, 2800) };   // 遮罩涵蓋的範圍（x0,z0,寬,深）
  mat.userData.longField = { value: 0 };   // 長條戶外場地：山林與積雪看高度，不看離原點多遠
  mat.userData.cityLandUse = { value: null };
  mat.userData.cityCore = { value: new THREE.Vector2(CITY.half, CITY.half) };   // 有街區細節的範圍（半長、半寬）
  mat.userData.townRect = { value: new THREE.Vector4(1, 1, 0, 0) };   // 戶外場地裡用街區地面的範圍（x0,z0,x1,z1）；空的＝沒有
  mat.userData.canopy = A.forestCanopy;
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, {
      ridgeSink: mat.userData.ridgeSink, ridgeAir: mat.userData.ridgeSink, fieldMode: mat.userData.battlefield, townRect: mat.userData.townRect, hillside: mat.userData.hillside, bayCrossing: mat.userData.bayCrossing, canal: mat.userData.canal, fieldMask: mat.userData.fieldMask, maskRect: mat.userData.maskRect, longField: mat.userData.longField,
      cityLandUse: mat.userData.cityLandUse, cityCore: mat.userData.cityCore,
      forestCanopy:mat.userData.canopy,forestReady:A.forestReady,
      surfaceAtlas:A.surfaceAtlas, surfaceReady:A.surfaceReady,
      groundAtlas:A.groundAtlas, groundReady:A.groundReady,
      asphD: { value: A.asphD }, asphN: { value: A.asphN }, asphA: { value: A.asphA },
      rubD: { value: A.rubD }, rubN: { value: A.rubN }, rockD: { value: A.rockD }, rockN: { value: A.rockN },
    });
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vTW;\nvarying vec3 vTN;\nuniform float ridgeSink;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed.y -= ridgeSink * clamp((transformed.y - 150.0) * .85, 0.0, 130.0);')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvTW = (modelMatrix * vec4(transformed,1.0)).xyz;\nvTN = normal;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
        uniform sampler2D asphD, asphN, asphA, rubD, rubN, rockD, rockN, surfaceAtlas, forestCanopy;
        uniform float surfaceReady, forestReady;
        vec3 scanned(vec2 uv,vec2 tile){return texture2D(surfaceAtlas,tile+vec2(.008)+fract(uv)*.484).rgb;}
        uniform float ridgeAir, fieldMode, hillside, bayCrossing, canal, longField; uniform vec4 maskRect; uniform vec2 cityCore; uniform vec4 townRect; uniform sampler2D fieldMask, cityLandUse;
        varying vec3 vTW; varying vec3 vTN;
        float battlefield, annexTown, fieldSnow;      // 街區附屬區裡 battlefield＝0，地面照市區畫
        float inCore(vec2 p){ return max(annexTown, step(abs(p.x), cityCore.x) * step(abs(p.y), cityCore.y) * (1.0-step(.5,fieldMode)) * (1.0-step(.5,bayCrossing))); }
        float th(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }
        float tn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);
          return mix(mix(th(i),th(i+vec2(1,0)),f.x), mix(th(i+vec2(0,1)),th(i+vec2(1,1)),f.x), f.y); }
        float tfbm(vec2 p){ float s=0.0,a=0.5;
          #ifdef LITE
          return .2 + .55 * tn(p);
          #endif
          for(int i=0;i<4;i++){ s+=a*tn(p); p*=2.03; a*=0.5; } return s; }
        float aaLine(float d, float w){ float fw = fwidth(d) + 1e-4; return 1.0 - smoothstep(w - fw, w + fw, d); }
        // x: 路面, y: 人行道, z: 標線(白), w: 標線(黃)
        vec4 ground(vec2 p){
          float B = ${CITY.block.toFixed(1)}, R = ${CITY.road.toFixed(1)}, W = ${CITY.walk.toFixed(1)};
          vec2 c = p - B * floor(p / B + 0.5);
          vec2 ac = abs(c);
          float core = fieldMode>5.5 && fieldMode<6.5 ? step(abs(p.x), cityCore.x) * step(abs(p.y), cityCore.y) : inCore(p);
          float developed = texture2D(cityLandUse,p/10000.0+.5).r;
          float inCity = max(core,developed);
          float onFlat = mix(1.0, 1.0 - step(26.0, vTW.y), ridgeAir), extX = step(abs(p.x), R) * onFlat * (1.0-annexTown) * (1.0-bayCrossing), extZ = step(abs(p.y), R) * onFlat * (1.0-annexTown) * (1.0-bayCrossing);   // 幹道不畫上山
          float roadV = max(step(ac.x, R) * inCity, extX);   // 南北向
          float roadH = max(step(ac.y, R) * inCity, extZ);   // 東西向
          float road = max(roadV, roadH);
          float walk = (1.0 - road) * max(inCity * step(min(ac.x, ac.y), W),developed*.82);
          float inter = roadV * roadH;
          float white = 0.0, yellow = 0.0;
          // 南北向道路標線
          float lx = abs(p.x) < R ? p.x : c.x; float ly = p.y;
          float lz = abs(p.y) < R ? p.y : c.y; float lxx = p.x;
          float mV = roadV * (1.0 - inter), mH = roadH * (1.0 - inter);
          yellow += mV * (aaLine(abs(lx), 0.12));
          yellow += mH * (aaLine(abs(lz), 0.12));
          float dashV = step(fract(ly / 12.0), 0.5), dashH = step(fract(lxx / 12.0), 0.5);
          white += mV * dashV * aaLine(abs(abs(lx) - 6.8), 0.12);
          white += mH * dashH * aaLine(abs(abs(lz) - 6.8), 0.12);
          white += mV * aaLine(abs(abs(lx) - 13.2), 0.14);
          white += mH * aaLine(abs(abs(lz) - 13.2), 0.14);
          // 斑馬線（路口外側）
          float zc = inCity * roadV * (1.0 - roadH) * step(ac.y, W + 5.0) * step(W + 0.6, ac.y);
          white += zc * step(fract(c.x / 1.8), 0.5) * step(ac.x, R - 1.0);
          float zc2 = inCity * roadH * (1.0 - roadV) * step(ac.x, W + 5.0) * step(W + 0.6, ac.x);
          white += zc2 * step(fract(c.y / 1.8), 0.5) * step(ac.y, R - 1.0);
          return vec4(road, walk, clamp(white,0.0,1.0), clamp(yellow,0.0,1.0));
        }
        ${CITY_GROUND_GLSL}`)
      .replace('#include <map_fragment>', `
        annexTown=step(townRect.x,vTW.x)*step(vTW.x,townRect.z)*step(townRect.y,vTW.z)*step(vTW.z,townRect.w);
        battlefield=fieldMode*(1.0-annexTown);
        if (fieldMode < .5 && vTW.z > 820.0) discard;
        if (bayCrossing>.5 && (abs(vTW.x)<${BAY.shore.toFixed(1)} && vTW.z>${BAY.z0.toFixed(1)} || vTW.x<0.0 && vTW.x>-3000.0 && vTW.z>300.0)) discard;
        if (canal>.5) {   // 運河：街道跨河的地方留著當橋面
          vec2 row=abs(mod(vTW.xz+60.0,120.0)-60.0);
          ${RIVER.map((q) => `if(vTW.x>${q.x0.toFixed(1)}&&vTW.x<${q.x1.toFixed(1)}&&vTW.z>${q.z0.toFixed(1)}&&vTW.z<${q.z1.toFixed(1)}&&!(${q.v ? 'abs(vTW.z)<260.0&&row.y<17.0' : 'row.x<17.0'})) discard;`).join('\n          ')}
        }
        bool fortress=battlefield>5.5 && battlefield<6.5;
        vec2 cityP=vTW.xz;
        vec4 G = battlefield < 0.5 ? ground(cityP) : vec4(0.0);
        G *= max(annexTown, 1.0 - smoothstep(1400.0, 2100.0, length(vTW.xz)));
        // 兩個角度、兩種大小交錯，看不出重複；floorC＝泥土、落葉、碎石
        vec2 gp=vTW.xz, gq=mat2(.80,.60,-.60,.80)*gp;
        float turfMix=smoothstep(.36,.64,tn(gp/3.7)*.5+tn(gp/11.3)*.5);
        vec3 grass = mix(texture2D(map, gp/5.0).rgb, texture2D(map, gq/7.3+.37).rgb, turfMix) * 1.32;
        vec3 floorC = mix(texture2D(roughnessMap, gq/5.0).rgb, texture2D(roughnessMap, gp/8.1+.21).rgb, smoothstep(.40,.60,tn(gp/5.3+9.0))) * 1.22;
        grass = mix(vec3(dot(grass,vec3(.3,.6,.1))),grass,.80);
        float macro = tfbm(vTW.xz / 260.0);
        float dry = tfbm(vTW.xz / 90.0 + 7.0);
        grass *= mix(0.72, 1.18, macro);
        grass = mix(grass, grass * vec3(1.42, 1.16, 0.92), smoothstep(0.42, 0.72, dry) * 0.7);
        vec3 terrainN = normalize(vTN);
        float slope = 1.0 - terrainN.y;
        float mountain = smoothstep(battlefield > 0.5 ? 650.0 : 1350.0, battlefield > 0.5 ? 1250.0 : 1950.0, length(vTW.xz));
        mountain*=1.0-annexTown;
        float kobe = longField>.5 || battlefield < .5 || battlefield > 5.5 || hillside>.5 || bayCrossing>.5 ? 1.0 : 0.0;
        mountain=mix(mountain,smoothstep(12.0,55.0,vTW.y)*smoothstep(850.0,1250.0,length(vTW.xz)),kobe);
        if(hillside>.5)mountain=smoothstep(136.0,300.0,-vTW.z)*smoothstep(15.0,65.0,vTW.y);
        if(battlefield>6.5)mountain=smoothstep(475.0,925.0,vTW.x)*smoothstep(14.0,87.0,vTW.y);
        if(longField>.5)mountain=max(smoothstep(10.0,46.0,vTW.y+macro*14.0),smoothstep(-14.0,-46.0,vTW.y));
        vec2 canopyUV=vTW.xz/128.0+vec2(macro*.24,dry*.12);
        vec4 crowns=vec4(.5);if(mountain>.001)crowns=texture2D(forestCanopy,canopyUV);
        if(hillside>.5 && mountain>.001 && forestReady>.5) {
          vec2 woodland=mat2(.81,.58,-.58,.81)*vTW.xz/175.0+vec2(dry*.62,macro*.30);
          crowns=mix(crowns,texture2D(forestCanopy,woodland),.24+macro*.48);
        }
        // 森林覆蓋由坡度與海拔決定，以貼圖表現樹冠，不建立數萬棵遠樹。
        float treeline = 0.0;
        if (mountain > 0.001) {
          float canopy = mix(tn(vTW.xz / 8.0),mix(crowns.r,crowns.a,forestReady),kobe);
          float facing = dot(terrainN.xz, normalize(vec2(-.6,.8))) * .5 + .5;
          vec3 forest = mix(vec3(0.038,0.072,0.028), vec3(0.10,0.145,0.048), macro);
          forest = mix(forest,mix(vec3(.035,.075,.045),vec3(.095,.145,.075),macro),kobe);
          forest *= mix(0.72, 1.28, canopy) * mix(.78,1.12,facing);
          // 六甲山的常綠林與紅葉林帶交錯，樹冠、坡向和海拔共同控制色塊。
          float fallPatch=tn(vTW.xz/86.0+vec2(dry*1.4,macro*.8));
          float fallCover=smoothstep(.32,.70,fallPatch+smoothstep(170.0,700.0,vTW.y)*.12+crowns.g*.24);
          vec3 fallTone=mix(vec3(.115,.057,.017),vec3(.145,.034,.013),smoothstep(.43,.82,crowns.g));
          fallTone=mix(fallTone,vec3(.075,.014,.009),smoothstep(.64,.84,dry)*.65);
          fallTone*=mix(.65,1.22,canopy)*mix(.74,1.13,facing);
          forest=mix(forest,fallTone,fallCover*kobe*.90)*mix(1.0,mix(.72,1.08,crowns.b),kobe);
          float meadow = smoothstep(0.50, 0.72, dry) * (1.0 - smoothstep(0.08, 0.25, slope));
          forest = mix(forest, grass * vec3(0.62,0.72,0.42), meadow * mix(.65,.07,kobe));
          float scanLuma=dot(crowns.rgb,vec3(.2126,.7152,.0722));
          vec3 greenScan=mix(crowns.rgb,scanLuma*vec3(.64,1.07,.58),.75);
          vec3 goldScan=mix(crowns.rgb,scanLuma*vec3(1.45,1.11,.43),.52);
          vec3 redScan=mix(crowns.rgb,scanLuma*vec3(1.52,.59,.38),.62);
          float warmRegion=smoothstep(.36,.70,macro+(dry-.5)*.22),redRegion=smoothstep(.58,.78,dry+macro*.08);
          vec3 scanForest=mix(greenScan,mix(goldScan,redScan,redRegion),warmRegion)*mix(.84,1.08,macro)*mix(.82,1.06,facing);
          float forestEdge=(1.0-smoothstep(35.0,100.0,vTW.y))*smoothstep(.58,.80,dry)*(1.0-smoothstep(.05,.18,slope));
          scanForest=mix(scanForest,grass*vec3(.73,.85,.61),forestEdge*.28);
          forest=mix(forest,scanForest,forestReady*mix(.52,1.,kobe));
          float ravine = smoothstep(.33,.69,macro+.21*(dry-.5));
          forest *= mix(vec3(.61,.73,.78),vec3(1.1,1.08,.98),ravine);
          forest *= .79 + .41*canopy;
          treeline = fortress ? smoothstep(20.0,95.0,vTW.y+(macro-.5)*60.0) : smoothstep(1050.0, 1580.0, vTW.y + (macro - 0.5) * 180.0);
          grass = mix(grass, mix(forest, grass * vec3(0.65,0.70,0.54), treeline), mountain);
        }
        vec3 rockW = pow(abs(terrainN), vec3(4.0)); rockW /= max(dot(rockW, vec3(1.0)), 0.001);
        vec3 rock = texture2D(rockD, vTW.xz / 38.0).rgb;
        if (mountain > 0.001 && slope > 0.08) rock = texture2D(rockD, vTW.zy / 38.0).rgb * rockW.x
          + rock * rockW.y + texture2D(rockD, vTW.xy / 38.0).rgb * rockW.z;
        if(surfaceReady>.5) {
          if(slope>.08) rock=mix(rock,scanned(vTW.zy/26.0,vec2(0.0))*rockW.x+scanned(vTW.xz/26.0,vec2(0.0))*rockW.y+scanned(vTW.xy/26.0,vec2(0.0))*rockW.z,.85);
          else if(battlefield>3.5 && battlefield<4.5) rock=mix(rock,scanned(vTW.xz/26.0,vec2(0.0)),.85);
        }
        // 冷灰岩壁、斜向岩層、雨水侵蝕紋；三面投影避免陡坡拉伸。
        float strata = sin(vTW.y * 0.095 + vTW.x * 0.018 + vTW.z * 0.012 + macro * 9.0) * 0.5 + 0.5;
        rock *= mix(vec3(0.42,0.46,0.49),vec3(.78,.81,.80),surfaceReady) * mix(0.90, 1.04, strata) * mix(0.86, 1.10, dry);
        rock *= 1.0 - smoothstep(.48,.70,dry) * smoothstep(.12,.42,slope) * .15;
        float rk = smoothstep(mix(.20,.38,kobe), mix(.48,.68,kobe), slope + (macro - 0.5) * 0.14 + treeline * 0.14);
        if (battlefield > 3.5 && battlefield < 4.5) grass = mix(grass, texture2D(rubD, vTW.xz / 14.0).rgb * vec3(0.85,0.63,0.40), 0.85);
        if (battlefield > 1.5 && battlefield < 2.5) grass *= mix(vec3(.84,.92,.84),mix(vec3(.94,.98,.90),vec3(1.22,1.06,.86),smoothstep(.36,.62,dry)),hillside);
        if (battlefield > 0.5 && battlefield < 5.5) {
          vec3 soil=battlefield>3.5?texture2D(rubD,vTW.xz/9.0).rgb:floorC;
          float bare=smoothstep(0.42,0.68,dry+tn(vTW.xz/18.0)*0.12+(tn(gp/2.1)-.5)*.16);
          if (battlefield > 1.5 && battlefield < 2.5) grass=mix(grass,soil*vec3(.92,.90,.84),bare*0.85*(1.0-hillside*mountain));
          else if (battlefield > 3.5 && battlefield < 4.5) {
            grass=mix(soil*vec3(0.70,0.49,0.29),rock*vec3(1.35,0.97,0.63),bare);
            rock*=vec3(1.38,1.05,0.73);
            rk=max(rk,smoothstep(0.04,0.24,slope)*0.7);
          } else grass=mix(grass,soil,bare*0.8);
        }
        if(fortress) {
          // 冬季山口：沒有青草，坡面是碎石與枯褐的地衣，稍陡就露出岩壁（三面投影，不拉絲）
          grass=mix(rock*vec3(1.02,.96,.88),grass*vec3(.92,.74,.58),.28*(1.0-smoothstep(.10,.26,slope)));
          rk=max(rk,smoothstep(.20,.36,slope));
        }
        vec3 base = mix(grass, rock, rk);
        vec3 fieldGround = vec3(0.0);
        if(battlefield > 0.5) {
          vec2 maskUV=(vTW.xz-maskRect.xy)/maskRect.zw;
          fieldGround=texture2D(fieldMask,maskUV).rgb*step(0.0,min(maskUV.x,maskUV.y))*step(max(maskUV.x,maskUV.y),1.0);
          float path=fieldGround.r*(.75+.25*tn(vTW.xz/3.0));
          vec3 dirt=mix(floorC*vec3(.94,.92,.90),texture2D(rubD,vTW.xz/3.1).rgb*vec3(.36,.33,.28),.30+.30*tn(gp/1.9));
          base=mix(base,dirt,max(path,fieldGround.g*.8));
          float mountainDetail=(.72+.28*tn(vTW.xz/110.0))*mix(.75,1.1,tn(vec2(vTW.y*.025,vTW.x*.007+vTW.z*.008)));
          base*=mix(1.0,mountainDetail,mountain);
          float heath = smoothstep(.33,.67,dry + .38*(macro-.5));
          vec3 meadow = mix(vec3(.80,.93,.84), vec3(1.20,1.06,.88), heath);
          base *= mix(meadow,vec3(1.),max(mountain,max(path,fieldGround.g)));
        }
        // 山口的積雪：平緩處積得厚，岩壁露出來；行車的路面被輾開。風吹的紋路與露土讓雪面不是一片白
        fieldSnow=0.0;
        if(fortress) {
          float drift=tn(vTW.xz*.045+vTW.y*vec2(.031,.043)+vec2(0.0,tn(vTW.xz*.02)*2.0)), sastrugi=tn(vec2(vTW.x*.55+vTW.z*.2+vTW.y*.37,vTW.z*.11+vTW.y*.16));
          // 風紋只留在平緩處；陡坡改由岩面的凹凸決定雪卡在哪裡，才不會往下拉絲
          float level=smoothstep(.84,.97,terrainN.y); sastrugi=mix(.5,sastrugi,level);
          float crag=clamp(dot(rock,vec3(.33))*3.4,0.0,1.0), cling=tn(vec2(vTW.x*.21+vTW.y*.33,vTW.z*.21-vTW.y*.27));
          float lie=smoothstep(.70,.86,terrainN.y+(drift-.5)*.30+(sastrugi-.5)*.10+((crag-.5)*.22+(cling-.5)*.20)*(1.0-level));
          fieldSnow=lie*smoothstep(.22,.50,drift+.22+smoothstep(0.0,70.0,vTW.y)*.4-fieldGround.r*.95-fieldGround.g*.55);
          base*=mix(vec3(.62,.64,.68),vec3(1.0),fieldSnow);
          base=mix(base,vec3(.60,.65,.73)*(.84+.16*sastrugi+.12*drift),fieldSnow);
        }
        vec3 asph = texture2D(asphD, vTW.xz / 7.0).rgb;
        float paved=battlefield > 2.5 && battlefield < 3.5?max(fieldGround.r,fieldGround.g):0.0;
        if(surfaceReady>.5 && max(max(G.x,G.y),paved)>.001) asph=mix(asph,scanned(vTW.xz/1.8,vec2(.5,0.0))*.72,.8);
        asph=mix(asph,vec3(dot(asph,vec3(.2126,.7152,.0722)))*vec3(.94,.98,1.02),.7*kobe);
        asph=mix(asph,vec3(.083,.080,.075),kobe*.66);
        asph *= mix(mix(.85,.93,kobe),mix(1.12,1.05,kobe),tfbm(vTW.xz/23.0));
        vec3 rub = texture2D(rubD, vTW.xz / 6.0).rgb;
        vec3 walkC = asph * 1.55 + 0.03;
        if(surfaceReady>.5 && G.y>.001) walkC=scanned(vTW.xz/3.0,vec2(.5,.5))*.85+.025;
        vec2 paving=cityP;float pavingRow=floor(paving.y/.3);paving.x+=mod(pavingRow,2.0)*.3;
        vec2 pavingCell=floor(paving/vec2(.6,.3)),pavingLocal=mod(paving,vec2(.6,.3));
        float tile=max(aaLine(min(pavingLocal.x,.6-pavingLocal.x),.004),aaLine(min(pavingLocal.y,.3-pavingLocal.y),.004));
        float stoneTone=th(pavingCell);
        walkC=mix(walkC,vec3(.24,.235,.21)*(.84+stoneTone*.28),.9)*(1.0-tile*.20);
        float inCity = 1.0 - smoothstep(${(CITY.half - 10).toFixed(1)}, ${(CITY.half + 40).toFixed(1)}, max(abs(vTW.x), abs(vTW.z)));
        vec3 lot = mix(rub * 0.9, grass * 0.8, smoothstep(0.35, 0.65, tfbm(vTW.xz / 30.0)));
        base = mix(base, lot, inCity * (1.0 - G.x) * (1.0 - G.y) * (1.0 - step(0.5, battlefield)));
        base=mix(base,asph*.82,paved*.9);
        float landingWet=0.0;
        if(battlefield>6.5){
          float fromSea=vTW.x-${SHORE_GLSL.replaceAll('Z','vTW.z')};
          float patches=tn(vTW.xz*.16);
          float grain=tn(vTW.xz*1.17)*.16+patches*.16;
          float worn=texture2D(rubD,vTW.xz/6.2).r;
          float tide=fromSea+patches*8.0+sin(vTW.z*.21)*.9;
          landingWet=(1.0-smoothstep(1.5,33.0,tide))*smoothstep(-8.0,1.0,fromSea);
          vec3 drySand=vec3(.54,.464,.363)*(.73+grain+worn*.23);
          vec3 wetSand=vec3(.218,.180,.133)*(.80+grain+worn*.21);
          vec3 foreshore=mix(drySand,wetSand,landingWet);
          float sweep=smoothstep(.92,1.0,sin(tide*.51+tn(vTW.xz*.55))*0.5+.5)*(1.0-smoothstep(20.0,67.0,fromSea));
          float seepage=(1.0-smoothstep(9.0,41.0,fromSea))*smoothstep(.59,.85,patches);
          foreshore*=1.0-.14*sweep-.18*seepage;
          base=mix(base,foreshore,1.0-smoothstep(-127.0,-52.0,vTW.x));
          float portApron=smoothstep(-42.0,18.0,vTW.x)*(1.0-smoothstep(360.0,530.0,vTW.x));
          vec3 apron=mix(asph*.83,vec3(.183,.176,.158),.46+patches*.14);
          base=mix(base,apron,portApron*.95);
        }
        base = mix(base, walkC, G.y);
        vec2 lane = abs(mod(cityP + 60.0, 120.0) - 60.0);
        float across=min(lane.x,lane.y),along=max(lane.x,lane.y);
        float wheel = smoothstep(14.,28.,along)*(1.-smoothstep(.22,.83,abs(abs(mod(across,6.8)-3.4)-1.04+dry*.22)));
        float roadWear = smoothstep(0.3, 0.7, dry);
        float paintWear = 0.55 + 0.45 * smoothstep(0.2, 0.7, tn(vTW.xz * 2.0));
        G.zw *= paintWear;
        float roadDamp = smoothstep(.48,.63,dry) * (1.0-smoothstep(.42,.62,macro));
        float repair = smoothstep(.44,.51,tn(vTW.xz*vec2(.054,.12) + vec2(.0,dry*.38)));
        roadDamp = max(roadDamp, .58*repair*roadWear);
        vec3 roadC = asph * mix(.79,1.06,repair) * (1.0 - min(wheel, 1.0) * 0.12) * (1.0-roadDamp*.14);
        roadC = mix(roadC, vec3(0.62), G.z * 0.85 * (0.75 + 0.25 * tn(vTW.xz * 3.0)));
        roadC = mix(roadC, vec3(0.62, 0.45, 0.10), G.w * 0.8);
        base = mix(base, roadC, G.x);
        vec2 kerbCell=abs(cityP-${CITY.block.toFixed(1)}*floor(cityP/${CITY.block.toFixed(1)}+.5));
        float gutter=aaLine(abs(min(kerbCell.x,kerbCell.y)-${(CITY.road-.27).toFixed(2)}),.14)*G.x;
        float drain=gutter*aaLine(abs(mod(along,20.)-9.),.76);
        base=mix(base,asph*.54,gutter*.72);
        base*=1.-drain*(.6+.3*sin(along*39.)*(1.-smoothstep(.03,.13,fwidth(along))));
        float lip=G.y*aaLine(abs(across-14.26),.21);
        float channel=G.y*aaLine(abs(across-15.08),.16);
        base=mix(base,vec3(.35,.34,.31),lip*.85);
        base=mix(base,vec3(.47,.305,.055),channel*.66*paintWear*step(.62,tn(floor(cityP/60.0)+.5)));
        ${CITY_GROUND_MAIN}
        float airside=0.0;
        ${AIRSIDE_GROUND}
        ${PLANT_GROUND}
        diffuseColor.rgb *= base;
        float isGrass = (1.0-paved) * (1.0 - G.x) * (1.0 - G.y) * (1.0 - inCity * 0.6 * (1.0 - step(0.5, battlefield)));
      `)
      .replace('#include <aomap_fragment>', `#include <aomap_fragment>
        if(battlefield > 0.5) {
          reflectedLight.indirectDiffuse*=1.0-fieldGround.b*.7;
          reflectedLight.indirectSpecular*=1.0-fieldGround.b*.5;
        }`)
      .replace('#include <roughnessmap_fragment>', `
        float roughnessFactor = roughness;
        float rG = .93;
        float rA = texture2D(asphA, vTW.xz / 7.0).g;
        roughnessFactor = mix(0.72 + rA * 0.28, mix(rG, 0.82 + strata * 0.12, rk), isGrass);
        roughnessFactor = mix(roughnessFactor, 0.46 + roadWear * 0.18, G.x * min(wheel, 1.0) * 0.7);
        roughnessFactor = mix(roughnessFactor, 0.55, G.z * 0.6);
        roughnessFactor = mix(roughnessFactor,.32,roadDamp*G.x*.65);
        roughnessFactor = mix(roughnessFactor,.31,landingWet*.93);
        roughnessFactor = mix(roughnessFactor,.96,hillside);
        roughnessFactor=mix(roughnessFactor,.82,fieldSnow);
        if(gRough>=0.0) roughnessFactor=gRough;
        if(airRough>=0.0) roughnessFactor=airRough;
      `)
      .replace('vec3 mapN = texture2D( normalMap, vNormalMapUv ).xyz * 2.0 - 1.0;', `
        vec3 nG = mix(texture2D( normalMap, gp/5.0 ).xyz, texture2D( normalMap, gq/7.3+.37 ).xyz, turfMix) * 2.0 - 1.0;
        vec3 nA = texture2D( asphN, vTW.xz / 7.0 ).xyz * 2.0 - 1.0;
        vec3 nR = texture2D( rockN, vTW.xz / 38.0 ).xyz * 2.0 - 1.0;
        vec3 mapN = mix( mix(nG, nR, rk), nA * vec3(mix(.8,.12,kobe),mix(.8,.12,kobe),1.0), 1.0 - isGrass );
        mapN.xy*=mix(1.0,.10,G.y);
        if(battlefield > 0.5) {
          vec3 nSoil=texture2D(rubN,vTW.xz/7.0).xyz*2.0-1.0;
          mapN=mix(mapN,nSoil,max(fieldGround.r,fieldGround.g)*.75*(1.0-G.x)*(1.0-paved));
          mapN.xy*=.6*(1.0-hillside*.87)*(1.0-fieldSnow*.8);
        }
        mapN = mix( mapN, vec3(0.0,0.0,1.0), (G.z + G.w) * 0.8 );
        mapN = mix( mapN, vec3(0.0,0.0,1.0), max( gFlat*.9, gWet*.985 ) );   // 積水面是平的
      `)
      .replace('normal = normalize( tbn * mapN );', `
        normal = normalize( tbn * mapN );
        if(mountain>.01 && kobe>.5 && hillside<.5) {
          vec2 cu=canopyUV,du=vec2(.0039,0.0);
          vec4 cl=texture2D(forestCanopy,cu-du),cr=texture2D(forestCanopy,cu+du),cn=texture2D(forestCanopy,cu-du.yx),cs=texture2D(forestCanopy,cu+du.yx);
          vec2 crownSlope=mix(vec2(cl.r-cr.r,cn.r-cs.r),vec2(cl.a-cr.a,cn.a-cs.a),forestReady);
          vec3 canopyN=normalize(terrainN+vec3(crownSlope.x,0.0,crownSlope.y)*1.4);
          normal=normalize(mix(normal,mat3(viewMatrix)*canopyN,mountain*(1.0-rk)*(1.0-fieldSnow)*(1.0-treeline)*.7));
        }
        if (rk * mountain > 0.001) {
          vec3 nRX = texture2D(rockN, vTW.zy / 38.0).xyz * 2.0 - 1.0;
          vec3 nRZ = texture2D(rockN, vTW.xy / 38.0).xyz * 2.0 - 1.0;
          vec3 rockDetail = vec3(0.0, nRX.y, nRX.x) * rockW.x
            + vec3(nR.x, 0.0, nR.y) * rockW.y + vec3(nRZ.x, nRZ.y, 0.0) * rockW.z;
          vec3 rockNormal = normalize(terrainN + rockDetail * 0.30);
          vec3 rockView = normalize((viewMatrix * vec4(rockNormal, 0.0)).xyz);
          normal = normalize(mix(normal, rockView, rk * mountain * (1.0 - G.x) * (1.0-fieldSnow)));
        }
      `)
      .replace('#include <fog_fragment>', `vec3 clearView = gl_FragColor.rgb;
        #include <fog_fragment>
        #ifdef USE_FOG
          // 高處仍有空氣散射：補足高度霧在山頂過薄、遠近山黏在一起的問題。
          float mountainAir = (1.0 - exp(-max(0.0,length(vTW - cameraPosition)-1800.0) * .00007)) * mountain;
          if (ridgeAir > .5) {   // 山麓跟遠山用同一條空氣透視，接縫才不會跳色
            vec3 rr = vTW - cameraPosition; float rd = length(rr), rT = exp(-rd * (fogDensity * .050 + .000075)) * .80;
            vec3 rair = mix(fogColor * vec3(.58,.70,.90), FOG_SUN_COL, pow(max(dot(rr / rd, FOG_SUN_DIR), 0.0), 8.0) * .5);
            gl_FragColor.rgb = mix(gl_FragColor.rgb, mix(rair, clearView, rT), smoothstep(22.0, 110.0, vTW.y)); mountainAir = 0.0;
          }
          vec3 air = mix(vec3(0.43,0.51,0.59), FOG_SUN_COL, pow(max(dot(normalize(vTW - cameraPosition), FOG_SUN_DIR),0.0),7.0) * 0.55);
          gl_FragColor.rgb = mix(gl_FragColor.rgb, air, mountainAir);
        #endif`);
  };
  return mat;
}

// ---------------------------------------------------------------- 建築幾何
class GeoBucket {
  constructor() { this.p = []; this.n = []; this.uv = []; this.c = []; this.i = []; this.b = []; this.s = []; this.f = []; this.fire = false; }
  quad(a, b, c, d, n, uvs, col) {
    const base = this.p.length / 3;
    for (const v of [a, b, c, d]) this.p.push(v[0], v[1], v[2]);
    for (let k = 0; k < 4; k++) { this.n.push(n[0], n[1], n[2]); this.c.push(col[0], col[1], col[2]); this.b.push(col[3] || 0); this.s.push(col[4] || 0); this.f.push(col[5] || 0, col[6] || 0, col[7] || 0); }
    if (col.length > 5) this.fire = true;
    for (const t of uvs) this.uv.push(t[0], t[1]);
    this.i.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }
  geometry() {
    if (!this.p.length) return null;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.setAttribute('burn', new THREE.Float32BufferAttribute(this.b, 1));
    g.setAttribute('surface', new THREE.Float32BufferAttribute(this.s, 1));
    if (this.fire) g.setAttribute('seat', new THREE.Float32BufferAttribute(this.f, 3));   // 起火點（facade-look.mjs）
    g.setIndex(this.i);
    return g;
  }
}

// 倒塌後的瓦礫丘：單位圓盤（半徑 1、頂高 1）上起伏的土堆，平面著色
function moundGeometry() {
  const R = 6, S = 14, pos = [], uv = [];
  const hs = (a, b) => { const s = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453; return s - Math.floor(s); };
  const P = (ri, si) => {
    si %= S;
    if (ri === 0) return [0, 1, 0];
    const rho = ri / R, a = si / S * Math.PI * 2 + (ri % 2) * Math.PI / S;
    const rr = rho * (0.9 + 0.2 * hs(ri, si));
    const y = ri === R ? -0.2 : Math.pow(1 - rho * rho, 1.2) * (0.75 + 0.5 * hs(si + 7, ri));
    return [Math.cos(a) * rr, y, Math.sin(a) * rr];
  };
  const tri = (a, b, c) => { for (const p of [a, b, c]) { pos.push(p[0], p[1], p[2]); uv.push(p[0] * 2.5, p[2] * 2.5); } };
  for (let s = 0; s < S; s++) tri(P(0, 0), P(1, s + 1), P(1, s));
  for (let r = 1; r < R; r++) for (let s = 0; s < S; s++) {
    const p00 = P(r, s), p01 = P(r, s + 1), p10 = P(r + 1, s), p11 = P(r + 1, s + 1);
    tri(p00, p11, p10); tri(p00, p01, p11);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.computeVertexNormals();
  return g;
}

// 四面牆（立面貼圖以公尺計）
function addWalls(B, x0, x1, z0, z1, y0, y1, col, uo, vo, tops = null, F = FACADE_TILE) {
  const fw = F.w, fh = F.h;
  const walls = [
    [[x0, z1], [x1, z1], [0, 0, 1]],
    [[x1, z1], [x1, z0], [1, 0, 0]],
    [[x1, z0], [x0, z0], [0, 0, -1]],
    [[x0, z0], [x0, z1], [-1, 0, 0]],
  ];
  let u = uo;
  walls.forEach(([a, b, n], wi) => {
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (!tops) {
      B.quad([a[0], y0, a[1]], [b[0], y0, b[1]], [b[0], y1, b[1]], [a[0], y1, a[1]], n,
        [[u, (y0 / fh) + vo], [u + len / fw, (y0 / fh) + vo], [u + len / fw, (y1 / fh) + vo], [u, (y1 / fh) + vo]], col);
    } else {
      // 殘破頂部：切段、每段不同高度
      const segs = tops[wi];
      for (let s = 0; s < segs.length; s++) {
        const t0 = s / segs.length, t1 = (s + 1) / segs.length;
        const ax = a[0] + (b[0] - a[0]) * t0, az = a[1] + (b[1] - a[1]) * t0;
        const bx = a[0] + (b[0] - a[0]) * t1, bz = a[1] + (b[1] - a[1]) * t1;
        const ya = segs[s], yb = segs[Math.min(segs.length - 1, s + 1)] * 0.5 + segs[s] * 0.5;
        B.quad([ax, y0, az], [bx, y0, bz], [bx, yb, bz], [ax, ya, az], n,
          [[u + len * t0 / fw, y0 / fh + vo], [u + len * t1 / fw, y0 / fh + vo], [u + len * t1 / fw, yb / fh + vo], [u + len * t0 / fw, ya / fh + vo]], col);
      }
    }
    u += len / fw;
  });
}
const clampLand = (v) => Math.min(3, Math.max(1.2, v / 14));
function addBox(B, x0, x1, y0, y1, z0, z1, col, uvScale = 8) {
  // 簡單方塊（屋頂設備、女兒牆）；世界座標 UV
  const s = 1 / uvScale;
  B.quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], [0, 1, 0], [[x0 * s, z1 * s], [x1 * s, z1 * s], [x1 * s, z0 * s], [x0 * s, z0 * s]], col);
  const sides = [
    [[x0, z1], [x1, z1], [0, 0, 1]], [[x1, z1], [x1, z0], [1, 0, 0]],
    [[x1, z0], [x0, z0], [0, 0, -1]], [[x0, z0], [x0, z1], [-1, 0, 0]],
  ];
  for (const [a, b, n] of sides) {
    const la = (n[0] ? a[1] : a[0]) * s, lb = (n[0] ? b[1] : b[0]) * s;
    B.quad([a[0], y0, a[1]], [b[0], y0, b[1]], [b[0], y1, b[1]], [a[0], y1, a[1]], n, [[la, y0 * s], [lb, y0 * s], [lb, y1 * s], [la, y1 * s]], col);
  }
}

// 立面細節仍寫進同一棟的合併區段：沒有額外材質／draw call，倒塌時跟著樓體一起消失。
function architecture(B, signs, x0, x1, z0, z1, H, style, F, district, roofTop, crown = [x0, x1, z0, z1], exposed = [true, true, true, true], uo = 0) {
  const stone = style < 2 ? [0.48, 0.5, 0.52, 0, 1] : [0.72, 0.69, 0.63, 0, 1], steel = [0.12, 0.15, 0.17, 0, 2];
  const glass = [0.17, 0.23, 0.24, 0, 4];
  const floor = F.h / F.rows, bay = F.w / F.cols;
  const sides = [['x', z1, 1, x0, x1], ['x', z0, -1, x0, x1], ['z', x1, 1, z0, z1], ['z', x0, -1, z0, z1]];
  const historic = style === 2, asian = style >= 3;
  for (const [si, [axis, fix, out, a0, a1]] of sides.entries()) {
    const point = (a, y, d) => axis === 'x' ? [a, y, fix + out * d] : [fix + out * d, y, a];
    const face = (pts, c, expected = null) => {
      const n = new THREE.Vector3().subVectors(new THREE.Vector3(...pts[1]), new THREE.Vector3(...pts[0])).cross(new THREE.Vector3().subVectors(new THREE.Vector3(...pts[2]), new THREE.Vector3(...pts[0]))).normalize();
      const aim = expected || (Math.abs(n.y) > .5 ? [0,1,0] : axis === 'x' ? [0,0,out] : [out,0,0]);
      if(n.dot(new THREE.Vector3(...aim))<0){pts.reverse();n.negate();}
      const axes=Math.abs(n.y)>.5?[0,2]:Math.abs(n.x)>.5?[2,1]:[0,1];
      B.quad(...pts,n.toArray(),pts.map(p=>[p[axes[0]]/4,p[axes[1]]/4]),c);
    };
    const box = (lo, hi, y0, y1, d0, d1, c) => {
      const p = fix + out * d0, q = fix + out * d1;
      if (axis === 'x') addBox(B, lo, hi, y0, y1, Math.min(p, q), Math.max(p, q), c, 4);
      else addBox(B, Math.min(p, q), Math.max(p, q), y0, y1, lo, hi, c, 4);
    };
    // 嵌牆框料只畫外露三面，避免每根薄線腳都建立完整五面盒。
    const trim=(lo,hi,y0,y1,d0,d1,c,vertical=false)=>{
      face([point(lo,y0,d1),point(hi,y0,d1),point(hi,y1,d1),point(lo,y1,d1)],c);
      const shade=c.map((v,i)=>i<3?v*.78:v);
      if(vertical) {
        face([point(lo,y0,d0),point(lo,y0,d1),point(lo,y1,d1),point(lo,y1,d0)],shade,axis==='x'?[-1,0,0]:[0,0,-1]);
        face([point(hi,y0,d1),point(hi,y0,d0),point(hi,y1,d0),point(hi,y1,d1)],shade,axis==='x'?[1,0,0]:[0,0,1]);
      } else {
        face([point(lo,y1,d1),point(hi,y1,d1),point(hi,y1,d0),point(lo,y1,d0)],c,[0,1,0]);
        face([point(lo,y0,d0),point(hi,y0,d0),point(hi,y0,d1),point(lo,y0,d1)],shade,[0,-1,0]);
      }
    };
    const openings=storefrontOpenings(a1-a0,style);
    // 樓板邊、窗台與垂直分格產生真實的側光和遮蔭，不再只靠照片上的陰影。
    for (let y = floor; y < H - 0.3; y += floor * (style < 2 ? 2 : 1)) {
      trim(a0, a1, y - 0.05, y + 0.03, 0, historic ? .18 : .08, stone);
    }
    // 舊居留地用石造壁柱；住宅使用細窗框，不讓外牆變成整片粗格子。
    const perimeterPhase=uo+(si===0?0:si===1?(x1-x0+z1-z0)/F.w:si===2?(x1-x0)/F.w:(2*(x1-x0)+z1-z0)/F.w);
    const firstPier=bay*(Math.ceil(perimeterPhase*F.cols)-perimeterPhase*F.cols);
    if (historic) for (let along=firstPier; along<a1-a0-.3; along+=bay*2) {
      if(along<.3)continue;
      const a=si===1||si===2?a1-along:a0+along;
      // 上層壁柱不穿過街層開口；店面兩侧以獨立石材門梃收邊。
      trim(a - .12, a + .12, floor+.08, H - .35, 0, .14, stone, true);
      for (const y of [floor+.08, H-.55]) trim(a - .18, a + .18, y, y + .15, 0, .18, stone);
    }
    const base=[.39,.39,.35,0,1], barracks=district==='base';     // 營區樓：沒有店面、招牌
    if(exposed[si]&&openings.length) {
      let along=a0;
      for(const {center,radius}of openings){trim(along,a0+center-radius,.03,.48,0,.15,base);along=a0+center+radius;}
      trim(along,a1,.03,.48,0,.15,base);
    } else trim(a0,a1,.03,.48,0,.15,base);
    trim(a0, a1, H - (historic?.2:.12), H, 0, historic?.24:style<2?.10:.12, stone);
    // 相鄰地塊的窄樓縫只留貼牆線腳，不放相向的陽台、梯架、店棚與招牌。
    if (!exposed[si]) continue;
    // 每面最多三個店面：真正的拱圈、玻璃、門框與遮陽棚，併在既有屋頂桶。
    if (style >= 2 && H < 32 && openings.length && !barracks) streetfront(a0, a1, asian, box, {seed:x0*.61+z0*.39+si*17});
    for (const [i,{center,radius:rad,bottom:bot,spring:y,arched:arch}]of openings.entries()) {
      const a=a0+center,depth=-.32,top=y+(arch?rad:0),transom=Math.min(y-.12,style<2?2.45:2.14);
      const seed=x0*.61+z0*.39+si*17+i*7.3,profile=frontageProfile(seed,asian);
      face([point(a-rad,bot,depth),point(a+rad,bot,depth),point(a+rad,y,depth),point(a-rad,y,depth)],style>=2?profile.glass:glass);
      trim(a-rad-.11,a-rad,bot,y,0,.10,stone,true);trim(a+rad,a+rad+.11,bot,y,0,.10,stone,true);
      for(const p of [a-rad,a-.025,a+rad-.05])trim(p,p+.05,bot,p===a-.025?top-.04:y,depth,depth+.08,style>=2?profile.frame:steel,true);
      // 門檻、橫框與分離把手，在街層產生實際側光，不是照片上的線。
      trim(a-rad,a+rad,bot-.025,bot+.02,depth,.06,stone);
      trim(a-rad,a+rad,transom,transom+.05,depth,depth+.08,steel);
      trim(a+.09,a+.13,1.05,1.42,depth+.08,depth+.18,[.40,.43,.42,0,2],true);
      face([point(a-rad,transom+.05,depth+.004),point(a+rad,transom+.05,depth+.004),point(a+rad,y,depth+.004),point(a-rad,y,depth+.004)],[.23,.29,.30,0,4]);
      if (arch) {
        for (let k = 0; k < 8; k++) {
          const t0 = k * Math.PI / 8, t1 = (k + 1) * Math.PI / 8;
          const p = (r, t, d) => point(a + Math.cos(t) * r, y + Math.sin(t) * r, d);
          face([point(a,y,depth),p(rad,t0,depth),p(rad,t1,depth),point(a,y,depth)],glass);
          face([p(rad,t0,.10),p(rad+.14,t0,.10),p(rad+.14,t1,.10),p(rad,t1,.10)],stone);
        }
        if (i === 1) {
          for (let stripe=0;stripe<8;stripe++) {
            const lo=a-1.7+stripe*.425,hi=lo+.425,cloth=stripe%2?[.75,.7,.58,0,5]:[.16,.25,.22,0,5];
            for(let k=0;k<3;k++) {
              const t0=k/3,t1=(k+1)/3;
              face([point(lo,3.4-.46*t0*t0,.1+1.25*t0),point(hi,3.4-.46*t0*t0,.1+1.25*t0),point(hi,3.4-.46*t1*t1,.1+1.25*t1),point(lo,3.4-.46*t1*t1,.1+1.25*t1)],cloth);
            }
            face([point(lo,2.78,1.35),point(hi,2.78,1.35),point(hi,2.94,1.35),point(lo,2.94,1.35)],cloth);
          }
        }
      } else trim(a-rad,a+rad,y-.05,y,depth,depth+.08,steel);
      if(style>=2&&!barracks&&!(arch&&i===1))frontageDetails(box,{center:a,radius:rad,bottom:bot,top,depth,seed,japanese:asian,face:(pts,col)=>face(pts.map(p=>point(...p)),col)});
    }
    if (style < 2) {
      // 街層雨棚；突出量保持在人行道內。
      const mid = (a0 + a1) / 2, w = Math.min(8, (a1 - a0) * 0.32);
      box(mid - w, mid + w, 3.15, 3.38, 0, 1.8, steel);
      for (const a of [mid - w + 0.3, mid + w - 0.3]) box(a - 0.12, a + 0.12, 0, 3.2, 1.5, 1.74, steel);
    } else if (!historic && (si===0 || style===4 && si===2)) {
      // 連續外廊、避難隔板與實體胸牆形成日本集合住宅的深度；近街五層保留固定上限。
      const lo = a0 + .35, hi = a1 - .35, rail = style === 4 ? [.55,.48,.39,0,1] : [.75,.76,.71,0,1];
      for (let y = floor * 2; y < Math.min(H - 1, floor * 7); y += floor) {
        box(lo, hi, y - .18, y, 0, 1.15, stone);
        box(lo, hi, y + .08, y + .82, 1.02, 1.14, rail);
        box(lo, hi, y + .96, y + 1.02, 1.06, 1.14, steel);
        for (let p = lo; p <= hi; p += bay * 2) box(p, p + .07, y, y + 1.85, .06, 1.13, [.73,.74,.68,0,6]);
        box(hi-.07,hi,y,y+1.85,.06,1.13,[.73,.74,.68,0,6]);
      }
      if (asian) {
        // 住宅街的外掛冷氣與窗上遮陽板；公尺尺度，沒有放大的裝飾。
        for (let y = floor + 0.4; y < Math.min(H - 1, floor * 4); y += floor) for (let a = a0 + 4; a < a1 - 2; a += 9) {
          box(a - 0.45, a + 0.45, y, y + 0.6, 0, 0.45, [0.62, 0.64, 0.62, 0, 2]);
          for (let k = 0; k < 4; k++) {
            const bot=y+.12+k*.09;
            face([point(a-.3,bot,.46),point(a+.3,bot,.46),point(a+.3,bot+.03,.46),point(a-.3,bot+.03,.46)],steel);
          }
        }
      }
    }
    if (style >= 2) for(const [i,{center,radius}]of openings.entries()) {
      const mid=a0+center,profile=frontageProfile(x0*.61+z0*.39+si*17+i*7.3,asian),idx=profile.sign,vertical=idx===4||idx===5;
      const lo=vertical?mid+radius+.19:mid-radius-.04,hi=vertical?lo+.42:mid+radius+.04,y0=vertical?2.65:3.35,y1=vertical?3.97:3.87;
      const d = vertical ? .35 : historic?.24:.16;
      box(lo - 0.08, hi + 0.08, y0 - 0.08, y1 + 0.08, 0, d, steel);
      const p = (a, y) => axis === 'x' ? [a, y, fix + out * (d + 0.012)] : [fix + out * (d + 0.012), y, a];
      const uv = shopUV(idx,!vertical), pts = [p(lo, y0), p(hi, y0), p(hi, y1), p(lo, y1)];
      // 正面頂點朝向 +Z／-X，其餘面反轉繞序。
      if (axis === 'x' ? out < 0 : out > 0) { pts.reverse(); uv.reverse(); const sum=uv[0][0]+uv[1][0];for(const p of uv)p[0]=sum-p[0]; }
      signs.quad(...pts, axis === 'x' ? [0, 0, out] : [out, 0, 0], uv, [0.85, 0.85, 0.85]);
    }
    // 袖看板與屋頂廣告：山牆屋頂不立廣告架
    if (style !== 2 && !barracks) facadeSigns({ a0, a1, H, axis, out, si, seed: [x0, z0], street: asian, flat: H >= 45 || !(district === 'old' || district === 'mixed' && style !== 3) }, box,
      (a, d) => axis === 'x' ? [a, fix + out * d] : [fix + out * d, a], (a, b, c, d, n, uv) => signs.quad(a, b, c, d, n, uv, [.9, .9, .9]));
    // 少數磚街屋的側面消防梯；階梯為斜面，併入原可破壞樓體。
    if(style===4&&axis==='z'&&out===1&&H<32&&Math.abs(Math.round(x0+z0))%4===0) {
      const mid=(a0+a1)/2;
      for(let y=floor*2;y<Math.min(H-1,floor*5);y+=floor) {
        box(mid-2.1,mid+2.1,y-.12,y,0,1.1,steel);
        box(mid-2.1,mid+2.1,y+.85,y+.92,.99,1.05,steel);
        for(const a of [mid-2.1,mid,mid+2.1])box(a-.05,a+.05,y,y+.9,.99,1.05,steel);
        face([point(mid-2,y,.4),point(mid+2,y-floor,.4),point(mid+2,y-floor,1.1),point(mid-2,y,1.1)],steel);
      }
    }
  }
  // 街屋的山牆、工廠鋸齒屋頂與退縮冠頂皆併入原本可破壞的屋頂區段。
  const kind = H >= 45 ? 'japan-tower' : 'japan';
  roofline(...crown, roofTop, kind, (a, b, c, d, col) => {
    const n = new THREE.Vector3().subVectors(new THREE.Vector3(...b), new THREE.Vector3(...a)).cross(new THREE.Vector3().subVectors(new THREE.Vector3(...c), new THREE.Vector3(...a))).normalize();
    const axes = Math.abs(n.y) > 0.5 ? [0, 2] : Math.abs(n.x) > 0.5 ? [2, 1] : [0, 1];
    B.quad(a, b, c, d, n.toArray(), [a, b, c, d].map(p => [p[axes[0]] / 4, p[axes[1]] / 4]), col);
  }, (a, b, c, d, e, f, col) => addBox(B, a, b, c, d, e, f, col, 4));
}
function roofTank(B, x, z, y, radius, h) {
  const col = [0.56, 0.58, 0.56, 0, 2], N = 12;
  for (let i = 0; i < N; i++) {
    const a = i / N * Math.PI * 2, b = (i + 1) / N * Math.PI * 2;
    const p = [x + Math.cos(a) * radius, z + Math.sin(a) * radius], q = [x + Math.cos(b) * radius, z + Math.sin(b) * radius];
    B.quad([q[0], y, q[1]], [p[0], y, p[1]], [p[0], y + h, p[1]], [q[0], y + h, q[1]], [Math.cos((a + b) / 2), 0, Math.sin((a + b) / 2)], [[b, 0], [a, 0], [a, h / 3], [b, h / 3]], col);
    B.quad([x, y + h, z], [q[0], y + h, q[1]], [p[0], y + h, p[1]], [p[0], y + h, p[1]], [0, 1, 0], [[0.5, 0.5], [1, 0], [0, 0], [0, 0]], col);
  }
}

// 照片立面＋隨機亮燈窗＋煙燻／雨痕／燒焦
function buildingMaterial(A, fi) {
  const F = FACADES[fi], [col, nor, arm] = A.fac[fi];
  const m = new THREE.MeshStandardMaterial({
    map: col, normalMap: nor, aoMap: arm, roughnessMap: arm, roughness: 1, metalness: 0.0,
    aoMapIntensity: 1.0, vertexColors: true, envMapIntensity: 0.75,
    emissive: new THREE.Color(1.0, 0.62, 0.3), emissiveIntensity: 1,
  });
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, { surfaceAtlas: A.surfaceAtlas, surfaceReady: A.surfaceReady, roomLight, fireTime });
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float burn; attribute vec3 seat; varying float vBurn; varying vec3 vBW; flat varying vec3 vSeat;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvBurn = burn; vSeat = seat; vBW = (modelMatrix * vec4(transformed,1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
        varying float vBurn; varying vec3 vBW; uniform sampler2D surfaceAtlas; uniform float surfaceReady, roomLight;
        float bh(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }
        float bn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);
          return mix(mix(bh(i),bh(i+vec2(1,0)),f.x), mix(bh(i+vec2(0,1)),bh(i+vec2(1,1)),f.x), f.y); }
        float bf(vec2 p){ float s=0.0,a=0.5; for(int i=0;i<4;i++){ s+=a*bn(p); p*=2.07; a*=0.5; } return s; }
        ${FIRE_HEAD}`)
      .replace('#include <map_fragment>', `#include <map_fragment>
        float hz = vBW.x + vBW.z;
        // 雨痕：沿牆往下的深色條紋
        float streak = bn(vec2(hz * 0.9, vBW.y * 0.035)) * bn(vec2(hz * 3.1, vBW.y * 0.02));
        float grime = smoothstep(0.25, 0.7, streak) * ${fi === 2 ? '0.18' : '0.10'};
        grime += (1.0 - smoothstep(0.0, 2.5, vBW.y)) * 0.12;               // 地面噴濺
        float soot = vBurn * smoothstep(0.35, 0.65, bf(vec2(hz, vBW.y) / 11.0) + vBurn * 0.25);
        ${fireSoot(F)}
        diffuseColor.rgb *= (1.0 - grime) * mix(1.0, 0.12, soot);
        float bfac = soot;`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        float winMask = 1.0 - smoothstep(${A.fac[fi][0].userData.baked ? '0.17, 0.30' : '0.25, 0.55'}, texelRoughness.g);
        vec2 paneCell = floor(vMapUv * vec2(${F.cols.toFixed(1)}, ${F.rows.toFixed(1)}));
        vec2 paneUV = fract(vMapUv * vec2(${F.cols.toFixed(1)}, ${F.rows.toFixed(1)}));
        float blind = ${A.fac[fi][0].userData.baked ? '0.0' : '1.0'} * step(0.58, bh(paneCell + 4.3)) * (1.0 - smoothstep(0.28, 0.75, paneUV.y));
        float room = 0.75 + 0.25 * bh(paneCell + 1.7);
        ${GLASS_TINT}
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * room + vec3(0.035, 0.032, 0.024) * blind, winMask * (1.0 - bfac));
        roughnessFactor = mix(roughnessFactor, 0.07 + 0.13 * bh(paneCell), winMask * (1.0 - bfac));
        ${FIRE_ROOM}
        roughnessFactor = mix(roughnessFactor, 0.95, bfac);
        {
          // 近看的牆面：立面貼圖一公尺只有幾十個像素，走近時疊上公尺尺度的水泥掃描、水痕與修補色差；遠了自動淡掉
          vec2 wall = vec2(hz, vBW.y); float px = max(fwidth(wall.x), fwidth(wall.y)), closeK = (1.0 - smoothstep(.02, .11, px)) * (1.0 - winMask) * (1.0 - bfac);
          if (closeK > .01 && surfaceReady > .5) {
            vec2 cuv = wall / 3.4, g1 = dFdx(cuv) * .484, g2 = dFdy(cuv) * .484;
            float scan = dot(textureGrad(surfaceAtlas, vec2(.508) + fract(cuv) * .484, g1, g2).rgb, vec3(.33));
            float run = bn(vec2(hz * 2.3, vBW.y * .09)) * bn(vec2(hz * 7.0, vBW.y * .05 + 3.0));
            float patchy = bn(wall * vec2(.31, .42) + 7.0);
            diffuseColor.rgb *= mix(1.0, (.42 + scan * 1.5) * (1.0 - .38 * smoothstep(.22, .6, run)) * mix(.86, 1.1, patchy), closeK * .8);
            roughnessFactor = mix(roughnessFactor, clamp(.98 - scan * .3, .5, 1.0), closeK * .6);
          }
        }`)
      .replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>
        metalnessFactor = winMask * (1.0 - bfac) * 0.06;`)
      .replace('#include <normal_fragment_maps>', GLASS_TILT)
      .replace('#include <lights_physical_fragment>', GLASS_SHINE)
      .replace('#include <emissivemap_fragment>', `
        vec2 cell = floor(vMapUv * vec2(${F.cols.toFixed(1)}, ${F.rows.toFixed(1)}));
        float hsh = bh(cell * 1.37);
        float lit = step(hsh, ${F.lit.toFixed(3)}) * (1.0 - vBurn);
        vec3 wc = mix(vec3(1.0, 0.62, 0.3), vec3(0.95, 0.85, 0.7), step(0.7, bh(cell + 3.1)));
        totalEmissiveRadiance = wc * lit * (1.0 - bHere) * 0.25 * roomLight * (.35 + .9 * paneUV.y) * winMask * (0.4 + 0.6 * bh(cell + 9.7));
        ${FIRE_GLOW}`);
  };
  m.customProgramCacheKey = () => 'facade-' + fi + '-v8' + (A.fac[fi][0].userData.baked ? 'b' : '');
  patchGroundAO(m);
  return m;
}
// 線腳、設備、店窗共用原屋頂材質與柏油細節；surface 頂點欄位區分材質，沒有新增貼圖或 draw call。
// 破樓的內部：每層樓板與柱子、往深處變黑的房間、燒焦的牆；頂緣沿柱間碎裂，不是一整片黑板
function ruinInterior() {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, vertexColors: true });
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vIW, vIN;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvIW = (modelMatrix * vec4(transformed, 1.0)).xyz; vIN = normal;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vIW, vIN;
      float inH(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float inV(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(inH(i), inH(i + vec2(1, 0)), f.x), mix(inH(i + vec2(0, 1)), inH(i + vec2(1, 1)), f.x), f.y); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        {
          float soot = inV(vIW.xz * .21 + vIW.y * .17) * .6 + inV(vIW.xz * .9 + vIW.y * .7) * .4;
          vec3 conc = vec3(.135, .125, .11) * (.45 + .9 * soot);
          if (abs(vIN.y) < .5) {
            vec2 q = vec2(abs(vIN.x) > .5 ? vIW.z : vIW.x, vIW.y), c = floor(q / vec2(5.2, 3.6)), f = fract(q / vec2(5.2, 3.6));
            if (inH(c + 3.7) < .42 && vIW.y > 9.0 && f.y > .12 + .5 * inV(q * vec2(.8, .5))) discard;   // 牆塌掉的開口
            float slab = step(f.y, .11), post = step(f.x, .10), room = smoothstep(.11, .5, f.y) * smoothstep(1.0, .6, f.y);
            diffuseColor.rgb = mix(vec3(.030, .026, .022) * (.6 + soot) + vec3(.02) * (1.0 - room), conc, max(slab, post));
          } else diffuseColor.rgb = conc * .8;
        }`);
  };
  m.customProgramCacheKey = () => 'ruin-interior-v1';
  return m;
}
function architecturalMaterial(A) {
  const m = new THREE.MeshStandardMaterial({ map: A.asphD, normalMap: A.asphN, roughness: 0.95, vertexColors: true, color: 0xa8a49c });
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms,{surfaceAtlas:A.surfaceAtlas,surfaceReady:A.surfaceReady});
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float surface; varying float vSurface; varying vec3 vAW; varying vec3 vAN;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvSurface = surface; vAW = (modelMatrix * vec4(transformed,1.0)).xyz; vAN = normal;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vSurface; varying vec3 vAW; varying vec3 vAN; uniform sampler2D surfaceAtlas; uniform float surfaceReady;')
      .replace('#include <map_fragment>', `#include <map_fragment>
        if (vSurface > 0.5) {
          float grain = dot(sampledDiffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722));
          diffuseColor.rgb /= max(sampledDiffuseColor.rgb, vec3(0.005));
          diffuseColor.rgb *= 0.88 + grain * 0.3;
          if(surfaceReady>.5 && vSurface<2.5) {
            vec2 surfaceUV=abs(vAN.y)>.5?vAW.xz:vec2(abs(vAN.x)>.5?vAW.z:vAW.x,vAW.y);
            vec2 tile=vSurface<1.5?vec2(.5,.5):vec2(0.0,.5);
            vec3 scan=texture2D(surfaceAtlas,tile+vec2(.008)+fract(surfaceUV/(vSurface<1.5?4.0:5.0))*.484).rgb;
            diffuseColor.rgb*=mix(vec3(1.0),scan*1.75,vSurface<1.5?.8:.9);
            if(vSurface<1.5 && abs(vAN.y)<.5){
              // 清水模：1.8 × 0.9 m 模板縫、每片深淺、繫件孔、從上往下的水痕；縫和孔由導數抗鋸齒
              vec2 q=surfaceUV/vec2(1.8,.9),id=floor(q),f=fract(q),aa=max(fwidth(q),vec2(.0015));
              vec2 e=min(f,1.0-f);float seam=1.0-min(smoothstep(.004-aa.x,.007+aa.x,e.x),smoothstep(.008-aa.y,.013+aa.y,e.y));
              float tone=fract(sin(dot(id,vec2(127.1,311.7)))*43758.5453);
              vec2 h=vec2(abs(abs(f.x-.5)-.25)*1.8,abs(f.y-.5)*.9);float hole=1.0-smoothstep(.016,.024+aa.x*1.8,length(h));
              float drip=sin(surfaceUV.x*5.1+sin(surfaceUV.x*13.7)*1.3+sin(surfaceUV.y*.6)*.35);drip=smoothstep(.35,1.0,drip)*(.6+.4*sin(surfaceUV.x*2.3+surfaceUV.y*.21));
              diffuseColor.rgb*=mix(.9,1.06,tone)*(1.0-seam*.34*(1.0-smoothstep(.05,.3,aa.y)))*(1.0-hole*.55*(1.0-smoothstep(.02,.1,aa.x)))*(1.0-drip*.17);
            }
          }
          if (vSurface > 2.5 && vSurface < 3.5) {
            float tile = max(step(0.94, fract(vAW.z / 0.38)), step(0.92, fract(vAW.x / 0.24)));
            diffuseColor.rgb *= 1.0 - tile * 0.24;
          }
          if (vSurface > 3.5 && vSurface < 4.5) {
            ${streetGlassFragment('vAW','vAN')}
          }
          if (vSurface > 6.5 && vSurface < 7.5) {
            // 紅磚遠景共用既有雜訊，公尺尺度的交錯磚縫由導數抗鋸齒。
            float along=abs(vAN.x)>.5?vAW.z:vAW.x;
            vec2 b=vec2(along/.24+mod(floor(vAW.y/.085),2.0)*.5,vAW.y/.085);
            vec2 edge=min(fract(b),1.0-fract(b)),aa=max(fwidth(b),vec2(.002));
            float mortar=1.0-min(smoothstep(.02-aa.x,.02+aa.x,edge.x),smoothstep(.035-aa.y,.035+aa.y,edge.y));
            float brickTone=fract(sin(dot(floor(b),vec2(127.1,311.7)))*43758.5453);
            float weather=.83+.09*sin(along*.23+sin(vAW.y*.31))+.08*sin(along*.071-vAW.y*.6);
            diffuseColor.rgb*=mix(.78,1.12,brickTone)*weather;
            diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.25,.23,.19)*vColor,mortar*.65);
          }
          if(vSurface>4.5 && vSurface<5.5) {
            vec2 w=abs(vAN.y)>.5?vAW.xz:vec2(abs(vAN.x)>.5?vAW.z:vAW.x,vAW.y);
            float joint=min(fract(w.x/.19),1.0-fract(w.x/.19)),aa=max(fwidth(w.x/.19),.001);
            float grain=sin(w.y*39.0+sin(w.x*17.0)*1.5)*.045+sin(w.y*111.0+w.x*4.0)*.018;
            diffuseColor.rgb*=.88+grain;
            diffuseColor.rgb*=mix(.7,1.0,smoothstep(.013-aa,.013+aa,joint));
          }
          if(vSurface>7.5 && vSurface<8.5) {
            vec2 p=abs(vAN.y)>.5?vAW.xz:vec2(abs(vAN.x)>.5?vAW.z:vAW.x,vAW.y);
            p/=vec2(.6,.25);vec2 d=min(fract(p),1.0-fract(p)),aa=max(fwidth(p),vec2(.001));
            float joint=1.0-min(smoothstep(.01-aa.x,.01+aa.x,d.x),smoothstep(.015-aa.y,.015+aa.y,d.y));
            diffuseColor.rgb*=1.0-joint*.24;
          }
          diffuseColor.rgb *= mix(0.76, 1.0, smoothstep(0.1, 1.3, vAW.y));
        }`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        if (vSurface > 0.5) roughnessFactor = vSurface < 1.5 ? 0.78 : vSurface < 2.5 ? 0.4 : vSurface < 3.5 ? 0.86 : vSurface < 4.5 ? 0.18 : 0.94;`)
      .replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>
        metalnessFactor = vSurface > 1.5 && vSurface < 2.5 ? 0.68 : vSurface > 3.5 && vSurface < 4.5 ? 0.15 : 0.0;`)
      .replace('vec3 mapN = texture2D( normalMap, vNormalMapUv ).xyz * 2.0 - 1.0;', `vec3 mapN = texture2D( normalMap, vNormalMapUv ).xyz * 2.0 - 1.0;
        if (vSurface > 0.5) mapN.xy *= vSurface > 3.5 && vSurface < 4.5 ? 0.03 : vSurface < 1.5 ? 0.42 : 0.2;`);
  };
  m.customProgramCacheKey = () => 'architecture-v6';
  patchGroundAO(m);
  return m;
}
function patchGroundAO(m, k = 1.6) {
  const prev = m.onBeforeCompile;
  m.onBeforeCompile = (sh, r) => {
    if (prev) prev(sh, r);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying float vWY;')
      .replace('#include <project_vertex>', `#include <project_vertex>
        vec4 wyp = vec4(transformed,1.0);
        #ifdef USE_INSTANCING
          wyp = instanceMatrix * wyp;
        #endif
        vWY = (modelMatrix * wyp).y;`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vWY;')
      .replace('#include <aomap_fragment>', `#include <aomap_fragment>
        float gao = mix(0.86, 1.0, smoothstep(0.0, ${k.toFixed(1)}, vWY));
        reflectedLight.indirectDiffuse *= gao;`);
  };
}

// ---------------------------------------------------------------- 樹、車、路燈（可被踩倒）
function treeGeometry() {
  const trunk = new THREE.CylinderGeometry(0.25, 0.4, 5, 6).translate(0, 2.5, 0);
  const parts = [trunk];
  const r = rng(5);
  for (let k = 0; k < 3; k++) {
    const g = new THREE.IcosahedronGeometry(2.6 - k * 0.5, 1);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const s = 1 + noise.noise(p.getX(i) * 0.7, p.getY(i) * 0.7 + k * 7, p.getZ(i) * 0.7) * 0.18;
      p.setXYZ(i, p.getX(i) * s, p.getY(i) * s * 0.85, p.getZ(i) * s);
    }
    g.translate((r() - 0.5) * 1.2, 5.5 + k * 1.6, (r() - 0.5) * 1.2);
    parts.push(g);
  }
  const nonIdx = parts.map((g) => g.index ? g.toNonIndexed() : g);
  const cols = [];
  nonIdx.forEach((g, i) => {
    const n = g.attributes.position.count;
    const c = i === 0 ? [0.25, 0.18, 0.12] : [0.2 + i * 0.03, 0.3 + i * 0.03, 0.12];
    for (let k = 0; k < n; k++) cols.push(...c);
  });
  let m = mergeGeometries(nonIdx);
  m.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
  m = mergeVertices(m); m.computeVertexNormals();
  return m;
}

const carGeometries = new Map();
export function carGeometry(variant = 0, detail = false) {
  const key = `${variant}:${detail}`;
  if (carGeometries.has(key)) return carGeometries.get(key);
  const model = buildJapaneseCar(variant, { detail }), parts = [];
  for (const [part, name] of ['body', 'dark', 'metal', 'glass', 'lights'].entries()) {
    if (!model[name]) continue;
    const g = model[name].clone().rotateY(Math.PI / 2);
    g.setAttribute('carPart', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count).fill(part), 1));
    parts.push(g);
  }
  // 街道與路障原本面向 +X；共享車型面向 +Z，轉一次保持既有擺放與踩壓方向。
  const g = mergeGeometries(parts); g.computeBoundingBox(); g.computeBoundingSphere();
  g.userData.profile = model.profile;
  for (const part of parts) part.dispose();
  carGeometries.set(key, g); return g;
}

function lampGeometry() {
  const pole = new THREE.CylinderGeometry(.08,.15,10,7,1,true).translate(0,5,0);
  const foot = new THREE.CylinderGeometry(.17,.26,1.08,7).translate(0,.54,0);
  const stay = new THREE.BoxGeometry(.091,.092,2.13).rotateX(-.52).translate(0,9.30,.9);
  const arm = new THREE.BoxGeometry(0.15, 0.15, 2.4).translate(0, 9.9, 1.1);
  const head = new THREE.BoxGeometry(0.5, 0.2, 0.9).translate(0, 9.8, 2.2);
  return mergeGeometries([pole,foot,stay,arm,head]);
}

// 高壓電塔（城外，尺度參照）
function pylonGeometry() {
  const parts = [];
  const H = 46;
  const leg = (x0, z0, x1, z1, y0, y1, t = 0.35) => {
    const a = new THREE.Vector3(x0, y0, z0), b = new THREE.Vector3(x1, y1, z1);
    const len = a.distanceTo(b);
    const g = new THREE.BoxGeometry(t, len, t);
    const m = new THREE.Matrix4().lookAt(a, b, new THREE.Vector3(0, 0, 1));
    g.applyMatrix4(new THREE.Matrix4().makeRotationX(Math.PI / 2));
    g.applyMatrix4(m);
    g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
    parts.push(g.toNonIndexed());
  };
  const w = (y) => THREE.MathUtils.lerp(5, 1.2, y / H);
  for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) leg(sx * w(0), sz * w(0), sx * w(H), sz * w(H), 0, H, 0.5);
  for (let y = 0; y < H - 4; y += 6) {
    const a = w(y), b = w(y + 6);
    for (const [sx, sz, ex, ez] of [[1, 1, -1, 1], [1, -1, -1, -1], [1, 1, 1, -1], [-1, 1, -1, -1]]) {
      leg(sx * a, sz * a, ex * b, ez * b, y, y + 6, 0.2);
      leg(ex * a, ez * a, sx * b, sz * b, y, y + 6, 0.2);
    }
  }
  for (const y of [30, 38, 44]) leg(-9 + (y - 30) * 0.3, 0, 9 - (y - 30) * 0.3, 0, y, y, 0.45);
  return mergeGeometries(parts);
}

// ---------------------------------------------------------------- 世界
export class World {
  constructor(renderer, scene, A, { terrainSegments = 256, city = true, kitano = true, sceneryReserve = null, heightSource = null, terrainSurface = terrainMaterial } = {}) {
    this.cityEnabled = city;
    this.kitanoEnabled = city && kitano;
    this.sceneryReserve = sceneryReserve;
    this.scene = scene;
    this.renderer = renderer;
    this.A = A;
    // 四種建材共用一張 1024 貼圖；非同步載入，不等待新貼圖才顯示標題。
    A.surfaceAtlas={value:A.asphD};A.surfaceReady={value:0};
    const surfacesLoaded = new Promise(resolve => {
      this._surfaceLoaded = resolve;
    });
    // 市區地面掃描圖集（人行道磚、舊混凝土、裂紋柏油、混凝土牆）；載入前維持原本地面。
    A.groundAtlas={value:A.asphD};A.groundReady={value:0};
    new THREE.TextureLoader().load(new URL('./assets/city-ground-v1.webp',import.meta.url).href,texture=>{
      texture.colorSpace=THREE.SRGBColorSpace;texture.wrapS=texture.wrapT=THREE.ClampToEdgeWrapping;texture.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());
      A.groundAtlas.value=texture;A.groundReady.value=1;
    });
    this.surfacesLoaded = surfacesLoaded;
    new THREE.TextureLoader().load(new URL('./assets/field-surfaces-v1.webp',import.meta.url).href,texture=>{
      const c=document.createElement('canvas');c.width=c.height=1024;c.getContext('2d').drawImage(texture.image,0,0,1024,1024);
      texture.image=c;texture.colorSpace=THREE.SRGBColorSpace;texture.anisotropy=4;texture.needsUpdate=true;
      A.surfaceAtlas.value=texture;A.surfaceReady.value=1;this._surfaceLoaded(texture.image);
    },undefined,()=>this._surfaceLoaded(null));
    // 林冠色彩與高度打包在同一張 512 圖；非同步載入，標題不等待遠山材質。
    A.forestCanopy={value:forestCanopy()};A.forestReady={value:0};
    this.forestLoaded=new Promise(resolve=>new THREE.TextureLoader().load(new URL('./assets/kobe-autumn-forest-v1.webp',import.meta.url).href,texture=>{
      texture.colorSpace=THREE.SRGBColorSpace;texture.wrapS=texture.wrapT=THREE.MirroredRepeatWrapping;texture.anisotropy=4;
      texture.name='kobe-autumn-forest';A.forestCanopy.value.dispose();A.forestCanopy.value=texture;A.forestReady.value=1;resolve(true);
    },undefined,()=>resolve(false)));
    this.boxes = [];          // {x0,x1,z0,z1,top}
    this.grid = new Map();    // 空間格
    this.cellSize = 60;
    this.trample = [];        // 可被踩倒的物件
    this.smokeSites = [];
    this.fireSites = [];
    this.lampSites = [];

    // 天空與光
    this.sunDir = findSun(A.hdr);
    // 秋日下午的日照、天空照片與反射使用同一個方向。
    const el = Math.asin(this.sunDir.y);
    const lightEl = Math.max(el, THREE.MathUtils.degToRad(24));
    const az = Math.atan2(this.sunDir.z, this.sunDir.x);
    this.lightDir = new THREE.Vector3(Math.cos(az) * Math.cos(lightEl), Math.sin(lightEl), Math.sin(az) * Math.cos(lightEl));
    this.skyGain = 1.05;
    const { fog, sunFog } = horizonColors(A.sky, this.sunDir, this.skyGain);
    this.fogColor = fog; this.sunFogColor = sunFog;
    installHeightFog(this.lightDir, sunFog);
    scene.fog = new THREE.FogExp2(fog, 0.00024);

    this.skyDome=makeSkyDome(A.sky, this.lightDir, fog, sunFog, this.skyGain, this.sunDir);
    scene.add(this.skyDome);this.cityLightDir=this.lightDir.clone();
    this.skies = new SkyRoom(this, { base: { name: 'dusk', tex: A.sky, fog: fog.clone(), sunFog: sunFog.clone() }, load: loadSky, horizon: (tex) => horizonColors(tex, this.sunDir, this.skyGain) });
    this.turf = A.tuftD ? new Turf(this, A.tuftD) : null;
    this.refreshEnvironment();
    scene.environmentIntensity = 0.7;

    const sun = new THREE.DirectionalLight(new THREE.Color(1.0, 0.95, 0.86), 3.1);
    sun.castShadow = true;
    sun.shadow.mapSize.set(4096, 4096);
    const sc = sun.shadow.camera;
    sc.left = -180; sc.right = 180; sc.top = 180; sc.bottom = -180; sc.near = 600; sc.far = 1800;
    sun.shadow.bias = -0.000035; sun.shadow.normalBias = 0.035;
    sun.shadow.autoUpdate = false;   // 影子圖每兩格重畫一次（followShadow 裡開關），省一半顯示卡工
    scene.add(sun, sun.target);
    this.sun = sun;
    const hemi = new THREE.HemisphereLight(0x9faec0, 0x514a3d, 0.46);
    scene.add(hemi); this.hemi=hemi;

    // 地形
    this.terrain = new Terrain(10000, terrainSegments, heightSource ? (x,z)=>heightSource(x,z,this.fieldRoute?.district) : A.relief ? (x,z)=>kobeCityHeight(A.relief,x,z) : rawHeight);
    const tmesh = new THREE.Mesh(this.terrain.geometry(), terrainSurface(A));
    tmesh.receiveShadow = true;
    this.terrainMesh = tmesh;                          // 整張地形的頂點與材質；畫面上畫的是下面 3×3 塊，看不到的不送
    this.terrainTiles = terrainTiles(tmesh, terrainSegments);
    scene.add(this.terrainTiles);
    const mountains = new THREE.Mesh(this.terrain.backdropGeometry(), tmesh.material);
    mountains.userData.noAO = true;
    scene.add(mountains); this.mountainMesh = mountains;
    // 遠山：真實海拔加上烘好的侵蝕細節，蓋在原地形上面；沒有碰撞
    if (A.ridge && city) { this.ridge = buildRidge(A.ridge, A.relief); scene.add(this.ridge); tmesh.material.userData.ridgeSink.value = 1; }

    const before = new Set(scene.children);
    if (city) {
      this.buildCity();
      this.cityFacadeReady = false;
      surfacesLoaded.then(scan => {
        for (const i of [2, 3, 4].filter((i) => !A.fac[i][0].userData.baked)) {
          const old = A.fac[i], maps = japaneseFacade(i, scan), mat = this.cityFacadeMaterials[i];
          A.fac[i] = maps; [mat.map, mat.normalMap, mat.roughnessMap] = maps; mat.aoMap = maps[2]; mat.needsUpdate = true;
          for (const t of maps) t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
          for (const t of old) t.dispose();
        }
        this.cityFacadeReady = true;
      });
      this.buildProps();
    } else {
      this._initBlds(); this._indexTrample();
      this.dummy = new THREE.Object3D(); this.falling = [];
      this.cityTreeMeshes = []; this.fieldFoliageReady = this.cityFacadeReady = true;
    }
    this.cityObjects = scene.children.filter(o => !before.has(o) && ![this.mound, this.pile, this.chunkM].includes(o));
    this.cityState = { boxes: [...this.boxes], blds: this.blds, trample: this.trample, smokeSites: this.smokeSites, fireSites: this.fireSites, lampSites: this.lampSites };
    this.cityHeights = this.terrain.h.slice();
    this.cityBeacon = this.beacon;
    this.battlefield = 'city'; this.bounds = CITY_BOUNDS; this.roads = CITY_ROADS;
    this.carProbeCaptures = 0;
    this.carEnvironmentReady = city ? surfacesLoaded.then(() => this.battlefield === 'city'
      ? this.refreshCarEnvironment(new THREE.Vector3(0, this.height(0, -45) + 1.25, -45), this.carMeshes.map(m => m.material)) : null) : Promise.resolve(null);
  }

  captureSky() {
    const skyScene=new THREE.Scene(),pm=new THREE.PMREMGenerator(this.renderer);
    const capture=new THREE.WebGLCubeRenderTarget(128,{type:THREE.HalfFloatType,minFilter:THREE.LinearFilter,generateMipmaps:false});
    skyScene.add(this.skyDome);this.skyDome.material.uniforms.environmentCapture.value=1;
    try {new THREE.CubeCamera(.1,10000,capture).update(this.renderer,skyScene);return pm.fromCubemap(capture.texture);}
    finally {this.scene.add(this.skyDome);this.skyDome.material.uniforms.environmentCapture.value=0;capture.dispose();pm.dispose();}
  }

  refreshEnvironment() {
    const next=this.captureSky();
    this.cityEnvTarget?.dispose();this.cityEnvTarget=next;this.envMap=next.texture;this.scene.environment=this.envMap;
  }

  captureCarEnvironment(point) {
    const renderer=this.renderer,scene=this.scene,sun=this.sun,sky=this.skyDome;
    const target=renderer.getRenderTarget(),face=renderer.getActiveCubeFace(),mip=renderer.getActiveMipmapLevel();
    const viewport=renderer.getViewport(new THREE.Vector4()),scissor=renderer.getScissor(new THREE.Vector4()),scissorTest=renderer.getScissorTest();
    const xr=renderer.xr.enabled,autoClear=renderer.autoClear,clearColor=renderer.autoClearColor,clearDepth=renderer.autoClearDepth;
    const shadowAuto=renderer.shadowMap.autoUpdate,shadowUpdate=renderer.shadowMap.needsUpdate;
    const sunAuto=sun.shadow.autoUpdate,sunUpdate=sun.shadow.needsUpdate,sunPosition=sun.position.clone(),sunTarget=sun.target.position.clone();
    const before=scene.onBeforeRender,after=scene.onAfterRender,override=scene.overrideMaterial;
    const skyBefore=sky.onBeforeRender,skyPosition=sky.position.clone(),objects=[];
    const capture=new THREE.WebGLCubeRenderTarget(128,{type:THREE.HalfFloatType,minFilter:THREE.LinearFilter,generateMipmaps:false});
    const pm=new THREE.PMREMGenerator(renderer),camera=new THREE.CubeCamera(.1,10000,capture);
    try {
      scene.traverse(o => {
        if (!o.isMesh && !o.isSprite) return;
        objects.push([o,o.visible,o.receiveShadow]);
        const materials=Array.isArray(o.material)?o.material:[o.material];
        if (o.userData.mech || materials.some(m=>m?.userData.carSurface)) o.visible=false;
        o.receiveShadow=false;
      });
      // 反射只捕捉街景，沿用日照方向；六面不另建或重繪遊戲陰影貼圖。
      renderer.shadowMap.autoUpdate=renderer.shadowMap.needsUpdate=false;
      sun.shadow.autoUpdate=sun.shadow.needsUpdate=false;
      renderer.autoClear=renderer.autoClearColor=renderer.autoClearDepth=true;
      renderer.setScissorTest(false);
      scene.onBeforeRender=scene.onAfterRender=sky.onBeforeRender=()=>{};scene.overrideMaterial=null;
      sun.target.position.copy(point);sun.position.copy(point).addScaledVector(this.lightDir,1200);
      sun.target.updateMatrixWorld();sun.updateMatrixWorld();
      sky.position.copy(point);sky.updateMatrixWorld();camera.position.copy(point);
      camera.update(renderer,scene);
      const next=pm.fromCubemap(capture.texture);next.texture.name='car-street-reflection';
      this.carProbeCaptures++;return next;
    } finally {
      for (const [o,visible,receiveShadow] of objects) {o.visible=visible;o.receiveShadow=receiveShadow;}
      scene.onBeforeRender=before;scene.onAfterRender=after;scene.overrideMaterial=override;
      sky.onBeforeRender=skyBefore;sky.position.copy(skyPosition);sky.updateMatrixWorld();
      sun.position.copy(sunPosition);sun.target.position.copy(sunTarget);sun.updateMatrixWorld();sun.target.updateMatrixWorld();
      sun.shadow.autoUpdate=sunAuto;sun.shadow.needsUpdate=sunUpdate;
      renderer.shadowMap.autoUpdate=shadowAuto;renderer.shadowMap.needsUpdate=shadowUpdate;
      renderer.xr.enabled=xr;renderer.autoClear=autoClear;renderer.autoClearColor=clearColor;renderer.autoClearDepth=clearDepth;
      renderer.setRenderTarget(target,face,mip);
      renderer.setViewport(viewport);renderer.setScissor(scissor);renderer.setScissorTest(scissorTest);
      capture.dispose();pm.dispose();
    }
  }

  refreshCarEnvironment(point,materials) {
    if (!this.carEnvTarget) this.carEnvTarget=this.captureCarEnvironment(point);
    const texture=this.carEnvTarget.texture;
    for (const material of new Set(materials)) if (material && material.envMap!==texture) {material.envMap=texture;material.needsUpdate=true;}
    return texture;
  }

  setBattlefield(profile = 'city', route = null) {
    if (!BATTLEFIELDS[profile] || !route) profile = 'city';
    if (this.battlefield === profile && (profile === 'city' || this.fieldRoute === route)) return;
    this.resetBuildings();
    this.exerciseSite=null;
    this.tokyoTraffic=null; this.klConvoy=null;
    this.klSigns?.dispose(); this.klSigns=null;
    this.klReflections?.dispose(); this.klReflections=null;
    this.hillsideSite?.dispose(); this.hillsideSite=null;
    this.landingSite?.dispose(); this.landingSite=null;
    this.baySite?.dispose(); this.baySite=null;
    this.mountainSite=null;
    if (this.fieldGroup) {
      this.fieldGroup.traverse(o => { if (o.userData.fieldGeometry) o.geometry.dispose(); if (o.userData.fieldMaterial) o.material.dispose(); if (o.isInstancedMesh) o.dispose(); });
      this.fieldGroup.removeFromParent(); this.fieldGroup = null;
    }
    const strip = !!BATTLEFIELDS[profile].strip, annex = BATTLEFIELDS[profile].annex, town = strip ? profile : annex;   // annex＝戶外場地裡的街區附屬區
    if (town && this.strip?.name !== town) this.buildStrip(town);
    const S = strip ? STRIPS[profile].S : null;
    this.battlefield = profile; this.fieldRoute = route;
    this.bounds = S ? S.bounds : BATTLEFIELDS[profile].bounds ?? CITY_BOUNDS; this.roads = S ? S.roads : annex ? STRIPS[annex].S.roads : BATTLEFIELDS[profile].roads ?? CITY_ROADS;
    this.bearingOffset = profile === 'tokyo' || strip ? 180 : 0;   // 長街：海在南、山在北，羅盤和台詞的東西向一致
    if (this.ridge) { this.ridge.visible = !BATTLEFIELDS[profile].mode; this.terrainMesh.material.userData.ridgeSink.value = this.ridge.visible ? 1 : 0; }
    this.mountainMesh.visible = profile !== 'tokyo' && profile !== 'kl' && profile !== 'simulation';
    const F = BATTLEFIELDS[profile], layout = F.mode ? fieldLayout(profile, route) : null;
    const bay=route?.bayCrossing&&strip;
    const terrainRoute = layout ? { ...route, pads: layout.structures, relief: this.A.relief } : null;
    const T = this.terrain, p = this.terrainMesh.geometry.attributes.position, uv = this.terrainMesh.geometry.attributes.uv;
    T.detailed = !!F.mode; T.focus = F.grid;
    for (let i = 0; i < T.h.length; i++) {
      const x = fieldGridCoordinate(i % (T.seg + 1), T.seg, T.size, T.axis('x')), z = fieldGridCoordinate(Math.floor(i / (T.seg + 1)), T.seg, T.size, T.axis('z'));
      T.h[i] = F.mode ? fieldHeight(x, z, profile, terrainRoute, T.source(x,z)) : (strip ? this.strip.heights : this.cityHeights)[i];
      // 海床由 height() 精確回報。地表一律鋪平後在岸線裁切，低畫質格網也不會拖斜碼頭。
      if(bay&&inBay(x,z))T.h[i]=0;
      p.setXYZ(i, x, T.h[i], z); uv.setXY(i, x / 15, z / 15);
    }
    p.needsUpdate = uv.needsUpdate = true; this.terrainMesh.geometry.computeVertexNormals(); this.terrainMesh.geometry.computeBoundingSphere(); this.terrainTiles.userData.refresh(); this._level = 11;
    if (profile==='taipei') {
      this.mountainMesh.geometry.dispose();
      this.mountainMesh.geometry=T.backdropGeometry();
    }
    const terrainUniforms=this.terrainMesh.material.userData;
    if(terrainUniforms.battlefield){
      terrainUniforms.cityLandUse.value=town?this.strip.mask:this.cityMask;
      const Q=town?STRIPS[town].S.rect:null;terrainUniforms.townRect.value.set(Q?.x0??1,Q?.z0??1,Q?.x1??0,Q?.z1??0);
      terrainUniforms.cityCore.value.set(S?S.half:CITY.half,S?S.side:CITY.half);
      terrainUniforms.battlefield.value=F.mode;
      terrainUniforms.bayCrossing.value=bay?1:0; terrainUniforms.canal.value=profile==='skyline'?1:0;
      terrainUniforms.longField.value=F.axis?1:0;
      terrainUniforms.hillside.value=profile==='hillside' ? 1 : 0;
    }
    const penang=profile==='kl' && route.district==='penang';
    this.scene.fog.density = F.mode ? profile === 'kl' ? (penang ? .00034 : .00046) : profile === 'tokyo' ? .00032 : profile === 'landing' ? .00024 : profile === 'forest' ? .00018 : profile === 'hillside' ? .00069 : .00012 : .00024;
    this.scene.environmentIntensity=profile==='landing'?.57:F.mode?.43:.7;
    if(penang)this.lightDir.set(.72,.63,-.45).normalize();
    else if(profile==='kl')this.lightDir.set(-.54,.83,-.36).normalize();
    else if(profile==='landing')this.lightDir.set(.45,.43,-.78).normalize();
    else if(profile==='hillside')this.lightDir.set(-.53,.77,-.54).normalize();
    else if(F.mode) {
      const az=Math.atan2(this.sunDir.z,this.sunDir.x),el=Math.max(Math.asin(this.sunDir.y),THREE.MathUtils.degToRad(32));
      this.lightDir.set(Math.cos(az)*Math.cos(el),Math.sin(el),Math.sin(az)*Math.cos(el));
    } else this.lightDir.copy(this.cityLightDir);
    const weather = this.skies.pick(profile);
    this.skies.aim(weather, this.lightDir);
    this.districtLight?.aim(this);
    this.skyDome.material.uniforms.sunDir.value.copy(this.lightDir);
    const bearing=skyBearing(this.lightDir,this.sunDir);
    this.skyDome.material.uniforms.skyRotation.value.setFromMatrix4(skyAlignment(this.lightDir,this.sunDir));
    this.skyDome.material.uniforms.skyLevel.value.setFromMatrix4(new THREE.Matrix4().makeRotationY(bearing));
    // 戶外反射與補光由同一個可見天空烘焙，首次進場一次；之後所有場地共用。
    if(F.mode && !this.fieldEnvMap) {
      this.fieldBearing=bearing;this.fieldEnvTarget=this.captureSky();this.fieldEnvMap=this.fieldEnvTarget.texture;
    }
    this.scene.environment=F.mode?this.fieldEnvMap:this.envMap;
    this.scene.environmentRotation.y=F.mode?this.fieldBearing-bearing:0;
    this.sun.intensity=profile==='landing'?3.15:F.mode?3.5:3.1;
    this.sun.color.setRGB(1,profile==='landing'?.94:F.mode?.91:.95,profile==='landing'?.87:F.mode?.79:.86);
    this.hemi.intensity=profile==='kl'?.86:profile==='hillside'?.74:profile==='landing'?.61:F.mode?.32:.46;
    this.skies.enter(weather);
    this.turf?.enter(F.mode?null:profile,null,null,{x:S?S.half:CITY.half,y:S?S.side:CITY.half});
    this.districtLight?.illuminate(this);
    const sc=this.sun.shadow.camera,extent=F.mode?190:180;
    sc.near=600;sc.far=1800;
    sc.left=sc.bottom=-extent;sc.right=sc.top=extent;sc.updateProjectionMatrix();
    this.sun.shadow.bias=F.mode?-.00004:-.000035;this.sun.shadow.normalBias=.035;
    this.terrainTiles.visible=profile!=='simulation';
    for(const m of this.terrainTiles.children)m.castShadow=!!F.mode;
    for (const o of this.cityObjects) o.visible = !F.mode && (!strip || o.name === 'kobe-bay');
    for (const o of this.strip?.objects || []) o.visible = !!town;
    this.baySite = bay ? this.strip.bay : null;
    const site = town ? this.strip.state : this.cityState;
    this.beacon = strip ? this.strip.beacon : this.cityBeacon;
    for (const k of ['blds', 'trample', 'smokeSites', 'fireSites', 'lampSites']) this[k] = F.mode ? annex ? [...site[k]] : [] : site[k];
    this.falling.length = 0;
    this.boxes = []; this.grid.clear();
    if (!F.mode || annex) for (const b of site.boxes) this.addCollider(b);
    // 路障仍使用原遭遇戰快取；重建格網後重新登記，避免重玩時看得到卻穿得過去。
    // 封後路用的路障（seals）一起登記；別的場地的路障不進這張格網。
    for (const R of this._enc?.values() || []) if (R.site === profile) for (const S of [R, ...(R.seals || [])]) for (const b of S.boxes) this.addCollider(b);
    for (const b of this.blds) { for (const t of b.tr) this.addCollider(t); b.trIn = true; }
    if (F.mode) this.buildBattlefield(profile, layout);
    this.districtLight?.prepare(this);
    // 演習場可在建場時另設日照角度。
    if (profile==='simulation') this.scene.environmentRotation.y=this.fieldBearing-skyBearing(this.lightDir,this.sunDir);
    this._indexTrample();
    this.sun.shadow.needsUpdate = true;
    if (!F.mode && this.carMeshes?.length && !this.carEnvTarget) this.carEnvironmentReady = this.surfacesLoaded.then(() =>
      this.battlefield === 'city' ? this.refreshCarEnvironment(new THREE.Vector3(0, this.height(0, -45) + 1.25, -45), this.carMeshes.map(m => m.material)) : null);
  }

  // 長街進場才蓋，同時只留一條：進別關的長街時先釋放前一條。市區的狀態原封不動放回去
  buildStrip(name) {
    if (this.strip) {
      const own = new Set(this.strip.objects);
      for (const o of own) { o.traverse((m) => { m.geometry?.dispose(); if (m.isInstancedMesh) m.dispose(); }); o.removeFromParent(); }
      this.strip.mask?.dispose(); this.strip = null;
    }
    const D = STRIPS[name], plan = D.plan(), T = this.terrain, keys = ['blocks', 'boxes', 'grid', 'lampSites', 'smokeSites', 'fireSites', 'rubbleSites', 'trample', 'blds'], kept = keys.map((k) => this[k]);
    const terrain = T.h, heights = new Float32Array(T.h.length);
    if (this.A.relief) { const elevation = (x, z) => kobeElevation(this.A.relief, x, z), n = T.seg + 1;
      for (let i = 0; i < heights.length; i++) heights[i] = D.height(elevation, -T.size / 2 + (i % n) * T.cell, -T.size / 2 + Math.floor(i / n) * T.cell); }
    const detailed = T.detailed, before = new Set(this.scene.children);
    Object.assign(this, { boxes: [], grid: new Map(), lampSites: [], smokeSites: [], fireSites: [], rubbleSites: [], trample: [], blds: [] });
    T.h = heights; T.detailed = false;
    this.buildCity(plan);
    const props = D.dress(this, { GeoBucket, addBox, architecturalMaterial, lampGeometry, carGeometry, CITY, trees: streetTreeMaterials(), treeGeometry: streetTreeGeometry, treeTint: autumnTreeTint }, plan, rng(311));
    const state = Object.fromEntries(['blds', 'trample', 'smokeSites', 'fireSites', 'lampSites'].map((k) => [k, this[k]]));
    state.boxes = [...this.boxes];
    this.strip = { name, objects: this.scene.children.filter((o) => !before.has(o)), state, heights, mask: this.stripMask, beacon: props.beacon, bay: props.bay };
    keys.forEach((k, i) => { this[k] = kept[i]; }); T.h = terrain; T.detailed = detailed;
  }

  // 岩塊的形狀與材質；第一次用到時才做，外傳的草原與溪岸也共用
  rockKit() {
    if (this.fieldRock) return this.fieldRock;
    this.fieldRock = { geo:fieldRockGeometry(), far:fieldRockGeometry(1), mat:new THREE.MeshStandardMaterial({map:this.A.rockD,normalMap:this.A.rockN,roughness:1,color:0xaca89c}) };
    const mat=this.fieldRock.mat;
    mat.normalScale.set(.18,.18);
    mat.onBeforeCompile=sh=>{
      Object.assign(sh.uniforms,{surfaceAtlas:this.A.surfaceAtlas,surfaceReady:this.A.surfaceReady});
      sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vFieldRock,vFieldRockN;').replace('#include <project_vertex>','#include <project_vertex>\nvec4 rp=vec4(transformed,1.0);vec3 rn=normal;\n#ifdef USE_INSTANCING\nrp=instanceMatrix*rp;rn=mat3(instanceMatrix)*rn;\n#endif\nvFieldRock=(modelMatrix*rp).xyz;vFieldRockN=normalize(mat3(modelMatrix)*rn);');
      sh.fragmentShader=sh.fragmentShader.replace('#include <common>',`#include <common>
        varying vec3 vFieldRock,vFieldRockN;uniform sampler2D surfaceAtlas;uniform float surfaceReady;
        vec3 rockScan(vec2 uv){return texture2D(surfaceAtlas,vec2(.008)+fract(uv)*.484).rgb;}`)
        .replace('#include <map_fragment>',`vec3 detail=texture2D(map,vFieldRock.xz/12.0).rgb;
          if(surfaceReady>.5){vec3 w=pow(abs(vFieldRockN),vec3(4.0));w/=max(dot(w,vec3(1.0)),.001);
            detail=rockScan(vFieldRock.zy/10.0)*w.x+rockScan(vFieldRock.xz/10.0)*w.y+rockScan(vFieldRock.xy/10.0)*w.z;}
          diffuseColor.rgb*=detail;`);
    };
    this.prepareFoliage();
    return this.fieldRock;
  }

  buildBattlefield(profile, layout) {
    const group = this.fieldGroup = new THREE.Group(), F = BATTLEFIELDS[profile]; this.scene.add(group);
    if (profile === 'simulation') { this.exerciseSite=this.buildExercise(this,group); return; }
    if (profile === 'kl') { this.buildKL(this,group); return; }
    if (profile === 'tokyo') { this.buildTokyo(this,group); return; }
    if (profile === 'hillside') this.hillsideSite=buildHillside(this,group);
    if (profile === 'landing') this.landingSite=buildLandingSite(this,group);
    this.fieldPath = F.axis ? trace(this.fieldRoute.pts) : null;
    const r = rng(601 + layout.mode * 91), walls = new GeoBucket(), roofs = new GeoBucket(), records = [], contacts = [];
    const put = (bucket, mat, shadow = true) => {
      const geo = bucket.geo = bucket.geometry();
      if (!geo) return;
      const m = new THREE.Mesh(geo, mat); m.castShadow = shadow; m.receiveShadow = true; m.userData.fieldGeometry = true; group.add(m);
    };
    if(profile==='taipei'){
      this._registerBlds(this.buildTaipei(this,group,{bucket:()=>new GeoBucket(),box:addBox,put}));
      return;
    }
    if(profile==='hillside')this._registerBlds(buildAlleyBuildings(this,{bucket:()=>new GeoBucket(),box:addBox,put,facades:FACADES}));
    for (const S of layout.structures) {
      const width = S.width || (S.target ? 30 : 48);
      const oil = S.name?.includes('油庫');
      const depth = S.depth || (S.target ? 32 : 34), H = oil ? 5 : S.kind==='tower'?28:S.kind==='bunker'?10:S.kind==='office'?9:S.kind==='workshop'?11:profile === 'fortress' ? 11 : profile === 'depot' ? 14 + r() * 4 : 9 + r() * 4;
      const x0 = S.x - width / 2, x1 = S.x + width / 2, z0 = S.z - depth / 2, z1 = S.z + depth / 2;
      const rec = { fB: walls, rB: roofs, sB: {}, f0: walls.p.length / 3, r0: roofs.p.length / 3, s0: 0, s1: 0, lamp: -1, x0, x1, z0, z1, H };
      const face = (a,b,c,d,color) => {
        const pts=[a,b,c,d], normal=new THREE.Vector3().subVectors(new THREE.Vector3(...b),new THREE.Vector3(...a)).cross(new THREE.Vector3().subVectors(new THREE.Vector3(...c),new THREE.Vector3(...a))).normalize();
        // 三角端牆背面反向繞序時首兩點可能重合，要沿另一個三角面取法線。
        if(!normal.lengthSq())normal.subVectors(new THREE.Vector3(...c),new THREE.Vector3(...a)).cross(new THREE.Vector3(...d).sub(new THREE.Vector3(...a))).normalize();
        const axes=Math.abs(normal.y)>0.5?[0,2]:Math.abs(normal.x)>0.5?[2,1]:[0,1];
        roofs.quad(...pts,normal.toArray(),pts.map(v=>[v[axes[0]]/6,v[axes[1]]/6]),color);
      };
      const box = (a,b,c,d,e,f,col) => addBox(walls,a,b,c,d,e,f,col,6);
      if(oil) {
        addBox(walls,x0,x1,0,1.5,z0,z1,[.45,.46,.42,0,1]);
        roofTank(roofs,S.x,S.z,1.5,12,21);
      } else fieldArchitecture({...S,target:S.target&&!S.hangar,x0,x1,z0,z1},profile,H,box,face,(x,z,h,rad,tall)=>roofTank(roofs,x,z,h,rad,tall));
      if (S.target && /雷達|通訊|指揮|觀測|電波塔/.test(S.name)) {
        fieldRadar(S.x,S.z,H,face,(a,b,c,d,e,f,col)=>addBox(roofs,a,b,c,d,e,f,col),/通訊|電波塔/.test(S.name));
      }
      rec.f1 = walls.p.length / 3; rec.r1 = roofs.p.length / 3;
      const collider = rec.box = { x0, x1, z0, z1, top: oil ? 22.5 : H + 0.3 };
      this.addCollider(collider); records.push(rec);
    }
    // 兩個合併網格容納全部可破壞基地建築，沿用既有建材、焦痕與倒塌池。
    put(walls, this.fieldRoofMaterial); put(roofs, this.fieldRoofMaterial); this._registerBlds(records);
    const place = (geo, material, count, type, fixed=[]) => {
      const foliage=type==='tree'||type==='shrub';
      const m = new THREE.InstancedMesh(geo, material, count); m.castShadow = m.receiveShadow = true;
      if(foliage){m.userData.fieldTree=true;m.userData.noAO=true;m.customDepthMaterial=this.fieldTreeDepth;m.visible=!!this.fieldFoliageReady;}
      group.add(m);
      const d = new THREE.Object3D(); let n = 0;
      for (let i = 0; i < count * 12 && n < count; i++) {
        const L=F.bounds;
        const corridor=F.axis&&this.fieldPath[Math.floor(r()*this.fieldPath.length)];
        let x = L ? THREE.MathUtils.lerp(L.x0-300,L.x1+500,r()) : (r() - 0.5) * 2400, z = L ? THREE.MathUtils.lerp(L.z0-250,L.z1+250,r()) : (r() - 0.5) * 2400;
        let size = type==='shrub'?.65+r()*.65:type === 'tree' ? .95 + r() * 1.85 : 2.5 + r() * 9;
        if(type==='rock' && n%4 && contacts.length) {const c=contacts[contacts.length-1];x=c.x+(r()-.5)*55;z=c.z+(r()-.5)*55;}
        // 長條場地：沿路線兩側撒，越靠近走廊越密
        if(corridor&&!(type==='rock'&&n%4&&contacts.length)){const q=26+r()*r()*(foliage?250:120),s=r()<.5?-1:1;[x,z]=beside(corridor,q*s+(r()-.5)*8);}
        if(!corridor && foliage && r() < .4) {
          const p=this.fieldRoute.pts[Math.floor(r()*this.fieldRoute.pts.length)];
          x=p[0]+(r()-.5)*520; z=p[1]+(r()-.5)*520;
        }
        if(profile==='hillside'&&type==='tree'&&r()<.84){
          // 同一片林冠沿沖溝與坡腳延伸，宅地之間保留零星庭樹。
          const grove=Math.floor(r()*18),valley=Math.sin(grove*3.17);
          x=-825+grove*166+(r()-.5)*230;
          z=-458+valley*91-Math.sin(grove*1.12)*108+(r()-.5)*96;
          size=.58+r()*.69;
        }
        const placed=n<fixed.length;
        if(placed)[x,z,size]=fixed[n];
        if(profile==='hillside'&&!placed&&this.nearBoxes(x,z,size+2,[]).some(b=>
          x>b.x0-size&&x<b.x1+size&&z>b.z0-size&&z<b.z1+size))continue;
        if (profile === 'landing' && (x < 460 || x < 745 && z > 180 && z < 2680)) continue;
        if (!placed&&(routeDistance(x,z,this.fieldRoute.pts) < size + (profile === 'hillside' ? 65 : F.axis ? 15 : 32) || layout.structures.some(t => Math.hypot(t.x-x,t.z-z) < size + 42))) continue;
        if (!placed && (inClearing(F, x, z, size) || inVault(F, x, z, size))) continue;
        const y = this.height(x,z);
        if(F.axis&&(y<-1.2&&profile==='valley'||this.nearBoxes(x,z,size+3,[]).some(b=>x>b.x0-size-2&&x<b.x1+size+2&&z>b.z0-size-2&&z<b.z1+size+2)))continue;
        contacts.push({x,z,r:size*(foliage?3:1.2),tree:foliage});
        // 斜坡上的石頭埋進最低的一側，不會懸空
        d.position.set(x,foliage?y:Math.min(y,this.height(x-size,z),this.height(x+size,z),this.height(x,z-size),this.height(x,z+size))-size*.08,z); d.rotation.set(foliage ? 0 : r() * 0.25, r() * 6.28, 0);
        d.scale.set(size, foliage ? size * (0.9 + r() * 0.25) : size * (0.7 + r() * 0.6), size * (0.65 + r() * 0.65)); d.updateMatrix();
        m.setMatrixAt(n,d.matrix); m.setColorAt(n,foliage ? new THREE.Color().setRGB(.7+r()*.22,.8+r()*.2,.65+r()*.25).lerp(FROST,profile==='fortress'?.62:0) : profile==='badlands' ? new THREE.Color(.72+r()*.18,.54+r()*.12,.36+r()*.09) : new THREE.Color(.72+r()*.2,.75+r()*.18,.68+r()*.18));
        if (foliage) this.trample.push({ mesh:[m], i:n, x,z,y:d.position.y,ry:d.rotation.y,r:size*0.7,s:size,sy:d.scale.y,kind:'tree',down:0 });
        else this.addCollider({ x0:x-size*0.75,x1:x+size*0.75,z0:z-size*0.75,z1:z+size*0.75,top:y+d.scale.y*0.9 });
        n++;
      }
      m.count = n; m.instanceMatrix.needsUpdate = true;
    };
    if (layout.rocks||layout.trees) this.rockKit();
    if(layout.rocks){place(this.fieldRock.geo,this.fieldRock.mat,layout.rocks,'rock');if(F.axis&&!layout.trees)this.splitAlong(group,F.axis);}
    if(layout.trees) {
      // 雪線上的山口只長針葉樹
      const trees=profile==='hillside'?this.slopeTrees:profile==='fortress'?this.fieldTrees.map((g,i,all)=>all[i-i%2]):this.fieldTrees;
      for(let i=0;i<6;i++)place(trees[i],this.fieldTreeMaterial,Math.floor(layout.trees/6)+(i<layout.trees%6?1:0),'tree');
      if(F.axis)this.splitAlong(group,F.axis);
      const shrubs=this.hillsideSite?.yards?.shrubs??[];
      // 使用既有灌木數量在林緣成簇，空出通行路線。
      const groups=[];
      if(profile==='forest'||profile==='valley'){
        for(const t of contacts){
          if(!t.tree||groups.length>=Math.floor(layout.trees*.09))continue;
          for(let k=0;k<3;k++){
            const a=t.x+t.z+k*.85,x=t.x+Math.cos(a)*(t.r+1),z=t.z+Math.sin(a)*(t.r+1);
            if(routeDistance(x,z,this.fieldRoute.pts)>29)groups.push([x,z,.68+.31*Math.sin(a*3.)]);
          }
        }
      }
      place(this.fieldShrub,this.fieldTreeMaterial,Math.round(layout.trees*.25),'shrub',groups.length?groups:shrubs);
      if(F.axis)this.splitAlong(group,F.axis);
    }
    if(profile==='hillside'){
      const yards=this.hillsideSite.yards;
      // 山腳岔路的植栽留出中央視野與既有掩體。
      const verge=[];
      for(let i=0;i<7;i++)for(const side of [-1,1]){
        const x=-551+21*i,z=10+side*(34+i*7.4);
        if(!this.nearBoxes(x,z,4,[]).some(b=>x>b.x0-4&&x<b.x1+4&&z>b.z0-4&&z<b.z1+4))
          verge.push([x,z,1.05+.26*Math.sin(i*3.4+side)]);
      }
      const autumn=buildAutumnTrees(group,[...yards.trees,...verge],(x,z)=>this.height(x,z)+.12);
      for(const m of autumn.meshes)m.userData.fieldGeometry=true;
      this.hillsideCarMaterial??=instancedCarMaterial(this.A.rubD,{finishAttribute:true});
      const dummy=new THREE.Object3D(),colors=[0xb3b8b9,0x4c6976,0x8f4941,0xb5a581,0x647477];
      for(const variant of [0,1]){
        const spots=yards.cars.filter((_,i)=>i%2===variant);
        if(!spots.length)continue;
        const geo=carGeometry(variant).clone();
        geo.setAttribute('instanceFinish',new THREE.InstancedBufferAttribute(new Float32Array(spots.length).fill(1),1));
        const m=new THREE.InstancedMesh(geo,this.hillsideCarMaterial,spots.length);
        m.name='hillside-parked-cars';m.castShadow=m.receiveShadow=true;m.userData.fieldGeometry=true;
        spots.forEach(([x,z,ry],i)=>{
          const y=this.height(x,z)+.16;
          dummy.position.set(x,y,z);dummy.rotation.y=ry;dummy.updateMatrix();
          m.setMatrixAt(i,dummy.matrix);m.setColorAt(i,new THREE.Color(colors[(i+variant*2)%colors.length]));
          this.trample.push({mesh:[m],i,x,z,y,ry,r:2.4,kind:'car',variant,down:0});
        });
        m.computeBoundingSphere();group.add(m);
      }
    }
    const foundations=profile==='hillside'?this.blds.map(b=>({x:b.cx,z:b.cz,width:b.w,depth:b.d})):layout.structures;
    const E=F.axis?{x0:F.grid.x[0],z0:F.grid.z[0],w:F.grid.x[1]-F.grid.x[0],d:F.grid.z[1]-F.grid.z[0]}:FIELD_MASK;
    const mask=fieldGroundMask(this.fieldRoute,foundations,contacts,undefined,profile,E);
    this.terrainMesh.material.userData.maskRect.value.set(E.x0,E.z0,E.w,E.d);
    if(this.fieldGroundTexture&&this.fieldGroundTexture.image.width*this.fieldGroundTexture.image.height!==mask.width*mask.height){this.fieldGroundTexture.dispose();this.fieldGroundTexture=null;}
    if(!this.fieldGroundTexture) {this.fieldGroundTexture=new THREE.CanvasTexture(mask);this.fieldGroundTexture.generateMipmaps=false;this.fieldGroundTexture.minFilter=THREE.LinearFilter;}
    else {this.fieldGroundTexture.image=mask;this.fieldGroundTexture.needsUpdate=true;}
    this.terrainMesh.material.userData.fieldMask.value=this.fieldGroundTexture;
    this.turf?.enter(profile,mask.getContext('2d').getImageData(0,0,mask.width,mask.height),E,null,this.fieldPath);
    if (this.fieldRoute?.sortie) this.mountainSite=buildMountainSortie(this,group,layout,{bucket:()=>new GeoBucket(),box:addBox,put,lampGeometry,carGeometry});
  }

  // 把整張地圖的植栽網格沿前進軸切成段，鏡頭外的段不畫。trample 的登記跟著換到新網格
  // 樹、灌木與岩塊依走廊方向切段。每段只用一種針葉、一種闊葉，換段才換樣子；遠段換成面數少的模型
  splitAlong(group, axis, pieces = 10) {
    const a = axis === 'z' ? 14 : 12, m4 = new THREE.Matrix4(), c = new THREE.Color(), span = 3600, bins = new Map(), old = [];
    const kind = (m) => m.geometry === this.fieldRock?.geo ? 'rock' : !m.userData.fieldTree ? null : m.geometry === this.fieldShrub ? 'shrub' : [this.fieldTrees, this.slopeTrees].some((l) => l?.some((g, i) => g === m.geometry && i % 2)) ? 'broad' : 'pine';
    for (const m of group.children) {
      const type = m.isInstancedMesh && !m.userData.split && kind(m); if (!type) continue;
      old.push(m);
      for (let i = 0; i < m.count; i++) {
        m.getMatrixAt(i, m4); const p = Math.min(pieces - 1, Math.max(0, Math.floor((m4.elements[a] / span + .5) * pieces))), k = type + p;
        (bins.get(k) ?? bins.set(k, { type, p, list: [] }).get(k)).list.push([m, i]);
      }
    }
    const moved = new Map(old.map((m) => [m, new Map()]));
    for (const { type, p, list } of bins.values()) {
      const src = list[0][0], v = type === 'pine' ? p % 3 * 2 : (p + 1) % 3 * 2 + 1, near = type === 'rock' ? this.fieldRock.geo : type === 'shrub' ? this.fieldShrub : this.fieldTrees[v];
      const k = new THREE.InstancedMesh(near, src.material, list.length);
      Object.assign(k, { castShadow: src.castShadow, receiveShadow: src.receiveShadow, customDepthMaterial: src.customDepthMaterial, visible: src.visible });
      Object.assign(k.userData, src.userData, { split: true });
      list.forEach(([m, i], j) => { m.getMatrixAt(i, m4); k.setMatrixAt(j, m4); m.getColorAt(i, c); k.setColorAt(j, c); moved.get(m).set(i, [k, j]); });
      k.computeBoundingSphere(); if (type !== 'shrub') this.levelOfDetail(k, near, type === 'rock' ? this.fieldRock.far : this.slopeTrees[v]); group.add(k);
    }
    for (const o of this.trample) { const to = moved.get(o.mesh[0]); if (to) { const [k, j] = to.get(o.i); o.mesh = [k]; o.i = j; } }
    for (const m of old) { m.removeFromParent(); m.dispose(); }
  }
  // 離鏡頭遠的整段改用 far；followShadow 每幾格挑一次
  levelOfDetail(mesh, near, far, range = 150) {
    mesh.userData.level = { near, far, range }; (this.levels ??= new Set()).add(mesh); mesh.geometry = far; return mesh;
  }
  addCrowd(mesh, how) { (this.crowds ??= []).push(crowd(mesh, how)); this._level = 11; return mesh; }
  pickLevels(p) {
    for (const m of this.crowds || []) { let o = m; while (o?.visible && o.parent) o = o.parent; if (o === this.scene) m.userData.crowd.pick(p); }
    for (const m of this.levels || []) {
      let root = m; while (root.parent) root = root.parent;
      if (root !== this.scene) { this.levels.delete(m); continue; }
      const { near, far, range } = m.userData.level, s = m.boundingSphere; m.geometry = s.center.distanceTo(p) - s.radius > range ? far : near;
    }
  }

  // 外傳城市的立面：跟本篇同一套材質（房間、玻璃、樓內起火），貼圖沒載到就回傳 null
  cityFacade(fi) { return this.A.fac?.[fi]?.[0]?.userData.baked ? buildingMaterial(this.A, fi) : null; }
  prepareFoliage() {
    if(!this.fieldTrees) {
      this.fieldTrees=[0,1,2].flatMap(v=>[fieldTreeGeometry(true,v),fieldTreeGeometry(false,v)]);
      this.slopeTrees=[0,1,2].flatMap(v=>[fieldTreeGeometry(true,v,true),fieldTreeGeometry(false,v,true)]);
      this.fieldShrub=fieldShrubGeometry();
      const ready=(texture)=>{
        if(texture?.image){
          texture.image=canopyAtlas(texture.image);texture.needsUpdate=true;
        }
        this.fieldFoliageReady=true;
        this.fieldGroup?.traverse(o=>{if(o.userData.fieldTree)o.visible=true;});
        for(const m of this.cityTreeMeshes||[])m.visible=this.battlefield==='city'&&!m.userData.suppressFoliage;
        this.sun.shadow.needsUpdate=true;
      };
      const failed=()=>{
        this.fieldTreeMaterial.map=null;this.fieldTreeMaterial.alphaTest=0;this.fieldTreeMaterial.color.setHex(0x385132);this.fieldTreeMaterial.needsUpdate=true;
        this.fieldTreeDepth.map=null;this.fieldTreeDepth.alphaTest=0;this.fieldTreeDepth.needsUpdate=true;ready();
      };
      const tex=new THREE.TextureLoader().load(new URL('./assets/field-foliage-v2.webp',import.meta.url).href,ready,undefined,failed);
      tex.colorSpace=THREE.SRGBColorSpace;tex.anisotropy=4;
      this.fieldTreeMaterial=fieldLeafMaterial(tex);this.fieldTreeDepth=fieldLeafMaterial(tex,true);
    }
  }

  height(x, z) { if(this.exerciseSite?.heightAt)return this.exerciseSite.heightAt(x,z);
    if(this.baySite&&inBay(x,z))return BAY.bed;
    if(this.battlefield==='skyline'&&inRiver(x,z))return RIVER_BED;
    return this.cityEnabled && (!this.battlefield || !BATTLEFIELDS[this.battlefield].mode) && z > 820 ? -2 : this.terrain.height(x, z); }

  addCollider(b) {
    const i = this.boxes.length;
    this.boxes.push(b);
    const cs = this.cellSize;
    for (let gx = Math.floor(b.x0 / cs); gx <= Math.floor(b.x1 / cs); gx++)
      for (let gz = Math.floor(b.z0 / cs); gz <= Math.floor(b.z1 / cs); gz++) {
        const k = gx * 10007 + gz;
        if (!this.grid.has(k)) this.grid.set(k, []);
        this.grid.get(k).push(i);
      }
  }
  nearBoxes(x, z, r, out = []) {
    out.length = 0;
    const cs = this.cellSize, seen = this._seen || (this._seen = new Set());
    seen.clear();
    for (let gx = Math.floor((x - r) / cs); gx <= Math.floor((x + r) / cs); gx++)
      for (let gz = Math.floor((z - r) / cs); gz <= Math.floor((z + r) / cs); gz++) {
        const l = this.grid.get(gx * 10007 + gz);
        if (l) for (const i of l) if (!seen.has(i)) {
          seen.add(i);
          const box=this.boxes[i];
          if (!box.collisionParts) out.push(box);
          else if (x+r>=box.x0 && x-r<=box.x1 && z+r>=box.z0 && z-r<=box.z1) {
            for (const part of box.collisionParts) if (x+r>=part.x0 && x-r<=part.x1 && z+r>=part.z0 && z-r<=part.z1) out.push(part);
          }
        }
      }
    if(this.exerciseSite?.boxes)for(const b of this.exerciseSite.boxes){
      if(x+r>b.x0&&x-r<b.x1&&z+r>b.z0&&z-r<b.z1)out.push(b);
    }
    if(this.landingSite)for(const b of this.landingSite.boxes) {
      if(b.top>=0&&x+r>b.x0&&x-r<b.x1&&z+r>b.z0&&z-r<b.z1)out.push(b);
    }
    return out;
  }

  // 腳下支撐高度：地形或屋頂（只算腳底下方、可以踩上去的）
  support(x, z, r, feetY) {
    let h = this.height(x, z);
    if(this.landingSite)h=Math.max(h,this.landingSite.floorAt(x,z,feetY));
    if(this.dynFloor)h=Math.max(h,this.dynFloor(x,z,feetY));   // 會動的地板（陸上戰艦的甲板）
    const kb = this.kitano?.bounds;
    if (kb && this.battlefield === 'city' && x >= kb.x0-r && x <= kb.x1+r && z >= kb.z0-r && z <= kb.z1+r) h = Math.max(h, this.kitanoSolid.floorAt(x, z, feetY + 1.5, r * .5));
    for (const b of this.nearBoxes(x, z, r, this._tmpA || (this._tmpA = []))) {
      if (x > b.x0 - r * 0.5 && x < b.x1 + r * 0.5 && z > b.z0 - r * 0.5 && z < b.z1 + r * 0.5 && b.top <= feetY + 1.5) h = Math.max(h, b.top);
    }
    return h;
  }

  // 圓柱推出建築
  collide(pos, r, feetY) {
    const kb = this.kitano?.bounds;
    let hit = kb && this.battlefield === 'city' && pos.x >= kb.x0-r && pos.x <= kb.x1+r && pos.z >= kb.z0-r && pos.z <= kb.z1+r ? this.kitanoSolid.pushOut(pos, r, feetY, feetY + 18, 1.5) : false;
    for (const b of this.nearBoxes(pos.x, pos.z, r + 2, this._tmpB || (this._tmpB = []))) {
      if (b.top <= feetY + 1.5 || b.bottom !== undefined && feetY+18 < b.bottom) continue;
      const cx = Math.max(b.x0, Math.min(pos.x, b.x1)), cz = Math.max(b.z0, Math.min(pos.z, b.z1));
      let dx = pos.x - cx, dz = pos.z - cz;
      const d2 = dx * dx + dz * dz;
      if (d2 < r * r) {
        if (d2 < 1e-6) { // 在盒子裡：從最近的邊推出
          const l = pos.x - b.x0, rr = b.x1 - pos.x, f = pos.z - b.z0, bk = b.z1 - pos.z;
          const m = Math.min(l, rr, f, bk);
          if (m === l) pos.x = b.x0 - r; else if (m === rr) pos.x = b.x1 + r; else if (m === f) pos.z = b.z0 - r; else pos.z = b.z1 + r;
        } else {
          const d = Math.sqrt(d2);
          pos.x = cx + dx / d * r; pos.z = cz + dz / d * r;
        }
        hit = true;
      }
    }
    return hit;
  }

  // 線段對建築／地形求交，回傳 t (0..1) 或 -1；normal 寫進 outN
  raycast(a, b, outN, ignoreBox = null, hit = null) {
    if (hit) hit.box = null;
    let best = 2;
    const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z;
    const kb = this.kitano?.bounds;
    if (kb && this.battlefield === 'city' && Math.max(a.x,b.x) >= kb.x0 && Math.min(a.x,b.x) <= kb.x1 && Math.max(a.z,b.z) >= kb.z0 && Math.min(a.z,b.z) <= kb.z1) {
      const delta = new THREE.Vector3(dx,dy,dz), distance = delta.length();
      if (distance > .001) {
        const hit = this.kitanoSolid.ray(a, delta.divideScalar(distance), distance);
        if (hit) { best = hit.t / distance; if (outN) outN.copy(hit.n); }
      }
    }
    const len = Math.hypot(dx, dz);
    const steps = Math.max(1, Math.ceil(len / 50));
    const seen = new Set();
    for (let s = 0; s <= steps; s++) {
      const t = s / steps;
      for (const bx of this.nearBoxes(a.x + dx * t, a.z + dz * t, 50, this._tmpC || (this._tmpC = []))) {
        if (bx === ignoreBox || seen.has(bx)) continue; seen.add(bx);
        if (bx.top < 0) continue;   // 停用中的瓦礫台階
        // slab
        let t0 = 0, t1 = 1, nAxis = -1, nSign = 0;
        const L = [[a.x, dx, bx.x0, bx.x1], [a.y, dy, bx.bottom ?? -50, bx.top], [a.z, dz, bx.z0, bx.z1]];
        let ok = true;
        for (let k = 0; k < 3; k++) {
          const [o, d, mn, mx] = L[k];
          if (Math.abs(d) < 1e-9) { if (o < mn || o > mx) { ok = false; break; } continue; }
          let ta = (mn - o) / d, tb = (mx - o) / d;
          if (ta > tb) { const q = ta; ta = tb; tb = q; }
          if (ta > t0) { t0 = ta; nAxis = k; nSign = d > 0 ? -1 : 1; }
          if (tb < t1) t1 = tb;
          if (t0 > t1) { ok = false; break; }
        }
        if (ok && t0 < best && t0 >= 0) {
          best = t0;
          if (hit) hit.box = bx;
          if (outN) { outN.set(0, 0, 0); if (nAxis >= 0) outN.setComponent(nAxis, nSign); else outN.set(0, 1, 0); }
        }
      }
    }
    // 地形
    const tsteps = Math.max(2, Math.ceil(Math.hypot(dx, dy, dz) / 8));
    let prevAbove = a.y - this.height(a.x, a.z);
    for (let s = 1; s <= tsteps; s++) {
      const t = Math.min(s / tsteps, best);
      const x = a.x + dx * t, y = a.y + dy * t, z = a.z + dz * t;
      const above = y - this.height(x, z);
      if (above < 0 && prevAbove >= 0) {
        const prevT = (s - 1) / tsteps;
        const tt = prevT + (t - prevT) * prevAbove / (prevAbove - above);
        if (tt < best) { best = tt; if (hit) hit.box = null; if (outN) outN.set(0, 1, 0); }
        break;
      }
      if (t >= best) break;
      prevAbove = above;
    }
    return best <= 1 ? best : -1;
  }

  // plan＝null：1.5 公里見方的市區；有 plan：照它的街廓表蓋（長街），材質共用
  buildCity(plan = null) {
    const r = rng(plan ? plan.seed : 2026);
    const NF = FACADES.length;
    const fmats = this.cityFacadeMaterials ||= FACADES.map((f, i) => buildingMaterial(this.A, i));
    const roofMat = this.cityRoofMaterial ||= architecturalMaterial(this.A);
    if (!plan) {
    this.fieldRoofMaterial = architecturalMaterial(this.A);
    const fieldMat = this.fieldRoofMaterial, prepareField = fieldMat.onBeforeCompile;
    fieldMat.onBeforeCompile = (sh,renderer) => {
      prepareField(sh,renderer);
      sh.uniforms.fieldWear={value:this.A.wearM};
      sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nattribute float burn; varying float vFieldBurn;').replace('#include <begin_vertex>','#include <begin_vertex>\nvFieldBurn=burn;');
      sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nvarying float vFieldBurn; uniform sampler2D fieldWear;').replace('#include <map_fragment>',`#include <map_fragment>
        float streak=fract(sin(dot(floor(vAW.xz*2.0),vec2(127.1,311.7)))*43758.5453);
        float grime=(1.0-smoothstep(0.0,4.0,vAW.y))*0.16+step(0.88,streak)*(0.04+0.1*abs(sin(vAW.y*0.25)));
        float wear=texture2D(fieldWear,vAW.xz/9.0+vAW.y*.031).r;
        float along=abs(vAN.x)>.5?vAW.z:vAW.x;
        float joint=1.0-smoothstep(.01,.035,abs(fract(along/3.0)-.5));
        float rib=sin(along*15.0)*.5+.5;
        float metal=step(1.5,vSurface)*(1.0-step(2.5,vSurface));
        diffuseColor.rgb*=1.0-grime-wear*.07-joint*.12;
        diffuseColor.rgb*=mix(1.0,.85+rib*.15,metal);
        diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.58,.38,.23),wear*metal*.25);

        diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(0.25,0.22,0.20),clamp(vFieldBurn,0.0,1.0));`);
      sh.fragmentShader=sh.fragmentShader.replace('vSurface < 2.5 ? 0.4','vSurface < 2.5 ? 0.75').replace('normal = normalize( tbn * mapN );','mapN.x+=cos(along*15.0)*.16*metal; normal = normalize( tbn * mapN );');
    };
    fieldMat.customProgramCacheKey=()=> 'field-architecture-v3';
    }
    const inner = this.cityInnerMaterial ||= ruinInterior();
    const CH = 3; // 3×3 區塊
    const buckets = [];
    const signMat = this.citySignMaterial ||= shopMaterial();
    for (let i = 0; i < (plan ? plan.chunks : CH * CH); i++) buckets.push({ f: FACADES.map(() => new GeoBucket()), roof: new GeoBucket(), inner: new GeoBucket(), signs: new GeoBucket() });
    const chunkOf = (x, z) => {
      if (plan) return buckets[plan.chunkOf(x, z)];
      const cx = Math.min(CH - 1, Math.max(0, Math.floor((x + CITY.half) / (2 * CITY.half) * CH)));
      const cz = Math.min(CH - 1, Math.max(0, Math.floor((z + CITY.half) / (2 * CITY.half) * CH)));
      return buckets[cz * CH + cx];
    };
    this.blocks = [];
    const B = CITY.block, nb = Math.round(CITY.half / B);
    const cells = plan ? plan.cells : Array.from({ length: 4 * nb * nb }, (_, k) => [Math.floor(k / (2 * nb)) - nb, k % (2 * nb) - nb]);
    if (plan) this._recs = [];
    for (const [bi, bj] of cells) {
      const bx = (bi + 0.5) * B, bz = (bj + 0.5) * B;
      const dist = Math.hypot(bx, bz);
      const inset = CITY.walk + 2;
      const lx0 = bx - B / 2 + inset, lx1 = bx + B / 2 - inset, lz0 = bz - B / 2 + inset, lz1 = bz + B / 2 - inset;
      let kind = 'build';
      const roll = r();
      if (plan) kind = plan.kind(bi, bj, roll);
      else if (Math.abs(bx) < B && Math.abs(bz) < B) kind = dist < 100 ? 'plaza' : (roll < 0.5 ? 'park' : 'ruin');
      else if (roll < 0.12) kind = 'park';
      else if (roll < 0.3) kind = 'ruin';
      else if (roll < 0.36) kind = 'lot';
      this.blocks.push({ x: bx, z: bz, kind, lx0, lx1, lz0, lz1 });
      if (kind === 'plaza' || kind === 'park' || kind === 'lot') continue;
      if (kind === 'depot') { buildDepotBlock(this, { addBox }, chunkOf(bx, bz), this.blocks.at(-1), r, plan); continue; }
      const hScale = plan ? plan.scale(bx, bz) : THREE.MathUtils.lerp(1.0, 0.28, smooth(80, CITY.half * 1.1, dist));
      const district = plan ? plan.district(bx, bz) : dist < 230 ? 'core' : bx < -120 && bz < 480 ? 'old' : bx > 120 && bz < 240 ? 'east' : 'mixed';
      // 街屋用狹長地塊，住宅／商辦保留院落，避免一個低矮大盒子填滿整個街區。
      const fixed = plan?.lots(bi, bj), lots = fixed ? [...fixed] : [];
      const split = r();
      if (fixed) { /* 任務大樓：位置與樓層固定 */ } else if (district === 'old' || district === 'east' && split < 0.65) {
        const alongX = (bi + bj) % 2 === 0, count = district === 'old' ? 6 : 4;
        const lo = alongX ? lx0 : lz0, hi = alongX ? lx1 : lz1;
        let edge = lo;
        for (let i = 0; i < count; i++) {
          const end = i === count - 1 ? hi : lo + (hi - lo) * (i + 1) / count + (r() - 0.5) * 4;
          lots.push(alongX ? [edge, end - 1, lz0, lz1] : [lx0, lx1, edge, end - 1]); edge = end + 1;
        }
      } else if (split < 0.3) lots.push([lx0, lx1, lz0, lz1]);
      else if (split < 0.65) { const m = THREE.MathUtils.lerp(lx0, lx1, 0.4 + r() * 0.2); lots.push([lx0, m - 3, lz0, lz1], [m + 3, lx1, lz0, lz1]); }
      else { const mx = THREE.MathUtils.lerp(lx0, lx1, 0.4 + r() * 0.2), mz = THREE.MathUtils.lerp(lz0, lz1, 0.4 + r() * 0.2);
        lots.push([lx0, mx - 3, lz0, mz - 3], [mx + 3, lx1, lz0, mz - 3], [lx0, mx - 3, mz + 3, lz1], [mx + 3, lx1, mz + 3, lz1]); }
      for (const [a0, a1, c0, c1, set] of lots) {
        if (r() < 0.12 && !set) continue;
        const street = district === 'old' || district === 'east';
        const sh = street ? 0.5 : 2.5;
        const sx = street ? Math.max(0, (a1 - a0 - 46) * 0.5) : (a1 - a0) * (0.08 + r() * 0.09), sz = street ? Math.max(0, (c1 - c0 - 46) * 0.5) : (c1 - c0) * (0.08 + r() * 0.09);
        const x0 = a0 + sx + r() * sh, x1 = a1 - sx - r() * sh, z0 = c0 + sz + r() * sh, z1 = c1 - sz - r() * sh;
        const rawFloors = Math.max(3, Math.round((8 + r() * r() * 42) * hScale * (kind === 'ruin' ? 0.8 : 1)));
        const floors = set ? set : district === 'old' ? 3 + ((r() * 4) | 0) : district === 'east' ? Math.min(10, Math.max(4, rawFloors + ((r() * 4) | 0))) : rawFloors;
        const H = floors * 3.6;
        const ruin = set ? false : kind === 'ruin' ? true : r() < 0.08;
        // 洋風石造僅留在小片舊居留地；元町與住宅區以窄街屋、塗裝和磁磚公寓為主。
        const rawStyle = ruin ? 2 + ((r() * 3) | 0) : (H > 75 ? (r() < 0.6 ? 0 : 1) : H > 45 ? [1, 3, 4, 0][(r() * 4) | 0] : 2 + ((r() * 3) | 0));
        const heritage = !plan && !ruin && bx > -360 && bx < -120 && bz > 120 && bz < 360 && rawStyle === 2;
        const style = heritage ? 2 : street || rawStyle === 2 ? 3 + Math.abs(Math.floor(x0*.13+z0*.17))%2 : rawStyle;
        const F = FACADES[style];
        const tint = 0.8 + r() * 0.3;
        const shade = [r(), r()];   // 保留抽籤次數，街廓配置才不會變
        const col = [...wallTint(x0, z0, style, (tint + shade[0] * .02 + shade[1] * .02) / .97), ruin ? 0.75 + r() * 0.25 : (r() < 0.15 ? 0.35 : 0)];
        const uo = Math.floor(r() * F.cols) / F.cols, vo = Math.floor(r() * 8) / 8;
        if (plan?.clear(x0, x1, z0, z1)) continue;
        const reserve = plan ? null : this.sceneryReserve;
        if (reserve && x0 < reserve.x1 && x1 > reserve.x0 && z0 < reserve.z1 && z1 > reserve.z0) continue;
        const bk = chunkOf((x0 + x1) / 2, (z0 + z1) / 2);
        if (!ruin) {
          // 可破壞：記下這棟在各合併網格裡的頂點區段（每棟連續寫入）
          const rec = { fB: bk.f[style], rB: bk.roof, sB: bk.signs, f0: bk.f[style].p.length / 3, r0: bk.roof.p.length / 3, s0: bk.signs.p.length / 3, lamp: -1, x0, x1, z0, z1 };
          const nLamp = this.lampSites.length;
          const exposed = [c1 >= lz1 || c1 - z1 >= 1.5, c0 <= lz0 || z0 - c0 >= 1.5,
            a1 >= lx1 || a1 - x1 >= 1.5, a0 <= lx0 || x0 - a0 >= 1.5];
          // 戰損樓：一半還在燒，一半已經燒完；煙和火舌從起火的窗口冒出來
          const seat = fireSeat({ x0, x1, z0, z1 }, H, F, uo, 0, [exposed[0], exposed[2], exposed[1], exposed[3]]); col.push(0); if (!col[3]) seat.seat[2] = 0; col.push(...seat.seat);
          rec.look = { F, uo };
          if (seat.seat[2]) {
            rec.vent = { x: seat.x, y: seat.y + .6, z: seat.z, nx: seat.nx, nz: seat.nz, wide: F.w / F.cols, floor: F.h / F.rows, lv: 2, r: 1, acc: 0, accF: 0, t: 0, dur: 1e9 };   // 燒整關（_updSmoke 挑最近的幾棟冒煙）
          }
          recessedFacade({
            wall: (...args) => bk.f[style].quad(...args),
            detail: (a,b,c,d,tint) => {
              const n=new THREE.Vector3().subVectors(new THREE.Vector3(...b),new THREE.Vector3(...a)).cross(new THREE.Vector3().subVectors(new THREE.Vector3(...c),new THREE.Vector3(...a))).normalize().toArray();
              const axes=Math.abs(n[1])>.5?[0,2]:Math.abs(n[0])>.5?[2,1]:[0,1];
              bk.roof.quad(a,b,c,d,n,[a,b,c,d].map(p=>[p[axes[0]]/4,p[axes[1]]/4]),tint);
            },
          },{x0,x1,z0,z1,H,style,tint:col,phase:uo,exposed},F);
          const rc = [0.75, 0.75, 0.75];
          addBox(bk.roof, x0, x1, H - 0.01, H, z0, z1, rc, 12);
          // 女兒牆
          const pitched = H < 45 && (district === 'old' || district === 'mixed' && style !== 3);
          const pw = 0.45, ph = 0.9;
          addBox(bk.roof, x0, x1, H, H + ph, z0, z0 + pw, rc); addBox(bk.roof, x0, x1, H, H + ph, z1 - pw, z1, rc);
          addBox(bk.roof, x0, x0 + pw, H, H + ph, z0, z1, rc); addBox(bk.roof, x1 - pw, x1, H, H + ph, z0, z1, rc);
          // 屋頂設備
          const nEq = pitched ? 0 : 1 + ((r() * 3) | 0);
          for (let k = 0; k < nEq; k++) {
            const ew = 3 + r() * 8, ed = 3 + r() * 8, eh = 2 + r() * 4;
            const ex = THREE.MathUtils.lerp(x0 + 2, x1 - 2 - ew, r()), ez = THREE.MathUtils.lerp(z0 + 2, z1 - 2 - ed, r());
            if (k === 0 && style >= 2) roofTank(bk.roof, ex + ew / 2, ez + ed / 2, H, Math.min(ew, ed) * 0.4, eh);
            else addBox(bk.roof, ex, ex + ew, H, H + eh, ez, ez + ed, [0.6, 0.6, 0.62, 0, 2]);
          }
          let roofTop = H, crown = [x0, x1, z0, z1];
          // 塔樓頂層退縮
          if (H > 60 && r() < 0.6) {
            const ix = (x1 - x0) * 0.2, iz = (z1 - z0) * 0.2, H2 = H + 3.6 * (2 + ((r() * 6) | 0));
            roofTop = H2; crown = [x0 + ix, x1 - ix, z0 + iz, z1 - iz];
            addWalls(bk.f[style], x0 + ix, x1 - ix, z0 + iz, z1 - iz, H, H2, col, uo, 0, null, F);
            addBox(bk.roof, x0 + ix, x1 - ix, H2 - 0.01, H2, z0 + iz, z1 - iz, rc, 12);
            if (r() < 0.5) this.lampSites.push(new THREE.Vector3((x0 + x1) / 2, H2 + 8, (z0 + z1) / 2)); // 屋頂紅燈
            addBox(bk.roof, (x0 + x1) / 2 - 0.3, (x0 + x1) / 2 + 0.3, H2, H2 + 8, (z0 + z1) / 2 - 0.3, (z0 + z1) / 2 + 0.3, [0.4, 0.4, 0.4]);
          }
          architecture(bk.roof, bk.signs, x0, x1, z0, z1, H, style, F, district, roofTop, crown, exposed, uo);
          if (H >= 45) dressTower((...a) => addBox(bk.roof, ...a, 4), x0, x1, z0, z1, 7.2, H, roofTop, crown, style);
          rec.box = { x0, x1, z0, z1, top: H + 0.2 };
          this.addCollider(rec.box);
          rec.f1 = rec.fB.p.length / 3; rec.r1 = rec.rB.p.length / 3; rec.H = H;
          rec.s1 = bk.signs.p.length / 3;
          if (this.lampSites.length > nLamp) rec.lamp = nLamp;
          (this._recs || (this._recs = [])).push(rec);
        } else {
          // 殘骸：牆頂參差、內部焦黑、樓板外露
          const Hr = Math.max(10, H * (0.35 + r() * 0.4));
          col.push(0, ...fireSeat({ x0, x1, z0, z1 }, Hr * .8, F, uo, vo, undefined, .65).seat);
          const tops = [0, 1, 2, 3].map(() => { const n = 4 + ((r() * 5) | 0); return Array.from({ length: n }, () => Hr * (0.45 + r() * 0.55)); });
          addWalls(bk.f[style], x0, x1, z0, z1, 0, Hr, col, uo, 0, tops, F);
          const inH = Hr * 0.45;
          const ic = [0.5, 0.5, 0.5];
          addBox(bk.inner, x0 + 0.5, x1 - 0.5, inH - 1, inH, z0 + 0.5, z1 - 0.5, ic);
          // 內牆（從外面看進去是暗的）
          for (const [ax0, ax1, az0, az1] of [[x0 + 0.5, x1 - 0.5, z0 + 0.5, z0 + 0.9], [x0 + 0.5, x1 - 0.5, z1 - 0.9, z1 - 0.5], [x0 + 0.5, x0 + 0.9, z0 + 0.5, z1 - 0.5], [x1 - 0.9, x1 - 0.5, z0 + 0.5, z1 - 0.5]])
            addBox(bk.inner, ax0, ax1, 0, Hr * 0.9, az0, az1, ic);
          // 外露樓板
          for (let fl = 3.6 * 3; fl < Hr * 0.9; fl += 3.6 * (1 + ((r() * 3) | 0))) {
            if (r() < 0.5) continue;
            const side = (r() * 4) | 0, ext = 1 + r() * 3;
            let bx0 = x0, bx1 = x1, bz0 = z0, bz1 = z1;
            if (side === 0) { bz1 = z0 + 0.2; bz0 = z0 - ext; } else if (side === 1) { bz0 = z1 - 0.2; bz1 = z1 + ext; }
            else if (side === 2) { bx1 = x0 + 0.2; bx0 = x0 - ext; } else { bx0 = x1 - 0.2; bx1 = x1 + ext; }
            const s0 = r() * 0.5, s1 = 0.5 + r() * 0.5;
            if (side < 2) { const w = bx1 - bx0; bx0 += w * s0; bx1 = bx0 + w * (s1 - s0); } else { const w = bz1 - bz0; bz0 += w * s0; bz1 = bz0 + w * (s1 - s0); }
            addBox(bk.roof, bx0, bx1, fl - 0.4, fl, bz0, bz1, [0.55, 0.53, 0.5]);
          }
          this.addCollider({ x0, x1, z0, z1, top: inH });
          // 周圍瓦礫
          this.rubbleSites = this.rubbleSites || [];
          for (let k = 0; k < 8; k++) this.rubbleSites.push([THREE.MathUtils.lerp(x0 - 6, x1 + 6, r()), THREE.MathUtils.lerp(z0 - 6, z1 + 6, r()), 2 + r() * 5]);
          if (r() < 0.55) {
            const p = new THREE.Vector3(THREE.MathUtils.lerp(x0, x1, 0.3 + r() * 0.4), Hr * 0.7, THREE.MathUtils.lerp(z0, z1, 0.3 + r() * 0.4));
            this.smokeSites.push(p);
            if (r() < 0.7) this.fireSites.push(p.clone().setY(inH + 1));
          }
        }
      }
    }
    const lift = plan?.lift || 0;       // 附屬區的地面高度：樓房照海拔 0 蓋好再整批抬上去
    if (lift) {
      for (const b of this.boxes) b.top += lift;
      for (const R of this._recs) R.lift = lift;
      for (const k of ['lampSites', 'smokeSites', 'fireSites']) for (const p of this[k]) p.y += lift;
    }
    if (plan?.annex) this.stripMask = null; else this.buildKobeBackdrop(plan ? { plan } : {});
    for (const bk of buckets) {
      for (let s = 0; s < NF; s++) {
        const g = bk.f[s].geo = bk.f[s].geometry(); if (lift) g?.translate(0, lift, 0);
        if (g) { const m = new THREE.Mesh(g, fmats[s]); m.castShadow = m.receiveShadow = true; this.scene.add(m); }
      }
      const rg = bk.roof.geo = bk.roof.geometry(); if (lift) rg?.translate(0, lift, 0);
      if (rg) { const m = new THREE.Mesh(rg, roofMat); m.castShadow = m.receiveShadow = true; this.scene.add(m); }
      const ig = bk.inner.geometry(); if (lift) ig?.translate(0, lift, 0);
      if (ig) { const m = new THREE.Mesh(ig, inner); m.castShadow = true; m.receiveShadow = true; this.scene.add(m); }
      const sg = bk.signs.geo = bk.signs.geometry(); if (lift) sg?.translate(0, lift, 0);
      if (sg) { const m = new THREE.Mesh(sg, signMat); m.receiveShadow = true; this.scene.add(m); }
    }
    if (!plan) { this._initBlds(); return; }
    this.blds = []; this._registerBlds(this._recs); delete this._recs;
  }

  buildKobeBackdrop({ harbor = false, plan = null } = {}) {
    // 外圍街廓使用既有立面與建材；沒有角色、碰撞、陰影或每幀更新。
    if(!this.cityFacadeMaterials) {
      this.cityFacadeMaterials=FACADES.map((f,i)=>buildingMaterial(this.A,i));this.cityFacadeReady=false;
      this.surfacesLoaded.then(scan=>{
        for(const i of [2,3,4].filter((i)=>!this.A.fac[i][0].userData.baked)) {
          const old=this.A.fac[i],maps=japaneseFacade(i,scan),mat=this.cityFacadeMaterials[i];
          this.A.fac[i]=maps;[mat.map,mat.normalMap,mat.roughnessMap]=maps;mat.aoMap=maps[2];mat.needsUpdate=true;
          for(const t of maps)t.anisotropy=Math.min(8,this.renderer.capabilities.getMaxAnisotropy());
          for(const t of old)t.dispose();
        }
        this.cityFacadeReady=true;
      });
    }
    const toWorld=(x,z)=>harbor?[z+140,-x-180]:[x,z];
    const reserve=plan?plan.reserve:harbor?(x0,x1,z0,z1)=>z1>540||(z1+140>-380&&-x0-180>-850&&-x1-180<650):this.kitanoEnabled?(x0,x1,z0,z1)=>
      (x0<840&&x1>-840&&z0<840&&z1>-840)||(x0<-710&&x1>-890&&z0<-190&&z1>-570):undefined;
    const blocks=kobeCityBlocks((x,z)=>this.terrain.height(...toWorld(x,z)),reserve);
    const buckets=FACADES.map(()=>new GeoBucket()),roof=new GeoBucket();
    for(const bl of blocks)for(const lot of bl.lots) {
      const {x0,x1,z0,z1,ground,tint,pitched}=lot,far=Math.hypot((x0+x1)/2,(z0+z1)/2);
      const tall=bl.hillside?0:landmarkHeight(lot,far),H=tall?ground+tall:lot.H,style=tall?(tall>105?0:1):lot.style;
      addWalls(buckets[style],x0,x1,z0,z1,ground-2,H,[...wallTint(x0,z0,style,tint),0],0,-ground/FACADES[style].h,null,FACADES[style]);
      const col=pitched?[.24,.27,.28,0,3]:[.48,.5,.49,0,1],w=x1-x0,d=z1-z0;
      if(pitched) {
        const mid=(x0+x1)/2,top=H+Math.min(3.2,w*.16);
        for(const p of [ [[x0,H,z1],[mid,top,z1],[mid,top,z0],[x0,H,z0]],[[mid,top,z1],[x1,H,z1],[x1,H,z0],[mid,top,z0]],
          [[x0,H,z0],[mid,top,z0],[x1,H,z0],[x1,H,z0]],[[x1,H,z1],[mid,top,z1],[x0,H,z1],[x0,H,z1]] ]) {
          const n=new THREE.Vector3().subVectors(new THREE.Vector3(...p[1]),new THREE.Vector3(...p[0])).cross(new THREE.Vector3().subVectors(new THREE.Vector3(...p[2]),new THREE.Vector3(...p[0]))).normalize().toArray();
          roof.quad(...p,n,p.map(q=>[q[0]/3,q[2]/3]),col);
        }
      } else roof.quad([x0,H,z1],[x1,H,z1],[x1,H,z0],[x0,H,z0],[0,1,0],[[0,0],[w/4,0],[w/4,d/4],[0,d/4]],col);
      if(tall)dressTower((...a)=>addBox(roof,...a,4),x0,x1,z0,z1,ground+7.2,H,H,[x0,x1,z0,z1],style,false);
      else if(!pitched&&far<1250)dressRoof((...a)=>addBox(roof,...a,4),x0,x1,z0,z1,H);
      if(style===0&&!tall)addBox(roof,x0+w*.2,x1-w*.2,H,H+3.4,z0+d*.2,z1-d*.2,[.36,.39,.4,0,2],4);
      if(style===2)for(const z of [z0,z1])addBox(roof,x0-.2,x1+.2,H-.2,H,z-.2,z+.2,[.74,.71,.64,0,1],4);
      if(style>=3&&!pitched&&Math.hypot((x0+x1)/2,(z0+z1)/2)<2200)for(let y=ground+3.4;y<Math.min(H-1,ground+6);y+=3.4) {
        roof.quad([x0,y,z1+.5],[x1,y,z1+.5],[x1,y,z1],[x0,y,z1],[0,1,0],[[0,0],[w/4,0],[w/4,.125],[0,.125]],[.66,.68,.66,0,1]);
        roof.quad([x0,y-.18,z1+.5],[x1,y-.18,z1+.5],[x1,y+.4,z1+.5],[x0,y+.4,z1+.5],[0,0,1],[[0,0],[w/4,0],[w/4,.145],[0,.145]],[.72,.74,.71,0,1]);
      }
    }
    const details={
      box:(...a)=>addBox(roof,...a,4),
      face:(a,b,c,d,col)=>{
        const n=new THREE.Vector3().subVectors(new THREE.Vector3(...b),new THREE.Vector3(...a)).cross(new THREE.Vector3().subVectors(new THREE.Vector3(...c),new THREE.Vector3(...a))).normalize().toArray();
        const axes=Math.abs(n[1])>.5?[0,2]:Math.abs(n[0])>.5?[2,1]:[0,1];
        roof.quad(a,b,c,d,n,[a,b,c,d].map(p=>[p[axes[0]]/4,p[axes[1]]/4]),col);
      },
    };
    kobeRailway(details,(x,z)=>this.terrain.height(...toWorld(x,z)));
    kobeWaterfront(details,harbor?-280:0);
    const meshes=[];
    const detailMat=architecturalMaterial(this.A);detailMat.color.setHex(0xffffff);
    for(const [bucket,mat] of [...buckets.map((b,i)=>[b,this.cityFacadeMaterials[i]]),[roof,detailMat]]) {
      const g=bucket.geometry();if(!g)continue;
      if(harbor)g.rotateY(Math.PI/2).translate(140,0,-180);
      const mesh=new THREE.Mesh(g,mat);mesh.name='kobe-city-backdrop';mesh.userData.noAO=true;this.scene.add(mesh);meshes.push(mesh);
    }
    const cv=document.createElement('canvas');cv.width=cv.height=512;const ctx=cv.getContext('2d');
    ctx.fillStyle='#000';ctx.fillRect(0,0,512,512);
    const paved=(x0,x1,z0,z1)=>{ctx.fillStyle='#f00';ctx.fillRect((x0+5000)/10000*512,(5000-z1)/10000*512,(x1-x0)/10000*512,(z1-z0)/10000*512);};
    for(const bl of blocks) {
      if(bl.hillside)for(const l of bl.lots)paved(l.x0-3,l.x1+3,l.z0-3,l.z1+3);
      else paved(bl.x0-18,bl.x1+18,bl.z0-18,bl.z1+18);
    }
    if(!harbor) {
      for(const bl of this.blocks)if(bl.kind!=='park')paved(bl.lx0,bl.lx1,bl.lz0,bl.lz1);
      paved(-KOBE_CITY.half,KOBE_CITY.half,744,820);
    }
    for(const [x0,x1,z0,z1] of plan?.paved||[])paved(x0,x1,z0,z1);
    const mask=new THREE.CanvasTexture(cv);mask.name='kobe-land-use';mask.generateMipmaps=false;mask.minFilter=THREE.LinearFilter;
    if(plan){
      // 緊鄰街區的背景樓要擋得住子彈和機體
      for(const bl of blocks)for(const l of bl.lots)if(!l.pitched&&l.x1>-CITY.block*16&&l.x0<CITY.block*16&&l.z1>-420&&l.z0<420)this.addCollider({x0:l.x0,x1:l.x1,z0:l.z0,z1:l.z1,top:l.H});
      this.stripMask=mask;return;
    }
    this.cityMask=this.terrainMesh.material.userData.cityLandUse.value=mask;
    this.kobeBackdrop={blocks,meshes,harbor};
  }

  // ---------------------------------------------------------------- 可破壞建築
  // 每棟：合併網格裡的頂點區段（原始位置備份）、血量、碰撞盒、倒塌後的瓦礫台階
  _initBlds() {
    this.blds = [];
    this._registerBlds(this._recs || []);
    delete this._recs;
    this.bAnim = []; this.bLow = []; this.nFall = 0;
    this.smk = []; this.smkSel = []; this.smkT = 0;
    // 瓦礫丘＋丘上大塊碎石＋飛落碎塊（共用瓦礫材質）
    const rubMat = new THREE.MeshStandardMaterial({ map: this.A.rubD, normalMap: this.A.rubN, roughness: 0.95, color: 0x8a8580 });
    const NM = 48, dod = new THREE.DodecahedronGeometry(1, 0);
    // 平時 count＝0 但保持 visible：開場就把各渲染通道（主畫面、陰影、AO）的 shader 編好，第一次倒塌才不會卡一下
    const mk = (g, n) => { const m = new THREE.InstancedMesh(g, rubMat, n); m.castShadow = m.receiveShadow = true; m.count = 0; m.frustumCulled = false; this.scene.add(m); return m; };
    this.mound = mk(moundGeometry(), NM);
    this.pile = mk(dod, NM * 10);
    this.chunkM = mk(dod, 96);
    this.mSlots = new Array(NM).fill(null); this.mNext = 0;
    this.ck = Array.from({ length: 96 }, () => ({ live: 0, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, s: 1, t: 0, rest: 0, q: new THREE.Quaternion(), ax: new THREE.Vector3(1, 0, 0), av: 0 }));
    this.ckN = 0; this.ckI = 0; this.ckSnd = 0;
    this._m4 = new THREE.Matrix4(); this._qq = new THREE.Quaternion(); this._sv = new THREE.Vector3(); this._pv = new THREE.Vector3();
    this._nv = new THREE.Vector3(); this._cv = new THREE.Vector3();
  }

  _registerBlds(records) {
    for (const R of records) {
      const pa = R.fB.geo.attributes.position, ba = R.fB.geo.attributes.burn, qa = R.rB.geo.attributes.position;
      const seg = [[pa, R.f0, R.f1 - R.f0, R.fB.geo, R.fB === R.rB], [qa, R.r0, R.r1 - R.r0, R.rB.geo, true], [R.sB.geo?.attributes.position, R.s0, R.s1 - R.s0, R.sB.geo]].filter((s) => s[2] > 0)
        .map(([a, s, n, geo, roof]) => ({ a, s, geo, roof, o: a.array.slice(s * 3, (s + n) * 3) }));
      let top = R.H + (R.lift || 0);
      for (const g of seg) for (let i = 1; i < g.o.length; i += 3) top = Math.max(top, g.o[i]);
      const w = R.x1 - R.x0, d = R.z1 - R.z0;
      // 血量（步槍一發＝1）：中型樓約 9～10 發，150 m 高樓約 27 發
      const hpMax = Math.min(30, Math.max(4, 3 + 0.16 * R.H + 0.06 * (Math.sqrt(w * d) - 35)));
      const cx = (R.x0 + R.x1) / 2, cz = (R.z0 + R.z1) / 2, gy = this.height(cx, cz);
      const hM = Math.min(8, Math.max(4, 3 + 0.05 * R.H));
      const b = {
        x0: R.x0, x1: R.x1, z0: R.z0, z1: R.z1, cx, cz, w, d, H: R.H, top, gy, hM,
        box: R.box, top0: R.box.top, seg, burn: { a: ba, s: R.f0, o: ba.array.slice(R.f0, R.f1), look: R.look, seat: R.look && R.fB.geo.attributes.seat, lift: R.lift || 0 }, lamp: R.lamp,
        vent: R.vent && { ...R.vent, y: R.vent.y + (R.lift || 0) },
        rh: [gy + 1.4, gy + 2.8, gy + Math.min(4.2, hM * 0.85)],
        hp: hpMax, hpMax, st: 0, t: 0, u: 0, shk: 0, bl: 0, wn: [], dirty: false, anim: false, groanT: 0, slot: -1,
      };
      if(R.town){
        b.top=top-gy;b.box.top=b.top0=top;b.hM=Math.min(2.8,1.04+.13*b.top);
        b.rh=[gy+.68,gy+1.18,gy+b.hM*.85];
      }
      if(R.alley){
        b.alley=R.alley;b.alley.normals=R.rB.geo.attributes.normal;
        b.alley.uv=R.fB.geo.attributes.uv;b.alley.wallNormals=R.fB.geo.attributes.normal;
        b.hM=1.25+.13*b.alley.floors.length;
        b.rh=[gy+.68,gy+1.12,gy+b.hM];
        b.top=top-gy;b.box.top=b.top0=top;
        b.hp=b.hpMax=7+1.4*R.alley.floors.length;
      }
      if (R.lift) b.top = top - gy;
      R.box.bld = b;
      // 瓦礫台階（第一次倒塌才加進格網；重設後 top＜0 停用）：外圈沿用原碰撞盒，往內兩層，每層高 1.4 m 以內，機體走得上去
      b.tr = [0.18, 0.34].map((f) => ({ x0: R.x0 + w * f, x1: R.x1 - w * f, z0: R.z0 + d * f, z1: R.z1 - d * f, top: -1e4, bld: b }));
      this.blds.push(b);
    }
  }

  // main.js 接上特效／音效／座艙／HUD
  hook(h) { this.hooks = h; }

  // pos 附近 pad 公尺內、還立著的建築
  bldAt(p, pad = 1.5) {
    let best = null, bd = pad;
    for (const bx of this.nearBoxes(p.x, p.z, pad + 1, this._tmpD || (this._tmpD = []))) {
      const b = bx.bld;
      if (!b || b.st !== 0 || bx !== b.box) continue;
      const dx = Math.max(b.x0 - p.x, 0, p.x - b.x1), dz = Math.max(b.z0 - p.z, 0, p.z - b.z1), dy = Math.max(b.gy - p.y, 0, p.y - bx.top);
      const dd = Math.hypot(dx, dy, dz);
      if (dd <= bd) { bd = dd; best = b; }
    }
    return best;
  }
  // 單發命中（步槍、光劍）：dmg 以「步槍一發」為單位
  hitBuilding(p, dmg, n) {
    const b = this.bldAt(p, 1.5);
    if (b) this._dmg(b, dmg, p, n, dmg >= 2);
    return b;
  }
  // 爆炸：半徑 r 內的建築依距離扣血（貼牆爆炸＝全額）
  blast(p, r, dmg) {
    const n = this._nv, q = this._cv;
    for (const bx of this.nearBoxes(p.x, p.z, r + 1, this._tmpD || (this._tmpD = []))) {
      const b = bx.bld;
      if (!b || b.st !== 0 || bx !== b.box) continue;
      const qx = Math.min(b.x1, Math.max(b.x0, p.x)), qy = Math.min(bx.top, Math.max(b.gy, p.y)), qz = Math.min(b.z1, Math.max(b.z0, p.z));
      const d = Math.hypot(p.x - qx, p.y - qy, p.z - qz);
      if (d >= r) continue;
      q.set(qx, qy, qz);
      if (d > 0.01) n.set(p.x - qx, p.y - qy, p.z - qz).divideScalar(d);
      else { // 爆心貼在表面上：取最近的牆面
        const l = p.x - b.x0, rr = b.x1 - p.x, f = p.z - b.z0, bk = b.z1 - p.z, m = Math.min(l, rr, f, bk);
        n.set(0, 0, 0);
        if (m === l) n.x = -1; else if (m === rr) n.x = 1; else if (m === f) n.z = -1; else n.z = 1;
      }
      this._dmg(b, dmg * (1 - d / r), q, n, true);
    }
  }

  _dmg(b, dmg, p, n, big) {
    if (dmg <= 0.02 || b.st !== 0) return;
    const H = this.hooks || {};
    const f0 = b.hp / b.hpMax;
    b.hp -= dmg; b.dirty = true;
    const f = Math.max(0, b.hp / b.hpMax);
    // 整棟晃一下：越殘越晃
    b.shk = Math.min(1.4, b.shk + (0.08 + 0.2 * Math.min(dmg, 3)) * (0.5 + 1.8 * (1 - f)));
    this._anim(b);
    if (p) {
      if(b.alley)chipAlleyFace(b,p,n,dmg);
      // 牆面剝落：碎塊往下掉＋粉塵
      if (H.fx && H.fx.crumble) H.fx.crumble(p, n, Math.min(3, dmg)*(b.alley?.43:1));
      if (dmg >= 0.7 || Math.random() < 0.3) this._chunk(p, n, b.alley ? 1 : dmg >= 0.7 ? 2 + ((Math.random() * 2) | 0) : 1, (b.alley ? .36 : .7) + .35 * Math.min(2, dmg));
      // 傷口：之後冒煙、起火的位置（每棟最多 3 個）
      if (b.wn.length < 3 && (big || !b.wn.length || Math.random() < 0.15)) {
        const up = n && n.y > 0.7;
        b.wn.push({ x: p.x + (n ? n.x : 0) * 1.5, y: Math.min(b.top0 - 2, Math.max(b.gy + 4, p.y)) + (up ? 1 : 0), z: p.z + (n ? n.z : 0) * 1.5, nx: up || !n ? 0 : n.x, nz: up || !n ? 0 : n.z, s: null });
      }
    }
    // 燒焦：窗戶熄燈、牆面燻黑；剩四分之一以下窗內起火
    const bl = f > 0.25 ? 0.7 * (1 - f) : 0.85 + 0.6 * (0.25 - f);
    if (!b.alley && bl - b.bl > 0.05) this._burn(b, Math.min(1, bl));
    if (!b.alley && f0 > 0.5 && f <= 0.5 && f > 0) this._smkOn(b, 1);
    if (f0 > 0.25 && f <= 0.25 && f > 0) {
      if(!b.alley)this._smkOn(b, 2);
      this.bLow.push(b); b.groanT = 2.5 + Math.random() * 3;
      if (H.audio && H.audio.groan) H.audio.groan(this._pv.set(b.cx, b.gy + Math.min(b.top * 0.6, 60), b.cz), 1);
    }
    if (b.hp <= 0) this._fall(b);
  }

  _anim(b) { if (!b.anim) { b.anim = true; this.bAnim.push(b); } }

  _burn(b, bl) {
    b.bl = bl; b.dirty = true;
    const B = b.burn, A = B.a.array, O = B.o;
    for (let i = 0; i < O.length; i++) A[B.s + i] = Math.max(O[i], bl);
    B.a.addUpdateRange(B.s, O.length); B.a.needsUpdate = true;
    // 起火點：開場沒在燒的樓，第一次被打到起火時移到中彈的地方；復原時放回去
    const Q = B.seat; if (!Q) return;
    if (!B.home) { const i = B.s * 3; B.home = [Q.array[i], Q.array[i + 1], Q.array[i + 2]]; }
    const to = bl ? B.home[2] || B.lit || !b.wn[0] ? null : woundSeat(b, b.wn[0], B.look.F, B.look.uo, 0, b.wn[0].y - B.lift) : B.lit && B.home;
    if (!to) return;
    B.lit = !!bl; for (let i = 0; i < O.length; i++) Q.setXYZ(B.s + i, to[0], to[1], to[2]);
    Q.addUpdateRange(B.s * 3, O.length * 3); Q.needsUpdate = true;
  }

  // 頂點擺位：繞底部中心、水平軸 (ax,0,az) 傾斜 th，再往下 dy、水平抖動 (jx,jz)
  _pose(b, dy, th, jx, jz) {
    const c = Math.cos(th), s = Math.sin(th), kx = b.ax || 0, kz = b.az || 0, cx = b.cx, cz = b.cz, gy = b.gy;
    for (const g of b.seg) {
      const A = g.a.array, O = g.o, o3 = g.s * 3;
      for (let i = 0; i < O.length; i += 3) {
        const vx = O[i] - cx, vy = O[i + 1] - gy, vz = O[i + 2] - cz;
        const m = (kx * vx + kz * vz) * (1 - c);
        A[o3 + i] = cx + vx * c - kz * vy * s + kx * m + jx;
        A[o3 + i + 1] = gy + vy * c + (kz * vx - kx * vz) * s + dy;
        A[o3 + i + 2] = cz + vz * c + kx * vy * s + kz * m + jz;
      }
      g.a.addUpdateRange(o3, O.length); g.a.needsUpdate = true;
    }
    b.dirty = true;
  }

  // 開始倒塌：先抖、微傾，再加速往下沉進自己的塵雲裡
  _fall(b) {
    const H = this.hooks || {};
    this.districtLight?.invalidate();
    b.st = 1; b.t = 0; b.u = 0; b.hp = 0;
    b.dur = b.alley ? .35+b.alley.floors.length*.075+Math.sqrt(b.H/12) : 2.4+b.top/70;
    const a = Math.random() * Math.PI * 2;
    b.ax = Math.cos(a); b.az = Math.sin(a); b.tilt = (0.05 + Math.random() * 0.09) * (Math.random() < 0.5 ? -1 : 1); b.ph = Math.random() * 10;
    b.ckAcc = 0;
    this._anim(b);
    this.nFall++;
    // 傷口煙改由倒塌塵雲接手
    this.smk = this.smk.filter((s) => s.b !== b); this.smkT = 0;
    const li = this.bLow.indexOf(b); if (li >= 0) this.bLow.splice(li, 1);
    if (b.lamp >= 0 && this.beacon) { this.beacon.setMatrixAt(b.lamp, this._m4.makeScale(0, 0, 0)); this.beacon.instanceMatrix.needsUpdate = true; }
    // 瓦礫丘佔一格（滿了就回收最舊的）
    let k = this.mSlots.indexOf(null);
    if (k < 0) { k = this.mNext; this.mNext = (this.mNext + 1) % this.mSlots.length; const o = this.mSlots[k]; if (o) o.slot = -1; }
    this.mSlots[k] = b; b.slot = k;
    this._mound(b, 0);
    const size = Math.min(3, Math.max(0.6, b.top / 55));
    const F = b.alley ? null : this._snap(b);
    const P = this._pv.set(b.cx, b.gy + Math.min(b.top * 0.35, 40), b.cz);
    if (!b.alley && H.fx && H.fx.collapse) H.fx.collapse(b, 0, 0, 0, this.nFall);
    if (H.audio && H.audio.collapse) H.audio.collapse(P, size, b.dur);
    const vp = this.viewP;
    if (vp) {
      const dist = Math.hypot(vp.x - b.cx, vp.z - b.cz);
      const near = Math.max(0, 1 - dist / (250 + b.top * 1.5));
      if (near > 0 && H.cockpit) H.cockpit.kick('land', 0.5 * near);
      if (dist < 350 + b.top && H.note) H.note(b.alley?'街屋局部倒塌':'STRUCTURE COLLAPSE', 'am');
    }
  }

  // 斷裂倒塌（fracture.mjs）：挑方向、切成塊，原本那段頂點藏到地下。切不了的樓回傳 null，照舊往下沉
  _snap(b) {
    const F = (this.fracture ||= new Fracture(this)).begin(b, this._fallDir(b));
    if (!F) return null;
    for (const g of b.seg) {
      const A = g.a.array, o3 = g.s * 3, n = g.o.length;
      for (let i = 0; i < n; i += 3) { A[o3 + i] = b.cx; A[o3 + i + 1] = b.gy - 40; A[o3 + i + 2] = b.cz; }
      g.a.addUpdateRange(o3, n); g.a.needsUpdate = true;
    }
    b.dur = F.topple ? 2.2 + 1.5 / Math.sqrt(F.k) + F.L / 90 : 1.6 + b.top / 40;
    return F;
  }
  // 往哪邊倒：有敵人就往敵人倒，其次是中彈那一面、街道寬的那一邊；盡量不往玩家身上倒
  _fallDir(b) {
    const w = b.wn[0], vp = this.viewP, L = b.top * .7;
    let best = null, bs = -1e9;
    for (const [x, z] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const half = x ? b.w / 2 : b.d / 2, wide = (x ? b.d : b.w) / 2;
      let s = w ? (w.nx * x + w.nz * z) * 1.2 : 0, open = L;
      for (let r = 6; r < L; r += 8) if (this.nearBoxes(b.cx + x * (half + r), b.cz + z * (half + r), 3, this._tmpD || (this._tmpD = [])).some((q) => q !== b.box && q.top > b.gy + 6)) { open = r; break; }
      s += open / L * 1.5 + (this.hooks?.prey?.(b, x, z, half, wide, L) || 0);
      if (vp) { const a = (vp.x - b.cx) * x + (vp.z - b.cz) * z, c = Math.abs((vp.x - b.cx) * z - (vp.z - b.cz) * x); if (a > 0 && a < half + L + 8 && c < wide + 8) s -= 2.5; }
      if (s > bs) { bs = s; best = { x, z }; }
    }
    return best;
  }
  // 斷裂過程的特效：裂縫噴灰、上半截掃過的粉塵、落地的塵浪、壓到的敵人
  _snapFx() {
    const H = this.hooks || {}, p = new THREE.Vector3(), n = new THREE.Vector3();
    const near = (x, z, r) => this.viewP ? Math.max(0, 1 - Math.hypot(this.viewP.x - x, this.viewP.z - z) / r) : 0;
    const wave = (x, z, w, d, top, y) => { const o = { x0: x - w / 2, x1: x + w / 2, z0: z - d / 2, z1: z + d / 2, w, d, top, gy: y, u: 1 }; H.fx?.collapse?.(o, 2, 1, 0, this.nFall); };
    return {
      lean: (F, dt) => {
        const b = F.b; F.acc = (F.acc || 0) + dt * 26;
        const s = near(b.cx, b.cz, 260 + b.top); if (s > 0 && H.cockpit) H.cockpit.vib = Math.max(H.cockpit.vib || 0, s * .45);
        while (F.acc > 1) {
          F.acc--;
          const side = Math.random() * 2 - 1, x = F.pivot.x + F.dir.z * side * F.wide / 2 - F.dir.x * Math.random() * F.depth, z = F.pivot.z + F.dir.x * side * F.wide / 2 - F.dir.z * Math.random() * F.depth;
          p.set(x, F.pivot.y, z); n.set(F.dir.x + (Math.random() - .5), .2, F.dir.z + (Math.random() - .5)).normalize();
          H.fx?.crumble?.(p, n, 3); if (Math.random() < .5) this._chunk(p, n, 1, 1 + Math.random() * 1.4);
        }
      },
      crack: (F, c) => { p.copy(c.root.position); n.set(c.v.x, 0, c.v.z).normalize(); H.fx?.crumble?.(p, n, 3); this._chunk(p, n, 3, 1.8); },
      bump: (F, T) => {
        p.copy(T.p); n.set(-F.dir.x, .3, -F.dir.z).normalize();
        H.fx?.crumble?.(p, n, 3); this._chunk(p, n, 6, 2.2);
        H.audio?.explosion?.(p, 2);
        const s = near(p.x, p.z, 320); if (s > 0) H.cockpit?.kick('land', s);
        // 骨牌：撞上的那棟也受重傷，撐不住就跟著倒
        const q = T.bld, deep = (F.b.domino || 0) + 1;
        if (q && deep <= FRACTURE.chain) { q.domino = deep; q.wn.unshift({ x: p.x, y: p.y, z: p.z, nx: -F.dir.x, nz: -F.dir.z, s: null }); if (q.wn.length > 3) q.wn.pop(); this._dmg(q, Math.max(9, q.hpMax * .7), p.clone(), n.clone(), true); }
      },
      land: (F, c, y, v) => {
        const P = c.root.position, wide = Math.max(8, c.half[0] * 1.6), deep = Math.max(8, c.half[2] * 1.6), b = F.b;
        if (c.base) return;
        wave(P.x, P.z, wide, deep, 40 + v * 2, y);
        p.set(P.x, y + 1, P.z); this._chunk(p, null, 7, 2.4); H.audio?.explosion?.(p, clampLand(v)); H.audio?.debris?.(p);
        const s = near(P.x, P.z, 300); if (s > 0) H.cockpit?.kick('land', s * 1.2);
        if (F.topple && !F.crushed) { F.crushed = true; H.crush?.(this.fracture.strip(F), b); }
      },
      rest: (F, c, y) => { if (Math.random() < .5) this.smk.push({ x: c.root.position.x, y: y + 2, z: c.root.position.z, nx: 0, nz: 0, lv: 3, r: .9, acc: 0, accF: 0, t: 0, dur: 9 + Math.random() * 5, b: F.b, fire: false }); },
    };
  }

  _fallStep(b, dt) {
    const H = this.hooks || {};
    b.t += dt;
    if (b.frac) {
      // 碎塊由 fracture.mjs 推進；這裡只管屋頂碰撞、瓦礫丘與什麼時候算倒完
      const u = b.u = Math.min(1, b.t / b.dur), F = b.frac, cut = F.topple ? b.top - F.hF : 0;
      b.box.top = Math.max(b.rh[0], b.top0 - (F.topple ? cut * Math.min(1, F.th * 1.6) + F.hF * Math.max(0, (u - .72) / .28) : b.top * u * u));
      this._mound(b, u);
      if (!F.topple && H.fx?.collapse) H.fx.collapse(b, 1, u, dt, this.nFall);
      if (b.t >= b.dur) this._down(b);
      return;
    }
    if(b.alley){
      settleAlley(b,b.t);
      b.u=Math.min(1,b.t/b.dur);this._mound(b,b.u);
      const floors=b.alley.floors;
      for(let i=0;i<floors.length;i++){
        const at=.14+i*.075+Math.sqrt((floors[i].top-1.05-i*.43)/12);
        if(b.t-dt>=at||b.t<at)continue;
        const p=this._pv.set(b.cx,b.gy+1+i*.43,b.cz+(i%2?1:-1)*b.d*.46);
        this._chunk(p,null,2,.75);
        if(i===0||i===floors.length-1)H.fx?.dust?.(p,.55);
        if(i===floors.length-1)H.audio?.debris?.(p);
      }
      if(b.t>=b.dur)this._down(b);
      return;
    }
    const T0 = 0.55, t = b.t;
    let dy, th, a;
    if (t < T0) { const u = t / T0; dy = -0.5 * u * u; th = b.tilt * 0.05 * u; a = 0.12 + 0.4 * u; }
    else {
      const u = b.u = Math.min(1, (t - T0) / (b.dur - T0));
      dy = -0.5 - (b.top + 8) * u * u;                 // 越掉越快
      th = b.tilt * (0.05 + 0.95 * Math.pow(u, 1.3));
      a = 0.45 * (1 - u) + 0.08;
    }
    this._pose(b, dy, th, a * Math.sin(t * 43 + b.ph), a * Math.sin(t * 39 + b.ph * 2));
    // 屋頂跟著往下：站在上面的機體一起掉
    b.box.top = Math.max(b.rh[0], b.top0 + dy);
    this._mound(b, t < T0 ? 0 : b.u);
    if (H.fx && H.fx.collapse) H.fx.collapse(b, 1, t < T0 ? 0 : b.u, dt, this.nFall);
    // 外牆崩落的大塊碎塊（同時倒很多棟就少丟一點）
    if (t > T0 * 0.6) {
      b.ckAcc += dt * 14 / Math.max(1, this.nFall * 0.7);
      const roof = b.gy + Math.max(3, b.top + dy);
      while (b.ckAcc >= 1) {
        b.ckAcc -= 1;
        const side = (Math.random() * 4) | 0, v = Math.random();
        const n = this._nv.set(side === 0 ? -1 : side === 1 ? 1 : 0, 0, side === 2 ? -1 : side === 3 ? 1 : 0);
        const x = side === 0 ? b.x0 : side === 1 ? b.x1 : b.x0 + (b.x1 - b.x0) * v;
        const z = side === 2 ? b.z0 : side === 3 ? b.z1 : b.z0 + (b.z1 - b.z0) * v;
        this._chunk(this._cv.set(x, roof - Math.random() * Math.min(20, b.top * 0.3), z), n, 1, 1.2 + Math.random() * 1.6);
      }
    }
    // 座艙隆隆震
    const vp = this.viewP;
    if (vp && H.cockpit) {
      const near = Math.max(0, 1 - Math.hypot(vp.x - b.cx, vp.z - b.cz) / (220 + b.top * 1.5));
      if (near > 0) H.cockpit.vib = Math.max(H.cockpit.vib || 0, near * (0.35 + 0.5 * b.u));
    }
    if (t >= b.dur) this._down(b);
  }

  // 倒完：頂點收成一點埋進地下、碰撞改成瓦礫台階、留下瓦礫丘與餘煙
  _down(b) {
    const H = this.hooks || {};
    b.st = 2; this.nFall = Math.max(0, this.nFall - 1);
    if (!b.frac) for (const g of b.seg) {
      const A = g.a.array, o3 = g.s * 3, n = g.o.length;
      for (let i = 0; i < n; i += 3) { A[o3 + i] = b.cx; A[o3 + i + 1] = b.gy - 40; A[o3 + i + 2] = b.cz; }
      g.a.addUpdateRange(o3, n); g.a.needsUpdate = true;
    }
    if (!b.trIn) { b.trIn = true; for (const c of b.tr) this.addCollider(c); }
    b.box.top = b.rh[0]; b.tr[0].top = b.rh[1]; b.tr[1].top = b.rh[2];
    this._mound(b, 1);
    this._pileRocks(b);
    if(b.alley){settleAlley(b,b.dur,true);return;}
    // 瓦礫堆餘煙：1～2 處，十幾秒就散
    const nS = b.top > 60 ? 2 : 1;
    for (let k = 0; k < nS; k++) {
      const x = b.x0 + b.w * (0.25 + 0.5 * Math.random()), z = b.z0 + b.d * (0.25 + 0.5 * Math.random());
      this.smk.push({ x, y: b.gy + b.hM * 0.6, z, nx: 0, nz: 0, lv: 3, r: Math.min(1.8, 0.6 + Math.sqrt(b.w * b.d) / 60), acc: 0, accF: 0, t: 0, dur: 14 + Math.random() * 6, b, fire: Math.random() < 0.45 });
    }
    this.smkT = 0;
    if (H.fx && H.fx.collapse) H.fx.collapse(b, 2, 1, 0, this.nFall);
    const vp = this.viewP;
    if (vp && H.cockpit) {
      const near = Math.max(0, 1 - Math.hypot(vp.x - b.cx, vp.z - b.cz) / (220 + b.top * 1.5));
      if (near > 0) H.cockpit.kick('land', 0.9 * near);
    }
  }

  // 瓦礫丘：隨倒塌進度長高（被塵雲蓋住）
  _mound(b, u) {
    if (b.slot < 0) return;
    const m = this.mound, k = b.slot;
    const e = u < 0.3 ? 0 : Math.min(1, (u - 0.3) / 0.7);
    const hy = b.hM * (e * e * (3 - 2 * e)) + 0.001;
    this._m4.compose(this._pv.set(b.cx, b.gy, b.cz), this._qq.identity(), this._sv.set(b.w * 0.62, hy, b.d * 0.62));
    m.setMatrixAt(k, this._m4);
    m.count = Math.max(m.count, k + 1); m.visible = true;
    m.instanceMatrix.needsUpdate = true;
  }
  // 丘上的大塊混凝土、樓板
  _pileRocks(b) {
    if (b.slot < 0) return;
    const P = this.pile, base = b.slot * 10, e = new THREE.Euler();
    for (let k = 0; k < 10; k++) {
      const a = Math.random() * Math.PI * 2, rho = Math.sqrt(Math.random()) * 0.85;
      const x = b.cx + Math.cos(a) * rho * b.w * 0.55, z = b.cz + Math.sin(a) * rho * b.d * 0.55;
      const hy = b.hM * Math.pow(Math.max(0, 1 - rho * rho / 1.1), 1.2);
      const slab = k < 3, s = (slab ? 4 + Math.random() * 4 : 1.5 + Math.random() * 2.5) * (b.alley ? .54 : 1);
      e.set((Math.random() - 0.5) * (slab ? 0.8 : 3), Math.random() * 6.28, (Math.random() - 0.5) * (slab ? 0.8 : 3));
      this._m4.compose(this._pv.set(x, b.gy + hy * 0.85, z), this._qq.setFromEuler(e), slab ? this._sv.set(s, 0.35, s * 0.6) : this._sv.set(s, s * 0.6, s * 0.8));
      P.setMatrixAt(base + k, this._m4);
    }
    P.count = Math.max(P.count, base + 10); P.visible = true;
    P.instanceMatrix.needsUpdate = true;
  }

  // 飛落碎塊（實體石塊，有陰影）
  _chunk(p, n, cnt, s) {
    for (let k = 0; k < cnt; k++) {
      const c = this.ck[this.ckI]; this.ckI = (this.ckI + 1) % this.ck.length;
      if (!c.live) this.ckN++;
      const nx = n ? n.x : 0, nz = n ? n.z : 0, out = 2 + Math.random() * 6;
      c.live = 1; c.rest = 0; c.t = 0; c.s = s * (0.55 + Math.random() * 0.6);
      c.x = p.x + nx * c.s; c.y = p.y; c.z = p.z + nz * c.s;
      c.vx = nx * out + (Math.random() - 0.5) * 5; c.vy = (n && n.y > 0.7 ? 6 : 0) + Math.random() * 4 - 1; c.vz = nz * out + (Math.random() - 0.5) * 5;
      c.q.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize();
      c.ax.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize(); c.av = 2 + Math.random() * 5;
    }
  }
  _updChunks(dt) {
    if (!this.ckN) return;
    const M = this.chunkM, H = this.hooks || {};
    let n = 0, hi = 0;
    this.ckSnd -= dt;
    for (let i = 0; i < this.ck.length; i++) {
      const c = this.ck[i];
      if (!c.live) { if (M.count > i) { M.setMatrixAt(i, this._m4.makeScale(0, 0, 0)); } continue; }
      c.t += dt;
      if (c.t > 9) { c.live = 0; this.ckN--; M.setMatrixAt(i, this._m4.makeScale(0, 0, 0)); continue; }
      if (!c.rest) {
        c.vy -= 26 * dt;
        c.x += c.vx * dt; c.y += c.vy * dt; c.z += c.vz * dt;
        c.q.premultiply(this._qq.setFromAxisAngle(c.ax, c.av * dt));
        const g = this.height(c.x, c.z) + c.s * 0.35;
        if (c.y < g) {
          c.y = g;
          if (c.vy < -9) {
            c.vy *= -0.28; c.vx *= 0.45; c.vz *= 0.45; c.av *= 0.5;
            if (c.s > 1.3 && Math.random() < 0.4 && H.fx && H.fx.dust) H.fx.dust(this._pv.set(c.x, g - c.s * 0.35, c.z), 0.45 + c.s * 0.15);
            if (this.ckSnd <= 0 && H.audio && H.audio.debris) { this.ckSnd = 0.18; H.audio.debris(this._pv.set(c.x, c.y, c.z)); }
          } else { c.rest = 1; c.vx = c.vy = c.vz = 0; }
        }
      }
      const sc = c.s * Math.min(1, (9 - c.t) / 1.2);
      this._m4.compose(this._pv.set(c.x, c.y, c.z), c.q, this._sv.set(sc, sc * 0.7, sc * 0.85));
      M.setMatrixAt(i, this._m4);
      n++; hi = i + 1;
    }
    M.count = hi;
    M.instanceMatrix.needsUpdate = true;
  }

  // 冒煙點：傷口（lv1 煙、lv2 火＋濃煙）、瓦礫堆（lv3）
  // 傷口只冒一陣子（灰煙 14 秒、起火 22 秒，最後幾秒慢慢變淡），不會整場一直冒
  _smkOn(b, lv) {
    if (!b.wn.length) b.wn.push({ x: b.cx + b.w * 0.5 + 1, y: b.gy + b.top * 0.6, z: b.cz, nx: 1, nz: 0, s: null });
    const dur = lv >= 2 ? 22 : 14;
    for (const w of b.wn) {
      if (w.s && w.s.t <= w.s.dur) { w.s.lv = Math.max(w.s.lv, lv); w.s.dur = Math.max(w.s.dur, w.s.t + dur); continue; }
      w.s = { x: w.x, y: w.y, z: w.z, nx: w.nx, nz: w.nz, lv, r: 1, acc: 0, accF: 0, t: 0, dur, b };
      this.smk.push(w.s);
    }
    this.smkT = 0;
  }
  _updSmoke(dt) {
    const L = this.smk, fx = this.hooks && this.hooks.fx;
    for (let k = L.length - 1; k >= 0; k--) { const s = L[k]; s.t += dt; if (s.t > s.dur) L.splice(k, 1); }
    // 每 0.4 秒挑最近的 4 個來冒煙（遠的省掉）
    this.smkT -= dt;
    if (this.smkT <= 0) {
      this.smkT = 0.4;
      const vp = this.viewP || { x: 0, z: 0 };
      for (const s of L) s.dd = (s.x - vp.x) ** 2 + (s.z - vp.z) ** 2;
      this.smkSel = L.filter((s) => s.dd < 900 * 900).sort((a, b) => a.dd - b.dd).slice(0, 4);
      // 開場就在燒的樓：最近三棟，塌了就停
      const V = []; for (const b of this.blds || []) if (b.vent && b.st === 0) { b.vent.dd = (b.vent.x - vp.x) ** 2 + (b.vent.z - vp.z) ** 2; if (b.vent.dd < 600 * 600) V.push(b.vent); }
      this.smkSel.push(...V.sort((a, b) => a.dd - b.dd).slice(0, 3));
    }
    if (fx && fx.bldSmoke) for (const s of this.smkSel) if (s.t <= s.dur) fx.bldSmoke(s, dt);
  }

  _updBlds(dt) {
    if (!this.blds) return;
    const L = this.bAnim;
    for (let k = L.length - 1; k >= 0; k--) {
      const b = L[k];
      if (b.st === 1) this._fallStep(b, dt);
      else if (b.st === 0) {
        b.t += dt; b.shk *= Math.exp(-dt * 5);
        if (b.shk < 0.01) { b.shk = 0; this._pose(b, 0, 0, 0, 0); b.anim = false; L.splice(k, 1); continue; }
        const a = b.shk * 0.3;
        this._pose(b, 0, 0, a * Math.sin(b.t * 41 + 1.3), a * Math.sin(b.t * 37));
      }
      if (b.st === 2) { b.anim = false; L.splice(k, 1); }
    }
    if (this.fracture) this.fracture.update(dt, this.snapFx ||= this._snapFx());
    // 快倒的樓：偶爾呻吟、抖一下、掉點東西
    const H = this.hooks || {};
    for (const b of this.bLow) {
      if (b.st !== 0) continue;
      b.groanT -= dt;
      if (b.groanT > 0) continue;
      b.groanT = 4 + Math.random() * 4;
      b.shk = Math.max(b.shk, 0.5); this._anim(b);
      const vp = this.viewP;
      if (vp && Math.hypot(vp.x - b.cx, vp.z - b.cz) > 600) continue;
      const P = this._pv.set(b.cx, b.gy + b.top * (0.4 + Math.random() * 0.4), b.cz);
      if (H.audio && H.audio.groan) H.audio.groan(P, 0.6);
      const side = Math.random() < 0.5, n = this._nv.set(side ? (Math.random() < 0.5 ? -1 : 1) : 0, 0, side ? 0 : (Math.random() < 0.5 ? -1 : 1));
      P.x += n.x * b.w * 0.5; P.z += n.z * b.d * 0.5;
      if (H.fx && H.fx.crumble) H.fx.crumble(P, n, 1.5);
      this._chunk(P, n, 2, 1.2);
    }
    this._updChunks(dt);
    this._updSmoke(dt);
  }

  // 每次開局：全部建築復原（位置、碰撞、血量、燈、瓦礫、煙）
  resetBuildings() {
    this.fracture?.reset();
    if (!this.blds) return;
    for (const b of this.blds) {
      if (!b.dirty) continue;
      this.districtLight?.invalidate();
      if(b.alley)resetAlleyFaces(b);
      for (const g of b.seg) { g.a.array.set(g.o, g.s * 3); g.a.addUpdateRange(g.s * 3, g.o.length); g.a.needsUpdate = true; }
      if (b.bl) this._burn(b, 0);
      if (b.lamp >= 0 && this.beacon && b.st !== 0) {
        const p = this.lampSites[b.lamp];
        this.beacon.setMatrixAt(b.lamp, this._m4.makeTranslation(p.x, p.y, p.z)); this.beacon.instanceMatrix.needsUpdate = true;
      }
      b.box.top = b.top0; b.tr[0].top = b.tr[1].top = -1e4;
      b.hp = b.hpMax; b.st = 0; b.t = 0; b.u = 0; b.shk = 0; b.bl = 0; b.wn.length = 0; b.anim = false; b.slot = -1; b.dirty = false; b.frac = null; b.domino = 0;
    }
    this.bAnim.length = 0; this.bLow.length = 0; this.nFall = 0;
    this.smk.length = 0; this.smkSel.length = 0;
    this.mSlots.fill(null); this.mNext = 0;
    for (const m of [this.mound, this.pile, this.chunkM]) m.count = 0;
    for (const c of this.ck) c.live = 0;
    this.ckN = 0;
  }

  buildProps() {
    const r = rng(77);
    const scene = this.scene;
    const dummy = new THREE.Object3D();
    const inRoad = (x, z) => {
      const B = CITY.block;
      const cx = Math.abs(x - B * Math.round(x / B)), cz = Math.abs(z - B * Math.round(z / B));
      return cx < CITY.road || cz < CITY.road;
    };
    const blocked = (x, z, pad = 1) => this.nearBoxes(x, z, pad + 2, []).some((b) => x > b.x0 - pad && x < b.x1 + pad && z > b.z0 - pad && z < b.z1 + pad);

    // 街道尺度參照：真正有厚度的路緣石，整座城市合成一個網格。
    const curb = new GeoBucket();
    for (const bl of this.blocks) {
      const x0 = bl.x - CITY.block / 2 + CITY.road, x1 = bl.x + CITY.block / 2 - CITY.road;
      const z0 = bl.z - CITY.block / 2 + CITY.road, z1 = bl.z + CITY.block / 2 - CITY.road, c = [0.62, 0.6, 0.55,0,8];
      for (const x of [x0, x1]) addBox(curb, x - 0.14, x + 0.14, 0, 0.16, z0, z1, c, 1.4);
      for (const z of [z0, z1]) addBox(curb, x0, x1, 0, 0.16, z - 0.14, z + 0.14, c, 1.4);
    }
    const curbMat=architecturalMaterial(this.A);curbMat.color.setHex(0xffffff);
    const curbMesh = new THREE.Mesh(curb.geometry(),curbMat);
    curbMesh.name = 'city-curbs'; curbMesh.receiveShadow = true; scene.add(curbMesh);

    // 神戶港塔與住宅神社放在既有公園用地，保留戰鬥道路和目標建築。
    const parks = this.blocks.filter(b => b.kind === 'park' && Math.hypot(b.x, b.z) > 200);
    const port = [...parks].sort((a, b) => Math.hypot(a.x + 180, a.z - 540) - Math.hypot(b.x + 180, b.z - 540))[0];
    const shrine = [...parks].filter(b => b !== port).sort((a, b) => Math.hypot(a.x + 300, a.z + 180) - Math.hypot(b.x + 300, b.z + 180))[0];
    const detail = new GeoBucket(), civic = new GeoBucket(), shops = new GeoBucket();
    const normal = (a,b,c) => new THREE.Vector3().subVectors(new THREE.Vector3(...b),new THREE.Vector3(...a)).cross(new THREE.Vector3().subVectors(new THREE.Vector3(...c),new THREE.Vector3(...a))).normalize().toArray();
    const streets = [];
    // 落在東西向大街上的那根（z 是 120 的倍數）挪 20 m 到路面外，不擋在車道正中
    for (const x of [-480, -360, -240, -120, 120, 240]) for (const z0 of [-420, -360, -300, -240, -180, -120, -60, 0, 60, 120]) { const z = z0 % CITY.block ? z0 : z0 + 20; if (!blocked(x + 16, z, .3)) streets.push([x + 16, z, -Math.PI / 2, 0, streets.length % 2 ? 7 : 6]); }
    const arcade = this.blocks.filter(b=>b.kind==='lot'&&b.x< -120&&b.z<360).sort((a,b)=>Math.hypot(a.x+300,a.z+180)-Math.hypot(b.x+300,b.z+180))[0];
    const sites = { tower: port ? [port.x, port.z, 1, 0] : null, maritime: port ? [port.x-75,780,.75,0] : null, waterfront: port ? [port.x-120,port.x+50,746,818] : null, shrine: shrine ? [shrine.x, shrine.z - 6, 1.4, 0] : null, streets,
      arcade: arcade ? [arcade.lx0+4,arcade.lx1-4,arcade.z,8,0] : null,
      shops: arcade ? [[arcade.lx0+4,arcade.lx1-4,arcade.z-4.15,1],[arcade.lx0+4,arcade.lx1-4,arcade.z+4.15,-1]] : [],
      crossings: [[-120,-97,0,28,0,false],[-240,143,0,28,0,false],[23,-240,Math.PI/2,28,0,false],[143,0,Math.PI/2,28,0,false]],
    };
    japaneseScenery({
      box: (...args) => addBox(detail, ...args, 4),
      face: (a,b,c,d,col) => { const n=normal(a,b,c),axes=Math.abs(n[1])>.5?[0,2]:Math.abs(n[0])>.5?[2,1]:[0,1]; detail.quad(a,b,c,d,n,[a,b,c,d].map(p=>[p[axes[0]]/2,p[axes[1]]/2]),col); },
      sign: (p,id,aspect) => civic.quad(...p,normal(...p),civicUV(id,id===2&&aspect>2),[.95,.95,.95]),
      shop: (p,id,reverse) => {const width=Math.hypot(...p[1].map((v,i)=>v-p[0][i])),height=Math.hypot(...p[2].map((v,i)=>v-p[1][i])),uv=shopUV(id,width/height>2);if(reverse){uv.reverse();const sum=uv[0][0]+uv[1][0];for(const p of uv)p[0]=sum-p[0];}shops.quad(...p,normal(...p),uv,[.95,.95,.95]);},
      solid: b => this.addCollider({x0:b.x0,x1:b.x1,z0:b.z0,z1:b.z1,top:b.y1}),
    }, sites);
    const streetDetails={face:(a,b,c,d,col)=>{
      const n=normal(a,b,c),axes=Math.abs(n[1])>.5?[0,2]:Math.abs(n[0])>.5?[2,1]:[0,1];
      detail.quad(a,b,c,d,n,[a,b,c,d].map(p=>[p[axes[0]]/2,p[axes[1]]/2]),col);
    }};
    if (this.kitanoEnabled) {
      const signs = new GeoBucket(), lawns = new GeoBucket(), heritage = new GeoBucket(), ground = Math.max(.04,this.terrain.height(KITANO_MAIN.x,KITANO_MAIN.z));
      this.kitanoSolid = new Solid();
      this.kitano = kitanoScenery({
        face:(a,b,c,d,col)=>{
          const bucket=col[4]===9?lawns:col[4]===6?heritage:null;
          if(bucket)bucket.quad(a,b,c,d,normal(a,b,c),[a,b,c,d].map(p=>[p[0],p[2]]),col);
          else streetDetails.face(a,b,c,d,col);
        },
        sign: (pts,id) => signs.quad(...pts,normal(...pts),kitanoSignUV(id),[1,1,1]),
        solid: b => this.kitanoSolid.add({ mat:'concrete', ...b }),
        hill: b => (this.kitanoSolid.hills ||= []).push(b),
        floor: b => this.kitanoSolid.add({ ...b, mat:'concrete' }),
      }, { ...KITANO_MAIN, ground });
      // 西側の既存道路から坂の入口まで、段差のない短い連絡路。
      streetDetails.face([-800,ground+.04,-246],[-720,.04,-246],[-720,.04,-234],[-800,ground+.04,-234],[.54,.54,.49,0,8]);
      this.kitanoSolid.add({x0:-800,x1:-720,y0:.04,y1:ground+.04,z0:-246,z1:-234,ramp:{axis:'x',dir:-1},mat:'concrete'});
      const sign = new THREE.Mesh(signs.geometry(),kitanoSignMaterial());
      sign.name='kitano-wayfinding';sign.receiveShadow=true;scene.add(sign);
      const lawn = new THREE.Mesh(lawns.geometry(),kitanoGardenMaterial());
      lawn.name='kitano-gardens';lawn.receiveShadow=true;scene.add(lawn);
      const paint = new THREE.Mesh(heritage.geometry(),kitanoHeritageMaterial());
      paint.name='kitano-heritage-paint';paint.castShadow=true;paint.receiveShadow=true;scene.add(paint);
    }
    kobeStreetDetails(streetDetails,[[-120,-300,Math.PI/2,72,28,0,false],[-240,60,Math.PI/2,72,28,0,false],[180,120,0,72,28,0,false]]);
    const streetSites={frontages:[],bicycles:[],planters:[],utilities:[],service:[]};
    for(const [x,z,ry,kind]of [[-120,-180,0,'shopping'],[-240,60,0,'shopping'],[-360,-300,0,'residential'],[120,-60,0,'residential'],[240,180,0,'service'],[180,120,Math.PI/2,'service']]) {
      const nx=Math.cos(ry),nz=-Math.sin(ry),tx=Math.sin(ry),tz=Math.cos(ry);
      for(const side of [-1,1]) {
        const x0=x+side*CITY.walk*nx,z0=z+side*CITY.walk*nz,angle=ry-side*Math.PI/2;
        streetSites.frontages.push({x:x0,z:z0,ry:angle,length:72,depth:CITY.walk-CITY.road-.15,ground:.13,kind});
        const p={x:x0-side*.65*nx+27*tx,z:z0-side*.65*nz+27*tz,ry:angle,ground:.13};
        if(kind==='shopping'&&side===1)streetSites.bicycles.push({...p,count:2});
        else if(kind==='residential')streetSites.planters.push({...p,length:2.2});
        else if(kind==='service'&&side===-1)streetSites.utilities.push({...p,kind:'power'});
      }
    }
    if(port)streetSites.service.push({x:port.x-68,z:762,ry:0,length:24,width:2.3,ground:.13});
    this.streetDetails=kobeBlockStreets(streetDetails,streetSites);
    const autumnPoints=[],avenueTrees=[];
    for(const x of [-360,-240,-120,120,240])for(const z of [-330,-306,-282,-210,-186,-162,-90,-66,-42,150,174,198,270,294,318])for(const side of [-1,1]) {
      const tx=x+side*16.9;
      const batch=x===240||x===-360?avenueTrees:autumnPoints;
      if(!blocked(tx,z,2.4))batch.push([tx,z,.68+.10*Math.sin(z)]);
    }
    if(port)for(let x=port.x-105;x<port.x+50;x+=24)autumnPoints.push([x,774,.8]);
    if (this.kitano) autumnPoints.push(...this.kitano.treePoints);
    this.autumnStreet=buildAutumnTrees(scene,autumnPoints,(x,z)=>{
      const kb=this.kitano?.bounds;
      return kb&&x>=kb.x0&&x<=kb.x1&&z>=kb.z0&&z<=kb.z1?this.kitano.heightAt(x,z):this.height(x,z);
    });
    const sx=KOBE_CITY.station,sy=this.terrain.height(sx,KOBE_CITY.rail)+11.5;
    for(const x of [sx-109,sx+109])addBox(detail,x-.09,x+.09,sy+1.2,sy+1.35,KOBE_CITY.rail-9,KOBE_CITY.rail+9,[.22,.28,.28,0,2],4);
    for(const [a,b,c,d] of [[[sx-3,sy,KOBE_CITY.rail+9.05],[sx+3,sy,KOBE_CITY.rail+9.05],[sx+3,sy+1.2,KOBE_CITY.rail+9.05],[sx-3,sy+1.2,KOBE_CITY.rail+9.05]],
      [[sx-109.05,sy,KOBE_CITY.rail-3],[sx-109.05,sy,KOBE_CITY.rail+3],[sx-109.05,sy+1.2,KOBE_CITY.rail+3],[sx-109.05,sy+1.2,KOBE_CITY.rail-3]]]) {
      civic.quad(a,b,c,d,normal(a,b,c),civicUV(1),[.95,.95,.95]);
    }
    this.japanSites = sites;
    for (const [bucket,mat,name] of [[detail,architecturalMaterial(this.A),'kobe-landmarks'],[civic,civicMaterial(),'kobe-wayfinding'],[shops,this.citySignMaterial,'kobe-arcade-shops']]) {
      const mesh = new THREE.Mesh(bucket.geometry(), mat); mesh.name = name; mesh.castShadow = bucket === detail; mesh.receiveShadow = true; scene.add(mesh);
    }

    const seaMat = harborWater('z', 820);
    const seaGeo = new THREE.PlaneGeometry(10000,10000).rotateX(-Math.PI/2);
    const seaUV=seaGeo.attributes.uv; for(let i=0;i<seaUV.count;i++)seaUV.setXY(i,seaUV.getX(i)*800,seaUV.getY(i)*800);
    const sea=new THREE.Mesh(seaGeo,seaMat);sea.name='kobe-bay';sea.position.set(0,-1,5820);sea.receiveShadow=true;sea.userData.noAO=true;scene.add(sea);
    sea.onBeforeRender = () => { seaMat.userData.seaTime.value = performance.now() * .001; };
    // 海堤的厚度留在陸地側，合併沿岸混凝土，不增加碰撞長牆封住戰鬥路線。
    const seawall=new GeoBucket();addBox(seawall,-CITY.half,CITY.half,-2,.35,818.8,820,[.54,.57,.55,0,1],4);
    const wall=new THREE.Mesh(seawall.geometry(),architecturalMaterial(this.A));wall.name='kobe-seawall';wall.receiveShadow=true;scene.add(wall);

    // --- 路燈 ---
    const lamps = [];
    const B = CITY.block;
    const nearInter = (t) => Math.abs(t - B * Math.round(t / B)) < CITY.walk + 2;
    for (let k = -6; k <= 6; k++) for (let t = -CITY.half + 10; t <= CITY.half - 10; t += 45) {
      if (nearInter(t)) continue;
      for (const side of [-1, 1]) {
        const off = side * (CITY.road + 1.2);
        lamps.push([k * B + off, t, -side * Math.PI / 2]);
        lamps.push([t, k * B + off, side > 0 ? Math.PI : 0]);
      }
    }
    // 城外主幹道
    for (let t = CITY.half + 30; t < 2600; t += 60) for (const sg of [-1, 1]) for (const side of [-1, 1]) {
      const off = side * (CITY.road + 1.2);
      if (sg * t < 810) lamps.push([off, sg * t, -side * Math.PI / 2]);
      lamps.push([sg * t, off, side > 0 ? Math.PI : 0]);
    }
    const lampMat = new THREE.MeshStandardMaterial({ color: 0x2c2e31, roughness: 0.6, metalness: 0.6 });
    const lampMesh = new THREE.InstancedMesh(lampGeometry(), lampMat, lamps.length);
    const bulbGeo = new THREE.BoxGeometry(0.45, 0.08, 0.8).translate(0, 9.68, 2.2);
    const bulbMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(4.5, 2.4, 0.9) });
    const bulbMesh = new THREE.InstancedMesh(bulbGeo, bulbMat, lamps.length);
    lamps.forEach(([x, z, ry], i) => {
      const y = this.height(x, z);
      dummy.position.set(x, y, z); dummy.rotation.set(0, ry, 0); dummy.scale.setScalar(1); dummy.updateMatrix();
      lampMesh.setMatrixAt(i, dummy.matrix); bulbMesh.setMatrixAt(i, dummy.matrix);
      this.trample.push({ mesh: [lampMesh, bulbMesh], i, x, z, y, ry, r: 1.2, kind: 'lamp', down: 0 });
    });
    lampMesh.castShadow = true;
    scene.add(lampMesh, bulbMesh);

    // --- 車輛（棄置、部分燒毀） ---
    const cars = [];
    const palette = [[0.55, 0.56, 0.56], [0.05, 0.05, 0.055], [0.32, 0.05, 0.04], [0.07, 0.12, 0.22], [0.36, 0.37, 0.38], [0.62, 0.6, 0.56], [0.14, 0.17, 0.14], [0.45, 0.38, 0.28]];
    for (let k = -6; k <= 6; k++) for (let t = -CITY.half + 20; t < CITY.half - 20; t += 9 + r() * 25) {
      if (r() < 0.45 || Math.abs(t - B * Math.round(t / B)) < CITY.walk + 1) continue;
      const lane = [-10.3, -3.5, 3.5, 10.3][(r() * 4) | 0];
      const vert = r() < 0.5;
      const x = vert ? k * B + lane : t, z = vert ? t : k * B + lane;
      const ang = (vert ? Math.PI / 2 : 0) + (lane > 0 ? 0 : Math.PI) + (r() - 0.5) * (r() < 0.2 ? 1.6 : 0.15);
      const burnt = r() < 0.3;
      cars.push([x, z, ang, burnt ? [0.05 + r() * 0.04, 0.035 + r() * 0.02, 0.025] : palette[(r() * palette.length) | 0], burnt]);
    }
    const carMat = instancedCarMaterial(this.A.rubD, { finishAttribute: true });
    this.carMeshes = [];
    // 每種車型一個實例批次，輪胎、玻璃與車燈不隨烤漆一起染色。
    for (let variant = 0; variant < 3; variant++) {
      const group = cars.filter((car, i) => i % 3 === variant);
      if (!group.length) continue;
      const geometry = carGeometry(variant).clone();
      geometry.setAttribute('instanceFinish', new THREE.InstancedBufferAttribute(new Float32Array(group.map(c => c[4] ? 0 : 1)), 1));
      const carMesh = new THREE.InstancedMesh(geometry, carMat, group.length);
      group.forEach(([x, z, a, c, burnt], i) => {
        dummy.position.set(x, 0, z); dummy.rotation.set(0, a, 0); dummy.scale.setScalar(1); dummy.updateMatrix();
        carMesh.setMatrixAt(i, dummy.matrix);
        carMesh.setColorAt(i, new THREE.Color(c[0], c[1], c[2]));
        this.trample.push({ mesh: [carMesh], i, x, z, ry: a, r: 2.6, kind: 'car', variant, burnt, down: 0 });
      });
      carMesh.castShadow = true; carMesh.receiveShadow = true; carMesh.computeBoundingSphere();
      this.carMeshes.push(carMesh); scene.add(carMesh);
    }

    // --- 樹 ---
    const trees = [];
    for (const bl of this.blocks) {
      if (bl.kind !== 'park' && bl.kind !== 'plaza') {
        // 行道樹
        continue;
      }
      const n = bl.kind === 'park' ? 40 : 14;
      for (let k = 0; k < n; k++) {
        const x = THREE.MathUtils.lerp(bl.lx0, bl.lx1, r()), z = THREE.MathUtils.lerp(bl.lz0, bl.lz1, r());
        if (bl.kind === 'plaza' && Math.hypot(x - bl.x, z - bl.z) < 30) continue;
        if (sites.tower && Math.hypot(x-sites.tower[0],z-sites.tower[1]) < 18 || sites.shrine && Math.hypot(x-sites.shrine[0],z-sites.shrine[1]) < 12) continue;
        trees.push([x, z]);
      }
    }
    for (let k = 0; k < 900; k++) {
      const a = r() * Math.PI * 2, d = CITY.half + 60 + Math.pow(r(), 0.7) * 1400;
      const x = Math.cos(a) * d, z = Math.sin(a) * d;
      if (z > 810 || Math.abs(x) < 24 || Math.abs(z) < 24 || Math.max(Math.abs(x), Math.abs(z)) < CITY.half + 30) continue;
      if (fbm(x / 400, z / 400, 2, 3) < -0.05) continue; // 成片的林子
      trees.push([x, z]);
    }
    // 跨街區間隔種植，避開路口、路燈與建築外牆。
    const parkCount=trees.length;
    trees.push(...avenueTrees);
    for(let k=-6;k<=6;k+=2)for(let j=-6;j<6;j++)for(const side of [-1,1]){
      const t=j*B+39+side*6,edge=k*B+side*16.9;
      if(Math.abs((t+730)%45-22.5)>19)continue;
      if(!blocked(edge,t,2.4)&&!autumnPoints.some(([x,z])=>Math.abs(x-edge)<4&&Math.abs(z-t)<7))trees.push([edge,t]);
      if(!blocked(t,edge,2.4))trees.push([t,edge]);
    }
    this.prepareFoliage();
    // 同一條路種同一種樹；公園與郊外混種
    const foliage=streetTreeMaterials();this.cityTreeDepth=foliage.depth;
    const kinds=trees.map(([x,z],i)=>i<parkCount?[0,2,3,1][Math.floor(Math.abs(Math.sin(x*12.9+z*78.2)*43758.5)%1*3.4)]:(Math.abs(x/B-Math.round(x/B))<.2?Math.round(x/B):Math.round(z/B)+1)%2?0:1),slot=kinds.map((k,i)=>kinds.slice(0,i).filter(q=>q===k).length);
    this.cityTreeMeshes=[0,1,2,3].map((variant)=>{
      const m=new THREE.InstancedMesh(streetTreeGeometry(variant,!this.kitanoEnabled),foliage.material,Math.max(1,kinds.filter(k=>k===variant).length));
      m.castShadow=m.receiveShadow=true;m.customDepthMaterial=this.cityTreeDepth;m.userData.noAO=true;m.visible=!!this.fieldFoliageReady;scene.add(m);return m;
    });
    trees.forEach(([x, z, streetScale], i) => {
      const treeMesh=this.cityTreeMeshes[kinds[i]],index=slot[i];
      const sample=i<parkCount?r:()=>.5+.48*Math.sin(x*.76+z*2.51);
      const s = streetScale??(i<parkCount ? .7+sample()*.65 : .83+sample()*.26), ry = sample() * 6.28;
      dummy.position.set(x, this.height(x, z) - 0.2, z); dummy.rotation.set(0, ry, 0); dummy.scale.set(s, s * (0.8 + sample() * 0.5), s); dummy.updateMatrix();
      treeMesh.setMatrixAt(index, dummy.matrix);
      const v = 0.75 + sample() * 0.4;
      const shade=.9+sample()*.2;
      treeMesh.setColorAt(index, autumnTreeTint(x,z).multiplyScalar(v*shade));
      this.trample.push({ mesh: [treeMesh], i:index, x, z, ry, r: 1.5, kind: 'tree', down: 0, s, y: this.height(x, z) - 0.2, sy: dummy.scale.y });
    });

    // --- 瓦礫堆 ---
    const rs = this.rubbleSites || [];
    const rubGeo = new THREE.DodecahedronGeometry(1, 0);
    const rubMat = new THREE.MeshStandardMaterial({ map: this.A.rubD, normalMap: this.A.rubN, roughness: 0.95, color: 0x8a8580 });
    const rubMesh = new THREE.InstancedMesh(rubGeo, rubMat, rs.length * 3);
    let ri = 0;
    for (const [x, z, s] of rs) for (let k = 0; k < 3; k++) {
      dummy.position.set(x + (r() - 0.5) * s, s * 0.15, z + (r() - 0.5) * s);
      dummy.rotation.set(r() * 3, r() * 3, r() * 3);
      dummy.scale.set(s * (0.6 + r() * 0.6), s * (0.25 + r() * 0.3), s * (0.6 + r() * 0.6));
      dummy.updateMatrix(); rubMesh.setMatrixAt(ri++, dummy.matrix);
    }
    rubMesh.castShadow = rubMesh.receiveShadow = true;
    scene.add(rubMesh);

    // --- 高壓電塔與電線 ---
    const pylGeo = pylonGeometry();
    const pylMat = new THREE.MeshStandardMaterial({ color: 0x55585c, roughness: 0.55, metalness: 0.7 });
    const pyl = [];
    for (let k = 0; k < 14; k++) {
      const x = -1500 + k * 230, z = -980 + Math.sin(k * 0.7) * 40;
      pyl.push(new THREE.Vector3(x, this.height(x, z), z));
    }
    for (let k = 0; k < 10; k++) {
      const z = -1400 + k * 260, x = 1000 + Math.cos(k * 0.5) * 50;
      pyl.push(new THREE.Vector3(x, this.height(x, z), z));
    }
    const pylMesh = new THREE.InstancedMesh(pylGeo, pylMat, pyl.length);
    pyl.forEach((p, i) => {
      dummy.position.copy(p); dummy.rotation.set(0, i < 14 ? 0 : Math.PI / 2, 0); dummy.scale.setScalar(1); dummy.updateMatrix();
      pylMesh.setMatrixAt(i, dummy.matrix);
    });
    pylMesh.castShadow = true;
    scene.add(pylMesh);
    const wirePts = [];
    const addWires = (A, B, rot) => {
      for (const [dx, y] of [[-9, 30], [9, 30], [-6.6, 38], [6.6, 38], [-4.2, 44], [4.2, 44]]) {
        const a = A.clone().add(rot ? new THREE.Vector3(0, y, dx) : new THREE.Vector3(dx, y, 0));
        const b = B.clone().add(rot ? new THREE.Vector3(0, y, dx) : new THREE.Vector3(dx, y, 0));
        let prev = a;
        for (let s = 1; s <= 16; s++) {
          const t = s / 16;
          const p = a.clone().lerp(b, t); p.y -= Math.sin(t * Math.PI) * 9;
          wirePts.push(prev.x, prev.y, prev.z, p.x, p.y, p.z); prev = p;
        }
      }
    };
    for (let k = 0; k < 13; k++) addWires(pyl[k], pyl[k + 1], false);
    for (let k = 14; k < pyl.length - 1; k++) addWires(pyl[k], pyl[k + 1], true);
    const wg = new THREE.BufferGeometry(); wg.setAttribute('position', new THREE.Float32BufferAttribute(wirePts, 3));
    scene.add(new THREE.LineSegments(wg, new THREE.LineBasicMaterial({ color: 0x14171b, transparent: true, opacity: 0.34, fog: false, depthWrite: false })));

    // 大樓屋頂航空障礙燈
    if (this.lampSites.length) {
      const g = new THREE.SphereGeometry(0.6, 8, 6);
      const m = new THREE.InstancedMesh(g, new THREE.MeshBasicMaterial({ color: new THREE.Color(9, 0.6, 0.4) }), this.lampSites.length);
      this.lampSites.forEach((p, i) => { dummy.position.copy(p); dummy.rotation.set(0, 0, 0); dummy.scale.setScalar(1); dummy.updateMatrix(); m.setMatrixAt(i, dummy.matrix); });
      scene.add(m);
      this.beacon = m;
    }

    // 踩踏格
    this._indexTrample();
    this.dummy = dummy;
    this.falling = [];
  }

  _indexTrample() {
    // 街道上的樹、車、燈桿只送鏡頭附近的（instance-crowd.mjs）
    for (const m of new Set(this.trample.map((o) => o.mesh[0]))) {
      if (m.userData.crowd || m.userData.level || m.userData.fieldTree || m.count < 40) continue;
      const kind = this.trample.find((o) => o.mesh[0] === m).kind; this.addCrowd(m, kind === 'tree' ? { near: 160, far: m.geometry.userData.far?.() } : { near: kind === 'car' ? 420 : 620 });
    }
    this.tgrid = new Map();
    this.trample.forEach((o) => {
      const k = Math.floor(o.x / 20) * 10007 + Math.floor(o.z / 20);
      if (!this.tgrid.has(k)) this.tgrid.set(k, []);
      this.tgrid.get(k).push(o);
    });
  }

  // 機體腳步 / 衝刺碰到街道物件 → 壓扁或推倒
  stomp(x, z, radius, dirX = 0, dirZ = 0, onHit = null) {
    for (let gx = Math.floor((x - radius) / 20); gx <= Math.floor((x + radius) / 20); gx++)
      for (let gz = Math.floor((z - radius) / 20); gz <= Math.floor((z + radius) / 20); gz++) {
        const l = this.tgrid.get(gx * 10007 + gz);
        if (!l) continue;
        for (const o of l) {
          if (o.down) continue;
          if (Math.hypot(o.x - x, o.z - z) > radius + o.r) continue;
          o.down = 1;
          if (o.kind === 'car') {
            const d = this.dummy;
            d.position.set(o.x, (o.y??0)-0.1, o.z); d.rotation.set((Math.random() - 0.5) * 0.2, o.ry, (Math.random() - 0.5) * 0.3); d.scale.set(1.08, 0.32, 1.12); d.updateMatrix();
            o.mesh[0].setMatrixAt(o.i, d.matrix); o.mesh[0].instanceMatrix.needsUpdate = true;
            o.mesh[0].setColorAt(o.i, new THREE.Color(0.06, 0.055, 0.05)); o.mesh[0].instanceColor.needsUpdate = true;
            const all = o.mesh[0].userData.crowd, finish = o.mesh[0].geometry.attributes.instanceFinish; if (all) all.burn(o.i); else { finish.setX(o.i, 0); finish.needsUpdate = true; }
          } else {
            let ax = o.x - x, az = o.z - z;
            if (dirX || dirZ) { ax = dirX; az = dirZ; }
            const L = Math.hypot(ax, az) || 1;
            o.fx = ax / L; o.fz = az / L; o.t = 0;
            this.falling.push(o);
          }
          if (onHit) onHit(o);
        }
      }
  }

  update(dt) {
    treeWind.value = (treeWind.value + dt) % 6283; fireTime.value = (fireTime.value + dt) % 600;
    this.districtLight?.update(this);
    if(this.baySite)this.baySite.time.value+=dt;
    this.turf?.update(this.viewP);
    const d = this.dummy;
    for (let k = this.falling.length - 1; k >= 0; k--) {
      const o = this.falling[k];
      o.t = Math.min(1, o.t + dt * 1.6);
      const ang = (o.t * o.t) * Math.PI / 2 * 0.97;
      // 沿倒下方向繞地面軸旋轉
      const axis = new THREE.Vector3(o.fz, 0, -o.fx);
      d.position.set(o.x, o.y || 0, o.z);
      d.quaternion.setFromAxisAngle(axis, ang).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), o.ry));
      if (o.kind === 'tree') d.scale.set(o.s, o.sy, o.s); else d.scale.setScalar(1);
      d.updateMatrix();
      for (const m of o.mesh) { m.setMatrixAt(o.i, d.matrix); m.instanceMatrix.needsUpdate = true; }
      if (o.t >= 1) {
        this.falling.splice(k, 1);
        if (o.kind === 'lamp' && o.mesh[1]) { // 燈熄（號誌、標誌牌沒有燈泡）
          const dm = new THREE.Matrix4().makeScale(0, 0, 0);
          o.mesh[1].setMatrixAt(o.i, dm); o.mesh[1].instanceMatrix.needsUpdate = true;
        }
      }
    }
    if (this.beacon) this.beacon.visible = !BATTLEFIELDS[this.battlefield].mode && (performance.now() % 1500) < 700;
    this._updBlds(dt);
  }

  // 陰影相機跟隨玩家（對齊貼圖像素避免閃爍）
  followShadow(p) {
    this.viewP = p;
    if ((this._level = (this._level ?? 11) + 1) % 12 === 0 || this._levelAt?.distanceToSquared(p) > 900) { (this._levelAt ??= new THREE.Vector3()).copy(p); this.pickLevels(p); }
    const s = this.sun;
    // 每兩格重畫一次影子：不動的城市看不出差別，會動的機體影子晚 1/60 秒
    this._shF = !this._shF;
    if (this._shF) s.shadow.needsUpdate = true;
    const size = (s.shadow.camera.right - s.shadow.camera.left) / s.shadow.mapSize.x;
    const z = this.lightDir;
    const x = new THREE.Vector3(0, 1, 0).cross(z).normalize();
    const y = z.clone().cross(x);
    // 空戰時投影同時涵蓋機體與下方地面，維持原本貼圖範圍。
    const focus = p.clone(); focus.y = (p.y + this.height(p.x, p.z)) * .5;
    const px = Math.round(focus.dot(x) / size) * size, py = Math.round(focus.dot(y) / size) * size, pz = focus.dot(z);
    const c = x.multiplyScalar(px).addScaledVector(y, py).addScaledVector(z, pz);
    s.target.position.copy(c);
    s.position.copy(c).addScaledVector(z, 1200);
    s.target.updateMatrixWorld();
  }
}
