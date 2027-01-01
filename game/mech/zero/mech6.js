// 第 6 章「蒼焰」：坐進蒼焰之後換成本篇的機體戰鬥（player.js／combat.js／hud.js／cockpit.js／fx.js），在第七機庫一帶把獵犬軍團打出基地
//   前傳的街區蓋在本篇城市的正中央。前傳的建築（kit Solid 的盒子）挑「立在地上、比 3.35 m 高」的登記成本篇的碰撞盒：
//   機體撞得到、站得上屋頂、子彈打得到；車、木箱、沙包、鐵絲網這些矮的直接踩過去（可破壞的會被踩爛）
//   基地裡只派機體、直升機、戰機：本篇的戰車只會沿城市道路開，而道路剛好穿過前傳的建築
//   前傳第 6 章是回頭追獨眼（eye-hunt.mjs）：從基地一路追進城裡，戰車在城裡才出場，基地周圍的路口封掉不走
//   本篇的模組一行都沒改：Combat 的 def／tier／spawnGroup／say／damageEnemy 在這裡換掉；目標點（HUD、光柱、雷達）也畫在這裡
//   波次、對白都在 script.js 的 MECH6；main.js 的 frame() 在這章把每一幀交給這裡的 tick()
import * as THREE from 'three';
import { mechCue } from './campaign-cues.mjs';
import { Audio as BaseAudio } from '../audio.js';
import { Player } from '../player.js';
import { Combat } from '../combat.js';
import { HUD as MechHUD } from '../hud.js';
import { Cockpit } from '../cockpit.js';
import { SEE, lerpAngle } from '../mechs.js';
import { waveArrivalTime } from '../reinforcements.mjs';
import { ViewWheel } from '../view-wheel.mjs?v=1';
import { KillCam } from '../killcam.mjs?v=1';

const clamp = THREE.MathUtils.clamp;
const HANGAR = { x0: 10.5, x1: 69.5, z0: 52.5, z1: 111.5, h: 28 };
// 每段最多三台輪流出手，耐打度維持七折；靠射擊頻率與包抄增加壓力。
const TIER = { atk: 3, fire: 1.15, aim: 1.1, dmg: 0.6, ap: 0.7, alt: false };
const IDLE = { mx: 0, my: 0, lookX: 0, lookY: 0, fire: false, lockHold: false, qb: false, boost: false, jump: false, hover: false, flight:false,descend:false,flightBlocked:true, shield: false, cannon: false, hardLock: false, od: false, reload: false };
// 前傳改成人聲版的幾個音效（受傷、跳、落地、換彈、子彈呼嘯），這章換回本篇機體版
const MECH_SFX = new Set(['hurt', 'jump', 'land', 'reload', 'whiz']);
// 戰車不走的路段：基地正中央那九個路口（x、z＝-120、0、120）連出去的路都被前傳的建築壓著（同 encounter.js 的 edgeKey）
const BLOCK = new Set();
for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) BLOCK.add((i * 2 + di + 20) * 100 + (j * 2 + dj + 20));
const BASE = 136;   // |x|、|z| 小於這個＝基地（含外圍高樓）
const L_IN = 2, L_SMALL = 3, L_OFF = 4;   // 基地裡面的東西放在這幾個圖層（見 startMech 開頭、baseLayers）；L_OFF 沒有鏡頭會開
const SANS = 'Rajdhani, "Noto Sans TC", sans-serif';
const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
// 目標點的光柱（同本篇遭遇戰的藍色光柱）
const BEAM_VS = `varying vec2 vUv; varying vec3 vN, vV;
  void main() { vUv = uv; vec4 mv = modelViewMatrix * vec4(position, 1.0); vN = normalMatrix * normal; vV = -mv.xyz; gl_Position = projectionMatrix * mv; }`;
const BEAM_FS = `uniform float t, a, k; varying vec2 vUv; varying vec3 vN, vV;
  void main() {
    float y = vUv.y, f = 1.0 - abs(dot(normalize(vN), normalize(vV)));
    float band = 0.55 + 0.45 * smoothstep(0.7, 1.0, sin(y * 90.0 - t * 5.0));
    float fade = pow(max(1.0 - y, 0.0), 1.5) * smoothstep(0.0, 0.015, y);
    gl_FragColor = vec4(vec3(0.3, 1.6, 2.1) * (0.15 + f * f * 0.9) * band * fade * a * k, 1.0);
  }`;

const cpOf = (W) => (W.cp ? { x: W.cp[0], z: W.cp[1], yaw: W.cp[2] } : { x: W.go[0], z: W.go[1], yaw: 0 });

// 前傳的續玩沿用大破重來的落點。趕路時保留下一個目標，但不把玩家直接送進下一場戰鬥。
export function sortieSave({ S, resumeSave, readSave, writeSave }) {
  const { waves, restart, mission, demo } = S.MECH6;
  if ((S.SAVE_KEY || 'zero') !== 'zero' || mission || demo) return null;
  const saved = resumeSave && readSave('checkpoint');
  let resume = null;
  if (saved?.chapter === 6 && Number.isInteger(saved.wave) && waves[saved.wave]) {
    const wave = saved.wave, gate = saved.gate === true && !!waves[wave].go;
    // 舊存檔若已在操作設備，從目前戰區接戰。
    let last = wave - Number(gate && saved.job?.wave !== wave);
    while (last >= 0 && !waves[last].go) last--;
    resume = { wave, cp: last < 0 ? restart : cpOf(waves[last]), fled: saved.fled === true && !!waves[wave].boss?.flee };
  }
  return {
    resume,
    save(wave, gate, fled) {
      writeSave('checkpoint',{chapter:6,wave,gate,fled});
    },
    win() { writeSave('clear', 1); writeSave('checkpoint', null); }
  };
}

