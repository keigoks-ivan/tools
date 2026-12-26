// 長條戶外關卡共用的零件：順著路線鋪的柏油路、溪流、護欄、電塔。都貼著 world.height。
import * as THREE from 'three';

// 折線倒圓角後每隔 step 公尺取一點：[x, z, 切線x, 切線z, 里程]
export function trace(pts, step = 6, cut = 70) {
  const line = [pts[0]];
  for (let i = 1; i < pts.length - 1; i++) {
    const [ax, az] = pts[i - 1], [bx, bz] = pts[i], [cx, cz] = pts[i + 1], l = Math.hypot(bx - ax, bz - az), m = Math.hypot(cx - bx, cz - bz);
    if (Math.abs((bx - ax) * (cz - bz) - (bz - az) * (cx - bx)) < 1) { line.push(pts[i]); continue; }
    const p = Math.min(cut, l * .45) / l, q = Math.min(cut, m * .45) / m, A = [bx - (bx - ax) * p, bz - (bz - az) * p], C = [bx + (cx - bx) * q, bz + (cz - bz) * q];
    for (let k = 0; k <= 8; k++) { const t = k / 8, u = 1 - t; line.push([u * u * A[0] + 2 * u * t * bx + t * t * C[0], u * u * A[1] + 2 * u * t * bz + t * t * C[1]]); }
  }
  line.push(pts.at(-1));
  const out = []; let s = 0, next = 0;
  for (let i = 1; i < line.length; i++) {
    const [ax, az] = line[i - 1], [bx, bz] = line[i], l = Math.hypot(bx - ax, bz - az); if (l < 1e-6) continue;
    for (; next <= s + l; next += step) { const t = (next - s) / l; out.push([ax + (bx - ax) * t, az + (bz - az) * t, (bx - ax) / l, (bz - az) / l, next]); }
    s += l;
  }
  return out;
}
export const beside = ([x, z, tx, tz], d) => [x + tz * d, z - tx * d];   // d>0：行進方向的左手邊

