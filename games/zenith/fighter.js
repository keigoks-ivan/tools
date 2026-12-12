import * as THREE from '../../game/lib/three.module.js';

// The panel map tiles in local metres. Black joints have a bright bevel on the sunward lip.
function plating() {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 1024;
  const c = canvas.getContext('2d');
  let state = 872;
  const rnd = () => (state = Math.imul(state, 1664525) + 1013904223 >>> 0) / 4294967296;
  c.fillStyle = '#e6e6e6';
  c.fillRect(0, 0, 1024, 1024);
  for (let i = 0; i < 4; i++) {
    const x = i * 256;
    const dy = Math.round(rnd() * 210);
    for (let j = -1; j < 3; j++) {
      const y = dy + j * 342;
      const v = Math.floor(216 + rnd() * 29);
      c.fillStyle = `rgb(${v},${v},${v})`;
      c.fillRect(x, y, 256, 342);
      c.fillStyle = '#737982';
      c.fillRect(x, y, 256, 2);
      c.fillRect(x, y, 2, 342);
      c.fillStyle = '#ffffff';
      c.fillRect(x + 2, y + 2, 254, 2);
      c.fillRect(x + 2, y + 2, 2, 339);
      c.fillStyle = '#85878a';
      for (let n = 0; n < 4; n++) {
        c.fillRect(x + 11, y + 13 + 104 * n, 4, 4);
        c.fillRect(x + 242, y + 13 + 104 * n, 4, 4);
      }
      c.fillStyle = '#525966';
      c.fillRect(x + 24, y + 13, 24, 4);
      c.fillRect(x + 24, y + 18, 15, 2);
      if (rnd() > .4) {
        c.strokeStyle = '#929499';
        c.lineWidth = 2;
        c.strokeRect(x + 40, y + 257, 70, 56);
        for (let n = 0; n < 4; n++) c.fillRect(x + 50, y + 266 + 10 * n, 50, 5);
      }
    }
  }
  for (let j = 0; j < 3400; j++) {
    c.fillStyle = rnd() < .5 ? '#00000009' : '#ffffff1c';
    c.fillRect(rnd() * 1024, rnd() * 1024, rnd() * 3, rnd() * 70);
  }
  const map = new THREE.CanvasTexture(canvas);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = 4;
  map.colorSpace = THREE.SRGBColorSpace;
  return map;
}

// Bake the contact shadows of the nacelles, fins and central spine into the skin.
function occlusion([x,y,z]) {
  if (z < -2.55 || z > 3.69) return 1;
  const u = Math.abs(x);
  const wingRoot = Math.max(0,1 - 1.6*Math.abs(u - 1.82) - Math.abs(y));
  const strake = Math.max(0,1 - 1.5*Math.abs(u - 1.52) - .8*Math.abs(z - 1.73) - y*.38);
  const keel = Math.max(0,1 - 2*Math.abs(u - .375) - Math.abs(y));
  return 1 - Math.min(.65, .62*wingRoot + .52*strake + .64*keel);
}

// Assemble fixed parts into a single draw per finish. Project UVs along the dominant face axis.
function surface(ship, material) {
  const p = [], colors = [], uv = [];
  const color = new THREE.Color();
  const n = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3();
  function face(tint, pts) {
    n.fromArray(pts[0]);
    a.fromArray(pts[1]).sub(n);
    b.fromArray(pts[2]).sub(n);
    n.crossVectors(a, b);
    const axis = Math.abs(n.x) > Math.abs(n.y) ? 0 : 1;
    const end = Math.abs(n.z) > Math.abs(n.getComponent(axis));
    color.setHex(tint);
    for (let i = 2; i < pts.length; i++) {
      for (const pt of [pts[0], pts[i - 1], pts[i]]) {
        p.push(...pt);
        const ao = material.map ? occlusion(pt) : 1;
        colors.push(color.r*ao, color.g*ao, color.b*ao);
        uv.push((end || axis === 1 ? pt[0] : pt[1]) * .3, (end ? pt[1] : pt[2]) * .3);
      }
    }
  }
  function finish() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.computeVertexNormals();
    if(material.isMeshPhongMaterial) {
      // A cool orbital reflection at grazing angles on glass and worn alloy.
      material.onBeforeCompile = shader => {
        shader.uniforms.fresnelStrength = { value: material.map ? .16 : .54 };
        shader.fragmentShader = 'uniform float fresnelStrength;\n' + shader.fragmentShader.replace(
          '#include <opaque_fragment>',
          `float edge = 1. - clamp(dot(normal,normalize(vViewPosition)),0.,1.);
          vec3 bounce = vec3(.38,.64,1.) + vec3(.88,.51,.17)*max(0.,normal.y);
          outgoingLight += fresnelStrength * bounce * pow(edge,3.);
          #include <opaque_fragment>`
        );
      };
    }
    ship.add(new THREE.Mesh(g, material));
  }
  return { face, finish };
}

