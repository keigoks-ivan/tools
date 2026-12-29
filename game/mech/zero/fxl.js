// 人的尺度的特效：雷射光束、光彈、火花、煙、燒焦痕、閃光點光源、小爆炸
//   全部用實例化網格（instanced），每種一個 draw call；顏色 >1 會被後製泛光
import * as THREE from 'three';

// 純視覺亂數獨立於遭遇戰和射擊，切換畫質、增減粒子不會改變戰況。
let seed = 0x41fb873d;
function random() { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; }
const rr = (a, b) => a + random() * (b - a);
const UP = new THREE.Vector3(0, 1, 0), _v = new THREE.Vector3(), _w = new THREE.Vector3(), _m = new THREE.Matrix4(), _q = new THREE.Quaternion();

function softTex(kind) {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const x = c.getContext('2d');
  if (kind === 'smoke') {
    // 一張共用的密度圖。透明度控制雲緣，紅色通道是側光，綠色通道是火焰的內外溫差。
    const img = x.createImageData(128, 128), noise = new Float32Array(64 * 64);
    for (let i = 0; i < noise.length; i++) noise[i] = random();
    const mix = THREE.MathUtils.lerp, smooth = THREE.MathUtils.smoothstep;
    function value(u, v) {
      const a = Math.floor(u), b = Math.floor(v), fx = smooth(u - a, 0, 1), fy = smooth(v - b, 0, 1);
      const row = b * 64 + a;
      return mix(mix(noise[row], noise[row + 1], fx), mix(noise[row + 64], noise[row + 65], fx), fy);
    }
    for (let j = 0; j < 128; j++) for (let i = 0; i < 128; i++) {
      const u = i / 128, v = j / 128, r = Math.hypot(u - .5, v - .5) * 2;
      const f = .46 * value(u * 5, v * 5) + .31 * value(u * 12, v * 12)
        + .16 * value(u * 27, v * 27) + .07 * value(u * 60, v * 60);
      const d = f * 1.35 - r * .92, k = (j * 128 + i) * 4;
      img.data[k] = 255 * (.32 + f * .63 + (1 - v) * .13);
      img.data[k + 1] = 255 * smooth(d, -.14, .72);
      img.data[k + 3] = 255 * smooth(d, -.18, .36) * (1 - smooth(r, .78, .995));
    }
    x.putImageData(img, 0, 0);
  } else if (kind === 'scorch') {
    const g = x.createRadialGradient(64, 64, 0, 64, 64, 62);
    g.addColorStop(0, 'rgba(8,6,5,0.95)'); g.addColorStop(0.35, 'rgba(15,12,10,0.75)'); g.addColorStop(1, 'rgba(20,18,16,0)');
    x.fillStyle = g; x.fillRect(0, 0, 128, 128);
    for (let i = 0; i < 40; i++) { const a = random() * 6.28, d = 20 + random() * 38; x.fillStyle = `rgba(10,8,6,${random() * 0.4})`; x.beginPath(); x.arc(64 + Math.cos(a) * d, 64 + Math.sin(a) * d, 1 + random() * 4, 0, 7); x.fill(); }
  } else {
    const g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.25, 'rgba(255,255,255,0.5)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g; x.fillRect(0, 0, 128, 128);
  }
  const t = new THREE.CanvasTexture(c); return t;
}

