// 鋼鐵黃昏 零：主程式
//   流程：標題（選章節）→ 開場字卡 → 第一人稱戰鬥（章節／遭遇戰／檢查點）→ 機庫爬上鋼彈 → 跳進駕駛艙 → 接到《鋼鐵黃昏》的駕駛艙
//   除錯：?ch=1..3 直接開章、?x=&z=&yaw= 指定位置、?god 無敵、?mute 靜音、?final 直接到最後一幕
import * as THREE from 'three';
import { frameTitle, createHangarTitleLighting } from '../title-visual.mjs?v=3';
import { carMaterials } from './props.js';
import { Reinforcements } from '../reinforcements.mjs';
import { han, preloadShots, prologue, warmTitles } from '../chapter-card.mjs?v=4';
import { titleScreen, titleType } from '../title-screen.mjs?v=5';
import { Reserve, Calm } from './muster.mjs?v=10';
import { Patrols, arrivalPoint, updateInfantry, actorLimit } from './patrol.js';
import { droneLocked } from './blockade.mjs';
import { GunFeel } from './gunfeel.mjs';
import { RefreshGate } from '../frame-rate.mjs';
import { Contacts, Scout } from './recon.js';
import { FieldOps } from './field.js';
import { FieldMap, MapCamera } from './field-map.mjs';
import { qualityLevel, pixelRatio, FrameGate } from '../runtime.js';
import { releaseOnLeave } from '../leave-page.mjs';
import { LiteMode } from '../lite-mode.mjs';
import { shrink, shrinkScene } from '../texture-budget.mjs';
import { ImageRelease } from '../image-release.mjs';
import { autoQuality, builtInGPU, gpuName } from '../auto-quality.mjs';
import { collectMissionItem, syncMissionProps } from './mission-props.mjs';
import { footCue } from './campaign-cues.mjs';
import { ScenicMusic } from '../scenic-music.mjs';
import { VehicleOps } from './vehicle-ops.mjs';
import { belowStreet, openServiceStairs, cutCurbs } from './service-levels.mjs';
import { createNvg } from './nvg.mjs';
import { createRooftops } from './rooftops.mjs';
import { Assault } from './assault.mjs';
import { footWeather } from './foot-weather.mjs';
import { cleanupTargets } from './cleanup.mjs';
import { LightVolume } from '../light-volume.mjs';
import { ContactShadows } from './contact.mjs';
import { Guard, Shield, ShieldYard } from './shield.mjs';

// 本篇的 env.js 用相對路徑 './assets/' 讀天空、HDR、城市貼圖：
//   前傳有縮小的 webp 版（assets/env/，遠景看不出差別、下載少 12 MB）；沒有的才去本篇資料夾拿
const LITE = new Set(['grass_diff', 'grass_nor', 'grass_arm', 'asphalt_diff', 'asphalt_nor', 'asphalt_arm', 'rubble_diff', 'rubble_nor', 'rock_diff', 'rock_nor', 'rock_arm', 'sky',
  'wear_mask', 'wear_nor', 'frame_mask', 'frame_nor', ...['glass', 'office', 'brick', 'concrete', 'brick2'].flatMap((f) => ['col', 'nor', 'arm'].map((k) => `fac_${f}_${k}`))]);
const lite = (u) => {
  if (!u.startsWith('./assets/')) return u;
  const name = u.slice(9), base = name.replace(/\.jpg$/, '');
  return new URL(LITE.has(base) ? './assets/env/' + base + '.webp' : '../assets/' + name, import.meta.url).href;
};
// 大檔案改從 jsDelivr 下載（見 ../cdn.js；不能用時照舊從本站）
const cdn = await import('../cdn.js').then((m) => m.useCDN()).catch(() => null);
THREE.DefaultLoadingManager.setURLModifier((u) => { const v = lite(u); return cdn ? cdn(v) : v; });

const q = new URLSearchParams(location.search);
const scenicMusic = new ScenicMusic();
const campaign = document.body.dataset.campaign === 'lastline';

const demo = campaign && q.has('demo');
const replayRoute = demo && ['pier','sky'].includes(q.get('replay')) ? q.get('replay') : null;

let resumeSave = false;
const readSave = (key) => { try { return JSON.parse(localStorage.getItem((S.SAVE_KEY || 'zero') + '.' + key)); } catch { return null; } };
const writeSave = (key, value) => { try { localStorage.setItem((S.SAVE_KEY || 'zero') + '.' + key, JSON.stringify(value)); } catch {} };
const $ = (id) => document.getElementById(id);
const clamp = THREE.MathUtils.clamp, lerp = THREE.MathUtils.lerp;
const loading = titleScreen();
let prog = 0; const step = (k) => { prog = Math.min(1, prog + k); loading.step(prog * .8); };

const [{ loadAssets, World }, { Post }, { Mech, loadHeroMech, initMechMaterials }, { loadSurfaces, Solid }, { buildMap }, { HumanKit, Soldier, wrap }, { ViewModel, WEAPONS }, { FXL }, { HUD }, { Pilot }, { Trooper, Drone, hearNoise }, { Input }, S, { Models, Placer }] = await Promise.all([
  import('../env.js'), import('../post.js'), import('../mechs.js'), import('./kit.js'), import(campaign ? '../lastline/map.js' : './map.js'), import('./human.js'), import('./viewmodel.js'),
  import('./fxl.js'), import('./hud.js'), import('./player.js'), import('./ai.js'), import('../input.js'), import(demo ? '../demo/script.mjs' : campaign ? '../lastline/script.js' : './script.js'), import('./models.js'),
]);
const { Destruct } = await import('./destruct.js');
const { Collapse } = await import('./collapse.mjs?v=2');
const { Brawl } = await import('./brawl.mjs?v=3');
const feel = new GunFeel();
let Audio;
try { ({ ZeroAudio: Audio } = await import('./sfx.js')); } catch (e) { console.warn('[zero] sfx 載入失敗，改用靜音', e); }

// ---------------------------------------------------------------- 畫面
const canvas = $('gl');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
releaseOnLeave(renderer, () => [scene, vScene]);
const lowGPU = builtInGPU(gpuName(renderer.getContext()), navigator.userAgent);
const spare = new ImageRelease(renderer, () => [scene, vScene]).early(lowGPU ? 512 : 0); window.__spare = spare;
renderer.setSize(innerWidth, innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = campaign ? 1.2 : 1.12;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene();
const FOV = 72;
const camera = new THREE.PerspectiveCamera(FOV, innerWidth / innerHeight, 0.05, 12000);
camera.rotation.order = 'YXZ';
const vScene = new THREE.Scene();
const vCam = new THREE.PerspectiveCamera(54, innerWidth / innerHeight, 0.01, 10);

const [A, SURF, MODELS, kit, , lightVolume] = await Promise.all([
  loadAssets(renderer, () => step(0.008)), loadSurfaces(renderer, () => step(0.008)), Models.load(() => step(0.008), Math.min(8, renderer.capabilities.getMaxAnisotropy())),
  HumanKit.load(new URL('./assets/soldier.glb', import.meta.url).href).then((k) => { step(0.1); return k; }), loadHeroMech(),
  q.has('nogi') ? null : LightVolume.load(new URL(campaign ? './assets/light-port.bin' : './assets/light-zero.bin', import.meta.url).href).catch((e) => { console.warn('[zero] 光照格點載入失敗，改用原本的環境光', e); return null; }),
  import('./guns.js').then((m) => m.loadGuns()), import('./arms.js').then((m) => m.loadArms()), import('./car-models.js').then((m) => m.loadCars()), import('./skyline.js').then((m) => m.loadFacades()), import('./props.js').then((m) => m.loadPlumes()),
]);
// 前傳在街上走，天空和遠處的城市用一半大小就夠；記憶體少的電腦才不會撐爆
shrink(A.sky, 3072); for (const set of A.fac) for (const t of set) if (t?.isTexture) shrink(t, 512);
lightVolume?.install(campaign ? { gain: 1.8, floor: .2 } : { gain: 2.6, floor: .26 });   // 要在任何材質編譯之前接上
await loading.step(.84, campaign ? '建立港區' : '建立街區');
initMechMaterials(A);
const world = new World(renderer, scene, A, { terrainSegments: 72, city: !campaign, kitano: false, sceneryReserve: campaign ? null : { x0:120,x1:420,z0:-82,z1:92 } });
// 街區內原本的路燈、車、樹拿掉（地圖自己擺道具）
{
  const zero = new THREE.Matrix4().makeScale(0, 0, 0);
  world.trample = world.trample.filter((o) => {
    if (Math.abs(o.x) < 118 && Math.abs(o.z) < 118) { for (const m of o.mesh) { m.setMatrixAt(o.i, zero); m.instanceMatrix.needsUpdate = true; } o.down = 1; return false; }
    return true;
  });
  // 省效能：街區外的樹／路燈／車／瓦礫（實例化）全部被外圍高樓擋住，直接不畫；遠方城市與地形不投影子、不算 AO
  scene.traverse((o) => {
    if (!o.isMesh) return;
    if (o.isInstancedMesh && !(o.material && o.material.isMeshBasicMaterial)) { o.visible = false; o.userData.suppressFoliage=true; (world.cityInst ||= []).push(o); return; }   // 第 6 章開機體會再打開
    o.castShadow = false; o.userData.noAO = true;
  });
  // 地形換成粗網格（城市範圍內本來就是平的，遠方山丘只是背景）
  {
    const N = 72, size = 10000, g = new THREE.PlaneGeometry(size, size, N, N).rotateX(-Math.PI / 2);
    if (!campaign) openServiceStairs(g);
    const P = g.attributes.position;
    for (let i = 0; i < P.count; i++) P.setY(i, world.height(P.getX(i), P.getZ(i)));
    g.computeVertexNormals();
    const old = world.terrainMesh.geometry;
    const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, P.getX(i), P.getZ(i));
    if (old.attributes.uv) { const ou = old.attributes.uv, op = old.attributes.position; const sx = (ou.getX(1) - ou.getX(0)) / ((op.getX(1) - op.getX(0)) || 1); for (let i = 0; i < uv.count; i++) uv.setXY(i, P.getX(i) * sx, P.getZ(i) * sx); }
    for (const k of Object.keys(old.attributes)) if (!g.attributes[k]) { const a = old.attributes[k]; g.setAttribute(k, new THREE.BufferAttribute(new a.array.constructor(P.count * a.itemSize).fill(1), a.itemSize)); }
    world.terrainMesh.geometry = g; world.terrainTiles.userData.adopt(); old.dispose();   // 畫的是分塊，分塊也要一起換
  }
  // 影子：人的尺度，範圍縮小
  const sc = world.sun.shadow.camera;
  sc.left = -48; sc.right = 48; sc.top = 48; sc.bottom = -48; sc.near = 900; sc.far = 1600; sc.updateProjectionMatrix();
  world.sun.shadow.bias = -0.00003; world.sun.shadow.normalBias = 0.02;
}
// 黃昏的戰場：遠處被煙塵蓋成暖灰色（霧濃一點、偏褐）；太陽偏暖、陰影保留天空的冷色；天空地平線一層霾（全部只改參數，不多畫東西）
scene.fog.color.setRGB(0.38, 0.36, 0.325); scene.fog.density = 0.00105;
world.sun.color.setRGB(1.0, 0.9, 0.76); world.sun.intensity = 3.1;
scene.environmentIntensity = campaign ? 0.72 : 0.84;
scene.traverse((o) => {
  if (o.isHemisphereLight) {
    if(campaign){o.color.setRGB(0.46,0.52,0.62);o.groundColor.setRGB(0.25,0.23,0.20);o.intensity=0.65;}
    else {o.color.setRGB(0.56,0.63,0.72);o.groundColor.setRGB(0.34,0.31,0.27);o.intensity=0.90;}
  }
  const u = o.material && o.material.uniforms;
  if (u && u.fogCol && u.sunFog && !o.material.userData.haze) {
    o.material.userData.haze = true; if (!campaign) { u.fogCol.value.copy(scene.fog.color); u.gain.value *= 0.9; }
    o.material.fragmentShader = o.material.fragmentShader
      .replace('float sd = max(dot(d, sunDir), 0.0);','float sd = max(dot(d, sunDir), 0.) * smoothstep(.18,.54,gain);')
      .replace('gl_FragColor = vec4(c, 1.0);', `
        float hz = 1.0 - smoothstep(-1.0, 9.0, el);${campaign ? '' : `
        c = mix(vec3(dot(c, vec3(0.3, 0.55, 0.15))), c, 0.9);
        c = mix(c, fogCol * (1.0 + s * 1.6), hz * 0.55);`}
        // Rainy Kobe uses the same cloud panorama. Suppress the daylight
        // disc and warm horizon as the chapter's sky exposure falls.
        float overcast = 1.0-smoothstep(.18,.54,gain);
        vec3 clouds = min(c,vec3(.33)) * vec3(.32,.48,.71);
        c = mix(c,mix(clouds,fogCol*.58,hz*.64),overcast);
        gl_FragColor = vec4(c, 1.0);`);
    o.material.needsUpdate = true;
  }
});
// 跟著前傳的冷色雨霧壓低遠樓上的日暈，清晨轉晴時回復原本的散射。
THREE.ShaderChunk.fog_pars_fragment=THREE.ShaderChunk.fog_pars_fragment.replace(
  'float scatter = pow(sunDot, 8.);',
  'float scatter = pow(sunDot, 8.) * (1. - smoothstep(.08,.185,fogColor.b-fogColor.r)) * smoothstep(.04,.09,fogColor.b);');   // 夜裡沒有日暈
const solid = new Solid();
const placer = new Placer(MODELS, solid);
const map = buildMap(scene, SURF, solid, placer, A, world);
{ const curbs = scene.getObjectByName('city-curbs'); if (curbs && !campaign) cutCurbs(curbs.geometry, map.rooms); }
const storeInterior = campaign ? null : (await import('./market-interior.mjs')).marketInterior(scene,map,solid);
if (demo) map.operationProps.G2 = [map.operationProps.G3[0]];
world.refreshEnvironment();
const fieldItems = {};
for (const o of S.OUTPOSTS || []) {
  const [x, z] = o.supply, y = solid.floorAt(x, z, 1);
  placer.add('metal_jerrycan_green', x, y, z, 0, { noBreak: true });
  fieldItems[o.id] = new THREE.Vector3(x, y + .4, z);
}
const placed = placer.build(scene);
world.carEnvironmentReady = Promise.resolve(world.refreshCarEnvironment(new THREE.Vector3(campaign ? -158 : -42, 1.25, campaign ? -225 : -1), Object.values(carMaterials())));
console.log('[zero] 掃描模型', placed);
// 點光源：每個像素都要把場景裡的每一盞點光算一遍（離多遠都算），地圖六盞很貴。
//   改成固定三盞，每次畫之前搬到離鏡頭最近的三個燈位（機庫三盞同時亮，其他地方最多兩盞）：畫面一樣，shader 少算三盞
const mapLights = map.lights.slice(0, 3).map((L) => { const l = new THREE.PointLight(L.c, 0, L.d, 2); scene.add(l); return l; });
// 只保留前三名，避免整張地圖的室內外燈位每幀重排。
const nearLights = new Array(mapLights.length), cost = new Float64Array(mapLights.length);
scene.onBeforeRender = (r, s, cam) => {
  cost.fill(Infinity);
  for(const L of map.lights) {
    if(!L.i)continue;
    const d=cam.position.distanceTo(L.p)-L.d+(!campaign && (cam.position.y<0)!==(L.p.y<0)?70:0);
    let k=cost.length-1;
    if(d>=cost[k])continue;
    while(k>0&&d<cost[k-1]){cost[k]=cost[k-1];nearLights[k]=nearLights[k-1];k--;}
    cost[k]=d;nearLights[k]=L;
  }
  for(let k=0;k<mapLights.length;k++){
    const l=mapLights[k],L=nearLights[k];
    if(cost[k]===Infinity){l.intensity=0;continue;}
    l.color.set(L.c);l.intensity=lightVolume?L.i*.6:L.i;   // 格點已含這盞燈的漫射，這裡留近處的明暗與反光
    l.distance=L.d;l.position.copy(L.p);l.updateMatrixWorld();
  }
};
vScene.environment = world.envMap;

const post = new Post(renderer, scene, camera, vScene, vCam);
post.gtao.updateGtaoMaterial({ radius: 0.9, distanceExponent: 1.5, thickness: 0.8, scale: 1.1, distanceFallOff: 1 });
post.gtao.updatePdMaterial({ radius: 4, rings: 2, samples: 12 });

