// 駕駛艙的實體模型（dev/cockpit-src 用 Blender 建好、磨損與皺褶都烘進貼圖）與玻璃投影。
//   frame：bow 座艙罩弧框、over 頂部控制盒、mfd 側面主顯示器（實體艙用）
//   cabin：dash 中央儀表台、pane 玻璃支架、arm 扶手台、console 斜控制台    hands：hand 手套與袖子、grip 握把、boot 桿座
//   只做右側，左側鏡像。漆色跟著機體換：頂點遮罩標出外殼／飾條／飛行衣
import * as THREE from 'three';

// 三台機體的座艙外觀。換造型時改這裡：paint＝[外殼, 飾條, 飛行衣]，ink＝投影主色，dim＝次要文字，light＝玻璃導光邊，hud＝抬頭顯示
// （狀態頁的機體全像直接拍遊戲裡的模型，模型換了就跟著換）
export const COCKPIT_LOOK = {
  cangyan: { name: 'M-07', paint: [0xb3b8b2, 0xc4601c, 0x2f3946], ink: '#6edcff', dim: '#93c1d7', back: '#0b2031', light: 0x65dfff, hud: '127,243,255' },
  falcon: { name: '白隼', paint: [0x7f9f98, 0xb59555, 0x2d3b36], ink: '#67ffd3', dim: '#92cdbf', back: '#0b2624', light: 0x53ffdd, hud: '111,255,212' },
  ikaruga: { name: '斑鳩', paint: [0x6d7070, 0xb9853a, 0x3a3630], ink: '#ffce77', dim: '#d5b990', back: '#251e16', light: 0xffc373, hud: '255,205,125' },
};
export const cockpitLook = (cab) => COCKPIT_LOOK[cab.ikaruga ? 'ikaruga' : cab.falcon ? 'falcon' : 'cangyan'];

let kit = null;
export async function loadCockpit() {
  if (kit) return kit;
  const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js');
  const load = async (name) => {
    const { scene } = await new GLTFLoader().loadAsync(new URL('./assets/' + name, import.meta.url).href), out = {};
    scene.updateMatrixWorld(true);
    scene.traverse((o) => {
      if (!o.isMesh) return;
      const [group, part] = o.name.split('__'), g = o.geometry;
      if (g.attributes.color) { g.setAttribute('tint', g.attributes.color); g.deleteAttribute('color'); }
      (out[group] ||= {})[part.replace(/[._\d]+$/, '')] = o;
    });
    return out;
  };
  const all = await Promise.all(['cabin', 'hands', 'frame'].map((n) => load(`cockpit-${n}.glb`)));
  return kit = Object.assign({}, ...all);
}
export const cockpitKit = () => kit;

// 烘焙材質：遮罩處換成這台機體的漆色，保留貼圖裡的磨損與油污
export function cabinMaterial(src, finish) {
  const m = src.clone(); m.vertexColors = false; m.envMapIntensity = 1.25;
  const T = finish.map((c, i) => new THREE.Color(c).multiplyScalar([2.45, 2.4, 7.4][i]));
  m.onBeforeCompile = (sh) => {
    T.forEach((c, i) => { sh.uniforms['tint' + i] = { value: c }; });
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 tint; varying vec3 vTint;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvTint = tint.rgb;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vTint; uniform vec3 tint0, tint1, tint2;')
      .replace('#include <map_fragment>', `#include <map_fragment>
        vec3 lum = vec3(max(diffuseColor.r, max(diffuseColor.g, diffuseColor.b)));
        diffuseColor.rgb = mix(diffuseColor.rgb, lum * tint0, step(.5, vTint.r));
        diffuseColor.rgb = mix(diffuseColor.rgb, lum * tint1, step(.5, vTint.g) * smoothstep(.02, .10, diffuseColor.r - diffuseColor.b));
        diffuseColor.rgb = mix(diffuseColor.rgb, lum * tint2, step(.5, vTint.b));`);
  };
  m.customProgramCacheKey = () => 'cabin-paint-1';
  return m;
}
// 黑玻璃：艙內小燈的反光點壓低，天空照常映上去
export function blackGlass() {
  const m = new THREE.MeshStandardMaterial({ color: 0x030507, roughness: .11, metalness: 0, envMapIntensity: 1.2 });
  m.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <opaque_fragment>', 'outgoingLight += min(reflectedLight.directSpecular, vec3(.05)) - reflectedLight.directSpecular;\n#include <opaque_fragment>'); };
  m.customProgramCacheKey = () => 'cabin-black-glass';
  return m;
}
// 一組零件放進場景。mats：{ baked, glow, mark, glass }
export function place(parts, mats, parent, matrix = null, mirror = false) {
  const g = new THREE.Group();
  for (const [name, src] of Object.entries(parts)) {
    const m = new THREE.Mesh(src.geometry, mats[name]);
    m.applyMatrix4(src.matrixWorld);   // 頂點座標是壓縮過的整數，縮放與位移在節點上
    m.castShadow = m.receiveShadow = name === 'baked'; g.add(m);
  }
  if (matrix) matrix.decompose(g.position, g.quaternion, g.scale);
  if (mirror) g.scale.x *= -1;
  parent.add(g);
  return g;
}

