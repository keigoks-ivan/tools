import { dressHero, finishDress } from './hero-regalia.js?v=20261213e';
import { createWarriorHead } from './warrior-head.js?v=20261213j';
import { createWarriorHair } from './warrior-hair.js?v=20261213j';
import { createHeroFace } from './hero-face.js?v=20261213h';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { createHairKit } from './hero-hair.js?v=20261213h';
import { forgedBlade } from './hero-weapons.js?v=20261002w';
import { indexGeometry } from './index-geometry.js?v=20261002c';
import { createBowKit } from './hero-bow.js?v=20261002w';
import { createClothKit } from './hero-cloth.js?v=20261213e';
import { embroider } from './hero-brocade.js?v=20261213e';

// One GPU texture per asset across the local character and all teammates.
const textureCache = new Map();
function acquireTexture(T, url) {
  let entry = textureCache.get(url);
  if (!entry) {
    let resolve, reject;
    const ready = new Promise((yes, no) => { resolve = yes; reject = no; });
    const texture = new T.TextureLoader().load(url, resolve, undefined, reject);
    entry = { texture, ready, refs: 0 }; textureCache.set(url, entry);
  }
  entry.refs++;
  return entry;
}
function releaseTexture(url) {
  const entry = textureCache.get(url);
  if (entry && --entry.refs === 0) { textureCache.delete(url); entry.texture.dispose(); }
}

