// 鋼鐵黃昏 IRON DUSK：主程式
//   流程：標題（機體展示鏡頭＋選關）→ 開機（擋板升起）→ 戰鬥（一關）→ 暫停／結算 → 下一關
//   ?show=… 或 ?free 會改載入 preview.js（美術／動作預覽）
import { briefCard, han } from './chapter-card.mjs?v=4';
import { titleScreen, titleType } from './title-screen.mjs?v=5';
import * as THREE from 'three';
import { FLIGHT, flightRush } from './flight.mjs';
import { frameTitle, createFieldTitle } from './title-visual.mjs?v=3';
import { createTitleHarbor } from './title-harbor.mjs?v=4';
import { qualityLevel, pixelRatio, FrameGate } from './runtime.js';
import { RefreshGate } from './frame-rate.mjs';
import { releaseOnLeave } from './leave-page.mjs';
import { LiteMode } from './lite-mode.mjs';
import { autoQuality } from './auto-quality.mjs';
import { ScenicMusic } from './scenic-music.mjs';
import { HistoryReader } from './kobe-history.mjs';
import { createHistoryPlaques } from './kobe-history-plaques.mjs';
import { CODA_START, CODA_STOPS, CODA_BYPASS, CODA_CHASE, CODA_ARCHIVE, CODA_SCENES, codaApproach, codaStationPoint, codaStations } from './harbor-coda.js?v=6';
import { HarborAirBattle } from './harbor-air.mjs?v=5';
import { KillCam } from './killcam.mjs?v=1';
import { HarborCinematic } from './harbor-cinematic.mjs?v=1';
import { LESSONS } from './tutorial.mjs?v=2';
import { ViewWheel } from './view-wheel.mjs?v=1';
import { MechFeel } from './mech-feel.mjs?v=1';

const q = new URLSearchParams(location.search);
const taipei = q.get('campaign') === 'taipei';
const kl = q.get('campaign') === 'kl';
const simulation = q.get('campaign') === 'sim';
const selectable = kl || simulation;
const unit = selectable ? q.get('unit') : null;
const falconPilot = taipei || unit === 'falcon';
const ikaruga = q.get('campaign') === 'ikaruga' || unit === 'ikaruga';
const sideStory = taipei || ikaruga || selectable;
// 大檔案（貼圖、HDR、模型）改從 jsDelivr 下載，網站主機給大檔很慢；不能用時照舊從本站（見 cdn.js）
if (!selectable || ['cangyan','falcon','ikaruga'].includes(unit)) {
  try { const f = await (await import('./cdn.js?v=6')).useCDN(); if (f) THREE.DefaultLoadingManager.setURLModifier(f); } catch (e) {}
  if (q.has('show') || q.has('free')) await import('./preview.js');
  else await game();
}