// 手上的槍跟著所在的房間受光：燈的顏色與方向、天光多寡都從格點取
const _hq = new THREE.Quaternion(), roomFill = new THREE.DirectionalLight(0xffffff, 0), roomLight = { lamp: new THREE.Color(), axis: new THREE.Vector3(), sky: 1 }, roomNow = { lamp: new THREE.Color(), axis: new THREE.Vector3(0, 1, 0), sky: 1 };
if (lightVolume) vScene.add(roomFill);
function handLight() {
  lightVolume.at(camera.position, roomLight);
  roomNow.lamp.lerp(roomLight.lamp, .12); roomNow.axis.lerp(roomLight.axis, .12); roomNow.sky += (roomLight.sky - roomNow.sky) * .12;
  const r = Math.min(1, roomNow.axis.length()), L = roomNow.lamp, raw = Math.max(L.r, L.g, L.b, 1e-4), peak = raw / (1 + raw * .55);   // 站在燈下時壓住，手套和槍身才不會死白
  roomFill.color.setRGB(L.r / raw, L.g / raw, L.b / raw); roomFill.intensity = peak * r;
  roomFill.position.copy(roomNow.axis).applyQuaternion(_hq.copy(camera.quaternion).invert());
  vm.hemi.intensity = vm.hemi.intensity * (.2 + .8 * roomNow.sky) + peak * .28 * (1 - r * .5);
  vScene.environmentIntensity *= .22 + .78 * roomNow.sky;
}
const fx = new FXL(scene);
fx.setFog(scene.fog.color, scene.fog.density);
const mute = new Proxy({}, { get: (_, k) => (k === 'ready' ? false : () => {}) });
const audio = Audio ? new Audio() : mute;
if (q.has('mute') && audio.setVolume) audio.setVolume(0);
const hud = new HUD($('hud'), camera);
const input = new Input(canvas);
const player = new Pilot(solid);
const vm = new ViewModel(kit, vScene, audio, fx, { viewCamera: vCam });

// ---- 機庫裡的蒼焰（靜止、面向南）＋圍牆外走過的獵犬機
const hero = new Mech('hero', 'hero');
hero.root.position.copy(map.marks.mech); hero.legYaw = Math.PI;
scene.add(hero.root);
const titleHero = new Mech('hero', 'hero');
titleHero.root.position.copy(map.marks.mech).add(new THREE.Vector3(0, 0, -14)); titleHero.legYaw = Math.PI + (campaign ? .1 : -.12);
scene.add(titleHero.root);
const titleLighting = await createHangarTitleLighting(scene, titleHero.root.position, campaign && map.openingConvoy);
// 機庫前景借用已載入的駕駛員骨架，定格一次，不進入 AI 或每幀的姿勢運算。
const titlePilot = campaign ? null : new Soldier(kit, 'pilot');
if (titlePilot) {
  titlePilot.pos.copy(titleHero.root.position).add(new THREE.Vector3(8.46, 0, -13.51));
  titlePilot.yaw = titlePilot.bodyYaw = titlePilot.aimYaw = -.76;
  titlePilot.aimPitch = .85;
  titlePilot.update(1/30);
  scene.add(titlePilot.root);
}
const titleIdle = { vel: new THREE.Vector3(), grounded: true, boost: 0, torsoYaw: Math.PI + (campaign ? .27 : -.21), pitch: 0, thrust: 0, aim: null, lean: 0 };
const idleSt = { vel: new THREE.Vector3(), grounded: true, boost: 0, torsoYaw: Math.PI, pitch: 0.05, thrust: 0, aim: null, lean: 0 };
for (let i = 0; i < 30; i++) hero.animate(1 / 30, idleSt);
const hound = new Mech('grunt', 'hound');
hound.root.visible = false; scene.add(hound.root);
window.__renderer = renderer; window.__post = post; window.__scene = scene; window.__solid = solid; window.__map = map; window.__hero = hero; window.__titleHero = titleHero; window.__world = world;

// ---------------------------------------------------------------- 遊戲狀態（AI 也讀這個）
const NADE_START = 3, NADE_MAX = 5;   // 玩家手榴彈：每章開頭至少幾顆、最多帶幾顆
const G = {
  touch: input.touch, scene, solid, kit, audio, fx, player, vm, hud, fieldItems,
  map, world, hound, hero, camera, shake, hurtPlayer, routeObj, journeyState: {}, saveJourney, operationProps: map.operationProps, kitano: map.kitano,
  scenicWaypoint: map.kitano ? { p: new THREE.Vector3(...map.kitanoConnector.route[0]), name: '北野異人館街' } : null,
  t: 0, nextId: 1, enemies: [], playing: false,
  // 偵察與玩家射擊共用實際形狀判定，避免車框、護欄缺口被外接盒誤擋。
  reconSees(a, b) { const d = b.clone().sub(a), L = d.length(); return L < .05 || !shotRay(a, d.divideScalar(L), L - .05); },
  playerEye: new THREE.Vector3(), aimDir: new THREE.Vector3(0, 0, 1), ads: 0, diff: { acc: 1, dmg: 1 }, bolts: [], grenades: [], nadeN: 3, loot: [],
  chapterTag: '', objText: '', objSub: '', lastHit: -99, lastShot: -99, scopeRange: 0, stats: { shots: 0, hits: 0, kills: 0, heads: 0, taken: 0, time: 0 },
  // 剛接觸的前三秒只有一人開火，讓玩家有時間找掩體；之後同時最多三名，其餘包抄、換位或等待射界。
  fight: { at: -99, asked: -99 },
  canShoot(e) {
    const f = G.fight; if (G.t < f.asked || G.t - f.asked > 7) f.at = G.t;
    f.asked = G.t; let n = 0;
    for (const o of G.enemies) if (o !== e && !o.dead && o.burst > 0 && (o.sees || o.scoutSeen) && (!o.s || o.s.mode === 'aim')) n++;
    return n < (G.t - f.at < 3 ? 1 : 3);
  },
  // 敵人丟手榴彈：拋物線丟到目標附近（落點有一點誤差），撞牆撞地會彈，2.6 秒後爆炸
  throwGrenade(from, to, owner) {
    to.x += (Math.random() - 0.5) * 2.4; to.z += (Math.random() - 0.5) * 2.4; to.y = solid.floorAt(to.x, to.z, to.y + 1) + 0.1;
    const d = to.clone().sub(from), T = clamp(Math.hypot(d.x, d.z) / 11, 0.9, 1.6);
    const vel = d.divideScalar(T).add(new THREE.Vector3(0, 0.5 * 9.8 * T, 0));
    G.spawnNade(from, vel, 2.6, owner);
    audio.radio('enemy', owner ? owner.pos : from);
  },
  // mine＝玩家丟的：爆炸比較大；落地離玩家很近（彈回來）才警告；敵人看到會跑開（ai.js）
  spawnNade(from, vel, fuse, owner, mine = false) {
    const m = new THREE.Group(); m.add(new THREE.Mesh(NADE.body, NADE.metal)); const lamp = new THREE.Mesh(NADE.lamp, NADE.red); lamp.position.y = 0.06; lamp.userData.noAO = true; m.add(lamp);
    m.children[0].castShadow = true; m.position.copy(from); scene.add(m);
    G.grenades.push({ p: m.position, vel, t: 0, fuse, m, lamp, landed: false, landT: 0, warned: false, owner, mine });
  },
  bolt(p, d, speed, dmg, owner) {
    G.bolts.push({ p: p.clone(), dir: d.clone(), speed, dmg, owner, len: Math.min(1.85, speed * .024), w: owner && owner.type === 'sniper' ? .037 : .024, c: [4.8, .89, .22], life: 3, whiz: false });
  },
  // 範圍傷害（無人機墜毀）
  splash(p, r, dmg) {
    const d = player.pos.distanceTo(p), sd = G.scout?.flying ? G.scout.pos.distanceTo(p) : r;
    if (sd < r) G.scout.damage(dmg * (1 - sd / r));
    if (d < r) { const k = dmg * (1 - d / r); hurtPlayer(guard.stops(k, _v.subVectors(player.pos, p), true) ? k * .35 : k, p); }
    for (const e of G.enemies) if (!e.dead && e.pos.distanceTo(p) < r) {
      const n = _v.subVectors(e.pos, p).normalize().clone();
      if (e.shield) e.shieldHit(120, n, p);   // 爆炸繞過盾牌傷到人，盾也會壞一截
      e.damage(dmg * 2, n.setY(Math.max(n.y, .3)), 'blast', p);
    } else if (e.dead) e.s?.rag?.push(p, dmg / 26, r + 1);
    shake(0.4 * (1 - Math.min(1, d / 20)));
  },
};
G.armorMaps = A;   // 戰車塗裝用的磨損貼圖
window.__G = G; window.__S = S; window.__placer = placer; window.__light = lightVolume;   // 測試與光照烘焙用
const bootPanel = campaign ? null : await import('./first-ignition.mjs');
const footOps = campaign ? await import('../lastline/foot-ops.js') : await import('./zero-ops.mjs');
const journey = demo ? null : map.journey; G.night = journey?.night; G.ice = journey?.cold;
let watch,timing;
if(!campaign){
  const log=await import('./watch-log.mjs');
  watch=log.watchLog(()=>readSave('playtime'),data=>writeSave('playtime',data));
  timing=log.logPanel;
  for(const e of ['keydown','pointerdown','pointermove','wheel'])addEventListener(e,watch.action,{passive:true,capture:true});
  addEventListener('pagehide',watch.suspend);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)watch.suspend();});
}
const weather = demo ? null : footWeather({ world, scene, fx, solid, campaign });
const rescuedCrew=[];
// 測試用：看目前章節、已清的段落
window.__flow = { get chapter() { return chapter; }, get done() { return [...done]; }, get active() { return active.map((a) => a.E.id); }, get operations() { return active.filter(a=>a.operation).map(a=>({id:a.E.id,operation:a.operation})); }, get mech() { return !!mechWalk; } };
// 可破壞的道具：地圖建好時登記的全部接上
const D = (G.destruct = new Destruct(G));
D.collapse = new Collapse({ G, mats: map.b.mats, shake: (k) => shake(k), onCrush: () => { G.stats.kills++; audio.hitmark('kill'); hud.marker('kill'); hud.note('砸倒  CRUSHED', '#ffb347'); } });
const yard = (G.shieldYard = new ShieldYard(scene, solid)), guard = (G.guard = new Guard({ player, vm, vScene, hud, audio, fx, yard })), guardBtn = $('tGuard');
const brawl = (G.brawl = new Brawl({ G, player, vm, audio, fx, hud, shake: (k) => shake(k), noise: (p, r, k) => hearNoise(G, p, r, k) }));
G.onDown = (e, part) => brawl.down(e, part); G.lightVolume = lightVolume;
guard.onBurst = (p, yaw) => { const at = p.clone().add(new THREE.Vector3(Math.sin(yaw) * .7, 1.3, Math.cos(yaw) * .7)); fx.flash(at, new THREE.Color(.85, .95, 1), 260, 16, .22); audio.flashbang?.(at); journey?.ward?.burst(G, p, yaw); };
for (const r of placer.reg) D.register(r.name, r.h, r.box);
for (const w of placer.bagWalls) D.bagWall(w.box, w.bags);
for (const s of map.b.breakables) D.surface(s);
for (const f of map.b.furniture()) D.furniture(f);
map.b.release();
const grounded = new ContactShadows(scene, solid);
// 任務目標（map.targets）接上對應的可破壞物件
for (const id in map.targets) { const T = map.targets[id]; T.obj = D.objs.find((o) => o.handle === T.h) || null; }
const _v = new THREE.Vector3(), _w = new THREE.Vector3();

// ---------------------------------------------------------------- 設定
const store = { get: (k, d) => { try { const v = localStorage.getItem((S.SAVE_KEY || 'zero') + '.' + k); const n = v === null ? d : +v; return Number.isFinite(n) ? n : d; } catch (e) { return d; } }, set: (k, v) => { try { localStorage.setItem((S.SAVE_KEY || 'zero') + '.' + k, v); } catch (e) {} } };
let quality = store.get('q', 1), M6 = null;
const lightest = new LiteMode(scene, { far: 260, haze: .0024, grain: .08 });
function setQuality(qv) {
  const level = qualityLevel(qv); store.set('q', level);
  qv = quality = Math.max(0, level); lightest.set(level < 0, world.sun);
  renderer.setPixelRatio(pixelRatio(innerWidth, innerHeight, devicePixelRatio, level));
  renderer.setSize(innerWidth, innerHeight);
  post.setSize(innerWidth, innerHeight);
  post.setQuality(qv); post.bloom.enabled = level >= 0;
  post.gtao.enabled = qv > 1;   // AO 要整個場景多畫一次：只在高畫質開
  world.sun.shadow.mapSize.setScalar([1024, 2048, 4096][qv]);
  world.sun.shadow.needsUpdate = true;
  if (world.sun.shadow.map) { world.sun.shadow.map.dispose(); world.sun.shadow.map = null; }
  renderer.shadowMap.type = qv > 0 ? THREE.PCFSoftShadowMap : THREE.PCFShadowMap;
  fx.quality = qv;
  if (M6) M6.setQuality(qv);
  document.querySelectorAll('[data-q]').forEach((b) => { b.style.background = b.dataset.q === String(Math.max(-1, level)) ? 'rgba(127,243,255,0.25)' : ''; });
}
setQuality(quality);
const sens = $('sens');
input.sens = store.get('sens', 1); sens.value = input.sens;
sens.addEventListener('input', () => { input.sens = +sens.value; store.set('sens', sens.value); });
// 音量（全部聲音／配樂），記在這台瀏覽器；?mute 測試時維持靜音
const vol = $('vol'), mvol = $('mvol');
vol.value = store.get('vol', 0.8); mvol.value = store.get('mvol', 0.7);
const applyVol = () => {
  if (!q.has('mute')) audio.setVolume(+vol.value);
  audio.setMusicVolume(+mvol.value);
  $('volN').textContent = Math.round(vol.value * 100) + '%'; $('mvolN').textContent = Math.round(mvol.value * 100) + '%';
};
vol.addEventListener('input', () => { store.set('vol', vol.value); applyVol(); });
mvol.addEventListener('input', () => { store.set('mvol', mvol.value); applyVol(); });
applyVol();
const de = document.documentElement, fsBtns = document.querySelectorAll('.fs');
const fsOn = () => document.fullscreenElement || document.webkitFullscreenElement;
if (!(document.fullscreenEnabled || document.webkitFullscreenEnabled)) fsBtns.forEach((b) => { b.style.display = 'none'; });
fsBtns.forEach((b) => b.addEventListener('click', () => { try { const p = fsOn() ? (document.exitFullscreen || document.webkitExitFullscreen).call(document) : (de.requestFullscreen || de.webkitRequestFullscreen).call(de, { navigationUI: 'hide' }); if (p && p.catch) p.catch(() => {}); } catch (e) {} }));
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
addEventListener('blur', () => pause());
addEventListener('resize', () => {
  renderer.setPixelRatio(pixelRatio(innerWidth, innerHeight, devicePixelRatio, store.get('q', 1)));
  renderer.setSize(innerWidth, innerHeight);
  camera.aspect = vCam.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix(); vCam.updateProjectionMatrix();
  post.setSize(innerWidth, innerHeight);
});

// ---------------------------------------------------------------- 章節／遭遇戰
const done = new Set();         // 已清完的遭遇
let active = [];                // 進行中 {E, list}
const encounters = S.ENCOUNTERS;
let chapter = 1, checkpoint = null, stage = 'play';
let mechWalk = null, finale = null, hatchOpen = 0, alarmOn = false;   // M6＝第 6 章（mech6.js）進行中
const footMusic = (n, scenic = false) => demo ? (done.has('F2') ? 'zIgnite' : 'zFall') : footCue(campaign, n, done, scenic);
const progress = () => clamp(store.get('ch', 1), 1, S.CHAPTERS.length);
// 主線、支線與移動中的場景共用同一個復活點。進度只在存檔時複製，避免重試沿用後來的選擇。
function copyJourney(value) {
  return value && typeof value === 'object' && !Array.isArray(value) ? JSON.parse(JSON.stringify(value)) : {};
}
function footCheckpoint() {
  return { p: (journey?.hauler?.keep || player.pos).clone(), yaw: player.yaw, ch: chapter, nades: G.nadeN, done: [...done],
    patrols: patrols.snapshot(), field: G.field.snapshot(), vehicles: G.ground.snapshot(), journey: copyJourney(G.journeyState) };
}
function saveJourney() {
  if (!checkpoint || stage !== 'play' || player.dead || finale) return;
  checkpoint = footCheckpoint();
  saveFoot();
}
function saveFoot() {
  if (!checkpoint) return;
  if (campaign && G.ground.story.support.size) {
    const operations = readSave('operations') || {};
    const vehicleSupport = Array.isArray(operations.vehicleSupport) ? operations.vehicleSupport : [];
    const earned = [...G.ground.story.support].filter(id => !vehicleSupport.includes(id));
    if (earned.length) writeSave('operations', { ...operations, vehicleSupport: [...vehicleSupport, ...earned] });
  }
  const foot = { layout: S.LAYOUT||'zero-v1', p: checkpoint.p.toArray(), yaw: checkpoint.yaw, done: checkpoint.done, nades: checkpoint.nades, picked: [...pickedItems], patrols: checkpoint.patrols, field: checkpoint.field, vehicles: checkpoint.vehicles, journey: checkpoint.journey };
  writeSave('checkpoint', { chapter, foot, stats: G.stats });
}

// 手榴彈的樣子：墨綠色小圓柱＋一顆閃爍的紅燈（越接近爆炸閃越快）
const NADE = { body: new THREE.CylinderGeometry(0.045, 0.05, 0.12, 10), lamp: new THREE.SphereGeometry(0.018, 8, 6),
  metal: new THREE.MeshStandardMaterial({ color: 0x3b4430, roughness: 0.6, metalness: 0.5 }), red: new THREE.MeshBasicMaterial({ color: new THREE.Color(6, 0.4, 0.25) }) };