// ---------------------------------------------------------------- 玻璃面板：煙燻夾層玻璃，反射艙外、邊緣導光、表面有指紋與擦痕
// span：[內側方位, 外側方位, 下緣, 上緣]（度）；side＝±1
const RAD = Math.PI / 180;
export function glassPane(side, span, material, r = 1.022) {
  const [a0, a1, e0, e1] = span, cut = Math.min(3.4, (e1 - e0) * .2), nx = 14, ny = 22, pos = [], nor = [], pl = [], idx = [];
  for (let i = 0; i <= nx; i++) {
    const u = i / nx, az = a0 + (a1 - a0) * u, k = Math.max(0, cut - (az - a0), 2.6 - (a1 - az)), lo = e0 + k, hi = e1 - k;
    for (let j = 0; j <= ny; j++) {
      const el = lo + (hi - lo) * j / ny, a = az * RAD * side, e = el * RAD, d = [Math.cos(e) * Math.sin(a), Math.sin(e), -Math.cos(e) * Math.cos(a)];
      pos.push(d[0] * r, d[1] * r, d[2] * r); nor.push(-d[0], -d[1], -d[2]); pl.push(az, el);
      if (i && j) { const A = (i - 1) * (ny + 1) + j - 1, B = A + 1, C = i * (ny + 1) + j - 1, E = C + 1; side > 0 ? idx.push(A, C, B, B, C, E) : idx.push(A, B, C, B, E, C); }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('plate', new THREE.Float32BufferAttribute(pl, 2)); g.setIndex(idx);
  const box = new Float32Array(pos.length / 3 * 4); for (let i = 0; i < box.length; i += 4) box.set(span, i);
  g.setAttribute('span', new THREE.BufferAttribute(box, 4));
  const m = new THREE.Mesh(g, material); m.renderOrder = .5; m.receiveShadow = true; return m;
}
export function glassMaterial(light) {
  const m = new THREE.MeshStandardMaterial({ color: 0x05080a, roughness: .07, metalness: 0, transparent: true, depthWrite: false, premultipliedAlpha: true, side: THREE.DoubleSide, envMapIntensity: 1.5 });
  m.userData.glow = { value: new THREE.Color(light) }; m.userData.live = { value: 1 };
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, { edgeGlow: m.userData.glow, live: m.userData.live });
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 plate; attribute vec4 span; varying vec2 vPlate; varying vec4 vSpan;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvPlate = plate; vSpan = span;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      varying vec2 vPlate; varying vec4 vSpan; uniform vec3 edgeGlow; uniform float live;
      float gh(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
      float gn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(gh(i),gh(i+vec2(1,0)),f.x),mix(gh(i+vec2(0,1)),gh(i+vec2(1,1)),f.x),f.y); }
      float rimD, smear;`)
      .replace('#include <roughnessmap_fragment>', `
        // 離玻璃邊緣幾度（切角也算）
        float cutK=min(3.4,(vSpan.w-vSpan.z)*.2), inA=vPlate.x-vSpan.x;
        float outA=vSpan.y-vPlate.x; rimD=min(inA,min(vPlate.y-vSpan.z,vSpan.w-vPlate.y));
        rimD=min(rimD,(min(vPlate.y-vSpan.z,vSpan.w-vPlate.y)+inA-cutK)*.7071);
        // 擦拭留下的弧形霧痕、指紋、灰
        vec2 q=vPlate*.55; float arc=length(q-vec2(-14.,26.));
        smear=smoothstep(.45,.8,gn(vec2(arc*3.2,atan(q.y-26.,q.x+14.)*7.)))*smoothstep(.35,.7,gn(q*.9));
        vec2 fc=floor(vPlate/5.2), fo=(fract(vPlate/5.2)-.5-(vec2(gh(fc),gh(fc+9.))-.5)*.5)*5.2;
        float fp=step(.90,gh(fc+3.))*smoothstep(.62,.42,length(fo*vec2(1.25,.9)))*(.5+.5*sin(length(fo+vec2(.2,.5))*52.+gn(fo*4.)*5.));
        smear=clamp(smear*.22+fp*.12,0.,1.);
        float roughnessFactor=roughness+smear*.30;`)
      .replace('#include <opaque_fragment>', `#include <opaque_fragment>
        float thick=smoothstep(.34,.10,rimD), lineE=smoothstep(.10,.02,abs(rimD-.16))*smoothstep(2.,9.,outA), facing=saturate(dot(normal,normalize(vViewPosition)));
        // 蓋暗多少：中央淡、下緣濃（投影比較清楚），側面看更暗
        float shade=mix(.50,.38,smoothstep(vSpan.z,vSpan.w,vPlate.y))+.18*pow(1.-facing,3.)+.10*thick;
        // 艙內小燈在玻璃上的反光點壓低，天空與太陽照常反射
        outgoingLight+=min(reflectedLight.directSpecular,vec3(.025))-reflectedLight.directSpecular;
        vec3 seen=outgoingLight+edgeGlow*live*(lineE*.42+thick*.05+.0035)+vec3(.10,.17,.16)*lineE*.6;
        gl_FragColor=vec4(seen,shade);`)
      .replace('#include <premultiplied_alpha_fragment>', '');
  };
  m.customProgramCacheKey = () => 'cabin-glass-2';
  return m;
}

// ---------------------------------------------------------------- 投影頁：自發光的字與線，外圍一圈光暈，夾層玻璃內側再映出淡淡一層重影
export function pageMaterial(tex) {
  return new THREE.ShaderMaterial({
    uniforms: { map: { value: tex }, op: { value: 1 }, br: { value: 1 }, projected: { value: 1 }, time: { value: 0 } },
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform sampler2D map; uniform float op, br, projected, time; varying vec2 vUv;
      void main() {
        vec4 c = texture2D(map, vUv);
        if (projected < .5) { gl_FragColor = vec4(c.rgb * br * op, op); return; }
        vec3 halo = textureLod(map, vUv, 2.6).rgb * textureLod(map, vUv, 2.6).a * .34 + textureLod(map, vUv, 4.2).rgb * textureLod(map, vUv, 4.2).a * .22;
        vec4 g = textureLod(map, vUv + vec2(.0017, -.0021), .6);
        float hum = .985 + .015 * sin(time * 41. + vUv.y * 9.);
        vec3 light = (c.rgb * c.a + halo + g.rgb * g.a * .13) * br * hum;
        gl_FragColor = vec4(light * op, c.a * .80 * op);
      }`,
    transparent: true, premultipliedAlpha: true, depthWrite: false, side: THREE.DoubleSide,
  });
}

