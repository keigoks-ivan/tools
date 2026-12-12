import * as THREE from '../../game/lib/three.module.js';

// Each ship is three batches: plated hull, illuminated surfaces and engine bloom.
// Share the meshes' resources across the formation, including the procedural plating.
const prototypes = new Map();
const steel = 0x8a96a3, ash = 0x596675, dark = 0x303c4b, seam = 0x151d28;
const enamel = 0xd1d7de, ember = 0xff4017, ice = 0x76cfff;

function randomStream() {
  let seed = 74;
  return () => ((seed = Math.imul(seed, 1664525) + 1013904223 >>> 0) / 4294967296);
}

function panelMap() {
  const rand = randomStream(), size = 512;
  const pixels = new Uint8Array(size * size * 4).fill(255);
  function fill(x, y, w, h, shade) {
    for (let j = y; j < y + h; ++j) {
      let i = 4 * (j * size + x);
      for (let k = 0; k < w; ++k, i += 4) {
        pixels[i] = pixels[i + 1] = pixels[i + 2] = shade;
      }
    }
  }
  for (let y = 0; y < size;) {
    const h = Math.min(size - y, 12 + 4 * Math.floor(rand() * 8));
    for (let x = 0; x < size;) {
      const w = Math.min(size - x, 16 + 4 * Math.floor(rand() * 16));
      const tone = 136 + rand() * 92;
      fill(x, y, w, h, 40);
      fill(x + 1, y + 1, w - 1, h - 1, tone);
      fill(x + 1, y + 1, w - 1, 1, 249);
      if (w > 12 && h > 12) {
        if (rand() < .22) {
          fill(x + 4, y + 4, w - 8, h - 8, 28);
          for (let i = 6; i < w - 5; i += 4) fill(x + i, y + 5, 2, h - 10, tone - 28);
        } else {
          fill(x + 3, y + 4, w - 7, 1, tone - 55);
          for (let i = 0; i < 4; i++) {
            fill(x + 3 + Math.floor(rand() * (w - 9)), y + 6 + Math.floor(rand() * (h - 10)), 4, 2, 72 + rand() * 178);
          }
        }
      }
      x += w;
    }
    y += h;
  }
  const map = new THREE.DataTexture(pixels, size, size);
  map.generateMipmaps = true;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.minFilter = THREE.LinearMipmapLinearFilter;
  map.magFilter = THREE.LinearFilter;
  map.anisotropy = 4;
  map.needsUpdate = true;
  return map;
}

let plateMaterial;
const litMaterial = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
const haloMaterial = new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false,
  vertexShader: `
    attribute vec3 color;
    attribute float radius;
    varying vec3 lightColor;
    varying vec2 offset;
    void main(){
      vec4 p = modelViewMatrix * vec4(position, 1.);
      vec3 dir = normalize(modelViewMatrix[2].xyz);
      float facing = dot(dir, normalize(-p.xyz)) * sign(radius);
      p.xy += uv * abs(radius) * length(modelViewMatrix[0].xyz);
      gl_Position = projectionMatrix * p;
      offset = uv;
      lightColor = color * smoothstep(-.12, .46, facing);
    }`,
  fragmentShader: `
    varying vec2 offset;
    varying vec3 lightColor;
    void main(){
      float d = length(offset);
      float glow = pow(max(0., 1. - d), 3.);
      float streak = exp(-abs(offset.y)*60.) * pow(max(0.,1.-abs(offset.x)),2.);
      gl_FragColor = vec4(lightColor, glow * .90 + .24 * streak);
      #include <colorspace_fragment>
    }`
});