// ---------------------------------------------------------------- 拉長的發光線段（火花、光彈、光束）
//   每個實例：a、b 兩端點（世界）、寬度、顏色（HDR）；頂點著色器把四邊形轉成面向鏡頭
class Streaks {
  constructor(scene, max, blending = THREE.AdditiveBlending) {
    this.max = max; this.n = 0;
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([0, -1, 0, 1, -1, 0, 1, 1, 0, 0, 1, 0], 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    this.A = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4); // a.xyz + 寬
    this.B = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4); // b.xyz + 尾端寬比例
    this.C = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4); // 顏色 + 透明度
    for (const at of [this.A, this.B, this.C]) at.setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('ia', this.A); g.setAttribute('ib', this.B); g.setAttribute('ic', this.C);
    g.instanceCount = 0;
    const m = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending,
      uniforms: { pixelSize: { value: 1 / 720 } },
      vertexShader: `
        uniform float pixelSize; attribute vec4 ia, ib, ic; varying vec4 vC; varying vec2 vUv;
        void main() {
          vec4 pa = viewMatrix * vec4(ia.xyz, 1.0), pb = viewMatrix * vec4(ib.xyz, 1.0);
          // 從鏡頭正前方飛來時，叉積接近零。保留亮點，不讓退化三角形或 NaN 進入泛光。
          vec2 axis = pb.xy * (-pa.z) - pa.xy * (-pb.z);
          float len = length(axis);
          vec2 dir = len < .00001 ? vec2(1.,0.) : axis / len;
          vec3 p = mix(pa.xyz, pb.xyz, position.x);
          float px = 2. * max(.1, -p.z) * pixelSize / projectionMatrix[1][1];
          float width = ia.w * mix(1., ib.w, position.x);
          float w = min(max(width, px * 1.65), px * 22.);
          p.xy += w * (vec2(-dir.y, dir.x) * position.y + dir * (position.x - .5) * 2.);
          vC = ic; vC.a *= min(1., .24 + width / w) * smoothstep(.09, .32, -p.z);
          vUv = vec2(position.x, position.y * .5 + .5);
          gl_Position = projectionMatrix * vec4(p, 1.0);
        }`,
      fragmentShader: `
        varying vec4 vC; varying vec2 vUv;
        void main() {
          float y = abs(vUv.y - 0.5) * 2.0, x = abs(vUv.x - 0.5) * 2.0;
          float core = exp(-y * y * 24.) * (1. - smoothstep(.76, 1., x));
          float glow = exp(-y * y * 4.) * .30 * (1. - smoothstep(.48, 1., x));
          // AdditiveBlending 已乘過一次透明度。留住纖細的尾光以及偏白的熱芯。
          gl_FragColor = vec4(vC.rgb * (core + glow) + vec3(.76 * core * core), vC.a);
        }`,
    });
    this.mesh = new THREE.Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.renderOrder = 5;
    this.mesh.userData.noAO = true;
    const size = new THREE.Vector2();
    this.mesh.onBeforeRender = renderer => { m.uniforms.pixelSize.value = 1 / Math.max(1, renderer.getDrawingBufferSize(size).y); };
    scene.add(this.mesh);
  }
  begin() { this.n = 0; }
  push(a, b, w, r, g, bl, al, tail = 1) {
    if (this.n >= this.max) return;
    const i = this.n++;
    this.A.setXYZW(i, a.x, a.y, a.z, w); this.B.setXYZW(i, b.x, b.y, b.z, tail); this.C.setXYZW(i, r, g, bl, al);
  }
  end() {
    this.mesh.geometry.instanceCount = this.n;
    if (this.n) this.A.needsUpdate = this.B.needsUpdate = this.C.needsUpdate = true;
  }
}

