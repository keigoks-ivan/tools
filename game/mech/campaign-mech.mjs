// 三部曲的原創蒼焰：沿用 Blender 造型，接到既有瞄準與登機骨架。
import * as THREE from 'three';
import { buildCangyanGrip } from './hand-motion.mjs';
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
  await loading;
}
const V = (...p) => new THREE.Vector3(...p);
const down = V(0, -1, 0);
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
  const c = canvas.getContext('2d'), orange = '#f17730', ivory = '#e0e6db', graphite = '#162934';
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

function campaignFinish(material) {
  if (material.isMeshPhysicalMaterial) {
    material.roughness = .16;
    material.clearcoat = .94;
    material.clearcoatRoughness = .075;
  }
  if (!material.metalnessMap) return;
  const previous = material.onBeforeCompile, key = material.customProgramCacheKey();
  material.onBeforeCompile = shader => {
    previous(shader);
    shader.uniforms.flightMap = { value: surface.insignia };
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec3 serviceUV; varying vec3 vService;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvService = serviceUV;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform sampler2D flightMap; varying vec3 vService;')
      .replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>
        // Finish atlas distinguishes exposed alloy from paint and dark joint seals.
        float machined = smoothstep(.54,.84,metalnessFactor);
        float enamel = (1.0-machined)*(1.0-smoothstep(.51,.73,roughnessFactor));
        vec4 stencil = texture2D(flightMap, vService.xy);
        float fineGrain = finishGrain.r-.5;
        float paint = stencil.a * smoothstep(.75,.99,vService.z) * smoothstep(-.21,-.03,fineGrain);
        diffuseColor.rgb = mix(diffuseColor.rgb, stencil.rgb, .94*paint);
        metalnessFactor *= 1.0-.82*paint;
        roughnessFactor = mix(roughnessFactor,.46,paint);
        float abrasion = (1.0-smoothstep(-.24,-.105,fineGrain))*enamel;
        diffuseColor.rgb *= 1.0 + fineGrain * mix(.21,.63,enamel);
        diffuseColor.rgb = mix(diffuseColor.rgb,vec3(.15,.17,.18),abrasion*.50);
        diffuseColor.rgb *= mix(vec3(1.0),vec3(1.04,1.08,1.11),machined);
        roughnessFactor = clamp(roughnessFactor + (finishGrain.g-.5)*.21*enamel + .12*abrasion - .061*machined,.15,1.0);`)
      .replace('#include <aomap_fragment>', `#include <aomap_fragment>
        vec3 view = normalize(vViewPosition);
        vec3 sky = inverseTransformDirection(reflect(-view,normal),viewMatrix);
        float rim = 1.0 - saturate(dot(view,normal));
        float horizon = smoothstep(-.17,.22,sky.y) * (1.-smoothstep(.22,.86,sky.y));
        vec3 sheen = mix(vec3(.14,.12,.10),vec3(.23,.34,.49),smoothstep(-.22,.42,sky.y));
        float polish = (1.-roughnessFactor) * (.43 + .55*machined + .28*enamel);
        reflectedLight.indirectSpecular += sheen * polish * (.075 + .32*horizon + .84*rim*rim);
        reflectedLight.indirectSpecular *= 1.0 + .22*machined + .095*enamel;`);
  };
  material.customProgramCacheKey = () => key + '-campaign-finish-v2';
}

export function buildCampaignHero(m, see) {
  if (!art) throw new Error('蒼焰模型尚未載入');
  const source = instantiateDuelMechArt(art, 0, surface);
  const body = source.getObjectByName('M07_Body'), upper = source.getObjectByName('M07_Upper');
  body.position.set(0, 0, 0);
  for (const side of ['L', 'R']) for (const segment of ['Thigh', 'Shin', 'Foot'])
    source.getObjectByName('M07_' + segment + '_' + side).quaternion.identity();
  source.updateMatrixWorld(true);
  const meshes = [];
  source.traverse(o => { if (o.isMesh) meshes.push({ mesh: o, joint: o.parent.name, world: o.matrixWorld.clone() }); });
  for (const material of new Set(meshes.map(o => o.mesh.material))) {
    campaignFinish(material);
    seeThrough(material, see);
  }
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
  const mounts = new Map();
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
      m.muzzleLocal = V(3.7464, 12.7818, 6.5565).sub(elbow).applyQuaternion(forearmFrame.clone().invert());
    }
  }
  m.hatch = bone('hatch', b.torso, V(0, 14.6473, 1.598).sub(torsoOrigin));
  mount('M07_Hatch', m.hatch, V(0, 14.6473, 1.598));
  m.hatchAxis = -1.65;
  m.cockpitLocal = V(0, 13.58, 1.85).sub(torsoOrigin);
  m.cockpitGlow = null;
  m.handMeshes = {};
  for (const { mesh, joint, world } of meshes) {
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
  upper.userData.exhaustOrigins.forEach(pos => m.nozzles.push({ bone: b.back, pos: V(...pos).sub(torsoOrigin).toArray(), rot: [upper.userData.exhaustPitch + Math.PI, 0, 0], r: .83, len: 4.3 }));
  m.buildFlames();
  m.L = { pelvis: pelvisY }; m.height = 16.7;
  // M07_Foot 的平底接地範圍，鞋尖上翹的裝甲不作為滾動支點。
  m.footToe = 1.65; m.footHeel = .88;
  m.stance = { w: Math.abs(ankleR.x / hipR.x), toe: .16, fwd: .15, bend: .04, knee: 0, chest: 0, armR: .07, armL: -.12 };
  m.wings = null; m.eye = null; m.unitMeshes = []; m.variants = new Map();
  m.root.updateMatrixWorld(true);
}