// 路面帶。cross：[離中線公尺, 高出地面公尺]，由左到右
function ribbon(world, path, cross, height = (x, z) => world.height(x, z)) {
  const pos = [], lane = [], idx = [], m = cross.length;
  path.forEach((p, i) => {
    const y = height(p[0], p[1]);
    for (const [d, up] of cross) { const [x, z] = beside(p, -d); pos.push(x, y + up, z); lane.push(d, p[4]); }
    if (i) for (let k = 0; k < m - 1; k++) { const a = (i - 1) * m + k, b = i * m + k; idx.push(a, a + 1, b + 1, a, b + 1, b); }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('lane', new THREE.Float32BufferAttribute(lane, 2));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(lane.length), 2)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}

// 山區道路：柏油、白邊線、黃中線、輪跡、裂縫補丁，路肩積土。look：{ dirt 泥土覆蓋量, snow 積雪量 }
export function fieldRoad(world, group, path, { half = 9, dirt = .4, snow = 0 } = {}) {
  const g = ribbon(world, path, [[-half - 2.4, -.9], [-half - .7, .05], [-half, .12], [0, .2], [half, .12], [half + .7, .05], [half + 2.4, -.9]]);
  const { asphD, asphN, rubD } = world.A, mat = new THREE.MeshStandardMaterial({ roughness: .9, metalness: 0 });
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, { asphD: { value: asphD }, asphN: { value: asphN }, rubD: { value: rubD }, roadLook: { value: new THREE.Vector3(half, dirt, snow) } });
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 lane; varying vec2 vLane; varying vec3 vRW;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvLane=lane; vRW=(modelMatrix*vec4(transformed,1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      varying vec2 vLane; varying vec3 vRW; uniform sampler2D asphD, asphN, rubD; uniform vec3 roadLook;
      float rh(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
      float rn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(rh(i),rh(i+vec2(1,0)),f.x),mix(rh(i+vec2(0,1)),rh(i+vec2(1,1)),f.x),f.y); }
      float rl(float d,float w){ float e=fwidth(d)+1e-4; return (1.-smoothstep(w-e,w+e,d))*clamp(w*2./e,0.,1.); }
      float roadGrit, roadSnow, roadPaint;`)
      .replace('#include <map_fragment>', `
        float a=abs(vLane.x), half_=roadLook.x, n1=rn(vRW.xz*.06), n2=rn(vRW.xz*.4), n3=rn(vRW.xz*2.3);
        vec3 tar=texture2D(asphD,vRW.xz/7.).rgb*(.72+.3*n1);
        float patchRow=floor(vLane.y/11.), patchOn=step(.74,rh(vec2(patchRow,floor(vLane.x/4.))));
        tar*=1.-.28*patchOn*step(.08,fract(vLane.y/11.))*step(fract(vLane.y/11.),.62);
        float wheel=smoothstep(1.1,.2,abs(abs(a-half_*.48)-1.05)); tar*=1.-.17*wheel*(.4+.6*n2);
        float crack=(1.-smoothstep(.012,.05,abs(rn(vRW.xz*.33+n2*.35)-.5)))*smoothstep(.45,.75,n1); tar*=1.-.45*crack;
        roadPaint=clamp(rl(abs(a-half_+.55),.09)+rl(a,.08)*step(fract(vLane.y/12.),.6),0.,1.)*smoothstep(.12,.5,n3*.6+n2*.5);
        vec3 paint=a<1.?vec3(.62,.43,.08):vec3(.62,.61,.56);
        vec3 col=mix(tar,paint,roadPaint*.82);
        vec3 soil=texture2D(rubD,vRW.xz/6.).rgb*vec3(.50,.44,.33);
        roadGrit=clamp(smoothstep(half_-1.7,half_+.6,a+(n2-.5)*2.2)+roadLook.y*smoothstep(.55,.85,n1*.55+n2*.45),0.,1.);
        col=mix(col,soil,roadGrit);
        roadSnow=roadLook.z*clamp(smoothstep(half_*.62,half_+.3,a+(n2-.5)*3.6+(n1-.5)*4.)+smoothstep(.62,.8,n1*.6+n2*.4)*.8-.35*wheel,0.,1.);
        col=mix(col,vec3(.62,.67,.74)*(.85+.2*n3),roadSnow);
        diffuseColor.rgb*=col;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(mix(.93,.62,roadPaint*.5),.97,max(roadGrit,roadSnow)); roughnessFactor-=.42*smoothstep(.64,.8,rn(vRW.xz*.09+7.))*(1.-roadGrit)*(1.-roadSnow*.6);')
      .replace('#include <normal_fragment_maps>', `vec3 rnm=texture2D(asphN,vRW.xz/7.).xyz*2.-1.;
        normal=normalize(normal+mat3(viewMatrix)*vec3(rnm.x,0.,rnm.y)*.35*(1.-roadSnow));`);
  };
  mat.customProgramCacheKey = () => 'field-road-1'; mat.polygonOffset = true; mat.polygonOffsetFactor = -1;
  const m = new THREE.Mesh(g, mat); m.name = 'field-road'; m.receiveShadow = true; m.userData.fieldGeometry = m.userData.fieldMaterial = true; group.add(m);
  return m;
}