// Authored, bone-mounted geometry in the GLB's bind coordinates (metres, Y up).
// Each bone/material batch is merged once; selecting another hero reuses its kit.
export function createHeroArt(T, root, sword, realistic = false) {
  root.updateMatrixWorld(true);
  const kits = new Map(), originals = new Map(), shortened = new Map();
  const loading = [], textureUrls = [];
  function loadTexture(path) {
    if (typeof document === 'undefined') return null;
    const url = new URL(path, import.meta.url).href, entry = acquireTexture(T, url);
    textureUrls.push(url); loading.push(entry.ready); return entry.texture;
  }
  const atlas = loadTexture('../assets/heroes/atelier/material-atlas-v1.png');
  const faceSkin = loadTexture(realistic ? '../assets/heroes/atelier/warriors-v1.jpg' : '../assets/heroes/atelier/face-skin-v1.png');
  const hairStrands = loadTexture('../assets/heroes/atelier/hair-strands-v1.png');
  for (const texture of [atlas, faceSkin]) if (texture) { texture.colorSpace = T.SRGBColorSpace; texture.flipY = false; texture.anisotropy = 4; }
  if (atlas) atlas.flipY = true;
  if (hairStrands) { hairStrands.colorSpace = T.SRGBColorSpace; hairStrands.flipY = true; hairStrands.anisotropy = 4; }
  const ready = Promise.all(loading);
  let activeId = 'violet';
  const styledHair = new Map();
  function textured(material, row, col, repeat = 1, strength = 0.45) {
    if (!atlas) return material;
    material.map = atlas;
    material.userData.atlasTile = `${row}:${col}`;
    material.onBeforeCompile = shader => {
      shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>', `#ifdef USE_MAP\nvec2 tileUv = fract(vMapUv * ${Number(repeat).toFixed(2)});\nvec2 atlasUv = vec2(${col}.0/4.0, ${2 - row}.0/3.0) + (vec2(0.004) + tileUv * 0.992) * vec2(0.25, 0.333333);\ndiffuseColor *= mix(vec4(1.0), texture2D(map, atlasUv), ${Number(strength).toFixed(2)});\n#endif`);
    };
    material.customProgramCacheKey = () => `hero-atlas:${row}:${col}:${repeat}:${strength}`;
    material.needsUpdate = true; return material;
  }
  const palette = {
    violet: { cloth: 0x643695, metal: 0xafa8d8, trim: 0xf1b456, glow: 0xc871ff, hair: 0x77549c },
    azure: { cloth: 0x254f91, metal: 0x88a8bd, trim: 0xdbedff, glow: 0x66ddff, hair: 0x4b687c },
    amber: { cloth: 0xda6420, metal: 0x4a4650, trim: 0xffcb66, glow: 0xffce68, hair: 0x946334 },
    jade: { cloth: 0x16765f, metal: 0xe4dfcd, trim: 0xffd881, glow: 0x91e5b6, hair: 0x466455 },
  };
  const baseMeshes = [];
  root.traverse(o => { if (o.isMesh) baseMeshes.push(o); });
  const sourceGeometry = new Set(baseMeshes.map(mesh => mesh.geometry));
  const sourceMaterials = new Set(baseMeshes.flatMap(mesh => [].concat(mesh.material)));
  // The original toon outline draws through both sides of a folded skirt. Give
  // the costume its own surface response and keep the face's original ink.
  const costume = new Set(baseMeshes.filter(mesh => /pinstripe|leather|damask|binding|brass|piping|Bottoms_01/.test(mesh.material.name)).map(mesh => mesh.geometry));
  const thread = new T.Color(), silk = new T.Color();
  function tailor(material) {
    if (!atlas) return;
    const sample = material.onBeforeCompile, key = material.customProgramCacheKey();
    const boot = /Boot leather/.test(material.name), skirt = /Plum damask/.test(material.name);
    material.onBeforeCompile = shader => {
      sample(shader);
      shader.uniforms.uThread = { value: thread };
      shader.uniforms.uSilk = { value: silk };
      // Bind-space seams follow skin weights through every pose. The source UV
      // islands overlap on the calves and cannot carry continuous embroidery.
      shader.vertexShader = 'varying vec3 tailoring;\n' + shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\ntailoring = position;');
      shader.fragmentShader = 'uniform vec3 uThread, uSilk; varying vec3 tailoring;\n' + shader.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        float h = tailoring.y, x = abs(tailoring.x);
        float rim = 1.0 - abs(dot(normal, normalize(vViewPosition)));
        float inlay = 0.0, accent = 0.0;
        ${boot ? `
          float a = abs(x - 0.08);
          float band = h + 0.54*a;
          float angle = a + 0.32*abs(h-0.395);
          float d = min(abs(band-0.511), abs(band-0.206));
          d = min(d, abs(angle-0.028));
          float aa = min(0.008, fwidth(d)*0.55);
          inlay = 1.0 - smoothstep(0.002-aa, 0.004+aa, d);
          accent = 1.0 - smoothstep(0.009, 0.015, angle);
          diffuseColor.rgb = mix(diffuseColor.rgb, uSilk*0.20, smoothstep(0.477,0.482,band)*(1.0-smoothstep(0.51,0.514,band)));
        ` : skirt ? `
          float band = h + abs(tailoring.z)*0.36;
          float facing = abs(tailoring.z);
          float stitch = abs(fract(10.0*(x+facing))-0.5) + abs(band - 0.66)*6.8;
          float d = min(abs(band - 0.575), abs(band-0.596));
          d = min(d, abs(stitch-0.46)*0.09);
          inlay = (1.0 - smoothstep(0.001,0.004+min(fwidth(d),0.01),d))*0.58;
          diffuseColor.rgb *= 0.32 + 0.86*smoothstep(0.48,0.95,h);
        ` : `
          diffuseColor.rgb *= 0.74 + 0.35*smoothstep(0.52,1.34,h);
        `}
        diffuseColor.rgb = mix(diffuseColor.rgb,uThread,inlay);
        roughnessFactor = mix(roughnessFactor, 0.31, inlay);
        totalEmissiveRadiance += (uThread*inlay*0.14 + uSilk*(accent*0.73+rim*rim*rim*0.135));
      `);
    };
    material.customProgramCacheKey = () => key + (boot ? ':boot' : skirt ? ':skirt' : ':leather');
  }
  const oldHairGeometries = new Set(baseMeshes.filter(mesh => /^(Hair|Braid)/.test(mesh.name) || [].concat(mesh.material).some(m => /HairBack|Hair_00/.test(m.name))).map(mesh => mesh.geometry));
  // The nape and scalp share the body's skin in this GLB. Cut only a local
  // copy, leaving the neck weights and the source used by other players intact.
  const replaced = new Set();
  if (realistic) {
    const skin = baseMeshes.find(m => m.material.name?.includes('Body_00_SKIN'))?.geometry;
    if (skin) {
      const body = skin.clone(), kept = [], pos = body.attributes.position;
      const index = body.index?.array || Array.from({ length: pos.count }, (_, i) => i);
      for (let i = 0; i < index.length; i += 3) {
        const a = index[i], b = index[i+1], c = index[i+2];
        if (Math.max(pos.getY(a), pos.getY(b), pos.getY(c)) <= 1.494) kept.push(a, b, c);
      }
      body.setIndex(kept);
      // The last complete ring runs from the throat (1.464 m) up to the
      // nape. Raise it inside the jaw while retaining its original skin weights.
      const normal = body.attributes.normal, outward = new T.Vector3(), original = new T.Vector3();
      const shade = new T.Float32BufferAttribute(new Float32Array(pos.count * 3).fill(1), 3);
      for (let i = 0; i < pos.count; i++) {
        const y = pos.getY(i);
        if (y < 1.404 || y > 1.494) continue;
        const x = pos.getX(i), z = pos.getZ(i) + 0.026;
        const lift = T.MathUtils.smoothstep(y, 1.445, 1.489);
        pos.setXYZ(i, x * (1 - 0.12 * lift), y + 0.024 * lift, z * (1 - 0.1 * lift) - 0.026);
        // The old chin seam had downward-facing normals. Roll them around
        // the neck and soften the light beneath the new jaw.
        outward.set(x, -0.006, z * 0.8).normalize();
        outward.lerp(original.fromBufferAttribute(normal, i), 1 - T.MathUtils.smoothstep(y, 1.446, 1.464)).normalize();
        normal.setXYZ(i, outward.x, outward.y, outward.z);
        const shadow = T.MathUtils.smoothstep(y, 1.404, 1.482);
        shade.setXYZ(i, 1 - 0.71 * shadow, 1 - 0.74 * shadow, 1 - 0.75 * shadow);
      }
      body.setAttribute('color', shade);
      for (const mesh of baseMeshes) if (mesh.geometry === skin) mesh.geometry = body;
    }
    for (const mesh of baseMeshes) if (oldHairGeometries.has(mesh.geometry) || mesh.morphTargetDictionary?.Fcl_EYE_Close !== undefined) {
      mesh.visible = false;
      replaced.add(mesh);
    }
  }
  for (const mesh of baseMeshes) {
    if (replaced.has(mesh)) continue;
    if (costume.has(mesh.geometry)) {
      const source = mesh.material;
      if (source.side === T.BackSide) { mesh.visible = false; continue; }
      const metal = /binding|brass/.test(source.name);
      mesh.material = new T.MeshStandardMaterial({
        name: source.name, color: source.color, map: source.map, side: source.side,
        metalness: metal ? 0.62 : 0.06, roughness: metal ? 0.34 : /leather/.test(source.name) ? 0.47 : 0.70,
      });
    }
    if ([].concat(mesh.material).some(m => /HairBack/.test(m.name))) {
      mesh.userData.hairFoundation = true;
      mesh.material = new T.MeshPhysicalMaterial({ name: 'Atelier hair foundation', color: 0x281731, roughness: 0.45, sheen: 0.6, sheenRoughness: 0.5 });
    }
    for (const m of [].concat(mesh.material)) if (!originals.has(m)) originals.set(m, m.color.clone());
    // Recolour the texture's value detail rather than multiplying blue over purple.
    for (const m of [].concat(mesh.material)) {
      if (!/Plum damask|HairBack|Hair_00/.test(m.name) || m.userData.heroDye) continue;
      m.userData.heroDye = true;
      m.onBeforeCompile = shader => {
        shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>', '#ifdef USE_MAP\nvec4 texel = texture2D(map, vMapUv);\nfloat value = dot(texel.rgb, vec3(0.299,0.587,0.114));\ndiffuseColor *= vec4(vec3(0.15 + sqrt(value) * 0.85), texel.a);\n#endif');
      };
      m.customProgramCacheKey = () => 'hero-dyed-fabric-v1';
      m.needsUpdate = true;
    }
    if ([].concat(mesh.material).some(m => /EyeIris/.test(m.name))) {
      const g = mesh.geometry.clone(), pos = g.attributes.position;
      for (const side of [-1, 1]) {
        const ids = Array.from({ length: pos.count }, (_, i) => i).filter(i => pos.getX(i) * side > 0);
        const center = ids.reduce((v, i) => v.add(new T.Vector3().fromBufferAttribute(pos, i)), new T.Vector3()).divideScalar(ids.length);
        for (const i of ids) { pos.setX(i, center.x + (pos.getX(i) - center.x) * 0.86); pos.setY(i, center.y + (pos.getY(i) - center.y) * 0.86); }
      }
      for (const attribute of g.morphAttributes.position || []) for (let i = 0; i < attribute.count; i++) { attribute.setX(i, attribute.getX(i) * 0.86); attribute.setY(i, attribute.getY(i) * 0.86); }
      g.computeBoundingBox(); g.computeBoundingSphere(); mesh.geometry = g;
    }
    if ([].concat(mesh.material).some(m => /Body_00_SKIN/.test(m.name))) {
      const source = mesh.material;
      mesh.material = new T.MeshStandardMaterial({ name: 'Atelier body skin', map: source.map, color: realistic ? 0xe9c4b2 : 0xf0d7ce, vertexColors: realistic, roughness: 0.82, side: source.side, alphaTest: source.alphaTest });
      originals.set(mesh.material, mesh.material.color.clone());
    }
    if (/Charcoal pinstripe|Black piping/.test([].concat(mesh.material).map(m => m.name).join(' '))) {
      const g = mesh.geometry, indices = g.index?.array || Array.from({ length: g.attributes.position.count }, (_, i) => i);
      const kept = [];
      for (let i = 0; i < indices.length; i += 3) {
        const ids = [indices[i], indices[i + 1], indices[i + 2]];
        const y = ids.reduce((n, v) => n + g.attributes.position.getY(v), 0) / 3;
        const x = ids.reduce((n, v) => n + Math.abs(g.attributes.position.getX(v)), 0) / 3;
        if (y >= 1.14 || x > 0.3 || y < 0.15) kept.push(...ids);
      }
      if (!shortened.has(g)) { const copy = g.clone(); copy.setIndex(kept); shortened.set(g, copy); }
      mesh.userData.fullCostumeGeometry = g;
    }
  }
  const longPanels = new Set(baseMeshes.filter(mesh => [].concat(mesh.material).some(m => /Plum damask|Lavender binding/.test(m.name))).map(mesh => mesh.geometry));
  for (const mesh of baseMeshes) if (shortened.has(mesh.geometry)) mesh.userData.fullCostumeGeometry = mesh.geometry;
  for (const mesh of baseMeshes) {
    if (replaced.has(mesh)) continue;
    if ([].concat(mesh.material).some(m => /Face_00_SKIN/.test(m.name)) && faceSkin) {
      const m = new T.MeshStandardMaterial({ name: 'Atelier face skin', map: faceSkin, roughness: 0.82, color: 0xf0d7ce });
      mesh.material = m; originals.set(m, m.color.clone());
    }
    if (mesh.name === 'Hair') {
      for (const id of ['azure', 'amber']) {
        const g = mesh.geometry.clone(), positions = g.attributes.position;
        const headIndex = mesh.skeleton.bones.findIndex(b => b.name === 'J_Bip_C_Head');
        for (let i = 0; i < positions.count; i++) if (positions.getZ(i) < -0.12 && positions.getY(i) < 1.61) {
          positions.setY(i, 1.64 + (positions.getY(i) - 1.64) * (id === 'azure' ? 0.18 : 0.45));
          if (headIndex >= 0) { g.attributes.skinIndex.setXYZW(i, headIndex, 0, 0, 0); g.attributes.skinWeight.setXYZW(i, 1, 0, 0, 0); }
        }
        g.computeVertexNormals(); g.computeBoundingBox(); g.computeBoundingSphere();
        styledHair.set(id, g);
      }
      mesh.userData.fullHairGeometry = mesh.geometry;
    }
  }
  const face = realistic ? null : createHeroFace(T, baseMeshes);
  root.userData.atelierFace = true;
  let lastTick = performance.now() / 1000;
  // A character swap can first construct a kit while the outgoing model is in
  // an attack or victory pose. Always mount it against the original bind pose.
  const bind = new Map();
  root.traverse(bone => {
    if (bone.isBone && bone.name.startsWith('J_Bip_')) bind.set(bone.name, bone.matrixWorld.clone().invert().multiply(root.matrixWorld));
  });
  const headBone = root.getObjectByName('J_Bip_C_Head');
  if (headBone) headBone.scale.multiplyScalar(0.86);
  const compact = geometry => { const indexed = indexGeometry(geometry); if (indexed !== geometry) geometry.dispose(); return indexed; };

  const shape = points => {
    const s = new T.Shape(); s.moveTo(...points[0]);
    for (const p of points.slice(1)) s.lineTo(...p);
    s.closePath(); return s;
  };
  const bevel = (points, depth = 0.014, edge = 0.003) => {
    const g = new T.ExtrudeGeometry(shape(points), { depth, bevelEnabled: true, bevelThickness: edge, bevelSize: edge, bevelSegments: 2, steps: 1, curveSegments: 8 });
    g.translate(0, 0, -depth / 2); return g;
  };
  function build(id) {
    const p = palette[id], groups = new Map(), batches = new Map();
    const row = id === 'jade' ? 1 : ['violet', 'azure', 'amber'].indexOf(id);
    const cloth = textured(new T.MeshStandardMaterial({ color: p.cloth, emissive: p.cloth, emissiveIntensity: 0.15, side: T.DoubleSide, roughness: 0.68 }), row, id === 'violet' ? 1 : 0, 1, 0.75);
    const dark = textured(new T.MeshStandardMaterial({ color: 0x171b25, roughness: 0.68, metalness: 0.05 }), row, id === 'violet' ? 3 : 1);
    const steel = textured(new T.MeshStandardMaterial({ color: p.metal, roughness: 0.42, metalness: 0.45 }), row, 2);
    const trim = textured(new T.MeshStandardMaterial({ color: p.trim, emissive: p.trim, emissiveIntensity: 0.045, roughness: 0.27, metalness: 0.72 }), row, 2);
    const glow = new T.MeshStandardMaterial({ color: p.glow, emissive: p.glow, emissiveIntensity: 1.6, roughness: 0.22, metalness: 0.35 });
    const edge = new T.MeshStandardMaterial({ color: 0xe5ebf6, emissive: p.glow, emissiveIntensity: 0.46, metalness: 0.85, roughness: 0.2 });
    const forgedSteel = new T.MeshStandardMaterial({ color: id==='azure'?0xaab7c0:0x7b848c, metalness: id==='azure'?.72:.86, roughness: id==='azure'?.34:.29 });
    forgedSteel.onBeforeCompile = shader => {
      shader.vertexShader = 'varying vec2 steelUv;\n' + shader.vertexShader;
      shader.vertexShader = shader.vertexShader.replace('#include <begin_vertex>', 'steelUv = uv;\n#include <begin_vertex>');
      shader.fragmentShader = 'varying vec2 steelUv;\n' + shader.fragmentShader;
      shader.fragmentShader = shader.fragmentShader.replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor += 0.035 * sin(steelUv.x*730.0 + sin(steelUv.y*16.0));');
    };
    forgedSteel.customProgramCacheKey = () => 'forged-steel-grain-v1';
    const leatherGrip = new T.MeshStandardMaterial({ color: id === 'violet' ? 0x342638 : 0x282423, roughness: 0.83 });
    if (realistic) {
      const portrait = createWarriorHead(T, id, faceSkin);
      const hair = createWarriorHair(T, id, hairStrands);
      portrait.add(hair);
      portrait.position.set(0, .079, .004);
      portrait.rotation.x = -.01081;
      portrait.userData.updateHair = hair.userData.update;
      headBone.add(portrait);
      groups.set('portrait', portrait);
    } else {
      const hair = createHairKit(T, baseMeshes.find(mesh => mesh.name === 'Hair'), id, hairStrands); root.add(hair); groups.set('hair', hair);
    }
    function group(boneName) {
      if (!groups.has(boneName)) {
        const bone = root.getObjectByName(boneName);
        const g = new T.Group(); g.name = `${id}_${boneName}_kit`;
        g.applyMatrix4(bind.get(boneName));
        bone.add(g); groups.set(boneName, g);
      }
      return groups.get(boneName);
    }
    function add(bone, geometry, material, pos = [0, 0, 0], rot = [0, 0, 0]) {
      if (realistic && bone === 'J_Bip_C_Head') { geometry.dispose(); return; }
      const m = new T.Matrix4().compose(new T.Vector3(...pos), new T.Quaternion().setFromEuler(new T.Euler(...rot)), new T.Vector3(1, 1, 1));
      geometry.applyMatrix4(m);
      const key = `${bone}:${material.uuid}`;
      if (!batches.has(key)) batches.set(key, { bone, material, geometries: [] });
      batches.get(key).geometries.push(geometry.index ? geometry.toNonIndexed() : geometry);
    }
    function line(bone, points, material = trim, width = 0.0025, segments = Math.max(4, points.length * 4)) {
      add(bone, new T.TubeGeometry(new T.CatmullRomCurve3(points.map(v => new T.Vector3(...v))), segments, width, 5, false), material);
    }
    function plate(bone, points, pos, mat = steel, scale = 1) {
      const g = bevel(points.map(([x, y]) => [x * scale, y * scale]), 0.018, 0.004);
      const a = g.attributes.position;
      let half = Math.max(...points.map(([x]) => Math.abs(x))) * scale;
      for (let i = 0; i < a.count; i++) a.setZ(i, a.getZ(i) + 0.025 * (1 - Math.pow(a.getX(i) / Math.max(0.02, half), 2)));
      g.computeVertexNormals(); add(bone, g, mat, pos);
      line(bone, [...points, points[0]].map(([x, y]) => [pos[0] + x * scale, pos[1] + y * scale, pos[2] + 0.012 + 0.025 * (1 - Math.pow(x * scale / Math.max(0.02, half), 2))]));
    }
    // Simulated cloth (see hero-cloth.js). Spheres follow the torso and legs in rest space (model faces +Z,
    // character's left is +X) so a cape or tabard drapes over the body instead of passing through it.
    const torso = [['J_Bip_C_UpperChest', [0, 1.32, -0.02], 0.12], ['J_Bip_C_Chest', [0, 1.2, -0.02], 0.12], ['J_Bip_C_Spine', [0, 1.08, -0.01], 0.115], ['J_Bip_C_Hips', [0, 0.96, 0], 0.145]];
    const limbs = ['L', 'R'].flatMap(side => {
      const x = side === 'L' ? 0.09 : -0.09;
      return [[`J_Bip_${side}_UpperLeg`, [x, 0.8, 0.01], 0.085], [`J_Bip_${side}_UpperLeg`, [x, 0.62, 0.01], 0.075], [`J_Bip_${side}_LowerLeg`, [x, 0.42, 0.01], 0.065], [`J_Bip_${side}_LowerLeg`, [x, 0.24, 0.01], 0.06],
        [`J_Bip_${side}_UpperArm`, [side === 'L' ? 0.22 : -0.22, 1.38, -0.02], 0.055]];
    });
    function clothKit(name, pin, shape, { outerFacesBody, lining, cols, rows }) {
      const colliders = [...torso, ...limbs];
      // Cover the belt and the flared rear plates on each moving thigh.
      // The front tabards keep the shorter leg profile so they can swing in.
      if (outerFacesBody) {
        const length = { violet: 0.40, azure: 0.275, jade: 0.244, amber: 0.177 }[id];
        colliders.push(['J_Bip_C_Hips', [0, 0.988, -0.062], 0.118]);
        for (const side of [-1, 1]) {
          const thigh = side < 0 ? 'J_Bip_R_UpperLeg' : 'J_Bip_L_UpperLeg';
          colliders.push([thigh, [side * 0.107, 0.949, -0.067], 0.112],
            [thigh, [side * 0.135, 0.984 - length * 0.76, -0.099], 0.139]);
        }
      }
      // Both faces use the same atlas coordinates. Shade the turned lining in
      // the same draw to avoid a second surface cutting through the pleats.
      const panel = textured(new T.MeshStandardMaterial({ color: p.cloth, roughness: 0.74, side: T.DoubleSide }), row, id === 'violet' ? 1 : 0, 2, 0.62);
      embroider(T, panel, id, name === 'cape', p, lining, outerFacesBody);
      groups.set(name, createClothKit(T, root, { name: `${id}_${name}`, pin, shape, cols, rows, colliders, bind, rear: outerFacesBody, materials: [panel] }));
    }
    function sleeve(side, short = false) {
      const upper = `J_Bip_${side < 0 ? 'R' : 'L'}_UpperArm`, lower = `J_Bip_${side < 0 ? 'R' : 'L'}_LowerArm`;
      for (const [bone, begin, end, radius] of [[upper, 0.13, short ? 0.23 : 0.34, 0.044], ...(!short ? [[lower, 0.35, 0.49, 0.034]] : [])]) {
        const g = new T.CylinderGeometry(radius * 0.9, radius, end - begin, 16, 6, true); g.rotateZ(-side * Math.PI / 2);
        add(bone, g, cloth, [side * (begin + end) / 2, 1.378, -0.025]);
        add(bone, new T.TorusGeometry(radius * 0.95, 0.003, 5, 16), trim, [side * end, 1.378, -0.025], [0, Math.PI / 2, 0]);
      }
    }
    const chest = 'J_Bip_C_UpperChest', hips = 'J_Bip_C_Hips', head = 'J_Bip_C_Head';
    // Each pin is batched with the existing metalwork on the head.
    function pin(x, y, z, count, size) {
      for (let i = 0; i < count; i++) {
        const angle = (i / (count - 1) - 0.5) * Math.PI * 0.86;
        const radius = size * (1.08 - .22 * Math.abs(angle));
        const center = [x - Math.sin(angle)*radius, y + Math.cos(angle)*radius, z];
        // Curved gold ribs and a suspended stone leave daylight through the comb.
        const point = (h, w, depth = 0) => [
          x + size*w*Math.cos(angle)-h*radius*Math.sin(angle),
          y + size*w*Math.sin(angle)+h*radius*Math.cos(angle),
          z+size*(.14*h*h-.11*h)+depth,
        ];
        for (const side of [-1,1]) {
          line(head, [point(.24,0),point(.88,side*.20),point(1.36,side*.16),point(1.76,0)], trim,.00225,11);
          line(head, [point(.32,0),point(.89,side*.115),point(1.27,0)], steel,.00125,8);
        }
        add(head, new T.OctahedronGeometry(size*.115).scale(.93,2.1,.77), glow, point(1.13,0), [0,0,angle]);
        add(head, new T.SphereGeometry(.0034,8,6), trim, point(1.76,0));
        plume(head,center,[0,0,angle],radius*.64,size*.073,trim);
      }
      add(head,new T.TorusGeometry(size*.41,.003,6,18),trim,[x,y,z-.012]);
      add(head, new T.IcosahedronGeometry(size * .39,1), glow, [x, y, z - .012]);
      line(head, [[x, y, z], [x + 0.041, y - 0.03, z], [x + 0.055, y - 0.109, z]], trim, 0.0023);
      add(head, new T.OctahedronGeometry(0.012).scale(0.76, 1.6, 0.76), glow, [x + 0.055, y - 0.117, z]);
    }
    // Tapered plumes with a raised central fold, shared by the combs and mantle.
    function plume(bone, pos, rot, length, width, mat, roll = 0) {
      const g = new T.SphereGeometry(1, 8, 6), a = g.attributes.position;
      for (let i=0; i<a.count; i++) {
        const x = a.getX(i), y = a.getY(i), z = a.getZ(i);
        const tip = 1 - .72*Math.abs(y);
        a.setXYZ(i,width*x*tip, length*y, width*(.29*z-.22*Math.abs(x)+.38*y*y));
      }
      if (roll) g.rotateY(roll);
      g.computeVertexNormals(); add(bone,g,mat,pos,rot);
    }
    // Overlapping leaves on the sleeve follow its twist in all three axes.
    function epaulette(side, material) {
      const arm = 'J_Bip_' + (side < 0 ? 'R' : 'L') + '_UpperArm';
      for (let i = -3; i <= 3; i++) {
        const angle = i*.47, y = Math.cos(angle), z = Math.sin(angle);
        const center = [side*.202,1.379+.054*y,-.019+.057*z];
        const tilt = [angle,0,side*1.31], roll = side*Math.PI/2;
        plume(arm,center,tilt,.067-.003*Math.abs(i),.023,material,roll);
        plume(arm,[center[0],center[1]+y*.007,center[2]+z*.007],tilt,.047,.003,trim,roll);
      }
    }
    // A curved yoke folds over the shoulders and rises into a fitted collar.
    // Use the same surface for the borders and the embroidered darts.
    const mantle = dark;
    finishDress(T, p, { cloth, dark, steel, trim, glow });
    function yoke(angle, fall, relief = 0) {
      const x = Math.sin(angle), z = Math.cos(angle), front = Math.max(0,z);
      const edge = .058 + .054*front**4 + .008*Math.cos(angle*10);
      const radius = .052 + fall*(.149 - .061*front);
      return [x*(radius+relief), 1.439 - fall*edge + relief*.65,
        -.021 + z*(.047 + fall*(.058 + .055*front**3) + relief)];
    }
    const grid = new T.PlaneGeometry(1,1,48,6);
    const coords = grid.attributes.position;
    for (let i = 0; i < coords.count; i++) {
      const angle = 2*Math.PI*coords.getX(i), fall = .5 - coords.getY(i);
      coords.setXYZ(i,...yoke(angle,fall));
    }
    grid.computeVertexNormals();
    add(chest, grid, mantle);
    for (const fall of [0, .89, 1]) {
      const seam = Array.from({ length: 49 }, (_, i) => yoke((i/24-1)*Math.PI,fall,.002));
      line(chest, seam, trim, fall === .89 ? .0011 : .003, 64);
    }
    dressHero(T, id, { add, line, yoke, cloth, dark, trim, steel, glow });
    for (const side of [-1,1]) {
      // Rounded caps close the space between the moving sleeves and yoke.
      const arm = 'J_Bip_' + (side < 0 ? 'R' : 'L') + '_UpperArm';
      add(arm,new T.SphereGeometry(.059,16,10).scale(1.18,.89,1.1),cloth,[side*.154,1.378,-.019]);
    }
    function jewel(bone, x, y, z, radius, petals) {
      for (let i = 0; i < petals; i++) {
        const a = 2*Math.PI*i/petals;
        const leaf = new T.SphereGeometry(radius,10,6).scale(.22,.54,.15);
        add(bone, leaf, trim, [x-Math.sin(a)*radius*.68, y+Math.cos(a)*radius*.68,z],[0,0,a]);
      }
      add(bone,new T.TorusGeometry(radius*.5,radius*.09,5,16),trim,[x,y,z+radius*.18]);
      add(bone,new T.IcosahedronGeometry(radius*.435,1).scale(1,1,.70),glow,[x,y,z+radius*.24]);
    }
    const petals = { violet: 8, jade: 5, amber: 6, azure: 4 }[id];
    jewel(chest,0,1.349,.132,.033,petals);
    add(chest, new T.OctahedronGeometry(.013).scale(.85,1.8,.72), trim, [0,1.303,.157]);
    add(chest, new T.OctahedronGeometry(.008).scale(.84,1.6,.48), glow, [0,1.303,.165]);
    for (const s of [-1,1]) {
      const x = s*.096, y = id === 'amber' ? 1.623 : 1.606;
      if (id === 'violet' || id === 'azure' || (id === 'jade' ? s>0 : s<0)) {
        line(head,[[x*.89,y+.025,.027],[x*.98,y+.014,.057],[x,y,.077]],trim,.003);
        jewel(head,x,y,.077,id === 'azure' ? .018 : .024,petals);
        for (let i=0; i<2; i++) {
          const dx = x + s*(i*.012+.004), bottom = y - .098 + .036*i;
          line(head, [[x,y-.01,.077],[dx,(y+bottom)*.5,.077],[dx,bottom,.074]],trim,.0012);
          for (let j=0; j<3; j++) add(head,new T.SphereGeometry(.0037,6,4),trim,[dx,bottom+.012*j,.074]);
          add(head,new T.OctahedronGeometry(.007).scale(.91,1.76,.88),glow,[dx,bottom-.012,.074]);
        }
      }
    }
    if (id === 'azure') {
      sleeve(-1); sleeve(1);
      // Overlapping silver feathers layer over the pinned neckline.
      for (let i = 0; i < 25; i++) {
        const t = (i-12)/12, x = t*.203, y = 1.427-.018*t*t;
        const z = -.145+.108*t*t;
        for (const row of [0,1]) {
          const length = .058-.015*row + Math.sin(i*2.4)*.009;
          plume(chest,[x,y-.031*row,z-.016*row],[-.42,Math.PI,-t*.81],length,.024,row ? steel : trim);
        }
      }
      // Full cape from the shoulders to mid-calf, 40 cm across the shoulders and 62 cm at the hem, and a front tabard to the knee.
      clothKit('cape', 'J_Bip_C_UpperChest', (u, v) => {
        // Five soft pleats deepen toward the hem, so the cape folds instead of hanging as a flat sheet.
        const top = -0.04 - 0.08 * Math.sin(Math.PI * u), hang = -0.158 - 0.083 * v - 0.028 * v * Math.cos(u * Math.PI * 10), k = Math.min(1, v * 8);
        return [(u - 0.5) * (0.4 + 0.22 * v), 1.44 - v * (1.03 - 0.36 * Math.abs(u - 0.5)), top * (1 - k) + hang * k];
      }, { outerFacesBody: true, lining: 0x14212c, cols: 13, rows: 16 });
      line(chest,[[-.199,1.422,-.049],[-.121,1.426,-.089],[0,1.434,-.118],[.121,1.426,-.089],[.199,1.422,-.049]],steel,.022);
      // Silver clasps sit at either end of the feathered band.
      for (const s of [-1, 1]) {
        add(chest, new T.CylinderGeometry(0.026, 0.026, 0.01, 18), trim, [s * 0.2, 1.43, -0.025], [Math.PI / 2, 0, 0]);
        jewel(chest,s*.2,1.43,-.016,.022,6);
      }
      clothKit('tabard', 'J_Bip_C_Hips', (u, v) => [(u - 0.5) * (0.17 + 0.08 * v), 1.02 - v * (0.54 - 0.17 * Math.abs(u - 0.5)), 0.155 + 0.02 * v],
        { outerFacesBody: false, lining: 0x14212c, cols: 5, rows: 9 });
      // Nest the silver fan directly in the coils of the bun.
      pin(0, 1.692, -0.181, 5, 0.052);
      plate(chest, [[-0.112, 0.1], [-0.055, 0.125], [0, 0.09], [0.055, 0.125], [0.112, 0.1], [0.105, -0.025], [0, -0.105], [-0.105, -0.025]], [0, 1.275, 0.117]);
      for (const s of [-1, 1]) {
        const arm = `J_Bip_${s < 0 ? 'R' : 'L'}_UpperArm`;
        for (let i = 0; i < 3; i++) {
          plate(arm, [[-0.056, 0.035], [0, 0.065], [0.062, 0.015], [0.048, -0.045], [-0.045, -0.04]], [s * (0.162 + i * 0.035), 1.42 - i * 0.025, 0.008], i === 0 ? steel : dark);
          const shell = new T.SphereGeometry(0.057, 12, 5, 0, Math.PI * 2, 0, Math.PI / 2); shell.scale(1.1, 0.55, 1);
          add(arm, shell, steel, [s * (0.16 + i * 0.035), 1.402 - i * 0.025, -0.017]);
        }
        const leg = `J_Bip_${s < 0 ? 'R' : 'L'}_LowerLeg`;
        plate(leg, [[-0.038, 0.17], [0, 0.205], [0.038, 0.17], [0.025, -0.15], [0, -0.185], [-0.025, -0.15]], [s * 0.078, 0.34, 0.055]);
        plate(hips, [[-0.06, 0.055], [0.06, 0.055], [0.075, -0.16], [0, -0.24], [-0.075, -0.16]], [s * 0.145, 1.02, 0.046], dark);
      }
      plate(head, [[-0.075, 0], [-0.018, 0.015], [0, -0.018], [0.018, 0.015], [0.075, 0], [0.065, -0.022], [0, -0.035], [-0.065, -0.022]], [0, 1.622, 0.08], steel);
      for (const side of [-1,1]) {
        line(head, [[0,1.602,.121],[side*.034,1.618,.114],[side*.063,1.612,.101],[side*.099,1.606,.068]], cloth,.003);
        line(head, [[0,1.595,.122],[side*.034,1.612,.117],[side*.063,1.608,.102],[side*.099,1.606,.069]], trim,.002);
      }
      jewel(head,0,1.605,.123,.018,4);
    } else if (id === 'violet') {
      sleeve(1);
      const shoulder = u => [0.058 + (u - 0.5) * 0.264, 1.417 - 0.032 * u, -0.032 - 0.056 * Math.sin(Math.PI * u)];
      line(chest, Array.from({ length: 9 }, (_, i) => shoulder(i / 8)), trim, 0.012);
      clothKit('cape', chest, (u, v) => {
        const edge = Math.abs(u - 0.5) * 2;
        const [x, y, z] = shoulder(u), drape = Math.min(1, v * 5);
        const depth = -0.166 - 0.061 * v - 0.014 * v * Math.cos(6 * Math.PI * u);
        // A bias cut widens over the skirt and falls to a long central point.
        const width = 0.36 * v * (1.3 - 0.3 * v);
        return [x + (u - 0.63) * width, y - v * (0.87 - 0.16 * edge - 0.058 * u), z + (depth - z) * drape];
      }, { outerFacesBody: true, lining: 0x2b123e, cols: 13, rows: 15 });
      epaulette(1, steel);
      pin(0.051, 1.726, -0.217, 7, 0.049);
    } else if (id === 'jade') {
      sleeve(-1, true); sleeve(1, true);
      clothKit('tabard', 'J_Bip_C_Hips', (u, v) => [-0.11 + (u - 0.5) * (0.17 + 0.05 * v), 1.02 - v * (0.36 - 0.087 * u), 0.145 + 0.015 * v],
        { outerFacesBody: false, lining: 0x16271f, cols: 5, rows: 7 });
      // Short asymmetric half-cape over the bow shoulder.
      clothKit('cape', 'J_Bip_C_UpperChest', (u, v) => {
        const top = -0.04 - 0.05 * Math.sin(Math.PI * u), k = Math.min(1, v * 3);
        return [-0.055 + (u - 0.5) * (0.235 + 0.23 * v), 1.385 - v * (0.49 + 0.32 * u - 0.10 * Math.abs(u - 0.7)), top * (1 - k) + (-0.15 - 0.03 * v) * k];
      }, { outerFacesBody: true, lining: 0x0b2728, cols: 10, rows: 12 });
      epaulette(1, steel);
      plate('J_Bip_L_LowerArm', [[-.03,.09],[.035,.08],[.03,-.09],[-.03,-.10]], [.40,1.38,.015], dark);
      line(chest, [[-.10,1.39,.13],[.01,1.29,.15],[.13,1.14,.11]], dark,.014);
      // The archer’s case carries a fan of jade and gilt feathers.
      add(chest,new T.CylinderGeometry(.053,.043,.39,16),leatherGrip,[-.09,1.30,-.20],[0,0,-.30]);
      for(const y of [1.13,1.48]) add(chest,new T.TorusGeometry(.053,.005,5,16),trim,[-.09+(y-1.30)*.30,y,-.20],[Math.PI/2,0,-.30]);
      for (let i=0; i<9; i++) {
        const t = i/8, bend = t*.66+.25;
        const length = .065 + .012*Math.sin(i*2.1);
        const pos = [-.042 - Math.sin(bend)*length,1.462 + Math.cos(bend)*length,-.211+.018*Math.cos(i*3)];
        plume(chest,pos,[0,Math.PI,bend],length+.015,.019,i%2 ? steel : cloth);
        plume(chest,[pos[0],pos[1],pos[2]-.006],[0,Math.PI,bend],length,.004,trim);
      }
      pin(0.091, 1.701, -0.187, 3, 0.058);
      for (const y of [1.21, 1.38]) {
        add(chest, new T.TorusGeometry(0.054, 0.003, 4, 16), trim, [-0.09+(y-1.30)*0.30,y,-0.20], [Math.PI/2,0,-0.30]);
      }
      add(chest, new T.OctahedronGeometry(0.025).scale(1, 1.95, 0.45), trim, [-0.09, 1.29, -0.254], [0, 0, -0.30]);
      add(chest, new T.OctahedronGeometry(0.013), glow, [-0.09, 1.29, -0.263]);
    } else {
      sleeve(-1, true); sleeve(1, true);
      // Amber silk bow and two flared ties.
      for (const side of [-1, 1]) {
        const fold = (u, v) => {
          const flare = Math.sin(Math.PI*u);
          const width = v*(.009+.016*flare);
          return [side*(.015+.106*flare+width*Math.sin(2*Math.PI*u)),
            1.701+.04*flare+.026*Math.sin(2*Math.PI*u)+width*Math.cos(2*Math.PI*u),
            -.205+.026*Math.sin(2*Math.PI*u)-.009*v*v];
        };
        const ribbon = new T.PlaneGeometry(1,1,28,6);
        const { position, uv } = ribbon.attributes;
        for (let k=0;k<uv.count;k++) position.setXYZ(k,...fold(uv.getX(k),2*uv.getY(k)-1));
        ribbon.computeVertexNormals(); add(head,ribbon,cloth);
        for (const v of [-1,1]) line(head,Array.from({length:20},(_,i)=>fold(i/19,v)),trim,.0018,30);
        plume(head,[side*.094,1.64,-.222],[0,Math.PI,side*.43],.09,.026,cloth);
      }
      add(head, new T.IcosahedronGeometry(.03,1), trim, [0, 1.706, -.225]);
      // Two sash tails tied at the back of the belt.
      line(hips, [[-0.155, 1.027, 0.025], [-0.14, 1.02, -0.072], [0, 1.025, -0.14], [0.14, 1.02, -0.072], [0.155, 1.027, 0.025]], cloth, 0.025);
      add(hips, new T.OctahedronGeometry(0.04), trim, [0, 1.02, -0.164]);
      for (const x of [-0.04, 0.06]) clothKit(`sash${x}`, hips, (u, v) => {
        const split = Math.abs(u - 0.5) * 0.13;
        const fall = (x < 0 ? 0.6 : 0.45) + 0.075 * u + split;
        return [x * (1 + 1.81 * v) + (u - 0.5) * (0.104 + 0.068 * v), 1.02 - v * fall, -0.159 - 0.081 * v];
      }, { outerFacesBody: true, lining: 0x622017, cols: 5, rows: 10 });
      // Scarf crosses the back of the short jacket and knots above the two silk tails.
      line(chest, [[-0.15, 1.41, -0.028], [-0.09, 1.35, -0.077], [0.02, 1.25, -0.079], [0.09, 1.17, -0.015]], cloth, 0.028);
      line(chest, [[-0.15, 1.429, -0.033], [-0.09, 1.369, -0.1], [0.02, 1.269, -0.1], [0.09, 1.189, -0.026]], trim, 0.006);
      // Layered silk collar and small gilded knot where the scarf crosses the jacket.
      for (let i = 0; i < 3; i++) {
        const y = 1.399 + i*0.018;
        line(chest, [[-.112,y-.05,-.015],[-.108,y-.024,-.081],[-.025,y-.046,-.128],[.092,y-.034,-.103],[.13,y-.03,-.061],[.117,y-.053,-.017]], i===1 ? trim : cloth, i===1 ? .008 : .024);
      }
      add(chest, new T.OctahedronGeometry(0.038).scale(1.1, 1.3, 0.4), trim, [-.026, 1.367, -.144]);
      add(chest, new T.OctahedronGeometry(0.018), glow, [-.026, 1.367, -.158]);
      epaulette(1, cloth);
      // Short jacket with outward lapels; no long plum skirt panels.
      for (const s of [-1, 1]) {
        line(chest, [[s*0.104, 1.363, 0.025], [s*0.084, 1.325, 0.09], [s*0.065, 1.245, 0.12], [s*0.032, 1.196, 0.107]], cloth, 0.019);
        const leg = `J_Bip_${s < 0 ? 'R' : 'L'}_UpperLeg`;
        for (let i = 0; i < 2; i++) add(leg, new T.TorusGeometry(0.065, 0.008, 5, 16), dark, [s * 0.088, 0.83 - i * 0.04, 0.008], [Math.PI / 2, 0, 0]);
        plate(hips, [[-0.024, 0.06], [0.024, 0.06], [0.029, -0.055], [-0.025, -0.08]], [s * 0.166, 0.96, 0.025], dark);
      }
      line(chest, [[-0.11, 1.36, 0.112], [0.02, 1.25, 0.143], [0.112, 1.16, 0.101]], dark, 0.012);
    }

    // +Y is the blade direction before mounting the wrapped grip in the hand.
    function weapon(hand, kind) {
      const bone = root.getObjectByName(hand), weapon = new T.Group(); weapon.name = `${id}_${hand}_weapon`;
      const bind = new T.Matrix4().makeBasis(new T.Vector3(0, 1, 0), new T.Vector3(0, 0, 1), new T.Vector3(1, 0, 0));
      bind.setPosition(-0.045, -0.012, 0.025);
      weapon.applyMatrix4(bind); bone.add(weapon);
      const wm = new Map();
      const put = (g, mat, pos = [0, 0, 0], rot = [0, 0, 0]) => {
        g.applyMatrix4(new T.Matrix4().compose(new T.Vector3(...pos), new T.Quaternion().setFromEuler(new T.Euler(...rot)), new T.Vector3(1, 1, 1)));
        if (!wm.has(mat)) wm.set(mat, []); wm.get(mat).push(g.index ? g.toNonIndexed() : g);
      };
      if (kind === 'greatsword') {
        // A 34 cm two-hand grip: the right hand sits under the guard, the left hand about 10 cm lower.
        put(new T.CylinderGeometry(0.016, 0.018, 0.34, 12), leatherGrip, [0, -0.07, 0]);
        put(new T.SphereGeometry(0.03, 12, 8), trim, [0, -0.255, 0]);
        put(new T.CylinderGeometry(0.022, 0.018, 0.03, 12), trim, [0, 0.115, 0]);
        put(bevel([[-0.15, -0.012], [-0.13, 0.016], [0.13, 0.016], [0.15, -0.012], [0.05, -0.02], [-0.05, -0.02]], 0.026, 0.004), forgedSteel, [0, 0.13, 0]);
        for (const y of [-0.21, -0.07, 0.07]) put(new T.CylinderGeometry(0.02, 0.02, 0.012, 12), trim, [0, y, 0]);
      } else {
        put(new T.CylinderGeometry(0.013, 0.016, 0.19, 12), leatherGrip, [0, -0.018, 0]);
        put(new T.CylinderGeometry(0.017, 0.017, 0.009, 16), trim, [0, -0.122, 0]);
        put(new T.CylinderGeometry(0.02, 0.017, 0.025, 12), trim, [0, 0.12, 0]);
        if (kind === 'katana') {
          const guard = new T.CylinderGeometry(0.038, 0.038, 0.006, 24); guard.scale(1, 1, 0.82); put(guard, forgedSteel, [0, 0.094, 0]);
        } else put(bevel([[-0.055, -0.006], [-0.048, 0.006], [0.043, 0.01], [0.055, -0.012], [0.027, -0.016], [-0.028, -0.012]], 0.012, 0.003), forgedSteel, [0, 0.1, 0]);
      }
      if (kind !== 'greatsword') {
        const cord = Array.from({ length: 100 }, (_, i) => { const t = i / 99, a = t * Math.PI * 20; return new T.Vector3(Math.cos(a) * 0.016, -0.107 + t * 0.19, Math.sin(a) * 0.016); });
        put(new T.TubeGeometry(new T.CatmullRomCurve3(cord), 100, 0.0024, 4, false), leatherGrip);
      }
      for (const part of forgedBlade(T, kind)) put(part.geometry, part.edge ? edge : forgedSteel);
      for (const [mat, geometries] of wm) { const mesh = new T.Mesh(compact(mergeGeometries(geometries)), mat); mesh.frustumCulled = false; weapon.add(mesh); geometries.forEach(g => g.dispose()); }
      groups.set(hand + '_weapon', weapon);
    }
    if (id === 'jade') groups.set('bow',createBowKit(T,root));
    else weapon('J_Bip_R_Hand', id === 'azure' ? 'greatsword' : id === 'amber' ? 'dagger' : 'katana');
    if (id === 'amber') weapon('J_Bip_L_Hand', 'dagger');
    for (const { bone, material, geometries } of batches.values()) {
      const mesh = new T.Mesh(compact(mergeGeometries(geometries)), material); mesh.frustumCulled = false; group(bone).add(mesh);
      geometries.forEach(g => g.dispose());
    }
    return [...groups.values()];
  }
  // Retain the skinned blade as an invisible sampling rig for the existing trails.
  for (const mesh of baseMeshes) if (mesh.geometry === sword.geometry) mesh.visible = false;
  return {
    ready,
    update(hero, dt) {
      const now = performance.now() / 1000;
      const step = dt ?? Math.min(.1, now - lastTick);
      face?.update(hero, step);
      lastTick = now;
      for (const group of kits.get(activeId) || []) {
        group.userData.updateFace?.(hero, step); group.userData.updateHair?.(now, root);
        group.userData.updateBow?.(); group.userData.updateCloth?.();
      }
    },
    apply(profile) {
      activeId = profile.id;
      const p = palette[profile.id] || palette.violet;
      thread.setHex(p.trim); silk.setHex(p.glow);
      if (!kits.has(profile.id)) kits.set(profile.id, build(profile.id));
      for (const [id, groups] of kits) for (const group of groups) {
        if (!group.visible && id === profile.id) {
          group.userData.resetCloth?.(); group.userData.resetFace?.();
        }
        group.visible = id === profile.id;
      }
      for (const mesh of baseMeshes) {
        if (replaced.has(mesh)) continue;
        if (costume.has(mesh.geometry) && mesh.material.side === T.BackSide) continue;
        if (mesh.userData.fullCostumeGeometry) mesh.geometry = shortened.get(mesh.userData.fullCostumeGeometry);
        const materials = [].concat(mesh.material);
        if (longPanels.has(mesh.geometry)) mesh.visible = false;
        if (/^(Hair|Braid)/.test(mesh.name) || oldHairGeometries.has(mesh.geometry)) mesh.visible = false;
        if (mesh.userData.hairFoundation) { mesh.visible = true; mesh.material.color.setHex({ violet: 0x281731, azure: 0x172932, amber: 0x362218, jade:0x1c3027 }[profile.id]); }
        if (mesh.userData.fullHairGeometry) mesh.geometry = styledHair.get(profile.id) || mesh.userData.fullHairGeometry;
        for (const m of materials) {
          if (!m.color || m.side === T.BackSide) continue;
          if (m.name === 'Atelier hair foundation') continue;
          const row = profile.id === 'jade' ? 1 : ['violet', 'azure', 'amber'].indexOf(profile.id);
          if (/Charcoal pinstripe/.test(m.name)) { m.color.setHex(profile.id === 'azure' ? 0x243844 : 0x292630); textured(m, row, 0, 1, 0.22); }
          else if (/Bottoms_01|Black leather|Boot leather|Strap leather/.test(m.name)) { m.color.setHex(profile.id === 'amber' ? 0x40302a : 0x292b35); textured(m, row, profile.id === 'violet' ? 3 : 1, 1, 0.18); }
          else if (/Plum damask/.test(m.name)) { m.color.setHex(p.cloth); textured(m, row, profile.id === 'violet' ? 1 : 0, 1, 0.55); }
          else if (/Lavender binding|Brushed brass/.test(m.name)) m.color.setHex(p.trim);
          else if (/HairBack|Hair_00/.test(m.name)) m.color.setHex(p.hair);
          else if (/EyeIris/.test(m.name)) m.color.setHex(profile.tint);
          else if (originals.has(m)) m.color.copy(originals.get(m));
          if (m.userData.atlasTile && m.isMeshStandardMaterial) tailor(m);
        }
      }
      face?.apply(activeId);
    },
    kits,
    dispose() {
      delete root.userData.atelierFace;
      const geometries = new Set(), materials = new Set();
      for (const groups of kits.values()) for (const group of groups) {
        group.removeFromParent();
        group.traverse(mesh => { if (mesh.isMesh || mesh.isLine) { geometries.add(mesh.geometry); for (const m of [].concat(mesh.material)) materials.add(m); } });
      }
      for (const mesh of baseMeshes) if (!sourceGeometry.has(mesh.geometry)) geometries.add(mesh.geometry);
      for (const mesh of baseMeshes) for (const m of [].concat(mesh.material)) if (!sourceMaterials.has(m)) materials.add(m);
      for (const g of [...shortened.values(), ...styledHair.values()]) geometries.add(g);
      for (const g of geometries) g.dispose();
      for (const m of materials) m.dispose();
      for (const url of textureUrls) releaseTexture(url);
    },
  };
}