// ---------------------------------------------------------------- 面向鏡頭的圓點（煙、閃光、火球）
class Puffs {
  constructor(scene, max, tex, additive) {
    this.max = max;
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    this.P = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4); // 位置＋大小
    this.C = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4); // 顏色＋透明度
    this.R = new THREE.InstancedBufferAttribute(new Float32Array(max * 2), 2); // 旋轉＋熱度／光斑長寬比
    for (const at of [this.P, this.C, this.R]) at.setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('ip', this.P); g.setAttribute('icol', this.C); g.setAttribute('irot', this.R);
    g.instanceCount = 0;
    const m = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
      uniforms: { tex: { value: tex }, fogColor: { value: new THREE.Color() }, fogD: { value: 0 } },
      vertexShader: `
        attribute vec4 ip, icol; attribute vec2 irot; varying float heat; varying vec4 vC; varying vec2 vUv; varying float vD;
        void main() {
          vec4 v = viewMatrix * vec4(ip.xyz, 1.0);
          heat = irot.y;
          float c = cos(irot.x), s = sin(irot.x);
          vec2 q = mat2(c, -s, s, c) * vec2(position.x, position.y * ${additive ? 'irot.y' : '1.'});
          v.xy += q * ip.w;
          vC = icol; vUv = position.xy * 0.5 + 0.5; vD = -v.z;
          gl_Position = projectionMatrix * v;
        }`,
      fragmentShader: `
        varying float heat; uniform sampler2D tex; uniform vec3 fogColor; uniform float fogD; varying vec4 vC; varying vec2 vUv; varying float vD;
        void main() {
          vec4 t = texture2D(tex, vUv);
          float f = 1.0 - exp(-fogD * fogD * vD * vD);
          ${additive ? `
          float a = t.a * vC.a * (1. - f) * smoothstep(.12, .46, vD);
          gl_FragColor = vec4(vC.rgb * (.45 + t.a), a);` : `
          float ember = smoothstep(.30, 1.18, heat * (.56 + t.g));
          vec3 fire = vec3(4.7, .56 + 2.1 * ember, .06 + .9 * ember * ember);
          vec3 col = mix(vC.rgb * (.22 + t.r * t.r * 1.38), fire, ember);
          gl_FragColor = vec4(mix(col, fogColor, f), t.a * vC.a * smoothstep(.32, 2., vD));`}
        }`,
    });
    this.mesh = new THREE.Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.renderOrder = additive ? 6 : 4;
    this.mesh.userData.noAO = true;
    scene.add(this.mesh);
    this.additive = additive;
    this.list = [];
  }
  add(o) { if (this.list.length >= this.max) this.list.shift(); this.list.push(o); }
  update(dt) {
    let n = 0;
    for (let k = this.list.length - 1; k >= 0; k--) {
      const o = this.list[k]; o.t += dt;
      if (o.t >= o.life) { this.list.splice(k, 1); continue; }
    }
    for (const o of this.list) {
      const u = o.t / o.life;
      o.p.addScaledVector(o.v, dt); o.v.multiplyScalar(Math.exp(-(o.drag ?? 1.5) * dt)); o.v.y += (o.rise ?? 0.4) * dt;
      const s = o.s0 + (o.s1 - o.s0) * (1 - (1 - u) * (1 - u));
      const a = o.a * (u < 0.1 ? u / 0.1 : 1) * (1 - u) * (1 - u * 0.3);
      this.P.setXYZW(n, o.p.x, o.p.y, o.p.z, s);
      const heat = o.heat ? Math.max(0, 1 - u * 2.35) : 0;
      this.C.setXYZW(n, o.c.r, o.c.g, o.c.b, a);
      this.R.setXY(n, o.rot + o.t * (o.spin ?? .3), this.additive ? o.aspect ?? 1 : heat);
      n++;
    }
    this.mesh.geometry.instanceCount = n;
    if (n) this.P.needsUpdate = this.C.needsUpdate = this.R.needsUpdate = true;
  }
}

// ---------------------------------------------------------------- 貼在牆上的燒焦痕
class Decals {
  constructor(scene, max) {
    this.max = max; this.i = 0;
    const m = new THREE.MeshStandardMaterial({ map: softTex('scorch'), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, roughness: 1 });
    this.mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), m, max);
    this.mesh.count = 0; this.mesh.frustumCulled = false; this.mesh.receiveShadow = true;
    this.mesh.userData.noAO = true;
    scene.add(this.mesh);
    // 還在發紅的中心（慢慢冷卻）
    this.hot = [];
  }
  add(p, n, s) {
    _q.setFromUnitVectors(_v.set(0, 0, 1), n);
    _q.multiply(new THREE.Quaternion().setFromAxisAngle(_w.set(0, 0, 1), random() * 6.28));
    _m.compose(_w.copy(p).addScaledVector(n, 0.01), _q, new THREE.Vector3(s, s, s));
    this.mesh.setMatrixAt(this.i, _m);
    this.i = (this.i + 1) % this.max;
    this.mesh.count = Math.min(this.max, this.mesh.count + 1);
    this.mesh.instanceMatrix.needsUpdate = true;
  }
  clear() { this.mesh.count = 0; this.i = 0; this.hot.length = 0; }
}

