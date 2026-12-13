import { createMotionBlend } from './motion-flow.js?v=20261213d';
import { createOniArt, createOniGearTexture, ONI_LOOKS } from './oni-art.js?v=20261213b';

/**
 * Lightweight, fully geometric oni enemy for the 3D arena.
 * Local forward is +Z; the arena rotates root to face its target.
 * `time` is the current action's elapsed seconds and `dt` advances idle/chase motion.
 */
const shared = new WeakMap();

function resources(THREE) {
  let value = shared.get(THREE);
  if (value) return value;
  const geometry = {
    body: new THREE.SphereGeometry(1, 12, 9),
    head: new THREE.SphereGeometry(1, 12, 10),
    plate: new THREE.BoxGeometry(1, 1, 1),
    limb: new THREE.CylinderGeometry(0.72, 1, 1, 8),
    horn: new THREE.ConeGeometry(1, 1, 7),
    spike: new THREE.ConeGeometry(1, 1, 6),
    eye: new THREE.SphereGeometry(1, 8, 6),
    mask: (() => {
      const shape = new THREE.Shape();
      shape.moveTo(-0.26, 0.13);
      shape.lineTo(-0.18, 0.27);
      shape.lineTo(0, 0.21);
      shape.lineTo(0.18, 0.27);
      shape.lineTo(0.26, 0.13);
      shape.lineTo(0.21, -0.12);
      shape.lineTo(0.11, -0.24);
      shape.lineTo(0.055, -0.31);
      shape.lineTo(0, -0.2);
      shape.lineTo(-0.055, -0.31);
      shape.lineTo(-0.11, -0.24);
      shape.lineTo(-0.21, -0.12);
      shape.closePath();
      return new THREE.ExtrudeGeometry(shape, { depth: 0.045, bevelEnabled: true, bevelSegments: 1, bevelSize: 0.018, bevelThickness: 0.018 });
    })(),
    ring: new THREE.TorusGeometry(1, 0.055, 4, 12),
    blade: (() => {
      const shape = new THREE.Shape();
      shape.moveTo(-0.08, -0.05); shape.lineTo(0.16, 0.0); shape.lineTo(0.42, 0.42);
      shape.quadraticCurveTo(0.56, 0.72, 0.38, 1.0); shape.lineTo(0.06, 0.76);
      shape.quadraticCurveTo(0.30, 0.72, 0.22, 0.54); shape.lineTo(-0.08, 0.13); shape.closePath();
      return new THREE.ExtrudeGeometry(shape, { depth: 0.075, bevelEnabled: true, bevelSegments: 1, steps: 1, bevelSize: 0.035, bevelThickness: 0.025 });
    })(),
  };
  const material = {
    hide: new THREE.MeshStandardMaterial({ color: 0x292437, roughness: 0.82 }),
    hideLight: new THREE.MeshStandardMaterial({ color: 0x44374e, roughness: 0.75 }),
    armor: new THREE.MeshStandardMaterial({ color: 0x51475e, roughness: 0.55, metalness: 0.22 }),
    armorDark: new THREE.MeshStandardMaterial({ color: 0x201d2b, roughness: 0.62, metalness: 0.28 }),
    cloth: new THREE.MeshStandardMaterial({ color: 0x342644, roughness: 0.88 }),
    clothLight: new THREE.MeshStandardMaterial({ color: 0x64447e, roughness: 0.78 }),
    bone: new THREE.MeshStandardMaterial({ color: 0xc5b6c9, roughness: 0.68 }),
    horn: new THREE.MeshStandardMaterial({ color: 0xddd2dd, roughness: 0.5 }),
    gold: new THREE.MeshStandardMaterial({ color: 0xa98661, roughness: 0.45, metalness: 0.62 }),
    violet: new THREE.MeshStandardMaterial({ color: 0x9c63ff, emissive: 0x6122df, emissiveIntensity: 1.7, roughness: 0.36 }),
    eye: new THREE.MeshStandardMaterial({ color: 0xc79eff, emissive: 0x8f3dff, emissiveIntensity: 3.2, roughness: 0.24 }),
    blade: new THREE.MeshStandardMaterial({ color: 0xb89be0, emissive: 0x3c1d69, emissiveIntensity: 0.55, roughness: 0.29, metalness: 0.5, side: THREE.DoubleSide }),
  };
  value = { geometry, material };
  shared.set(THREE, value);
  return value;
}

