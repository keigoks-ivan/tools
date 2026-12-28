// 第三章「停電」：醫院整棟黑掉。敵人的手電筒在黑裡掃，玩家靠盾牌上的燈往前推；放下盾牌就是關燈，敵人看不到你。
// 這裡管：病房隔間、暗區、手電筒的光束、玩家的燈、撿盾、最後守住和開路。
import * as THREE from 'three';
import { Builder } from './kit.js';
import { furnisher, binders } from './furnish.js';
import { curtain } from './props.js';
import { Shield, SHIELD } from './shield.mjs';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), rr = (a, b) => a + Math.random() * (b - a), clamp = THREE.MathUtils.clamp;
const _a = V(), _b = V(), _c = V(), _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _s = V(), _z = V(0, 0, 1), _n = new THREE.Color();
export const DARK = { x0: -59.75, x1: -36.15, z0: 6.15, z1: 34.1, y1: 7.9 };      // 整棟醫院
export const F2 = 4.3, TOP = 7.72;                                                // 二樓地板、天花板
export const RIOT = [-46.1, -1.15];                                               // 盾牌靠在沙包旁
export const RACKS = [[-57.4, 22.1, F2], [-50.2, 20.1, 0], [-43.9, 19.1, 0]];      // 沿路的備用盾
export const HOLE = { x: -36.2, z: 24.9, half: 1.85, tall: 3.1, hold: 26 };           // 獨眼打穿的東牆；要守多久
export const BEAM = 15, HIDE = 5.5;                                               // 手電筒照得到多遠；關燈時多近才會被發現
export const inDark = (p) => p.x > DARK.x0 && p.x < DARK.x1 && p.z > DARK.z0 && p.z < DARK.z1 && p.y < DARK.y1 && p.y > -1;

// 敵人看得到多遠。lit＝玩家的燈亮著；dot＝玩家在他視線正前方的程度
export const darkSight = (lit, dot, range) => lit ? range : dot > .92 ? Math.min(range, BEAM) : Math.min(range, HIDE);

// 二樓的隔間：[x0, x1, z0, z1]。從西梯上來 → 沿窗邊 → 東側病房 → 西側病房 → 樓梯下去
export const WALLS = [
  [-55.4, -46.2, 15.7, 15.88], [-44.2, -44, 15.7, 15.88], [-55.5, -55.32, 15.88, 18.2], [-59.6, -55.32, 18.2, 18.38],
  [-46.02, -45.84, 15.88, 21], [-45.84, -39.6, 20.9, 21.08], [-37.8, -36.3, 20.9, 21.08],
  [-45.88, -45.7, 21, 29.3], [-45.88, -45.7, 31.1, 34], [-48.4, -45.7, 28.62, 28.8],
  [-48.4, -48.22, 21, 29.3], [-48.4, -48.22, 31.1, 34], [-59.6, -58.3, 20.9, 21.08], [-56.5, -48.22, 20.9, 21.08],
];
// 窗邊的書架之間：一個從南邊過、一個從北邊過，走 S 形
export const BLOCKS = [[-56.15, -55.62, 13.9, 15.7, 1.9], [-52.95, -52.42, 6.35, 8.3, 1.9], [-49.19, -48.66, 13.9, 15.7, 1.9]];
// 一樓：候診區的隔屏、病房中間的隔牆
export const SCREENS = [[-54, -53.86, 6.4, 13.2, 2.3], [-45.75, -45.57, 28.7, 34, 3.58]];

const TEAL = [.028, .066, .064], RAIL = [.11, .13, .12], PAPER = [.7, .7, .66];