export class FXL {
  constructor(scene) {
    this.scene = scene;
    this.streak = new Streaks(scene, 900);
    this.smoke = new Puffs(scene, 300, softTex('smoke'), false);
    this.glow = new Puffs(scene, 160, softTex('glow'), true);
    this.decals = new Decals(scene, 120);
    this.sparks = [];   // {p, v, life, t, w, c:[r,g,b], grav}
    this.beams = [];    // {a, b, t, life, w, c}
    this.bolts = [];    // 由遊戲邏輯管理的光彈（這裡只畫）
    // 閃光用的點光源（優先重用較暗的一盞）：場景裡每多一盞點光，每個像素都要多算一次（沒在閃也算）；閃光只有 0.07～0.25 秒，兩盞就夠
    this.lights = [];
    for (let i = 0; i < 2; i++) { const l = new THREE.PointLight(0xffffff, 0, 12, 2); l.castShadow = false; scene.add(l); this.lights.push({ l, t: 0, life: 1, I: 0 }); }
    this.quality = 1; this.eye = new THREE.Vector3(); this.glow.mesh.onBeforeRender = this.smoke.mesh.onBeforeRender = (r, s, cam) => this.eye.setFromMatrixPosition(cam.matrixWorld);
  }
  setFog(color, d) { for (const p of [this.smoke, this.glow]) { p.mesh.material.uniforms.fogColor.value.copy(color); p.mesh.material.uniforms.fogD.value = d; } }

  flash(p, color, I = 40, dist = 10, life = 0.08) {
    // 保留仍亮著的爆炸，連射的小閃光只重用另一盞燈。
    let L = this.lights[0];
    if (this.lights[1].l.intensity < L.l.intensity) L = this.lights[1];
    if (L.l.intensity > I) return;
    L.l.position.copy(p); L.l.color.set(color); L.l.distance = dist; L.I = I; L.t = 0; L.life = life; L.l.intensity = I;
  }

  // 有上限的光跡。命中是當幀判定，連射也要在那一幀畫到命中點。
  beam(a, b, kind = 'rifle') {
    const big = kind === 'rifle', compact = kind === 'smg';
    if (this.beams.length >= 32) this.beams.shift();
    this.beams.push({ a: a.clone(), b: b.clone(), t: 0, life: big ? .155 : compact ? .068 : .09,
      w: big ? .022 : .011, c: big ? [4.6, 3.6, 2.2] : [3.2, 2.3, 1.2] });
    if (big && this.quality > 0) {
      const d = _v.subVectors(b, a), L = d.length(); d.normalize();
      for (let s = 1.3; s < Math.min(L, 30); s += rr(2, 4)) {
        this.smoke.add({ p: a.clone().addScaledVector(d, s), v: new THREE.Vector3(rr(-.1, .1), rr(.12, .34), rr(-.1, .1)), t: 0, life: rr(.3, .64), s0: .03, s1: .17, a: .1, c: new THREE.Color(.6, .57, .52), rot: rr(0, 6) });
      }
    }
  }
  flare(p, color, radius, life, aspect = 1, angle = 0) {
    this.glow.add({ p: p.clone(), v: new THREE.Vector3(), t: 0, life, s0: radius * .58, s1: radius,
      a: 1, c: color, aspect, rot: angle, spin: 0, rise: 0 });
  }
  muzzle(p, dir, color, big = false, k = 1) {
    const warm = color[0] > color[2], size = (big ? 1.4 : 1) * (warm ? .39 : .125) * k;
    const light = new THREE.Color(...color);
    const center = _w.copy(p).addScaledVector(dir, size * .47);
    this.flare(center, light, size, .088);
    this.flare(center, warm ? new THREE.Color(5, 2.4, .68) : new THREE.Color(1, 3.3, 4.8), size * 1.72, .074, .095, rr(-.16, .16));
    this.flash(center, light.clone().multiplyScalar(.38), big ? 29 : 14, big ? 11 : 7, .086);
  }

