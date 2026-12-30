// 三部曲的原創蒼焰：沿用 Blender 造型，接到既有瞄準與登機骨架。
import * as THREE from 'three';
import { buildCangyanGrip } from './hand-motion.mjs';
import { applySurface, bakeOcclusion, setRestPositions } from './mech-surface.mjs';
import { dressHero, REPLACED } from './hero-armor.mjs';
import { loadHeroRifle, hasHeroRifle, buildHeroRifle, stripRifle, SCALE as GUN_SCALE, MUZZLE } from './hero-rifle.mjs?v=1';
import { loadDuelMechArt, instantiateDuelMechArt, createArmorGrain } from './duel/duel-mech-art.mjs?v=11';

let art, loading, surface;
export async function loadCampaignHero() {
  if (!loading) loading = loadDuelMechArt(new URL('./duel/m07-cangyan-campaign-v11.glb', import.meta.url), 30000)
    .then(model => {
      if (model.getObjectByName('M07_Upper').userData.campaignRig !== 1) throw new Error('蒼焰的劇情關節不完整');
      art = model;
      // 使用關卡現有的環境反射，不再渲染另一套動態反射。
      surface = { environment: null, grain: createArmorGrain(), insignia: flightMarkings(), grainStrength: { value: 1 } };
    }).catch(error => { loading = null; throw error; });
  await Promise.all([loading, loadHeroRifle()]);
}
const V = (...p) => new THREE.Vector3(...p);
const down = V(0, -1, 0), GRIP_Z = 2.40;   // 右手握住的位置（機體座標）
const frame = (a, b) => new THREE.Quaternion().setFromUnitVectors(down, b.clone().sub(a).normalize());