async function game() {
  const { loadAssets, World } = await import('./env.js');
  const { Mech, loadHeroMech, initMechMaterials, SEE } = await import('./mechs.js');
  const { Post } = await import('./post.js');
  const { Cockpit } = await import('./cockpit.js');
  const { Input } = await import('./input.js');
  const { Player, WEIGHT } = await import('./player.js');
  const { BAY, overBay } = await import('./battlefields.js');
  const { Combat: KobeCombat, STAGES: kobeStages, prepareStages, stageWeight } = await import('./combat.js');
  const { setRoute } = await import('./encounter.js');
  const { HUD } = await import('./hud.js');
  const { Audio: Sound, chapterScore } = await import('./audio.js');
  const clamp = THREE.MathUtils.clamp;
  const $ = (id) => document.getElementById(id);

  const falcon = falconPilot ? await import('./taipei/falcon.mjs') : null;
  const leftWing = ikaruga ? await import('./ikaruga/loadout.mjs') : null;
  const Combat = leftWing?.IkarugaCombat || falcon?.FalconCombat || KobeCombat;
  const selectableStages = simulation ? (await import('./sim/campaign.mjs')).SIM_STAGES
    : kl ? (await import('./kl/campaign.mjs')).KL_STAGES : null;
  const STAGES = selectableStages ? prepareStages(selectableStages.map(stage => ({...stage,pilot:ikaruga ? '斑鳩' : falconPilot ? '白隼' : '蒼焰'})))
    : taipei ? prepareStages((await import('./taipei/campaign.mjs')).TAIPEI_STAGES)
    : ikaruga ? prepareStages((await import('./ikaruga/campaign.mjs')).IKARUGA_STAGES) : kobeStages;
  // ---------------------------------------------------------------- 畫面
  const canvas = $('gl');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
  releaseOnLeave(renderer, () => [scene, cockScene]);
  renderer.setSize(innerWidth, innerHeight);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(70, innerWidth / innerHeight, 1.0, 12000);
  const cockScene = new THREE.Scene();
  const cockCam = new THREE.PerspectiveCamera(70, innerWidth / innerHeight, 0.05, 20);

  const loading = titleScreen();
  const basin = taipei ? await import('./taipei/basin.mjs') : null;
  const valley = kl ? await import('./kl/valley.mjs') : null;
  const [A, heightSource] = await Promise.all([
    loadAssets(renderer, p => { loading.step(p * .72); }, true, !sideStory, !sideStory || kl || (ikaruga && !selectable)),
    basin ? basin.loadBasin() : valley ? valley.loadValley().catch(()=>()=>0) : null,
    (!sideStory || unit==='cangyan') ? loadHeroMech() : null,
  ]);
  await loading.step(.74, '建立戰區');
  initMechMaterials(A);
  const world = new World(renderer, scene, A, taipei ? {city:false, terrainSegments:180, heightSource, terrainSurface:basin.basinSurface} : valley ? {city:false,terrainSegments:180,heightSource,terrainSurface:valley.valleySurface} : ikaruga || simulation ? {city:false,terrainSegments:simulation?64:180,heightSource:()=>0} : undefined);
  const expedition = sideStory && !simulation;
  const [lighting, district, music] = expedition ? await Promise.all([
    import('./district-light.mjs'), import('./district-brief.mjs'), import('./district-score.mjs'),
  ]) : [];
  if (expedition) {
    world.districtLight = lighting.cityLight();
    const styles = document.createElement('link');
    styles.rel = 'stylesheet'; styles.href = new URL('./district-brief.css', import.meta.url).href;
    document.head.appendChild(styles);
  }
  if (taipei) world.buildTaipei = await (await import('./taipei/district.mjs')).prepareDistrict(A,heightSource);
  if (kl) world.buildKL = (await import('./kl/district.mjs')).buildKL;
  if (simulation) world.buildExercise = (await import('./sim/scenery.mjs')).buildExercise;
  if (ikaruga && !selectable) {
    const [{buildTokyo}, {buildFuji,frameFuji}] = await Promise.all([import('./ikaruga/tokyo.mjs'), import('./ikaruga/fuji.mjs')]);
    world.frameFuji = frameFuji;
    world.buildTokyo = (w, group) => { buildTokyo(w, group); buildFuji(w, group); };
  }
  const post = new Post(renderer, scene, camera, cockScene, cockCam);
  await loading.step(.86, '整備座艙');
  await (await import('./cockpit-model.mjs')).loadCockpit();
  const cockpit = new Cockpit(world, camera, cockScene, cockCam, falconPilot, ikaruga);
  const feel = cockpit.feel = new MechFeel();   // 手感：座艙與後方視角共用
  // 扶手台擋住的畫面，城市那層直接跳過不畫（?nomask 可關掉比對）
  const cockMask = cockpit.depthMask();
  cockMask.visible = false;
  if (!q.has('nomask')) scene.add(cockMask);

  // 特效：載入失敗就用空殼，遊戲照跑
  let fx;
  try { const { FX } = await import('./fx.js'); fx = new FX(scene, camera, world); world.onSky = () => fx.relight(); }
  catch (err) {
    console.warn('[mech] fx.js 載入失敗，改用空殼', err);
    fx = new Proxy({}, { get: (_, k) => (k === 'missile' ? () => ({ pos: new THREE.Vector3(), dir: new THREE.Vector3(0, 0, 1), alive: true }) : () => {}) });
  }
  const audio = new Sound(), scenicMusic = new ScenicMusic();
  if (expedition) audio.campaignScores = music.districtScores(chapterScore);
  if (q.has('mute')) audio.setVolume(0);   // 測試用：?mute 全程靜音
  const input = new Input(canvas, { scopeDrag: ikaruga });
  const hud = new HUD($('hud'), camera);
  await loading.step(.95, '啟動機體');

  // ---------------------------------------------------------------- 自機
  const SPAWN = new THREE.Vector3(0, 0, -70);
  const hero = falconPilot || ikaruga ? new Mech('grunt', 'ally') : new Mech('hero', 'hero');
  if (falconPilot) falcon.fitFalcon(hero, A);
  if (ikaruga) leftWing.fitIkaruga(hero, A);
  hero.heavy = true;   // 重量模式（anim.js HEAVY）：機身轉向限速、落腳更沉；前傳、續作不開
  scene.add(hero.root);
  const titleVisual = sideStory ? createFieldTitle(renderer,hero,world) : createTitleHarbor(renderer, new Mech('hero', 'hero'), world, post);
  const player = new Player(hero, world, {
    land: (s) => {
      audio.land(s); cockpit.kick('land', s);
      weightBump(WEIGHT.land, s * (1 + Math.max(0, s - WEIGHT.land.big)), 0);
      hero.landV = (hero.landV || 0) + s * 7;
      if (s > .5 && player.speed > 30) fx.skid(player.pos, player.vel, 1);
      if (s > 0.35) fx.dust(new THREE.Vector3(player.pos.x, player.pos.y, player.pos.z), 0.8 + s);
    },
    qb: (dir) => { const s = Math.sin(player.yaw), c = Math.cos(player.yaw); feel.dash(-dir.x * c + dir.z * s, dir.x * s + dir.z * c); audio.quickBoost(); cockpit.kick('qb', 1); if (player.grounded) fx.skid(player.pos, dir, 1); },
    jump: () => audio.jump(),
    stomp: (o) => { audio.trample(new THREE.Vector3(o.x ?? player.pos.x, player.pos.y, o.z ?? player.pos.z), o.kind); cockpit.kick('step', 0.5, 0); },
    bump: (v) => { cockpit.kick('hit', clamp(v / 130, .25, .8), 0); audio.land(clamp(v / 100, .3, 1)); },
    enOut: () => combat && combat.note('EN OUT', 'rd'),
  }, { heavy: true });
  // 重量感：腳步／落地的鏡頭衝量（駕駛艙視角走 cockpit.bump，後方視角走下面的彈簧）；暫停選單「鏡頭晃動」可關
  let shake = (() => { try { return localStorage.getItem('mech.shake') !== '0'; } catch (e) { return true; } })();
  const cb = { y: 0, vy: 0, r: 0, rv: 0 };
  function weightBump(c, s, dir) {
    if (!shake) return;
    cockpit.bump(s, c, dir);
    cb.vy -= c.drop * s; cb.rv += c.roll * dir * s;
  }
  player.apMax = 9000;
  // n＝關卡（遭遇戰從路線起點、面向第一段出發）；cp＝檢查點
  function resetPlayer(n = 0, cp = null) {
    const D = n ? STAGES[n - 1] : sideStory ? STAGES[0] : null;
    world.setBattlefield(D?.battlefield, D?.route);
    const E = D?.enc;
    let x = SPAWN.x, z = SPAWN.z, yaw = 0;
    if (cp) { x = cp.x; z = cp.z; yaw = cp.yaw; }
    else if (E) { const [a, b] = E.pts; x = a.x; z = a.z; yaw = Math.atan2(b.x - a.x, b.z - a.z); }
    player.pos.set(x, cp?.y ?? world.height(x, z), z);
    player.vel.set(0, 0, 0); player.yaw = yaw; player.pitch = 0; hero.legYaw = yaw;
    player.grounded = true; player.en = 100; player.overheat = 0; player.odT = 0; player.dashT = 0; player.lockMove = 0; player.flying=false;player.flightCut=false;player.hovering=0;player.airT=0;
    player.ap = player.apMax;
    hero.swing = 0; hero.shieldField.update(0, false, 0); feel.reset();
  }
  resetPlayer();
  // 駕駛艙視角：整台自機只投影子（手臂也藏，免得擋窗）
  function cockpitView(on) {
    hero.setFirstPerson(on);
    cockMask.visible = on;
    if (!on) return;
    const shadowMat = hero.meshes.map((m) => m.material).find((m) => m.colorWrite === false);
    for (const m of hero.meshes) if (shadowMat && !hero.gun?.owns(m)) m.material = shadowMat;   // 槍留著，從左前方的窗外看得到
    for (const gl of hero.glows) gl.visible = false;
  }

  let scopeView = false, fireHeld = false, gunView = false;
  const scopeZoom = 6;
  function applyView(adjustPitch = true) {
    if (scopeView) {
      cockpitView(true); cockpit.root.visible = false; cockMask.visible = false; seeOff();
      return;
    }
    if (adjustPitch && tpView && Math.abs(player.pitch) < 0.02) player.pitch = -0.12;
    cockpitView(!tpView); cockpit.root.visible = !tpView; if (!tpView) seeOff();
  }
  // 滾輪：拉近到底坐進駕駛艙，往後滾回到機體後方；暫停與選單裡捲動不算
  const viewWheel = new ViewWheel(9); let wheelView = false;
  addEventListener('wheel', (e) => {
    if (!input.enabled || scopeView || openingShot || !['play', 'coda'].includes(state)) return;
    viewWheel.distance = chaseD;
    if (viewWheel.scroll(e, tpView, performance.now() / 1000)) wheelView = true;
    if (chaseD !== viewWheel.distance) { chaseD = viewWheel.distance; store.set('camd2', chaseD.toFixed(1)); }
  }, { passive: true });
  // 機體正後上方視角：機體置中、鏡頭高過頭部，略微俯看；跟著瞄準方向轉。
  //   鏡頭正前方＝瞄準方向，所以畫面中央（準心）就是子彈會去的地方。
  //   撞到建築：先縮抬高量、再縮後退距離（縮短立刻、恢復慢慢來，轉角不會一直跳）
  const chaseQ = new THREE.Quaternion(), chaseZ = new THREE.Vector3(0, 0, 1);
  const chasePivot = new THREE.Vector3(), chaseLift = new THREE.Vector3(), chaseOff = new THREE.Vector3(), chaseN = new THREE.Vector3(), chaseE = new THREE.Euler();
  let cineV = 0, gunV = 0; const cineAt = new THREE.Vector3();
  let rushV = 0;   // 高速巡航的強度，平滑過
  let chaseK = 1, chaseBack = 9, chaseSkip = 0, chaseLiftK = 1;   // 後退距離被擠短的比例、實際離機體多遠、鏡頭到機體中心沿瞄準線多遠（公尺）
  function chaseCam(dt) {
    const k = hero.scale;
    // 光劍處決：鏡頭拉開、繞到斜後方，兩台都看得到；結束後滑回正後方
    const duel = combat?.cq?.exec, cine = cineV += ((duel ? 1 : 0) - cineV) * (1 - Math.exp(-dt * (duel ? 6 : 3.2)));
    camera.quaternion.setFromEuler(chaseE.set(player.pitch + (-.17 - player.pitch) * cine, player.yaw + Math.PI + .72 * cine, 0, 'YXZ'));
    hero.bones.torso.getWorldPosition(chasePivot);
    if (duel) cineAt.copy(duel.e.pos).sub(player.pos).setY(0).clampLength(0, 26).multiplyScalar(.5);
    chasePivot.addScaledVector(cineAt, cine);
    chasePivot.y += 5 * k;
    // 保持正後方，抬高鏡頭讓頭部與背包留在準心下方
    // 光波砲：鏡頭壓低滑到槍旁邊，看著砲管張開
    const gunCam = gunV += ((combat?.cannon?.phase && hero.gun?.root && !duel ? 1 : 0) - gunV) * (1 - Math.exp(-dt * (combat?.cannon?.phase ? 7 : 3.5))), gs = gunCam * (1 - cine);
    chaseLift.set(-7.4 * k * gs, (5 * (1 - .7 * cine) - 6.6 * gs) * k, 0).applyQuaternion(camera.quaternion).add(chasePivot);
    let hit = world.raycast(chasePivot, chaseLift, chaseN);
    chaseLiftK = hit >= 0 && hit <= 1 ? Math.max(0, hit - 0.08) : 1;
    chaseLift.lerpVectors(chasePivot, chaseLift, chaseLiftK);
    const distance = chaseD + Math.min(7, 40 - chaseD) * (hero.chasePull || 0) + rushV * 5 + 13 * cine + feel.back - (chaseD + rushV * 5 - 1.2) * gs;
    chaseOff.set(0, 0, distance * k).applyQuaternion(camera.quaternion).add(chaseLift).addScaledVector(feel.offset(chaseN, player.yaw), k * (1 - cine));   // 機體先動，鏡頭慢半拍跟上
    hit = world.raycast(chaseLift, chaseOff, chaseN);
    const want = hit >= 0 && hit <= 1 ? Math.max(0.03, hit - 0.04) : 1;
    chaseK = want < chaseK ? want : Math.min(want, chaseK + dt * 1.5);
    camera.position.lerpVectors(chaseLift, chaseOff, chaseK);
    // 重量感：腳步／落地彈簧（只動位置與側傾，瞄準方向不變）
    for (let i = 0, n = Math.max(1, Math.ceil(dt / 0.008)), h = dt / n; i < n; i++) {
      cb.vy += (-170 * cb.y - 12 * cb.vy) * h; cb.y += cb.vy * h; cb.rv += (-170 * cb.r - 12 * cb.rv) * h; cb.r += cb.rv * h;
    }
    camera.position.y += clamp(cb.y, -0.2, 0.2) * WEIGHT.chase.drop * k;
    camera.quaternion.multiply(chaseQ.setFromAxisAngle(chaseZ, clamp(cb.r, -0.05, 0.05) * WEIGHT.chase.roll));
    camera.quaternion.multiply(chaseQ.setFromEuler(chaseE.set(feel.p, feel.y, feel.r * 1.15, 'YXZ')));
    chaseBack = distance * k * chaseK;
    const gy = world.height(camera.position.x, camera.position.z) + 2;
    if (camera.position.y < gy) camera.position.y = gy;
    // 瞄準線從機體這裡才開始算（鏡頭和機體之間的東西打不到，不能拿來當準心目標）
    chaseSkip = Math.max(0, chaseN.set(0, 0, -1).applyQuaternion(camera.quaternion).dot(chaseOff.subVectors(chasePivot, camera.position)));
  }
  // 透視：準心、鎖定目標（沒有就用準心吸住的目標）被自機擋住的地方挖網點；鏡頭被建築擠近或抬高受限時整台淡掉
  const seeP = new THREE.Vector3(), seeQ = new THREE.Vector3();
  function seeOff() { SEE.c.value.w = 0; SEE.t.value.w = 0; SEE.a.value = 0; }
  function seeThrough(C) {
    if (!tpView || C.cq.active || gunV > .3) { seeOff(); for (const gl of hero.glows) gl.visible = tpView || gl.visible; return; }
    const asp = camera.aspect;
    renderer.getDrawingBufferSize(SEE.res.value);
    SEE.c.value.set(asp / 2, 0.5, 0.13, 1);
    SEE.a.value = Math.max(clamp((7 - chaseBack) / 4, 0, 0.8), (1 - chaseLiftK) * 0.65);
    // 整台淡掉時，眼睛、槍口的發光小燈也先關（不然會浮在半透明的機體上）
    for (const gl of hero.glows) gl.visible = SEE.a.value < 0.25;
    const L = C.lockTarget && !C.lockTarget.dead ? C.lockTarget : C.soft;
    SEE.t.value.w = 0;
    if (!L) return;
    camera.updateMatrixWorld();
    L.chest(seeP); seeQ.copy(seeP); seeQ.y += 9 * L.scale;
    seeP.project(camera); seeQ.project(camera);
    if (seeP.z > 1 || Math.abs(seeP.x) > 1.3 || Math.abs(seeP.y) > 1.3) return;
    // 半徑：比 HUD 的目標框大一圈（近戰貼臉時封頂，不然整隻手臂都被挖掉）
    SEE.t.value.set((seeP.x * 0.5 + 0.5) * asp, seeP.y * 0.5 + 0.5, Math.min(0.2, Math.abs(seeQ.y - seeP.y) * 0.5 * 1.7 + 0.05), 1);
  }

  // ---------------------------------------------------------------- 戰鬥
  let combat = null, stageNo = 1, ground = null, groundKit = null;
  function leaveGround() {
    if (!ground) return;
    ground.dispose(); ground = null;
    hud.clear(); fx.clear(); input.reset();
    hero.root.visible = true;
    for (const k of ['damage','speed','flash','danger']) post.u[k].value = 0;
  }
  // 可破壞建築：特效／音效／座艙震動／HUD 提示
  world.hook({ fx, audio, cockpit, player, note: (t, c) => combat && combat.note(t, c), prey: (...a) => combat?.prey(...a) || 0, crush: (...a) => combat?.crush(...a) });
  function newCombat(n = stageNo, cp = null, keepBuildings = false) {
    leaveGround();
    if (combat) { combat.killcam?.end(); combat.dispose(); }
    if (!keepBuildings) world.resetBuildings();   // 尾聲接續同一個戰場，保留決戰破壞
    fx.clear();
    stageNo = n;
    combat = new Combat({ scene, world, camera, player, hero, fx, audio, cockpit, post, onEnd: finish, stage: n, stageDef: sideStory ? STAGES[n-1] : undefined, campaignLength:STAGES.length, cp });
    combat.killcam = new KillCam(combat, {
      allow: (boss) => state === 'play' && !openingShot && !scopeView && !gunView && (boss || !sideStory),
      start: () => { cockpitView(false); cockpit.root.visible = false; seeOff(); },
      end: () => { applyView(false); camera.fov = cockpit.baseFov; camera.updateProjectionMatrix(); },
    });
    window.__combat = combat;
    // Load the infantry kit under the briefing only for Kobe's two ground chapters.
    if (!sideStory && !cp && combat.def.ground && !groundKit) {
      groundKit = import('./ground-sortie.mjs').then(m => m.loadGroundKit()).catch(err => {
        console.error('[mech] 地面小隊無法載入',err);
        groundKit = null;
        return null;
      });
    }
  }
  newCombat();

  // ---------------------------------------------------------------- 設定
  // 視角：false＝駕駛艙（第一人稱）、true＝機體後方（看得到整台機體）；記住上次的選擇
  const saveKey = k => {
    if(simulation && /^(cleared|best\d+|view)$/.test(k))return 'mech.sim.'+k;
    if(kl && /^(cleared|best[4-8])$/.test(k))return 'mech.kl.strait.'+k;
    if(kl && /^(cleared|best\d+|view)$/.test(k))return 'mech.kl.'+k;
    if(ikaruga && /^(cleared|best\d+|view)$/.test(k))return 'mech.ikaruga.'+k;
    if(!taipei || !/^(cleared|best\d+|view)$/.test(k))return 'mech.'+k;
    if(k==='cleared' || /^best[3-6]$/.test(k))return 'mech.taipei.six.'+k;
    return 'mech.taipei.'+k;
  };
  const store0 = (k, d) => { try { const v = localStorage.getItem(saveKey(k)); const n = v === null ? d : +v; return Number.isFinite(n) ? n : d; } catch (e) { return d; } };
  // Keep the old district ranks with their missions after inserting Penang.
  if(kl)try{
    if(localStorage.getItem(saveKey('cleared'))===null){
      const old=Math.max(0,Math.min(7,Number(localStorage.getItem('mech.kl.cleared'))||0));
      for(let n=4;n<=7;n++){
        const rank=localStorage.getItem('mech.kl.best'+n);
        if(rank!==null)localStorage.setItem(saveKey('best'+(n+1)),rank);
      }
      localStorage.setItem(saveKey('cleared'),old>=3?old+1:old);
    }
  }catch{}
  // Chapters 1–2 are shared. Keep the original third chapter's rank with Xinyi.
  if(taipei)try{
    if(localStorage.getItem(saveKey('cleared'))===null){
      const old=Number(localStorage.getItem('mech.taipei.cleared'))||0;
      const rank=localStorage.getItem('mech.taipei.best3');
      if(old>=3 && rank!==null)localStorage.setItem(saveKey('best6'),rank);
      localStorage.setItem(saveKey('cleared'),Math.max(0,Math.min(2,old)));
    }
  }catch{}
  let tpView = store0('view', 0) === 1;
  let chaseD = store0('camd2', 9);
  chaseD = Number.isFinite(chaseD) ? clamp(chaseD, 6, 40) : 9;   // 近背視角距離（公尺），滑鼠滾輪調整；舊版遠鏡頭設定不套用
  const store = { get: (k, d) => { try { const v = localStorage.getItem(saveKey(k)); const n = v === null ? d : +v; return Number.isFinite(n) ? n : d; } catch (e) { return d; } }, set: (k, v) => { try { localStorage.setItem(saveKey(k), v); } catch (e) {} } };
  let quality = store.get('q', 1);
  const lite = new LiteMode(scene, { cockpit: cockScene, alive: () => [hero.root, ...(combat?.enc?.extras ? [combat.enc.extras.root] : []), ...(combat?.enemies || []).map((e) => e.m.root)] });
  function setQuality(qv) {
    const level = qualityLevel(qv); store.set('q', level);
    qv = quality = Math.max(0, level); lite.set(level < 0, world.sun); cockpit.economy = level < 0;
    renderer.setPixelRatio(pixelRatio(innerWidth, innerHeight, devicePixelRatio, level));
    renderer.setSize(innerWidth, innerHeight);
    post.setSize(innerWidth, innerHeight);
    post.setQuality(qv); post.bloom.enabled = level >= 0;
    post.gtao.enabled = qv > 1;
    const shadowSize = [1024, 2048, 4096][qv];
    if (world.sun.shadow.mapSize.x !== shadowSize) {
      world.sun.shadow.mapSize.setScalar(shadowSize);
      if (world.sun.shadow.map) { world.sun.shadow.map.dispose(); world.sun.shadow.map = null; }
      world.sun.shadow.needsUpdate = true;
    }
    renderer.shadowMap.type = qv > 0 ? THREE.PCFSoftShadowMap : THREE.PCFShadowMap;
    fx.setQuality(qv); world.turf?.setLevel(level);
    document.querySelectorAll('[data-q]').forEach((b) => { b.style.background = b.dataset.q === String(Math.max(-1, level)) ? 'rgba(127,243,255,0.25)' : ''; });
  }
  setQuality(quality);
  const sens = $('sens');
  input.sens = store.get('sens', 1); sens.value = input.sens;
  const shakeB = document.querySelectorAll('[data-shake]');
  const setShake = (on) => { shake = feel.on = on; try { localStorage.setItem('mech.shake', on ? '1' : '0'); } catch (e) {} shakeB.forEach((b) => { b.style.background = (b.dataset.shake === '1') === on ? 'rgba(127,243,255,0.25)' : ''; }); };
  setShake(shake); shakeB.forEach((b) => b.addEventListener('click', () => setShake(b.dataset.shake === '1')));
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
  // 全螢幕：標題右上角、暫停選單各一顆（手機不支援就藏起來）
  const de = document.documentElement, fsBtns = document.querySelectorAll('.fs');
  const fsOn = () => document.fullscreenElement || document.webkitFullscreenElement;
  if (!(document.fullscreenEnabled || document.webkitFullscreenEnabled)) fsBtns.forEach((b) => { b.style.display = 'none'; });
  fsBtns.forEach((b) => b.addEventListener('click', () => {
    try {
      const p = fsOn() ? (document.exitFullscreen || document.webkitExitFullscreen).call(document) : (de.requestFullscreen || de.webkitRequestFullscreen).call(de, { navigationUI: 'hide' });
      if (p && p.catch) p.catch(() => {});
    } catch (e) {}
  }));
  for (const k of ['fullscreenchange', 'webkitfullscreenchange']) document.addEventListener(k, () => fsBtns.forEach((b) => { b.textContent = fsOn() ? '離開全螢幕 EXIT' : '全螢幕 FULLSCREEN'; }));
  document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
  addEventListener('blur', () => pause());
  addEventListener('resize', () => {
    renderer.setPixelRatio(pixelRatio(innerWidth, innerHeight, devicePixelRatio, store.get('q', 1)));
    renderer.setSize(innerWidth, innerHeight);
    camera.aspect = cockCam.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix(); cockCam.updateProjectionMatrix();
    post.setSize(innerWidth, innerHeight);
  });

  // ---------------------------------------------------------------- 進度（打過第幾關、每關最佳評價；?all 全開）
  const RANKS = ['', 'C', 'B', 'A', 'S'];
  const RELAY_OUTCOMES = ['', 'intact', 'damaged'];
  const cleared = () => (q.has('all') ? STAGES.length : store.get('cleared', 0));
  const unplayedExercise = () => STAGES.findIndex((_,i)=>!store.get('best'+(i+1),0))+1;
  const nextStage = () => {
    if(simulation)return unplayedExercise() || 1;
    if(kl && !q.has('all') && cleared()>=3 && !store.get('best4',0))return 4;
    return Math.min(STAGES.length,cleared()+1);
  };
  function lastLineURL(relay) {
    const url = new URL('./lastline/', document.baseURI);
    if (relay) { url.searchParams.set('from', 'mech'); url.searchParams.set('relay', relay); }
    if (q.has('mute')) url.searchParams.set('mute', '');
    return url.href;
  }
  function renderStages() {
    const nx = nextStage(), unlocked=cleared()+1;
    $('stages').innerHTML = STAGES.map((D, i) => {
      const n = i + 1, lock = !simulation && n > unlocked, best = store.get('best' + n, 0);
      return `<button class="stg${lock ? ' lock' : ''}${n === nx ? ' next' : ''}" data-s="${n}"${lock ? ' disabled' : ''}>`
        + `<b>${han(n)}</b><span>${D.name}</span>${best ? `<i>${RANKS[best]}</i>` : ''}</button>`;
    }).join('');
    const codaButton = $('replayCoda');
    codaButton.hidden = sideStory || store.get('cleared', 0) < STAGES.length;
    codaButton.textContent = store.get('harborCoda', 0) ? '重玩第 11 章　港口未停火' : '第 11 章　港口未停火';
    const relay = RELAY_OUTCOMES[store.get('harborRelay', 0)], sequel = $('titleLastLine');
    sequel.href = lastLineURL(relay);
    sequel.textContent = relay === 'intact' ? '接續《失落防線》・中繼台完好'
      : relay === 'damaged' ? '接續《失落防線》・中繼台受損' : '續作：失落防線';
  }

  // ---------------------------------------------------------------- 流程
  let state = 'title', boot = 0, bootLen = 3.4, titleT = 0, openingShot = null;
  let pausedFrom = 'play', coda = null, stations = null;
  const codaHUD = $('codaHUD'), codaObjective = $('codaObjective'), codaDistance = $('codaDistance');
  const codaHint = $('codaHint'), codaHeading = $('codaHeading'), codaEnd = $('codaEnd');
  const codaEmergency = $('codaEmergency'), codaInterrupt = $('codaInterrupt');
  const codaFilm = $('codaFilm'), codaFail = $('codaFail'), cinematic = new HarborCinematic(camera, world);
  const history = new HistoryReader({onOpen:()=>{pause();input.unlock();},onClose:()=>{input.reset();resume();},onRead:()=>{try{localStorage.setItem('mech.history',JSON.stringify(history.snapshot()));}catch{}}});
  const historyPlaques=sideStory ? {meshes:[],items:[]} : createHistoryPlaques(scene,world.kitano);
  world.cityObjects.push(...historyPlaques.meshes);
  try{history.restore(JSON.parse(localStorage.getItem('mech.history')));}catch{}
  window.__history=history;
  const historyButton=document.createElement('button');historyButton.type='button';historyButton.className='btn';historyButton.textContent='神戶史實 · J';historyButton.style.cssText='position:fixed;right:150px;top:8px;z-index:20;padding:8px;font-size:16px';historyButton.hidden=true;document.body.append(historyButton);
  const historyAt=()=>historyPlaques.items.find(it=>it.p.distanceTo(player.pos)<12)?.id;
  historyButton.onclick=()=>{if(state==='play')history.open(historyAt());};
  const touchUI = $('touch');
  const lessonPanel = $('pilotLesson'), skipLesson = $('skipLesson');
  let lastLesson = null;
  function syncLesson() {
    const step = state === 'play' ? combat.enc?.training?.step ?? null : null;
    if (step === lastLesson) return;
    lastLesson = step;
    lessonPanel.hidden = !step;
    if (!step) { delete touchUI.dataset.lesson; return; }
    const l = LESSONS[step];
    $('lessonCount').textContent = `機甲操作教學 ${l.number} / 4`;
    titleType(l.title); $('lessonTitle').textContent = l.title;
    $('lessonKeys').textContent = input.touch.on ? l.touch : l.desktop;
    $('lessonGoal').textContent = l.goal;
    touchUI.dataset.lesson = step;
    skipLesson.textContent = input.touch.on ? '跳過教學' : 'Enter　跳過教學';
    skipLesson.hidden = step === 'done';
  }
  function skipTraining() {
    if (state !== 'play' || !combat.enc?.training) return;
    combat.enc.endTraining(); syncLesson();
  }
  skipLesson.addEventListener('click', skipTraining);
  addEventListener('keydown', (e) => {
    if (e.code !== 'Enter' || state !== 'play' || !combat.enc?.training) return;
    e.preventDefault(); skipTraining();
  });
  titleType(STAGES.map(s => s.name), '重玩第1章港口未停火'); loading.ready();
  renderStages();
  $('stages').style.display = 'grid';
  $('stages').addEventListener('click', (ev) => { const b = ev.target.closest('.stg'); if (b && !b.disabled) { launch(+b.dataset.s); audio.ui('stage'); } });
  // 選單音效：滑過按鈕、按下按鈕
  document.addEventListener('mouseover', (ev) => { const b = ev.target.closest('.stg:not(.lock), .btn'); if (b && !b.contains(ev.relatedTarget)) audio.ui('hover'); });
  document.addEventListener('click', (ev) => { if (ev.target.closest('.btn')) audio.ui('click'); });
  // 瀏覽器要等玩家先點一下才准出聲：第一次點擊或按鍵就解鎖，標題曲才聽得到
  for (const k of ['pointerdown', 'keydown']) addEventListener(k, () => audio.unlock(), { once: true });
  audio.music('title');
  $('resume').addEventListener('click', resume);
  const replay = (n, cp = null) => { $('result').style.display = 'none'; resetPlayer(n, cp); newCombat(n, cp); startBoot(1.6); };
  $('next').addEventListener('click', () => { const n = simulation ? nextStage() : stageNo + 1; $('result').style.display = 'none'; resetPlayer(n); newCombat(n); brief(n, () => startBoot(1.6,true)); });
  $('again').addEventListener('click', () => replay(stageNo));
  $('cont').addEventListener('click', () => replay(stageNo, combat.cp));   // 遭遇戰：從檢查點繼續
  $('playCoda').addEventListener('click', () => startCoda());
  $('replayCoda').addEventListener('click', () => startCoda(true));
  $('codaExit').addEventListener('click', toTitle);
  $('codaFailExit').addEventListener('click', toTitle);
  $('retryCoda').addEventListener('click', retryCoda);
  $('skipCodaFilm').addEventListener('click', endCodaFilm);
  $('menu').addEventListener('click', toTitle);
  $('quit').addEventListener('click', toTitle);
  input.onLockChange = (locked) => { if (!locked && !input.touch.on) pause(); };

  function launch(n = nextStage()) {
    audio.unlock();
    $('title').inert = true;  // Hidden fullscreen and stage buttons must not intercept touches.
    $('title').classList.add('hide');
    resetPlayer(n); newCombat(n);
    brief(n, () => startBoot(3.4,true));
  }
  // 出擊前的簡報卡（stages.js 的 brief）：點一下或按任意鍵出擊；重來（同一關）不再顯示
  let landingHeroReady;
  function brief(n, start) {
    // 等到需要蒼焰當僚機的關卡，才在簡報期間載入模型。
    const needsAlly = (ikaruga && STAGES[n-1].frontline === 'landing') ||
      (simulation && unit!=='cangyan' && STAGES[n-1].route.district==='quarry');
    if (needsAlly) landingHeroReady ??= loadHeroMech().catch(() => { landingHeroReady = null; });
    const D = STAGES[n - 1];
    if (!D.brief || !D.brief.length || q.has('nobrief')) {
      if (needsAlly) landingHeroReady.then(start); else start();
      return;
    }
    let el = $('brief');
    if (!el) {
      el = document.createElement('div'); el.id = 'brief';
      if (expedition) el.className = 'city-brief';
      document.body.appendChild(el);
    }
    if (expedition) {
      state='brief';
      input.enabled=false;
      cockMask.visible=false;
      seeOff();
      frameTitle(camera,false);
      el.innerHTML=district.missionCard(D,n,STAGES.length,D.pilot || hero.airframe);
      hud.clear();
      audio.setIntensity(.16);
      missionMusic();
    } else briefCard(el, { no: n, name: D.name, en: D.en, kicker: `第${han(n)}關`, line: D.tip, prompt: '點一下或按任意鍵出擊' });
    el.style.display = 'flex';
    el.scrollTop = 0;
    const t0 = performance.now();
    const deployEvent = expedition ? 'click' : 'pointerdown';
    const done = async () => {
      if (performance.now() - t0 < 400) return;   // 剛出現時的那一下不算
      removeEventListener('keydown', done); el.removeEventListener(deployEvent, done);
      if (needsAlly) {
        (el.querySelector('.launchPrompt') || el.lastElementChild).textContent = '整備小隊中…';
        await landingHeroReady;
      }
      if (expedition) {
        input.reset();  // Don't reuse the briefing dismissal to skip the approach.
        camera.clearViewOffset(); camera.fov=cockpit.baseFov; camera.updateProjectionMatrix();
      }
      el.style.display = 'none'; start();
      if (combat.banner?.text.startsWith('STAGE ')) combat.banner = null;   // 出擊畫面剛看過關名
    };
    addEventListener('keydown', done); el.addEventListener(deployEvent, done);
  }
  // 回標題選關：清掉戰場、機體擺回展示鏡頭
  function toTitle() {
    leaveGround();
    leaveCoda();
    historyButton.hidden=true;
    $('result').style.display = 'none'; $('pause').style.display = 'none';
    audio.setPaused(false); audio.setDanger(false); audio.setLockAlert(0); audio.boost(0);
    input.unlock(); input.enabled = false;
    touchUI.style.display = 'none';
    if (scopeView || openingShot === 'fuji' || openingShot === 'district') { scopeView=false; camera.fov=cockpit.baseFov;camera.updateProjectionMatrix(); }
    resetPlayer(); newCombat(sideStory ? 1 : stageNo);
    cockpitView(false); cockpit.root.visible = false; seeOff();
    for (const k of ['damage', 'overdrive', 'speed', 'danger', 'flash']) post.u[k].value = 0;
    odV = speedV = flashV = dangerV = 0;
    state = 'title'; titleT = 0;
    openingShot = null;
    syncLesson();
    renderStages();
    audio.music('title');
    $('title').inert = false;
    $('title').classList.remove('hide');
  }
  function missionMusic(scenic=false) {
    const own=combat.enc?.gunner?.score || combat.enc?.hound?.score || combat.enc?.blaze?.score;   // 重頭戲有自己的曲子
    if(own) return audio.music(own);
    const part=combat.enc?.front?.scorePart;
    if(part!==undefined)audio.music(combat.enc.front.phase==='done'?'landingHome':'landing',{part});
    else {
      const stage=STAGES[stageNo-1];
      const cue = expedition ? music.districtCue(stage,combat.enc) : stage.score;
      audio.music(scenic?'kitano':cue||'battle',{stage:stage.music||stageNo});
    }
  }
  function startBoot(len, firstRun=false) {
    if (sideStory || !combat.def.ground || combat.cp) return startMech(len,firstRun);
    const active = combat;
    state = 'assembling';
    input.enabled = true;
    if (!input.touch.on) input.lock();
    missionMusic();
    Promise.resolve(groundKit).then(kit => {
      if (combat !== active || state !== 'assembling') return;
      if (!kit) {
        startMech(len,firstRun);
        combat.note('地面小隊載入失敗，改由機甲出擊','am');
        return;
      }
      input.reset(); cockpitView(false); cockpit.root.visible=false; seeOff();
      touchUI.style.display = input.touch.on ? 'block' : 'none';
      historyButton.hidden = true;
      ground = kit.deploy({ combat, world, camera, hero, scene, hud, audio, fx, input, post, touchUI });
      state = 'ground'; clock.getDelta();
    });
  }
  function startMech(len, firstRun=false) {
    historyButton.hidden=sideStory;
    combat.prep();
    world.tokyoTraffic?.reset(combat.enc.sec);
    world.klConvoy?.reset(combat.enc.sec);
    state = 'boot'; boot = 0; bootLen = len;
    input.enabled = true;
    if (!input.touch.on && !input.locked) input.lock();
    touchUI.style.display = input.touch.on ? 'block' : 'none';
    openingShot = null;
    if (!combat.cp) {
      if (combat.def.frontline==='landing' && world.landingSite) openingShot='landing';
      else if (combat.def.route?.district==='wakasu' && world.frameFuji) { openingShot='fuji'; bootLen=3.4; }
      else if (expedition && firstRun && !q.has('nobrief')) openingShot='district';
    }
    if (openingShot) { cockpitView(false); cockpit.root.visible = false; seeOff(); }
    else applyView();
    audio.ui('boot');
    scenicMusic.reset();
    missionMusic();
  }
  function pause() {
    if (state !== 'play' && state !== 'boot' && state !== 'coda' && state !== 'ground') return;
    if (scopeView) { combat.cancelScope(); scopeView = false; applyView(false); camera.fov = cockpit.baseFov; camera.updateProjectionMatrix(); }
    pausedFrom = state;
    state = 'paused';
    syncLesson();
    if (pausedFrom === 'ground') touchUI.style.display = 'none';
    if (pausedFrom === 'coda') { codaHUD.hidden = true; codaFilm.hidden = true; touchUI.style.display = 'none'; }
    $('pause').style.display = 'flex';
    audio.setPaused(true); input.reset();
  }
  function resume() {
    if (state !== 'paused') return;
    $('pause').style.display = 'none';
    audio.setPaused(false);
    if (!input.touch.on) input.lock();
    state = pausedFrom;
    if (state === 'ground' && input.touch.on) touchUI.style.display = 'block';
    if (state === 'coda') syncCodaUI();
    clock.getDelta();
  }
  function finish(win) {
    state = 'result';
    input.unlock();
    touchUI.style.display = 'none'; combat.killcam?.end();
    audio.setDanger(false); audio.setLockAlert(0);
    const S = combat.stats, n = combat.stage, D = STAGES[n - 1], last = n === STAGES.length;
    const acc = S.shots ? Math.min(1, S.hits / S.shots) : 0;
    // 評價：時間（依這關敵機多寡給標準時間）、承受傷害、命中率
    let rank = '';
    if (win) {
      const w = stageWeight(D), E = D.enc;
      // 遭遇戰：標準時間照路線長度＋敵人份量（E.par），中途有補給所以傷害分母放大；接關過的最高 A
      let r = E ? 0.4 * clamp((E.par * 1.9 - S.time) / (E.par * 0.9), 0, 1) + 0.4 * clamp(1 - S.dmgTaken / (player.apMax * (1 + 0.1 * (E.secs.length - 1))), 0, 1) + 0.2 * acc
        : 0.4 * clamp((35 * w + 30 - S.time) / (25 * w + 15), 0, 1) + 0.4 * clamp(1 - S.dmgTaken / player.apMax, 0, 1) + 0.2 * acc;
      if (combat.enc?.front?.grade) r = combat.enc.front.grade(r, S);   // 外傳任務有自己的成績算法
      if (S.cont) r = Math.min(r, 0.71);
      rank = r >= 0.72 ? 'S' : r >= 0.56 ? 'A' : r >= 0.4 ? 'B' : 'C';
      if (!simulation && n > store.get('cleared', 0)) store.set('cleared', n);
      if (RANKS.indexOf(rank) > store.get('best' + n, 0)) store.set('best' + n, RANKS.indexOf(rank));
    }
    const allDone=simulation ? !unplayedExercise() : last;
    audio.music(win ? (allDone ? 'allclear' : D.frontline==='landing' ? 'landingHome' : 'clear') : 'fail');
    $('resTitle').textContent = win ? simulation ? D.name+'・演習完成' : (last ? (kl ? '吉隆坡環線・全車到站' : ikaruga ? '東京左翼・三號艇靠岸' : taipei ? '台北雨線・七人全數接通' : '神戶市區停火') : `第 ${n} 關完成`) : `第 ${n} 關失敗`;
    $('resSub').textContent = win ? simulation ? (allDone?'六場演習全數通過':'EXERCISE COMPLETE') : (last ? (kl ? 'FOUR BELLS' : ikaruga ? 'ALL HANDS ASHORE' : taipei ? 'SIGNAL RESTORED' : 'CEASEFIRE') : 'STAGE CLEAR') : 'MISSION FAILED';
    $('resRank').textContent = rank;
    $('resRank').style.display = win ? '' : 'none';
    $('next').style.display = win && !allDone ? '' : 'none';
    $('playCoda').hidden = sideStory || !(win && last);
    $('again').textContent = win ? '再打一次 RETRY' : '再試一次 RETRY';
    $('cont').style.display = !win && combat.cp ? '' : 'none';
    const mm = Math.floor(S.time / 60), ss = String(Math.floor(S.time % 60)).padStart(2, '0');
    const rows = [['關卡', `${n}　${D.name}`], ['擊毀', S.kills], ['分數', S.score.toLocaleString()], ['時間', `${mm}:${ss}`], ['命中率', `${Math.round(acc * 100)}%`], ['最大連續擊破', S.maxChain], ['承受傷害', Math.round(S.dmgTaken)]];
    if (D.enc) rows.splice(1, 0, ['區域', `${win ? D.enc.secs.length : combat.enc.sec}/${D.enc.secs.length}`]);
    rows.push(...(combat.enc?.front?.resultRows || []));
    if (S.cont) rows.push(['續關', `${S.cont} 次（評價最高 A）`]);
    $('resTable').innerHTML = rows.map(([a, b]) => `<tr><td>${a}</td><td>${b}</td></tr>`).join('');
    $('result').style.display = 'flex';
  }

  function leaveCoda() {
    coda = null;
    cinematic.finish();
    stations?.hide();
    codaHUD.hidden = true;
    codaEnd.hidden = true;
    codaFilm.hidden = true; codaFail.hidden = true;
    codaEmergency.hidden = true;
    delete touchUI.dataset.coda;
    $('tCannon').textContent = ikaruga ? '貫穿' : falconPilot ? '羽陣' : '光波砲';
  }

  function codaCombat() {
    newCombat(STAGES.length, null, true);
    combat.enc = null;
    combat.phase = 'done';
    combat.onEnd = () => {
      if (state !== 'coda' || !coda?.air) return;
      state = 'codaFail';
      input.reset(); input.enabled = false; input.unlock();
      syncCodaUI(); codaFail.hidden = false;
      $('codaFailSub').textContent = coda.checkpoint === 'boss' ? '從夜鷺進場前重新出擊' :
        coda.checkpoint === 'pursuit' ? '從追擊航段「' + CODA_CHASE[coda.leg].name + '」重新出擊' : '從攔截隊出現前重新出擊';
      audio.setDanger(false); audio.setLockAlert(0); audio.music('fail');
    };
  }

  function syncCodaUI() {
    const active = state === 'coda', film = !!coda?.film, fighting = !!coda?.air?.fighting;
    codaHUD.hidden = !active || film;
    codaFilm.hidden = !active || !film;
    touchUI.style.display = active && !film && input.touch.on ? 'block' : 'none';
    if (fighting) delete touchUI.dataset.coda; else touchUI.dataset.coda = '1';
    $('tCannon').textContent = fighting ? '光波砲' : '互動';
  }

  function startCoda(fromTitle = false) {
    if (sideStory) return;
    const n = STAGES.length;
    if (fromTitle ? state !== 'title' || store.get('cleared', 0) < n : state !== 'result' || $('playCoda').hidden || stageNo !== n) return;
    $('title').classList.add('hide');
    $('result').style.display = 'none';
    resetPlayer(n, CODA_START);
    codaCombat(); setRoute(world, null);
    boot = 1; state = 'coda'; historyButton.hidden = true;
    input.reset(); input.enabled = true; if (!input.touch.on) input.lock();
    applyView();
    codaEnd.hidden = true; codaFail.hidden = true;
    stations ||= codaStations(scene, world);
    stations.setBackupDamaged(false);
    coda = { index: 0, wait: 0, arrival: 0, air: null, film: null, checkpoint: null, relayDamageShown: false };
    syncCodaUI();
    stations.show(coda.index);
    combat.lines([['白鷺', '市區停火了。先到交接站讀一下回報，我等你。']], false, 3.9);
    audio.music('off');
    updateCoda(0, false);
  }

  const relayDisabled = () => coda?.air?.relayState === 'disabled';

  function codaTarget() {
    if (!coda) return null;
    if (coda.air?.fighting) return { step: coda.air.status, beacon: coda.air.beacon };
    const stop = relayDisabled() && coda.index >= 2 ? CODA_BYPASS[coda.index - 2] : CODA_STOPS[coda.index];
    if (!stop) return { step: 'linked' };
    const ground = world.height(stop.x, stop.z);
    return { ...stop, y: ground + stop.height, ...codaApproach(stop, player, ground) };
  }

  function startCodaFilm(kind, focus) {
    coda.film = kind;
    combat.sub = null; combat.subQ.length = 0;
    combat.banner = null;
    cockpitView(false); cockpit.root.visible = false; seeOff();
    const actors = kind === 'intercept' ? coda.air.interceptors : kind === 'boss' ? [focus] : [];
    cinematic.start(kind, { hero, focus, player, actors });
    $('codaFilmTitle').textContent = kind === 'reveal' && relayDisabled() ? '隼留下的手動旁路' : CODA_SCENES[kind].title;
    coda.filmLine = -1;
    updateCodaFilmText(); syncCodaUI();
    input.reset();
  }

  function updateCodaFilmText() {
    const i = cinematic.progress >= .5 ? 1 : 0;
    if (i === coda.filmLine) return;
    coda.filmLine = i;
    const [who, line] = CODA_SCENES[coda.film].lines[i];
    $('codaFilmSpeaker').textContent = who;
    $('codaFilmLine').textContent = line;
    audio.ui(i ? 'confirm' : 'hover');
  }

  function endCodaFilm() {
    if (state !== 'coda' || !coda?.film) return;
    const kind = coda.film;
    coda.film = null; cinematic.finish();
    input.reset(); applyView();
    if (kind === 'reveal') { finishCoda(); return; }
    syncCodaUI();
    audio.music(kind === 'boss' ? 'nightHeron' : 'intercept');
    combat.say(kind === 'boss' ? '夜鷺' : '空中攔截', kind === 'boss' ? '改變高度，走出射線' : '鎖定空中目標，迴避側翼夾擊', 3, 'am');
  }

  function finishCoda() {
    state = 'codaEnd'; store.set('harborCoda', 1);
    const relay = relayDisabled() ? 'damaged' : 'intact';
    store.set('harborRelay', RELAY_OUTCOMES.indexOf(relay));
    input.reset(); input.enabled = false; input.unlock();
    syncCodaUI(); codaEnd.hidden = false;
    $('codaRelayOutcome').textContent = relay === 'damaged' ? '備援中繼台受損；手動旁路已接通。'
      : coda.air?.relayState === 'saved' ? '夜鷺未能切斷備援中繼台，港務醫療線已接通。' : '備援中繼台完好；港務醫療線已接通。';
    $('continueLastLine').href = lastLineURL(relay);
    audio.music('clear');
  }

  function startCodaFight(kind, film) {
    if (!coda.air) coda.air = new HarborAirBattle({ combat, player, world, relay: codaStationPoint(CODA_STOPS[2], world), route: CODA_CHASE });
    coda.checkpoint = kind;
    if (kind === 'boss') coda.air.startBoss();
    else if (kind === 'pursuit') coda.air.startPursuit(coda.leg);
    else coda.air.start();
    if (film) startCodaFilm(kind === 'boss' ? 'boss' : 'intercept', coda.air.focus);
    else audio.music(kind === 'boss' ? 'nightHeron' : 'intercept');
    syncCodaUI();
  }

  function retryCoda() {
    if (state !== 'codaFail' || !coda?.checkpoint) return;
    const { x, z, height } = coda.checkpoint === 'boss' ? CODA_CHASE.at(-1) :
      coda.leg > 0 ? CODA_CHASE[coda.leg - 1] : CODA_STOPS[1];
    const next = coda.checkpoint === 'pursuit' ? CODA_CHASE[coda.leg] : null;
    const yaw = next ? Math.atan2(next.x - x, next.z - z) : coda.checkpoint === 'boss' ? Math.atan2(4 - x, 274 - z) : 0;
    resetPlayer(STAGES.length, { x, z, yaw });
    player.pos.y += height + 3;
    player.flightAltitude = player.pos.y; player.flying = true; player.grounded = false;
    codaCombat();
    coda.air = null; coda.wait = 0; coda.relayDamageShown = false;
    stations.setBackupDamaged(false); stations.show(2, false);
    state = 'coda'; codaFail.hidden = true;
    input.reset(); input.enabled = true; if (!input.touch.on) input.lock();
    applyView();
    startCodaFight(coda.checkpoint, false);
  }

  function stepCodaFight(dt) {
    if (!coda?.air?.fighting || combat.dead) return;
    const status = coda.air.update(dt);
    stations.track(coda.air.beacon, player);
    if (status === 'pursuit') {
      coda.checkpoint = status;
      coda.leg = coda.air.leg;
    }
    if (relayDisabled() && !coda.relayDamageShown) {
      coda.relayDamageShown = true;
      stations.setBackupDamaged(true);
    }
    if (status === 'awaitingBoss') {
      player.ap = Math.min(player.apMax, player.ap + player.apMax * .22);
      player.en = 100; player.overheat = 0;
      combat.rifle.ammo = combat.rifle.mag; combat.rifle.reload = -1;
      startCodaFight('boss', true);
    } else if (status === 'won') {
      combat.phase = 'done'; combat.lockTarget = null; combat.soft = null;
      stations.show(2);
      combat.lines([['白鷺', relayDisabled() ? '主機燒了。先落地關電，再到前面的維修箱接旁路。' : '上空乾淨了。備援台還能用，降落接上隼的線路。']], true, 3.4);
      audio.music('off'); syncCodaUI();
    }
  }

  function updateCoda(dt, use) {
    const point = codaTarget();
    if (!point || state !== 'coda' || coda.film) return;
    coda.wait = Math.max(0, coda.wait - dt);
    coda.arrival += dt;
    codaHUD.classList.toggle('coda-intro', coda.arrival < 3.4);
    const text = (el, value) => { if (el.textContent !== value) el.textContent = value; };
    const charging = coda.air?.relayState === 'charging';
    codaEmergency.hidden = !charging;
    if (coda.air?.fighting) {
      codaHeading.hidden = true;
      if (point.step === 'pursuit') {
        const b = point.beacon, leg = coda.air.leg;
        text(codaObjective, `追擊 ${leg + 1} / ${CODA_CHASE.length}　${CODA_CHASE[leg].name}`);
        if (b) {
          const dx = b.x - player.pos.x, dz = b.z - player.pos.z;
          codaHeading.hidden = false;
          codaHeading.style.transform = `rotate(${Math.atan2(dx, dz) - player.yaw}rad)`;
          const dy = Math.round(world.height(b.x, b.z) + b.height - player.pos.y);
          text(codaDistance, `${Math.round(Math.hypot(dx,dz))} m　${Math.abs(dy)<=b.radius?'高度符合':(dy>0?'升高 ':'降低 ')+Math.abs(dy)+' m'}`);
          text(codaHint, player.flying ? '飛過青色航標，補充能量並干擾敵機。' : (input.touch.on?'按住衝刺並抬頭':'按住 Shift 抬頭起飛')+'，穿過青色航標。');
        } else {
          text(codaDistance, '航標接通');
          text(codaHint, '擊退剩餘攔截機，解除空域封鎖。');
        }
        return;
      }
      if (charging) {
        text(codaObjective, '夜鷺正瞄準備援中繼台');
        text(codaDistance, `剩 ${coda.air.relaySeconds.toFixed(1)} 秒`);
        text(codaHint, '集中攻擊夜鷺，打斷光束蓄力。');
        codaInterrupt.value = coda.air.relayProgress;
        return;
      }
      const p = coda.air.boss ? coda.air.boss.pos : coda.air.focus?.pos;
      text(codaObjective, point.step === 'boss2' ? '夜鷺・第二階段' : point.step === 'boss1' ? '夜鷺・第一階段' : '擊退空中攔截隊');
      text(codaDistance, p ? `${Math.round(player.pos.distanceTo(p))} m` : '');
      text(codaHint, relayDisabled() ? '備援台遭擊中。先擊退夜鷺，再落地接手動旁路。'
        : point.step === 'boss2' ? '追蹤飛彈接近時橫移或變換高度，等它收招再反擊。' : '用高度差避開射線；鎖定飛彈能追上空中目標。');
      return;
    }
    if (point.step === 'linked') return;
    const a = Math.atan2(point.x - player.pos.x, point.z - player.pos.z) - player.yaw;
    codaHeading.hidden = false; codaHeading.style.transform = `rotate(${a}rad)`;
    const count = CODA_STOPS.length + (relayDisabled() ? CODA_BYPASS.length - 1 : 0);
    text(codaObjective, `${coda.index + 1} / ${count}　${point.name}`);
    const dy = Math.round(point.y - player.pos.y);
    text(codaDistance, `${Math.round(point.distance)} m${point.height && dy ? ` · ${dy > 0 ? '上方' : '下方'} ${Math.abs(dy)} m` : ''}`);
    text(codaHint, coda.wait > 0 ? '接收通訊中…'
      : point.near ? `${input.touch.on ? '觸碰互動' : '按 E'}　${point.action}`
        : point.height ? (input.touch.on ? '按住上升，飛到天線旁的光圈' : '按住空白鍵升空，靠近空中的光圈')
          : player.grounded ? '跟著指示接近地面的光圈' : '按住衝刺低頭飛下去，貼近地面放開；落地後才能接通');
    if (!use || !point.near || coda.wait > 0) return;
    coda.index++;
    combat.sub = null; combat.subQ.length = 0;
    audio.ui('confirm');
    if (point.step === 'archive') {
      combat.lines(CODA_ARCHIVE, false, 3.4);
      coda.wait = combat.talkLeft + .05;
      stations.show(coda.index);
    } else if (point.step === 'relay') {
      stations.show(coda.index, false);
      startCodaFight('interceptors', true);
    } else if (point.step === 'isolate') {
      combat.lines([['白鷺', '短路隔開了。前面的維修箱還能供電，去接通它。']], false, 2.8);
      coda.wait = combat.talkLeft + .05;
      stations.show(coda.index);
    } else {
      stations.show(coda.index);
      startCodaFilm('reveal', codaStationPoint(point, world));
    }
    updateCoda(0, false);
  }

  // 標題畫面：外部鏡頭繞著機體轉
  cockpitView(false);
  cockpit.root.visible = false;

  // ---------------------------------------------------------------- 主迴圈
  const clock = new THREE.Clock();
  let t = 0, odV = 0, speedV = 0, flashV = 0, dangerV = 0;
  const fwd = new THREE.Vector3(), tmp = new THREE.Vector3(), foot = new THREE.Vector3();
  const idle = { mx: 0, my: 0, lookX: 0, lookY: 0 };
  window.__game = { fake: null, titleVisual, launch: (n) => launch(n), replay: (n, cp) => replay(n, cp), stages: STAGES, toTitle: () => toTitle(), player, hero, world, post, cockpit, camera, get combat() { return combat; }, get ground() { return ground; }, get state() { return state; }, get coda() { return codaTarget(); }, get codaFilm() { return coda?.film || null; }, get airFight() { return coda?.air || null; }, fx, audio, input };

  // 配合螢幕更新率，每張間隔一樣長（見 frame-rate.mjs）；?fps=0 不限、?fps=30 之類可指定
  const FPS = q.has('fps') ? +q.get('fps') : 60, pace = new RefreshGate(); window.__game.pace = pace;
  const frameGate = new FrameGate();
  const speed = autoQuality({ gl: renderer.getContext(), store, set: setQuality, level: () => store.get('q', 1), playing: () => ['boot', 'play', 'coda', 'ground'].includes(state), limit: FPS || 60 });
  window.__game.speed = speed;
  function frame(now) {
    requestAnimationFrame(frame);
    if (document.hidden || state === 'paused') { clock.getDelta(); input.endFrame(); return; }
    const idle = state === 'brief' ? 15 : state === 'title' ? 30 : 0; if (idle || q.has('fps') ? !frameGate.ready(now, idle || FPS) : !pace.ready(now)) return;
    speed.frame(now, renderer.info);
    tick(Math.min(0.05, clock.getDelta()));
  }
  // 測試用：__game.fake 可覆蓋操作；__game.run(秒) 在背景分頁也能推進
  window.__game.tick = (d) => tick(d);
  window.__game.run = (sec, d = 1 / 60) => { for (let i = 0; i < sec / d; i++) tick(d); };
  function tick(rdt) {
    if (state === 'paused') { input.endFrame(); return; }
    t += rdt;
    const dt = rdt * (combat ? combat.timeScale : 1);

    if (state === 'brief') {
      // Show the live district before deployment without ticking threats, objectives or the clock.
      district.frameDistrict(camera,combat.def,0,world,true);
      world.followShadow(camera.position);
      hero.root.visible=false;
      renderer.render(scene,camera);
      hero.root.visible=true;
      input.endFrame();
      return;
    }
    if (state === 'title') {
      frameTitle(camera, true);
      titleVisual.render(rdt, camera);
      hud.clear();
      input.endFrame();
      return;
    }

    frameTitle(camera, false);
    if (state === 'assembling') {
      hud.clear();
      const x=hud.x;
      x.save(); x.fillStyle='#0c171f'; x.fillRect(0,0,hud.c.width,hud.c.height);
      x.fillStyle='#b8fbff'; x.textAlign='center'; x.font='bold '+Math.round(hud.d*21)+'px sans-serif';
      x.fillText(combat.def.ground+'　整備中…',hud.c.width/2,hud.c.height/2); x.restore();
      input.endFrame();
      return;
    }
    if (state === 'ground') {
      const controls=input.state(rdt);
      if (window.__game.fake) Object.assign(controls,window.__game.fake);
      if (controls.pause || input.pressed('Tview')) { input.unlock(); pause(); input.endFrame(); return; }
      const route=ground.tick(rdt,controls,t,shake,quality);
      input.endFrame();
      if (route) {
        combat.groundRoute=route;
        const groundSignal=ground.route.signal;
        // Death in the first mech sector must not replay the entire rescue.
        leaveGround();
        const {x,y,z}=player.pos;
        combat.cp={sec:0,x,y,z,yaw:player.yaw,stats:{...combat.stats},groundRoute:route,groundSignal,used:0};
        startMech(1.8,true);
      }
      return;
    }
    // ---- 開機
    if (state === 'boot') {
      boot = Math.min(1, boot + rdt / bootLen);
      if (boot >= 1) { state = 'play'; combat.start(); }
    }
    const inCoda = state === 'coda', live = state === 'play' || state === 'boot' || inCoda;
    if(!sideStory&&state==='play'&&input.pressed('KeyJ')){history.open(historyAt());input.endFrame();return;}
    let inp = input.state(rdt);
    if (window.__game.fake) Object.assign(inp, window.__game.fake);
    if (inp.pause && live) { input.unlock(); pause(); input.endFrame(); return; }
    if (inCoda && coda.film) {
      const done = input.pressed('Space') || input.pressed('Enter') || cinematic.update(rdt);
      if (!done) updateCodaFilmText();
      hud.clear(); post.u.boot.value = 1; post.u.damage.value = 0; post.u.speed.value = 0;
      post.u.flash.value = 0; post.u.danger.value = 0; post.u.overdrive.value = 0;
      world.followShadow(player.pos);
      post.render(t); input.endFrame();
      if (done) endCodaFilm();
      return;
    }
    if (openingShot && (state !== 'boot' || boot >= (openingShot==='district'?.66:.86) || inp.view || inp.fire || input.pressed('Space') || input.pressed('Enter'))) {
      if(openingShot==='district'){ camera.fov=cockpit.baseFov;camera.updateProjectionMatrix(); }
      openingShot = null;
      applyView();
    }
    if (wheelView) { wheelView = false; inp.view = true; }
    if (inp.view && live) { tpView = !tpView; store.set('view', tpView ? 1 : 0); applyView(); }
    // 電影鏡頭：操作先停住（按住的開火不算，重新按一下才跳過）
    if (combat.killcam?.active) {
      combat.killcam.update(rdt, inp.fire && !fireHeld || input.pressed('Enter'));
      if (combat.killcam.active && !combat.cq.exec) Object.assign(inp, idle, { fire: false, lockHold: false, lockRelease: false, qb: false, boost: false, jump: false, flight: false, descend: false, shield: false, cannon: false, hardLock: false, od: false, reload: false, view: false });
    } else combat.killcam?.update(rdt);
    fireHeld = !!inp.fire || !!combat.killcam?.active && fireHeld;
    const canMove = live && (state !== 'boot' || boot > 0.85) && !combat.dead;
    if (!canMove) inp = Object.assign({}, inp, idle, { fire: false, lockHold: false, lockRelease:false, qb: false, boost: false, jump: false, hover: false, flight:false,descend:false,flightBlocked:true, shield: false, cannon: false, hardLock: false, od: false, reload: false, lookX: state === 'result' ? 0 : inp.lookX, lookY: state === 'result' ? 0 : inp.lookY });

    // 光波砲充能／發射中：機體要撐住後座——轉向變慢、走不快、不能衝刺
    if (combat && combat.cannon.phase) inp = Object.assign({}, inp, { lookX: inp.lookX * 0.45, lookY: inp.lookY * 0.45, mx: inp.mx * 0.35, my: inp.my * 0.35, boost: false });

    // ---- 自機
    if (combat.enc?.front?.pilot) inp = combat.enc.front.pilot(dt, inp);
    const seat = combat.enc?.stager || null;   // 坐在巨砲上、斷手的戲：操作與鏡頭都交給它
    if (seat && input.pressed('Enter')) seat.skip?.();
    if (seat) inp = seat.pilot(dt, inp);
    if (!!seat !== gunView) { gunView = !!seat; if (seat) { cockpitView(false); cockpit.root.visible = false; seeOff(); } else { applyView(false); camera.fov = cockpit.baseFov; camera.updateProjectionMatrix(); } }
    const aiming = !!(ikaruga && canMove && !openingShot && combat.phase !== 'done' && (inp.lockHold || inp.lockRelease || (scopeView && combat.followingShot && !inp.fire && !inp.view)));
    if (aiming !== scopeView) { scopeView = aiming; applyView(false); }
    if (aiming) inp = { ...inp, lookX: inp.lookX / scopeZoom, lookY: inp.lookY / scopeZoom };
    player.update(dt, inp);
    if (inCoda) updateCoda(rdt, inp.cannon);
    // 互動當下即交給過場鏡頭，不讓這一幀的 E 在新戰鬥裡變成光波砲。
    if (inCoda && coda.film) { input.endFrame(); return; }
    hero.animate(dt, player.animState(combat.aimPoint, combat.shield.active, !!combat.cannon.phase));
    if (hero.footfall) {
      weightBump(WEIGHT.step, clamp(player.speed / 14, 0.4, 1) * (player.boosting ? WEIGHT.step.runK : 1) * (player.grounded ? 1 : 0), hero.footfall);
      const s = clamp(player.speed / 16, 0.35, 1.3);
      audio.footstep(s);
      cockpit.kick('step', s, hero.footfall);
      hero.bones[hero.footfall > 0 ? 'ankleR' : 'ankleL'].getWorldPosition(foot);
      foot.y = player.pos.y;
      if (player.speed > 6) fx.dust(foot, 0.35 + 0.25 * s);
    }
    if (hero.servo > 0.05) audio.servo(hero.servo);
    const rush = flightRush(player);
    rushV += (rush - rushV) * (1 - Math.exp(-dt * (rush > rushV ? 3.2 : 2.4)));
    audio.boost(player.thrust); audio.airflow(player.flying ? clamp(player.speed / FLIGHT.boost, 0, 1) : 0);
    const groundY = world.landingSite ? Math.max(0, world.support(player.pos.x, player.pos.z, .45, player.pos.y))
      : overBay(world, player.pos) ? BAY.level : world.height(player.pos.x, player.pos.z);
    const agl = player.pos.y - groundY;
    if (player.thrust > 0.2 && agl < 22) fx.thrusterWash(tmp.set(player.pos.x, player.pos.y - agl, player.pos.z), player.thrust * (1 - agl / 22));
    // 貼地高速：兩側捲起塵土，海面上是水花；空中有薄霧從旁邊掠過
    if (rushV > .05) {
      if (agl < 24) fx.groundRush(tmp.set(player.pos.x, player.pos.y - agl, player.pos.z), player.vel, rushV * (1 - agl / 24), overBay(world, player.pos));
      if (!scopeView) fx.airRush(camera.position, player.vel, rushV);
    }
    if (player.grounded && player.boosting) fx.skid(player.pos, player.vel, 0.6);

    // ---- 駕駛艙（擺鏡頭）
    const C = combat;
    feel.update(rdt, player.vel, player.yaw, player.flying);
    const radar = C.radar();
    cockpit.update(dt, hero, {
      yaw: player.yaw, pitch: player.pitch, vel: player.vel, calm: !shake, boot, scopeZoom: scopeView ? scopeZoom : 1, penetratorArmed: C.penetratorArmed,
      move: { x: inp.mx, y: inp.my }, turn: { x: inp.lookX * 25, y: inp.lookY * 25 },
      boost: player.boosting, rush: rushV, hover: player.hovering, speed: player.speed, alt: agl, vs: player.vel.y,
      ap: player.ap, apMax: player.apMax, en: player.en / 100, parts: C.parts,
      blade: C.blade?.on && (C.blade.duel ? 'duel' : true), rifle: C.rifle, msl: { ready: C.msl.cd >= 1 ? C.msl.max : 0, max: C.msl.max, marked:C.markFor, cd: C.msl.cd, locks: C.msl.locks.length },
      shield: C.shield, cannon: C.cannon, od: C.od, lockAlert: C.lockAlert, danger: player.ap / player.apMax < 0.3 ? 1 : 0,
      radar, px: player.pos.x, pz: player.pos.z, route: C.enc && C.enc.ahead, wp: C.enc && C.enc.wp, streets: C.enc?.front?.chart,
    });
    if (C.killcam?.active) C.killcam.place(camera, rdt);
    else if (openingShot === 'district') district.frameDistrict(camera,C.def,boot/.66,world);
    else if (openingShot === 'fuji') world.frameFuji(camera, player, Math.min(1,boot/.86));
    else if (openingShot === 'landing') {
      const bow = world.landingSite.ship.position.x;
      camera.position.set(bow - 155 + 31 * boot, 64 - 12 * boot, -143 + 24 * boot);
      camera.lookAt(bow + 39, 7, 14);
    } else if (gunView) combat.enc.stager?.camera(camera);
    else if (tpView && !scopeView) chaseCam(rdt);
    if (C.enc?.front?.cameraRoll && !C.killcam?.active) camera.rotateZ(C.enc.front.cameraRoll);
    C.aimSkip = tpView && !scopeView ? chaseSkip : 0; const cine = !!C.killcam?.active;

    // ---- 戰鬥、特效、世界
    const airCombat = inCoda && coda.air?.fighting;
    C.update(dt, !live || (inCoda && !airCombat) ? null : inp, rdt);
    syncLesson();
    if (airCombat) stepCodaFight(rdt);
    if (coda?.film) { hud.clear(); input.endFrame(); return; }
    fx.update(dt);
    world.update(dt);
    world.klConvoy?.update(dt,C.enc.sec,C.enc.state === 'done');
    if (world.tokyoTraffic) world.tokyoTraffic.update(dt, C.enc.sec, C.enc.state === 'done');
    world.followShadow(openingShot==='district' ? camera.position : player.pos);
    camera.getWorldDirection(fwd);
    audio.setListener(camera.position, fwd);
    const danger = player.ap / player.apMax < 0.3 && !C.dead && state !== 'result';
    audio.setDanger(danger);
    // 配樂強度：附近敵人越多、被鎖定、挨打、血少、覺醒，音樂就疊越多層
    let near = 0, scenicThreat = false, scenic = false;
    for (const e of C.enemies) if (!e.dead) {
      const d2 = e.pos.distanceToSquared(player.pos);
      if (d2 < 400 * 400) near += e.vehicle ? 0.5 : e.kind === 'grunt' ? 1 : 1.6;
      if (d2 < 200 * 200) scenicThreat = true;
    }
    if (state === 'play') {
      scenic = scenicMusic.update(rdt,player.pos,world.battlefield === 'city' ? world.kitano?.bounds : null,scenicThreat || C.lockAlert > .1 || C.damageFx > .04);
      missionMusic(scenic);
    }
    audio.setIntensity(state !== 'play' && !airCombat ? 0.15 : gunView ? 1 : scenic ? .22 : clamp(0.2 + near * 0.08 + C.lockAlert * 0.25 + C.damageFx * 0.3 + (danger ? 0.2 : 0) + odV * 0.35 + (C.heat?.level || 0) * .05, 0, 1));

    // ---- 畫面後製
    odV += ((C.od.active ? 1 : 0) - odV) * (1 - Math.exp(-rdt * 4));
    speedV += ((clamp((player.speed - 20) / 40, 0, 1) + rushV * .12) * (player.boosting || player.qbT > 0 || player.dashT > 0 ? 1 : 0.3) - speedV) * (1 - Math.exp(-rdt * 6));
    dangerV += ((danger ? 0.6 : 0) - dangerV) * (1 - Math.exp(-rdt * 3));
    flashV = Math.max(0, flashV - rdt * 3);
    if (C.hitstop > 0 && C.killMark > 0.9) flashV = Math.max(flashV, 0.06);
    post.u.boot.value = state === 'boot' && !openingShot ? boot : 1;
    post.u.damage.value = Math.min(1, C.damageFx * 0.8);
    post.u.overdrive.value = odV;
    post.u.speed.value = speedV;
    post.u.danger.value = dangerV;
    post.u.flash.value = flashV;
    // 瞄準鏡頭：鎖定時另拍一張小的放大畫面，貼在側邊面板
    // 第十一章低畫質保留主 HUD 鎖定，省去莢艙的第二次場景渲染。後視鏡頭看不到莢艙，也不必重畫。
    // 最低畫質也不拍：同一個世界不必畫兩次
    cockpit.targetView(renderer, scene, openingShot || cine || lite.on || (sideStory || coda) && (quality === 0 || tpView) ? null : C.enc?.blaze?.mirror || C.lockTarget);
    if (openingShot || scopeView || cine || gunView) seeOff();
    else seeThrough(C);
    if (expedition && C.enc.B) C.enc.B.root.visible=!openingShot && !(scopeView || C.followingShot);
    lite.update(camera.position);
    post.render(t);

    if (openingShot || cine) hud.clear();
    else hud.draw(rdt, { film: !!C.enc?.stager?.film, boot: state === 'boot' ? boot : 1, combat: C, player, stages: STAGES.length, groundY, tp: tpView && !scopeView, scoped: scopeView,
      label: coda ? `STAGE ${STAGES.length + 1}` : undefined, ceasefire: !!coda && !airCombat });
    input.endFrame();
  }
  requestAnimationFrame(frame);

  // 從前傳《鋼鐵黃昏 零》接過來（?zero）：跳過標題，黑畫面待命；瀏覽器要先有一次操作才能鎖滑鼠、出聲，按一下就直接第 1 關開機
  if (!sideStory && q.has('zero')) {
    const tl = $('title'), kids = [...tl.children];
    tl.style.background = '#000';
    for (const el of kids) el.style.display = 'none';
    const msg = document.createElement('div');
    briefCard(msg, { no: 0, name: '蒼焰', en: 'M-07　STANDBY', kicker: '待命', prompt: '按任意鍵啟動機體' });
    tl.appendChild(msg);
    const go = () => {
      removeEventListener('keydown', go); removeEventListener('pointerdown', go);
      msg.remove(); for (const el of kids) el.style.display = ''; tl.style.background = '';
      launch(1);
    };
    addEventListener('keydown', go); addEventListener('pointerdown', go);
  }
}