vm.nade = new THREE.Group(); vm.nade.add(new THREE.Mesh(NADE.body, NADE.metal)); vm.nade.scale.setScalar(.62); vm.nade.visible = false; vScene.add(vm.nade);   // 左手裡的那顆
function updateGrenades(dt) {
  for (let i = G.grenades.length - 1; i >= 0; i--) {
    const g = G.grenades[i]; g.t += dt;
    g.lamp.visible = Math.sin(g.t * (8 + g.t * 10)) > 0;
    if (!g.rest) {
      g.vel.y -= 9.8 * dt;
      const step = g.vel.length() * dt, dir = g.vel.clone().normalize(), hit = step > 1e-4 ? solid.ray(g.p, dir, step + 0.06) : null;
      if (hit && hit.n && Math.abs(hit.n.y) < 0.6) { const n = hit.n; const vn = g.vel.dot(n); g.vel.addScaledVector(n, -1.6 * vn).multiplyScalar(0.45); }
      else g.p.addScaledVector(g.vel, dt);
      const fl = solid.floorAt(g.p.x, g.p.z, g.p.y + 0.3);
      if (g.p.y < fl + 0.06) {
        g.p.y = fl + 0.06;
        if (!g.landed) { g.landed = true; g.landT = g.t; audio.grenade(g.p.clone()); }
        g.vel.y = Math.abs(g.vel.y) * 0.25; g.vel.x *= 0.55; g.vel.z *= 0.55;
        if (g.vel.length() < 0.6) { g.rest = true; g.vel.set(0, 0, 0); }
      }
      g.m.rotation.x += dt * 9; g.m.rotation.z += dt * 5;
    }
    if (g.landed && !g.warned && g.p.distanceTo(player.pos) < (g.mine ? 4.5 : 8) && !player.dead) { g.warned = true; hud.note('手榴彈！快離開', '#ff5b4d'); }
    if (g.t >= g.fuse) {
      const p = g.p.clone().add(new THREE.Vector3(0, 0.3, 0)), s = g.mine ? 1 : 0.8;
      const hp0 = g.mine ? new Map(G.enemies.filter((e) => !e.dead).map((e) => [e, e.hp])) : null;
      if (G.destruct) G.destruct.explode(p, s); else { fx.explode(p, s); audio.explosion(p, 0.6); G.splash(p, 4.5 * s, 110 * s); }
      if (hp0) nadeHits(hp0);
      scene.remove(g.m); G.grenades.splice(i, 1);
    }
  }
}
function clearEnemies() {
  G.patrols?.clearRide?.();
  G.scout?.reset(); G.contacts?.reset();
  G.lastShot = G.lastHit = -99;
  hud.dmg.length = 0; hud.hit = 0; dmgFlash = 0; feel.reset();
  hud.subQ.length = hud.notes.length = hud.pins.length = 0;
  hud.sub = hud.prompt = null; hud.clearTitle(); G.objSub = '';
  post.u.damage.value = post.u.danger.value = 0;
  fx.clear();
  for(const a of active)a.operation?.dispose();
  for(const o of rescuedCrew)o.dispose();rescuedCrew.length=0;
  for (const e of G.enemies) e.dispose();
  for (const g of G.grenades) scene.remove(g.m);
  for (const L of G.loot) scene.remove(L.m); G.loot.length = 0;
  yard.clear(); guard.clear(); brawl.reset();
  G.enemies.length = 0; G.bolts.length = 0; fx.bolts.length = 0; G.grenades.length = 0;
}
function spawn(def) {
  const e = def.type === 'drone' ? new Drone(G, def) : new Trooper(G, def);
  G.enemies.push(e); return e;
}
G.spawnFoe = spawn;   // 跳上拖車的敵人由關卡自己放
warmTitles([...S.CHAPTERS.map(c => c.name), ...S.INTRO?.flatMap(s => s.say) || []]);
const patrols = new Patrols(G, [...encounters, ...(S.OUTPOSTS || [])], spawn);
G.contacts = new Contacts(); G.scout = new Scout(G); G.scout.rig(vScene); G.nvg = createNvg(scene, post, audio); G.roofs = createRooftops(scene, solid, map.b.mats, { campaign: demo ? 'demo' : campaign ? 'lastline' : 'zero', models: MODELS, lens: () => Math.tan(vCam.fov * Math.PI / 360) / Math.tan(camera.fov * Math.PI / 360) }); G.onScoutLost = bodyCamera; G.onScoutShot = scoutShoot; G.shake = shake;
G.arriveFoe = (d) => arrive(d); G.mountShot = (s) => vehicleShoot(s);
G.assault = new Assault({ G, scene, mats: { car: carMaterials }, plans: S.ASSAULTS, feel, loadArt: async (post) => (await import('./assault-art.mjs')).dress(post, map.b.mats, MODELS) });   // 突擊戰：運兵車、戰車、機槍座
G.onScoutBlast = (kill, hit) => {
  if (!hit) return;
  G.lastHit = G.t; G.stats.hits += hit; G.stats.kills += kill; audio.hitmark(kill ? 'kill' : 'hit'); hud.marker(kill ? 'kill' : 'hit');
  if (kill > 1) hud.note(`擊倒 ${kill} 個  MULTI KILL`, '#ffb347');
};
G.patrols = patrols; G.footExtent = S.FOOT_EXTENT || 140; G.arrivalExtent = campaign ? 320 : 140;
G.field = new FieldOps(G, S.OUTPOSTS || []);
G.onFieldClaim = saveJourney;
G.mission = () => active.find(a => a.operation?.task && !a.operation.done)?.operation;
const fieldMap = G.fieldMap = new FieldMap(G, S.FIELD_BOUNDS, () => { fieldMap.close(); input.reset(); resume(); }, { places: S.PLACES, info: () => ({ n: chapter, name: S.CHAPTERS[chapter - 1]?.name }), camera: new MapCamera(renderer, scene, () => {
  // 沒發現的敵人不能從空照圖裡露餡
  const off = []; if (world.skyDome?.visible) { world.skyDome.visible = false; off.push(world.skyDome); }
  for (const e of G.enemies) for (const o of [e.s?.root, e.s?.weapon, e.root, e.shield?.root, e.laser]) if (o?.visible) { o.visible = false; off.push(o); }
  return () => { for (const o of off) o.visible = true; };
}) });
G.ground = new VehicleOps({G,campaign:campaign?'lastline':'zero',materials:carMaterials(),surfaces:SURF,map,input,camera,pause,resume,
  canOpen:()=>!demo&&state==='play'&&stage==='play'&&!finale&&!player.dead,
  fallback:()=>map.marks[S.CHAPTERS[chapter-1].start],spawn:d=>G.enemies.filter(e=>!e.dead).length<actorLimit(G)?spawn(d):null,shoot:vehicleShoot,
  changed:saveJourney
});
addEventListener('keydown',e=>{if(!e.repeat&&!G.ground.menu.hidden&&['KeyK','Escape'].includes(e.code)){e.preventDefault();e.stopPropagation();G.ground.closeMenu();}});
function showFieldMap() { if (journey?.hauler?.active || stage !== 'play' || finale || player.dead) return; pause(); input.unlock(); fieldMap.open(); }
$('fieldOpen').onclick = showFieldMap;
function arrive(def) { if (G.enemies.filter(e => !e.dead).length >= actorLimit(G)) return null; const at = def.perch ? def : arrivalPoint(G, def); if (!at) return null; const e = spawn(at); if (def.from) { e.pos.set(def.from[0], solid.floorAt(def.from[0], def.from[1], 16.4), def.from[1]); e.s.crouch = 1; } return e; }
function reinforce(a, defs, delay = 0) {
  const source = a.list.find(e => !e.dead && e.sees && e.lastSeen) || a.list.find(e => e.state === 'combat' && e.lastSeen);
  const at = source?.lastSeen || new THREE.Vector3(a.E.guide[0], 0, a.E.guide[1]);
  a.reinforcements.add(defs.map(d => ({ ...d, alert: true, lastSeen: at.clone() })), G.t, delay+(G.ground?.warningSeconds||0));
}
const doneT = {};   // 每段清完的時間（after＋wait 用）
function markDone(id, old = false) { done.add(id); doneT[id] = old ? -1e9 : G.t; }   // old＝讀檔／選關還原的，不必再等 wait
const optionalCombat = E => E.operation?.bypass || E.operation?.breakthrough;
function startEncounter(E) {
  if(E.operation?.kind==='escort'){for(const o of rescuedCrew)o.dispose();rescuedCrew.length=0;}
  const reinforcements = new Reinforcements([10, 13, 16][fx.quality] ?? 13);
  const list = patrols.group(E);
  if (E.after) reinforcements.add(E.enemies.map(d => ({ ...d, alert: true, lastSeen: new THREE.Vector3(E.guide[0], 0, E.guide[1]) })), G.t);
  // hold＝守住幾秒（期間一波波增援）；stealth＝別被發現（被發現就叫增援）；targets＝要炸掉的東西；pickups＝要撿的東西（全部都要做完、敵人全倒才算清完）
  const tg = E.targets ? E.targets.map((id) => map.targets[id] && map.targets[id].obj).filter(Boolean) : null;
  // 已經撿過的東西（死掉重來時）算數，不用再撿一次（模型也已經收起來了）
  const got = new Set((E.pickups || []).map((P, i) => (pickedItems.has(P.id) ? i : -1)).filter((i) => i >= 0));
  const a = { E, list, reinforcements, operation:E.operation&&footOps?footOps.createFootOperation(E,G,input):null, picked: false, t0: G.t, n: list.length, holdT: 0, wave: 0, pressure:0, spotted: false, reserve: new Reserve(E), tg, got, beats: new Set() };
  active.push(a);
  if (E.response) reinforce(a, E.response.enemies, E.response.delay);
  for (const [who, text, now] of E.lines) hud.say(who, text, 3.6, now);
  if (E.lines.length) audio.radio('in');
  G.objText = list.length && !optionalCombat(E) ? E.fight || '擊倒所有敵人' : E.obj;
  hud.obj = E.pickup || optionalCombat(E) ? guideObj(E) : null;
  if (E.alarm && !alarmOn) { alarmOn = true; audio.alarm(true); }
}
// 這一段做完了沒：守的時間到、目標都炸掉、東西都撿了、敵人全倒
function encDone(a) {
  const E = a.E;
  if(a.operation&&!a.operation.done)return false;
  if (E.hold && a.holdT < E.hold.t) return false;
  if (E.pickup && !a.picked) return false;
  if (E.pickups && a.got.size < E.pickups.length) return false;
  if (a.tg && a.tg.some((o) => o.alive)) return false;
  return E.operation?.bypass || a.operation?.escaped || !a.reinforcements.pending.length && a.list.reduce((n, e) => n + !e.dead, 0) <= (E.hold?.slack || 0);   // slack＝時間到後剩幾個就算過，不用再滿場找
}
// 任務進行中：守點的計時與增援、潛行被發現、炸掉目標、撿東西（按 E）
const mm = (t) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
const pickedItems = new Set();   // 這一章撿過的東西（map.items 的 id）
function updateMissions(dt) {
  G.calm?.update(G);
  hud.pins.length = 0;
  for(let i=rescuedCrew.length-1;i>=0;i--){const o=rescuedCrew[i],p=o.task.pos;if(Math.hypot(player.pos.x-p[0],player.pos.z-p[1])>30){o.dispose();rescuedCrew.splice(i,1);}else o.update(dt);}
  for (const a of active) {
    const E = a.E;
    for (let i = 0; i < (E.beats || []).length; i++) {
      const b = E.beats[i];
      if (a.beats.has(i) || G.t - a.t0 < b.t) continue;
      a.beats.add(i);
      for (const [w, t, now] of b.lines) hud.say(w, t, 3.4, now ?? true);
      audio.radio('in');
    }
    if (E.hold && a.holdT < E.hold.t) {
      a.holdT += dt;
      const H = E.hold, due = H.waves ? Math.min(H.waves.length, Math.floor(a.holdT / (H.gap || 15))) : 0;
      while (a.wave < due) {
        reinforce(a, H.waves[a.wave]);
        if (H.lines && H.lines[a.wave]) for (const [w, t, now] of H.lines[a.wave]) hud.say(w, t, 3.4, now);
        a.wave++; hud.note('敵方增援', '#ff6a55');
      }
      if (a.holdT >= H.t && !a.operation) { hud.note('撐過去了', '#ffb347'); if (H.done) for (const [w, t, now] of H.done) hud.say(w, t, 3.4, now); }
    }
    if (E.stealth && !(E.stealth.quietIf && G.journeyState[E.stealth.quietIf]) && !a.spotted && a.list.some((e) => !e.dead && e.state === 'combat')) {
      a.spotted = true;
      reinforce(a, E.stealth.reinforce || [], 1.5);
      for (const [w, t, now] of E.stealth.lines || []) hud.say(w, t, 3.4, now ?? true);
      hud.note('被發現了！', '#ff5b4d');
      if (E.stealth.alarm && !alarmOn) { alarmOn = true; audio.alarm(true); }
    }
    if (a.tg) {
      const left = a.tg.filter((o) => o.alive);
      if (left.length !== a.tgLeft) { if (a.tgLeft !== undefined) hud.note(`${E.tgName || '目標'} ${a.tg.length - left.length}/${a.tg.length}`, '#ffb347'); a.tgLeft = left.length; }
      for (const o of left) hud.pins.push({ p: o.pos, h: 1.2 });
    }
    if (E.pickups && (campaign || E.id!=='G3' || a.operation?.done)) {
      E.pickups.forEach((P, i) => {
        if (a.got.has(i)) return;
        const it = map.items[P.id]; if (!it) { a.got.add(i); return; }
        hud.pins.push({ p: it.pin || it.p, h: it.pin ? .25 : .6 });
        const near = Math.hypot(player.pos.x - it.p.x, player.pos.z - it.p.z) < 2 && Math.abs(player.pos.y - it.p.y) < 1.6;
        if (!near || player.dead || G.scout.active) return;
        hud.prompt = P.text || '按 E　拿取';
        if (input.pressed('KeyE') || input.pressed('Tlock')) {
          a.got.add(i); pickedItems.add(P.id); hud.prompt = null; collectMissionItem(it);
          hud.note(`${E.itemName || '情報'} ${a.got.size}/${E.pickups.length}`, '#ffb347');
          if (P.lines) for (const [w, t, now] of P.lines) hud.say(w, t, 3.4, now);
        }
      });
    }
    a.operation?.update(dt);
    if(E.pressure&&a.operation&&!a.operation.done){
      const due=Math.min(E.pressure.list.length,Math.floor(a.operation.task.time/E.pressure.gap));
      if(a.pressure<due){reinforce(a,[E.pressure.list[a.pressure++]]);hud.note(E.pressure.note || '裝卸門增援・守住配電箱','#ff6a55');}
    }
    const squad = !player.dead && (!a.operation || !a.operation.done) && a.reserve.tick(G.t, a.list, a.reinforcements.pending.length, player.pos);
    if (squad) reinforce(a, squad, 1);
    const arrived = a.reinforcements.tick(G.t, G.enemies.filter(e => !e.dead && (e.state === 'combat' || e.pos.distanceTo(player.pos) < 35)).length, arrive);
    if (arrived) { a.list.push(arrived); if (G.t - (G.arriveNote ?? -99) > 9) { G.arriveNote = G.t; hud.note('增援到場', '#ff6a55'); } }
  }
  const bodies = G.enemies.filter(e => e.dead);
  for (const e of bodies) e.retireAt ??= G.t;
  for (const e of bodies.slice(0, Math.max(0, bodies.length - 12))) if (G.t - e.retireAt > 4) { e.dispose(); G.enemies.splice(G.enemies.indexOf(e), 1); }
}
// 下一段還沒清的遭遇
function objective() { return encounters.find((E) => E.ch === chapter && !done.has(E.id)); }
// 遭遇開打前的導引點
function guideFor(E) {
  const z = E.guide || [0, 0];
  return new THREE.Vector3(z[0], 1.5, z[1]);
}
// 帶路：一串轉彎點 [x, z, 高度?]，畫面上的指示和光柱一次只指下一個點，走到了就換下一個（不會直接指穿牆）
// 轉彎點如果剛好落在車子、沙包、護欄裡，推到旁邊最近的空地（地圖改了也不會指到東西裡面）
const pt3 = (w) => { const y = w[2] ?? 0, q = new THREE.Vector3(w[0], y, w[1]); for (let k = 0; k < 6; k++) if (!solid.pushOut(q, 0.55, y, y + 1.7, 0.45)) break; return new THREE.Vector3(q.x, y + 1.2, q.z); };
function routeObj(pts) { const route = pts.map(pt3), o = { route, i: 0, p: route[0].clone() }; startAt(o); return o; }
// 從哪一點開始帶：最近、同一層、看得到的那個轉彎點（打完仗人常常已經走過前面幾個點，不要叫他走回頭路）
function startAt(o) {
  const P = player.pos, eye = new THREE.Vector3(P.x, P.y + player.eyeH, P.z), R = o.route;
  let best = 0, bd = 1e9;
  for (let j = 0; j < R.length; j++) {
    const w = R[j], d = Math.hypot(w.x - P.x, w.z - P.z);
    if (Math.abs(w.y - 1.2 - P.y) < 1.5 && d < bd && solid.sees(eye, w)) { bd = d; best = j; }
  }
  o.i = best; o.p.copy(R[best]);
}
const guideObj = (E) => routeObj([...(E.route || []), [E.guide[0], E.guide[1], E.guide[2]]]);
const markObj = (E) => routeObj([...(E.nextRoute || []), [E.mark.x, E.mark.z, E.mark.y]]);
function updateGuide(dt) {
  const o = hud.obj; beacon.visible = false;
  if (!o || !o.route) return;
  // 距離把高度算進去（樓梯上下層不會搞混）：走到這一點、或已經比這一點更接近下一點（走過頭）才換下一點
  const P = player.pos, R = o.route, d3 = (w, x, y, z) => Math.hypot(w.x - x, (w.y - 1.2 - y) * 1.5, w.z - z), near = (w, r) => d3(w, P.x, P.y, P.z) < r;
  for (let j = R.length - 1; j > o.i; j--) if (near(R[j], 2)) { o.i = j; break; }
  // 掉到下層（比現在這一點低 2.5 m 以上超過 1 秒）：改指最近、同一層的點，重新走一次
  //（爬樓梯時會比目標低，所以要比上一個點也低才算掉下去）
  const lo = Math.min(R[o.i].y, R[Math.max(0, o.i - 1)].y) - 1.2;
  o.fallT = lo - P.y > 2.5 ? (o.fallT || 0) + dt : 0;
  if (o.fallT > 1) { let best = -1, bd = 1e9; for (let j = 0; j < R.length; j++) { const d = d3(R[j], P.x, P.y, P.z); if (Math.abs(R[j].y - 1.2 - P.y) < 1.5 && d < bd) { bd = d; best = j; } } if (best >= 0) o.i = best; o.fallT = 0; }
  while (o.i < R.length - 1) {
    const a = R[o.i], b = R[o.i + 1];
    // 走過頭：人在「這一點→下一點」那條線上（離線 2.2 m 內、同一層）、而且已經往下一點走了一段
    const ax = b.x - a.x, az = b.z - a.z, L2 = ax * ax + az * az || 1, t = ((P.x - a.x) * ax + (P.z - a.z) * az) / L2;
    const side = Math.hypot(P.x - (a.x + ax * t), P.z - (a.z + az * t)), sameY = Math.abs(a.y + (b.y - a.y) * Math.min(1, Math.max(0, t)) - 1.2 - P.y) < 1.5;
    if (near(a, 1.8) || (t > 0.15 && side < 2.2 && sameY)) o.i++; else break;
  }
  o.p.copy(R[o.i]);
  // 剩下的路（給畫面上的距離）
  let d = Math.hypot(o.p.x - P.x, o.p.z - P.z);
  for (let j = o.i; j < R.length - 1; j++) d += R[j].distanceTo(R[j + 1]);
  o.left = d;
  // 地面光圈標出下一個點；快到終點或舉槍對準時讓出畫面。
  const last = o.i === R.length - 1, dd = Math.hypot(o.p.x - P.x, o.p.z - P.z);
  beacon.visible = !vm.reflexReady && !vm.scoped && !(last && dd < 3);
  beacon.position.set(o.p.x, o.p.y - 1.2, o.p.z);
  beacon.scale.setScalar(clamp(dd/16,.46,1));
  beaconT += dt;
  beacon.children[0].material.opacity = .035;
  beacon.children[1].material.opacity = .34 * clamp((dd - 1.5) / 5, .25, 1);   // 走近就讓開，不在腳邊發亮
  beacon.children[1].rotation.y += dt * .8;
}
let beaconT = 0;
const beacon = new THREE.Group();
beacon.name = 'mission-route-beacon';
{
  // 光暈在膝高淡出，不蓋住前方人影和桌面道具。圓環已烘入水平面，繞 Y 軸旋轉才不會翹起。
  const halo = new THREE.CylinderGeometry(.53, .65, .62, 20, 1, true).translate(0, .36, 0);
  const colors = new THREE.BufferAttribute(new Float32Array(halo.attributes.position.count * 3), 3);
  for (let i = 0; i < colors.count; i++) {
    const v = halo.attributes.position.getY(i) < .1 ? 1 : 0;
    colors.setXYZ(i, v, v, v);
  }
  halo.setAttribute('color', colors);
  const beam = new THREE.Mesh(halo, new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 1.1, 0.25), vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
  const ring = new THREE.Mesh(new THREE.RingGeometry(.57, .69, 32, 1, 0, Math.PI * 1.65).rotateX(-Math.PI / 2).translate(0, 0.06, 0),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 1.3, 0.3), transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false }));
  for (const m of [beam, ring]) { m.userData.noAO = true; m.frustumCulled = false; }
  beacon.add(beam, ring); beacon.visible = false; scene.add(beacon);
}
// 撿東西的段落（啟動金鑰）：走近按 E
function updatePickup() {
  if (G.scout.active) return;
  const a = active.find((x) => x.E.pickup && !x.picked);
  if (map.keyMesh) map.keyMesh.visible = !done.has('KEY') && !(a && a.picked);
  if (!a) return;
  const at = map.marks[a.E.pickup.at];
  const near = Math.hypot(player.pos.x - at.x, player.pos.z - at.z) < 2.3 && Math.abs(player.pos.y - at.y) < 1.5;
  if (!near) return;
  hud.prompt = a.E.pickup.text;
  if (input.pressed('KeyE') || input.pressed('Tlock')) { a.picked = true; hud.prompt = null; audio.radio('in'); }
}
function toCockpit() {
  const ride = journey?.hauler, h = ride?.hatch || map.marks.hatch, p = player.pos;
  const onDeck = p.y > h.y - .5 && Math.hypot(p.x - h.x, p.z - h.z) < 12;
  G.objText = onDeck ? '沿胸前平台，進入蒼焰' : ride?.hatch ? '爬進蒼焰' : '爬上維修架，進入駕駛艙';
  hud.obj = routeObj(onDeck ? [[h.x, h.z, h.y]] : ride?.hatch ? ride.route() : S.HATCH_ROUTE);
  hud.obj.deck = onDeck;
}