function dress(root, mats, solid) {
  const g = new THREE.Group(); g.name = '停電醫院'; g.visible = false; root.add(g);
  const up = new THREE.Group(); up.position.y = F2; g.add(up);
  const a = new Builder(mats, solid), F = furnisher(a, solid);
  const wall = (b, [x0, x1, z0, z1], y0, y1) => {
    b.block('plaster', x0, x1, y0, y1, z0, z1, { struct: true });
    const e = .012, alongX = x1 - x0 > z1 - z0;   // 下半截的防撞漆與扶手
    b.deco('landmarkPaint', x0 - e, x1 + e, y0, y0 + 1.02, z0 - e, z1 + e, { tint: TEAL, skip: 'ny' });
    if (alongX) b.deco('landmarkPaint', x0, x1, y0 + .86, y0 + .98, z0 - .05, z1 + .05, { tint: RAIL }); else b.deco('landmarkPaint', x0 - .05, x1 + .05, y0 + .86, y0 + .98, z0, z1, { tint: RAIL });
  };
  const w = new Builder(mats, solid);
  for (const q of WALLS) wall(w, q, F2, TOP); wall(w, SCREENS[1], 0, SCREENS[1][4]);
  // 門框
  for (const [x, z, half, axis] of [[-45.2, 15.79, 1, 'x'], [-38.7, 20.99, .9, 'x'], [-57.4, 20.99, .9, 'x'], [-45.79, 30.2, .9, 'z'], [-48.31, 30.2, .9, 'z']]) {
    const f = .13;
    if (axis === 'x') { w.deco('landmarkPaint', x - half - .06, x - half + .02, F2, F2 + 2.36, z - f, z + f, { tint: RAIL }); w.deco('landmarkPaint', x + half - .02, x + half + .06, F2, F2 + 2.36, z - f, z + f, { tint: RAIL }); w.block('plaster', x - half, x + half, F2 + 2.3, TOP, z - .09, z + .09, { struct: true }); }
    else { w.deco('landmarkPaint', x - f, x + f, F2, F2 + 2.36, z - half - .06, z - half + .02, { tint: RAIL }); w.deco('landmarkPaint', x - f, x + f, F2, F2 + 2.36, z + half - .02, z + half + .06, { tint: RAIL }); w.block('plaster', x - .09, x + .09, F2 + 2.3, TOP, z - half, z + half, { struct: true }); }
  }
  // 倒下來堵住走道的病歷架
  for (const [x0, x1, z0, z1, h] of BLOCKS) {
    w.block('paint', x0 + .02, x1 - .02, F2, F2 + h, z0, z1, { tint: [.3, .3, .3] });
    for (let i = 0; i < 5; i++) { w.deco('metal', x0 - .03, x1 + .03, F2 + .1 + i * .38, F2 + .16 + i * .38, z0, z1); if (i < 4) binders(w, x0 - .02, x1 + .02, F2 + .17 + i * .38, z0 + .03, z1 - .03, i * 5 - x0); }
  }
  for (const x of [-56.15, -52.95, -49.19]) for (let i = 0; i < 4; i++) binders(w, x - .03, x + .56, 4.5 + i * .38, 8.33, 13.88, i * 3 - x);   // 原本三排架子上的病歷
  { const [x0, x1, z0, z1, h] = SCREENS[0]; w.block('landmarkPaint', x0, x1, 0, 1.1, z0, z1, { tint: TEAL, hitMat: 'metal' }); w.block('glass', x0 + .05, x1 - .05, 1.1, h, z0, z1, { hitMat: 'glass' }); for (let z = z0; z <= z1 + .01; z += (z1 - z0) / 4) w.deco('metal', x0 - .01, x1 + .01, 0, h + .04, z - .025, z + .025); w.deco('metal', x0 - .01, x1 + .01, h, h + .05, z0, z1); }
  // 吊著的天花板板子、垂下來的線
  const seedy = (i) => ((Math.sin(i * 91.7) * 43758.5) % 1 + 1) % 1;
  const drop = (x, y, z, i) => {
    const t = new THREE.BoxGeometry(1.18, .03, .58).rotateZ(.5 + seedy(i) * .7).rotateY(seedy(i + 3) * 3); w.mesh('landmarkPaint', t, x, y - .42, z, 0, { shade: 1, tint: [.3, .3, .27] }); t.dispose();
    for (let k = 0; k < 3; k++) F.tube(x + (k - 1) * .16, y, z + seedy(i + k) * .3, x + (k - 1) * .2 + .08, y - .5 - seedy(i * 3 + k) * .8, z + seedy(i + k) * .4, .007, [.03, .03, .03]);
  };
  [[-53.6, 14.8], [-46.9, 8.2], [-41, 24.2], [-39.2, 29.6], [-52, 25.3], [-55.6, 31.4], [-44.8, 18.7], [-51.6, 18.6]].forEach(([x, z], i) => drop(x, TOP, z, i));
  [[-51.4, 9.2, 4], [-56.2, 12.8, 4], [-47.4, 15.6, 4], [-54.2, 23.4, 3.6], [-50.6, 28.8, 3.6], [-42.6, 21.6, 3.6]].forEach(([x, z, y], i) => drop(x, y, z, i + 20));
  // 地上的紙、碎石膏
  for (let i = 0; i < 130; i++) {
    const hi = i % 5 < 3, x = -59 + seedy(i) * 22.4, z = 7 + seedy(i + 50) * 26, y = hi ? F2 : 0; if (hi && x > -48.3 && x < -45.6 && z > 20.8 && z < 28.9 || hi && x < -57 && z > 11.4 && z < 16 || x > -43.9 && z < 18.4) continue;
    if (i % 3) w.obox('canvas', x, y + .035, z, .1, .002, .145, seedy(i + 9) * 6, { solid: false, tint: PAPER }); else { const q = new THREE.BoxGeometry(.12 + seedy(i + 4) * .2, .04, .1 + seedy(i + 6) * .16); w.mesh('plaster', q, x, y + .05, z, seedy(i + 2) * 6, { shade: 1 }); q.dispose(); }
  }
  // 一樓：推床、輪椅、點滴架
  const drip = (f, x, z) => { f.tube(x, .05, z, x, 1.86, z, .013); for (let k = 0; k < 4; k++) { const q = k * 1.57; f.tube(x, .09, z, x + Math.cos(q) * .27, .05, z + Math.sin(q) * .27, .011); } f.tube(x - .13, 1.86, z, x + .13, 1.86, z, .008); f.rb(f.PAINT, x + .07, x + .17, 1.5, 1.8, z - .02, z + .02, .02, [.34, .4, .4]); f.tube(x + .12, 1.5, z, x + .05, .9, z + .05, .004, [.3, .34, .34]); };
  const chair = (f, b, x, z, ry) => {
    const c = Math.cos(ry), s = Math.sin(ry), at = (u, v) => [x + u * c + v * s, z - u * s + v * c];
    for (const e of [-1, 1]) { const [wx, wz] = at(e * .29, -.05); const ring = new THREE.TorusGeometry(.29, .018, 6, 20).rotateY(Math.PI / 2); b.mesh(f.PAINT, ring, wx, .3, wz, ry, { shade: 1, tint: [.02, .02, .02] }); ring.dispose(); const [ax, az] = at(e * .24, .32), [bx, bz] = at(e * .24, -.24); f.tube(ax, .5, az, bx, .5, bz, .012); f.tube(bx, .3, bz, bx, .98, bz, .012); f.tube(ax, .12, az, ax, .5, az, .012); }
    const seat = new THREE.BoxGeometry(.46, .03, .44), back = new THREE.BoxGeometry(.46, .42, .025); const [bx, bz] = at(0, -.24); b.mesh(f.PAINT, seat, x, .49, z, ry, { shade: 1, tint: [.03, .06, .09] }); b.mesh(f.PAINT, back, bx, .74, bz, ry, { shade: 1, tint: [.03, .06, .09] }); seat.dispose(); back.dispose();
  };
  F.trolley(-55.9, -55, 15.7, 17.8); chair(F, a, -51.2, 9.6, .7); chair(F, a, -56.8, 19.8, 2.4); drip(F, -53.2, 32.2); drip(F, -40.9, 32.6); drip(F, -47.2, 19.3);
  F.trolley(-58.9, -58, 21.4, 23.5); F.cabinet(-59.5, -59, 28, 30.4, 1.6, { side: 'x1', rows: 4, n: 3 });
  // 二樓病房：床、隔簾、櫃子（家具先放在 y＝0，整組抬上去）
  const c = new Builder(mats, solid), H = furnisher(c, solid), upFrom = solid.list.length;
  for (const [x, z] of [[-44.4, 31.8], [-42, 31.8], [-39.6, 31.8], [-37.2, 31.8], [-44.6, 23.4], [-42.2, 23.4], [-58.8, 31.8], [-56.2, 31.8], [-53.6, 31.8], [-51, 31.8], [-53.4, 22.4], [-50.8, 22.4]]) {
    const odd = Math.sin(x * 7 + z) > 0; H.bed(x, z - 1, z + 1, { made: odd });
    if (z > 30) { c.mesh('canvas', curtain(2.6, 2.2), x + 1.2, .25, z - .2, 0, { shade: .95, tint: [.3, .4, .38] }); H.tube(x + 1.2, 2.45, z - 1.6, x + 1.2, 2.45, z + 1.1, .014); }
    if (odd) drip(H, x + .75, z + .7); else H.cabinet(x + .62, x + 1.02, z + .5, z + .95, .72, { side: 'z0', rows: 3 });
  }
  // 房間中間擋視線的矮櫃與推床
  H.cabinet(-44.2, -40.6, 26.7, 27.2, 1.32, { side: 'z0', rows: 3, n: 5 }); H.cabinet(-55.8, -51, 26.6, 27.1, 1.32, { side: 'z1', rows: 3, n: 6 });
  H.trolley(-37.3, -36.4, 18.5, 20.6); chair(H, c, -38, 24.6, 1.2); chair(H, c, -56.8, 24.4, -.6); chair(H, c, -50.2, 17.2, 2.2); H.counter(-54.4, -51.2, 18.8, 19.7, 1.1, { back: 'z1', tint: [.1, .17, .16] });
  for (let i = upFrom; i < solid.list.length; i++) { const b = solid.list[i]; b.y0 += F2; b.y1 += F2; }
  // 還有電的東西：緊急出口燈、心電圖、地腳燈（不受停電影響，用自己的材質）
  const live = new THREE.MeshBasicMaterial({ vertexColors: true }), on = new Builder({ live }, solid);
  const green = [.12, 1.5, .62], ice = [.2, 1.3, 1.6];
  for (const [x, y, z, ry] of [[-45.2, F2 + 2.62, 15.6, 0], [-38.7, F2 + 2.62, 20.8, 0], [-45.6, F2 + 2.62, 30.2, 1], [-57.4, F2 + 2.62, 21.18, 0], [-47, F2 + 2.55, 20.7, 0], [-58.3, 3.2, 11.5, 0], [-48, 2.7, 17.86, 0]])
    if (ry) on.deco('live', x - .02, x + .02, y - .1, y + .1, z - .3, z + .3, { tint: green }); else on.deco('live', x - .3, x + .3, y - .1, y + .1, z - .02, z + .02, { tint: green });
  for (const [x, y, z] of [[-42.75, F2, 32.7], [-55.1, F2, 32.7], [-52.2, F2, 23.1], [-55.8, 0, 33.4], [-43.6, 0, 33.4]]) {
    F.rb(F.PAINT, x - .2, x + .2, y + 1.05, y + 1.38, z - .02, z + .1, .015, [.02, .024, .026]); F.tube(x, y + .05, z + .05, x, y + 1.05, z + .05, .014);
    for (let i = 0; i < 12; i++) { const u = x - .16 + i * .027, h = [0, 0, .01, 0, .02, -.02, .1, -.05, 0, .02, 0, 0][i]; on.deco('live', u, u + .024, y + 1.2 + h - .004, y + 1.2 + h + .006, z - .028, z - .022, { tint: i % 12 === 6 ? [.6, 2.4, 1.2] : green }); }
  }
  for (const s of [w, a, on]) s.build(g); c.build(up);
  g.traverse((o) => { if (o.isMesh && o.material !== live) o.receiveShadow = true; o.castShadow = false; });
  // 東側出口的鐵捲門一直關著；出口是獨眼在旁邊打穿的洞
  const d = new Builder(mats, solid), gate = new THREE.Group(); gate.name = '東側鐵捲門'; g.add(gate);
  for (let y = 0; y < 2.5; y += .125) d.deco('corr', -36.42, -36.36, y, y + .118, 26.9, 29.1); d.deco('hazard', -36.44, -36.42, .9, 1.1, 26.9, 29.1); d.build(gate); g.userData.gate = gate;
  g.userData.lock = solid.add({ x0: -36.45, x1: -36.2, y0: 0, y1: 2.6, z0: 26.9, z1: 29.1, mat: 'metal' });
  return g;
}