const pearl = 0xe5e6de, silver = 0xb1bdcb, alloy = 0x7d8999, iron = 0x4d5970;
const navy = 0x242f44, carbon = 0x111722, orange = 0xfc6323, ice = 0x94ecff;

export function createFighter() {
  const ship = new THREE.Group();
  ship.name = 'Interceptor 07';
  const opts = { vertexColors: true, side: THREE.DoubleSide };
  const skinMap = plating();
  const hull = surface(ship, new THREE.MeshPhongMaterial({
    ...opts, map: skinMap, bumpMap: skinMap, bumpScale: .005, specular: 0x42454b, shininess: 55
  }));
  const light = surface(ship, new THREE.MeshBasicMaterial(opts));
  const glass = surface(ship, new THREE.MeshPhongMaterial({
    ...opts, specular: 0xffefc0, shininess: 95, emissive: 0x201203
  }));
  const face = hull.face;
  // Cross sections are [station, centre height, half beam, half depth].
  function loft(x, sections, profile, bands, target = hull) {
    const rings = sections.map(([z, y, w, h]) => profile.map(([u, v]) => [x + u*w, y + v*h, z]));
    rings.slice(1).forEach((next, j) => {
      const prev = rings[j];
      const tints = bands[j];
      for (let i = 0; i < prev.length; i++) {
        const k = (i + 1) % prev.length;
        target.face(tints[i] ?? tints, [prev[i], prev[k], next[k], next[i]]);
      }
    });
    target.face(carbon, rings[0]);
    target.face(iron, rings.at(-1));
  }

  const chine = [[-.54,1],[.54,1],[1,.24],[1,-.22],[.54,-1],[-.54,-1],[-1,-.22],[-1,.24]];
  const skin = [pearl, silver, navy, iron, alloy, iron, navy, silver];
  loft(0, [
    [-5.72,-.13,.075,.08],[-5.01,-.1,.28,.18],[-4.92,-.09,.31,.19],
    [-3.5,0,.6,.34],[-1.92,.03,.94,.51],[.2,0,1.18,.64],
    [1.44,-.01,.85,.61],[2.74,-.04,.58,.47],[3.29,-.06,.33,.27]
  ], chine, [navy, orange, skin, [navy,pearl,navy,alloy,iron,alloy,navy,pearl],
    skin, skin, [iron,silver,carbon,iron,navy,iron,carbon,silver], navy]);

  const canopy = [[-.34,1],[.34,1],[.81,.72],[1,.25],[.91,-.25],[-.91,-.25],[-1,.25],[-.81,.72]];
  const gold = [0xffd67d,0xac6f2c,0x573720,0x112236,navy,0x112236,0x573720,0xac6f2c];
  loft(0, [[-3.77,.22,.19,.09],[-2.27,.44,.54,.55],[-2.18,.45,.55,.57],
    [-1.31,.51,.55,.6],[-1.22,.51,.55,.6],[-.61,.55,.47,.48]], canopy,
    [gold,carbon,gold,carbon,gold], glass);
  loft(0, [[-.68,.53,.49,.52],[-.51,.54,.5,.53],[.46,.53,.4,.35],[1.65,.46,.27,.16]],
    chine, [carbon,skin,skin]);

  // Aft central heat exchanger, flanked by the two drives.
  const spine = (x, z, lift) => [x, .601 - .1*(z - 1.65) + lift, z];
  face(carbon, [spine(-.25,1.66,.01),spine(.25,1.66,.01),spine(.22,2.68,.01),spine(-.22,2.68,.01)]);
  for (let i = 0; i < 7; i++) {
    const z = 1.7 + i*.135;
    face(alloy, [spine(-.21,z,.015),spine(.21,z,.015),spine(.21,z+.07,.05),spine(-.21,z+.07,.05)]);
  }

  // Two recessed aft lights and the central inspection hatch, on the rear bulkhead.
  const cap = (w, y, h, z) => [[-w,y-h,z],[w,y-h,z],[w,y+h,z],[-w,y+h,z]];
  face(carbon,cap(.212,-.065,.145,3.305));
  face(alloy,cap(.164,-.11,.07,3.318));
  face(navy,cap(.156,-.117,.049,3.326));
  light.face(ice,cap(.15,.022,.021,3.318));
  for (const s of [-1,1]) {
    const wing = ([x,z], height) => [s*x, .09 - .07*x + height, z];
    function plate(tint, lift, pts, depth = 0, joint = navy) {
      const top = pts.map(p => wing(p,lift));
      face(tint, top);
      if (depth <= 0) return;
      const bottom = pts.map(p => wing(p,lift-depth));
      face(iron,bottom);
      top.forEach((p,i) => {
        const k = (i+1) % top.length;
        face(joint,[p,top[k],bottom[k],bottom[i]]);
      });
    }
    // Cranked delta planform. Hull, thermal breaks and removable outer panels.
    plate(navy,.053,[[.42,-3.7],[2.2,-.6],[2.25,2.55],[.51,2.4]],.25);
    plate(silver,.08,[[.56,-3.38],[2.12,-.57],[.92,-.39]],.06);
    plate(carbon,.062,[[1.38,-1.46],[4.94,2.5],[4.94,3.5],[1.38,2.48]],.2,iron);
    plate(alloy,.089,[[1.48,-1.28],[4.95,2.54],[4.95,2.7],[1.48,-1.01]],.07);
    plate(pearl,.09,[[1.69,-.72],[4.85,2.79],[4.85,3.21],[1.7,1.98]],.06);
    plate(silver,.1,[[2.25,.04],[3.38,1.3],[2.88,1.94],[2.24,1.66]],.04);
    plate(orange,.11,[[3.67,1.51],[4,1.87],[4,2.93],[3.67,2.79]]);
    plate(orange,.109,[[3.55,1.39],[3.61,1.45],[3.61,2.77],[3.55,2.75]]);
    plate(navy,.11,[[1.92,-.35],[2.3,.13],[2.3,2.24],[1.92,2.08]]);
    plate(silver,.102,[[2.01,2.16],[3.19,2.62],[3.08,2.94],[1.98,2.6]],.08);
    plate(iron,.095,[[3.25,2.66],[4.76,3.25],[4.72,3.58],[3.16,3.1]],.09);
    plate(silver,.089,[[1.74,2.38],[2.82,2.85],[2.57,3.32],[1.71,3.1]],.12);
    for (let i = 0; i < 5; i++) {
      const z = .54 + .165*i;
      plate(alloy,.15,[[2.04,z],[2.24,z+.18],[2.24,z+.24],[2.04,z+.06]],.04);
    }

    // Wing-tip sensor rail with a luminous rear edge.
    loft(s*4.9, [[1.31,-.23,.017,.025],[2.37,-.24,.095,.095],[2.57,-.25,.155,.16],
      [3.35,-.26,.164,.18],[3.8,-.26,.095,.11]], chine, [iron,orange,pearl,navy]);
    light.face(ice, [[s*4.82,-.21,3.81],[s*4.98,-.21,3.81],[s*4.98,-.28,3.81],[s*4.82,-.28,3.81]]);
    light.face(ice, [[s*4.96,-.13,3.31],[s*5.045,-.18,3.31],[s*5.045,-.18,2.74],[s*4.96,-.13,2.74]]);

    // Recessed edge lamps and the outer slat hinges.
    for (let i = 0; i < 3; i++) {
      const u = 3.32 + i*.45, z = 3.08 + (u - 3.16)*.33;
      const hinge = [[u,z-.23],[u+.125,z-.188],[u+.125,z+.042],[u,z]];
      plate(navy,.115,hinge,.062,carbon);
      plate(alloy,.125,[[u+.024,z-.2],[u+.098,z-.176],[u+.098,z],[u+.024,z-.024]]);
    }
    light.face(ice, [[s*3.58,-.102,3.25],[s*4.39,-.161,3.50],[s*4.39,-.19,3.50],[s*3.58,-.131,3.25]]);

    // Engine nacelle with a layered, segmented nozzle.
    const x = s * 1.1;
    const shell = [pearl,silver,iron,navy,alloy,navy,iron,silver];
    loft(x, [[-2.52,0,.19,.14],[-1.88,.01,.42,.35],[-1.39,.03,.56,.48],
      [-1.32,.03,.58,.49],[.06,.02,.82,.71],[.4,.02,.84,.75],[.49,.02,.84,.75],
      [1.65,0,.86,.8],[1.7,0,.86,.8],[2.56,0,.8,.76],[2.87,0,.76,.7]],
      chine, [alloy,skin,navy,shell,orange,navy,shell,iron,skin,navy]);
    face(carbon,[[x-.25,.816,1.78],[x+.25,.816,1.78],[x+.25,.785,2.48],[x-.25,.785,2.48]]);
    for (let i = 0; i < 5; i++) {
      const z = 1.82 + i*.126, h = .836 - i*.006;
      face(iron,[[x-.224,h,z],[x+.224,h,z],[x+.224,h+.026,z+.075],[x-.224,h+.026,z+.075]]);
    }
    face(navy,[[x-.095,.783,.54],[x+.095,.783,.54],[x+.095,.813,1.53],[x-.095,.813,1.53]]);
    face(orange,[[x-.07,.794,.6],[x+.07,.794,.6],[x+.07,.814,1.05],[x-.07,.814,1.05]]);
    const radial = (i, r, z) => {
      const theta = i * Math.PI / 16;
      return [x + r*Math.sin(theta), r*Math.cos(theta), z];
    };
    function band(surface, tint, r, z, r2, z2, sector = false) {
      for (let i = 0; i < 32; i++) {
        const j = i + (sector ? .85 : 1);
        surface.face(tint,[radial(i,r,z),radial(j,r,z),radial(j,r2,z2),radial(i,r2,z2)]);
      }
    }
    band(hull,carbon,.725,2.76,.61,3.78);
    band(hull,iron,.78,2.8,.78,3.06);
    band(hull,silver,.784,2.82,.784,2.88);
    band(hull,carbon,.78,3.06,.65,3.14);
    band(light,ice,.689,3.1,.689,3.18);
    band(hull,iron,.75,3.19,.685,3.79,true);
    band(hull,alloy,.717,3.58,.694,3.76,true);
    band(hull,navy,.723,3.55,.72,3.58);
    band(hull,alloy,.755,3.19,.748,3.26,true);
    band(hull,silver,.685,3.79,.601,3.82,true);
    band(hull,navy,.61,3.82,.54,3.72);
    band(light,0x4288fc,.55,3.736,.515,3.74);
    band(light,0xddfaff,.515,3.74,.461,3.737);
    band(light,0x2d60b0,.46,3.737,.40,3.72);
    band(light,ice,.40,3.72,.35,3.73,true);
    light.face(0xffffff,Array.from({length:32}, (_,i) => radial(i,.36,3.721)));

    // Canted stabilisers, including the stencilled squadron number on the inward face.
    const fin = (y,z,d) => [s*(1.43 + y*.59 + d),y,z];
    const outline = [[.21,.12],[.58,.5],[2.05,2.49],[2.05,3.17],[.24,2.88]];
    for (const side of [-1,1]) {
      const points = (pts,h) => pts.map(([y,z]) => fin(y,z,side*h));
      face(navy,points(outline,.068));
      face(pearl,points([[.46,.46],[1.77,2.28],[1.77,2.84],[.48,2.65]],.08));
      face(orange,points([[1.8,2.25],[2.00,2.52],[2.00,3.12],[1.8,3.08]],.082));
      face(iron,points([[.47,2.69],[1.75,2.88],[1.75,3.03],[.47,2.83]],.079));
      face(orange,points([[.55,.88],[.62,.97],[.62,2.54],[.55,2.54]],.084));
      face(navy,points([[.69,1.23],[.77,1.34],[.77,2.5],[.69,2.5]],.084));
      for (let j = 0; j < 4; j++) {
        const z = 1.78 + j*.12;
        face(silver,points([[.27,z],[.42,z+.07],[.42,z+.13],[.27,z+.06]],.081));
      }
    }
    const badge = (pts, tint) => face(tint, pts.map(([y,z]) => fin(y,z,.093)));
    badge([[1.46,2.13],[1.22,2.26],[.91,2.64],[1.41,2.36]], navy);
    badge([[1.46,2.13],[1.22,2.26],[.92,2.29],[1.2,2.12]], orange);
    const number = (pts) => face(navy,pts.map(([u,v]) => fin(1.39 - v*.435,2.255 + s*(u-.835)*.43,-.095)));
    number([[.02,0],[.71,0],[.71,1],[.02,1]]);
    face(pearl,[[.21,.18],[.52,.18],[.52,.82],[.21,.82]].map(([u,v]) => fin(1.39-v*.435,2.255+s*(u-.835)*.43,-.108)));
    number([[.85,0],[1.58,0],[1.58,.19],[.85,.19]]);
    number([[1.35,.18],[1.58,.18],[1.19,1],[.94,1]]);
    for (let j = 0; j < outline.length; j++) {
      const [y,z] = outline[j], [y2,z2] = outline[(j+1)%outline.length];
      face(j === 1 ? silver : iron,[fin(y,z,-.068),fin(y,z,.068),fin(y2,z2,.068),fin(y2,z2,-.068)]);
    }
  }
  hull.finish();
  glass.finish();
  light.finish();
  addExhaust(ship);
  return ship;
}