  spark(p, v, life, width, color, grav, drag, len = .042) {
    const max = this.quality === 0 ? 120 : 300;
    if (this.sparks.length >= max) {
      // 連鎖爆炸優先顯示新火花，避免每顆都搬動整個陣列。
      this.sparks.splice(0, max / 5);
    }
    this.sparks.push({ p: p.clone(), v, t: 0, life, w: width, c: color, grav, drag, len });
  }
  impact(p, n, kind, color = [3, 1.2, .35], scale = 1) {
    const metal = kind === 'armor' || kind === 'metal', glass = kind === 'glass', stone = kind === 'concrete';
    const count = Math.round((metal ? 17 : glass ? 10 : stone ? 4 : 6) * scale * (this.quality === 0 ? .65 : 1));
    const spark = glass ? [.85, 2.3, 3.4] : kind === 'armor' ? [3, 3.6, 4.6] : [4.5, 1.42, .28];
    for (let i = 0; i < count; i++) {
      const v = new THREE.Vector3(rr(-1, 1), rr(-1, 1), rr(-1, 1)).normalize();
      // 沿表面散開，碎屑留在可見面這一側。
      v.addScaledVector(n, -v.dot(n) + rr(.16, metal ? .85 : 1.4)).normalize();
      v.multiplyScalar(rr(2.5, metal ? 13 : 7) * scale);
      this.spark(p, v, rr(.13, metal ? .52 : .32), rr(.009, glass ? .027 : .018), i % 4 ? spark : color, 10, 2.6);
    }
    const center = _w.copy(p).addScaledVector(n, .055);
    this.flare(center, new THREE.Color(...color), .38 * scale, .14);
    if (metal || glass) this.flare(center, new THREE.Color(...spark), .56 * scale, .105, .13, rr(-.6, .6));
    const dust = stone ? [.48, .42, .35] : [.17, .19, .21];
    for (let i = 0; i < (stone ? 4 : 1); i++) {
      const v = n.clone().multiplyScalar(rr(.6, 2.3)).add(new THREE.Vector3(rr(-.8, .8), rr(0, .7), rr(-.8, .8)));
      this.smoke.add({ p: center.clone(), v, t: 0, life: rr(.36, .75), s0: .04, s1: rr(.23, .52) * scale,
        a: stone ? .47 : .19, c: new THREE.Color(...dust), rot: rr(0, 6), rise: .32, drag: 3.4 });
    }
    this.flash(_v.copy(p).addScaledVector(n, .26), new THREE.Color(...color).multiplyScalar(.46), 10 * scale, 5, .125);
    if (kind === 'metal' || stone) this.decals.add(p, n, rr(.16, .29) * scale);
  }
  explode(p, s = 1, mark = true) {   // mark：地上留焦痕；在半空炸的就不留
    const low = this.quality === 0, center = _w.copy(p); center.y += .24 * s;
    this.flash(center, new THREE.Color(1, .41, .115), 165 * s, 18 * s, .39);
    this.flare(center, new THREE.Color(5.2, 2.55, .64), 1.5 * s, .18);
    this.flare(center, new THREE.Color(3.4, 1.1, .23), 3.7 * s, .15, .07, .03);
    // 同一批煙粒子由火芯冷卻成煙，外緣較早冷卻；底部碎塵朝外擴散，保留上方視線。
    const clouds = low ? 6 : 10;
    for (let i = 0; i < clouds; i++) {
      const phi = i * 2.4, radius = rr(1, 5.5) * s, lift = (i % 3 ? rr(1, 4) : rr(4, 7)) * s;
      const v = new THREE.Vector3(Math.cos(phi) * radius, lift, Math.sin(phi) * radius);
      this.smoke.add({ p: center.clone().addScaledVector(v, .042), v, t: 0, life: rr(.75, 1.38),
        s0: .22 * s, s1: rr(1.05, 1.73) * s, a: .93, c: new THREE.Color(.13, .105, .09), rot: phi, spin: rr(-1.4, 1.4), heat: true, drag: 3.1, rise: 1.7 });
      if (i % 2 === 0) this.smoke.add({ p: center.clone(), v: v.clone().setY(.1).multiplyScalar(2.15), t: 0, life: rr(.6, .98),
        s0: .1 * s, s1: .84 * s, a: .39, c: new THREE.Color(.4, .34, .28), rot: phi, drag: 2.15 });
    }
    // 燒完留在原地的煙：先被推開，慢慢往上飄、攤薄，三到五秒才散
    for (let i = 0; i < (low ? 5 : 11); i++) {
      const a = i * 2.4 + rr(-.3, .3), k = rr(.5, 2.6) * s, g = rr(.065, .15);
      this.smoke.add({ p: center.clone().add(new THREE.Vector3(Math.cos(a) * .3 * s, rr(-.1, .5) * s, Math.sin(a) * .3 * s)), v: new THREE.Vector3(Math.cos(a) * k, rr(.5, 2.4) * s, Math.sin(a) * k), t: 0, life: rr(2.8, 5.2),
        s0: .3 * s, s1: rr(1.3, 2.3) * s, a: .62, c: new THREE.Color(g, g * .94, g * .88), rot: a, spin: rr(-.35, .35), drag: 2.4, rise: .32 });
    }
    // 貼著地面掃出去的塵、炸飛的碎塊、地上的焦痕
    for (let i = 0; i < (low ? 6 : 14); i++) {
      const a = i / (low ? 6 : 14) * 6.283 + rr(-.2, .2), k = rr(5, 8.5) * s;
      this.smoke.add({ p: new THREE.Vector3(p.x + Math.cos(a) * .2, p.y - .05, p.z + Math.sin(a) * .2), v: new THREE.Vector3(Math.cos(a) * k, rr(.1, .5), Math.sin(a) * k), t: 0, life: rr(1.1, 2.1),
        s0: .16 * s, s1: rr(.7, 1.15) * s, a: .4, c: new THREE.Color(.36, .32, .27), rot: a, drag: 3.2, rise: .12 });
    }
    for (let i = 0; i < (low ? 5 : 11); i++) {
      const v = new THREE.Vector3(rr(-1, 1), rr(.35, 1.3), rr(-1, 1)).normalize().multiplyScalar(rr(4, 11) * s);
      this.spark(center, v, rr(1.1, 2.1), rr(.028, .06), i % 3 ? [.5, .16, .05] : [3.4, .9, .16], 9.8, .25);
    }
    if (mark) this.decals.add(new THREE.Vector3(p.x, p.y - .28, p.z), UP, rr(1.5, 2.1) * s);
    for (let i = 0; i < (low ? 32 : 62); i++) {
      const v = new THREE.Vector3(rr(-1, 1), rr(-.25, 1), rr(-1, 1)).normalize().multiplyScalar(rr(6, 24) * s);
      this.spark(center, v, rr(.32, 1.36), rr(.012, .043), [5.8, 1.76, .32], 12, rr(.9, 2.4));
    }
  }
  spray(p, dir, n = 6, c = [3, 1.6, 0.6]) {
    for (let i = 0; i < n; i++) this.spark(p, dir.clone().multiplyScalar(rr(1, 4)).add(new THREE.Vector3(rr(-1, 1), rr(0, 1), rr(-1, 1))), rr(.2, .7), .011, c, 9, 1.6);
  }
  puff(p, color = [0.5, 0.48, 0.45], s = 1) {
    this.smoke.add({ p: p.clone(), v: new THREE.Vector3(rr(-0.5, 0.5), rr(0.2, 0.6), rr(-0.5, 0.5)), t: 0, life: rr(0.7, 1.3), s0: 0.16 * s, s1: rr(0.55, 0.9) * s, a: 0.28, c: new THREE.Color(...color), rot: rr(0, 6), rise: 0.2 });
  }
  clear() {
    this.sparks.length = this.beams.length = this.bolts.length = 0;
    this.streak.begin(); this.streak.end();
    for (const p of [this.smoke, this.glow]) { p.list.length = 0; p.mesh.geometry.instanceCount = 0; }
    this.decals.clear();
    for (const L of this.lights) { L.l.intensity = 0; L.t = L.life = L.I = 0; }
  }