function batch(scale) {
  const pos = [], rgb = [], uv = [], idx = [], radii = [];
  const color = new THREE.Color();
  // Coordinates follow the hull seam on longitudinal faces. End caps use XY.
  function face(points, paint, end = false, radius = 0) {
    const start = pos.length / 3;
    color.setHex(paint);
    for (let i = 0; i < points.length; ++i) {
      const [x, y, z] = points[i];
      pos.push(x, y, z);
      rgb.push(color.r, color.g, color.b);
      if (radius) {
        radii.push(radius);
        uv.push(i === 0 || i === 3 ? -1 : 1, i < 2 ? -1 : 1);
      } else {
        uv.push((end ? x : z) / scale, (end ? y : x + y) / scale);
      }
      if (i >= 2) idx.push(start, start + i - 1, start + i);
    }
  }
  function join(a, b, paint) {
    for (let i = 0; i < a.length; i++) {
      const j = (i + 1) % a.length;
      face([a[i], a[j], b[j], b[i]], paint);
    }
  }
  // A station describes z, center X/Y, width, height. Wind CCW as seen from aft.
  function loft(paint, stations, bevel = .22) {
    let prev;
    for (const [z, x, y, w, h] of stations) {
      const l = x - w/2, r = x + w/2, b = y - h/2, t = y + h/2;
      const u = w * bevel, v = h * bevel;
      const ring = (bevel ? [
        [l+u,b,z],[r-u,b,z],[r,b+v,z],[r,t-v,z],
        [r-u,t,z],[l+u,t,z],[l,t-v,z],[l,b+v,z]
      ] : [[l,b,z],[r,b,z],[r,t,z],[l,t,z]]);
      if (prev) join(prev, ring, paint);
      else face(ring.slice().reverse(), paint, true);
      prev = ring;
    }
    face(prev, paint, true);
  }
  function box(paint, x, y, z, w, h, d) {
    loft(paint, [[z-d/2,x,y,w,h],[z+d/2,x,y,w,h]], 0);
  }
  function mesh(material) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(rgb, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    if (radii.length) g.setAttribute('radius', new THREE.Float32BufferAttribute(radii, 1));
    else if (material === plateMaterial) g.computeVertexNormals();
    return new THREE.Mesh(g, material);
  }
  return { face, join, loft, box, mesh };
}