function startChapter(n, announce = true) {
  if ($('tScout')) $('tScout').style.display = '';
  pickedItems.clear();
  G.assault?.leave(); clearEnemies(); D.clear(); active = []; checkpoint = null;
  G.journeyState = {}; G.mechDone = false;
  crouchToggle = false; G.nvg?.reset();
  chapter = n;
  const C = S.CHAPTERS[n - 1];
  done.clear();
  for (const E of encounters) if (E.ch < n) markDone(E.id, true);
  if (q.has('skip')) for (const E of encounters.filter((e) => e.ch === n)) { markDone(E.id, true); if (E.id === q.get('skip')) break; }   // 測試用：跳到某一段之後
  syncMissionProps(map, encounters, done, pickedItems);
  map.syncTargets?.(encounters, done);
  G.ground.reset();G.ground.chapter=n;G.ground.done=done;
  G.roofs?.enter(n); journey?.reset(n, done, G); G.assault?.enter(n, done);
  player.reset(map.marks[C.start].clone(), C.yaw);
  G.nadeN = NADE_START;
  if (q.has('x')) player.reset(new THREE.Vector3(+q.get('x'), +(q.get('y') || 0), +q.get('z')), +(q.get('yaw') || 0));
  vm.refill();
  G.field.reset(); $('fieldOpen').hidden = false;
  G.playerEye.copy(player.eye);
  patrols.reset(done, [], n); patrols.update(0, true);
  G.calm = new Calm(player.pos, G.t);
  checkpoint = footCheckpoint();
  G.chapterTag = `CHAPTER ${String(n).padStart(2,'0')}　${C.name}`;
  const first = objective();
  G.objText = first ? first.obj : '';
  hud.obj = first ? guideObj(first) : null;
  hud.title(`第 ${n} 章　${C.name}`, demo ? (input.touch.on ? '左側移動・右側瞄準・點射擊與互動' : 'WASD 移動・滑鼠瞄準・左鍵射擊・E 互動') : C.en, demo ? 6 : 4.4, !demo);
  const L = announce && S.LINES[n === 1 ? 'start' : 'ch' + n];
  if (L) { setTimeout(() => audio.radio('in'), 1500); for (const [w, t] of L) hud.say(w, t, 3.8); }
  scenicMusic.reset();
  mechWalk = null; hound.root.visible = false;
  if (alarmOn) { alarmOn = false; audio.alarm(false); }
  finale = null; hatchOpen = 0; if (hero.hatchOpen) hero.hatchOpen(0);
  player.frozen = false;
  if (n > progress()) store.set('ch', n);
}

function updateEncounters() {
  const p = player.pos;
  // 觸發（依順序：前一段清完才會觸發下一段）
  for (const E of encounters) {
    if (E.ch !== chapter || done.has(E.id) || active.some((a) => a.E === E)) continue;
    const idx = encounters.indexOf(E), prev = encounters.slice(0, idx).filter((x) => x.ch === chapter);
    if (!prev.every((x) => done.has(x.id))) continue;
    if (E.after ? done.has(E.after) && G.t - (doneT[E.after] ?? 0) > (E.wait || 0) : E.trigger(p)) startEncounter(E);
  }
  // 清完
  for (const a of [...active]) {
    if (!encDone(a)) continue;
    active.splice(active.indexOf(a), 1);
    // 突破後仍在近處的追兵繼續行動，脫離視野後才讓出骨架名額。
    for (const e of a.list) if (!e.dead && e.resident == null && G.enemies.includes(e)) e.departing = true;
    a.operation?.complete();
    if(a.operation?.crew?.length)rescuedCrew.push(a.operation);else a.operation?.dispose();
    markDone(a.E.id);
    for (const [w, t, now] of a.E.done) hud.say(w, t, 3.6, now);
    if (a.E.done.length) audio.radio('in');
    if (!a.E.operation?.success) hud.note(a.E.pickup ? (campaign ? '取得備援授權卡' : '取得啟動金鑰') : optionalCombat(a.E) ? '任務完成・巡邏隊仍在附近' : '區域清除', '#ffb347');
    checkpoint = footCheckpoint();
    saveFoot();
    const nx = objective();
    if (a.E.id === 'G2') { toCockpit(); if (alarmOn) { alarmOn = false; audio.alarm(false); } }
    else if (nx && nx.ch === chapter) { G.objText = nx.obj; hud.obj = guideObj(nx); }
    else if (a.E.mark) { G.objText = a.E.next || a.E.obj; hud.obj = markObj(a.E); }
    // 屍體多了就清掉最舊的
    const dead = G.enemies.filter((e) => e.dead);
    if (dead.length > 14) for (const e of dead.slice(0, dead.length - 14)) { e.dispose(); G.enemies.splice(G.enemies.indexOf(e), 1); }
  }
  // 章節終點（script.js 的 CHAPTERS[n].end）
  const end = S.CHAPTERS[chapter - 1].end;
  if (end && done.has(end.after) && end.at(p)) nextChapter(chapter + 1);
  // 獵犬機走過圍牆外（script.js 的 MECH_WALK）
  const MW = S.MECH_WALK;
  if (chapter === MW.ch && !mechWalk && !G.mechDone && done.has(MW.after) && MW.at(p)) {
    G.mechDone = true; mechWalk = { t: 0, i: 0 }; hound.root.visible = true; hound.root.position.copy(map.marks.mechPath[0]);
    // 最後一句（「它往北走了」）等獵犬機真的走完才講
    for (const [w, t, now] of S.LINES.mech.slice(0, -1)) hud.say(w, t, 3.4, now); audio.radio('in');
  }
}
// 最後 1～2 名必要殘敵即時定位；較大的敵群保留粗略搜索，目擊記錄照常遵守視線。
function updateFoes() {
  hud.foes.length = 0; G.contacts.search.length = 0; G.objSub = '';
  G.cleanupTargets = cleanupTargets(active, player);
  hud.foes.push(...G.cleanupTargets);
  const a = active[0]; if (!a) return;
  const E = a.E, left = a.list.filter((e) => !e.dead), sub = [];
  if(a.operation)sub.push(a.operation.status);
  if (E.hold && !(a.operation && a.holdT >= E.hold.t)) sub.push(a.holdT < E.hold.t ? `撐住 ${mm(E.hold.t - a.holdT)}` : '時間到　清掉剩下的');
  if (E.stealth && !a.spotted && !optionalCombat(E)) sub.push('別被發現');
  if (a.tg) sub.push(`${E.tgName || '目標'} ${a.tg.filter((o) => !o.alive).length}/${a.tg.length}`);
  if (E.pickups) sub.push(`${E.itemName || '情報'} ${a.got.size}/${E.pickups.length}`);
  if (left.length && !optionalCombat(E)) sub.push(`還剩 ${left.length} 個敵人`);
  if (a.reinforcements.pending.length) sub.push(`增援接近 ${a.reinforcements.pending.length} 人`);
  G.objSub = sub.join('　');
  if (left.length < a.n) { a.n = left.length; a.t0 = G.t; }   // 有人倒下也算「剛打到」
  if (!left.length) return;
  const quiet = G.t - Math.max(a.t0, G.lastHit);
  if (G.cleanupTargets.length) {
    G.objSub += '　紅色標記：殘敵即時位置與樓層';
  } else if (!optionalCombat(E) && !(E.stealth && !a.spotted) && ((left.length <= 3 && quiet > 6) || quiet > 20)) {
    G.contacts.searchAreas(left);
    for (const area of G.contacts.search) hud.foes.push({ p: area.p, h: 2.2, search: true });
    G.objSub += '　搜索黃圈區域';
  }
}
function nextChapter(n) {
  G.nadeN = Math.max(G.nadeN, NADE_START);   // 每章開頭至少補到 3 顆
  const C = S.CHAPTERS[n - 1];
  hud.title(`第 ${n} 章　${C.name}`, C.en, 3.8);
  chapter = n;
  G.ground.chapter=n;
  G.chapterTag = `CHAPTER ${String(n).padStart(2,'0')}　${C.name}`;
  G.assault.enter(n, done);   // 一路玩過來也要把這一章的機槍、火砲擺好
  // 上一章還在追的人：離得遠的就不跟過來了
  for (let i = G.enemies.length - 1; i >= 0; i--) { const e = G.enemies[i]; if (!e.dead && e.s && !e.resident && e.state === 'combat' && e.pos.distanceTo(player.pos) > 24) { e.dispose(); G.enemies.splice(i, 1); } }
  const L = S.LINES['ch' + n]; if (L) { audio.radio('in'); for (const [w, t] of L) hud.say(w, t, 3.8); }
  const first = objective();
  G.objText = first ? first.obj : ''; hud.obj = first ? guideObj(first) : null;
  checkpoint = footCheckpoint();
  scenicMusic.reset();
  audio.music(footMusic(n));
  if (n > progress()) store.set('ch', n);
  saveFoot();
}