// 手電筒的光束：每個敵人一支，全部一次畫完
function torches(scene, max) {
  const cone = new THREE.CylinderGeometry(1, .03, 1, 20, 5, true).rotateX(Math.PI / 2).translate(0, 0, .5);
  const mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    vertexShader: 'varying float vL;varying float vF;varying vec3 vC;void main(){vL=position.z;vC=instanceColor;mat4 m=modelViewMatrix*instanceMatrix;vec4 p=m*vec4(position,1.);vec3 n=normalize(mat3(m)*vec3(position.xy,0.));vF=abs(dot(n,normalize(-p.xyz)));gl_Position=projectionMatrix*p;}',
    fragmentShader: 'varying float vL;varying float vF;varying vec3 vC;void main(){float a=.15*pow(vF,1.8)*mix(1.,.1,sqrt(vL))*smoothstep(1.,.8,vL);gl_FragColor=vec4(vC*a,a);}' });
  const disc = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -2,
    vertexShader: 'varying vec2 vP;varying vec3 vC;void main(){vP=position.xy;vC=instanceColor;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}',
    fragmentShader: 'varying vec2 vP;varying vec3 vC;void main(){float r=length(vP);float a=exp(-r*r*5.)*(1.-smoothstep(.8,1.,r));gl_FragColor=vec4(vC*a,a);}' });
  const make = (geo, m, order) => { const q = new THREE.InstancedMesh(geo, m, max); q.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(max * 3), 3); q.count = 0; q.frustumCulled = false; q.userData.noAO = true; q.renderOrder = order; q.castShadow = q.receiveShadow = false; scene.add(q); return q; };
  const quad = new THREE.CircleGeometry(1, 20), beam = make(cone, mat, 6), spot = make(quad, disc, 5), glare = make(quad, disc, 7); beam.name = '手電筒';
  const put = (q, i, p, r, s, c) => { q.setMatrixAt(i, _m.compose(p, r, s)); q.setColorAt(i, c); };
  return {
    beam, spot, glare,
    begin() { this.n = 0; },
    // from→dir；len＝照到牆的距離；k＝亮度；face＝有沒有直射鏡頭（0～1）
    add(from, dir, len, k, face, camera) {
      const i = this.n; if (i >= max) return; this.n++;
      _n.setRGB(1, .93, .78).multiplyScalar(k); const r = .2 * len;
      _q.setFromUnitVectors(_z, dir); put(beam, i, from, _q, _s.set(r, r, len), _n);
      put(spot, i, _a.copy(from).addScaledVector(dir, len - .05), _q.setFromUnitVectors(_z, _b.copy(dir).negate()), _s.set(r * 1.2, r * 1.2, 1), _n.multiplyScalar(.35));
      _n.setRGB(1, .93, .78).multiplyScalar(k * (.3 + 1.5 * face)); put(glare, i, from, camera.quaternion, _s.setScalar(.06 + .3 * face), _n);
    },
    end() { for (const q of [beam, spot, glare]) { q.count = this.n; q.visible = this.n > 0; if (this.n) { q.instanceMatrix.needsUpdate = true; q.instanceColor.needsUpdate = true; } } },
  };
}