function buildShip(raider, hostile) {
  const hull = batch(raider ? 6 : 21), lit = batch(1), halo = batch(1);
  const light = hostile ? ember : ice;
  const core = hostile ? 0xffd181 : 0xfaffff;
  function glow(x, y, z, radius) {
    halo.face(Array(4).fill([x,y,z]), light, false, radius);
  }
  function drive(x, y, z, r) {
    const ring = (depth, radius) => Array.from({length: 12}, (_, i) => {
      const a = (i + .5) * Math.PI / 6;
      return [x + Math.cos(a)*radius*r, y + Math.sin(a)*radius*r, z + depth*r];
    });
    const base = ring(-1.5,1.24), collar = ring(-.42,1.13), rim = ring(-.16,1);
    hull.face(base.slice().reverse(), seam, true);
    hull.join(base, collar, dark);
    hull.join(collar, rim, steel);
    hull.join(rim, ring(-.12,.85), seam);
    lit.join(ring(-.12,.85), ring(.04,.67), light);
    lit.face(ring(.04,.67), core, true);
    glow(x,y,z+.18*r,r*4.6);
  }
  if (raider) {
    // The raider's forward-swept, hooked wings frame a single glowing visor.
    hull.loft(dark, [[-3.45,0,0,.65,.55],[-1.1,0,0,3.1,2.15],[1.4,0,.12,3,2.2],[3.3,0,0,2.1,1.7]]);
    hull.loft(ash, [[-3.6,0,.34,.19,.16],[-.6,0,1,1.9,.7],[2.7,0,.77,1.3,.56]]);
    hull.loft(seam, [[-2.56,0,.61,1,.18],[-.76,0,1.27,1.26,.52],[.58,0,1.24,1.5,.14]]);
    lit.loft(ember, [[-2.82,0,.61,.88,.17],[-1.71,0,1.05,1.35,.18]], 0);
    glow(0,.75,-2.81,-3.6);
    drive(0,0,4.33,.94);
    for (const s of [-1,1]) {
      hull.loft(ash, [[-1.7,s*4.65,-.36,.52,.46],[-.2,s*3.28,-.04,4.7,1.26],[1.65,s*2.56,.22,3.96,1.22],[2.9,s*1.46,.46,.9,.48]]);
      hull.loft(dark, [[-4.5,s*5.69,-1,.24,.25],[-1,s*4.59,-.38,2.66,1.4],[1.18,s*4.41,0,2.15,1.42],[2.15,s*3.92,.4,1.1,.68]]);
      hull.loft(enamel, [[-4.36,s*5.65,-.86,.29,.19],[-1,s*4.72,.21,1.87,.59],[1.3,s*4.56,.62,1.14,.38]]);
      hull.loft(0xa92d26, [[-1.8,s*4.94,.16,1.16,.24],[.16,s*4.77,.72,.86,.33],[1.6,s*4.64,.79,.14,.13]]);
      hull.loft(seam, [[-.6,s*3.46,.21,.33,.34],[1.8,s*2.68,.77,.59,1.28],[3.35,s*2.01,1.66,.22,.55]]);
      lit.loft(ember, [[-4.52,s*5.63,-1.04,.27,.29],[-1.4,s*3.75,-.47,.3,.84],[-.96,s*3.32,-.29,.29,.54]], 0);
      lit.loft(ember, [[.29,s*5.68,-.19,.16,.3],[2,s*4.69,.12,.23,.32]], 0);
      glow(s*4.66,-.7,-3.1,-3.9);
      drive(s*3.9,.19,2.89,.64);
    }
  } else {
    const rand = randomStream();
    const armor = hostile ? 0x625e67 : steel;
    const stripe = hostile ? 0xca3929 : 0xcb7d32;
    // Deep keel, staggered bows and long segmented dorsal flight deck.
    hull.loft(dark, [[-48,0,-.3,3.2,1.7],[-33,0,-.6,8,4.1],[-10,0,-.7,13,6.5],[16,0,-.8,16,7.4],[37,0,-.3,16,8.2],[46,0,0,13,7.9]]);
    hull.loft(ash, [[-36,0,-1.4,2,.7],[-11,0,-3.65,5,1.6],[10,0,-5,4,2.3],[32,0,-4.4,6,2.53],[44,0,-3.4,4,.9]]);
    hull.loft(armor, [[-46,0,.6,2,.65],[-27,0,1.5,6.5,1.58],[-6,0,2.14,9.4,2.66],[11,0,2.65,10.6,2.2],[29,0,3.32,12,2],[43,0,3.26,10,1.85]]);
    hull.loft(seam, [[-31,0,2.15,1.4,.32],[-6,0,3.32,2.7,.54],[15,0,3.74,2.5,.6]]);
    for (let i = 0; i < 17; ++i) {
      const z = -24 + 2*i;
      hull.box(ash,0,Math.min(4, 3.56 + (z+6)*.043),z,1.48,.22,1.54);
    }
    for (const s of [-1,1]) {
      hull.loft(armor, [[-50,s*1.45,.14,1.07,1.23],[-40,s*2.44,.2,3.5,2.6],[-14,s*4.78,0,4.92,4.51],[-5,s*5.3,0,5,5.1]]);
      hull.loft(ash, [[-32,s*4.21,-.2,.84,1.68],[-13,s*6,-.2,4.5,3.89],[8,s*7.1,0,4.7,6.25],[26,s*7.3,0,5,6.5],[43,s*7.6,0,4.8,6.12]]);
      hull.loft(seam, [[-28,s*5.6,.19,.25,.68],[-13,s*8.26,.12,.42,1.13],[3,s*9.27,0,.31,.95]],0);
      lit.loft(light, [[-49.76,s*1.97,.17,.25,.24],[-40,s*4.21,.15,.16,.21],[-30,s*4.99,.16,.15,.14]],0);
      lit.box(core,s*1.42,.19,-50.026,.66,.27,.09);
      glow(s*1.42,.19,-50.11,-2.4);
      // Outriggers with an open recess between hangar roof and landing lip.
      hull.loft(armor, [[-10,s*7.15,1,.7,.74],[6,s*9.5,2,4.96,2.29],[22,s*9.5,2,4.96,2.29],[31,s*9.12,1.75,3.1,2.11]]);
      hull.loft(armor, [[-8,s*7.26,-1,.9,.66],[6,s*9.5,-1.8,5,1.67],[22,s*9.5,-1.8,5,1.67],[29,s*9.42,-1.62,3.4,1.62]]);
      hull.box(0x060b13,s*9.91,0,14,.66,2.73,16.66);
      hull.box(dark,s*10.9,-1,14,3.56,.28,17);
      lit.box(light,s*12.69,-.97,14,.066,.12,17);
      lit.box(core,s*10.27,.77,14,.12,.16,16.2);
      for (let i = 0; i < 5; i++) {
        hull.box(steel,s*11.03,-.02,6+i*4,1.89,2.24,.36);
        lit.box(0xffb75e,s*11.99,.43,6+i*4,.05,.28,.21);
      }
      for (let i = 0; i < 9; ++i) {
        hull.box(i === 1 ? stripe : ash,s*9.65,3.14,6.2+i*1.92,2.66,.16,1.58);
      }
      // Stepped engine nacelles with exposed radiator vanes and service trunks.
      hull.loft(dark, [[19,s*8.5,.14,2.4,4.96],[28,s*9,0,7.76,7],[40,s*9,0,7.67,7.69],[46,s*8.5,0,6.16,6.37]]);
      hull.loft(armor, [[23,s*9.9,1.62,2.8,2.34],[29,s*9.46,2.01,6.4,3.34],[39,s*9.46,2.13,6.4,4],[45,s*8.88,2.24,5,2.68]]);
      for (let i = 0; i < 12; ++i) {
        hull.box(i < 2 ? stripe : ash,s*12.54,-.2,28+i*1.06,.92,2.37,.72);
        if (i % 3 === 0) lit.box(light,s*13.02,.2,28+i*1.06,.06,.6,.14);
      }
      for (let i = 0; i < 30; ++i) {
        const z = -21 + i*.76;
        if (rand() > .3) lit.box(rand() < .5 ? core : 0xffc68f,s*(z<-13 ? 8.5+(z+13)*.177 : 8.5+(z+13)*.06),.32,z,.15,.17,.2+rand()*.37);
        if (rand() > .4) lit.box(core,s*11.99,1.75,6.4 + i*.5,.06,.13,.35);
      }
      for (let i = 0; i < 62; i++) {
        const z = 6 + rand()*35;
        const outer = z > 28 && z < 40 && rand() > .42;
        const x = outer ? 8.8 + rand()*1.7 : 2.4 + rand()*1.66;
        const y = outer ? 3.9 : Math.min(4.3,3.6+(z-6)*.027);
        hull.box([steel,dark,ash,seam][i%4],s*x,y,z,.25+rand()*.96,.2+rand()*.96,.3+rand()*2.65);
      }
      drive(s*8.62,0,48.96,2.37);
      drive(s*3.13,1.84,49.84,1.96);
      drive(s*3.13,-2,49.84,1.74);
    }
    hull.loft(seam, [[44,0,0,13.8,8.1],[47.6,0,0,11.6,7.8],[48.35,0,0,10.98,7.4]], .13);
    drive(0,0,49.46,1.16);
    // Bridge island and telemetry masts.
    hull.loft(dark, [[8,0,3.31,3.76,1.58],[17,0,4.31,6,3.24],[26,0,4.52,4.96,3.52],[33,0,3.62,4,1.92]]);
    hull.loft(armor, [[13,0,5.36,2.96,1.5],[17,0,6,5.1,2],[24,0,6.1,4.65,2.4],[28,0,5.8,3.11,.8]]);
    hull.box(seam,0,6.86,17.4,5.45,.66,3.4);
    hull.box(steel,0,7.27,17.4,5.65,.31,3.76);
    for (let i = -5; i <= 5; ++i) lit.box(core,i*.45,6.87,15.67,.36,.18,.09);
    for (const s of [-1,1]) {
      lit.box(light,s*2.75,6.87,17.4,.08,.16,2.97);
      hull.box(steel,s*1.45,7.69,21,.22,2.16,.28);
      lit.box(ember,s*1.45,8.83,21,.22,.17,.28);
    }
    hull.box(ash,0,7.55,23,1.03,1.76,.94);
    hull.box(steel,0,8.34,23,2.68,.26,.74);
  }
  plateMaterial ??= new THREE.MeshPhongMaterial({
    map: panelMap(), vertexColors: true, specular: 0x505967, shininess: 32
  });
  const group = new THREE.Group();
  group.add(hull.mesh(plateMaterial), lit.mesh(litMaterial), halo.mesh(haloMaterial));
  return group;
}

function instance(type, hostile) {
  if (!prototypes.has(type)) prototypes.set(type, buildShip(type === 'raider', hostile));
  return prototypes.get(type).clone();
}

export function createCarrier(hostile = false) {
  return instance(hostile ? 'dreadnought' : 'carrier', hostile);
}

export function createRaider() {
  return instance('raider', true);
}
