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
    varying vec2 offset, trail;
    void main(){
      vec4 p = modelViewMatrix * vec4(position, 1.);
      vec3 dir = normalize(modelViewMatrix[2].xyz);
      float facing = dot(dir, normalize(-p.xyz)) * sign(radius);
      // Project the exhaust axis into the billboard; foreshorten it head-on.
      trail = radius > 2. ? .84*(dir.xy + dir.z * p.xy / max(1.,-p.z)) : vec2(0.);
      p.xy += uv * abs(radius) * length(modelViewMatrix[0].xyz);
      gl_Position = projectionMatrix * p;
      offset = uv;
      lightColor = color * smoothstep(-.4,.26,facing);
    }`,
  fragmentShader: `
    varying vec2 offset, trail;
    varying vec3 lightColor;
    void main(){
      float d = length(offset);
      float glow = pow(max(0., 1. - d), 3.);
      float streak = exp(-abs(offset.y)*60.) * pow(max(0.,1.-abs(offset.x)),2.);
      float t = clamp(dot(offset,trail) / max(dot(trail,trail),.0001),0.,1.);
      float plasma = exp(-26.*length(offset-t*trail)) * pow(1.-t,1.8);
      gl_FragColor = vec4(lightColor + vec3(.4)*plasma*max(lightColor.r,lightColor.b), glow*.81 + .24*streak + plasma);
      #include <colorspace_fragment>
    }`
});

// Use the same hull material for all ships. The reflected limb of the planet
// is strongest on grazing facets, with a broad, subdued highlight on the paint.
function alloy() {
  const m = new THREE.MeshPhongMaterial({
    map: panelMap(), vertexColors: true, specular: 0x75808d, shininess: 49
  });
  m.customProgramCacheKey = () => 'orbital-alloy';
  m.onBeforeCompile = shader => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', `
      vec3 toEye = normalize(vViewPosition);
      vec3 reflected = reflect(-toEye, normal);
      float edge = 1. - clamp(dot(normal, toEye),0.,1.);
      float arc = exp(-14.*abs(reflected.y+.27));
      vec3 sky = mix(vec3(.28,.49,.91), vec3(.97,.83,.66), smoothstep(.05,.75,reflected.y));
      float finish = .20 + .8 * sampledDiffuseColor.g;
      outgoingLight += sky * finish * (.135*edge*edge*edge + .075*arc);
      #include <opaque_fragment>`);
  };
  return m;
}

