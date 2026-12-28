// 第 6 關：整座煉製廠連環爆。打倒守備隊長之後主油槽炸開，火牆沿著來時的路一路追出來，只能往回飛
//   追的速度跟著你調：全速飛一定跑得贏，撞到東西、停下來開火就會被咬到（扣血、往前炸飛，不會直接死）
//   s＝離總站跑了幾公尺；路線是原本的路線倒過來
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const BLAZE = {
  start: 60, exit: 150, gap: 150, eq: 82, base: 118, gain: .5, min: 92, max: 205,   // gap＝起跑時火離你多遠；eq＝追到這麼近時速度等於 base＋14
  burn: 1250, back: 78, grace: 1.6, side: 34, high: 95,                             // burn＝被火咬到扣多少；back＝咬完退回幾公尺；grace＝幾秒內不再扣
  intro: 5.2, outro: 5.4,
  hit: { r: 8.5, dmg: 700, slow: .42 },
  // 倒下來的東西：s＝在哪裡、side＝從哪一側倒、lean＝停在幾弧度（1.57＝橫躺）、h＝多長
  falls: [{ s: 420, side: 1, lean: 1.02, h: 86 }, { s: 720, side: -1, lean: .98, h: 90 }, { s: 1010, side: 1, lean: 1.3, h: 96 }, { s: 1080, side: -1, lean: .78, h: 82 }, { s: 1420, side: -1, lean: 1.05, h: 90 },
    { s: 1740, side: 1, lean: .9, h: 92 }, { s: 1800, side: -1, lean: 1.28, h: 88 }, { s: 2130, side: 1, lean: 1.02, h: 90 }, { s: 2420, side: -1, lean: 1.12, h: 94 }, { s: 2490, side: 1, lean: .82, h: 84 }, { s: 2820, side: -1, lean: 1, h: 90 }],
  lead: 250, fall: 1.25,          // 飛到前面幾公尺時開始倒、倒多久
  jets: [560, 900, 1250, 1580, 1960, 2290, 2650, 2960], jet: { r: 11, warn: 1.1, dmg: 420, lead: 230 },   // 地面噴出來的火柱
  prey: [330, 640, 1150, 1330, 1660, 2050, 2350, 2700],                                                    // 跟你一起逃命的敵機
};
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = THREE.MathUtils.clamp, lerp = THREE.MathUtils.lerp, UP = V(0, 1, 0);
const ease = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, rr = (a, b) => a + Math.random() * (b - a), wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const _a = V(), _b = V(), _c = V(), _d = V(), FIRE = new THREE.Color(2.2, .8, .22), _haze = new THREE.Color(.62, .22, .07);

// 倒過來的路線：pts＝原路線的點（有累計里程 s）
export function escapePath(pts) {
  const R = pts.slice().reverse().map((p) => ({ x: p.x, z: p.z, s: 0 })); for (let i = 1; i < R.length; i++) R[i].s = R[i - 1].s + Math.hypot(R[i].x - R[i - 1].x, R[i].z - R[i - 1].z);
  return { P: R, len: R.at(-1).s };
}
export function pathAt(E, s, out = {}) {
  const P = E.P; s = clamp(s, 0, E.len); let i = 1; while (i < P.length - 1 && P[i].s < s) i++; const a = P[i - 1], b = P[i], L = b.s - a.s || 1, k = (s - a.s) / L;
  out.x = a.x + (b.x - a.x) * k; out.z = a.z + (b.z - a.z) * k; out.dx = (b.x - a.x) / L; out.dz = (b.z - a.z) / L; return out;
}
// 目前跑到哪裡：只在附近找，免得轉角跳到別段
export function progress(E, x, z, from) {
  let best = from, bd = 1e9; const P = E.P;
  for (let i = 1; i < P.length; i++) { const a = P[i - 1], b = P[i], L = b.s - a.s || 1, k = clamp(((x - a.x) * (b.x - a.x) + (z - a.z) * (b.z - a.z)) / (L * L), 0, 1), s = a.s + L * k; if (s < from - 160 || s > from + 420) continue; const d = Math.hypot(x - a.x - (b.x - a.x) * k, z - a.z - (b.z - a.z) * k) + Math.abs(s - from) * .02; if (d < bd) { bd = d; best = s; } }
  return best;
}
// 火牆速度：離得遠就追快一點，咬上來就放慢
export function chaseSpeed(gap, K = BLAZE) { return clamp(K.base + 14 + (gap - K.eq) * K.gain, K.min, K.max); }
// 倒下的塔：t 秒時的傾角
export function fallAngle(t, lean, K = BLAZE) { const k = clamp(t / K.fall, 0, 1); return lean * k * k + (k >= 1 ? .035 * Math.exp(-(t - K.fall) * 5) * Math.sin((t - K.fall) * 22) : 0); }
export function segDist(p, a, b) { const x = b.x - a.x, y = b.y - a.y, z = b.z - a.z, k = clamp(((p.x - a.x) * x + (p.y - a.y) * y + (p.z - a.z) * z) / (x * x + y * y + z * z || 1), 0, 1); return Math.hypot(p.x - a.x - x * k, p.y - a.y - y * k, p.z - a.z - z * k); }