// ---------------------------------------------------------------- 機體全像：把這台機體的真實模型正交拍下來，按受損部位上色
const PART = { head: 0, neck: 0, torso: 1, pelvis: 1, back: 1, shoulderL: 2, elbowL: 2, handL: 2, shoulderR: 3, elbowR: 3, handR: 3, hipL: 4, kneeL: 4, ankleL: 4, hipR: 5, kneeR: 5, ankleR: 5 };
export const PART_KEYS = ['head', 'torso', 'armL', 'armR', 'legL', 'legR'];
export class AirframeScan {
  constructor(mech, w = 200, h = 284, views = 9) {
    this.mech = mech; this.w = w; this.h = h; this.views = []; this.n = views;
    this.canvas = document.createElement('canvas'); this.canvas.width = w; this.canvas.height = h; this.ctx = this.canvas.getContext('2d'); this.img = this.ctx.createImageData(w, h);
    this.names = new Map(Object.entries(mech.bones).map(([k, o]) => [o, k]));
  }
  get ready() { return this.views.length >= this.n; }
  // 每次呼叫拍一個角度；全部拍完就不再動用顯示卡
  capture(renderer) {
    if (this.ready) return;
    const { w, h, mech } = this, scene = new THREE.Scene(), root = mech.root, inv = new THREE.Matrix4().copy(root.matrixWorld).invert(), box = new THREE.Box3();
    if (!this.set) {
      this.set = [];
      const weapon = new Set(); mech.weapon?.traverse((o) => weapon.add(o));
      root.updateMatrixWorld(true); inv.copy(root.matrixWorld).invert();
      root.traverse((o) => {
        if (!o.isMesh || o.isInstancedMesh || weapon.has(o) || o.material?.transparent || Array.isArray(o.material) || !o.geometry.attributes.normal) return;
        let b = o, id = -1; while (b && id < 0) { const k = this.names.get(b); if (k !== undefined) id = PART[k] ?? 1; b = b.parent; }
        if (id >= 0) this.set.push([o.geometry, new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld), id]);
      });
    }
    const mats = PART_KEYS.map((_, id) => new THREE.ShaderMaterial({
      uniforms: { id: { value: (id + 1) * 32 / 255 } },
      vertexShader: 'varying vec3 n, p; void main() { n = normalMatrix * normal; vec4 q = modelViewMatrix * vec4(position, 1.); p = q.xyz; gl_Position = projectionMatrix * q; }',
      fragmentShader: `varying vec3 n, p; uniform float id; void main() { vec3 N = normalize(n); if (!gl_FrontFacing) N = -N;
        float rim = pow(1. - abs(N.z), 1.7), key = max(0., dot(N, normalize(vec3(-.45, .75, .6)))), crease = clamp(length(fwidth(N)) * 1.15, 0., 1.), row = .5 + .5 * sin(p.y * 7.5);
        gl_FragColor = vec4(clamp(.10 + rim * .55 + key * .26 + crease * .62, 0., 1.) * (.88 + .12 * row), id, 0., 1.); }`,
    }));
    for (const [g, m, id] of this.set) { const o = new THREE.Mesh(g, mats[id]); o.matrixAutoUpdate = false; o.matrix.copy(m); scene.add(o); if (!g.boundingBox) g.computeBoundingBox(); box.union(g.boundingBox.clone().applyMatrix4(m)); }
    if (box.isEmpty()) { this.n = 0; return; }
    const c = box.getCenter(new THREE.Vector3()), H = (box.max.y - box.min.y) * .53, W = H * w / h, cam = new THREE.OrthographicCamera(-W, W, H, -H, .1, 200), i = this.views.length;
    const a = (i / (this.n - 1) - .5) * 76 * RAD; cam.position.set(c.x + Math.sin(a) * 60, c.y + 9, c.z + Math.cos(a) * 60); cam.lookAt(c);
    const rt = new THREE.WebGLRenderTarget(w, h), px = new Uint8Array(w * h * 4), old = renderer.getRenderTarget(), cc = renderer.getClearColor(new THREE.Color()), ca = renderer.getClearAlpha(), au = renderer.autoClear, sm = renderer.shadowMap.autoUpdate;
    try { renderer.autoClear = true; renderer.shadowMap.autoUpdate = false; renderer.setClearColor(0, 0); renderer.setRenderTarget(rt); renderer.render(scene, cam); renderer.readRenderTargetPixels(rt, 0, 0, w, h, px); }
    finally { renderer.setRenderTarget(old); renderer.setClearColor(cc, ca); renderer.autoClear = au; renderer.shadowMap.autoUpdate = sm; rt.dispose(); mats.forEach((m) => m.dispose()); }
    const shade = new Uint8Array(w * h), part = new Uint8Array(w * h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const s = ((h - 1 - y) * w + x) * 4, t = y * w + x, id = Math.round(px[s + 1] / 32); part[t] = id; if (!id) continue;
      const same = (dx, dy) => x + dx >= 0 && x + dx < w && s + (dx - dy * w) * 4 >= 0 && s + (dx - dy * w) * 4 < px.length && Math.round(px[s + (dx - dy * w) * 4 + 1] / 32) === id;
      shade[t] = same(1, 0) && same(-1, 0) && same(0, 1) && same(0, -1) ? px[s] : 255;   // 部位交界描亮
    }
    this.views.push({ shade, part });
    if (this.ready) this.set = null;
  }
  // colors：六個部位的 [r,g,b]；t 決定看到哪個角度（來回緩緩轉）
  draw(colors, t) {
    if (!this.views.length) return null;
    const u = .5 + .5 * Math.sin(t * .55), v = this.views[Math.round(u * (this.views.length - 1))], d = this.img.data, sweep = (t * .22 % 1.25) * this.h, w = this.w;
    for (let i = 0, k = 0; i < v.part.length; i++, k += 4) {
      const id = v.part[i]; if (!id) { d[k + 3] = 0; continue; }
      const c = colors[id - 1], y = (i / w) | 0, near = Math.abs(y - sweep), s = v.shade[i] / 255, g = s + (near < 5 ? (1 - near / 5) * .5 : 0);
      d[k] = Math.min(255, c[0] * (.35 + g)); d[k + 1] = Math.min(255, c[1] * (.35 + g)); d[k + 2] = Math.min(255, c[2] * (.35 + g)); d[k + 3] = Math.min(255, 22 + g * 235);
    }
    this.ctx.putImageData(this.img, 0, 0); return this.canvas;
  }
}