function batch(scale) {
  const pos = [], rgb = [], uv = [], idx = [], radii = [];
  const color = new THREE.Color();
  function vertex([x,y,z], u, v, ao = 1) {
    pos.push(x,y,z);
    rgb.push(color.r*ao, color.g*ao, color.b*ao);
    uv.push(u, v);
  }
  function face(points, paint, radius = 0) {
    const start = pos.length / 3;
    color.setHex(paint);
    for (let i = 0; i < points.length; ++i) {
      const p = points[i];
      if (radius) {
        radii.push(radius);
        vertex(p, i === 0 || i === 3 ? -1 : 1, i < 2 ? -1 : 1);
      } else vertex(p, p[0]/scale, p[1]/scale);
      if (i >= 2) idx.push(start, start + i - 1, start + i);
    }
  }
  // Share the vertices of a cross-section along its length and circumference.
  // Each new shell has a separate edge normal where it meets another panel.
  function shell(paint, rings, caps = true) {
    color.setHex(paint);
    const n = rings[0].length;
    for (const ring of rings) {
      const base = pos.length / 3;
      for (let i = 0; i < n; i++) {
        const p = ring[i];
        vertex(p, p[2]/scale, (Math.abs(p[0]) + .55*p[1])/scale, p[3]);
        if (ring !== rings[0]) {
          const a = base + i, b = base + (i+1)%n;
          idx.push(a-n,b-n,b, a-n,b,a);
        }
      }
    }
    if (caps) {
      face(rings[0].slice().reverse(), paint);
      face(rings[rings.length-1], paint);
    }
  }
  // Stations run nose to tail: z, x, y, width, height, cant, baked occlusion.
  // Curved superellipse sections let the same skin run from blade to engine.
  function loft(paint, stations, n = 12, power = .8, caps = true) {
    const curve = x => Math.sign(x) * Math.pow(Math.abs(x),power);
    const profile = Array.from({length:n}, (_,i) => {
      const a = i*2*Math.PI/n;
      return [curve(Math.cos(a)),curve(Math.sin(a))];
    });
    shell(paint, stations.map(([z,x,y,w,h,cant=0,ao=1]) =>
      profile.map(([u,v]) => [x+u*w/2, y+v*h/2+u*cant, z, ao*(.84+.16*v)])),caps);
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
  return { face, shell, loft, mesh };
}

function buildShip(raider, hostile) {
  const hull = batch(raider ? 6 : 21), lit = batch(1), halo = batch(1);
  const light = hostile ? ember : ice;
  const core = hostile ? 0xffe4ba : 0xfaffff;
  function glow(x, y, z, radius) {
    halo.face(Array(4).fill([x,y,z]), light, radius);
  }
  function drive(x, y, z, r) {
    const n = raider ? 12 : 16;
    const ring = (depth, radius) => Array.from({length: n}, (_,i) => {
      const a = i * 2 * Math.PI / n;
      return [x + Math.cos(a)*radius*r, y + Math.sin(a)*radius*r, z + depth*r];
    });
    const base = ring(-1.65,1.18), collar = ring(-.38,1.02), rim = ring(-.17,.98);
    hull.shell(dark, [base, collar],false);
    if (raider) hull.shell(steel,[collar,ring(-.13,.81)],false);
    else {
      hull.shell(steel,[collar,rim],false);
      hull.shell(seam,[rim,ring(-.13,.81)],false);
    }
    lit.shell(light,[ring(-.13,.81),ring(.04,.54)],false);
    lit.face(ring(.04,.54),core);
    glow(x,y,z+.15*r,r*4.2);
  }

  if (raider) {
    // Crescent wings descend towards the tips. The spine and nacelles rise aft.
    hull.loft(ash, [[-3.72,0,-.08,.06,.09],[-3.17,0,.03,1.18,.91],[-1.85,0,.08,2.59,1.67],[-.18,0,.12,3.6,2.04],[1.42,0,.13,3.28,2.09,0,.71],[3.49,0,0,2.15,1.94]],12);
    hull.loft(0x151924, [[-3.31,0,.3,.32,.13],[-2.52,0,.59,1.24,.8],[-1.29,0,.92,1.64,1.02],[.14,0,1.1,1.5,.55],[1.92,0,1.02,.11,.11]],8,1,false);
    lit.loft(ember,[[-3.55,0,.17,.43,.08],[-2.97,0,.42,1.32,.38],[-2.45,0,.51,1.93,.11]],6);
    glow(0,.38,-3.39,-2.35);
    drive(0,0,4.34,.95);
    for (const s of [-1,1]) {
      hull.loft(steel, [
        [-3.35,s*5.46,-.84,.32,.16],[-1.75,s*4.22,-.38,2.64,.49,-s*.38],
        [-.69,s*3.04,-.05,4.13,.67,-s*.46, .73],[.42,s*2.85,.12,4.37,.91,-s*.29, .66],
        [1.78,s*2.77,.28,3.55,.73,s*.14, .71],[3.05,s*1.5,.27,1.27,.21]
      ],8,.8,false);
      hull.loft(dark, [
        [-4.51,s*5.85,-1.14,.05,.06],[-3.19,s*5.24,-.79,1.37,.69,-s*.17],
        [-1.61,s*4.67,-.34,2.03,1.25,-s*.24],[.26,s*4.2,-.01,2.31,1.67,-s*.17],
        [1.64,s*3.88,.07,1.84,1.49],[2.49,s*3.69,.14,1.36,1.26]
      ],8,1,false);
      hull.loft(enamel,[
        [-4.35,s*5.86,-1,.04,.05],[-2.46,s*5.06,-.06,1.15,.32,-s*.16],
        [-.46,s*4.52,.56,1.72,.52,-s*.22],[.89,s*4.13,.78,1.02,.32],[2.18,s*3.76,.69,.15,.12]
      ],6,.8,false);
      hull.loft(0xaa2e26, [[-.83,s*3.36,.31,.09,.12],[.86,s*2.66,.65,.84,.47,-s*.18],[2.34,s*2.15,1.18,.46,.78],[3.62,s*1.95,1.89,.03,.05]],6);
      lit.loft(ember,[[-4.49,s*5.81,-1.14,.05,.07],[-3.12,s*4.52,-.72,.35,.32],[-1.67,s*3.58,-.28,.21,.27],[-.78,s*3.09,.05,.04,.05]],4);
      const runningLight = [[s*5.71,-.63,-1.6],[s*5.71,-.52,-1.6],
        [s*5.37,-.15,.27],[s*5.37,-.27,.27]];
      lit.face(s>0 ? runningLight : runningLight.reverse(),ember);
      glow(s*4.62,-.65,-3.26,-2.49);
      drive(s*3.65,.14,3.08,.65);
    }
  } else {
    const rand = randomStream();
    const armor = hostile ? 0x755f62 : 0x9daeba;
    const stripe = hostile ? 0xd64226 : 0xd09a58;
    // Swept, continuous keel and a recessed spine between the upper plates.
    hull.loft(dark, [
      [-49,0,-.03,.5,.24],[-42,0,-.12,4.75,1.53],[-31,0,-.48,8.91,3.32],
      [-17,0,-.77,13.86,5.11],[0,0,-.95,16.6,6.38],[19,0,-.84,19.4,7.28],
      [34,0,-.43,18.32,7.72],[43,0,-.19,15.05,7.98],[47.92,0,0,11.6,7.47]
    ],20,.64);
    hull.loft(ash, [
      [-37,0,-1.16,1.25,.17],[-13,0,-3.11,5.32,1.16],[3,0,-4.36,7.1,2.03],
      [16,0,-4.59,7.52,3.24],[28,0,-4.34,6.65,3.13],[43,0,-3.26,3.13,.56]
    ],12);
    hull.loft(seam, [[-33,0,1.04,1,.13],[-19,0,1.91,4.38,1.13],[2,0,2.77,5.12,1.75],[25,0,3.53,5.69,1.13],[46,0,2.86,5.05,1.27]]);
    for (const s of [-1,1]) {
      hull.loft(armor, [
        [-50,s*1.12,.1,.57,.41],[-44,s*1.85,.24,2.37,1.46],[-35,s*2.78,.53,4.32,2.22],
        [-21,s*3.87,.91,5.86,2.9,-s*.24],[-4,s*4.99,1.27,7.3,3.86,-s*.35],
        [13,s*5.07,1.67,8.22,4.16,-s*.49],[27,s*4.16,2.08,7.35,4.65,-s*.38],
        [38,s*3.3,2.03,6.24,4.03,-s*.35],[46,s*3.31,1.48,4.89,3.66]
      ],16,.78);
      // A dark chine under the plated shoulder glints between the running lights.
      hull.loft(seam, [
        [-44,s*2.96,.13,.43,.32],[-34,s*4.66,.05,1.31,.72],[-21,s*6.43,.01,1.75,1.22],
        [-3,s*7.45,.01,2.85,1.51],[12,s*8.15,0,3.92,2.51],[25,s*8.64,0,3.82,2.76]
      ],10,.54);
      hull.loft(ash, [
        [-39,s*3.71,-.33,.6,.21],[-18,s*5.06,-1.04,5.36,1.74,s*.21],
        [3,s*6.27,-1.88,7.54,2.55,s*.41],[19,s*7.15,-2.02,8.13,2.94,s*.51],
        [36,s*6.48,-1.9,7.26,2.67],[45,s*6.41,-1.41,4.86,2.5]
      ],12);
      lit.loft(light,[[-50.02,s*1.13,.09,.65,.24],[-44,s*3.19,.13,.24,.18],[-34,s*5.42,.07,.03,.04]],6);
      glow(s*1.15,.1,-50.1,-2.5);
      // Swept flight deck and outboard landing bays. Leave an actual gap between
      // the upper and lower skins so the approaching angle changes the silhouette.
      hull.loft(armor, [
        [-12,s*7.42,.86,.41,.24],[-4,s*8.38,1.29,2.1,1.16],[5,s*9.3,1.91,4.24,1.81,-s*.19],
        [13,s*9.65,2.31,5.18,2.34,-s*.31],[22,s*9.56,2.48,5.37,2.72,-s*.4],
        [31,s*9.11,1.87,3.84,2.8]
      ],12);
      hull.loft(ash, [
        [-6,s*8.2,-.49,.47,.12],[5,s*9.46,-1.21,3.78,.81,s*.26],[14,s*10.14,-1.47,4.32,1.11,s*.29],
        [22,s*10.05,-1.51,4.43,1.32,s*.21],[32,s*8.8,-1.21,3.67,1.13]
      ],12);
      hull.loft(0x090e18, [[2,s*9.16,.12,.9,1.86],[10,s*9.66,.01,1.09,2.7],[25,s*10.03,.09,1.69,2.94]],8,.46);
      lit.loft(light,[[4,s*11.13,-.87,.07,.08],[13,s*12.26,-1.14,.17,.12],[22,s*12.23,-1.32,.08,.1]],4);
      for (let i = 0; i < 5; i++) {
        const z = 5+i*4.2, x = s*(11.08+Math.min(i*.43,.91));
        hull.loft(ash, [[z-.63,x,.96,.25,.3],[z,x,.41,.51,1.87],[z+1,x,-.67,.46,1.08]],6,.8,false);
        lit.loft(core, [[z+.4,x-s*.57,.89,.11,.09],[z+3.47,x-s*.51,.99,.11,.09]],4);
      }
      // Layered engine nacelles, recessed intake and tapering radiator spines.
      hull.loft(dark, [
        [17,s*8.82,.16,3.25,4.69],[23,s*9.7,.12,5.77,6.24],[30,s*9.42,.15,7.16,7.19],
        [37,s*9.23,.14,7.17,7.87],[42,s*8.93,.05,6.55,7.2],[46,s*8.63,0,5.65,5.61]
      ],16);
      hull.loft(armor, [
        [13,s*9.14,2.48,.42,.29],[21,s*9.55,3.01,3.72,1.49,-s*.41],
        [29,s*9.95,2.64,5.55,3.12,-s*.66],[35,s*9.76,2.52,5.55,3.82,-s*.54],
        [40,s*9.39,2.21,4.94,3.66,-s*.4],[45,s*8.84,1.76,4.93,2.04]
      ],12);
      hull.loft(stripe,[[17,s*10.51,3.1,.11,.09],[29,s*11.11,3.61,1.08,.53,-s*.28],[34,s*10.84,3.93,1.03,.51,-s*.26],[43,s*10.04,3.28,.12,.07]],8);
      for(let i=0;i<9;i++) {
        const z = 27 + i*1.46, x = s*(12.96-.012*(z-32)**2);
        hull.loft(ash, [[z-.64,x-s*.17,1.34,.21,.34],[z,x,.07,.4,2.53],[z+.88,x-s*.13,-1.35,.17,.29]],6,.8,false);
        if(i%3===0) lit.loft(light,[[z-.18,x+s*.19,.51,.08,.23],[z+.14,x+s*.19,.09,.09,.23]],4,.8,false);
      }
      for(let i=0;i<40;i++) {
        const z=-32+i*.83;
        const x=s*(z < -21 ? 7.35+(z+21)*.15 : 7.35+(z+21)*.086);
        if (rand()>.26) {
          const tint = rand()<.54 ? core : 0xffc68f, end = z+.16+rand()*.39;
          const pane = [[x,.16,z],[x,.3,z],[x+s*.04,.3,end],[x+s*.04,.16,end]];
          lit.face(s>0 ? pane : pane.reverse(),tint);
        }
      }
      drive(s*8.62,0,48.94,2.37);
      drive(s*3.13,1.84,49.84,1.96);
      drive(s*3.13,-2,49.84,1.74);
    }
    drive(0,0,49.46,1.16);
    // Blade-shaped flag bridge with a wraparound glazing band.
    hull.loft(ash,[[-1,0,2.76,2.22,.32],[9,0,3.38,5.65,2.62],[20,0,4.38,6.57,3.91],[29,0,4.56,5.11,3.52],[40,0,3.6,3.1,.76]],12);
    hull.loft(seam,[[10,0,4.71,2.16,.55],[16,0,5.81,5.29,1.83],[22,0,6.22,6.13,1.76],[30,0,6,3.62,.72]],12);
    hull.loft(armor,[[9,0,5.26,.81,.22],[17,0,6.6,5.84,.81],[23,0,7.01,6.47,1.18],[32,0,6.31,1.24,.32]],12);
    for (const s of [-1,1]) {
      lit.loft(light, [[10,s*.53,5.15,.64,.13],[16,s*2.67,6.05,.21,.18],[22,s*3.14,6.36,.12,.19],[29,s*2,6.12,.09,.06]],4);
      hull.loft(steel, [[19,s*1.26,7.05,.81,.47],[24,s*1.46,7.63,.72,1.42],[28,s*1.81,8.75,.09,.19]],6);
      glow(s*1.81,8.76,28,.86);
    }
  }
  plateMaterial ??= alloy();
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