// 火牆：一道往前捲的弧面，外緣撕裂、裡面翻騰；不受霧影響
function fireWall() {
  const g = new THREE.CylinderGeometry(118, 134, 128, 40, 14, true, -1.15, 2.3); g.translate(0, 58, -96);
  const m = new THREE.ShaderMaterial({ transparent: true, side: THREE.DoubleSide, depthWrite: false, uniforms: { t: { value: 0 }, k: { value: 0 } },
    vertexShader: 'varying vec2 u;varying vec3 w;uniform float t;float h(vec3 p){return sin(p.x*.071+t*2.1)*sin(p.y*.083-t*3.)*sin(p.z*.06+t*1.3);}void main(){u=uv;vec3 p=position;p+=normal*(h(p)*13.+sin(p.y*.21-t*6.)*2.5);p.z+=(1.-uv.y)*22.;vec4 q=modelViewMatrix*vec4(p,1.);w=q.xyz;gl_Position=projectionMatrix*q;}',
    fragmentShader: `varying vec2 u;varying vec3 w;uniform float t,k;
      float q(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
      float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(q(i),q(i+vec2(1,0)),f.x),mix(q(i+vec2(0,1)),q(i+vec2(1,1)),f.x),f.y);}
      float f(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*n(p);p=p*2.03+vec2(1.7,9.2);a*=.5;}return s;}
      void main(){vec2 p=vec2(u.x*9.,u.y*4.2);float a=f(p+vec2(0.,-t*1.5)),b=f(p*1.7+vec2(a*2.4,-t*2.6)),v=a*.55+b*.75;
        float heat=clamp(v*1.55-u.y*.62+.12,0.,1.3);vec3 c=mix(vec3(.035,.02,.016),vec3(.95,.13,.015),smoothstep(.22,.55,heat));c=mix(c,vec3(1.35,.42,.06),smoothstep(.52,.8,heat));c=mix(c,vec3(1.9,1.1,.42),smoothstep(.92,1.2,heat));
        float g=min(u.x,1.-u.x)-.16*a;float e=smoothstep(0.,.2,g)*(1.-smoothstep(.62+.3*a,.99,u.y));e*=smoothstep(.04,.42,abs(dot(normalize(cross(dFdx(w),dFdy(w))),normalize(w))));   // 側著看的邊淡掉，才不像布簾
        gl_FragColor=vec4(c,clamp(e*(.55+v),0.,1.)*k);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` });
  const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = 6; o.name = '火牆'; return o;
}
// 罩住天空的濃煙：靠地平線最厚、底部映著火光，後方比前方紅
function smokeDome() {
  const g = new THREE.SphereGeometry(1500, 40, 20, 0, Math.PI * 2, 0, Math.PI * .56);
  const m = new THREE.ShaderMaterial({ transparent: true, side: THREE.BackSide, depthWrite: false, uniforms: { t: { value: 0 }, k: { value: 0 }, b: { value: new THREE.Vector2(0, 1) } },
    vertexShader: 'varying vec3 d;void main(){d=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec3 d;uniform float t,k;uniform vec2 b;
      float q(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
      float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(q(i),q(i+vec2(1,0)),f.x),mix(q(i+vec2(0,1)),q(i+vec2(1,1)),f.x),f.y);}
      float f(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*n(p);p=p*2.03+vec2(1.7,9.2);a*=.5;}return s;}
      void main(){vec3 v=normalize(d);float h=max(v.y,0.);vec2 p=v.xz/(h+.22)*1.5;float a=f(p+vec2(t*.05,0.)),c=f(p*2.1+vec2(a*2.2,-t*.07)),s=smoothstep(.22,.72,a*.5+c*.6);
        float r=.5+.5*dot(normalize(v.xz+1e-5),b),low=exp(-h*3.6);vec3 col=mix(vec3(.045,.03,.027),vec3(.3,.105,.035),s*.55+low*.5);col+=vec3(1.1,.28,.04)*low*(.22+.7*r*r)*(.45+.75*c);
        gl_FragColor=vec4(col,k*clamp(.42+.4*s+.5*low,0.,.94));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` });
  const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = -5; o.name = '濃煙'; return o;
}
// 會倒的塔：精餾塔那種一節一節的鋼筒，底部燒紅
function column(h) {
  const G = [], add = (g, y, c) => { g.translate(0, y, 0); const n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const e = Math.max(0, 1 - g.attributes.position.getY(i) / 16); a[i * 3] = c[0] + 1.5 * e * e; a[i * 3 + 1] = c[1] + .34 * e * e; a[i * 3 + 2] = c[2] + .05 * e * e; } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); G.push(g.index ? g.toNonIndexed() : g); };
  const zinc = [.42, .45, .46], steel = [.15, .17, .18], orange = [.72, .2, .05];
  add(new THREE.CylinderGeometry(4.4, 5.2, h, 20, 10), h / 2, zinc); add(new THREE.ConeGeometry(4.4, 4, 20), h + 2, steel);
  for (let y = 9; y < h; y += 11) { add(new THREE.CylinderGeometry(6.6, 6.6, .9, 18), y, steel); add(new THREE.TorusGeometry(6.5, .16, 5, 22).rotateX(Math.PI / 2), y + 1.7, orange); for (let k = 0; k < 9; k++) add(new THREE.BoxGeometry(.18, 1.7, .18).translate(Math.cos(k * .698) * 6.5, 0, Math.sin(k * .698) * 6.5), y + .9, steel); }
  for (const s of [-1, 1]) add(new THREE.CylinderGeometry(.6, .6, h - 4, 8).translate(s * 5.7, 0, 2.6), h / 2, s > 0 ? orange : steel);
  for (let y = 3; y < h - 4; y += 2.2) add(new THREE.BoxGeometry(1.8, .16, .16).translate(0, 0, 6.1), y, steel);
  const g = mergeGeometries(G); g.computeVertexNormals(); return g;
}

export class BlazeRun {
  constructor(enc) {
    this.enc = enc; this.C = enc.C; this.on = false; this.film = true; this.live = false; this.done = false; this.t = 0; this.s = 0; this.f = 0; this.gap = BLAZE.gap; this.shake = 0; this.eaten = 0; this.gauges = []; this.waypoints = []; this.fired = new Set();
    this.E = escapePath(enc.E.pts); this.phase = null; this.grace = 0; this.bits = []; this.mirror = null; this.tick = this.side = this.boomT = 0;
  }
  get score() { return this.phase ? 'blaze' : null; }
  get objective() { return { title: this.t < 5 ? '按住 Shift 往回飛！' : '往回飛！', hint: '' }; }
  at(s, off = 0, y = 0, out = V()) { const q = pathAt(this.E, s, this._q ||= {}); return out.set(q.x - q.dz * off, y, q.z + q.dx * off); }
  once(k, t, fn) { if (this.t >= t && !this.fired.has(k)) { this.fired.add(k); fn(); } }

  // 塔、火牆先建好、先畫過一次，開跑時不卡
  build() {
    if (this.root) return; const C = this.C, w = C.world, r = this.root = new THREE.Group(); r.name = '連環爆'; const mat = this.mat = new THREE.MeshStandardMaterial({ vertexColors: true, metalness: .55, roughness: .55, emissive: 0x2a0d04, emissiveIntensity: .5 });
    this.wall = fireWall(); this.dome = smokeDome(); r.add(this.wall, this.dome); this.geo = {};
    this.falls = BLAZE.falls.map((F) => {
      const at = this.at(F.s, F.side * 40), q = pathAt(this.E, F.s), g = this.geo[F.h] ||= column(F.h), m = new THREE.Mesh(g, mat); m.castShadow = true; at.y = w.height(at.x, at.z) - 2; m.position.copy(at);
      // 倒的方向：橫過道路，稍微朝來的人這邊
      const across = V(q.dz * F.side, 0, -q.dx * F.side).addScaledVector(V(q.dx, 0, q.dz), -.18).normalize(); r.add(m); return { ...F, m, at, axis: V().crossVectors(UP, across).normalize(), across, t: -1, a: V(), b: V(), hit: false, seen: false };
    });
    this.jets = BLAZE.jets.map((s, i) => ({ s, off: (i % 3 - 1) * 17, t: -1 })); C.scene.add(r); this.dome.visible = false; this.wall.position.copy(this.at(0)); this.wall.material.uniforms.k.value = 0;
  }
  dispose() { if (this.fog0) this.haze(0); this.root?.removeFromParent(); for (const g of Object.values(this.geo || {})) g.dispose(); this.wall?.geometry.dispose(); this.wall?.material.dispose(); this.dome?.geometry.dispose(); this.dome?.material.dispose(); this.mat?.dispose(); this.ballM?.dispose(); this.balls = null; this.root = null; this.mirror = null; }

  // 回傳 true＝逃出去了
  update(dt) {
    if (this.done) return true; if (!this.phase) this.begin(); this.t += dt; this.wall.material.uniforms.t.value = this.dome.material.uniforms.t.value += dt; this.dome.position.copy(this.C.player.pos); this.dome.material.uniforms.b.value.set(-Math.sin(this.wall.rotation.y), -Math.cos(this.wall.rotation.y)); this.shake = Math.max(0, this.shake - dt * 1.7);
    if (this.phase === 'intro') this.intro(dt); else if (this.phase === 'run') this.run(dt); else this.outro(dt);
    return this.done;
  }
  begin() {
    const C = this.C, p = C.player; this.build(); this.phase = 'intro'; this.on = true; this.t = 0; this.enc.state = 'fight'; this.enc.queue.length = 0; C.cq.exec && C.cq.finish(); C.killcam?.end(); C.stopShield(); C.lockTarget = null; C.boss = null; C.slowmo = 0;
    for (const e of C.enemies) if (!e.dead) e.vehicle ? C.damageEnemy(e, 1e6, 0, e.pos.clone(), UP, true) : C.flee(e); for (const M of C.missiles) C.fx.missileEnd(M.h); C.missiles.length = 0;
    for (const S of this.enc.R?.seals || []) { S.on = false; S.group.visible = false; for (const b of S.boxes) b.top = -1e4; C.world.blocked?.delete(S.k); }   // 進來時封住的路全部打開
    p.ap = Math.max(p.ap, p.apMax * .75); p.flying = true; p.grounded = false; p.airT = 9; p.act = null; this.home = this.at(BLAZE.start); this.home.y = C.world.height(this.home.x, this.home.z); this.f = 0;
  }
  skip() { if (this.phase === 'intro' && this.t > .4) { this.t = Math.max(this.t, BLAZE.intro - .15); } }
  pilot(dt, inp) { return Object.assign({}, inp, { lookX: 0, lookY: 0, mx: 0, my: 0, fire: false, lockHold: false, lockRelease: false, qb: false, boost: false, jump: false, hover: false, flight: false, descend: false, cannon: false, od: false, shield: false, reload: false, hardLock: false, view: false }); }
  boom(at, size, loud = true) { this.C.fx.explosion(at, size); if (loud) this.C.audio.explosion(at, Math.min(2.4, size * .55)); this.shake = Math.min(1.6, this.shake + size * .09); }

  // ---- 開場：遠處先亮、一排一排炸過來，蒼焰轉身就飛
  intro(dt) {
    const C = this.C, p = C.player, w = C.world, t = this.t, q = pathAt(this.E, BLAZE.start), out = Math.atan2(q.dx, q.dz), k = ease(2.7, 3.4, t), go = Math.max(0, t - 3.5), s = BLAZE.start + 46 * go * go * .9;
    const at = this.at(Math.min(s, BLAZE.start + 150)); p.pos.set(at.x, w.height(at.x, at.z) + 3 + 22 * ease(2.9, 4.6, t), at.z); p.yaw = out + Math.PI * (1 - k); p.pitch = 0; p.vel.set(q.dx, 0, q.dz).multiplyScalar(go > 0 ? 90 * Math.min(1, go) : 0); p.flying = true; p.grounded = false; p.flightAltitude = p.pos.y; p.en = 100; this.s = s; C.cq.safeT = Math.max(C.cq.safeT, .4);
    // 主油槽在總站後面：先悶響、再整片炸開
    const T = this.at(-1); const back = (d, off, y) => V(T.x - q.dx * d - q.dz * off, y + w.height(T.x, T.z), T.z - q.dz * d + q.dx * off);
    this.once('a', .25, () => { this.boom(back(120, 40, 8), 4); C.audio.alert('lock'); });
    this.once('b', .75, () => this.boom(back(100, -55, 10), 4.4)); this.once('line', .9, () => C.lines([['白鷺（指揮所）', '整座都要炸了！往回飛！', true]], true));
    this.once('c', 1.3, () => { this.boom(back(90, 10, 16), 7); this.boom(back(100, 70, 12), 5); C.hitstop = .1; });
    if (t > 1.3 && (this.tick -= dt) < 0) { this.tick = .09; this.boom(back(rr(10, 90), rr(-95, 95), rr(2, 46)), rr(2.4, 4.6), Math.random() < .5); }
    this.once('qb', 3.4, () => { C.audio.quickBoost(); C.fx.dust(_a.copy(p.pos).setY(w.height(p.pos.x, p.pos.z)), 4); });
    this.wall.material.uniforms.k.value = ease(1.4, 2.6, t); this.haze(ease(1.3, BLAZE.intro, t)); this.place(lerp(-150, -60, ease(1.4, BLAZE.intro, t)));
    if (t >= BLAZE.intro) { this.phase = 'run'; this.on = false; this.live = true; this.s = BLAZE.start + 150; this.f = this.s - BLAZE.gap; p.pitch = 0; p.flyRun = true; p.vel.set(q.dx * 120, 0, q.dz * 120); this.fired.clear(); this.t = 0; this.grace = 1; }
  }
  // 濃煙和火光：整片天色壓成橘紅，跑出去再還原
  haze(k) { const F = this.fog0?.F || this.C.scene.fog; if (!F) return; this.fog0 ||= { F, c: F.color.clone(), d: F.density }; F.color.copy(this.fog0.c).lerp(_haze, .78 * k); F.density = this.fog0.d * (1 + 3.4 * k); const D = this.dome; if (D) { D.visible = k > .01; D.material.uniforms.k.value = k; } }
  // 火牆放在里程 f
  place(f) { const w = this.C.world, q = pathAt(this.E, Math.max(0, f), {}), back = Math.min(0, f); this.wall.position.set(q.x + q.dx * back, w.height(q.x, q.z) - 6, q.z + q.dz * back); const y = Math.atan2(q.dx, q.dz); this.wall.rotation.y += wrap(y - this.wall.rotation.y) * (this.wallInit ? .06 : 1); this.wallInit = true; }

  // ---- 逃命
  run(dt) {
    const C = this.C, p = C.player, w = C.world, K = BLAZE; this.s = progress(this.E, p.pos.x, p.pos.z, this.s); this.gap = this.s - this.f; this.grace -= dt; p.en = 100; p.overheat = 0;
    if (!C.dead) this.f += chaseSpeed(this.gap) * dt; this.f = Math.max(this.f, this.s - 260); this.place(this.f); const near = clamp(1 - (this.gap - 25) / 110, 0, 1);
    this.mirror = this.mirror || { label: '火', kind: 'fire', size: 150, scale: 5, pos: V(), chest: (o) => o.copy(this.mirror.pos), los: true }; this.mirror.pos.copy(this.wall.position).setY(this.wall.position.y + 34);
    this.towers(dt); this.pillars(dt); this.prey(dt); this.flank(dt, near);
    if (this.gap < 6 && this.grace <= 0 && !C.dead) {   // 被咬到：往前炸飛
      this.grace = K.grace; C.hurt(K.burn, _a.copy(p.pos).addScaledVector(V(Math.sin(p.yaw), 0, Math.cos(p.yaw)), -12).clone(), 'shell'); this.f = this.s - K.back; const q = pathAt(this.E, this.s); p.vel.set(q.dx * 165, 14, q.dz * 165); this.boom(p.pos.clone().add(V(-q.dx * 16, 3, -q.dz * 16)), 3.4); C.cockpit.kick('land', 2); C.slowmo = Math.max(C.slowmo, .22); this.shake = 1.6;
    }
    // HUD：離火多遠
    this.gauges.length = this.waypoints.length = 0; this.gauges.push({ label: '爆炸', sub: Math.max(0, Math.round(this.gap)) + ' m', v: clamp(this.gap / 160, 0, 1), col: this.gap < 45 ? 'rd' : 'am', alert: this.gap < 45 });
    if (this.shake > .05) C.cockpit.kick('step', this.shake * .5 * dt * 12, 0);
    if (this.s > this.E.len - K.exit && !C.dead) this.finish();
  }
  // 兩側跟著你一路炸；真的把旁邊的房子炸掉
  flank(dt, near) {
    const C = this.C, w = C.world; C.cockpit.flashAt(FIRE, (1.2 + 5 * near) * (.7 + .3 * Math.sin(this.t * 31)), 0, .3, 1.4);
    if ((this.tick -= dt) < 0) { this.tick = .085; const a = this.at(this.f + rr(-20, 24), rr(-78, 78)); a.y = w.height(a.x, a.z) + rr(2, 52); C.fx.explosion(a, rr(2.8, 4.6)); }
    if ((this.side -= dt) < 0) {
      this.side = lerp(.12, .08, near); this.sd = -(this.sd || 1); const far = rr(70, 290), a = this.at(this.s + far, this.sd * rr(36, 100)); a.y = w.height(a.x, a.z) + rr(1, 26); C.fx.explosion(a, rr(2.4, 3.8) + far / 110);
      if ((this.bigT = (this.bigT ?? 6) - 1) < 0) { this.bigT = 17; const b = this.at(this.s + 230, this.sd * rr(50, 80)); b.y = w.height(b.x, b.z) + 16; this.boom(b, 9); this.boom(b.clone().setY(b.y + 26), 5.5, false); w.blast?.(b, 60, 400); }
      if ((this.boomT -= 1) < 0) { this.boomT = 2; C.audio.explosion(a, rr(.9, 1.6)); w.blast?.(a, 30, 60); this.shake = Math.min(1.2, this.shake + .25); }
    }
    this.embers(dt);
    for (const e of C.enemies) if (!e.dead && !e.gone && progress(this.E, e.pos.x, e.pos.z, this.f) < this.f + 4 && e.pos.distanceTo(C.player.pos) > 14) { this.eaten++; C.damageEnemy(e, 1e6, 0, e.pos.clone(), UP, true); C.fx.explosion(e.pos, 2.4); }
  }
  // 火球從後面飛過頭頂，砸在前面的路邊
  embers(dt) {
    const C = this.C, w = C.world, q = pathAt(this.E, this.s, {}); if (!this.balls) { const g = new THREE.IcosahedronGeometry(1, 1); this.ballM = new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 1.7, .35), fog: false }); this.balls = Array.from({ length: 12 }, () => { const m = new THREE.Mesh(g, this.ballM); m.visible = false; this.root.add(m); return { m, v: V(), t: -1, d: 0 }; }); this.geo.ball = g; }
    if ((this.ballT = (this.ballT || 0) - dt) < 0) { const b = this.balls.find((x) => x.t < 0); this.ballT = rr(.12, .3); if (b) { const off = rr(-1, 1) > 0 ? rr(14, 70) : rr(-70, -14), at = this.at(this.s - rr(10, 40), off); b.m.position.set(at.x, C.player.pos.y + rr(4, 26), at.z); b.v.set(q.dx * rr(185, 245), rr(14, 34), q.dz * rr(185, 245)); b.t = 0; b.m.visible = true; b.k = rr(.7, 1.3); b.m.scale.setScalar(b.k * .45); } }
    for (const b of this.balls) { if (b.t < 0) continue; b.t += dt; b.v.y -= 34 * dt; b.m.position.addScaledVector(b.v, dt); if ((b.d -= dt) < 0) { b.d = .016; const o = b.m.position; for (let i = 0; i < 2; i++) { const n = C.fx._flame(o.x + rr(-.6, .6), o.y + rr(-.6, .6), o.z + rr(-.6, .6), b.v.x * .6, b.v.y * .5, b.v.z * .6, rr(1.2, 2) * b.k, 1.15, rr(.3, .6)); if (n >= 0) C.fx.V.s1[n] = 3.4 * b.k; } if (Math.random() < .3) C.fx.trail(o); } const g = w.height(b.m.position.x, b.m.position.z); if (b.m.position.y < g + 1 || b.t > 4) { b.t = -1; b.m.visible = false; C.fx.explosion(b.m.position.clone().setY(g + 2), rr(1.6, 2.8)); } }
  }
  // 塔倒下來：從你前面開始倒，橫在路上，從高的那邊底下鑽或翻過去
  towers(dt) {
    const C = this.C, p = C.player, chest = C.hero.bones.torso.getWorldPosition(_d);
    for (const F of this.falls) {
      if (F.t < 0) { if (this.s > F.s - BLAZE.lead) { F.t = 0; const b = F.at.clone().setY(F.at.y + 6); this.boom(b, 3.2); C.audio.servo?.(1); } else continue; }
      const was = F.t; F.t += dt; const a = fallAngle(F.t, F.lean); F.m.quaternion.setFromAxisAngle(F.axis, a); F.a.copy(F.at); F.b.copy(UP).applyQuaternion(F.m.quaternion).multiplyScalar(F.h).add(F.at);
      if (F.t < 3 && (F.d = (F.d || 0) - dt) < 0) { F.d = .1; C.fx.explosion(_a.lerpVectors(F.a, F.b, rr(.1, .95)).clone(), rr(.8, 1.5)); }
      if (was < BLAZE.fall && F.t >= BLAZE.fall) { C.audio.impact(F.b, 'armor'); C.audio.explosion(F.b, 1.8); this.shake = Math.min(1.5, this.shake + .7); C.fx.dust(_a.copy(F.b).setY(C.world.height(F.b.x, F.b.z)).clone(), 4); }
      if (!F.hit && segDist(chest, F.a, F.b) < BLAZE.hit.r) { F.hit = true; const at = chest.clone(); this.boom(at.clone().addScaledVector(V(Math.sin(p.yaw), 0, Math.cos(p.yaw)), 14), 2.2); C.hurt(BLAZE.hit.dmg, at, 'shell'); p.vel.multiplyScalar(BLAZE.hit.slow); C.hitstop = .09; C.cockpit.kick('land', 1.8); C.cq.jolt(1, F.side); F.m.visible = false; this.shards(F); }
      if (F.s < this.f - 60) F.m.visible = false;
    }
  }
  shards(F) { for (let i = 0; i < 6; i++) this.C.fx.explosion(_a.lerpVectors(F.a, F.b, i / 5).clone(), 1.6); }
  // 地底油管噴火：先冒火光，一秒後竄上來
  pillars(dt) {
    const C = this.C, w = C.world, J = BLAZE.jet, p = C.player;
    for (const j of this.jets) {
      if (j.t < 0) { if (this.s > j.s - J.lead) { j.t = 0; j.at = this.at(j.s, j.off); j.at.y = w.height(j.at.x, j.at.z); } else continue; }
      j.t += dt; if (j.t > 4.5) continue; if ((j.d = (j.d || 0) - dt) > 0) continue; j.d = .07;
      if (j.t < J.warn) { C.fx.explosion(_a.set(j.at.x + rr(-4, 4), j.at.y + 1, j.at.z + rr(-4, 4)).clone(), .7); continue; }
      if (!j.up) { j.up = true; this.boom(j.at.clone().setY(j.at.y + 8), 3); }
      const h = Math.min(1, (j.t - J.warn) * 2.4) * 74; for (let k = 0; k < 2; k++) C.fx.explosion(V(j.at.x + rr(-5, 5), j.at.y + rr(3, h), j.at.z + rr(-5, 5)), rr(1.3, 2.3));
      if (!j.hit && Math.hypot(p.pos.x - j.at.x, p.pos.z - j.at.z) < J.r && p.pos.y < j.at.y + h) { j.hit = true; C.hurt(J.dmg, j.at.clone().setY(p.pos.y), 'shell'); C.cockpit.kick('land', 1.2); this.shake = 1.2; }
    }
  }
  // 敵機也在逃：同方向推進，追不上火就被吞掉
  prey(dt) {
    const C = this.C, w = C.world;
    for (const s of BLAZE.prey) if (this.s > s - 330 && !this.fired.has(s)) {
      this.fired.add(s); const n = 2; for (let i = 0; i < n; i++) { const off = (i ? 1 : -1) * rr(12, 24), at = this.at(s + i * 26, off), e = C.spawn('grunt', i, n, { x: at.x, z: at.z, tx: at.x, tz: at.z, ground: true }); e.run = { s: s + i * 26, off, v: rr(66, 84) }; e.dropping = false; e.script = (d) => this.flee(e, d); }
    }
  }
  flee(e, dt) {
    const C = this.C, r = e.run; r.s += r.v * dt; if (r.s > this.E.len - 10) { e.script = null; e.gone = e.dead = true; e.m.root.removeFromParent(); return true; }
    const q = pathAt(this.E, r.s), x = q.x - q.dz * r.off, z = q.z + q.dx * r.off; e.pos.set(x, C.world.support(x, z, 3, 24) + 2.5, z); e.vel.set(q.dx * r.v, 0, q.dz * r.v); e.face = Math.atan2(q.dx, q.dz); e.grounded = false; e.los = true;
    e.m.root.position.copy(e.pos); e.m.root.rotation.y = e.face; e.m.animate(dt, { vel: e.vel, grounded: false, clearance: 3, boost: 1, torsoYaw: e.face, pitch: 0, thrust: 1, aim: null, lean: .5, groundAt: e.groundAt }); C.audio.enemyBoost?.(e.id, e.pos, 1); return true;
  }
  get marker() { if (this.phase !== 'run') return null; const m = this.at(Math.min(this.E.len, this.s + 190), 0, 0, _c); m.y = this.C.world.height(m.x, m.z) + 34; return m.clone(); }

  // 過關之後到結算畫面之間：鏡頭留在外面，火繼續燒
  linger(dt) { this.t += dt; this.wall.material.uniforms.t.value = this.dome.material.uniforms.t.value += dt; this.shake = Math.max(0, this.shake - dt); this.outro(dt); }

  // ---- 收尾：從外面看蒼焰衝出火海
  finish() {
    const C = this.C, p = C.player; this.phase = 'outro'; this.on = true; this.live = false; this.t = 0; this.fired.clear(); this.y0 = clamp(p.pos.y, 20, 60); this.end = this.at(this.E.len - 60); this.end.y = C.world.height(this.end.x, this.end.z); this.p0 = p.pos.clone(); const q = this.dir = { ...pathAt(this.E, this.E.len - 60) };
    C.cq.safeT = 9; C.stopShield(); C.slowmo = 0; for (const e of C.enemies) if (!e.dead) { e.script = null; C.damageEnemy(e, 1e6, 0, e.pos.clone(), UP, true); } p.yaw = Math.atan2(q.dx, q.dz); p.pitch = 0; for (const b of this.balls || []) { b.t = -1; b.m.visible = false; } for (const F of this.falls) if (F.s > this.E.len - 420) F.m.visible = false;
  }
  outro(dt) {
    const C = this.C, p = C.player, w = C.world, t = this.t, d = this.dir, v = t < 1.5 ? 58 : t < BLAZE.outro ? lerp(58, 9, ease(1.5, 3, t)) : 3; C.cq.safeT = 1;
    this.run0 = (this.run0 ?? -95) + v * dt; const x = this.end.x + d.dx * this.run0, z = this.end.z + d.dz * this.run0, g = w.height(x, z); p.pos.set(x, g + lerp(26, 13, ease(0, 3.2, t)), z); p.vel.set(d.dx * v, 0, d.dz * v); p.flying = true; p.grounded = false; p.flightAltitude = p.pos.y; p.en = 100; p.yaw = Math.atan2(d.dx, d.dz);
    const wall = -215 + 122 * ease(0, 2.4, t); this.wall.position.set(this.end.x + d.dx * wall, g - 6, this.end.z + d.dz * wall); this.wall.rotation.y = Math.atan2(d.dx, d.dz); this.wall.scale.setScalar(1 + .5 * ease(1, 4, t)); this.wall.material.uniforms.k.value = .8; this.haze(1 - .6 * ease(0, 2, t));
    if ((this.tick -= dt) < 0) { this.tick = .06; const o = rr(-120, 120), b = wall + rr(-60, 20); this.boom(V(this.end.x + d.dx * b - d.dz * o, g + rr(2, 80), this.end.z + d.dz * b + d.dx * o), rr(2.4, 4.4), Math.random() < .3); }
    this.once('big', 1.5, () => { for (const o of [-60, 0, 55]) this.boom(V(this.end.x + d.dx * (wall - 10) - d.dz * o, g + 26, this.end.z + d.dz * (wall - 10) + d.dx * o), 5.4); C.slowmo = 1.1; C.hitstop = .12; this.shake = 1.6; });
    if (t >= BLAZE.outro) { this.done = true; this.mirror = null; }
  }

  camera(cam) {
    const C = this.C, t = this.t, me = C.player.pos, at = V(), o = V(); let fov = 48, roll = 0;
    if (this.phase === 'intro') {
      const q = pathAt(this.E, BLAZE.start), H = this.home, s = V(-q.dz, 0, q.dx), f = V(q.dx, 0, q.dz);
      if (t < 2.5) { o.copy(H).addScaledVector(f, 30 - 3 * t).addScaledVector(s, 13).setY(H.y + 5); at.copy(H).addScaledVector(f, -60).setY(H.y + 21); fov = 52; }   // 從背後看他望著油槽炸開
      else { const k = ease(2.5, BLAZE.intro, t); o.copy(H).addScaledVector(f, 52 + 108 * k * k).addScaledVector(s, -12 + 8 * k).setY(H.y + 7 + 20 * k); at.copy(me).setY(me.y + 9); fov = 44 + 8 * k; roll = .04; }
    } else { const f = V(this.dir.dx, 0, this.dir.dz), s = V(-f.z, 0, f.x), k = ease(0, 4.6, t); o.copy(this.end).addScaledVector(f, 74 + 26 * k).addScaledVector(s, 15 - 5 * k).setY(this.end.y + 5 + 3 * k); at.copy(me).setY(me.y + 9).addScaledVector(f, -14); fov = 46 - 6 * ease(1.4, 3.6, t); roll = -.03; }
    const g = C.world.height(o.x, o.z) + 1.6; if (o.y < g) o.y = g; const q = t * 60, h = this.shake * .5; o.x += Math.sin(q * 1.7) * h; o.y += Math.sin(q * 2.3 + 1) * h; cam.position.copy(o); cam.up.copy(UP); cam.lookAt(at); cam.rotateZ(roll + Math.sin(q * 1.9) * .01 * h);
    if (Math.abs(cam.fov - fov) > .02) { cam.fov = fov; cam.updateProjectionMatrix(); }
  }
}