export function createBlackout(root, mats, solid, lights, lamp) {
  let scene = root; while (scene.parent) scene = scene.parent;
  const mine = lights.filter((L) => inDark(L.p)).map((L) => [L, L.i]);
  const glow = [0, 1, 2].map(() => { const L = { p: V(0, -50, 0), c: 0xffecc8, i: 0, d: 8 }; lights.push(L); return L; });   // 最近的三支手電筒真的照亮牆面
  const alarm = [[-52, 3.2, 21], [-41, 3.2, 25]].map(([x, y, z]) => { const L = { p: V(x, y, z), c: 0xff2a14, i: 0, d: 13 }; lights.push(L); return L; });
  let group = null, boxes = [], fan = null, prop = null, live = false, level = 0, want = 0, t = 0, flick = 0, power = 0, hold = 0, open = false, racks = false, G = null, boost = 0, beepT = 0;
  const near = [], state = new WeakMap();
  function build() {
    if (group) return; const n = solid.list.length; group = dress(root, mats, solid); boxes = solid.list.slice(n); fan = torches(scene, 24);
    prop = new Shield(SHIELD.player); prop.root.position.set(RIOT[0], .6, RIOT[1]); prop.root.rotation.set(-.22, -1.2, .06, 'YXZ'); prop.root.name = '停電・盾牌'; root.add(prop.root);
  }
  const set = (on) => { for (const b of boxes) b.dead = !on; if (group) group.visible = on; };
  function apply() { const v = G?.lightVolume; if (v?.knob) { v.knob.z = level * .95; } for (const [L, i] of mine) L.i = i * (1 - level); }
  function hide() { live = false; if (group) set(false); if (prop) prop.root.visible = false; level = want = 0; apply(); for (const L of [...glow, ...alarm]) L.i = 0; if (fan) { fan.begin(); fan.end(); } lamp.intensity = 0; if (G) G.dark = null; }
  function prepare(g) { G = g; build(); wire(); }
  // 暗區接到光照格點；天花板的燈片也跟著熄
  let wired = false;
  function wire() {
    const v = G.lightVolume; if (wired || !v) return; wired = true; Object.assign(v.dark, { x: DARK.x0, y: DARK.x1, z: DARK.z0, w: DARK.z1 });
    const m = mats.lamp; m.onBeforeCompile = (s) => {
      s.uniforms.lightKnob = { value: v.knob }; s.uniforms.lightDark = { value: v.dark };
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vAt;').replace('#include <project_vertex>', '#include <project_vertex>\nvAt = ( modelMatrix * vec4( transformed, 1.0 ) ).xyz;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vAt; uniform vec3 lightKnob; uniform vec4 lightDark;').replace('#include <opaque_fragment>', '#include <opaque_fragment>\ngl_FragColor.rgb *= 1.0 - lightKnob.z * step( lightDark.x, vAt.x ) * step( vAt.x, lightDark.y ) * step( lightDark.z, vAt.z ) * step( vAt.z, lightDark.w ) * step( vAt.y, 7.9 ) * step( -0.5, vAt.y );');
    }; m.customProgramCacheKey = () => 'lamp-dark-1'; m.needsUpdate = true;
  }
  function reset(g, chapter, done) {
    if (live) hide(); G = g; if (chapter !== 3) return;
    prepare(g); live = true; set(true); t = flick = power = hold = boost = 0; racks = called = false;
    const s = G.journeyState; if (done.has('H3')) s.dark = true; open = !!s.wallOpen; redo = open;
    prop.root.visible = !s.dark; level = want = s.dark && !done.has('KEY') ? 1 : done.has('KEY') ? .55 : 0; power = done.has('KEY') ? 1 : 0; apply();
    G.dark = { sight, dazzle }; late = s.dark;
  }
  const equip = () => { const g = G.guard; if (g && !g.shield) g.carry(new Shield(SHIELD.player)); };
  // 拿起盾牌的瞬間整區停電
  function take(g) {
    G = g; const s = G.journeyState; if (s.dark) return; s.dark = true; if (!live) return; prop.root.visible = false; equip();
    const p = V(-40, 6.6, 5.2); G.destruct.explode(p, .9); G.fx.flash(p, new THREE.Color(.5, .8, 1), 300, 40, .5); G.shake(.5); want = 1; flick = 1.5; G.audio.explosion(p, .8);
    G.hud.note(G.input?.touch?.on ? '盾牌有燈：放下就關燈' : '盾牌有燈：按 4 放下就關燈', '#b9d6dc');
  }
  const lit = () => { const g = G.guard; if (level < .5 || !inDark(G.player.pos)) return false; return g?.shield ? g.up : G.player.crouchK < .5; };
  function sight(e, dot, range) { if (level < .5 || !inDark(G.player.pos) || !inDark(e.pos)) return range; return darkSight(lit(), dot, range); }
  // 近距離正對著盾牌的燈：看不清楚，準度變差
  function dazzle(e) { const g = G?.guard; if (!g?.up || level < .5 || !inDark(e.pos)) return 1; _a.subVectors(e.pos, G.player.pos); const L = _a.length(); return L < 12 && (_a.x * Math.sin(G.player.yaw) + _a.z * Math.cos(G.player.yaw)) / L > .86 ? 2.4 : 1; }
  // 盾牌的強光：正面的敵人全部閃瞎
  function burst(g, from, yaw) {
    G = g; if (live) boost = 1; const d = V(Math.sin(yaw), 0, Math.cos(yaw));
    for (const e of G.enemies) {
      if (e.dead || !e.s || Math.abs(e.pos.y - from.y) > 2) continue; _a.subVectors(e.pos, from).setY(0); const L = _a.length(); if (L > 12 || L > .5 && _a.dot(d) / L < .72) continue;
      if (!G.solid.sees(G.playerEye, e.s.headPos(_b))) continue; e.stagger = Math.max(e.stagger || 0, e.type === 'heavy' ? 1 : 1.9); e.stagV = d.clone().multiplyScalar(.5); e.burst = 0; e.aimT = 0; e.alert(from, 1);
    }
  }
  function torchlight(dt) {
    fan.begin(); near.length = 0; const cam = G.camera, on = level > .25;
    if (on) for (const e of G.enemies) {
      if (!e.s || !inDark(e.pos) || e.pos.distanceToSquared(G.player.pos) > 46 * 46) continue;
      let q = state.get(e); if (!q) state.set(e, (q = { k: 1, len: 6, cd: rr(0, .12), yaw: e.s.aimYaw, sway: rr(0, 6), n: V(0, 0, 1) }));
      q.k += ((e.dead ? 0 : 1) - q.k) * (1 - Math.exp(-(e.dead ? 3 : 8) * dt)); if (q.k < .04) continue;
      const calm = e.state !== 'combat', yaw = e.s.aimYaw + (calm ? Math.sin(t * .9 + q.sway) * .42 : Math.sin(t * 5 + q.sway) * .02), pitch = calm ? -.16 + Math.sin(t * .6 + q.sway) * .08 : -.05;
      const from = e.s.headPos(V()); from.y -= .24; from.x += Math.sin(yaw) * .24; from.z += Math.cos(yaw) * .24; const dir = V(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch) + (e.dead ? -.5 : 0), Math.cos(yaw) * Math.cos(pitch)).normalize();
      if ((q.cd -= dt) < 0) { q.cd = .1; const h = G.solid.ray(from, dir, BEAM); q.to = h ? h.t : BEAM; }
      q.len += ((q.to ?? 6) - q.len) * (1 - Math.exp(-20 * dt)); _c.subVectors(cam.position, from); const D = _c.length(); const face = clamp((_c.dot(dir) / D - .8) / .2, 0, 1) ** 2;
      fan.add(from, dir, Math.max(.6, q.len), q.k * level, face, cam); near.push({ d: D, p: from.clone().addScaledVector(dir, Math.max(.4, q.len - .7)), k: q.k, len: q.len });
    }
    fan.end(); near.sort((x, y) => x.d - y.d);
    glow.forEach((L, i) => { const n = near[i]; if (!n) { L.i = 0; return; } L.p.copy(n.p); L.i = 15 * n.k * level * (.5 + Math.min(1, n.len / 8)); });
  }
  // 玩家的燈：盾牌舉著很亮，沒盾時是槍燈，蹲下就關
  function headlamp(dt, busy) {
    boost = Math.max(0, boost - dt * 3.4); const shield = !!G.guard?.shield, k = lit() && !G.scout.active ? 1 : 0, cam = G.camera;
    power2 += (k - power2) * (1 - Math.exp(-16 * dt)); if (power2 < .01 && boost < .01) { if (!busy) lamp.intensity = 0; return; }
    cam.getWorldDirection(_a); lamp.position.copy(cam.position).addScaledVector(_a, .15); lamp.position.y -= .12; lamp.target.position.copy(cam.position).addScaledVector(_a, 9); lamp.target.updateMatrixWorld();
    lamp.color.setRGB(.86, .95, 1); lamp.angle = shield ? .66 : .44; lamp.penumbra = 1; lamp.distance = 34;
    // 照到近的牆或人就調暗，不要一片死白
    if ((probe -= dt) < 0) { probe = .06; const h = G.solid.ray(cam.position, _a, 24); far = h ? h.t : 24; for (const e of G.enemies) { if (e.dead || !e.s) continue; _b.copy(e.pos).setY(e.pos.y + 1.2).sub(cam.position); const L = _b.length(); if (L < far && _b.dot(_a) / L > .9) far = L; } }
    reach += (far - reach) * (1 - Math.exp(-14 * dt)); const d2 = Math.max(.5, reach) ** 2;
    lamp.intensity = power2 * Math.min(shield ? 170 : 120, 2 + d2 * 3.4) + boost * Math.min(900, 40 + d2 * 26);
  }
  let redo = false, power2 = 0, probe = 0, far = 10, reach = 10, called = false, late = false;
  function restore(g) { G = g; want = .55; power = 1; flick = 1.1; hold = 0; G.audio.door?.(V(-48, 2, 18)); }
  function update(dt, g, done, watch) {
    if (!live) return; G = g; t += dt; flick = Math.max(0, flick - dt); const s = G.journeyState;
    if (redo && t > .1) { redo = false; G.destruct.smash(V(HOLE.x + .1, 1.4, HOLE.z), V(-1, 0, 0), HOLE.half, HOLE.tall, .02, true); }   // 讀檔回來，牆已經破了
    if (late && t > .25) { late = false; equip(); }
    if (!s.dark && prop) prop.root.visible = true;
    if (s.dark && !racks && t > .2) { racks = true; for (const [x, z, y] of RACKS) { const q = new Shield(SHIELD.player); q.root.position.set(x, y + .13, z); q.root.rotation.set(-Math.PI / 2, 0, x); G.scene.add(q.root); G.shieldYard.items.push({ shield: q, p: V(x, y + .115, z), from: V(x, y + .13, z), t: 1 }); } }
    if (done.has('KEY') && !power) restore(G);
    level += (want - level) * (1 - Math.exp(-7 * dt)); if (flick > 0) level = clamp(want - (Math.sin(t * 47) > .2 ? .8 : 0) * (flick > .25 ? 1 : 0), 0, 1);
    alarm.forEach((L, i) => { L.i = power * 34 * Math.max(0, Math.sin(t * 5.2 + i * 2)) ** 2; });
    if (power && !open && !G.player.dead) { hold += dt; if (hold > HOLE.hold && !called) { called = true; watch.smash(G, V(HOLE.x, 2.1, HOLE.z), breakOut); } }
    if (level > .5 && inDark(G.player.pos) && (beepT -= dt) < 0) { beepT = 1.05; for (const [x, y, z] of [[-42.75, F2 + 1.2, 32.7], [-55.1, F2 + 1.2, 32.7], [-55.8, 1.2, 33.4]]) if (_a.set(x, y, z).distanceTo(G.playerEye) < 9) { G.audio.heartbeat?.(_a.clone()); break; } }
    apply(); torchlight(dt); headlamp(dt, watch.active);
  }
  // 獨眼一拳打穿東牆，變成出口
  function breakOut() {
    open = G.journeyState.wallOpen = true; const c = V(HOLE.x, 1.5, HOLE.z);
    G.destruct.smash(V(HOLE.x + .1, 1.4, HOLE.z), V(-1, 0, 0), HOLE.half, HOLE.tall, .02, true);
    G.destruct.explode(V(HOLE.x + 1, 1.2, HOLE.z), 1.5); G.audio.collapse?.(c, .9, 1.2); G.shake(1.3); flick = .8;
    for (let i = 0; i < 34; i++) G.destruct.debris.spawn(V(HOLE.x, rr(.2, 3), HOLE.z + rr(-2, 2)), V(rr(-9, -2), rr(1, 5), rr(-3, 3)), 'concrete', rr(.2, .75), 14);
    for (let i = 0; i < 16; i++) G.fx.puff(V(HOLE.x - rr(0, 3), rr(.3, 3), HOLE.z + rr(-2.4, 2.4)), [.5, .47, .42], 3.4);
  }
  return { dazzle, prepare, reset, update, hide, take, burst, get level() { return level; }, get lit() { return live && lit(); }, wallOpen: () => open || !!G?.journeyState.wallOpen, get group() { return group; }, get boxes() { return boxes; }, get hold() { return hold; } };
}