function seeThrough(material, see) {
  const previous = material.onBeforeCompile, key = material.customProgramCacheKey();
  material.onBeforeCompile = shader => {
    previous(shader);
    Object.assign(shader.uniforms, { seeC: see.c, seeT: see.t, seeA: see.a, seeRes: see.res });
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        uniform vec4 seeC, seeT; uniform vec2 seeRes; uniform float seeA;`)
      .replace('#include <dithering_fragment>', `#include <dithering_fragment>
        vec2 q = gl_FragCoord.xy / seeRes.y;
        float k = max(seeA, max(seeC.w * (1.0 - smoothstep(0.45, 1.0, length(q - seeC.xy) / max(seeC.z, 1e-4))),
          seeT.w * (1.0 - smoothstep(0.45, 1.0, length(q - seeT.xy) / max(seeT.z, 1e-4)))));
        if (k > 0.0) {
          vec2 p = mod(floor(gl_FragCoord.xy), 4.0), a = mod(p, 2.0), b = floor(p * 0.5);
          float d = (4.0 * (2.0*a.x + 3.0*a.y - 4.0*a.x*a.y) + 2.0*b.x + 3.0*b.y - 4.0*b.x*b.y + 0.5) / 16.0;
          if (d < k) discard;
        }`);
  };
  material.customProgramCacheKey = () => key + '-campaign-see-v1';
}

// 兩排各涵蓋 6×3 公尺的面板。圖案只烘一次，與駕駛艙蓋一起開合。
function flightMarkings() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 512;
  const c = canvas.getContext('2d'), orange = '#a52f24', ivory = '#1d2b4a', graphite = '#20262c';
  const band = (x, y, width, height, skew, color) => {
    c.fillStyle = color;
    c.beginPath(); c.moveTo(x, y); c.lineTo(x + width, y);
    c.lineTo(x + width + skew, y + height); c.lineTo(x + skew, y + height); c.fill();
  };
  c.textAlign = 'center'; c.font = '900 28px monospace'; c.fillStyle = ivory;
  c.fillText('M-07', 149, 65, 60);
  band(118, 70, 52, 3, -2, ivory);
  band(173, 70, 7, 3, -2, orange);
  // 右胸雙斜紋、艙蓋的解鎖標記。
  for (const [x,w,color] of [[343,21,orange],[370,7,orange],[383,3,ivory]]) band(x,37,w,48,-23,color);
  for (const side of [-1,1]) {
    band(256 + side*31-6, 93, 12, 4, 0, orange);
    band(256 + side*31-6, 101, 12, 2, 0, ivory);
    c.save(); c.translate(256,256); c.scale(side,1);
    // 雙推進艙各自的維護色帶、散熱柵與側邊刻度。
    band(66,44,108,20,0,orange); band(66,69,108,4,0,ivory);
    for (let i=0;i<6;i++) band(74+i*11,47,5,14,-6,graphite);
    band(72,92,4,88,0,ivory);
    for (let i=0;i<7;i++) band(81,94+i*13,i%3===0?15:8,3,0,ivory);
    for (let i=0;i<4;i++) band(118,168+i*9,40,6,-4,graphite);
    band(71,217,95,5,0,orange);
    c.restore();
  }
  c.fillStyle = ivory; c.font = '900 35px monospace';
  c.fillText('07', 121, 395); c.fillText('07', 391, 395);
  const map = new THREE.CanvasTexture(canvas);
  map.flipY = false; map.colorSpace = THREE.SRGBColorSpace;
  return map;
}

function bindMarkings(mesh, world) {
  const geo = mesh.geometry;
  if (geo.attributes.serviceUV) return;
  const { position, normal } = geo.attributes;
  const uv = new THREE.Uint16BufferAttribute(new Uint16Array(position.count * 3), 3, true);
  const p = V(), n = V();
  if (mesh.name.startsWith('M07_Upper') || mesh.name === 'M07_Hatch_armor') {
    for (let i=0;i<position.count;i++) {
      p.fromBufferAttribute(position,i).applyMatrix4(world);
      n.fromBufferAttribute(normal,i).transformDirection(world);
      const rear = p.z < -3.5;
      // 裁切用獨立遮罩。把側面 UV 移回原點會在共用邊上拉出斜紋。
      const keep = rear ? n.z < -.55 : p.z >= .85 && n.z >= .55 && Math.abs(p.x) < 2.1;
      const u = THREE.MathUtils.clamp(.5 + (rear ? -p.x : p.x)/6, 0, 1);
      const v = THREE.MathUtils.clamp((15 - p.y)/6, 0, .499);
      uv.setXYZ(i, u, v + (rear ? .5 : 0), keep ? 1 : 0);
    }
  }
  geo.setAttribute('serviceUV', uv);
}

// 出廠塗裝改成白／深藍／藍／紅：模型頂點色就是調色盤代號，換成塗裝類別；亮度比值保留原圖集烘好的明暗。
const PALETTE = [
  // [頂點色（線性）, 類別]　1 白、2 灰白、3 深藍、4 藍、5 紅
  [[.035, .043, .055], 1], [[.063, .075, .086], 2], [[.024, .039, .051], 3], [[.035, .067, .086], 3], [[.055, .094, .118], 4],
  [[.502, .098, .027], 5], [[.323, .058, .019], 5],
];
function markLivery(geometry, paint) {
  const c = geometry.attributes.color, out = new Float32Array(geometry.attributes.position.count * 2);
  if (c && paint) for (let i = 0; i < c.count; i++) {
    const r = c.getX(i), g = c.getY(i), b = c.getZ(i);
    for (const [p, cls] of PALETTE) if (Math.abs(r - p[0]) + Math.abs(g - p[1]) + Math.abs(b - p[2]) < .012) {
      out[i * 2] = cls; out[i * 2 + 1] = .2126 * p[0] + .7152 * p[1] + .0722 * p[2]; break;
    }
  }
  geometry.setAttribute('liv', new THREE.BufferAttribute(out, 2));
}

function campaignFinish(material, occ) {
  if (material.isMeshPhysicalMaterial) {
    material.roughness = .12;
    material.clearcoat = .6;
    material.clearcoatRoughness = .12;
  }
  if (!material.metalnessMap) return;
  applySurface(material, occ, {
    tile: .13, wear: .3, dirt: .15, clean: .7, key: '-campaign-v4',
    uniforms: { flightMap: { value: surface.insignia } },
    vertexHead: 'attribute vec3 serviceUV; attribute vec2 liv; varying vec3 vService; varying vec2 vLiv;',
    vertex: 'vService = serviceUV; vLiv = liv;',
    head: 'uniform sampler2D flightMap; varying vec3 vService; varying vec2 vLiv;',
    paint: `
      if (vLiv.x > 0.5) {
        float cls = floor(vLiv.x + 0.5), ax = abs(mwP.x);
        // 分區配色（靜止座標）：四肢白、胸口深藍、腰腹紅、腳掌紅、膝蓋深藍
        if (cls > 2.5 && cls < 4.5 && (mwP.y < 9.4 || (ax > 2.6 && mwP.y < 13.2) || mwP.y > 14.4)) cls = cls < 3.5 ? 1.0 : 2.0;
        if (cls < 2.5 && mwP.y > 4.4 && mwP.y < 5.5 && mwP.z > 0.7) cls = 3.0;
        if (cls < 2.5 && mwP.y > 11.9 && mwP.y < 14.1 && ax < 1.9 && mwP.z > 0.7) cls = 3.0;
        if (cls < 4.5 && mwP.y > 9.9 && mwP.y < 11.45 && ax < 0.95 && mwP.z > 0.3) cls = 5.0;
        if (cls < 4.5 && mwP.y < 1.15) cls = 5.0;
        vec3 tint = cls < 1.5 ? vec3(0.56, 0.565, 0.53) : cls < 2.5 ? vec3(0.3, 0.32, 0.33) : cls < 3.5 ? vec3(0.018, 0.033, 0.095)
          : cls < 4.5 ? vec3(0.03, 0.085, 0.23) : vec3(0.27, 0.025, 0.018);
        float k = clamp(dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722)) / max(vLiv.y, 0.01), 0.0, 3.0);
        diffuseColor.rgb = tint * clamp(mix(1.0, k, 0.3), 0.7, 1.15);
        metalnessFactor = 0.03; roughnessFactor = 0.4;
      } else {
        // 內骨架與金屬件：壓暗、提高對比，跟外裝甲分得開
        diffuseColor.rgb *= mix(0.72, 1.0, smoothstep(0.55, 0.85, metalnessFactor));
      }
      {
        vec4 stencil = texture2D(flightMap, vService.xy);
        float mark = stencil.a * smoothstep(.75, .99, vService.z);
        diffuseColor.rgb = mix(diffuseColor.rgb, stencil.rgb, .92 * mark);
        metalnessFactor *= 1.0 - .8 * mark;
      }`,
  });
}

export function buildCampaignHero(m, see, kit) {
  if (!art) throw new Error('蒼焰模型尚未載入');
  const source = instantiateDuelMechArt(art, 0, surface);
  const body = source.getObjectByName('M07_Body'), upper = source.getObjectByName('M07_Upper');
  body.position.set(0, 0, 0);
  for (const side of ['L', 'R']) for (const segment of ['Thigh', 'Shin', 'Foot'])
    source.getObjectByName('M07_' + segment + '_' + side).quaternion.identity();
  source.updateMatrixWorld(true);
  const meshes = [];
  source.traverse(o => { if (o.isMesh) meshes.push({ mesh: o, joint: o.parent.name, world: o.matrixWorld.clone() }); });
  const at = name => source.getObjectByName(name).getWorldPosition(V());
  const hipR = at('M07_Thigh_L'), kneeR = at('M07_Shin_L'), ankleR = at('M07_Foot_L');
  const thighLength = hipR.distanceTo(kneeR), shinLength = kneeR.distanceTo(ankleR);
  const pelvisY = thighLength + shinLength + ankleR.y;
  const pelvisOrigin = V(0, hipR.y, 0), torsoOrigin = V(0, 11.30, 0);
  m.style = m.schemeKey = 'hero'; m.S = { wear: 'clean' };
  m.root = new THREE.Group(); m.root.name = 'M-07 蒼焰'; m.root.userData.originalCangyan = 'v11';
  m.root.userData.headProportions = upper.userData.headProportions.cangyan;
  m.parts = new Map(); m.bones = {}; m.meshes = []; m.glows = []; m.nozzles = [];
  const bone = (name, parent, position) => {
    const o = new THREE.Group(); o.name = name; o.position.copy(position); o.rotation.order = 'YXZ';
    parent.add(o); m.bones[name] = o; return o;
  };
  const b = m.bones;
  bone('pelvis', m.root, V(0, pelvisY, 0));
  bone('torso', b.pelvis, torsoOrigin.clone().sub(pelvisOrigin));
  bone('head', b.torso, V(0, 14.78, .50).sub(torsoOrigin));
  bone('back', b.torso, V());
  const mounts = new Map(), gun = hasHeroRifle();
  const mount = (joint, target, origin, rotation = new THREE.Quaternion()) => {
    mounts.set(joint, { target, inverse: new THREE.Matrix4().compose(origin, rotation, V(1, 1, 1)).invert() });
  };
  mount('M07_Body', b.pelvis, pelvisOrigin);
  mount('M07_Upper', b.torso, torsoOrigin);
  mount('M07_Head', b.head, V(0, 14.78, .50));
  for (const [name, side] of [['R', 'L'], ['L', 'R']]) {
    const hip = at('M07_Thigh_' + side), knee = at('M07_Shin_' + side), ankle = at('M07_Foot_' + side);
    bone('hip' + name, b.pelvis, hip.clone().sub(pelvisOrigin));
    bone('knee' + name, b['hip' + name], V(0, -thighLength, 0));
    bone('ankle' + name, b['knee' + name], V(0, -shinLength, 0));
    // Canonical down-axis limbs let the existing planted-foot IK use the real joint lengths.
    mount('M07_Thigh_' + side, b['hip' + name], hip, frame(hip, knee));
    mount('M07_Shin_' + side, b['knee' + name], knee, frame(knee, ankle));
    mount('M07_Foot_' + side, b['ankle' + name], ankle);
  }
  for (const [name, sign] of [['R', 1], ['L', -1]]) {
    const shoulder = V(sign * 3.108, 13.9375, -.235), elbow = V(sign * 3.7464, 12.0174, .047);
    const wrist = name === 'R' ? V(elbow.x, elbow.y, 1.9186) : V(elbow.x, 10.2056, .047);
    bone('shoulder' + name, b.torso, shoulder.clone().sub(torsoOrigin));
    bone('elbow' + name, b['shoulder' + name], V(0, -shoulder.distanceTo(elbow), 0));
    bone('hand' + name, b['elbow' + name], V(0, -elbow.distanceTo(wrist), 0));
    mount('M07_Arm_' + name, b['shoulder' + name], shoulder, frame(shoulder, elbow));
    const forearmFrame = frame(elbow, wrist);
    mount(name === 'R' ? 'M07_Rifle' : 'M07_Forearm_L', b['elbow' + name], elbow, forearmFrame);
    if (name === 'R') {
      m.weapon = b.elbowR;
      const at = z => V(3.7464, 12.7818, z).sub(elbow).applyQuaternion(forearmFrame.clone().invert());
      m.muzzleLocal = at(gun ? GRIP_Z + MUZZLE.rifle * GUN_SCALE : 6.5565);
      if (gun) {
        m.muzzleOpen = at(GRIP_Z + MUZZLE.cannon * GUN_SCALE);
        m.rifleMount = { p: at(GRIP_Z), q: forearmFrame.clone().invert() };
      }
    }
  }
  m.hatch = bone('hatch', b.torso, V(0, 14.6473, 1.598).sub(torsoOrigin));
  mount('M07_Hatch', m.hatch, V(0, 14.6473, 1.598));
  m.hatchAxis = -1.65;
  m.cockpitLocal = V(0, 13.58, 1.85).sub(torsoOrigin);
  m.cockpitGlow = null;
  m.handMeshes = {};
  for (const { mesh, joint, world } of meshes) {
    if (gun && mesh.name === 'M07_Rifle_optics' || REPLACED.test(mesh.name) || mesh.name.startsWith('M07_Upper_cangyan')) continue;
    if (gun && mesh.name === 'M07_Rifle_armor') stripRifle(mesh.geometry);
    if (mesh.name === 'M07_Forearm_L_armor' || mesh.name === 'M07_Rifle_armor') {
      const right = joint === 'M07_Rifle';
      buildCangyanGrip(mesh,right);
      m.handMeshes[right ? 'R' : 'L'] = mesh;
    }
    if (mesh.material.metalnessMap) bindMarkings(mesh, world);
    const target = mounts.get(joint);
    if (!target) throw new Error('未知的蒼焰關節：' + joint);
    target.target.add(mesh);
    new THREE.Matrix4().multiplyMatrices(target.inverse, world).decompose(mesh.position, mesh.quaternion, mesh.scale);
    if (mesh.name.endsWith('_optics')) { mesh.userData.noAO = true; m.glows.push(mesh); }
    else m.meshes.push(mesh);
  }
  m.mat = m.meshes.find(mesh => mesh.name.endsWith('_armor')).material;
  const armor = dressHero(m, kit);   // 外裝甲、推進器噴嘴
  m.buildFlames();
  m.L = { pelvis: pelvisY }; m.height = 16.7;
  m.footToe = 2.1; m.footHeel = 1.3;
  m.stance = { w: 1.86, toe: .24, fwd: .72, bend: .04, knee: 0, chest: 0, armR: .07, armL: -.12 };
  m.wings = null; m.eye = null; m.unitMeshes = []; m.variants = new Map();
  m.root.updateMatrixWorld(true);
  const solid = m.meshes.filter(mesh => !armor.includes(mesh)).concat(m.glows);
  for (const mesh of solid) {
    setRestPositions(mesh.geometry, mesh.matrixWorld);
    markLivery(mesh.geometry, mesh.name !== 'M07_Rifle_armor' && mesh.name.endsWith('_armor'));
  }
  m.occ = bakeOcclusion(m.meshes);
  for (const material of new Set(solid.map(o => o.material))) {
    campaignFinish(material, m.occ);
    seeThrough(material, see);
  }
  const coat = kit.paint(m.occ);
  for (const mesh of armor) mesh.material = coat;
  if (gun) {
    const rifle = buildHeroRifle(material => seeThrough(material, see));
    rifle.root.position.copy(m.rifleMount.p); rifle.root.quaternion.copy(m.rifleMount.q);
    m.weapon.add(rifle.root); m.meshes.push(...rifle.meshes);
  }
}