  update(dt, floorAt) {
    const S = this.streak; S.begin();
    // 光束
    for (let k = this.beams.length - 1; k >= 0; k--) {
      const b = this.beams[k]; b.t += dt;
      if (b.t >= b.life) { this.beams.splice(k, 1); continue; }
      const u = b.t / b.life, a = 1 - u * u;
      S.push(b.a, b.b, b.w * (1.5 - u), b.c[0], b.c[1], b.c[2], a * a, .7);
      S.push(b.a, b.b, b.w * 3.6, b.c[0], b.c[1], b.c[2], .15 * a, .36);
    }
    // 光彈
    for (const o of this.bolts) {
      _v.copy(o.p).addScaledVector(o.dir, -o.len);
      S.push(_v, o.p, o.w * 1.8, o.c[0], o.c[1], o.c[2], 1, .48);
      S.push(_v, o.p, o.w * 4.3, o.c[0], o.c[1], o.c[2], .24, .6);
      this.glow.add({ p: o.p.clone(), v: new THREE.Vector3(), t: 0, life: dt * 1.6 + 1e-4, s0: o.w * 7, s1: o.w * 7, a: 1.6, c: { r: o.c[0], g: o.c[1], b: o.c[2] }, rot: 0, spin: 0, rise: 0 });
    }
    // 火花
    for (let k = this.sparks.length - 1; k >= 0; k--) {
      const s = this.sparks[k]; s.t += dt;
      if (s.t >= s.life) { this.sparks.splice(k, 1); continue; }
      s.v.multiplyScalar(Math.exp(-(s.drag ?? 0) * dt));
      s.v.y -= s.grav * dt;
      s.p.addScaledVector(s.v, dt);
      if (floorAt) {
        const floor = typeof floorAt === 'function' ? floorAt(s.p.x, s.p.z) + 0.02 : 0.02;
        if (s.p.y < floor) { s.p.y = floor; s.v.y = Math.abs(s.v.y) * 0.3; s.v.x *= 0.5; s.v.z *= 0.5; }
      }
      const u = s.t / s.life, cool = 1 - u;
      _v.copy(s.p).addScaledVector(s.v, -Math.min(s.t, s.len * cool + .008));
      S.push(_v, s.p, s.w, s.c[0], s.c[1] * cool, s.c[2] * cool, cool, .52);
    }
    S.end();
    this.smoke.update(dt); this.glow.update(dt);
    for (const L of this.lights) { L.t += dt; L.l.intensity = L.t < L.life ? L.I * (1 - L.t / L.life) : 0; }
    // 飛過來的光彈會掃亮旁邊的牆和地：借用沒在閃的那盞燈，跟著離玩家最近的一發
    const idle = this.lights.find((L) => L.l.intensity <= 0);
    if (idle && this.bolts.length) {
      let near = null, best = 400; for (const o of this.bolts) { const d = o.p.distanceToSquared(this.eye); if (d < best) { best = d; near = o; } }
      if (near) { idle.l.position.copy(near.p); idle.l.color.setRGB(near.c[0], near.c[1], near.c[2]).multiplyScalar(1 / Math.max(...near.c)); idle.l.distance = 5.5; idle.l.intensity = 5; idle.t = idle.life = 1; }
    }
  }
}