// Billboard hot cores sit inside tapered transparent plumes. Depth testing keeps them behind the hull.
function addExhaust(ship) {
  const shared = { transparent: true, blending: THREE.AdditiveBlending, depthWrite: false };
  const data = new Uint8Array(128 * 128 * 4);
  for (let i = 0; i < data.length; i += 4) {
    const x = (i/4 % 128 - 63.5)/63.5, y = (Math.floor(i/512)-63.5)/63.5;
    const d = Math.hypot(x,y);
    data[i] = 74;
    data[i+1] = 162;
    data[i+2] = 255;
    data[i+3] = 255 * Math.pow(Math.max(0,1-d),3);
  }
  const texture = new THREE.DataTexture(data,128,128);
  texture.magFilter = texture.minFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  const halo = new THREE.SpriteMaterial({ ...shared, map: texture });
  const jet = new THREE.ShaderMaterial({
    ...shared, uniforms: { power: { value: 0 } },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.);
      }`,
    fragmentShader: `
      varying vec2 vUv;
      uniform float power;
      void main() {
        float falloff = pow(1.-vUv.y,2.4);
        float cells = .75+.25*cos(vUv.y*36.);
        vec3 color = mix(vec3(.12,.43,1.),vec3(.73,.94,1.),falloff);
        gl_FragColor = vec4(color,falloff*cells*(.64+.32*power));
      }`
  });
  const cone = new THREE.CylinderGeometry(.08,.47,1,32,1,true);
  cone.translate(0,.5,0);
  cone.rotateX(Math.PI/2);
  const engines = [-1,1].map(s => {
    const glow = new THREE.Sprite(halo);
    glow.position.set(s*1.1,0,3.97);
    const plume = new THREE.Mesh(cone,jet);
    plume.position.set(s*1.1,0,3.82);
    ship.add(glow,plume);
    return { glow, plume };
  });
  ship.userData.update = (time, boost = 0) => {
    jet.uniforms.power.value = boost;
    engines.forEach(({glow,plume},i) => {
      const wave = .055*Math.sin(time*52+i) + .04*Math.cos(time*39+i);
      glow.scale.setScalar(3.85 + 1.05*boost + wave);
      plume.scale.z = (1.48 + 3.25*boost)*(1 + wave);
    });
  };
  ship.userData.update(0);
}