/** Build an animated, non-billboard oni. Supported roles: grunt, runner, elite, boss. */
export function createOni(THREE, role = 'grunt') {
  const r = resources(THREE);
  const ownedGeometries = [];
  const boss = role === 'boss', elite = role === 'elite' || boss, runner = role === 'runner';
  const size = boss ? 1.62 : elite ? 1.24 : runner ? 0.88 : 1;
  const root = new THREE.Group();
  root.name = `oni-${role}`;
  const torsoPivot = new THREE.Group(); torsoPivot.position.y = 1.02 * size; root.add(torsoPivot);
  const add = (parent, name, geo, mat, pos, scale, rot) => {
    const mesh = new THREE.Mesh(geo, mat); mesh.name = name;
    mesh.position.set(pos[0], pos[1], pos[2]); mesh.scale.set(scale[0], scale[1], scale[2]);
    if (rot) mesh.rotation.set(rot[0], rot[1], rot[2]);
    mesh.castShadow = false; mesh.receiveShadow = false; parent.add(mesh); return mesh;
  };
  const box = (parent, name, mat, pos, scale, rot) => add(parent, name, r.geometry.plate, mat, pos, scale, rot);
  const ball = (parent, name, mat, pos, scale) => add(parent, name, r.geometry.body, mat, pos, scale);
  const cone = (parent, name, mat, pos, scale, rot) => add(parent, name, r.geometry.horn, mat, pos, scale, rot);

  // Broad hunched torso and layered waist armor echo the heavy inked silhouette.
  ball(torsoPivot, 'corded torso', r.material.hide, [0, 0.02, 0], [0.31 * size, 0.53 * size, 0.24 * size]);
  box(torsoPivot, 'breastplate', r.material.armorDark, [0, 0.13 * size, 0.205 * size], [0.42 * size, 0.37 * size, 0.10 * size]);
  box(torsoPivot, 'chest ridge', r.material.armor, [0, 0.22 * size, 0.3 * size], [0.31 * size, 0.075 * size, 0.035 * size]);
  const waist = box(torsoPivot, 'waist sash', r.material.gold, [0, -0.3 * size, 0.04 * size], [0.6 * size, 0.09 * size, 0.35 * size]);
  waist.rotation.z = -0.035;
  for (const side of [-1, 1]) {
    box(torsoPivot, 'skirt armor', side < 0 ? r.material.cloth : r.material.clothLight,
      [side * 0.19 * size, -0.54 * size, 0.025 * size], [0.24 * size, 0.55 * size, 0.34 * size], [0.06, 0, side * -0.12]);
    box(torsoPivot, 'hip plate', r.material.armor, [side * 0.32 * size, -0.28 * size, 0.07 * size], [0.23 * size, 0.27 * size, 0.32 * size], [0, 0, side * 0.16]);
  }
  box(torsoPivot, 'front loincloth', r.material.clothLight, [0, -0.56 * size, 0.22 * size], [0.28 * size, 0.52 * size, 0.045 * size]);
  for (let i = 0; i < (boss ? 4 : elite ? 3 : 2); i++) {
    cone(torsoPivot, 'spine spike', r.material.armor, [0, (0.38 - i * 0.18) * size, -0.27 * size], [0.12 * size, 0.28 * size, 0.12 * size], [Math.PI / 2, 0, 0]);
  }

  // Masked face, split horn crown, cheek guards, and visible violet eyes.
  const head = new THREE.Group(); head.position.set(0, 0.58 * size, 0.035 * size); torsoPivot.add(head);
  ball(head, 'oni head', r.material.hideLight, [0, 0, 0], [0.29 * size, 0.35 * size, 0.26 * size]);
  add(head, 'ivory war mask', r.geometry.mask, r.material.bone, [0, -0.035 * size, 0.245 * size], [size, size, size]);
  cone(head, 'mask nose', r.material.armorDark, [0, -0.09 * size, 0.325 * size], [0.055 * size, 0.14 * size, 0.05 * size], [Math.PI, 0, 0]);
  for (const side of [-1, 1]) {
    ball(head, 'glowing eye', r.material.eye, [side * 0.14 * size, 0.055 * size, 0.337 * size], [0.043 * size, 0.022 * size, 0.016 * size]);
    cone(head, 'cheek guard', r.material.armor, [side * 0.23 * size, -0.16 * size, 0.22 * size], [0.07 * size, 0.26 * size, 0.09 * size], [Math.PI, 0, side * -0.17]);
    cone(head, 'swept oni horn', r.material.horn, [side * 0.235 * size, 0.27 * size, -0.005 * size], [0.13 * size, 0.52 * size, 0.13 * size], [0, 0, side * -0.33]);
    cone(head, 'brow horn', r.material.armor, [side * 0.31 * size, 0.05 * size, 0.12 * size], [0.075 * size, 0.25 * size, 0.075 * size], [Math.PI / 2, 0, side * 0.24]);
  }
  box(head, 'jaw plate', r.material.armorDark, [0, -0.25 * size, 0.19 * size], [0.28 * size, 0.08 * size, 0.13 * size]);

  const arms = [];
  for (const side of [-1, 1]) {
    const shoulder = new THREE.Group(); shoulder.position.set(side * 0.35 * size, 0.34 * size, 0.01 * size); torsoPivot.add(shoulder);
    ball(shoulder, 'pauldron', r.material.armor, [side * 0.02 * size, -0.02 * size, 0], [0.19 * size, 0.18 * size, 0.21 * size]);
    if (elite) cone(shoulder, 'pauldron spike', r.material.horn, [side * 0.09 * size, 0.15 * size, 0.02 * size], [0.09 * size, 0.29 * size, 0.09 * size], [0, 0, side * -0.6]);
    const upper = add(shoulder, 'upper arm', r.geometry.limb, r.material.hide, [side * 0.05 * size, -0.29 * size, 0], [0.12 * size, 0.43 * size, 0.12 * size]);
    upper.rotation.z = side * -0.17;
    const elbow = new THREE.Group(); elbow.position.set(side * 0.09 * size, -0.5 * size, 0.015 * size); shoulder.add(elbow);
    ball(elbow, 'elbow guard', r.material.armorDark, [0, 0, 0], [0.14 * size, 0.14 * size, 0.14 * size]);
    const forearm = add(elbow, 'forearm', r.geometry.limb, r.material.hideLight, [0, -0.22 * size, 0.015 * size], [0.105 * size, 0.38 * size, 0.105 * size]);
    forearm.rotation.z = side * 0.08;
    const hand = new THREE.Group(); hand.position.set(0, -0.43 * size, 0.04 * size); elbow.add(hand);
    ball(hand, 'clawed fist', r.material.armorDark, [0, -0.035 * size, 0], [0.11 * size, 0.14 * size, 0.12 * size]);
    for (let digit = -1; digit <= 1; digit++) cone(hand, 'ivory claw', r.material.horn,
      [digit * 0.075 * size, -0.11 * size, 0.085 * size], [0.035 * size, 0.14 * size, 0.035 * size], [Math.PI / 2, 0, digit * 0.2]);
    arms.push({ side, shoulder, elbow, hand });
  }
  // A thick, curved violet cleaver matches the source artwork's long weapon.
  const weapon = new THREE.Group(); arms[1].hand.add(weapon); weapon.position.set(0.07 * size, -0.04 * size, 0.02 * size);
  const haft = add(weapon, 'black iron haft', r.geometry.plate, r.material.armorDark, [0, 0.42 * size, 0], [0.075 * size, 1.12 * size, 0.075 * size]);
  haft.rotation.z = -0.12;
  const blade = add(weapon, 'crescent spirit blade', r.geometry.blade, elite ? r.material.violet : r.material.blade,
    [0.02 * size, 0.73 * size, 0.015 * size], [0.68 * size, 0.58 * size, 0.7 * size], [0, 0, -0.15]);
  blade.rotation.y = Math.PI;
  for (const y of [0.05, 0.21, 0.61]) {
    const band = add(weapon, 'haft gold wrap', r.geometry.ring, r.material.gold, [0, y * size, 0], [0.06 * size, 0.06 * size, 0.06 * size]);
    band.rotation.x = Math.PI / 2;
  }

  const legs = [];
  for (const side of [-1, 1]) {
    const hip = new THREE.Group(); hip.position.set(side * 0.18 * size, 0.74 * size, 0); root.add(hip);
    const thigh = add(hip, 'thigh', r.geometry.limb, r.material.hide, [0, -0.2 * size, 0], [0.2 * size, 0.42 * size, 0.2 * size]);
    const shinPivot = new THREE.Group(); shinPivot.position.set(0, -0.4 * size, 0); hip.add(shinPivot);
    add(shinPivot, 'shin guard', r.geometry.limb, r.material.armorDark, [0, -0.17 * size, 0.04 * size], [0.16 * size, 0.37 * size, 0.17 * size]);
    box(shinPivot, 'greave plate', r.material.armor, [0, -0.17 * size, 0.14 * size], [0.21 * size, 0.27 * size, 0.07 * size]);
    ball(shinPivot, 'split hoof', r.material.hideLight, [0, -0.19 * size, 0.09 * size], [0.19 * size, 0.11 * size, 0.27 * size]);
    legs.push({ side, hip, shinPivot, thigh });
  }

  // Collapse static siblings that share a pivot and material. Their baked
  // local transforms keep the exact silhouette while the surrounding Groups
  // remain independent for animation. This removes most of the per-oni draws.
  function mergeStaticMeshes(parent) {
    const byMaterial = new Map();
    for (const child of [...parent.children]) {
      if (child.isMesh) {
        const list = byMaterial.get(child.material) || [];
        list.push(child); byMaterial.set(child.material, list);
      } else mergeStaticMeshes(child);
    }
    for (const [material, meshes] of byMaterial) {
      if (meshes.length < 2) continue;
      const geometries = [];
      for (const mesh of meshes) {
        mesh.updateMatrix();
        const sourceGeometry = mesh.geometry.clone();
        const geometry = sourceGeometry.index ? sourceGeometry.toNonIndexed() : sourceGeometry;
        if (geometry !== sourceGeometry) sourceGeometry.dispose();
        geometry.applyMatrix4(mesh.matrix);
        geometries.push(geometry);
      }
      const attributes = Object.keys(geometries[0].attributes);
      const merged = new THREE.BufferGeometry();
      for (const name of attributes) {
        const source = geometries.map(geometry => geometry.attributes[name]).filter(Boolean);
        if (source.length !== geometries.length) continue;
        const first = source[0];
        if (source.some(attribute => attribute.itemSize !== first.itemSize)) continue;
        const length = source.reduce((sum, attribute) => sum + attribute.array.length, 0);
        const values = new first.array.constructor(length);
        let offset = 0;
        for (const attribute of source) { values.set(attribute.array, offset); offset += attribute.array.length; }
        merged.setAttribute(name, new THREE.BufferAttribute(values, first.itemSize, first.normalized));
      }
      for (const geometry of geometries) geometry.dispose();
      merged.computeBoundingSphere();
      ownedGeometries.push(merged);
      for (const mesh of meshes) parent.remove(mesh);
      const combined = new THREE.Mesh(merged, material);
      combined.name = `${role}-merged-${material.name || material.type}`;
      combined.castShadow = false; combined.receiveShadow = false;
      parent.add(combined);
    }
  }
  mergeStaticMeshes(root);

  let clock = 0;
  const update = (action = 'idle', time = 0, dt = 0) => {
    clock += Math.max(0, Math.min(dt || 0, 0.06));
    const t = Math.max(0, time || 0), phase = clock * (runner ? 10 : 7.2);
    torsoPivot.rotation.set(0, 0, 0); torsoPivot.position.y = 1.02 * size;
    for (const arm of arms) { arm.shoulder.rotation.set(0, 0, 0); arm.elbow.rotation.set(0, 0, 0); }
    for (const leg of legs) { leg.hip.rotation.set(0, 0, 0); leg.shinPivot.rotation.set(0, 0, 0); }
    head.rotation.set(0, 0, 0); weapon.rotation.set(0, 0, 0); weapon.position.set(0.07 * size, -0.04 * size, 0.02 * size);
    if (action === 'chase' || action === 'run') {
      torsoPivot.position.y += Math.abs(Math.sin(phase)) * 0.075 * size;
      torsoPivot.rotation.x = runner ? -0.18 : -0.08;
      for (const leg of legs) {
        const swing = Math.sin(phase + (leg.side < 0 ? Math.PI : 0)); leg.hip.rotation.x = swing * 0.48;
        leg.shinPivot.rotation.x = Math.max(0, -swing) * 0.62;
      }
      arms[0].shoulder.rotation.x = Math.sin(phase + Math.PI) * 0.28 - 0.12;
      arms[1].shoulder.rotation.x = Math.sin(phase) * 0.18 - 0.24;
    } else if (action === 'telegraph') {
      const windup = Math.min(1, t / (boss ? 0.9 : elite ? 0.82 : 0.72));
      torsoPivot.rotation.x = -0.12 - windup * 0.28;
      head.rotation.x = windup * -0.08;
      arms[0].shoulder.rotation.x = -0.6 - windup * 0.45;
      arms[1].shoulder.rotation.x = -1.6 - windup * 0.72;
      arms[1].shoulder.rotation.z = -0.28;
      arms[1].elbow.rotation.x = -0.4;
      weapon.rotation.z = -0.12 - windup * 0.2;
    } else if (action === 'attack') {
      const swing = Math.min(1, t / 0.28);
      torsoPivot.rotation.y = -Math.sin(swing * Math.PI) * 0.55;
      torsoPivot.rotation.x = -0.18 + Math.sin(swing * Math.PI) * 0.2;
      arms[1].shoulder.rotation.x = -1.9 + swing * 2.25;
      arms[1].shoulder.rotation.z = -0.28 + swing * 0.72;
      arms[1].elbow.rotation.x = -0.35 + swing * 0.5;
      arms[0].shoulder.rotation.x = -0.8 + swing * 0.45;
      weapon.rotation.z = -0.34 + swing * 0.85;
    } else if (action === 'hit') {
      const recoil = Math.max(0, 1 - t / 0.22);
      torsoPivot.rotation.z = -0.24 * recoil;
      torsoPivot.rotation.x = -0.32 * recoil;
      head.rotation.z = 0.2 * recoil;
      arms[0].shoulder.rotation.z = -0.48 * recoil;
      arms[1].shoulder.rotation.z = 0.55 * recoil;
    } else if (action === 'dead') {
      const fall = Math.min(1, t / 0.52);
      torsoPivot.rotation.z = -1.42 * fall;
      torsoPivot.position.y = 1.02 * size * (1 - 0.62 * fall);
      arms[0].shoulder.rotation.z = -0.9 * fall;
      arms[1].shoulder.rotation.z = 0.85 * fall;
      for (const leg of legs) leg.hip.rotation.z = leg.side * 0.25 * fall;
    } else {
      torsoPivot.position.y += Math.sin(clock * 2.4) * 0.025 * size;
      arms[0].shoulder.rotation.x = -0.22 + Math.sin(clock * 1.6) * 0.045;
      arms[1].shoulder.rotation.x = -0.36 + Math.sin(clock * 1.6 + 1) * 0.05;
    }
  };

  // Expose role proportions to the caller for spacing and health-bar placement.
  root.userData.role = role;
  root.userData.height = 2.15 * size;
  root.userData.radius = (boss ? 0.9 : elite ? 0.69 : runner ? 0.47 : 0.56) * size;
  return {
    root,
    update,
    dispose() {
      root.removeFromParent();
      root.traverse(object => { if (object.isMesh) { object.geometry = null; object.material = null; } });
      for (const geometry of ownedGeometries) geometry.dispose();
      ownedGeometries.length = 0;
    },
  };
}

