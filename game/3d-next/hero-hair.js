import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// Rounded, tapered locks follow the head; a small shader sway moves loose tips.
export function createHairKit(T, source, id, strandTexture = null) {
  const colors = { violet: [0x251333, 0x48225e, 0x65307a], azure: [0x1d2442, 0x374875, 0x586795], amber: [0x411e1b, 0x66301b, 0x8b4123], jade: [0x102421, 0x183e35, 0x2d5346] }[id];
  const sheen = new T.Color({ violet: 0xc47fff, azure: 0x9ed8ff, amber: 0xffa740, jade: 0x81edbc }[id]);
  const clock = { value: 0 }, speed = { value: 0 };
  const materials = colors.map(color => {
    const m = new T.MeshPhysicalMaterial({ color, map: strandTexture, alphaTest: strandTexture ? 0.28 : 0, side: T.DoubleSide, roughness: 0.65, metalness: 0, specularIntensity: 0.42, sheen: 0.13, sheenColor: sheen, sheenRoughness: 0.5, anisotropy: 0.25, envMapIntensity: 0.28 });
    m.onBeforeCompile = shader => {
      shader.uniforms.uHairTime = clock;
      shader.uniforms.uHairSpeed = speed;
      shader.uniforms.uHairLight = { value: sheen };
      shader.vertexShader = 'uniform float uHairTime, uHairSpeed;\nvarying vec2 hairUv;\n' + shader.vertexShader;
      shader.vertexShader = shader.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
        hairUv = uv;
        float fall = smoothstep(0.0,0.58,1.61-position.y) * smoothstep(0.16,0.22,-position.z);
        float phase = uHairTime * 2.1 - fall*3.5 + position.x*7.0;
        float sway = 0.044*sin(phase) + 0.011*sin(phase*2.2 + position.z*25.0);
        float loose = smoothstep(0.092,0.108,abs(position.x)) * smoothstep(0.04,0.15,1.59-position.y);
        transformed.x += sway*fall*(1.0 + 0.6*uHairSpeed);
        transformed.x += loose*(0.004*sin(phase) + 0.012*uHairSpeed*sign(position.x));
        transformed.z += (cos(uHairTime*1.7 - fall*2.0)*0.018 - uHairSpeed*0.255)*fall;
        transformed.y += uHairSpeed*(0.125+0.018*sin(phase))*fall*fall;
      `);
      shader.fragmentShader = 'uniform vec3 uHairLight; varying vec2 hairUv;\n' + shader.fragmentShader;
      shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>', '#ifdef USE_MAP\nvec4 hairSample = texture2D(map,vMapUv);\nfloat hairValue = dot(hairSample.rgb,vec3(0.299,0.587,0.114));\ndiffuseColor *= vec4(vec3(0.36+0.64*sqrt(hairValue)),max(hairSample.a, smoothstep(.0,.09,hairUv.y)*smoothstep(.0,.12,min(hairUv.x,1.-hairUv.x))));\n#endif');
      shader.fragmentShader = shader.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\nfloat strand = 0.89 + 0.083 * sin(hairUv.x * 67.0 + sin(hairUv.y * 9.0)) + 0.065 * sin(hairUv.x * 142.0 + hairUv.y * 5.0);\ndiffuseColor.rgb *= strand * (0.86 + 0.14 * sin(hairUv.y * 3.14159));');
      shader.fragmentShader = shader.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        float rim = 1.0-abs(dot(normal, normalize(vViewPosition)));
        float shine = hairUv.y - 0.64 + sin(hairUv.x * 3.14159) * 0.032 + 0.18 * normal.y;
        float echo = shine + 0.103;
        float gloss = exp(-shine*shine*126.0) + 0.36*exp(-echo*echo*820.0);
        totalEmissiveRadiance += uHairLight * (0.12*rim*rim*rim + 0.068*gloss*strand);
        diffuseColor.rgb *= 0.68 + 0.45*smoothstep(0.0,0.57,hairUv.y);
      `);
    };
    m.customProgramCacheKey = () => 'atelier-hair-strands-v3';
    return m;
  });
  const geometries = [[], [], []], center = new T.Vector3(0, 1.595, -0.025);
  const headIndex = source.skeleton.bones.findIndex(b => b.name === 'J_Bip_C_Head');
  source.updateMatrixWorld(true);
  function skin(g) {
    const position = g.attributes.position, indices = [], weights = [];
    for (let i = 0; i < position.count; i++) {
      indices.push(headIndex, 0, 0, 0); weights.push(1, 0, 0, 0);
    }
    g.setAttribute('skinIndex', new T.Uint16BufferAttribute(indices, 4)); g.setAttribute('skinWeight', new T.Float32BufferAttribute(weights, 4));
    return g;
  }
  function lock(points, width, shade, rows = 16) {
    const curve = new T.CatmullRomCurve3(points.map(p => new T.Vector3(...p))), sides = width < 0.005 ? 2 : 4;
    const positions = [], uvs = [], indices = [];
    for (let r = 0; r <= rows; r++) {
      const t = r / rows, p = curve.getPoint(t), tangent = curve.getTangent(t).normalize();
      const normal = p.clone().sub(center).normalize(); normal.addScaledVector(tangent, -normal.dot(tangent)).normalize();
      if (normal.lengthSq() < 0.1) normal.set(0, 0, 1);
      const side = new T.Vector3().crossVectors(tangent, normal).normalize();
      const radius = width * (0.84 + 0.16 * Math.sin(t * Math.PI)) * Math.max(0.025, Math.pow(1-t,0.52));
      for (let s = 0; s <= sides; s++) {
        const angle = s / sides * Math.PI;
        const v = p.clone().addScaledVector(side, Math.cos(angle) * radius).addScaledVector(normal, Math.sin(angle) * radius * 0.33);
        positions.push(...v.toArray()); uvs.push(s / sides, 1 - t);
        if (r < rows && s < sides) { const n = r * (sides + 1) + s; indices.push(n, n + sides + 1, n + 1, n + 1, n + sides + 1, n + sides + 2); }
      }
    }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(positions, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uvs, 2)); g.setIndex(indices); g.computeVertexNormals(); geometries[shade].push(skin(g));
  }
  const scalp = new T.SphereGeometry(1, 40, 28); scalp.scale(0.108, 0.133, 0.092); scalp.translate(0, 1.591, -0.025);
  const scalpIds = [], scalpPos = scalp.attributes.position;
  for (let i = 0; i < scalp.index.count; i += 3) {
    const ids = [scalp.index.getX(i), scalp.index.getX(i + 1), scalp.index.getX(i + 2)];
    const y = ids.reduce((v, index) => v + scalpPos.getY(index), 0) / 3;
    const z = ids.reduce((v, index) => v + scalpPos.getZ(index), 0) / 3;
    if (y > (z > 0.005 ? 1.645 : 1.485)) scalpIds.push(...ids);
  }
  scalp.setIndex(scalpIds);
  const foundation = skin(scalp);
  // Make the roots meet at a part, sweep over the skull and tuck the ends
  // into the nape. The front sections curve around the temples in depth.
  const part = { violet: -.048, amber: .033, jade: -.006, azure: .046 }[id];
  for (let i = 0; i < 46; i++) {
    const a = .81 + 4.66*i/45, x = Math.sin(a), z = Math.cos(a);
    const height = Math.sin(i * 1.93)*.004, back = Math.min(0,z);
    lock([[part*.34 + x*.022,1.719+height,-.031+z*.02],
      [x*.084,1.699+height,-.025+z*.075],
      [x*.112,1.625,-.021+z*.116],
      [x*.112,1.552,-.022+z*.114],
      [x*.071,1.485+height,-.05+back*.061]], .016+height*.6, i%3);
  }
  for (const side of [-1,1]) {
    const count = Math.round(14 - side*part*96);
    for (let i = 0; i < count; i++) {
      const t = i/(count-1), split = Math.sin(i*2.1), curl = Math.sin(i*1.65);
      const x = part*(1-t) + side*.101*t;
      const fringe = id === 'amber' ? 1.582+.013*split : id === 'azure' ? 1.615-.018*t : id === 'jade' ? 1.607-.035*t : 1.562+.035*t;
      const end = fringe + curl*.007 - .040*t**8;
      const sweep = id === 'amber' ? .007 : id === 'jade' ? .024 : .014;
      const tip = x + side*sweep*(1-t);
      lock([[part*.52 + .23*x,1.707,-.042],
        [part*.62 + .48*x,1.731-.022*t*t+.003*split,.011],
        [part*.35 + .75*x,1.699-.018*t,.071-.038*t*t+.004*curl],
        [x,1.651-.021*t,.091-.039*t*t+.004*split],
        [tip,end,.089-.045*t*t+.006*curl]], .016+.003*split, i%3, 24);
    }
    for (let i = 0; i < 6; i++) {
      const layer = i/5;
      const length = { violet: .135, azure: .066, jade: .156, amber: .079 }[id];
      lock([[side*.066,1.696,.024], [side*(.095+layer*.013),1.627,.063-.025*layer],
        [side*(.097+layer*.016),1.549,.051-.036*layer],
        [side*(.093+layer*.022),1.544-length*.65,.056-.041*layer],
        [side*(.103+layer*.015),1.544-length+.025*Math.cos(i*1.12),.044-.045*layer]], .009, i%3);
    }
    // Fine flyaways break up the side locks' silhouette.
    for (let i = 0; i < 4; i++) {
      const h = .011*i;
      lock([[side*.072,1.69,.025], [side*(.105+h*.25),1.638,.048],
        [side*(.104+h*.38),1.546,.031-h], [side*.094,1.471-h,.056-h]], .0022, 2);
    }
  }
  if (id === 'azure') {
    // Coiled bun is made from winding locks with a visible part, not a sphere.
    for (let i = 0; i < 15; i++) {
      const a = i / 15 * Math.PI * 2;
      lock([[0, 1.68, -0.095], [Math.cos(a) * 0.05, 1.702 + Math.sin(a) * 0.025, -0.132], [Math.cos(a + 1.5) * 0.053, 1.687 + Math.sin(a + 1.5) * 0.034, -0.174], [Math.cos(a + 3) * 0.026, 1.659, -0.12]], 0.024, i % 3);
    }
  } else {
    const length = id === 'violet' ? 0.67 : id === 'jade' ? 0.5 : 0.35;
    for (let i = 0; i < 36; i++) {
      const a = i / 36 * Math.PI * 2, x = Math.cos(a) * 0.055, z = Math.sin(a) * 0.035;
      const bias = id === 'jade' ? .118 : 0;
      const bend = Math.sin(i * 1.35), spread = 0.01 + bend * 0.061;
      const curl = Math.cos(i*0.83);
      lock([[x * 0.5, 1.654, -0.075 + z], [x+bias*.4, 1.715 + 0.012 * bend, -0.19 + z],
        [x * 1.2 + bias + curl*0.009, 1.55, -0.259 + z], [x * 1.25 + bias + spread * 0.5, 1.673 - length * 0.63, -0.3 + z + curl*0.02],
        [x * 0.83 + bias + spread, 1.69 - length - bend * 0.07, -0.262 + z - curl*0.044]], 0.022, i % 3, 20);
    }
  }
  const group = new T.Group(); group.name = `${id}_atelier_hair`;
  // Keep the roots attached while the tail lifts into the slipstream, then
  // settles gradually after a dash. Ignore teleports and character changes.
  const here = new T.Vector3(), previous = new T.Vector3(), scale = new T.Vector3();
  group.userData.updateHair = (seconds, root) => {
    const dt = seconds - clock.value;
    clock.value = seconds;
    if (!root || id === 'azure') return;
    root.getWorldPosition(here);
    const distance = here.distanceTo(previous) / (root.getWorldScale(scale).y || 1);
    if (dt <= 0 || dt > 0.4 || distance > 2) speed.value = 0;
    else speed.value += (Math.min(1, distance / (dt * 6)) - speed.value) * (1 - Math.exp(-dt * 9));
    previous.copy(here);
  };
  for (let i = 0; i < 3; i++) {
    const geometry = mergeGeometries(geometries[i]);
    const mesh = new T.SkinnedMesh(geometry, materials[i]); mesh.name = `${id}_hair_locks_${i}`;
    mesh.applyMatrix4(source.matrix); mesh.bind(source.skeleton, source.bindMatrix.clone()); mesh.frustumCulled = false; group.add(mesh);
    geometries[i].forEach(g => g.dispose());
  }
  const base = new T.SkinnedMesh(foundation, new T.MeshStandardMaterial({ color: colors[0], roughness: 0.91 }));
  base.name = `${id}_hair_foundation`; base.applyMatrix4(source.matrix); base.bind(source.skeleton, source.bindMatrix.clone()); base.frustumCulled = false; group.add(base);
  return group;
}

export function createHeroEnvironment(T, renderer) {
  const studio = new T.Scene(); studio.background = new T.Color(0x30313b);
  const panels = [[0, 5, 0, 4, 1, 5], [-4, 1, 1, 1, 4, 2], [4, 2, -1, 1, 3, 2], [0, 1, -5, 5, 3, 1], [-2, 2.5, 4, 1.5, 4, 0.3], [2, 1.2, 5, 0.7, 2, 0.3]];
  for (const [x, y, z, sx, sy, sz] of panels) {
    const mesh = new T.Mesh(new T.BoxGeometry(sx, sy, sz), new T.MeshBasicMaterial({ color: 0xd5dde3 })); mesh.position.set(x, y, z); studio.add(mesh);
  }
  const pmrem = new T.PMREMGenerator(renderer), target = pmrem.fromScene(studio, 0.02);
  pmrem.dispose(); studio.traverse(o => { if (o.isMesh) { o.geometry.dispose(); o.material.dispose(); } });
  return target;
}