// ---------------------------------------------------------------- 開槍
// 子彈用的射線：碰撞盒是外接方塊，斜放的車和箱子四角、護欄頂上鋼筋環之間、手推車框架中間、沙包牆被打掉的缺口、樓梯斜坡上方其實是空的，
//   看得到人卻打不到（準心明明在頭上，子彈停在看不見的盒子）。打到這幾種盒子時，再對真正的形狀驗一次（掃描模型的網格、每一袋沙包、斜坡面），
//   是空的就穿過去。只給玩家的子彈用：走路碰撞、敵人視線照舊
const _rc = new THREE.Raycaster(), _pm = new THREE.Mesh(undefined, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })), _hole = [];
_pm.matrixAutoUpdate = false;
// 模型 name 擺在 mat：射線打到網格的距離＋法線（沒打到＝null）
function meshHit(name, mat, o, d, far, geometries = null) {
  const M = geometries ? null : MODELS.get(name); if (!geometries && !M) return null;
  _rc.set(o, d); _rc.far = far; _pm.matrixWorld.copy(mat);
  let best = null;
  for (const p of geometries || M.parts) { _pm.geometry = geometries ? p : p.geo; const h = _rc.intersectObject(_pm, false)[0]; if (h && (!best || h.distance < best.distance)) best = h; }
  if (!best) return null;
  const n = best.face ? best.face.normal.clone().transformDirection(mat) : d.clone().negate();
  if (n.dot(d) > 0) n.negate();
  return { t: best.distance, n };
}
// 盒子在射線上真正擋到的地方 {t, n}；是空的＝null；不用驗的（牆、地板、一般方塊）＝undefined
function realHit(b, o, d, far) {
  const ob = b.obj;
  if (b.ramp) {
    // 斜坡：頂面沿軸線從 y0 升到 y1（碰撞盒的射線把它當成半高的方塊），找射線第一次走到頂面以下的點
    let lo = 0, hi = far;
    for (const [oo, dd, mn, mx] of [[o.x, d.x, b.x0, b.x1], [o.y, d.y, b.y0, b.y1], [o.z, d.z, b.z0, b.z1]]) {
      if (Math.abs(dd) < 1e-9) { if (oo < mn || oo > mx) return null; continue; }
      let ta = (mn - oo) / dd, tb = (mx - oo) / dd; if (ta > tb) [ta, tb] = [tb, ta];
      lo = Math.max(lo, ta); hi = Math.min(hi, tb); if (lo > hi) return null;
    }
    const f = (t) => o.y + d.y * t - solid.top(b, o.x + d.x * t, o.z + d.z * t), f0 = f(lo), f1 = f(hi);
    const cross = () => lo + (hi - lo) * f0 / (f0 - f1);
    if (f0 <= 0) {
      // 鐵樓梯（map.js 的 P.stairs）底下是空的，只有踏板和兩側的樑：從底下穿過去不算，往上穿過踏板才算；水泥匝道底下是實心的
      if (b.mat !== 'metal' || f0 > -0.3) return { t: lo, n: d.clone().negate() };
      return f1 > 0 ? { t: cross(), n: d.clone().negate() } : null;
    }
    if (f1 > 0) return null;
    const s = (b.y1 - b.y0) / (b.ramp.axis === 'x' ? b.x1 - b.x0 : b.z1 - b.z0) * (b.ramp.dir > 0 ? 1 : -1);
    return { t: cross(), n: (b.ramp.axis === 'x' ? new THREE.Vector3(-s, 1, 0) : new THREE.Vector3(0, 1, -s)).normalize() };
  }
  if (ob && ob.kind === 'bagwall') { let best = null; for (const g of ob.bags) if (g.alive) { const h = meshHit('cement_bag', g.h.mat, o, d, far); if (h && (!best || h.t < best.t)) best = h; } return best; }
  if (b.obb) {
    // 斜放的方塊：盒子上有 obb＝{cx, cz, hx, hz, ry}（中心、半長寬、繞 Y 轉角，跟 kit.js 的 obox 同一套）就用斜方塊算，外接盒多出來的四角是空的
    const { cx, cz, hx, hz, ry } = b.obb, c = Math.cos(ry), s = Math.sin(ry), ox = o.x - cx, oz = o.z - cz;
    let lo = 0, hi = far, ax = 0;
    for (const [k, oo, dd, h] of [[0, ox * c - oz * s, d.x * c - d.z * s, hx + 0.04], [1, o.y, d.y, 0], [2, ox * s + oz * c, d.x * s + d.z * c, hz + 0.04]]) {   // 多 4 cm：邊框、門把凸出一點
      const mn = k === 1 ? b.y0 : -h, mx = k === 1 ? b.y1 : h;
      if (Math.abs(dd) < 1e-9) { if (oo < mn || oo > mx) return null; continue; }
      let ta = (mn - oo) / dd, tb = (mx - oo) / dd; if (ta > tb) [ta, tb] = [tb, ta];
      if (ta > lo) { lo = ta; ax = k; } hi = Math.min(hi, tb); if (lo > hi) return null;
    }
    return { t: lo, n: ax === 1 ? new THREE.Vector3(0, d.y > 0 ? -1 : 1, 0) : d.clone().negate() };
  }
  const geometryHandle = ob?.handle?.geometries ? ob.handle : b.geometryHandle;
  if (geometryHandle) return meshHit(null, geometryHandle.mat, o, d, far, geometryHandle.geometries);
  if (ob && ob.handle && ob.name && MODELS.has(ob.name)) return meshHit(ob.name, ob.handle.mat, o, d, far);
  return undefined;
}
// 夜視鏡：雷射從槍口打到準心落點；第一次走進很暗的地方提示一次按鍵
const nvgGun = { from: new THREE.Vector3(), to: new THREE.Vector3(), range: 0 }; let nvgTip = false;
const nvgDir = new THREE.Vector3();
function nightEyes(dt, film, riding) {
  const ok = stage === 'play' && !finale && !film && !player.dead && !G.scout.active, armed = ok && G.nvg.on && vm.holder.visible && !vm.scoped && !riding;
  if (armed) { camera.updateMatrixWorld(); const d = camera.getWorldDirection(nvgDir), o = camera.position, h = shotRay(o, d, 90); let r = h ? h.t : 90; for (const e of G.enemies) { const q = e.dead ? null : e.hitTest(o, d, r); if (q) r = q.t; } vm.muzzleWorld(camera, nvgGun.from); nvgGun.to.copy(o).addScaledVector(d, r); nvgGun.range = r; }
  G.nvg.update(dt, { ok, gun: armed ? nvgGun : null });
  if (!nvgTip && ok && !G.nvg.on && !hud.prompt && (belowStreet(player.pos.x, player.pos.y, player.pos.z) || (journey?.ward?.level || 0) > .6 || (journey?.night?.level || 0) > .6)) { nvgTip = true; hud.note(input.touch.on ? '點夜視' : '按 B　夜視鏡', '#8dffb0'); }
}
function shotRay(o, d, maxT) {
  let best = null, far = maxT;
  for (let k = 0; k < 10; k++) {
    const h = solid.ray(o, d, far);
    if (!h) break;
    const r = h.b ? realHit(h.b, o, d, far) : undefined;
    if (r === undefined) { best = h; break; }                 // 實心的：就是它
    if (r) { h.t = r.t; h.n = r.n; best = h; far = r.t; }     // 真的打到了，但點在盒子裡面：記下來，再找有沒有更近的
    _hole.push([h.b, h.b.noRay]); h.b.noRay = true;           // 驗過的盒子這次先不算
  }
  for (const [b, v] of _hole) b.noRay = v;
  _hole.length = 0;
  // 停放的車身也會遮住雷達觀測與徒步射線，駕駛時保留車外視角。
  if (G.ground?.vehicle && !G.ground.occupied) {
    const t = G.ground.hitTest(o, d, best?.t ?? maxT);
    if (t !== null) return { t, mat: 'metal', n: d.clone().negate(), vehicle: true };
  }
  return best;
}
G.shotRay = shotRay; G.feel = feel;
function playerShoot(shot) {
  const eye = G.playerEye, W = shot.W;
  const d = camera.getWorldDirection(new THREE.Vector3());
  if (shot.spread > 0) {
    const a = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random()) * shot.spread;
    const U = new THREE.Vector3(0, 1, 0).applyQuaternion(camera.quaternion), R = new THREE.Vector3(1, 0, 0).applyQuaternion(camera.quaternion);
    d.addScaledVector(U, Math.sin(a) * r).addScaledVector(R, Math.cos(a) * r).normalize();
  }
  G.night?.aim(d, eye);
  const wh = shotRay(eye, d, W.range);
  let maxT = wh ? wh.t : W.range, target = null, part = null;
  for (const e of G.enemies) { const h = e.hitTest(eye, d, maxT); if (h) { maxT = h.t; target = e; part = h.part; } }
  const giant = journey?.hunt?.hitTest(eye, d, maxT); if (giant) { maxT = giant.t; target = null; }
  const end = eye.clone().addScaledVector(d, maxT);
  const muzzle = vm.muzzleWorld(camera);
  G.lastShot = G.t;
  const bigFlash = shot.weapon === 'rifle';
  fx.beam(muzzle, end, shot.weapon);
  // 擦過身邊的子彈會讓敵兵縮一下
  for (const e of G.enemies) if (e !== target && !e.dead && e.s?.flinch) { const c = e.s.headPos(_w).sub(eye), a = c.dot(d); if (a > 1 && a < maxT + 1 && c.addScaledVector(d, -a).lengthSq() < .8) e.s.flinch(d); }
  if (!vm.scoped) {
    // 自製槍是火藥味的：短短一團黃火、槍口冒煙、銅殼往右拋（裝了滅音器只剩一點）
    const hush = !!audio.hushed; fx.muzzle(muzzle, _w.subVectors(end, muzzle).normalize(), bigFlash ? [5.4, 2.7, .9] : [4.4, 2.1, .7], bigFlash, hush ? .16 : bigFlash ? .5 : .36);
    if (fx.quality > 0 && (bigFlash || Math.random() < .4)) fx.smoke.add({ p: muzzle.clone(), v: d.clone().multiplyScalar(.9).add(new THREE.Vector3(0, .35, 0)), t: 0, life: bigFlash ? .9 : .5, s0: .03, s1: bigFlash ? .34 : .16, a: bigFlash ? .16 : .1, c: new THREE.Color(.5, .49, .47), rot: Math.random() * 6, spin: .6, rise: .4 });
    const right = new THREE.Vector3(1, 0, 0).applyQuaternion(camera.quaternion), port = eye.clone().addScaledVector(right, .2).addScaledVector(d, .5).add(new THREE.Vector3(0, -.13, 0));
    fx.spark(port, right.multiplyScalar(1.7 + Math.random() * .8).add(new THREE.Vector3(0, 1.5 + Math.random() * .7, 0)).add(G.player.vel), .55, bigFlash ? .013 : .008, [1.3, .85, .32], 9.8, .1, .006);
  }
  G.stats.shots++;
  if (giant) { const sore = journey.hunt.shot(giant, end, d, W.dmg); audio.hitmark(sore ? 'head' : 'hit'); hud.marker(sore ? 'head' : 'armor'); }
  else if (target) {
    G.contacts.reveal(target, G.contacts.now);
    const raw = part === 'head' ? W.head : part === 'limb' ? W.limb : W.dmg, dmg = G.night ? G.night.sneak(target, raw, part) : G.roofs.shot(target, raw, shot.weapon);
    const plate = part === 'shield', armored = plate || !!(target.T && target.T.armor && part !== 'head');   // 重裝兵打身體：裝甲擋掉四成；盾牌整發擋下
    const killed = target.damage(dmg, d.clone(), part, player.pos);
    G.stats.hits++; G.lastHit = G.t;
    // 打中人的火花和打牆分得出來：牆是青色，打中人是橘色（爆頭大一點、偏黃），重裝兵裝甲是冷白的金屬火花
    const n = d.clone().negate(), big = shot.weapon === 'rifle' ? 1.25 : 0.85;
    if (!target.s) fx.impact(end, n, 'metal', [3, 1.6, 0.6], big);
    else if (armored) fx.impact(end, n, 'armor', [2.4, 2.8, 3.4], big * 1.2);
    else fx.impact(end, n, 'body', part === 'head' ? [4, 2.4, 0.9] : [3.4, 1.3, 0.45], part === 'head' ? big * 1.4 : big);
    // 命中聲：放在往敵人方向 3 m 的地方（遠的敵人也聽得清楚、分得出方向）；打身體是悶的肉聲、裝甲是鏗、爆頭清脆
    audio.hit(eye.clone().addScaledVector(d, Math.min(maxT, 3)), part === 'head' ? 'head' : !target.s ? 'metal' : armored ? 'armor' : 'body');
    audio.hitmark(killed ? 'kill' : part === 'head' ? 'head' : 'hit');
    hud.marker(killed ? 'kill' : part === 'head' ? 'head' : armored ? 'armor' : 'hit');
    if (plate) { if (!target.shield) hud.note('盾牌碎了', '#7ff3ff'); else if (!G.plateTip) { G.plateTip = true; hud.note('盾牌擋住了　繞到側面、丟手榴彈，或一直打到它碎', '#9ec3dc'); } }
    else if (armored && !killed && !G.armorTip) { G.armorTip = true; hud.note('重裝兵有裝甲　打頭  AIM FOR THE HEAD', '#9ec3dc'); }
    if (killed) { G.stats.kills++; if (part === 'head') G.stats.heads++; else if (shot.weapon === 'rifle' && target.s) brawl.hold(.04, .18); if (target.s) hud.note(G.roofs.on && maxT > 12 ? `狙擊　${Math.round(maxT)} m` : part === 'head' ? '爆頭  HEADSHOT' : '擊倒  DOWN', part === 'head' ? '#ffb347' : '#7ff3ff'); }
  } else if (wh) {
    const kind = /metal|rust|corr|olive/.test(wh.mat) ? 'metal' : wh.mat === 'glass' ? 'glass' : wh.mat === 'wood' ? 'concrete' : 'concrete';
    journey?.overwatch?.near(end, G); fx.impact(end, wh.n, kind, shot.weapon === 'rifle' ? [1.2, 2.2, 3.5] : [1, 1.8, 3], shot.weapon === 'rifle' ? 1.1 : 0.6);
    audio.hit(end, kind);
    if (wh.b && wh.b.obj) D.hit(wh.b.obj, W.dmg * (shot.weapon === 'rifle' ? 1.4 : 1), end, d);
    else if (!wh.vehicle) D.wall(end, wh.n, wh.mat, W.dmg);
  }
  // 附近的敵人聽到槍聲
  hearNoise(G, player.pos, G.loud ?? 32, .8);
  feel.fire(shot.weapon, vm.scoped, vm.ads);
}
function scoutShoot(shot) {
  const { from, dir: d } = shot, wh = shotRay(from, d, shot.range);
  let maxT = wh ? wh.t : shot.range, target = null, part = null;
  for (const e of G.enemies) { const h = e.hitTest(from, d, maxT); if (h) { maxT = h.t; target = e; part = h.part; } }
  const giant = journey?.hunt?.hitTest(from, d, maxT); if (giant) { maxT = giant.t; target = null; }
  const end = from.clone().addScaledVector(d, maxT);
  const muzzle = shot.muzzle || from;
  fx.beam(muzzle, end, 'drone'); if (shot.escort) fx.muzzle(from, d, [4, 2.4, .9]); audio.enemyShot(muzzle, 'drone'); G.stats.shots++;
  // 先傳播有誤差的聽覺情報，避免它覆蓋中彈者取得的無人機位置。
  if (!shot.escort) hearNoise(G, G.scout.pos, 45, .8);
  if (giant) { const sore = journey.hunt.shot(giant, end, d, shot.dmg); hud.marker(sore ? 'head' : 'armor'); }
  else if (target) {
    const dmg = part === 'head' ? shot.head : part === 'limb' ? shot.limb : shot.dmg;
    const armored = part === 'shield' || target.T?.armor && part !== 'head', killed = target.damage(dmg, d.clone(), part, G.scout.pos);
    G.contacts.reveal(target, G.contacts.now); G.stats.hits++; G.lastHit = G.t;
    fx.impact(end, d.clone().negate(), !target.s ? 'metal' : armored ? 'armor' : 'body', [3, 1.6, .6], .7);
    audio.hit(from.clone().addScaledVector(d, Math.min(maxT, 3)), part === 'head' ? 'head' : armored ? 'armor' : 'body');
    audio.hitmark(killed ? 'kill' : part === 'head' ? 'head' : 'hit'); hud.marker(killed ? 'kill' : part === 'head' ? 'head' : 'hit');
    if (killed) { G.stats.kills++; if (part === 'head') G.stats.heads++; }
  } else if (wh) {
    fx.impact(end, wh.n, /metal|rust|corr/.test(wh.mat) ? 'metal' : 'concrete', [1, 1.8, 3], .6);
    if (wh.b?.obj) D.hit(wh.b.obj, shot.dmg, end, d); else if (!wh.vehicle) D.wall(end, wh.n, wh.mat, shot.dmg);
  }
}
function vehicleShoot(shot) {
  const {origin:from,direction:d,damage:dmg,range,muzzle}=shot,wh=shotRay(from,d,range);
  let t=wh?.t??range,target=null,part=null;
  for(const e of G.enemies){const h=e.hitTest(from,d,t);if(h){t=h.t;target=e;part=h.part;}}
  const end=from.clone().addScaledVector(d,t);if(muzzle)G.lastShot=G.t;if(shot.boom){gunShell(shot,end,wh);return;}fx.beam(muzzle||from,end,muzzle?'rifle':'drone');fx.muzzle(muzzle||from,d,muzzle?[6,3.4,1.2]:[3.2,1.5,.5],!!muzzle);if(muzzle&&audio.mg)audio.mg(muzzle);else audio.enemyShot(muzzle||from,muzzle?'heavy':'trooper');G.stats.shots++;
  if(target){const killed=target.damage(dmg*(part==='head'?1.6:part==='limb'?.75:1),d.clone(),part,from);G.contacts.reveal(target,G.contacts.now);G.stats.hits++;G.lastHit=G.t;fx.impact(end,d.clone().negate(),target.type==='drone'?'metal':target.T?.armor||part==='shield'?'armor':'body',[3,1.5,.6],.8);hud.marker(killed?'kill':part==='head'?'head':'hit');audio.hitmark(killed?'kill':'hit');if(killed){G.stats.kills++;if(part==='head')G.stats.heads++;}}
  else if(wh){fx.impact(end,wh.n,/metal|rust|corr/.test(wh.mat)?'metal':'concrete',[2,1.3,.6],.7);if(wh.b?.obj)D.hit(wh.b.obj,dmg,end,d);else D.wall(end,wh.n,wh.mat,dmg);}
  hearNoise(G,from,80,1);
}
// 架好的火砲：打到哪裡就在哪裡炸
function gunShell({muzzle,direction:d,boom},end){
  const before=new Map(G.enemies.filter(e=>!e.dead).map(e=>[e,e.hp]));G.stats.shots++;
  fx.muzzle(muzzle,d,[7,3.2,1],true);for(const w of [.05,.12])fx.beams.push({a:muzzle.clone(),b:end.clone(),t:0,life:.18,w,c:[6,2.8,.9]});for(let i=0;i<5;i++)fx.puff(muzzle.clone().addScaledVector(d,1+i*.7).add(new THREE.Vector3(0,-.25,0)),[.5,.46,.4],.9);
  if(audio.cannon)audio.cannon(muzzle);else audio.explosion(muzzle,.8);D.explode(end.clone().addScaledVector(d,-.3),boom);nadeHits(before);hearNoise(G,muzzle,80,1);
}