// ---------------------------------------------------------------------------
// Rigged Mixamo oni (assets/enemies/oni-v2.glb). Only used by the ?hero=vroid path;
// the procedural createOni above stays the default.
// One armature "OniRig" carries two skinned meshes (oni_grunt, oni_boss) that share one
// material/atlas; every enemy is a SkeletonUtils clone that keeps a single mesh.
// ---------------------------------------------------------------------------

// Clip timing in clip seconds (30 fps source). strike = the frame the claws land.
const RIG_CLIPS = {
  attack: { start: 0.4, strike: 1.3 },
  attack2: { start: 0.55, strike: 1.5 },
  bossAttack: { start: 0.2, strike: 1.6 },
};
const WALK_SPEED = 1.26, RUN_SPEED = 1.81;   // in-place gait speed of the clips at scale 1 (m/s)
const RIG_SCALE = { grunt: 1, runner: 0.92, elite: 1.12, boss: 1.4 };

// Cloth, lacquer and mask. Keep each rank recognisable in its own colour family.
const LIVERIES = {
  ally: [[0x126cff,0x479bff,0xf4ffff,0x1bdeff]],
  grunt: [[0xb82630,0xffbe94,0xffebcc], [0xe8552e,0xc4d3ed,0xc88059], [0x993243,0xe3acae,0xffb798], [0xc21e4c,0xd6bd95,0xe9dbcf]],
  runner: [[0x219986,0xa4e9df,0xd7f9e2], [0x338b9f,0xa6ceec,0x8cc5cd], [0x589553,0xe3d397,0xbcca8f], [0x27a37b,0x99c3cb,0xc7e9dc]],
};