export async function startMech(X) {
  const { renderer, scene, camera, vScene, vCam, post, world, hero, audio, input, zhud, solid, D, fxl, G, S, $, pause, exit } = X;
  const M6 = { ...S.MECH6 };
  const jump = +new URLSearchParams(location.search).get('wave') || 0;   // 測試用：直接從第幾波開始
  const sortie = sortieSave(jump ? { ...X, resumeSave: true, readSave: (k) => k === 'checkpoint' ? { chapter: 6, wave: jump } : X.readSave(k) } : X);
  let mission = null;
  const sequel = S.SAVE_KEY === 'lastline';
  let scoredChoice;
  function scoreWave(k, engaged) {
    scoredChoice = mission?.convoy?.choice;
    audio.music(M6.demo ? (M6.waves[k].boss && !engaged ? 'lGate' : M6.waves[k].cue) : mechCue(sequel, M6, k, engaged, scoredChoice));
  }
  let FX = null;
  try { ({ FX } = await import('../fx.js')); } catch (e) { console.warn('[zero] fx.js 載入失敗，改用空殼', e); }

  // ---------------------------------------------------------------- 場景換成機體的尺度
  scene.fog.density = S.LAYOUT ? 0.00035 : 0.0011;
  camera.fov = 70; camera.near = 0.5; camera.far = 6000; camera.updateProjectionMatrix();
  vCam.fov = 70; vCam.near = 0.05; vCam.far = 20; vCam.updateProjectionMatrix();
  const sc = world.sun.shadow.camera;
  sc.left = -150; sc.right = 150; sc.top = 150; sc.bottom = -150; sc.near = 600; sc.far = 1800; sc.updateProjectionMatrix();
  world.sun.shadow.bias = -0.000035; world.sun.shadow.normalBias = 0.035;
  for (const o of world.cityInst || []) o.visible = true;   // 前傳藏起來的城市樹、路燈、車：飛過外圍高樓看得到
  // 第七機庫的東門：蒼焰已經出來了，鐵捲門放下
  function hangarDoor() {
    const x = 70.15, z0 = 60, z1 = 76, H = 18, N = 24, slat = new THREE.InstancedMesh(new THREE.BoxGeometry(.34, H / N * .94, z1 - z0), new THREE.MeshStandardMaterial({ color: 0x5b6066, metalness: .62, roughness: .56 }), N), m = new THREE.Matrix4(), c = new THREE.Color();
    for (let i = 0; i < N; i++) { slat.setMatrixAt(i, m.makeRotationZ(i ? .13 : 0).setPosition(x, (i + .5) * H / N, (z0 + z1) / 2)); slat.setColorAt(i, i ? c.setScalar(.82 + .3 * ((i * 7919 % 13) / 13)) : c.setRGB(1.9, 1.25, .2)); }
    slat.castShadow = slat.receiveShadow = true; slat.name = 'hangar-shutter'; scene.add(slat);
    world.addCollider({ x0: x - .6, x1: x + .6, z0, z1, top: H });
    world.addCollider({ x0: 10, x1: 70, z0: 52, z1: 112, top: 28.4, bottom: 27 });   // 天窗也站得住
  }
  if (!world.zeroBoxes) {
    world.zeroBoxes = true;
    for (const b of solid.list) if (!b.dead && !b.noRay && b.y0 < 1.5 && b.y1 >= 3.35) world.addCollider({ x0: b.x0, x1: b.x1, z0: b.z0, z1: b.z1, top: b.y1 });
    // 屋頂和樓板：飛過去要站得住，不能穿過去掉進屋裡
    if (M6.hunt) for (const b of solid.list) if (!b.dead && !b.noRay && b.y0 >= 1.5 && b.y1 >= 3.35 && (b.x1 - b.x0) * (b.z1 - b.z0) >= 20) world.addCollider({ x0: b.x0, x1: b.x1, z0: b.z0, z1: b.z1, top: b.y1, bottom: b.y0 });
    if (M6.hunt) hangarDoor();
  }
  // 省效能：人在基地外面時，基地裡面的東西不畫（前傳約 200 個網格，從市區回頭看會多出一百多個 draw call）
  //   外圍高樓 28～34 m：鏡頭在牆外、低於 26 m 時，牆裡面、不超過 30.5 m 高的東西一定被牆擋住；
  //   鏡頭在牆外、高過牆時，小東西（車、箱子、沙包…）只畫 150 m 以內的（見 baseLayers）
  //   用圖層開關，不動 visible（前傳的可破壞物件自己會開關 visible）；影子跟著主鏡頭的圖層，瞄準莢艙的鏡頭也跟著開關
  const smallProps = [];
  {
    const bb = new THREE.Box3();
    scene.updateMatrixWorld(true);
    scene.traverse((o) => {
      if (!o.isMesh || !o.frustumCulled || S.LAYOUT) return;
      for (let h = o; h; h = h.parent) if (h === hero.root) return;
      if (o.isInstancedMesh) { o.computeBoundingBox(); bb.copy(o.boundingBox); } else { if (!o.geometry.boundingBox) o.geometry.computeBoundingBox(); bb.copy(o.geometry.boundingBox); }
      bb.applyMatrix4(o.matrixWorld);
      if (bb.isEmpty() || bb.min.x < -115 || bb.max.x > 115 || bb.min.z < -115 || bb.max.z > 115 || bb.max.y > 30.5) return;
      const small = Math.max(bb.max.x - bb.min.x, bb.max.z - bb.min.z) < 60;
      o.layers.set(small ? L_SMALL : L_IN);
      if (small) smallProps.push({ o, box: bb.clone(), on: true });
    });
  }
  // 爆炸也炸得到前傳的道具（車、油桶、木箱）
  const blast0 = world.blast.bind(world), _p = new THREE.Vector3(), _d = new THREE.Vector3();
  world.blast = (p, r, dmg) => {
    blast0(p, r, dmg);
    for (const o of D.objs) {
      if (!o.alive || o.kind === 'surface' || !o.pos || o.pos.distanceTo(p) > r + 1) continue;
      D.hit(o, 600, o.pos.clone(), _d.subVectors(o.pos, p).normalize().clone());
    }
  };

  // ---------------------------------------------------------------- 聲音、特效、駕駛艙、HUD
  const au = new Proxy(audio, { get: (t, k) => (MECH_SFX.has(k) ? BaseAudio.prototype[k].bind(t) : typeof t[k] === 'function' ? t[k].bind(t) : t[k]) });
  const fx = FX ? new FX(scene, camera, world) : new Proxy({}, { get: (_, k) => (k === 'missile' ? () => ({ pos: new THREE.Vector3(), dir: new THREE.Vector3(0, 0, 1), alive: true }) : () => {}) });
  if (fx.setQuality) fx.setQuality(1);
  await (await import('../cockpit-model.mjs')).loadCockpit();
  const cockpit = new Cockpit(world, camera, vScene, vCam);
  const cv = document.createElement('canvas');
  cv.id = 'hud2'; cv.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:5';
  document.body.appendChild(cv);
  const mhud = new MechHUD(cv, camera);
  zhud.lift = 92;   // 字幕往上移，不壓在機體 HUD 的 AP／武器列上
  // 開場只在右上安全區輪播兩列提示，完整按鍵表隨時能從暫停選單展開。
  const keys = document.createElement('aside');
  let hintPage = -1, showPage;
  if (!input.touch.on) {
    const rows = M6.keys.map(([key, label]) =>
      `<div style="display:flex;gap:12px;align-items:baseline"><b style="color:#7ff3ff;white-space:nowrap">${key}</b><span>${label}</span></div>`);
    const help = document.createElement('details');
    help.style.cssText = 'margin-top:12px;width:min(760px,94vw);font:500 16px/1.55 var(--type-body);color:#e6f4f7;pointer-events:auto';
    help.innerHTML = '<summary style="cursor:pointer;color:#7ff3ff">機甲操作說明</summary>' +
      '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(min(315px,100%),1fr));gap:6px 26px;text-align:left;padding:12px 18px;max-height:32vh;overflow:auto;background:#06131ce8">' + rows.join('') + '</div>';
    $('pause').insertBefore(help, $('resume').parentElement);
    keys.className = 'cc-yield'; keys.style.cssText = 'position:fixed;right:2vw;top:4vh;z-index:6;pointer-events:none;font:500 clamp(15px,1.3vw,18px)/1.5 var(--type-body);color:#e4f3f6;background:rgba(5,15,22,.8);padding:8px 14px;border-right:2px solid #7ff3ff;transition:opacity .6s';
    document.body.appendChild(keys);
    const compact = matchMedia('(max-width:960px), (max-height:570px)');
    function page(i) {
      hintPage = i;
      keys.innerHTML = compact.matches ? '<b style="color:#7ff3ff">P</b>　機甲操作說明' :
        rows.slice(i*2,i*2+2).join('') + '<div style="color:#9bc4ce">P　暫停查看全部操作</div>';
    }
    page(0);
    compact.addEventListener('change', () => { if (hintPage >= 0) page(hintPage); });
    showPage = page;
  }
  for (const [id, t] of M6.touch) { const b = $(id); if (b) { if (t) b.textContent = t; else b.style.display = 'none'; } }
  const nb = $('tNade'); if (nb) nb.style.display = 'none';
  if($('tJump'))$('tJump').textContent='上升';

  // ---------------------------------------------------------------- 自機
  if (hero.hatchOpen) hero.hatchOpen(0);
  let C = null;
  const player = new Player(hero, world, {
    land: (s) => {
      au.land(s); cockpit.kick('land', s);
      hero.landV = (hero.landV || 0) + s * 7;
      if (s > 0.35) fx.dust(new THREE.Vector3(player.pos.x, player.pos.y, player.pos.z), 0.8 + s);
    },
    qb: (dir) => { au.quickBoost(); cockpit.kick('qb', 1); if (player.grounded) fx.skid(player.pos, dir, 1); },
    jump: () => au.jump(),
    stomp: (o) => { au.trample(new THREE.Vector3(o.x ?? player.pos.x, player.pos.y, o.z ?? player.pos.z), o.kind); cockpit.kick('step', 0.5, 0); },
    enOut: () => C && C.note('EN OUT', 'rd'),
  });
  player.apMax = 9000;
  function place(P) {
    player.pos.set(P.x, world.height(P.x, P.z), P.z);
    player.vel.set(0, 0, 0); player.yaw = P.yaw; player.pitch = 0; hero.legYaw = P.yaw;
    player.grounded = true; player.en = 100; player.overheat = 0; player.odT = 0; player.dashT = 0; player.lockMove = 0; player.flying=false;player.flightCut=false;player.hovering=0;player.airT=0;
    player.ap = player.apMax;
    hero.swing = 0; hero.shieldField.update(0, false, 0);
  }
  place(M6.start);
  // 前傳：回頭追獨眼（eye-hunt.mjs）
  const hunt = M6.hunt ? (await import('./eye-hunt.mjs')).createHunt({ scene, world, camera, player, hero, fx, fxl, audio: au, cockpit, waves: M6.waves, touch: !!input.touch?.on, combat: () => C,
    say: (who, text) => zhud.say(who === 'dog' ? '黑犬' : '零號', text, 2.8, true) }) : null;

  // ---------------------------------------------------------------- 視角：預設機體後方（看得到蒼焰的背），滾輪拉近到底換駕駛艙
  let tpView = true, chaseD = 9;
  function cockpitView(on) {
    hero.setFirstPerson(on);
    if (!on) return;
    const shadowMat = hero.meshes.map((m) => m.material).find((m) => m.colorWrite === false);
    for (const m of hero.meshes) if (shadowMat) m.material = shadowMat;
    for (const gl of hero.glows) gl.visible = false;
  }
  function applyView() {
    if (tpView && Math.abs(player.pitch) < 0.02) player.pitch = -0.12;
    cockpitView(!tpView); cockpit.root.visible = !tpView; if (!tpView) seeOff();
  }
  const viewWheel = new ViewWheel(chaseD); let wheelView = false;
  const onWheel = (e) => {
    if (!input.enabled || ending || mission?.blocked) return;
    if (viewWheel.scroll(e, tpView, performance.now() / 1000)) wheelView = true;
    chaseD = viewWheel.distance;
  };
  addEventListener('wheel', onWheel, { passive: true });
  // 正後上方鏡頭（同本篇 main.js 的 chaseCam）：機體置中，撞到建築先縮抬高量再縮距離
  const chasePivot = new THREE.Vector3(), chaseLift = new THREE.Vector3(), chaseOff = new THREE.Vector3(), chaseN = new THREE.Vector3(), chaseE = new THREE.Euler();
  let chaseK = 1, chaseBack = 9, chaseSkip = 0, chaseLiftK = 1;
  function chaseCam(dt) {
    const k = hero.scale;
    camera.quaternion.setFromEuler(chaseE.set(player.pitch, player.yaw + Math.PI, 0, 'YXZ'));
    hero.bones.torso.getWorldPosition(chasePivot);
    chasePivot.y += 5 * k;
    chaseLift.set(0, 5 * k, 0).applyQuaternion(camera.quaternion).add(chasePivot);
    let hit = world.raycast(chasePivot, chaseLift, chaseN);
    chaseLiftK = hit >= 0 && hit <= 1 ? Math.max(0, hit - 0.08) : 1;
    chaseLift.lerpVectors(chasePivot, chaseLift, chaseLiftK);
    const distance = chaseD + Math.min(7, 40 - chaseD) * (hero.chasePull || 0);
    chaseOff.set(0, 0, distance * k).applyQuaternion(camera.quaternion).add(chaseLift);
    hit = world.raycast(chaseLift, chaseOff, chaseN);
    const want = hit >= 0 && hit <= 1 ? Math.max(0.03, hit - 0.04) : 1;
    chaseK = want < chaseK ? want : Math.min(want, chaseK + dt * 1.5);
    camera.position.lerpVectors(chaseLift, chaseOff, chaseK);
    chaseBack = distance * k * chaseK;
    const gy = world.height(camera.position.x, camera.position.z) + 2;
    if (camera.position.y < gy) camera.position.y = gy;
    // 機庫裡：鏡頭不穿出屋頂
    if (inHangar(camera.position) && player.pos.y < HANGAR.h - 1) camera.position.y = Math.min(camera.position.y, HANGAR.h - 1.5);
    chaseSkip = Math.max(0, chaseN.set(0, 0, -1).applyQuaternion(camera.quaternion).dot(chaseOff.subVectors(chasePivot, camera.position)));
  }
  const seeP = new THREE.Vector3(), seeQ = new THREE.Vector3();
  function seeOff() { SEE.c.value.w = 0; SEE.t.value.w = 0; SEE.a.value = 0; }
  function seeThrough() {
    if (!tpView) { seeOff(); return; }
    renderer.getDrawingBufferSize(SEE.res.value);
    SEE.c.value.set(camera.aspect / 2, 0.5, 0.13, 1);
    SEE.a.value = Math.max(clamp((7 - chaseBack) / 4, 0, 0.8), (1 - chaseLiftK) * 0.65);
    for (const gl of hero.glows) gl.visible = SEE.a.value < 0.25;
    const L = C.lockTarget && !C.lockTarget.dead ? C.lockTarget : C.soft;
    SEE.t.value.w = 0;
    if (!L) return;
    camera.updateMatrixWorld();
    L.chest(seeP); seeQ.copy(seeP); seeQ.y += 9 * L.scale;
    seeP.project(camera); seeQ.project(camera);
    if (seeP.z > 1 || Math.abs(seeP.x) > 1.3 || Math.abs(seeP.y) > 1.3) return;
    SEE.t.value.set((seeP.x * 0.5 + 0.5) * camera.aspect, seeP.y * 0.5 + 0.5, Math.min(0.2, Math.abs(seeQ.y - seeP.y) * 0.5 * 1.7 + 0.05), 1);
  }
  const inHangar = (p) => p.x > HANGAR.x0 && p.x < HANGAR.x1 && p.z > HANGAR.z0 && p.z < HANGAR.z1;
  // 基地裡面的東西畫不畫（圖層見開頭）：鏡頭在牆裡＝全畫（跟原本一樣）；在牆外、低於牆頂＝全不畫；在牆外、高過牆頂＝小東西只畫 150 m 以內的
  let baseOut = false;
  function baseLayers() {
    if (S.LAYOUT) return;
    const c = camera.position, out = Math.max(Math.abs(c.x), Math.abs(c.z)) >= 130, high = c.y >= 26;
    for (const cam of [camera, cockpit.tg && cockpit.tg.cam]) {
      if (!cam) continue;
      cam.layers.enable(L_SMALL);
      if (!out || high) cam.layers.enable(L_IN); else cam.layers.disable(L_IN);
    }
    if (!out && !baseOut) return;
    baseOut = out;
    for (const s of smallProps) {
      const on = !out || (high && s.box.distanceToPoint(c) < 150);
      if (on !== s.on) { s.on = on; s.o.layers.set(on ? L_SMALL : L_OFF); }
    }
  }

  // ---------------------------------------------------------------- 戰鬥：本篇的 Combat，波次換成 MECH6.waves
  const DEF = { name: M6.name, en: M6.en, tip: '', groups: M6.waves.map((w) => [...w.list, ...w.reinforce || []].map((a) => a[0])) };
  let boss = null, bossTold = false, started = false, wave = 0;
  // 市區：gate＝目前的目標點（上一波打完、這一波還沒開打）；cp＝大破時從哪裡重來；fled＝會撤退的王牌已經逃了
  let gate = null, cp = M6.restart, fled = false;
  const told = new Set(), flyers = [];
  const reached = (W) => Math.hypot(player.pos.x - W.go[0], player.pos.z - W.go[1]) < W.go[2];
  // 還沒輪到的劇情對白丟掉（戰鬥喊話留著）：打得快的時候，上一段的對白不會一路排到下一段、排到結尾
  const flushTalk = () => { const q = zhud.subQ; for (let i = q.length - 1; i >= 0; i--) if (!q[i].now) q.splice(i, 1); };
  function spawnGroup() {
    const W = M6.waves[this.group]; if (!W) return;   // 已經沒有下一波（Combat 下一幀就判過關）
    const k = this.group;
    // 市區的波次：先出現目標點，走到了才開打（Combat 每一幀都會叫這裡，沒到就先不動）
    if (hunt ? !hunt.ready(k) : W.go && !(mission ? mission.ready(k, W) : reached(W))) { if (!M6.demo || !mission?.blocked) arm(k); return; }
    this.group++;
    wave = k; gate = null;
    if (hunt) clearFar();
    if (W.go) cp = cpOf(W);
    sortie?.save(wave, false, fled);
    mission?.onWave(k);
    if (!M6.demo || k !== 0) this.say(W.title, W.sub, 3.6, W.boss ? 'am' : 'cy');
    this.audio.ui('wave');
    const noDog = W.boss && W.boss.flee && fled;   // 黑犬已經逃了：從這一波重來時只剩掩護他的那幾台
    if (!noDog) for (const [w, t, now] of W.lines) zhud.say(w, t, 3.6, now);
    scoreWave(k, !noDog);
    const A = W.go ? { x: W.go[0], z: W.go[1] } : { x: player.pos.x, z: player.pos.z };
    const list = [...W.list, ...W.reinforce || []];
    list.forEach(([kind, x, z, y], i) => {
      if (kind === 'ace' && noDog) return;
      this.events.push({ spawn: true, t: W.arrivals?.[i] ?? waveArrivalTime(W, i, k === 0), fn: () => {
        const at = x === undefined ? null : { x, z, y: y ?? 0, tx: A.x, tz: A.z };
        if (at && W.groundEntry) at.ground = true;
        if (kind === 'ace' && W.boss?.airborne) {
          at.y = Math.max(world.height(x,z) + y, world.support(x,z,6,1e4) + 18);
          at.harborAir = { role: 'boss', phase: 'beam', side: 1, warning: 0, exposed: 0, shiftT: 0 };
        }
        const e = this.spawn(kind, i, list.length, at);
        if (W.boss?.name && kind === 'ace') { this.boss = e; e.bossName = W.boss.name; }
        if (kind === 'ace' && W.boss) { boss = e; e.ap = e.apMax = Math.round(e.apMax * W.boss.ap); e.flee = W.boss.flee || 0; e.duel = true; e.label = W.boss.name || 'BLACK DOG'; }
      } });
    });
  }
  // 追到下一段：太遠的殘兵撤掉，不會一路拖著
  function clearFar() {
    for (const e of C.enemies.slice()) {
      if (e === hunt.enemy || e.dead || Math.hypot(e.pos.x - player.pos.x, e.pos.z - player.pos.z) < 260) continue;
      if (e.vehicle) e.remove = true; else e.m.root.removeFromParent();
      e.gone = true; au.enemyBoost(e.id, e.pos, 0);
    }
    C.enemies = C.enemies.filter((e) => !e.gone);
  }
  // 目標點出現：上一波清完的大字＋對白（大破重來時不再重播）
  function arm(k) {
    if (gate && gate.k === k) return;
    const W = M6.waves[k];
    gate = { k, W, x: W.go[0], z: W.go[1], t: 0 };
    wave = k;
    if (!C.dead) {
      scoreWave(k,false);
      sortie?.save(wave,true,fled);
    }
    if (told.has(k) || C.dead) return;   // 大破畫面中：重來之後才講
    told.add(k);
    flushTalk();
    if (W.clear) { C.say(W.clear[0], W.clear[1], 4, 'am'); au.ui('clear'); }
    // 緊急修復：一整章只有一條 AP，市區每一段開始前補一些（部位損傷也跟著回來）
    if (W.repair && !C.dead) {
      const add = Math.min(player.apMax - player.ap, player.apMax * W.repair);
      if (add > 1) { player.ap += add; C.note(`EMERGENCY REPAIR  AP +${Math.round(add / player.apMax * 100)}%`, 'gr'); }
      for (const p in C.parts) C.parts[p] = Math.min(1, C.parts[p] + W.repair);
    }
    for (const [w, t, now] of W.talk || []) zhud.say(w, t, 3.6, now);
  }
  function newCombat() {
    if (C) C.dispose();
    fx.clear && fx.clear();
    for (const f of flyers) f.e.m.root.removeFromParent();
    flyers.length = 0;
    C = new Combat({ scene, world, camera, player, hero, fx, audio: au, cockpit, post, onEnd, stage: 3, stageDef: DEF });
    Object.defineProperty(C, 'tier', { value: TIER });
    C.enemyCap = M6.demo ? 3 : S.FIRST_MECH === 4 ? 7 : 9;
    if (M6.demo) C.pursuit = { ready:true };
    Object.defineProperty(C, 'def', { value: DEF });
    world.blocked = BLOCK;   // Combat 開場會把路障清掉（setRoute），這裡再封一次
    C.spawnGroup = spawnGroup;
    C.rush = () => !!mission?.rush;
    C.canAdvance = () => mission ? mission.waveComplete : !C.dead && (!hunt || hunt.over);
    C.missionRetry = restart;
    const say = C.say.bind(C);
    C.say = (text, sub, t, color) => (text === 'STAGE CLEAR' || text === 'ALL CLEAR' ? say(M6.clear[0], M6.clear[1], 4, 'am') : say(text, sub, t, color));
    // 基地的黑犬：怎麼打都不會在這裡倒（留一點血，下一幀 tick() 讓他撤退）；撤退中完全打不到
    const dmg0 = C.damageEnemy.bind(C);
    C.damageEnemy = (e, dmg, stag, pos, dir, crit = false, support = false) => {
      if (e.fleeing) return;
      if (hunt && e === hunt.enemy) {
        dmg = hunt.limit(dmg, crit); if (dmg <= 0) return;
        dmg0(e, dmg, stag, pos, dir, crit, support); return;
      }
      if (e.flee) dmg = Math.min(dmg, Math.max(0, (e.ap - 1) / (e.stagT > 0 && !crit ? 1.4 : 1)));
      dmg0(e, dmg, stag, pos, dir, crit, support);
    };
    boss = null; bossTold = false; gate = null;
    if (hunt) {
      hunt.reset();
      hunt.onward = () => { C.events = C.events.filter((ev) => !ev.spawn); C.spawnGroup(); };
      C.killcam = new KillCam(C, { allow: () => !ending && !hunt.film, start() {}, end() {} });
    }
  }
  newCombat();
  if (M6.mission) {
    const { createMission } = await import(M6.mission);
    mission = createMission({ scene, world, camera, player, hero, audio: au, cockpit, fx, readSave: X.readSave, writeSave: X.writeSave, config: M6, combat: () => C, zhud, input, G, fail: onEnd, resumeSave: X.resumeSave, saveChapter: X.saveChapter });
    if (mission.startWave || (M6.breakout && mission.hasCheckpoint)) { wave = mission.startWave; cp = cpOf(M6.waves[wave]); place(cp); }
  }
  world.hook({ fx, audio: au, cockpit, player, note: (t, c) => C && C.note(t, c), prey: (...a) => C?.prey(...a) || 0, crush: (...a) => C?.crush(...a) });   // 城市大樓打得爛
  function fight(from) { C.start(); C.group = from; started = true; }
  // 大破：從這一波重來（基地裡擺在機庫大門外；市區擺在最後一個走到的目標點）
  function restart() {
    if (mission) wave = mission.restart();
    if (M6.demo) cp = cpOf(M6.waves[wave]);
    newCombat(); place(cp); fight(wave); boot = 0.7;
    for (const [w, t] of M6.down) zhud.say(w, t, 3.4, true);
    scoreWave(wave, false);
  }
  let ending = null, cine = false, fireHeld = false;
  // 電影鏡頭：切到機體外面、收起儀表；拍完換回原本的視角
  function cineView(on) {
    if (on === cine) return;
    cine = on; cv.style.opacity = on ? 0 : 1; if (keys.style) keys.style.visibility = on ? 'hidden' : '';
    if (on) { cockpitView(false); cockpit.root.visible = false; seeOff(); }
    else { applyView(); camera.fov = cockpit.baseFov || 70; camera.updateProjectionMatrix(); }
  }
  function onEnd(ok) {
    if (mission) mission.onEnd(ok);
    if (!ok) { audio.music('fail'); if (!mission) setTimeout(restart, 3400); return; }   // 大破畫面由本篇 HUD 顯示（AP ZERO）
    if (sortie && C.dead) return;
    sortie?.win();
    ending = { t: 0 };
    if (M6.demo) {
      tpView = true; applyView();
      cv.hidden = true; keys.hidden = true; $('touch').style.display = 'none';
    }
    gate = null;
    flushTalk();
    audio.music(M6.final ? 'lHome' : !sequel ? 'zHome' : 'clear');
    for (const [w, t] of M6.end) zhud.say(w, t, 3.8);
  }

  // ---------------------------------------------------------------- 撤退：黑犬（和決戰後剩下的僚機）噴射飛走
  //   從 Combat 拿掉（鎖不到、打不到、不算敵數），動作自己接手：先往上升，越過前面的樓頂才往前衝，冒著煙飛遠了就消失
  function flee(e, path) {
    e.fleeing = true; e.gone = true;
    C.enemies = C.enemies.filter((o) => o !== e);
    if (C.lockTarget === e) C.lockTarget = null;
    if (C.soft === e) C.soft = null;
    C.msl.locks = C.msl.locks.filter((o) => o !== e); e.locks = 0;
    e.warn = 0; e.charge = 0; e.burst = 0; e.volley = 0; e.lunge = 0; e.stagT = 0; e.m.swing = 0;
    e.vel.set(e.vel.x * 0.3, 24, e.vel.z * 0.3); e.grounded = false; e.dropping = false;
    flyers.push({ e, path, i: 0, t: 0, smoke: 0 });
  }
  const _f = new THREE.Vector3();
  function updFlyers(dt) {
    for (let n = flyers.length - 1; n >= 0; n--) {
      const F = flyers[n], e = F.e, p = e.pos;
      F.t += dt;
      const [tx, tz, alt] = F.path[F.i];
      let dx = tx - p.x, dz = tz - p.z, dl = Math.hypot(dx, dz);
      if (dl < 30 && F.i < F.path.length - 1) F.i++;
      dx /= dl || 1; dz /= dl || 1;
      // 前方 45 m 的樓頂：還沒高過它就只往上、不往前（不穿牆）
      const roof = Math.max(world.support(p.x, p.z, 6, 1e4), world.support(p.x + dx * 45, p.z + dz * 45, 8, 1e4));
      const want = Math.max(world.height(p.x, p.z) + alt, roof + 22);
      const go = clamp((p.y - roof - 4) / 14, 0, 1) * Math.min(1, F.t / 0.8);
      e.vel.x = damp(e.vel.x, dx * 72 * go, 2.2, dt); e.vel.z = damp(e.vel.z, dz * 72 * go, 2.2, dt);
      e.vel.y = damp(e.vel.y, clamp((want - p.y) * 1.1, -8, 30), 3, dt);
      p.addScaledVector(e.vel, dt);
      e.face = lerpAngle(e.face, Math.atan2(dx, dz), 1 - Math.exp(-dt * 5));
      e.m.animate(dt, { vel: e.vel, grounded: false, boost: 0, flight: 1, torsoYaw: e.face, pitch: 0, thrust: 1, aim: null, lean: 0 });
      au.enemyBoost(e.id, p, 1);
      F.smoke += dt * 22;
      while (F.smoke >= 1) { F.smoke -= 1; fx.trail(e.chest(_f)); }
      if (F.t > 7.5 || Math.hypot(p.x - player.pos.x, p.z - player.pos.z) > 520) {
        e.m.root.removeFromParent(); au.enemyBoost(e.id, p, 0);
        flyers.splice(n, 1);
      }
    }
  }
  // 戰車被擠進基地（路口封了，但重新找路時可能落在外圍高樓底下）：搬回這一波的戰場旁邊的路上
  function tankGuard() {
    const A = gate || M6.waves[wave], go = A.go || (A.W && A.W.go);
    if (!go) return;
    for (const v of C.vehicles.list) {
      if (v.kind !== 'tank' || v.state !== 'alive' || Math.abs(v.pos.x) > BASE || Math.abs(v.pos.z) > BASE) continue;
      C.vehicles.placeTank(v, 0, 1, true, { x: go[0] + 130, z: go[1], tx: go[0], tz: go[1] });
    }
  }

  // ---------------------------------------------------------------- 目標點：地上的光柱＋HUD（航向帶菱形、目標字、畫面上的菱形／畫面外箭頭）＋駕駛艙雷達
  //   本篇 HUD 只畫遭遇戰（combat.enc）的目標點，這章的目標點照它的樣式自己畫在同一張畫布上
  const beacon = (() => {
    const mat = new THREE.ShaderMaterial({ uniforms: { t: { value: 0 }, a: { value: 0 }, k: { value: 1 } }, vertexShader: BEAM_VS, fragmentShader: BEAM_FS, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
    const core = mat.clone(); core.uniforms.t = mat.uniforms.t; core.uniforms.a = mat.uniforms.a; core.uniforms.k = { value: 2.6 };
    const gemMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.7, 2.8, 3.4), transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
    const root = new THREE.Group();
    const add = (m) => { m.frustumCulled = false; m.userData.noAO = true; m.castShadow = m.receiveShadow = false; root.add(m); return m; };
    add(new THREE.Mesh(new THREE.CylinderGeometry(5, 5, 170, 24, 1, true).translate(0, 85, 0), mat));
    add(new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.9, 170, 10, 1, true).translate(0, 85, 0), core));
    const gem = add(new THREE.Mesh(new THREE.OctahedronGeometry(3.2, 0), gemMat));
    gem.scale.set(1, 1.7, 1);
    root.visible = false;
    scene.add(root);
    return { root, mat, gem, a: 0, t: 0 };
  })();
  function beaconFx(dt) {
    const B = beacon, on = gate && !ending && !hunt && !mission?.quiet ? 1 : 0;
    B.t += dt;
    B.a += (on - B.a) * (1 - Math.exp(-dt * 3));
    if (gate) B.root.position.set(gate.x, world.height(gate.x, gate.z), gate.z);
    B.root.visible = B.a > 0.01;
    B.mat.uniforms.t.value = B.t; B.mat.uniforms.a.value = B.a * .1;   // 只留一道淡影，不蓋住準星與敵人；方向由 HUD 菱形指示
    B.gem.material.opacity = B.a * .25; B.gem.rotation.y = B.t * 1.6; B.gem.position.y = 38 + Math.sin(B.t * 2) * 1.5;
  }
  const _g = new THREE.Vector3(), DEG = Math.PI / 180;
  function drawGoal() {
    if (!gate || boot < 0.8 || ending || C.dead || mission?.quiet) return;
    const h = mhud, X = h.x, s = h.s, W = h.w, H = h.h, g = gate;
    const dist = Math.hypot(player.pos.x - g.x, player.pos.z - g.z), dm = `${Math.round(dist)}m`;
    const fade = Math.min(1, g.t / 0.6);
    X.globalAlpha = fade;
    // 航向帶：目標方位（青色菱形，超出 ±30° 貼在兩端）
    const f = h.fwd, hdg = ((-Math.atan2(f.x, f.z) / DEG) % 360 + 360) % 360;
    const hx = W / 2, hy = h.tp(0, 0.4)[1], kp = 150 * s / 30;
    const rb = ((-Math.atan2(g.x - h.cam.position.x, g.z - h.cam.position.z) / DEG - hdg) % 360 + 540) % 360 - 180;
    const bx = hx + clamp(rb, -30, 30) * kp, q = 4 * s;
    X.beginPath(); X.moveTo(bx, hy + 3 * s); X.lineTo(bx + q, hy + 3 * s + q); X.lineTo(bx, hy + 3 * s + q * 2); X.lineTo(bx - q, hy + 3 * s + q); X.closePath();
    h.sk('cy', Math.abs(rb) > 30 ? 0.55 : 1, 1.3);
    // 目標字＋距離（航向帶下方；連殺升溫出現時往下讓）；還在基地裡就多一行怎麼過牆
    const chainOn = C.heat?.value > 0;
    const y = hy + (chainOn ? 42 : 25) * s;
    h.text(`${g.W.obj}  ▶ ${dm}`, W / 2, y, 15, 'cy', 0.8 + 0.2 * Math.sin(h.t * 4), 'center', 700, SANS);
    if (g.W.hint && Math.abs(player.pos.x) < 128 && Math.abs(player.pos.z) < 128) h.text(g.W.hint, W / 2, y + 19 * s, 13, 'am', 0.95, 'center', 600, SANS);
    // 目標點（光柱頂端的高度）：畫面內＝菱形＋距離，畫面外＝邊緣箭頭
    const p = h.proj(_g.set(g.x, world.height(g.x, g.z) + 38, g.z), {});
    if (!(p.front && p.x > 30 && p.x < W - 30 && p.y > 30 && p.y < H - 30)) h.edgeMark(p, 'cy', dm, W, H, 0.9);
    else {
      const r = 11 * s, k = 1 + 0.12 * Math.sin(h.t * 5);
      X.beginPath(); X.moveTo(p.x, p.y - r * k); X.lineTo(p.x + r * k, p.y); X.lineTo(p.x, p.y + r * k); X.lineTo(p.x - r * k, p.y); X.closePath();
      X.fillStyle = 'rgba(127,243,255,0.2)'; X.fill();
      h.sk('cy', 0.95, 1.6);
      h.text(dm, p.x, p.y + r + 11 * s, 11, 'cy', 0.95, 'center', 700);
    }
    X.globalAlpha = 1;
  }

  // ---------------------------------------------------------------- 開場
  let T = 0, boot = M6.demo ? 1 : 0, odV = 0, speedV = 0, flashV = 0, dangerV = 0;
  zhud.sub = null; zhud.subQ.length = 0;   // 上一章（駕駛艙）還沒播完的字幕不帶過來
  if (!M6.demo) zhud.title(M6.breakout ? M6.label : `第 ${M6.chapter || 6} 章　${M6.name}`, M6.en, 4.5, true);
  if (sortie?.resume) {
    ({ wave, cp, fled } = sortie.resume);
    place(cp); fight(wave); boot = 0.7;
  } else {
    if (sortie) X.writeSave('checkpoint', { chapter: 6 });
    if (hunt) hunt.intro();
    for (const [w, t] of M6.start.lines) zhud.say(w, t, 3.6);
  }
  scoreWave(wave, false);
  // 黑畫面底下先把會用到的角度各畫一次：材質先編好，開場切鏡頭才不會頓
  if (hunt) {
    hero.root.visible = true; if (hunt.enemy) hunt.enemy.m.root.updateMatrixWorld(true);
    for (const [x, y, z, a, b, c] of hunt.views) {
      camera.position.set(x, y, z); camera.up.set(0, 1, 0); camera.lookAt(a, b, c); camera.updateMatrixWorld(true); baseLayers(); world.followShadow(player.pos); post.render(0);
      await new Promise((r) => setTimeout(r, 0));
    }
  }
  // 任務關：這一章會出現的敵機和爆炸也先畫一次，第一台出現、第一次爆炸才不會卡住
  if (mission && !M6.demo) {
    const yaw = player.yaw, fx0 = Math.sin(yaw), fz0 = Math.cos(yaw), P0 = player.pos, eye = P0.clone().setY(P0.y + 14), cast = [], kinds = mission.kinds || [...new Set(M6.waves.flatMap((w) => [...w.list, ...w.reinforce || []].map((a) => a[0])))];
    kinds.forEach((kind, i) => { const side = (i - (kinds.length - 1) / 2) * 7, x = P0.x + fx0 * 26 + fz0 * side, z = P0.z + fz0 * 26 - fx0 * side; try { const e = C.spawn(kind, i, kinds.length, { x, z, y: P0.y + 8, tx: P0.x, tz: P0.z }); e.pos.set(x, P0.y + 2, z); if (e.m?.root) { e.m.root.position.copy(e.pos); e.m.root.visible = true; } cast.push(e); } catch (x) { console.warn('[mech6] 預先編譯略過', kind, x); } });
    const at = new THREE.Vector3(P0.x + fx0 * 30, P0.y + 6, P0.z + fz0 * 30); fx.explosion(at, .8); fx.impact(at.clone(), new THREE.Vector3(0, 1, 0), 'metal'); fx.dust?.(at.clone(), 1);
    const views = [[eye, at]], home = P0.clone();   // 出發點往前看，加上每個戰場往四面看
    if (mission.warm) views.push(...mission.warm); else for (const W of M6.waves) if (W.go) { const o = new THREE.Vector3(W.go[0], world.height(W.go[0], W.go[1]) + 14, W.go[1]); for (const [a, b] of [[0, -1], [1, 0], [0, 1], [-1, 0]]) views.push([o, o.clone().add(new THREE.Vector3(a * 60, -3, b * 60))]); }
    for (const [i, [from, to, set]] of [views[0], ...views].entries()) {
      set?.();
      if (i > 1) { player.pos.copy(from).setY(from.y - 14); const f = to.clone().sub(from).normalize(); cast.forEach((e, k) => { const p = from.clone().addScaledVector(f, 30).add(new THREE.Vector3(-f.z, 0, f.x).multiplyScalar((k - (cast.length - 1) / 2) * 7)); e.pos.copy(p); e.m?.root?.position?.copy(p); }); }
      C.vehicles.render(); camera.position.copy(from); camera.up.set(0, 1, 0); camera.lookAt(to); camera.updateMatrixWorld(true); baseLayers(); fx.update(1 / 60); world.followShadow(player.pos); post.render(0); await new Promise((r) => setTimeout(r, 0));
    }
    player.pos.copy(home);
    for (const e of cast) { if (e.vehicle) e.remove = true; e.m?.root?.removeFromParent(); e.gone = true; }
    newCombat();
    mission.warmed?.();
  }
  $('fade').style.transition = 'opacity 1.2s'; $('fade').style.opacity = 0;
  const fwd = new THREE.Vector3(), foot = new THREE.Vector3(), tmp = new THREE.Vector3();
  const [fadeAt, cardAt, exitAt, exitLimit] = M6.demo ? [10.5, 12, 14.2, 17] : M6.breakout ? [4.5, 6.3, 9, 11] : M6.quick ? [6.5, 8.3, 11, 13] : [12, 14.2, 19, 26];

  function tick(rdt) {
    if (mission && ending?.go) return;
    if (mission?.blocked && !ending) { C.stopShield(); if (input.state(rdt).pause) { input.unlock(); pause(); } return; }
    T += rdt;
    const dt = rdt * C.timeScale;
    boot = Math.min(1, boot + rdt / 2.6);
    let inp = input.state(rdt);
    if ((M6.demo || sortie) && (input.pressed('Tfire') || input.pressed('M0'))) inp.fire = true;
    if (window.__m6.fake) Object.assign(inp, window.__m6.fake);
    if (inp.pause && !ending) { input.unlock(); pause(); return; }
    if (wheelView) { wheelView = false; inp.view = true; }
    if (inp.view && !ending) { tpView = !tpView; applyView(); }
    if (!(boot > 0.85 && !C.dead && !ending && !mission?.blocked)) inp = Object.assign({}, inp, IDLE);
    // 電影鏡頭：按住的開火不算，重新按一下才跳過
    const tap = !!inp.fire && !fireHeld || input.pressed('Enter'); fireHeld = !!inp.fire;
    if (hunt) {
      if (hunt.film && tap && hunt.film.t > .6) hunt.skip();
      C.killcam.update(rdt, tap);
      if (hunt.film || C.killcam.active && !C.cq.exec) inp = Object.assign({}, inp, IDLE);
      hunt.pose(dt);
      if (gate && hunt.enemy) { gate.x = hunt.enemy.pos.x; gate.z = hunt.enemy.pos.z; if (hunt.running && C.phase === 'fight' && !C.dead) C.spawnGroup(); }
      cineView(!!hunt.film || C.killcam.active);
    }
    if (mission && 'film' in mission) { if (mission.film) { if (tap) mission.skip(); inp = Object.assign({}, inp, IDLE); } cineView(mission.film); }   // 任務自己的電影鏡頭
    // 坐上砲台之類的：操作與鏡頭交給任務
    if (mission?.seat && !mission.film && !ending) { if (!tpView) { tpView = true; applyView(); } inp = mission.pilot(inp); }
    if (C.cannon.phase) inp = Object.assign({}, inp, { lookX: inp.lookX * 0.45, lookY: inp.lookY * 0.45, mx: inp.mx * 0.35, my: inp.my * 0.35, boost: false });

    // ---- 自機
    if (hunt?.film?.kind !== 'intro' && !mission?.film) { if (hunt?.film) player.flying = false; if (mission?.steer) inp = mission.steer(inp); if (mission?.hop) mission.fly(dt, inp); else player.update(dt, inp); }
    if (inHangar(player.pos) && player.pos.y > HANGAR.h - 19 && player.pos.y < HANGAR.h - 6) { player.pos.y = HANGAR.h - 19; player.vel.y = Math.min(0, player.vel.y); }   // 機庫屋頂
    if (!hunt?.film || hunt.film.kind !== 'intro') hero.animate(dt, player.animState(C.aimPoint, C.shield.active, !!C.cannon.phase));
    if (hero.footfall) {
      const s = clamp(player.speed / 16, 0.35, 1.3);
      au.footstep(s); cockpit.kick('step', s, hero.footfall);
      hero.bones[hero.footfall > 0 ? 'ankleR' : 'ankleL'].getWorldPosition(foot);
      foot.y = player.pos.y;
      if (player.speed > 6) fx.dust(foot, 0.35 + 0.25 * s);
    }
    if (hero.servo > 0.05) au.servo(hero.servo);
    au.boost(player.thrust);
    const agl = player.pos.y - world.height(player.pos.x, player.pos.z);
    if (player.thrust > 0.2 && agl < 22) fx.thrusterWash(tmp.set(player.pos.x, player.pos.y - agl, player.pos.z), player.thrust * (1 - agl / 22));
    if (player.grounded && player.boosting) fx.skid(player.pos, player.vel, 0.6);
    crush();

    // ---- 駕駛艙、鏡頭
    cockpit.update(dt, hero, {
      yaw: player.yaw, pitch: player.pitch, boot,
      move: { x: inp.mx, y: inp.my }, turn: { x: inp.lookX * 25, y: inp.lookY * 25 },
      boost: player.boosting, hover: player.hovering, speed: player.speed + (player.carry || 0), alt: agl, vs: player.vel.y,
      ap: player.ap, apMax: player.apMax, en: player.en / 100, parts: C.parts,
      rifle: C.rifle, msl: { ready: C.msl.cd >= 1 ? 6 : 0, max: 6, cd: C.msl.cd, locks: C.msl.locks.length },
      shield: C.shield, cannon: C.cannon, od: C.od, lockAlert: C.lockAlert, danger: player.ap / player.apMax < 0.3 ? 1 : 0,
      radar: C.radar(), px: player.pos.x, pz: player.pos.z,
      route: gate && !mission?.quiet ? [player.pos.x, player.pos.z, gate.x, gate.z] : null, wp: gate && !mission?.quiet ? { x: gate.x, z: gate.z } : null,
    });
    if (C.killcam?.active) C.killcam.place(camera, rdt);
    else if (hunt?.film) hunt.frame(rdt);
    else if (mission?.film) mission.frame(rdt);
    else if (mission?.seat && !ending) mission.eye(rdt, camera);
    else if (tpView) { chaseCam(rdt); mission?.lens?.(camera); }
    C.aimSkip = tpView ? chaseSkip : 0;

    // ---- 流程：走出機庫大門（或開場 30 秒）才開打
    if (!started && hunt) { if (!hunt.film) { fight(0); C.phaseT = .05; } }
    else if (!started && (M6.demo || M6.breakout || player.pos.x > HANGAR.x1 + 2 || T > 30)) fight(mission?.startWave || 0);
    if (!started && !hunt && M6.goal && T > 5 && T - rdt <= 5) C.say(M6.goal[0], M6.goal[1], 5, 'cy');
    // 基地的黑犬打到剩四成：撤退（僚機留下來掩護）
    if (boss && boss.flee && !boss.fleeing && !boss.dead && !boss.dropping && boss.ap <= boss.apMax * boss.flee) {
      fled = true; flee(boss, M6.flee.path);
      sortie?.save(wave, false, fled);
      for (const [w, t, now] of M6.flee.lines) zhud.say(w, t, 3.4, now);
    }
    // 市區的黑犬被打倒：剩下的僚機跟著撤
    if (boss && boss.dead && !bossTold && !boss.flee) {
      bossTold = true;
      for (const [w, t] of M6.bossDown) zhud.say(w, t, 3.6, true);
      C.events = C.events.filter((ev) => !ev.spawn);
      for (const e of C.enemies.slice()) {
        if (e.dead || e.vehicle || e === boss) continue;
        const a = Math.atan2(e.pos.x - player.pos.x, e.pos.z - player.pos.z);
        flee(e, [[e.pos.x + Math.sin(a) * 600, e.pos.z + Math.cos(a) * 600, 70]]);
      }
    }
    if (hintPage >= 0) {
      if (T >= 25) { keys.style.opacity = '0'; hintPage = -1; }
      else {
        const page = Math.floor(T / 25 * Math.ceil(M6.keys.length / 2));
        if (hintPage !== page) showPage(page);
      }
    }
    if (gate) gate.t += rdt;

    // ---- 戰鬥、特效、世界
    mission?.tick(dt);
    if (!ending && !C.dead && M6.chapter === 4 && scoredChoice !== mission?.convoy?.choice) scoreWave(wave, false);
    if (ending) mission?.cinematic(rdt);
    if (!mission?.blocked || ending) C.update(dt, ending ? null : inp, rdt);
    if (hunt) {
      hunt.tick(dt, rdt);
      if (hunt.enemy?.dead && !bossTold) {
        bossTold = true; C.events = C.events.filter((ev) => !ev.spawn);
        for (const e of C.enemies.slice()) if (!e.dead && !e.vehicle && e !== hunt.enemy) { const a = Math.atan2(e.pos.x - player.pos.x, e.pos.z - player.pos.z); flee(e, [[e.pos.x + Math.sin(a) * 600, e.pos.z + Math.cos(a) * 600, 70]]); }
      }
      if (hunt.over && !ending) C.enemies.length = 0;
    }
    updFlyers(dt); tankGuard();
    beaconFx(rdt);
    fx.update(dt); fxl.update(dt, true); D.update(dt);
    world.update(dt);
    world.followShadow(player.pos);
    camera.getWorldDirection(fwd);
    audio.setListener(camera.position, fwd);
    const danger = player.ap / player.apMax < 0.3 && !C.dead && !ending;
    audio.setDanger(danger);
    let near = 0;
    for (const e of C.enemies) if (!e.dead && e.pos.distanceToSquared(player.pos) < 400 * 400) near += e.vehicle ? 0.5 : e.kind === 'grunt' ? 1 : 1.6;
    audio.setIntensity(ending ? 0.15 : clamp(0.2 + near * 0.08 + C.lockAlert * 0.25 + C.damageFx * 0.3 + (danger ? 0.2 : 0) + odV * 0.35, 0, 1));

    // ---- 畫面後製
    odV += ((C.od.active ? 1 : 0) - odV) * (1 - Math.exp(-rdt * 4));
    speedV += (Math.max(player.carry ? .22 : 0, clamp((player.speed - 20) / 40, 0, 1)) * (player.boosting || player.qbT > 0 || player.dashT > 0 ? 1 : 0.3) - speedV) * (1 - Math.exp(-rdt * 6));
    dangerV += ((danger ? 0.6 : 0) - dangerV) * (1 - Math.exp(-rdt * 3));
    flashV = Math.max(0, flashV - rdt * 3);
    if (C.hitstop > 0 && C.killMark > 0.9) flashV = Math.max(flashV, 0.06);
    post.u.boot.value = boot;
    post.u.damage.value = Math.min(1, C.damageFx * 0.8);
    post.u.overdrive.value = cine ? 0 : odV;
    post.u.speed.value = cine ? 0 : speedV;
    post.u.danger.value = cine ? 0 : dangerV;
    post.u.flash.value = flashV;
    baseLayers();
    if (!tpView && !cine) cockpit.targetView(renderer, scene, cockpit.economy ? null : C.lockTarget);
    if (!cine) seeThrough();
    post.render(T);
    mhud.draw(rdt, { boot, combat: C, player, stages: 1, groundY: world.height(player.pos.x, player.pos.z), tp: tpView, label: M6.label });
    if (!cine) drawGoal();
    mission?.draw(mhud);
    zhud.draw(rdt, G);

    // ---- 結尾：對白 → 黑畫面 → 字卡 → 接本篇（最後一句對白講完才接，最晚 26 秒）
    if (ending) {
      ending.t += rdt;
      if (ending.t > fadeAt && !ending.fade) { ending.fade = true; $('fade').style.transition = 'opacity 2s'; $('fade').style.opacity = 1; }
      if (ending.t > cardAt && !ending.card) { ending.card = true; zhud.title(M6.fin[0], M6.fin[1], 5); }
      if (ending.t > exitAt && (!(zhud.sub || zhud.subQ.length) || ending.t > exitLimit) && !ending.go) { ending.go = true; if (mission) mission.finish(); else exit('../?zero=1'); }
    }
  }
  // 蒼焰走過去：腳邊的車、油桶、木箱直接踩爛
  function crush() {
    const p = player.pos;
    for (const o of D.objs) {
      if (!o.alive || o.kind === 'surface' || !o.pos || o.pos.y > p.y + 4 || o.pos.y < p.y - 4) continue;
      const dx = o.pos.x - p.x, dz = o.pos.z - p.z;
      if (dx * dx + dz * dz > 18) continue;
      D.hit(o, 1e4, _p.copy(o.pos), _d.set(dx, 0, dz).normalize().clone());
    }
  }

  applyView();
  window.__m6 = { fake: null, get combat() { return C; }, player, hero, get wave() { return wave; }, get ending() { return ending; }, fight, tick,
    hunt, get cine() { return cine; }, get gate() { return gate; }, get boss() { return boss; }, get fled() { return fled; }, get cp() { return cp; }, mission, restart, flyers };
  return { tick, cockpit, get combat() { return C; }, get holdsInput() { return !!mission?.blocked; }, setPaused: (on) => { if (mission) mission.panel.style.visibility = on ? 'hidden' : ''; }, setQuality: (q) => fx.setQuality(q) };
}