// 敵人光彈：移動、撞牆、打到玩家、擦身而過
function updateBolts(dt) {
  const eye = G.playerEye, foot = player.pos;
  fx.bolts.length = 0;
  for (let i = G.bolts.length - 1; i >= 0; i--) {
    const b = G.bolts[i];
    b.life -= dt;
    const step = b.speed * dt;
    const wh = solid.ray(b.p, b.dir, step);
    const lim = wh ? wh.t : step;
    const vehicleHit=G.ground.hitTest(b.p,b.dir,lim);
    if(vehicleHit!==null&&!finale){const p=b.p.clone().addScaledVector(b.dir,vehicleHit);if(!q.has('god'))G.ground.damage(b.dmg);fx.impact(p,b.dir.clone().negate(),'metal',[4,.8,.3],.65);G.bolts.splice(i,1);continue;}
    const hit = segCapsule(b.p, b.dir, lim, foot.x, foot.z, foot.y + 0.2, eye.y + 0.1, 0.36);
    const droneHit = G.scout.hitTest(b.p, b.dir, lim);
    if (droneHit >= 0 && (hit < 0 || droneHit < hit) && !finale) {
      const p = b.p.clone().addScaledVector(b.dir, droneHit);
      G.scout.damage(b.dmg); fx.impact(p, b.dir.clone().negate(), 'metal', [4, .6, .3], .5);
      G.bolts.splice(i, 1); continue;
    }
    if (hit >= 0 && !player.dead && !finale && !G.ground.occupied && !G.scout.active && guard.stops(b.dmg, b.dir)) {
      fx.impact(b.p.clone().addScaledVector(b.dir, Math.max(0, hit - .3)), b.dir.clone().negate(), 'armor', [3, 2.2, 1.2], .5); shake(.06);
      G.bolts.splice(i, 1); continue;
    }
    if (hit >= 0 && !player.dead && !finale) {
      hurtPlayer(b.dmg, b.p.clone().addScaledVector(b.dir, -5));
      fx.impact(b.p.clone().addScaledVector(b.dir, hit), b.dir.clone().negate(), 'body', [4, 0.6, 0.3], 0.5);
      G.bolts.splice(i, 1); continue;
    }
    if (!b.whiz) { const cd = closestTo(b.p, b.dir, lim, eye); if (cd < 1.5) { b.whiz = true; audio.whiz(eye.clone().addScaledVector(b.dir, 2)); } }
    if (wh) {
      const p = b.p.clone().addScaledVector(b.dir, wh.t);
      if (wh.b && wh.b.obj) D.hit(wh.b.obj, b.dmg * 1.5, p, b.dir);
      fx.impact(p, wh.n, /metal|rust|corr/.test(wh.mat) ? 'metal' : 'concrete', [4, 0.7, 0.3], b.owner && b.owner.type === 'sniper' ? 1 : 0.55);
      if (p.distanceTo(eye) < 25) audio.hit(p, 'concrete');
      G.bolts.splice(i, 1); continue;
    }
    b.p.addScaledVector(b.dir, step);
    if (b.life <= 0) { G.bolts.splice(i, 1); continue; }
    fx.bolts.push(b);
  }
}
function segCapsule(o, d, L, cx, cz, y0, y1, r) {
  const n = Math.max(2, Math.ceil(L / 0.25));
  for (let i = 0; i <= n; i++) {
    const t = (i / n) * L, x = o.x + d.x * t, y = o.y + d.y * t, z = o.z + d.z * t;
    if (y < y0 - r || y > y1 + r) continue;
    const dx = x - cx, dz = z - cz, yy = clamp(y, y0, y1) - y;
    if (dx * dx + dz * dz + yy * yy < r * r) return t;
  }
  return -1;
}
function closestTo(o, d, L, p) {
  const t = clamp((p.x - o.x) * d.x + (p.y - o.y) * d.y + (p.z - o.z) * d.z, 0, L);
  return Math.hypot(o.x + d.x * t - p.x, o.y + d.y * t - p.y, o.z + d.z * t - p.z);
}

function bodyCamera() {
  camera.position.set(player.pos.x, player.pos.y + player.eyeH, player.pos.z);
  camera.rotation.set(player.pitch, player.yaw + Math.PI, 0); camera.fov = FOV; camera.updateProjectionMatrix(); camera.updateMatrixWorld();
  vm.holder.visible = true; vm.arms.root.visible = true;
  input.keys.delete('M0'); input.keys.delete('Tfire');
}
let dmgFlash = 0;
function shake(k) { feel.jolt(k); }
function hurtPlayer(dmg, from) {
  if (dmg > 0 && G.scout?.active && !finale && !M6) { dmg *= .5; G.scout.bodyT = 1.4; if (player.shield - dmg <= 0) { G.scout.attacked(); bodyCamera(); shake(.5); } }   // 操控中主角蹲低掩蔽：傷害減半，護盾破了才切回
  if (q.has('god') || player.dead || finale || M6) return;
  if (G.t < G.graceT) dmg *= .2;   // 剛從檢查點回來：先讓人看清楚
  if(G.ground.occupied){G.ground.damage(dmg);G.stats.taken+=dmg;dmgFlash=Math.min(1,dmgFlash+dmg/50);audio.hurt(clamp(dmg/25,.2,1),0);return;}
  if (G.assault.manned) dmg *= .3;   // 沙包和護板擋掉一半以上
  if (G.roofs.on) dmg *= .5;   // 屋頂居高臨下又有沙包：敵人的火力打折，才有時間瞄準
  const hpDmg = player.damage(dmg);
  G.stats.taken += dmg;
  const a = -wrap(Math.atan2(from.x - player.pos.x, from.z - player.pos.z) - player.yaw);
  hud.hurt(a, player.yaw, hpDmg <= 0);
  dmgFlash = Math.min(1, dmgFlash + dmg / 30 + (hpDmg > 0 ? 0.2 : 0));
  audio.hurt(clamp(dmg / 20, 0.2, 1), Math.sin(a));
  shake(0.15);
  if (player.dead) die();
}
player.onShieldBreak = () => audio.shieldBreak();
player.onRecharge = () => audio.shieldRecharge();
player.onStep = (k) => { audio.step(stepSurface(), k); hearNoise(G, player.pos, player.crouchK > .5 ? 3 : player.sprint ? 14 : 8, player.crouchK > .5 ? .08 : .18); };
player.onJump = () => audio.jump();
player.onLand = (k) => { audio.land(k); vm.land(k * 0.5); feel.land(k); shake(k * 0.08); };
player.onSlide = () => { audio.slide(); vm.land(.5); feel.jolt(.1); hearNoise(G, player.pos, 12, .18); };
function stepSurface() { const p = player.pos; if (p.y > 1 || (p.z > 52 && p.x > 10)) return 'metal'; if (p.x < -86 && p.z < -58) return 'gravel'; return 'concrete'; }

function die() {
  audio.music('fail');
  stage = 'dead';
  audio.lowHealth(false);
  setTimeout(() => {
    input.unlock();
    $('resTitle').textContent = '陣亡'; $('resSub').textContent = 'KILLED IN ACTION';
    $('result').style.display = 'flex';
  }, 1600);
}
function respawn() {
  $('result').style.display = 'none';
  // 從檢查點：已清的保留，進行中的整段重來
  const cp = checkpoint;
  clearEnemies(); active = [];
  done.clear(); for (const id of cp.done) markDone(id, true);
  chapter = cp.ch;
  G.journeyState = copyJourney(cp.journey);
  G.mechDone = false; mechWalk = null; hound.root.visible = false;
  crouchToggle = false;
  syncMissionProps(map, encounters, done, pickedItems);
  map.syncTargets?.(encounters, done);
  G.ground.restore(cp.vehicles);G.ground.chapter=chapter;G.ground.done=done;
  G.roofs.enter(chapter); journey?.reset(chapter, done, G); G.assault.enter(chapter, done);
  player.reset(cp.p, cp.yaw); G.graceT = G.t + 3; G.ground.resumeSeat(cp.vehicles); vm.refill(); G.nadeN = cp.nades ?? NADE_START;
  G.field.reset(cp.field);
  G.playerEye.copy(player.eye);
  patrols.reset(done, cp.patrols); patrols.update(0, true);
  const nx = objective();
  if (done.has('G2')) toCockpit();
  else if (nx) { G.objText = nx.obj; hud.obj = guideObj(nx); }
  else {
    const exitId = S.CHAPTERS[chapter - 1].end?.after;
    const exit = done.has(exitId) && encounters.find(E => E.id === exitId && E.ch === chapter);
    G.objText = exit?.mark ? exit.next || exit.obj : '';
    hud.obj = exit?.mark ? markObj(exit) : null;
  }
  if (alarmOn) { alarmOn = false; audio.alarm(false); }
  G.playing = true; stage = 'play';
  // 從標題讀取由 begin 取得滑鼠，避免同一按鍵連續請求兩次。
  if (state === 'play' && !input.touch.on) input.lock();
}

// ---------------------------------------------------------------- 最後一幕：登上蒼焰
function hatchWorld() {
  if (hero.cockpitLocal && hero.bones && hero.bones.torso) { hero.root.updateMatrixWorld(true); return hero.bones.torso.localToWorld(hero.cockpitLocal.clone()); }
  return map.marks.hatch.clone().add(new THREE.Vector3(0, 1.4, 1.8));
}
function updateHatch(dt) {
  if (G.scout.active) { hud.prompt = null; return; }
  if (!done.has('G2')) { hud.prompt = null; return; }
  const ride = journey?.hauler?.hatch, deck = ride || map.marks.hatch, hp = ride || hatchWorld();
  const onDeck = player.pos.y > deck.y - 0.5;
  if (!onDeck && hud.obj?.deck) toCockpit();
  const near = onDeck && Math.hypot(player.pos.x - hp.x, player.pos.z - deck.z) < (ride ? 2.2 : 3.5);
  // 走上胸前平台時艙門打開
  const want = onDeck ? 1 : 0;
  if (want && hatchOpen === 0) { audio.door(hp); for (const [w, t] of S.LINES.hatch) hud.say(w, t, 3); }
  hatchOpen = clamp(hatchOpen + (want ? dt / 2.5 : -dt / 2.5), 0, 1);
  if (hero.hatchOpen) hero.hatchOpen(hatchOpen);
  hud.prompt = near && hatchOpen > 0.9 ? '按 E　進入駕駛艙' : null;
  if (hud.prompt && (input.pressed('KeyE') || input.pressed('Tlock'))) startFinale();
}
function startFinale() {
  G.scout.return();
  finale = { t: 0, from: G.playerEye.clone(), yaw: player.yaw, pitch: player.pitch, to: hatchWorld() };
  player.frozen = true; hud.prompt = null; hud.obj = null; G.objText = ''; G.playing = false;
  audio.music(campaign ? 'lBreak' : 'zIgnite');
  audio.mechBoot(finale.to);
  if (demo) {
    store.set('ch', S.FIRST_MECH); writeSave('checkpoint', { chapter: S.FIRST_MECH });
  } else if (campaign) {
    store.set('ch', Math.max(S.FIRST_MECH, progress()));
    const operations = readSave('operations');
    writeSave('checkpoint', { chapter: S.FIRST_MECH, breakout: true, support: S.escortSupport(operations) });
  }
  else {
    finale.pilot=bootPanel.ignition();
    G.ground.shortcuts.hidden=G.ground.seats.hidden=true;
    touchUI.classList.add('boarding');
    $('fieldOpen').hidden=true; $('tScout').style.display='none';
  }
}
function updateFinale(dt,controls) {
  const F = finale; F.t += dt;
  if(F.pilot) {
    const s=F.pilot,step=bootPanel.advanceIgnition(s,dt);
    if(step==='seated')audio.door(F.to);
    if(step==='key')audio.radio('in');
    if(step==='power')audio.mechBoot(F.to);
    vm.holder.visible=vm.arms.root.visible=false;
    hero.root.visible=s.seat<1;
    journey.hauler.view(s,F,camera,controls,dt);
    if(step==='launch'&&!F.go) {
      F.go=true;
      store.set('ch',S.CHAPTERS.length);
      writeSave('checkpoint',{chapter:S.CHAPTERS.length});
      touchUI.classList.remove('boarding');
      input.reset();
      hero.root.visible=true;
      startMech();
    }
    return;
  }
  // 0～1.2 s：轉頭看向艙口並走近；1.2～2.2 s：跳進去；之後黑畫面＋開機聲，接鋼鐵黃昏
  const a = clamp(F.t / 1.2, 0, 1), b = clamp((F.t - 1.2) / 1.0, 0, 1);
  const fwd = new THREE.Vector3(0, 0, 1);   // 蒼焰面向 −Z，駕駛艙往 +Z 進去
  const front = F.to.clone().addScaledVector(fwd, -1.6).add(new THREE.Vector3(0, 0.2, 0));
  const inside = F.to.clone().addScaledVector(fwd, 1.2);
  const p = F.from.clone().lerp(front, ease(a)).lerp(inside, ease(b));
  p.y += Math.sin(b * Math.PI) * 0.45;
  const tgtYaw = Math.atan2(F.to.x - front.x, F.to.z - front.z) || 0;
  const yaw = lerpA(F.yaw, tgtYaw, ease(a)), pitch = lerp(F.pitch, -0.12, ease(a)) + b * 0.08;
  camera.position.copy(p); camera.rotation.set(pitch, yaw + Math.PI, 0);
  vm.holder.visible = false; vm.arms.root.visible = false;
  const fade = clamp((F.t - 1.7) / 0.6, 0, 1);
  $('fade').style.transition = 'none'; $('fade').style.opacity = fade;
  if (F.t > 2.4 && !F.card) { F.card = true; hud.title('M-07　蒼焰', '系統啟動中……　SYSTEM BOOT', 3.5); }
  if (F.t > 6.2 && !F.go) { F.go = true; startMech(); }
}
// 第 6 章：開蒼焰，每一幀交給 mech6.js；載入失敗就照舊直接接本篇
async function startMech(replayBreakout = false) {
  const boarding = !!finale, fromDrydock = campaign && q.has('fromDrydock');
  const savedEscort = campaign && (resumeSave || boarding || fromDrydock) ? readSave('checkpoint') : null;
  const resumeArrival = fromDrydock && savedEscort?.chapter === S.FIRST_MECH && savedEscort.breakout !== true;
  journey?.hide(); weather?.hide();
  if (storeInterior) storeInterior.visible = false;
  G.ground.suspend();
  touchUI.classList.remove('driving');
  if ($('tScout')) $('tScout').style.display = 'none';
  finale = null; stage = 'mech'; $('fieldOpen').hidden = true; chapter = S.CHAPTERS[chapter - 1].mech ? chapter : (S.FIRST_MECH || 6); G.playing = false; player.frozen = true;
  hud.prompt = null; hud.obj = null; G.objText = ''; clearEnemies(); active = [];
  vm.holder.visible = false; vm.arms.root.visible = false;
  if (progress() < chapter) store.set('ch', chapter);
  try {
    const { startMech: go } = await import('./mech6.js');
    if(!campaign) {
      renderer.toneMappingExposure=1;scene.environmentIntensity=.72;
      world.hemi.color.setRGB(.46,.52,.62);world.hemi.groundColor.setRGB(.25,.23,.20);world.hemi.intensity=.65;
    }
    let config = S.MECH_CONFIGS?.[chapter];
    if (demo) config = S.makeSortie(!boarding);
    else if (campaign) {
      const operations = readSave('operations');
      const saved = (resumeSave || boarding || resumeArrival) && savedEscort?.chapter === chapter ? savedEscort : null;
      const support = S.escortSupport(operations, saved?.support);
      const first = chapter === S.FIRST_MECH;
      const breakout = first && (boarding || replayBreakout || saved?.breakout === true);
      const entry = { chapter, support };
      if (breakout) {
        entry.breakout = true;
        config = S.drydockBreakoutConfig(config, entry);
      } else {
        config = { ...config, support };
      }
      if (!saved) writeSave('checkpoint', entry);
    }
    M6 = await go({ renderer, scene, camera, vScene, vCam, post, world, hero, audio, input, zhud: hud, solid, D, fxl: fx, G, S: config ? { ...S, MECH6: config } : S, $, pause, resumeSave: resumeSave || resumeArrival, readSave, writeSave, saveChapter: (n) => store.set('ch', Math.max(n, progress())), exit: (u) => { location.href = u; } });
    M6.setQuality(quality);
  } catch (e) {
    console.error('[zero] 機體章節載入失敗', e);
    if (!campaign) location.href = '../?zero=1';
    else { $('result').style.display = 'flex'; $('resTitle').textContent = '載入中斷'; $('resSub').textContent = '回標題重試；已解鎖的章節仍保留'; $('cont').style.display = 'none'; }
  }
}
const ease = (t) => t * t * (3 - 2 * t);
const lerpA = (a, b, t) => a + wrap(b - a) * t;