// Robe, plate, mask and eye light match each guardian’s crown profile.
const BOSS_LIVERIES = [
  [0xaf3bfa,0x9860d8,0xe7bfff,0xc465ff],
  [0xe01e19,0xf45128,0xffb15c,0xff3814],
  [0x0bc491,0x20ba96,0x9dffb0,0x20ff96],
  [0x2786eb,0x91dbff,0xc6faff,0x27dfff],
  [0x201624,0x493548,0xffb535,0xffac1b],
];

/** Shared role surfaces, skinned equipment, emissive seams, outline and source clips. */
export function prepareRiggedOni(THREE, gltf) {
  const gradient = new THREE.DataTexture(new Uint8Array([96, 160, 220, 255]), 4, 1, THREE.RedFormat);
  gradient.minFilter = gradient.magFilter = THREE.NearestFilter;
  gradient.needsUpdate = true;
  let source = null;
  gltf.scene.traverse(object => { if (object.isSkinnedMesh && !source) source = object.material; });
  const toon = new THREE.MeshStandardMaterial({
    name: 'oni-surface', map: source?.map || null, vertexColors: true, roughness: 0.7, metalness: 0.3,
    emissive: new THREE.Color(0xffffff), emissiveMap: source?.emissiveMap || null,
    emissiveIntensity: Math.max(1.6, source?.emissiveIntensity || 1),
  });
  const outline = new THREE.MeshBasicMaterial({ color: 0x0b0714, side: THREE.BackSide });
  outline.onBeforeCompile = shader => {
    shader.vertexShader = shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed += normal * 0.007;');
  };
  outline.customProgramCacheKey = () => 'oni-outline';
  const templates = {};
  gltf.scene.traverse(object => {
    if (!object.isSkinnedMesh) return;
    object.material = toon;
    object.frustumCulled = false;
    templates[object.name] = object;
  });
  const clips = new Map(gltf.animations.map(clip => [clip.name, clip]));
  const art = createOniArt(THREE,templates), gearTexture=createOniGearTexture(THREE), styles = new Map();
  function material(style, dye=0) {
    const key=style+dye;
    if(!styles.has(key)) {
      const boss=style==='boss';
      const [cloth,lacquer,mask,glow]=boss ? BOSS_LIVERIES[dye] : LIVERIES[style]?.[dye] || [0,0xffffff,0xffffff];
      const m=toon.clone();m.emissive.setHex(glow ?? (ONI_LOOKS[style] || ONI_LOOKS.grunt).glow);
      if(boss) { m.defines.ONI_BOSS=1; m.emissiveIntensity=2.35; m.metalness=0.52; }
      m.onBeforeCompile = shader => {
        shader.uniforms.oniGearMap={value:gearTexture};
        shader.uniforms.oniDye={value:new THREE.Color(cloth)};
        shader.uniforms.oniLacquer={value:new THREE.Color(lacquer)};
        shader.uniforms.oniMask={value:new THREE.Color(mask)};
        shader.fragmentShader='uniform sampler2D oniGearMap; uniform vec3 oniDye, oniLacquer, oniMask;\n'+shader.fragmentShader;
        // Existing body UVs stay in 0..1; equipment UVs encode one of four shared patches.
        shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>', `
#ifdef USE_MAP
vec4 sampledDiffuseColor=texture2D(map,vMapUv);
// Desaturate the baked ivory edge on the lower armour islands.
if(vMapUv.y>0.5625 && vMapUv.x<1.0) {
  sampledDiffuseColor.rgb*=0.94-0.40*smoothstep(0.18,0.56,sampledDiffuseColor.r);
}
float clothMask=step(0.875,vMapUv.x)*(1.0-step(1.5,vMapUv.x))*step(0.4375,vMapUv.y)*(1.0-step(0.5625,vMapUv.y));
sampledDiffuseColor.rgb=mix(sampledDiffuseColor.rgb,vec3(clamp(dot(sampledDiffuseColor.rgb,vec3(0.2126,0.7152,0.0722))*16.0,0.24,0.8)),clothMask);
float oniGearMask=step(1.5,vMapUv.x);
float oniGearId=floor(vMapUv.x*0.5);
float oniCell=oniGearId>4.5?1.0:max(0.0,oniGearId-1.0);
vec2 oniGearUv=(vec2(mod(oniCell,2.0),floor(oniCell*0.5))+vec2(fract(vMapUv.x),vMapUv.y))*0.5;
vec4 oniGearTexel=vec4(1.0);
if(oniGearMask>0.5) oniGearTexel=texture2D(oniGearMap,oniGearUv);
sampledDiffuseColor=mix(sampledDiffuseColor,vec4(oniGearTexel.rgb,1.0),oniGearMask);
diffuseColor*=sampledDiffuseColor;
#endif`);
        shader.fragmentShader = shader.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
#ifdef USE_MAP
// Apply the dye after the original vertex colours. The mask has its own
// atlas square, leaving the eyes and the role-specific glow untouched.
if(oniDye.r>0.0) {
  float face=step(0.875,vMapUv.x)*(1.0-oniGearMask)*step(0.25,vMapUv.y)*(1.0-step(0.375,vMapUv.y));
  #ifdef ONI_BOSS
    // The porcelain muzzle and the horn crown use separate atlas islands.
    face+=step(0.5,vMapUv.x)*(1.0-step(0.75,vMapUv.x))*step(0.3125,vMapUv.y)*(1.0-step(0.5625,vMapUv.y));
  #endif
  diffuseColor.rgb*=mix(vec3(1.0),oniMask,face);
  diffuseColor.rgb*=mix(vec3(1.0),oniLacquer,step(0.5625,vMapUv.y)*(1.0-oniGearMask));
  if(oniGearId>4.5) {
    // Raised gold lip, inset line and a row of diamond studs. Fade the
    // small ornaments with distance to keep marching ranks from sparkling.
    float u=fract(vMapUv.x), t=abs(vMapUv.y*2.0-1.0);
    float detail=1.0-smoothstep(.045,.23,fwidth(u));
    float border=smoothstep(.70,.93,t);
    float lip=1.0-smoothstep(.008,.050,abs(t-.54));
    float rivet=abs(fract(u*4.0)-.5)+t*.95;
    float gold=max(border,detail*max(lip*.66,1.0-smoothstep(.115,.235,rivet)));
    diffuseColor.rgb=mix(diffuseColor.rgb*mix(vec3(1.0),oniLacquer,.64),vec3(1.0,.58,.23),gold);
    diffuseColor.rgb+=vec3(.28,.140,.068)*gold;
  }
  if(clothMask>0.5) {
    vec2 panel=(vMapUv-vec2(0.875,0.4375))*8.0;
    float edge=min(min(panel.x,1.0-panel.x),panel.y);
    float seam=1.0-smoothstep(0.015,0.027+min(0.05,fwidth(edge)),abs(edge-0.09));
    float badge=abs(abs(panel.x-0.5)+abs(panel.y-0.5)*0.75-0.22);
    float stitch=1.0-smoothstep(0.018,0.035+min(0.05,fwidth(badge)),badge);
    diffuseColor.rgb=sampledDiffuseColor.rgb*mix(oniDye,vec3(1.0,0.64,0.26),max(seam,stitch)*0.88);
  }
}
#endif`);
        shader.fragmentShader = shader.fragmentShader.replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
#ifdef USE_MAP
roughnessFactor=mix(mix(0.84,0.48,step(0.5625,vMapUv.y)),oniGearTexel.a,oniGearMask);
#endif`);
        shader.fragmentShader = shader.fragmentShader.replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>
#ifdef USE_MAP
float oniMetal=step(1.5,oniGearId)*(1.0-step(2.5,oniGearId))+step(3.5,oniGearId);
metalnessFactor=mix(metalnessFactor*step(0.5625,vMapUv.y),oniMetal*(oniGearId>4.5?0.34:0.65),oniGearMask);
#endif`);
        shader.fragmentShader = shader.fragmentShader.replace('#include <emissivemap_fragment>', `
#ifdef USE_EMISSIVEMAP
vec3 mask=texture2D(emissiveMap,vEmissiveMapUv).rgb;
totalEmissiveRadiance*=max(mask.r,max(mask.g,mask.b));
#ifdef USE_MAP
totalEmissiveRadiance*=1.0-oniGearMask;
#endif
#endif`);
        // A role-coloured rim picks out the mask and shoulder plates in crowds.
        // Use the existing emission colour so the material stays shared by role.
        shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', `
          float facing = clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0);
          float rim = pow(1.0 - facing, 3.0) * smoothstep(-0.6, 0.45, normal.y + normal.x * 0.38);
          outgoingLight += emissive * rim * (0.08 + metalnessFactor * 0.18);
          // Wide reflected sky band on the folded metal; no extra light or render pass.
          vec3 sky = reflect(-normalize(vViewPosition),normal);
          float sheen = smoothstep(.30,.83,sky.y) * (1.0-smoothstep(.83,.98,sky.y));
          outgoingLight += metalnessFactor * (0.024 + 0.20*sheen) * mix(vec3(.57,.64,.84),diffuseColor.rgb,.38);
          #ifdef USE_MAP
            if(oniGearId>4.5) outgoingLight+=diffuseColor.rgb*(.16+.17*sheen);
          #endif
          #include <opaque_fragment>`);
      };
      m.customProgramCacheKey=()=> 'oni-surfaces-livery';styles.set(key,m);
    }
    return styles.get(key);
  }
  return {
    scene: gltf.scene, clips, toon, outline, gradient, templates, art, material, gearTexture,
    dispose() {
      art.dispose();gearTexture.dispose();for(const m of styles.values()) m.dispose();styles.clear();
      toon.dispose(); outline.dispose(); gradient.dispose();
      source?.map?.dispose(); source?.emissiveMap?.dispose();
      for (const mesh of Object.values(templates)) mesh.geometry.dispose();
    },
  };
}