// 溪流：河心線帶狀網格，順流捲動的兩層波紋，淺灘與石頭旁翻白
export function fieldRiver(world, group, runs, level = -1.75, width = 17) {
  const time = { value: 0 }, mat = new THREE.MeshStandardMaterial({ color: 0x1c2f29, roughness: .16, metalness: 0, envMapIntensity: 1.1 });
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.flowTime = time; sh.uniforms.wearN = { value: world.A.rubN };
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 lane; varying vec2 vLane;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvLane=lane;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      varying vec2 vLane; uniform float flowTime; uniform sampler2D wearN;
      float fh(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
      float fn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(fh(i),fh(i+vec2(1,0)),f.x),mix(fh(i+vec2(0,1)),fh(i+vec2(1,1)),f.x),f.y); }
      float flowFoam;`)
      .replace('#include <map_fragment>', `
        vec2 q=vec2(vLane.x,vLane.y+flowTime*2.6); float wide=${width.toFixed(1)};
        float riffle=smoothstep(.56,.78,fn(vec2(vLane.x*.16,vLane.y*.045)));
        float streak=fn(vec2(q.x*1.5,q.y*.23))*.6+fn(vec2(q.x*3.4,q.y*.6))*.4;
        float fleck=fn(q*vec2(4.7,2.1))*.55+streak*.45;
        flowFoam=clamp(riffle*smoothstep(.55,.82,fleck)*.62+smoothstep(wide*.62,wide*.78,abs(vLane.x)+fn(q*.5)*2.)*smoothstep(.55,.8,fleck)*.3,0.,1.);
        diffuseColor.rgb=mix(diffuseColor.rgb*(.7+.5*fn(vLane*.08)),vec3(.42,.48,.47),flowFoam*.8);`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(.14,.8,flowFoam);')
      .replace('#include <normal_fragment_maps>', `vec3 fa=texture2D(wearN,q*vec2(.11,.055)).xyz*2.-1.,fb=texture2D(wearN,(q+vec2(3.,flowTime*1.7))*vec2(.23,.13)).xyz*2.-1.;
        normal=normalize(normal+mat3(viewMatrix)*vec3(fa.x+fb.x,0.,fa.y+fb.y)*(.10+.16*riffle));`);
  };
  mat.customProgramCacheKey = () => 'field-river-1';
  for (const run of runs) {
    const m = new THREE.Mesh(ribbon(world, run, [[-width, 0], [-width * .4, 0], [width * .4, 0], [width, 0]], () => level), mat);
    m.name = 'field-river'; m.receiveShadow = true; m.userData.noAO = true; m.userData.fieldGeometry = m.userData.fieldMaterial = true; group.add(m);
  }
  return time;
}

// 波形護欄：4 公尺一節，撞得倒。list：[x, z, 朝向]
export function guardRails(world, group, list) {
  if (!list.length) return;
  const parts = [], add = (w, h, d, x, y, z) => { const b = new THREE.BoxGeometry(w, h, d).translate(x, y, z); parts.push(b); };
  add(.14, 1.0, .14, 0, .42, -.12); add(.07, .12, 4.04, .05, .82, 0); add(.12, .1, 4.04, .02, .72, 0); add(.07, .12, 4.04, .05, .62, 0);
  const p = [], q = [], idx = []; let base = 0;
  for (const b of parts) { p.push(...b.attributes.position.array); q.push(...b.attributes.normal.array); idx.push(...[...b.index.array].map((i) => i + base)); base += b.attributes.position.count; b.dispose(); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(q, 3)); g.setIndex(idx);
  const mat = new THREE.MeshStandardMaterial({ color: 0xa9aeac, roughness: .55, metalness: .55 }), d = new THREE.Object3D();
  for (let k = 0; k < list.length; k += 90) {
    const set = list.slice(k, k + 90), m = new THREE.InstancedMesh(g, mat, set.length);
    set.forEach(([x, z, ry], i) => { const y = world.height(x, z); d.position.set(x, y, z); d.rotation.set(0, ry, 0); d.updateMatrix(); m.setMatrixAt(i, d.matrix); m.setColorAt(i, new THREE.Color().setScalar(.72 + ((i * 7 + k) % 5) * .07));
      world.trample.push({ mesh: [m], i, x, z, y, ry, r: 1.6, kind: 'lamp', down: 0 }); });
    m.castShadow = m.receiveShadow = true; m.computeBoundingSphere(); m.userData.fieldGeometry = m.userData.fieldMaterial = true; group.add(m);
  }
}

// 高壓電塔與下垂的導線：跨過山谷，拉出遠近比例。towers：[x, z, 高]
export function pylons({ pipe, panel, light, w }, towers, arm = 13) {
  const steel = [.30, .33, .34, 0, 2], glass = [.42, .30, .20, 0, 2], ends = [];
  towers.forEach(([x, z, H], i) => {
    const next = towers[i + 1] || towers[i - 1], dx = next[0] - x, dz = next[1] - z, l = Math.hypot(dx, dz), ax = -dz / l, az = dx / l, g = w.height(x, z);
    const leg = (u, v, y) => { const s = 5.4 * (1 - y / H * .84); return [x + u * s, g - 1 + y, z + v * s]; };
    for (const [u, v] of [[1, 1], [-1, 1], [-1, -1], [1, -1]]) { for (let k = 0; k < 5; k++) pipe(leg(u, v, H * k / 5), leg(u, v, H * (k + 1) / 5), .22, steel, .2, 4); panel(leg(u, v, 0)[0], g - 1.5, leg(u, v, 0)[2], 2, 2, 2, [.52, .51, .47, 0, 1]); }
    for (let k = 0; k < 9; k++) { const a = H * k / 9, b = H * (k + 1) / 9, s = k % 2 ? 1 : -1; for (const [p, q] of [[[1, 1], [-1, 1]], [[-1, -1], [1, -1]], [[1, 1], [1, -1]], [[-1, 1], [-1, -1]]]) pipe(leg(...(s > 0 ? p : q), a), leg(...(s > 0 ? q : p), b), .1, steel, .1, 3); }
    const row = [];
    for (const [k, y] of [.72, .84, .96].entries()) for (const s of [-1, 1]) {
      const r = arm * (1 - k * .16), tip = [x + ax * r * s, g - 1 + H * y, z + az * r * s];
      pipe([x, g - 1 + H * y + 1.6, z], tip, .16, steel, .1, 3); pipe([x, g - 1 + H * y - .6, z], tip, .16, steel, .1, 3);
      const low = [tip[0], tip[1] - 2.6, tip[2]]; pipe(tip, low, .2, glass, .2, 5); row.push(low);
    }
    light(x, g + H, z, .8, .8, .8, [2.4, .3, .1]); ends.push(row);
  });
  for (let i = 1; i < ends.length; i++) ends[i].forEach((b, k) => { const a = ends[i - 1][k], L = Math.hypot(b[0] - a[0], b[2] - a[2]), sag = L * .045, at = (t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - 4 * sag * t * (1 - t), a[2] + (b[2] - a[2]) * t]; for (let j = 0; j < 9; j++) pipe(at(j / 9), at((j + 1) / 9), .07, [.05, .055, .06, 0, 2], .07, 3); });
}

// 路邊的芒草與碎石：順著路線分段成簇，只畫鏡頭裡的段。band：離中線的範圍；tint：草色
let grassTex, grassGeo;
function grassKit() {
  if (!grassTex) {
    const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'); let k = 7; const q = () => (k = (k * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 150; i++) {
      const u = 128 + (q() - .5) * 90, lean = (q() - .5) * 150, h = 90 + q() * 135, l = 130 + q() * 110; x.strokeStyle = `rgb(${l},${l * .97},${l * .8})`; x.lineWidth = 1.5 + q() * 2.6; x.lineCap = 'round';
      x.beginPath(); x.moveTo(u, 256); x.quadraticCurveTo(u + lean * .2, 256 - h * .7, u + lean, 256 - h); x.stroke();
      if (i % 6 === 0) { x.lineWidth = 1; for (let j = 0; j < 26; j++) { const t = j / 26, X = u + lean * (.8 + t * .3), Y = 256 - h * (.86 + t * .24); x.strokeStyle = 'rgb(236,226,205)'; x.beginPath(); x.moveTo(X, Y); x.lineTo(X + (q() - .5) * 17, Y - 5 - q() * 9); x.stroke(); } }
    }
    grassTex = new THREE.CanvasTexture(c); grassTex.colorSpace = THREE.SRGBColorSpace; grassTex.anisotropy = 4;
    const p = [], n = [], uv = [], ix = [];
    for (let i = 0; i < 3; i++) { const a = i * Math.PI / 3, X = Math.cos(a), Z = Math.sin(a), b = i * 4; p.push(-X, 0, -Z, X, 0, Z, X, 1.7, Z, -X, 1.7, -Z); uv.push(0, 0, 1, 0, 1, 1, 0, 1); for (let j = 0; j < 4; j++) n.push(0, 1, 0); ix.push(b, b + 1, b + 2, b, b + 2, b + 3); }
    grassGeo = new THREE.BufferGeometry(); grassGeo.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); grassGeo.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); grassGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); grassGeo.setIndex(ix);
  }
  const mat = new THREE.MeshStandardMaterial({ map: grassTex, alphaTest: .34, side: THREE.DoubleSide, roughness: 1, metalness: 0 }), d = new THREE.Object3D(), col = new THREE.Color(), noise = (x, z) => Math.sin(x * .061 + z * .023) + Math.sin(z * .053 - x * .031 + 1.7) + Math.sin(x * .19 + z * .17) * .5;
  mat.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;'); }; mat.customProgramCacheKey = () => 'field-verge';
  return { mat, d, col, noise };
}
export function verge(world, group, path, { band = [12, 74], per = 340, chunk = 52, tint = [0x857f58, 0xa39367, 0x66694a, 0x978a6a], stones = null, seed = 1, skip = null } = {}) {
  const { mat, d, col, noise } = grassKit();
  let s = seed * 7919 + 13; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const clear = (x, z, m) => !world.nearBoxes(x, z, m, []).some((b) => x > b.x0 - m && x < b.x1 + m && z > b.z0 - m && z < b.z1 + m);
  for (let i = 0; i < path.length; i += chunk) {
    const seg = path.slice(i, i + chunk), spots = [];
    const want = Math.ceil(per * seg.length / 26); for (let j = 0; j < want * 3 && spots.length < want; j++) {
      const t = rnd(), [x, z] = beside(seg[Math.floor(rnd() * seg.length)], (rnd() < .5 ? -1 : 1) * (band[0] + t * t * (band[1] - band[0])) + (rnd() - .5) * 3), X = x + (rnd() - .5) * 5, Z = z + (rnd() - .5) * 5;
      if (noise(X, Z) < .15 || Math.min(...path.slice(Math.max(0, i - 6), i + chunk + 6).map((p) => Math.hypot(p[0] - X, p[1] - Z))) < band[0] - 1) continue;
      if (skip?.(X, Z)) continue;
      const y = world.height(X, Z); if (y < -.9 || Math.abs(world.height(X + 2, Z) - y) > 2.4 || !clear(X, Z, 1.5)) continue;
      spots.push([X, y, Z]);
    }
    if (!spots.length) continue;
    const m = new THREE.InstancedMesh(grassGeo, mat, spots.length);
    spots.forEach(([x, y, z], j) => { const q = .75 + rnd() * .9; d.position.set(x, y - .08, z); d.rotation.set(0, rnd() * 6.3, 0); d.scale.set(q * 1.5, q * (.9 + rnd() * .7), q * 1.5); d.updateMatrix(); m.setMatrixAt(j, d.matrix); col.setHex(tint[Math.floor(rnd() * tint.length)]).multiplyScalar(.75 + rnd() * .4); m.setColorAt(j, col); });
    m.receiveShadow = true; m.userData.noAO = true; m.computeBoundingSphere(); m.userData.fieldGeometry = false; m.userData.fieldMaterial = i === 0; group.add(m);
  }
  if (stones) {
    const n = Math.floor(path.length * 1.3), m = new THREE.InstancedMesh(stones.geo, stones.mat, n); let k = 0;
    for (let j = 0; j < n * 3 && k < n; j++) {
      const [x, z] = beside(path[Math.floor(rnd() * path.length)], (rnd() < .5 ? -1 : 1) * (12.5 + rnd() ** 2 * 60)); if (Math.min(...path.map((p) => Math.hypot(p[0] - x, p[1] - z))) < 11.5) continue;
      const q = .3 + rnd() ** 3 * 1.5; d.position.set(x, world.height(x, z) - q * .15, z); d.rotation.set(rnd() * .6, rnd() * 6.3, rnd() * .6); d.scale.set(q, q * .8, q * (.7 + rnd() * .6)); d.updateMatrix(); m.setMatrixAt(k, d.matrix); m.setColorAt(k++, col.setScalar(.62 + rnd() * .4));
    }
    m.count = k; m.receiveShadow = true; m.computeBoundingSphere(); group.add(m);
  }
}

// 指定位置的草叢（稻田、田埂）：spots＝[x, z, 高度倍率]，每 160 公尺一塊
export function tufts(world, group, spots, tint) {
  if (!spots.length || typeof document === 'undefined') return;
  const { mat, d, col } = grassKit(), cells = new Map(); let first = true;
  for (const p of spots) { const k = Math.floor(p[0] / 160); (cells.get(k) ?? cells.set(k, []).get(k)).push(p); }
  for (const list of cells.values()) {
    const m = new THREE.InstancedMesh(grassGeo, mat, list.length);
    list.forEach(([x, z, q], j) => { const h = Math.abs(Math.sin(x * 12.99 + z * 78.23) * 43758.5) % 1; d.position.set(x, world.height(x, z) - .1, z); d.rotation.set(0, h * 6.3, 0); d.scale.set(1.25 + h * .5, q * (.8 + h * .4), 1.25 + h * .5); d.updateMatrix(); m.setMatrixAt(j, d.matrix); m.setColorAt(j, col.setHex(tint[Math.floor(h * 97) % tint.length]).multiplyScalar(.85 + h * .35)); });
    m.receiveShadow = true; m.userData.noAO = true; m.userData.fieldMaterial = first; first = false; m.computeBoundingSphere(); group.add(m);
  }
}