// ---------------------------------------------------------------- 玩家的手榴彈
// G 丟：每章開頭至少 3 顆、最多帶 5 顆（NADE_START／NADE_MAX 在遊戲狀態上面）；敵人身上沒丟完的，倒下時掉在旁邊，走過去自動撿
function playerNade() {
  const d = G.aimDir, eye = G.playerEye;
  const from = eye.clone().addScaledVector(d, 0.45).addScaledVector(_w.set(-d.z, 0, d.x).normalize(), 0.18); from.y -= 0.12;   // 右手出手
  const dir = from.clone().sub(eye), L = dir.length();
  if (solid.ray(eye, dir.divideScalar(L), L + 0.1)) from.copy(eye).addScaledVector(d, 0.05);   // 貼著牆丟：從眼前出手，不穿牆
  const vel = d.clone().multiplyScalar(15).add(_v.set(0, 3.2, 0)).addScaledVector(player.vel, 0.5);
  G.nadeN--;
  G.spawnNade(from, vel, 2.2, null, true);
}
// 炸到人：跟開槍一樣有命中標記、擊倒數
function nadeHits(hp0) {
  let hit = 0, kill = 0;
  for (const [e, h] of hp0) { if (e.hp < h || e.dead) hit++; if (e.dead) kill++; }
  if (!hit) return;
  G.lastHit = G.t; G.stats.hits += hit; G.stats.kills += kill;
  audio.hitmark(kill ? 'kill' : 'hit'); hud.marker(kill ? 'kill' : 'hit');
  if (kill) hud.note(kill > 1 ? `手榴彈　擊倒 ${kill} 個  MULTI KILL` : '擊倒  DOWN', '#7ff3ff');
}
// 倒下的盾兵留下盾牌：按 E 撿起來；手上已經有的話，換成比較完整的那面
function updateShields() {
  if (player.dead || G.scout.active || hud.prompt) return;
  const it = yard.near(player.pos); if (!it) return;
  if (guard.shield && it.shield.k <= guard.k) return;
  hud.prompt = guard.shield ? '按 E 換這面防彈盾' : '按 E 撿起防彈盾';
  if (!input.pressed('KeyE') && !input.pressed('Tlock')) return;
  hud.prompt = null; guard.carry(yard.take(it));
  hud.note(input.touch.on ? '舉盾只能用手槍　點「盾牌」收起' : '舉盾只能用手槍　按 4 收起', '#b9d6dc');
}
function updateLoot() {
  for (const e of G.enemies) {
    if (!e.dead || !(e.nades > 0) || e.dropped) continue;
    e.dropped = true;
    const p = e.pos.clone(); p.y = solid.floorAt(p.x, p.z, p.y + 1) + 0.05;
    // 旁邊 2.5 m 內已經有一堆：併成一堆（標籤才不會疊在一起）
    const L0 = G.loot.find((L) => L.p.distanceTo(p) < 2.5);
    const m = L0 ? L0.m : new THREE.Group();
    for (let i = 0; i < e.nades; i++) { const k = m.children.length, b = new THREE.Mesh(NADE.body, NADE.metal); b.rotation.set(0, k * 1.3, Math.PI / 2); b.position.set(k * 0.09, 0.05, k * 0.06); b.castShadow = true; m.add(b); }
    if (L0) { L0.n += e.nades; continue; }
    m.position.copy(p); scene.add(m);
    G.loot.push({ p, n: e.nades, m });
    if (G.loot.length > 12) scene.remove(G.loot.shift().m);
  }
  if (player.dead) return;
  for (let i = G.loot.length - 1; i >= 0; i--) {
    const L = G.loot[i];
    if (G.nadeN >= NADE_MAX || Math.hypot(L.p.x - player.pos.x, L.p.z - player.pos.z) > 1.6 || Math.abs(L.p.y - player.pos.y) > 1.2) continue;
    const k = Math.min(L.n, NADE_MAX - G.nadeN);
    G.nadeN += k; L.n -= k;
    hud.note(`撿到手榴彈 +${k}`, '#b8e07a'); audio.swap();
    while (L.m.children.length > L.n) L.m.remove(L.m.children[L.m.children.length - 1]);
    if (L.n <= 0) { scene.remove(L.m); G.loot.splice(i, 1); }
  }
}

// ---------------------------------------------------------------- 獵犬機走過
function updateMechWalk(dt) {
  const M = mechWalk; if (!M) return;
  const path = map.marks.mechPath, sp = 5.5;
  const to = path[Math.min(M.i + 1, path.length - 1)], p = hound.root.position;
  _v.subVectors(to, p); _v.y = 0;
  const L = _v.length();
  if (L < 1 && M.i < path.length - 2) M.i++;
  else if (L < 1) { hound.root.visible = false; mechWalk = null; const [w, t, now] = S.LINES.mech.at(-1); hud.say(w, t, 3.4, now); audio.radio('in'); return; }
  const vel = _v.normalize().multiplyScalar(sp);
  p.addScaledVector(vel, dt);
  const heading = Math.atan2(vel.x, vel.z);
  const bearing = wrap(Math.atan2(player.pos.x - p.x, player.pos.z - p.z) - heading);
  M.t += dt;
  // 走過玩家後逐漸轉回行進方向，讓骨架自己帶動髖部和支撐腳。
  const torsoYaw = heading + Math.sin(bearing) * (.48 + .12 * Math.sin(M.t * .5));
  hound.animate(dt, { vel, grounded: true, boost: 0, torsoYaw, pitch: -0.1, thrust: 0, aim: null, lookAt: Math.abs(bearing) < 2 ? G.playerEye : null, lean: 0 });
  if (hound.footfall) {
    const foot = hound.bones[hound.footfall > 0 ? 'ankleR' : 'ankleL'].getWorldPosition(_w);
    foot.y -= hound.motion.ankleY * hound.scale;
    audio.enemyStep(foot, 1.3);
    shake(clamp(1 - foot.distanceTo(player.pos) / 90, 0, 1) * 0.5);
    fx.puff(foot, [0.4, 0.38, 0.35], 3);
  }
}

// ---------------------------------------------------------------- 流程
let state = 'title';
function renderChapters() {
  const nx = q.has('all') ? S.CHAPTERS.length : progress();
  $('chapters').innerHTML = demo ? '<button class="chp next" data-c="2"><span>直接駕駛蒼焰</span></button><button class="chp" data-c="1"><span>從步兵序章開始</span></button>' : S.CHAPTERS.map((C) => `<button class="chp${C.n > nx ? ' lock' : ''}${C.n === nx ? ' next' : ''}" data-c="${C.n}"${C.n > nx ? ' disabled' : ''}><b>${han(C.n)}</b><span>${C.name}</span></button>`).join('');
  if (replayRoute) {
    const button=$('chapters').querySelector('button');
    button.querySelector('span').textContent=replayRoute==='pier'?'出擊・碼頭救援':'出擊・空中攔截';
  }
  if ($('campaignResume')) {
    const saved = readSave('checkpoint');
    $('campaignResume').hidden = !saved || !S.CHAPTERS[saved.chapter - 1];
    $('campaignResume').textContent = saved?.breakout === true ? '從突圍檢查點繼續' : '繼續';
    $('campaignResume').onclick = () => { const cp = readSave('checkpoint'); if (cp && S.CHAPTERS[cp.chapter - 1]) { resumeSave = true; launch(cp.chapter); } };
  }
  if ($('replayBreakout')) {
    $('replayBreakout').hidden = demo || nx < S.FIRST_MECH;
    $('replayBreakout').onclick = () => { resumeSave = false; launch(S.FIRST_MECH, true); };
  }
}
if (campaign && $('storyHandoff')) {
  $('storyHandoff').hidden = demo || q.get('from') !== 'mech';
}
renderChapters(); titleType(S.CHAPTERS.map((c) => c.name), '繼續機甲序章修船棚突圍陣亡載入中斷');
loading.ready();
if (!demo) preloadShots(S.INTRO);
$('chapters').style.display = 'flex';
$('chapters').addEventListener('click', (ev) => {
  const b=ev.target.closest('.chp');
  if (!b || b.disabled) return;
  resumeSave=!!replayRoute && +b.dataset.c===S.FIRST_MECH;
  writeSave('checkpoint',resumeSave ? { chapter:S.FIRST_MECH, section:'distress', route:replayRoute } : null);
  launch(+b.dataset.c);
});
document.addEventListener('mouseover', (ev) => { const b = ev.target.closest('.chp:not(.lock), .btn'); if (b && !b.contains(ev.relatedTarget)) audio.ui('hover'); });
document.addEventListener('click', (ev) => { if (ev.target.closest('.btn, .chp')) audio.ui('click'); });
for (const k of ['pointerdown', 'keydown']) addEventListener(k, () => audio.unlock(), { once: true });
audio.music(campaign && !demo ? 'lTheme' : 'zTheme');
$('resume').addEventListener('click', resume);
$('quit').addEventListener('click', toTitle);
$('menu').addEventListener('click', toTitle);
$('cont').addEventListener('click', respawn);
input.onLockChange = (locked) => {
  if (!locked && state === 'play' && (stage === 'play' || M6) && !input.touch.on && !finale && !M6?.holdsInput) pause();
};
const touchUI = $('touch');
$('touchPause').onpointerdown = (e) => {
  e.preventDefault();
  if ((!finale||finale.pilot) && !M6?.holdsInput) pause();
};

function launch(n, replayBreakout = false) {
  audio.unlock();
  $('title').inert = true;  // 避免按空白或 Enter 略過序幕時觸發藏在後面的選關按鈕
  $('title').classList.add('hide');
  G.stats = { shots: 0, hits: 0, kills: 0, heads: 0, taken: 0, time: 0 };
  if (campaign && !demo) {
    patrols.encounters = [...encounters, ...(S.OUTPOSTS || [])];
  }
  if (!demo && n === 1 && !resumeSave && !q.has('x') && !q.has('ch')) intro(() => begin(n)); else begin(n, replayBreakout);
}
function intro(then) {
  prologue($('intro'), S.INTRO, then, () => audio.ui('stage'));
}
function begin(n, replayBreakout = false) {
  watch?.start(resumeSave,performance.now());
  frameTitle(camera, false);
  n = clamp(Math.floor(n) || 1, 1, S.CHAPTERS.length);
  chapter = n;
  if (S.CHAPTERS[n - 1].mech) {
    state = 'play'; input.enabled = true; if (!input.touch.on) input.lock();
    touchUI.style.display = input.touch.on ? 'block' : 'none';
    startMech(replayBreakout); return;
  }
  const saved = resumeSave ? readSave('checkpoint') : null, foot = saved?.chapter === n ? saved.foot : null;
  const ids = foot && new Set(encounters.filter(e => e.ch <= n).map(e => e.id));
  const restore = foot && foot.layout === (S.LAYOUT||'zero-v1') && Array.isArray(foot.p) && foot.p.length === 3 && foot.p.every(Number.isFinite) && Math.max(Math.abs(foot.p[0]), Math.abs(foot.p[2])) < (S.FOOT_EXTENT || 140) && (foot.p[1] >= 0 || !campaign && belowStreet(...foot.p)) && foot.p[1] < 40 && Number.isFinite(foot.yaw) && Array.isArray(foot.done) && foot.done.every(id => ids.has(id));
  startChapter(n, !campaign || !restore);
  if (campaign || resumeSave) {
    if (campaign && n === 1 && !resumeSave) {
      writeSave('operations', {});
      writeSave('arrival', null);
      writeSave('choice', null);
    }
    if (restore) {
      checkpoint = { p: new THREE.Vector3(...foot.p), yaw: foot.yaw, done: foot.done, ch: n, nades: clamp(foot.nades || 0, 0, NADE_MAX), patrols: foot.patrols, field: foot.field, vehicles: foot.vehicles, journey: copyJourney(foot.journey) };
      // 舊存檔從後巷開始，保留已脫離工場的進度。
      if (!campaign && !foot.done.includes('A') && (n>1 || foot.done.includes('B') || foot.p[0]>-95)) checkpoint.done.push('A');
      // 舊版的檢查點在下層，重建後同一階段的升降台已經到頂。
      if (!campaign && !foot.journey && n === 5 && foot.done.includes('G4') && foot.p[1] < 12) {
        if (foot.done.includes('G2')) { checkpoint.p.set(40, 12.4, 96); checkpoint.yaw = 0; }
        else { checkpoint.p.set(16.5, 12.4, 85); checkpoint.yaw = Math.PI / 2; }
      }
      pickedItems.clear(); for (const id of Array.isArray(foot.picked) ? foot.picked : []) if (map.items[id]) pickedItems.add(id);
      respawn();
      for (const k of Object.keys(G.stats)) if (Number.isFinite(saved.stats?.[k])) G.stats[k] = Math.max(0, saved.stats[k]);
    }
    if(campaign)vm.swap('smg');
  }
  audio.music(footMusic(n));
  saveFoot();
  if (q.has('final')) {
    for (const E of encounters) done.add(E.id);
    G.roofs.enter(chapter);journey?.reset(chapter,done,G);G.assault.enter(chapter,done);
    player.reset(new THREE.Vector3(14, 0, 90), 0); toCockpit();
  }
  state = 'play'; stage = 'play'; G.playing = true;
  input.enabled = true;
  if (!input.touch.on) input.lock();
  touchUI.style.display = input.touch.on ? 'block' : 'none';
  $('fade').style.opacity = 0;
}
function pause() {
  if (state !== 'play') return;
  if(watch?.rows){
    watch.suspend();$('watchLog').textContent=timing(watch,chapter);
  }
  state = 'paused'; M6?.setPaused?.(true); $('pause').style.display = 'flex'; audio.setPaused(true); input.reset();
}
function resume() {
  $('pause').style.display = 'none'; M6?.setPaused?.(false); audio.setPaused(false);
  if (!input.touch.on && !M6?.holdsInput) input.lock();
  state = 'play'; clock.getDelta();
}
function toTitle() {
  watch?.flush();
  touchUI.classList.remove('boarding','rail','escape');
  G.railInput=null;
  journey?.hide(); weather?.hide();
  if (storeInterior) storeInterior.visible = false;
  G.ground.suspend();
  touchUI.classList.remove('driving');
  $('tJump').textContent = '跳';
  fieldMap.close();
  if (M6 || stage === 'mech') { location.href = demo ? '../demo/' + (q.has('mute') ? '?mute' : '') : location.pathname; return; }   // 第 6 章換了整套機體系統：直接重新載入回標題
  $('pause').style.display = 'none'; $('result').style.display = 'none';
  audio.setPaused(false); audio.lowHealth(false); if (alarmOn) { alarmOn = false; audio.alarm(false); }
  input.unlock(); input.enabled = false; touchUI.style.display = 'none';
  clearEnemies(); G.playing = false; state = 'title';
  renderChapters(); audio.music(campaign && !demo ? 'lTheme' : 'zTheme');
  $('title').inert = false;
  $('title').classList.remove('hide');
}