/**
 * Animated oni instance. `clone` is SkeletonUtils.clone. update(action, time, dt, enemy, air) follows the
 * Arena state; battle.js forwards combat events through onTelegraph / onHit / onKill.
 */
export function createRiggedOni(THREE, shared, role, clone, { style = role, appearance = 0, chapter = 0 } = {}) {
  // A stable spawn ID gives the same outfit on every client without network state.
  const serial = LIVERIES[style] && Number.isSafeInteger(appearance) ? Math.abs(appearance) : 0;
  const guardian = style === 'boss' && Number.isInteger(chapter) && BOSS_LIVERIES[chapter] ? chapter : 0;
  const cut = guardian || serial % 3, dye = guardian || serial % (LIVERIES[style]?.length || 1);
  const phase = (serial * 0.618034) % 1;
  const boss = role === 'boss';
  const keep = boss ? 'oni_boss' : 'oni_grunt';
  const root = new THREE.Group();
  root.name = `oni-rig-${role}`;
  const model = clone(shared.scene);
  const drop = [];
  model.traverse(object => { if (object.isSkinnedMesh && object.name !== keep) drop.push(object); });
  for (const object of drop) object.removeFromParent();
  let body = null, shell = null;
  model.traverse(object => { if (object.isSkinnedMesh) body = object; });
  if (body) {
    body.geometry = shared.art.geometry(style === 'ally' ? 'captain' : style, cut);
    body.material = shared.material(style, dye);
    shell = body.clone(false);   // shares geometry + skeleton; inverted-hull ink line
    shell.material = shared.outline;
    shell.frustumCulled = false;
    shell.raycast = () => {};
    body.parent.add(shell);
  }
  const scale = RIG_SCALE[role] || 1;
  const bulk = style === 'boss' ? 1.15 : style === 'runner' ? .87 : style === 'grunt' ? 1.06 : 1;
  const build = LIVERIES[style] ? [1,1.12,.94][cut] : 1;
  model.scale.set(scale * bulk * build, scale, scale);
  root.add(model);
  const mixer = new THREE.AnimationMixer(model);
  const blend = createMotionBlend(THREE, mixer);
  const actions = new Map();
  const action = name => {
    if (!actions.has(name)) {
      const clip = shared.clips.get(name);
      if (!clip) return null;
      actions.set(name, mixer.clipAction(clip));
    }
    return actions.get(name);
  };
  let current = null, currentName = '', lock = 0, attackName = '', attackPhase = '', telegraphTotal = 0;
  let downStage = '', gaitName = '', fallSpeed = 0, fatalLaunch = false;
  // In the 30 fps knockdown take the knees coil at .54 s, the body
  // rolls over at .85 s and the back touches the ground at 1.18 s.
  const contact = 1.18;
  let release = .54, launchSpeed = 0;
  // Reserve the wide-armed roar for the unarmed scouts and guardians.
  const idleName = boss || style === 'runner' ? 'idle' : 'idle2';
  const torso = LIVERIES[style] && model.getObjectByName('mixamorigSpine2');
  const pose = new THREE.Quaternion();
  const stance = new THREE.Quaternion().setFromEuler(new THREE.Euler(
    style === 'runner' ? .15 : .03, (phase-.5)*.40, (cut-1)*.055));
  const blended = new THREE.Quaternion();
  let posture = 0;
  const last = new THREE.Vector3(), velocity = { speed: 0, primed: false };
  let lastAttack = Math.random() < 0.5 ? 'attack' : 'attack2';

  function play(name, { fade = 0.2, loop = true, timeScale = 1, at = 0, hold = false } = {}) {
    let next = action(name);
    if (!next) return null;
    if (current === next && currentName === name && loop) { next.setEffectiveTimeScale(timeScale); return next; }
    next = blend.begin(next, fade, loop);
    next.setLoop(loop ? THREE.LoopRepeat : THREE.LoopOnce, loop ? Infinity : 1);
    next.clampWhenFinished = !loop;
    if (!next.time) next.time = at;
    next.setEffectiveTimeScale(hold ? 0 : timeScale);
    current = next; currentName = name;
    return next;
  }

  function locomotion(dt) {
    const speed = velocity.speed / scale;
    let name = speed < 0.15 ? idleName : speed < (gaitName === 'run' ? 1.35 : 1.6) ? 'walk' : 'run';
    gaitName = name;
    const rate = name === 'walk' ? Math.min(1.8, Math.max(0.6, speed / WALK_SPEED))
      : name === 'run' ? Math.min(1.8, Math.max(0.75, speed / RUN_SPEED)) : 1;
    play(name, { fade: 0.25, timeScale: rate, at: phase * (shared.clips.get(name)?.duration || 0) });
  }

  const actor = {
    root,
    rigged: true,
    role,
    /** Called when the Arena announces a telegraph for this enemy. */
    onTelegraph(duration = 0.72) {
      // the Arena may re-engage before getup finishes: honour the attack and blend out of the floor pose
      const fromFloor = !!downStage;
      downStage = '';
      attackName = boss ? 'bossAttack' : (lastAttack = lastAttack === 'attack' ? 'attack2' : 'attack');
      telegraphTotal = Math.max(0.2, duration);
      attackPhase = 'windup';
      const timing = RIG_CLIPS[attackName];
      play(attackName, { fade: fromFloor ? 0.3 : 0.12, loop: false, at: timing.start, hold: true });
      lock = Infinity;
    },
    /** source: 'attack' | 'heavy' | 'special' (Arena hit sources). */
    onHit(source, alive = true) {
      const heavy = source === 'heavy' || source === 'special';
      if (!alive) { fatalLaunch = heavy; return; }
      attackPhase = '';
      if (heavy && !boss) {
        // A second launch keeps the curled pose instead of standing the
        // target up for a frame. The battle's vertical arc drives the take.
        release = downStage ? .86 : .54;
        launchSpeed = 0;
        downStage = 'launch';
        play('knockdown', { fade: .09, loop: false, at: release, hold: true });
        lock = Infinity;
      } else if (!downStage) {
        const big = heavy || boss && source !== 'attack';
        play(big ? 'hitbig' : 'hit', { fade: .065, loop: false, timeScale: big ? 1.35 : 1.5, at: big ? .46 : .24 });
        lock = big ? 0.85 : 0.45;
      }
    },
    onSpawn() {
      if (boss) { play('roar', { fade: 0.1, loop: false, timeScale: 1.5 }); lock = 3.0; }
      else locomotion(0);
    },
    /** Starts the death clip; the caller keeps the actor alive until finished() is true. */
    onKill() {
      if(actor.dying>=0) return;
      // Held equipment retires with its owner, even while the longer fall animation is still playing.
      if(body) { body.geometry=shared.art.corpseGeometry(style, cut);shell.geometry=body.geometry; }
      // Keep an airborne or prone body in the same take through impact.
      if (downStage === 'launch' || downStage === 'knockdown') {
        current.setEffectiveTimeScale(1.35);
      } else if (downStage === 'getup' && current.time < 1.1) {
        play('knockdown', { fade: .16, loop: false, at: contact });
      } else {
        const name = boss ? 'bossDeath' : fatalLaunch || Math.random() < .5 ? 'death' : 'death2';
        play(name, { fade: .10, loop: false, at: boss ? .46 : 0, timeScale: boss ? 1 : 1.25 });
      }
      attackPhase = ''; downStage = '';
      lock = Infinity;
      actor.dying = 0;
    },
    dying: -1,
    finished() {
      return actor.dying > 1.3;
    },
    /** True while the actor lies on the floor or gets up: battle.js slows its visual catch-up. */
    grounded() { return downStage === 'knockdown' || downStage === 'getup'; },
    update(state = 'chase', time = 0, dt = 0, enemy = null, air = null) {
      const step = Math.max(0, Math.min(dt || 0, 0.1));
      if (step > 0) {
        const moved = Math.hypot(root.position.x - last.x, root.position.z - last.z) / step;
        velocity.speed = velocity.primed ? velocity.speed + (Math.min(moved, 6) - velocity.speed) * Math.min(1, step * 8) : 0;
        velocity.primed = true;
      }
      last.copy(root.position);
      // Mixer tracks may skip unchanged samples. Remove the additive pose
      // before sampling the next clip, including a knockdown or a death.
      if (torso && posture) torso.quaternion.copy(pose);
      if (actor.dying >= 0) {
        posture = 0;
        blend.update(step);
        const done = !current || current.time >= current.getClip().duration - 0.02;
        // Removed actors no longer receive air updates from battle.js.
        // Carry the last vertical velocity down to the local stair/roof.
        if (actor.dying < .5 && (root.position.y > 0 || fallSpeed > 0)) {
          fallSpeed -= 22 * step;
          root.position.y = Math.max(0, root.position.y + step * fallSpeed);
        }
        if (done) { actor.dying += step; if (actor.dying > 0.5) root.position.y -= step * 0.6; }
        return;
      }
      fallSpeed = air?.vy ?? 0;
      if (downStage === 'launch' && current) {
        if (!launchSpeed) launchSpeed = Math.max(0, fallSpeed);
        if (!air || !launchSpeed || air.y <= 0 && current.time > release) {
          downStage = 'knockdown';
          if (launchSpeed) current.time = contact;
          current.setEffectiveTimeScale(1.45);
        } else {
          const progress = THREE.MathUtils.clamp(.5 - .5 * fallSpeed / launchSpeed, 0, 1);
          current.time = Math.max(current.time, release + (contact - release) * progress);
        }
      }
      if (attackPhase === 'windup') {
        const timing = RIG_CLIPS[attackName];
        if (state === 'telegraph' && current) {
          // hold the coil: ease most of the way into the wind-up, then creep while the warning shows
          const p = Math.min(1, time / telegraphTotal);
          const eased = p < 0.7 ? 1 - Math.pow(1 - p / 0.7, 2) : 1;
          const span = timing.strike - timing.start;
          current.time = timing.start + span * (0.78 * eased + 0.14 * Math.max(0, (p - 0.7) / 0.3));
        } else if (state === 'attack' || state === 'chase') {
          // strike resolves now: release the swing and let it follow through
          attackPhase = 'strike';
          if (current) current.setEffectiveTimeScale(boss ? 1.5 : 1.6);
          lock = 0.55;
        }
      }
      if (downStage === 'knockdown' && current && !current.isRunning()) {
        if (state === 'dead') downStage = '';
        else {
          downStage = 'getup';
          play('getup', { fade: .22, loop: false, timeScale: 1.8, at: .16 });
        }
      } else if (downStage === 'getup' && current && current.time >= 1.75) {
        downStage = ''; lock = 0;
      }
      if (lock !== Infinity) lock -= step;
      if (!downStage && attackPhase !== 'windup' && lock <= 0) {
        attackPhase = '';
        if (state === 'telegraph' && enemy) actor.onTelegraph(time + (enemy.telegraph || 0.4));
        else locomotion(step);
      }
      blend.update(step);
      if (torso) {
        const resting = currentName === idleName || currentName === 'walk' || currentName === 'run';
        posture += ((resting ? 1 : 0)-posture)*Math.min(1,step*12);
        if (posture < .001) posture = 0;
        pose.copy(torso.quaternion);
        if (posture) torso.quaternion.multiply(blended.identity().slerp(stance,posture));
      }
    },
    dispose() {
      mixer.stopAllAction();
      for (const clipAction of actions.values()) mixer.uncacheAction(clipAction.getClip(), model);
      mixer.uncacheRoot(model);
      root.removeFromParent();
      // geometry, textures and materials are shared through `shared`; skeleton bone textures are per clone
      model.traverse(object => { if (object.isSkinnedMesh) object.skeleton?.dispose?.(); });
    },
  };
  return actor;
}