// ---------------------------------------------------------------- 雷達底圖：周圍真實的建物與地形。走遠了才重畫
export class GroundMap {
  constructor(size = 640, span = 1560) { this.size = size; this.span = span; this.canvas = document.createElement('canvas'); this.canvas.width = this.canvas.height = size; this.x = NaN; this.key = ''; this.list = []; }
  update(world, x, z, ink) {
    const key = (world.battlefield || '') + ink;
    if (key === this.key && Math.hypot(x - this.x, z - this.z) < 130) return this.canvas;
    this.key = key; this.x = x; this.z = z;
    const c = this.canvas.getContext('2d'), S = this.size, k = S / this.span, r = this.span / 2, px = (v, o) => (v - o + r) * k;
    c.clearRect(0, 0, S, S);
    // 起伏：西北光的陰影圖
    const n = 60, st = this.span / n, H = new Float32Array((n + 1) * (n + 1));
    for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) H[j * (n + 1) + i] = world.height(x - r + i * st, z - r + j * st);
    c.fillStyle = ink;
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const a = H[j * (n + 1) + i], sl = (H[j * (n + 1) + i + 1] - a + H[(j + 1) * (n + 1) + i] - a) / st, v = Math.min(.42, Math.abs(sl) * .5 + Math.max(0, sl) * .35);
      if (v > .02) { c.globalAlpha = v; c.fillRect(i * st * k, j * st * k, st * k + .6, st * k + .6); }
    }
    // 建物：越高回波越亮，朝北與朝西的牆描亮邊
    this.list.length = 0;
    for (const b of world.nearBoxes(x, z, r, this.list)) {
      const w = (b.x1 - b.x0) * k, d = (b.z1 - b.z0) * k; if (w < 1.6 && d < 1.6 || w > S * .8 || d > S * .8 || b.dead) continue;
      const X = px(b.x0, x), Y = px(b.z0, z), h = Math.max(0, (b.top || 0) - world.height((b.x0 + b.x1) / 2, (b.z0 + b.z1) / 2)); if (h < 3) continue;
      c.globalAlpha = Math.min(.44, .13 + h * .0042); c.fillRect(X, Y, w, d);
      c.globalAlpha = Math.min(.95, .34 + h * .008); c.fillRect(X, Y, w, 1.1); c.fillRect(X, Y, 1.1, d);
    }
    c.globalAlpha = 1;
    return this.canvas;
  }
}