// ---------------------------------------------------------------- 主迴圈
const clock = new THREE.Clock();
let titleT = 0, crouchToggle = false, slideK = 0, fovNow = FOV, firing = 0;
const frameGate = new FrameGate();
const FPS = q.has('fps') ? +q.get('fps') : 60, pace = new RefreshGate(); window.__pace = pace;   // 沒指定 fps：配合螢幕更新率
const speed = autoQuality({ gl: renderer.getContext(), store, set: setQuality, level: () => store.get('q', 1), playing: () => state === 'play', limit: FPS || 60 });
window.__speed = speed;
function frame(now = performance.now()) {
  requestAnimationFrame(frame);
  if (document.hidden || state === 'paused') { clock.getDelta(); input.endFrame(); return; }
  if (state === 'title' || q.has('fps') ? !frameGate.ready(now, state === 'title' ? 30 : FPS) : !pace.ready(now)) return;
  speed.frame(now, renderer.info);
  spare.tick(now);
  grounded.tick(.016, camera.position);
  const rdt = Math.min(0.05, clock.getDelta()), dt = rdt * (stage === 'mech' ? 1 : brawl.scale(rdt) * (!campaign && journey?.road?.timeScale || 1) * (journey?.hauler?.timeScale ?? 1) * (journey?.night?.timeScale ?? 1) * (journey?.cold?.timeScale ?? 1));   // 擊倒的停頓、最後一人的慢動作
  if (state === 'paused') { input.endFrame(); return; }
  if(watch&&state==='play'){
    const combat=stage==='mech'?M6?.combat?.phase==='fight':hud.inCombat;
    const kind=stage==='dead'||(stage==='mech'&&!M6)?null:G.railInput?'rescue':finale?'operation':combat?'combat':'travel';
    watch.tick(now,chapter,kind,input.keys.size>0);
  }
  G.t += dt;
  titleLighting.set(state === 'title');
  if (titlePilot) titlePilot.root.visible = state === 'title';
  titleHero.root.visible = state === 'title'; hero.root.visible = state !== 'title';
  if (state === 'title') {
    // 標題：鏡頭慢慢繞著機庫裡的蒼焰
    titleT += dt * 0.08;
    const c = titleHero.root.position;
    titleHero.animate(dt, titleIdle);
    const b = titleHero.bones;
    b.shoulderR.rotation.set(campaign ? -.35 : -.08, .08, .13);
    b.elbowR.rotation.x = campaign ? -.56 : -.16;
    b.head.rotation.set(campaign ? .08 : .21, campaign ? .29 : -.32, 0);
    frameTitle(camera, true);
    // 前傳以修理工視線仰看機庫。續作從另一側看兩輛撤離車準備出發。
    camera.position.set(c.x + (campaign ? -13 : 9) + Math.sin(titleT) * (campaign ? .6 : .12), campaign ? 5 : .87, c.z - (campaign ? 19 : 15.5));
    camera.lookAt(c.x, campaign ? 8.6 : 10.6, c.z);
    vm.holder.visible = false; vm.arms.root.visible = false;
    world.followShadow(camera.position); world.update(dt); fx.update(dt);
    post.render(clock.elapsedTime); hud.draw(dt, null);
    input.endFrame(); return;
  }
  frameTitle(camera, false);
  // 機甲戰的場地大、要看得遠；座艙模型也跟著簡化
  const big = stage === 'mech'; lightest.far = big ? 700 : 260; lightest.haze = big ? .0011 : .0024; lightest.grain = big ? 1 : .08; lightest.cockpit = big ? vScene : null; lightest.alive = () => (M6?.combat?.enemies || []).map((e) => e.m.root);
  if (M6?.cockpit) M6.cockpit.economy = lightest.on;
  if (stage === 'mech') { lightest.update(camera.position); if (M6) M6.tick(dt); input.endFrame(); return; }   // 第 6 章（載入中先停在黑畫面）
  const c = input.state(dt), K = input.keys;
  const road=!campaign&&journey?.road,onRoad=!!(road&&(road.active||road.booting)&&stage!=='mech'),inCab=onRoad||!!(!campaign&&chapter===1&&stage==='play'&&G.journeyState.train&&!G.journeyState.train.docked);
  const onTruck=!!journey?.hauler?.active;   // 拖車上：地圖、叫車、日誌都用不到
  if(input.touch.on&&touchUI.classList.contains('rail')!==inCab){
    touchUI.classList.toggle('rail',inCab);
  }
  touchUI.classList.toggle('escape',onRoad);
  if(!inCab&&!onTruck&&!demo&&stage==='play'&&!finale&&!player.dead&&input.pressed('KeyK')){G.ground.openMenu();input.endFrame();return;}
  if(!inCab&&!onTruck&&!demo&&stage==='play'&&!finale&&!player.dead&&input.pressed('KeyJ')){G.ground.reader.open(G.ground.historyId());input.endFrame();return;}
  if (stage === 'play' && !finale && !onRoad && !onTruck && input.pressed('KeyM')) { showFieldMap(); input.endFrame(); return; }
  if (c.pause && (!finale||finale.pilot)) { pause(); input.endFrame(); return; }
  if (!inCab && !G.scout.active && (input.pressed('KeyC') || input.pressed('Tod') || input.pressed('ControlLeft') && player.sprintK > .5)) { const low = player.slide(); crouchToggle = input.pressed('ControlLeft') ? false : low || !crouchToggle; }
  if (player.sprintK > .95 && !store.get('slidetip', 0) && stage === 'play') { store.set('slidetip', 1); hud.note(input.touch.on ? '跑步中點蹲　滑鏟' : '跑步中按 C　滑鏟', '#7ff3ff'); }
  vm.far = !!G.roofs.on; post.gain = vm.far && vm.scoped ? 1.55 : 1;   // 屋頂開鏡：放大、集光，看得清楚街上的人
  G.scout.locked = droneLocked(campaign, chapter, G.journeyState, done) || !!G.assault.cab && !!G.assault.manned; { const spare = !campaign && chapter === 2; G.scout.repair = spare ? 5 : 0; G.scout.tough = spare ? .55 : 1; }   // 第二章整條街都在打它：耐打一點，車上有備品修得快
  if (input.touch.on) $('tScout').style.visibility = G.scout.locked ? 'hidden' : '';
  if (stage === 'play' && !finale && !player.vault && !inCab && !G.ground.occupied && (input.pressed('KeyN') || input.pressed('Tscout'))) { const flown = G.scout.active; G.scout.toggle(); if (flown) bodyCamera(); }
  // 夜視鏡：過場、無人機鏡頭、陣亡時收起來，回到第一人稱自動恢復
  if (stage === 'play' && !finale && !demo && !player.dead && !G.scout.active && (input.pressed('KeyB') || input.pressed('Tnvg'))) G.nvg.toggle();
  if (G.scout.escort && (inCab || G.ground.occupied)) G.scout.return();
  const run = K.has('ShiftLeft') || K.has('ShiftRight') || K.has('Tboost');
  if (run && c.my > 0.3 && player.slideT <= 0) crouchToggle = false;
  firing = K.has('M0') || K.has('Tfire') || input.pressed('M0') ? .3 : firing - dt;   // 開火優先：按著衝刺也會先把槍舉起來打
  const lookK = vm.scoped ? vm.scopeFov / FOV * 1.1 : 1 - vm.ads * 0.3;
  let ctl = { mx: c.mx, my: c.my, lookX: c.lookX * lookK, lookY: c.lookY * lookK, jump: c.jump, sprint: run && !vm.scoped && firing <= 0, crouch: crouchToggle || K.has('ControlLeft'), ads: K.has('M2') || K.has('Tmsl') };
  if (window.__botCtl) ctl = { mx: 0, my: 0, lookX: 0, lookY: 0, jump: false, sprint: false, crouch: false, ads: false, ...window.__botCtl };   // 測試腳本用：自動走路
  if (guard.up) { ctl.slow = guard.slow; ctl.sprint = false; }
  if (stage === 'play' && !finale) {
    G.railInput=inCab?ctl:null;
    if(inCab) {player.frozen=true;vm.scoped=false;vm.ads=0;crouchToggle=false;}
    G.stats.time += dt;
    G.scout.update(dt, { ...ctl, up: K.has('Space') || K.has('Tjump'), down: K.has('KeyC') || K.has('ControlLeft') || K.has('Tod') });
    if (!inCab && !player.vault) G.ground.controls(dt,ctl);
    if (input.touch.on && touchUI.classList.contains('driving') !== G.ground.occupied) {
      touchUI.classList.toggle('driving', G.ground.occupied);
      $('tJump').textContent = G.ground.occupied ? '煞車' : '跳';
    }
    journey?.update(dt, G, chapter, done, input, active); G.assault.drive(dt); { const on = !!G.assault.manned; if (mounted && !on && !player.dead) bodyCamera(); mounted = on; }
    player.update(dt, G.scout.active || G.ground.occupied ? { mx: 0, my: 0, lookX: 0, lookY: 0, crouch: player.crouchK > .5 } : ctl);
    G.ground.blockFoot(player);
    // 後座造成的鏡頭上揚（大部分會回來）
    player.pitch = clamp(player.pitch + feel.update(dt), -1.45, 1.45);
  }
  // 鏡頭
  if (!finale) {
    const eyeY = player.pos.y + player.eyeH;
    const bob = inCab ? 0 : player.grounded ? Math.sin(player.stepPh * Math.PI * 2) * 0.025 * Math.min(1, player.moveK) * (1 - vm.ads * 0.8) : 0;
    let yaw = player.yaw + feel.y, pitch = player.pitch + feel.p;
    // 狙擊鏡晃動（屏息幾乎不動）
    if (vm.scoped) { const k = vm.holding ? 0.1 : 1 + player.stam; yaw += Math.sin(G.t * 0.9) * 0.0035 * k + Math.sin(G.t * 2.3) * 0.0012 * k; pitch += Math.sin(G.t * 1.3) * 0.003 * k; }
    slideK += ((player.slideT > 0 ? 1 : 0) - slideK) * (1 - Math.exp(-dt * 12));
    camera.position.set(player.pos.x, eyeY + Math.abs(bob) + feel.dip, player.pos.z);
    camera.rotation.set(pitch + feel.noise(0), yaw + Math.PI + feel.noise(1), bob * 0.3 + (vm.camRoll || 0) + player.vaultLean * .038 + feel.roll + slideK * .045 + feel.noise(2) * .6);
    G.playerEye.set(player.pos.x, eyeY, player.pos.z);
    if (player.dead) { camera.position.y = player.pos.y + 0.35; camera.rotation.z = 0.7; }
  } else updateFinale(dt,c);
  // FOV：舉槍放大（長槍：進鏡才放大）
  const W = vm.W, fovT = lerp(FOV, vm.scoped ? vm.scopeFov : W.fov, vm.cur === 'rifle' ? (vm.scoped ? 1 : vm.ads * 0.2) : vm.ads) + player.sprintK * 4 + slideK * 6;
  fovNow = vm.scoped ? fovT : lerp(fovNow, fovT, 1 - Math.exp(-dt * 18)); camera.fov = fovNow + feel.fov;
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld();
  // 武器
  if (stage === 'play' && !finale && !player.dead && !G.scout.active && !G.ground.occupied && !inCab && !mounted && !journey?.hauler?.filming) {
    if (!player.vault && (input.pressed('KeyG') || input.pressed('Tnade'))) { if (G.nadeN <= 0) hud.note('沒有手榴彈了', '#8aa3ab'); else if (vm.throwNade()) audio.throw(); }
    if (input.pressed('Digit4') || input.pressed('Tguard')) { if (guard.shield) guard.toggle(); else hud.note('還沒有防彈盾　打倒拿盾的敵人就能撿', '#8aa3ab'); }
    guard.update(dt);
    const interact = !!hud.prompt && (K.has('KeyE') || K.has('Tlock') || input.pressed('KeyE') || input.pressed('Tlock'));
    // 快點可能在同一幀內按下又放開。
    const trigger = K.has('M0') || K.has('Tfire') || input.pressed('M0') || input.pressed('Tfire');
    const striking = brawl.update(dt, input.pressed('M0') || input.pressed('Tfire'), !player.vault && vm.nadeT < 0 && vm.swapT < 0 && !vm.scoped);
    const shot = vm.update(dt * (journey?.night?.gunTime ?? 1), { interact, fire: !player.vault && trigger && !striking, ads: !player.vault && ctl.ads, reload: c.reload || input.pressed('Tshield'), swap: input.pressed('KeyQ') || input.pressed('Tcannon'), swapTo: input.pressed('Digit1') ? 'rifle' : input.pressed('Digit2') ? 'pistol' : input.pressed('Digit3') ? 'smg' : null, hold: run }, player, { x: c.lookX, y: c.lookY });
    if (shot) playerShoot(shot);
    if (vm.nadeGo) playerNade();
  } else if (player.dead || inCab || mounted) { vm.holder.visible = false; vm.arms.root.visible = false; if (mounted) { vm.scoped = false; vm.ads = 0; } }
  if (guard.shield && !vm.arms.root.visible) guard.shield.root.visible = false;
  if (guardBtn) guardBtn.style.display = guard.shield ? '' : 'none';
  yard.tick(dt);
  // 視角場景的光：在陰影裡嗎（往太陽方向打一條線）
  const inShade = !!solid.ray(G.playerEye, world.lightDir, 80);
  G.ground.cameraOverride();
  if (onRoad) road.camera(camera, dt);
  if (G.scout.active) {
    G.scout.camera(camera, dt); vm.holder.visible = false; vm.arms.root.visible = false; vm.scoped = false; vm.ads = 0;
    if (K.has('M0') || K.has('Tfire')) { const shot = G.scout.fire(camera); if (shot) scoutShoot(shot); }
    G.scout.aim(dt, camera, ctl.ads);
  }
  const film = !finale && !!journey?.hauler?.film(camera, dt); if (film) { vm.holder.visible = vm.arms.root.visible = vm.scoped = false; vm.ads = 0; }   // 拖車上的短鏡頭
  G.scout.guns?.update(dt, G.scout); post.u.sensor.value = G.scout.active && !film ? 1 : 0;
  nightEyes(dt, film, inCab || G.ground.occupied);
  if (vm.scoped) { const d = camera.getWorldDirection(new THREE.Vector3()); const h = shotRay(G.playerEye, d, 400); G.scopeRange = h ? h.t : 0; }   // 測距跟子彈用同一條射線
  // 敵人、光彈、手榴彈、遭遇戰（敵人會讀玩家準心方向、是不是正在用瞄準鏡）
  camera.getWorldDirection(G.aimDir); G.ads = vm.ads;
  if(!finale?.pilot){patrols.update(dt); updateInfantry(G, dt);}
  for(const e of G.enemies)G.ground.blockFoot(e);
  updateBolts(dt);
  updateGrenades(dt);
  D.update(dt); placer.update(camera, performance.now() / 1000);
  if (stage === 'play' && !finale) {
    if(!G.ground.occupied){updateEncounters();updateHatch(dt);updateMissions(dt);G.assault.update(dt,{use:input.pressed('KeyE')||input.pressed('Tlock'),fire:K.has('M0')||K.has('Tfire')||!!ctl.fire,ctl,camera});updatePickup();updateLoot();G.field.update(input);updateShields();journey?.assist?.(dt,G,input,done);G.roofs.update(dt,G,chapter,input.pressed('KeyE')||input.pressed('Tlock'),!inCab&&!onTruck&&!G.scout.active);}
    else hud.prompt=null;
    if (!demo&&!finale) G.ground.update(dt,chapter,done);
    if(inCab||onTruck)G.ground.shortcuts.hidden=true;
    if (input.touch.on && hud.prompt) hud.prompt = hud.prompt.replace('按住 E','按住互動').replace('按 E','點互動');
  }   // updateHatch 每幀先清提示，任務的「按 E」要排在它後面
  updateFoes();
  updateGuide(dt);
  updateMechWalk(dt);
  // 後製：受傷、低血量
  dmgFlash *= Math.exp(-dt * 4);
  post.u.damage.value = Math.min(1, dmgFlash * 0.8);
  post.u.danger.value = player.hp < 35 && !player.dead ? 0.6 : 0;
  audio.lowHealth(player.hp < 35 && !player.dead && stage === 'play');
  audio.setListener(camera.position, camera.getWorldDirection(_w));
  audio.breath(player.stam);
  let scenic = false, threat = false;
  if (stage === 'play' && !finale && !player.dead) {
    threat = onRoad || player.hurtT < 2 || G.enemies.some(e => !e.dead && (e.state === 'combat' || e.sees) && e.pos.distanceToSquared(player.pos) < 95 * 95);
    scenic = scenicMusic.update(dt,player.pos,G.kitano?.bounds,threat);
    audio.music(footMusic(chapter, scenic));
  }
  audio.setIntensity(scenic ? .22 : (threat || active.some(a => a.E.fight)) ? 1 : 0.3);
  if (stage !== 'mech') {
    weather?.tick(dt,chapter,camera.position,quality);
    journey?.hauler?.light(scene,world);
    if (storeInterior) storeInterior.visible = Math.abs(camera.position.x+46)<32 && Math.abs(camera.position.z+42)<24;
  }
  world.followShadow(camera.position);
  world.update(dt);
  fx.update(dt, true);
  vm.light(camera, world.lightDir, null, inShade, dt);
  if (lightVolume) handLight();
  if (journey?.hauler?.shade) { const k = journey.hauler.shade; vScene.environmentIntensity *= 1 - .72 * k; vm.hemi.intensity *= 1 - .6 * k; }
  lightest.update(camera.position);
  post.u.speed.value = onRoad ? road.blur() : 0;
  if (onRoad) road.mirror(renderer, scene);
  else if (stage === 'play' && chapter === 4) road?.prime?.(renderer, scene, lightest.on ? (o) => lightest.cheapen(o) : null);
  post.render(clock.elapsedTime);
  G.contacts.update(dt, G, camera);
  if(finale?.pilot)bootPanel.drawIgnition(hud,finale.pilot,input.touch.on);
  else if(film)hud.blank();
  else hud.draw(dt, G);
  input.endFrame();
}
if (lowGPU) shrinkScene(512, scene, vScene);
// 著色器先在讀取畫面背景編好。燈的數量要跟實際遊玩一樣（標題的兩盞聚光燈關掉），不然進關卡又要整批重編，畫面會頓一兩秒
const warmCast = []; let mounted = false;   // mounted＝正在操作架好的機槍
async function warmShaders() {
  titleLighting.set(false); journey?.train?.prepare(G, true); journey?.blockade?.prepare(G); journey?.ward?.prepare(G); G.vScene = vScene; journey?.road?.prepare(G); if (journey?.road?.set) journey.road.set.root.visible = true; journey?.hauler?.warm(G, true);
  // 每種敵人各擺一個進場景一起編，編完收起來（留著參照，著色器才不會被回收）
  const before = new Set(scene.children);
  warmCast.push(...['trooper', 'officer', 'heavy', 'sniper', 'shield'].map((type) => new Trooper(G, { type, x: 0, z: 0 })), new Drone(G, { x: 0, z: 0 }));
  journey?.cold?.warm(warmCast[1]);   // 結凍的外殼也先編好，第一次凍住人才不會停一下
  const cast = scene.children.filter((o) => !before.has(o));
  const riot = new Shield(1); riot.glass.material = guard.clearM; vScene.add(riot.root); warmCast.push(riot);
  const back = renderer.getRenderTarget(); renderer.setRenderTarget(post.composer.renderTarget1);
  // 高畫質的環境遮蔽要用法線：自己拼的看板沒帶法線會整塊變黑
  scene.traverse((o) => { const g = o.isMesh && !o.material.transparent && o.geometry; if (g?.attributes?.position && !g.attributes.normal) g.computeVertexNormals(); });
  const jobs = [renderer.compileAsync(scene, camera), renderer.compileAsync(vScene, vCam)];
  if (journey?.night) { journey.night.spot(G, true); jobs.push(renderer.compileAsync(scene, camera)); journey.night.spot(G, false); }
  if (journey?.road?.set) journey.road.set.root.visible = false; journey?.hauler?.warm(G, false);
  renderer.setRenderTarget(back); scene.remove(...cast); vScene.remove(riot.root);
  await Promise.race([Promise.all(jobs), new Promise((r) => setTimeout(r, 15000))]);
}
if (!q.has('nowarm')) { const t0 = performance.now(); await loading.step(.96, '準備畫面'); await warmShaders(); console.log('[zero] 著色器', Math.round(performance.now() - t0), 'ms', renderer.info.programs.length); }
spare.arm();
frame();
if (!demo && q.has('ch')) launch(+q.get('ch'));
