// 地面接觸陰影：每個落地的碰撞盒在四周地板上鋪一圈柔邊暗影，東西才不會像浮著。
// 環境光遮蔽只在最高畫質開，這個任何畫質都有：一種材質、每 40 公尺合成一批，遠處不畫。
import * as THREE from 'three';

const CELL = 40, FAR = 75, LIFT = .014;
const SKIP = /glass|water|road|ground/;

function material() {
  return new THREE.ShaderMaterial({
    name: '接觸陰影', transparent: true, depthWrite: false, toneMapped: false,
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    // 乘在畫面上：亮的地方壓暗，本來就黑的地方不變
    blending: THREE.CustomBlending, blendSrc: THREE.DstColorFactor, blendDst: THREE.ZeroFactor,
    vertexShader: `attribute vec3 edge; varying vec3 vE; varying float vZ;
      void main(){ vE=edge; vec4 p=modelViewMatrix*vec4(position,1.); vZ=-p.z; gl_Position=projectionMatrix*p; }`,
    fragmentShader: `varying vec3 vE; varying float vZ;
      void main(){
        float k=clamp(1.-length(vE.xy),0.,1.);
        k=k*k*(.45+.55*k)*vE.z*(1.-smoothstep(${(FAR * .6).toFixed(1)},${FAR.toFixed(1)},vZ));
        gl_FragColor=vec4(mix(vec3(1.),vec3(.16,.17,.2),k),1.);
      }`,
  });
}

// 盒子（可斜放）四邊與四角各一塊；edge.xy＝離盒邊的距離（1＝影子外緣），edge.z＝濃度
export function contactPatches(b, solid) {
  if (b.noContact || b.ramp || b.dead || b.noMove || SKIP.test(b.mat || '')) return null;
  const h = b.y1 - b.y0, o = b.obb;
  const cx = o ? o.cx : (b.x0 + b.x1) / 2, cz = o ? o.cz : (b.z0 + b.z1) / 2;
  const hx = o ? o.hx : (b.x1 - b.x0) / 2, hz = o ? o.hz : (b.z1 - b.z0) / 2;
  if (h < .22 || Math.min(hx, hz) < .03) return null;
  const c = o ? Math.cos(o.ry) : 1, s = o ? Math.sin(o.ry) : 0;
  const at = (x, z) => [cx + x * c + z * s, cz - x * s + z * c];
  const m = Math.min(.62, .16 + h * .3), k = Math.min(1, .5 + h * .4), out = [];
  // 外側地板要和盒底同高才鋪；懸空的樑、樓板邊緣不鋪
  const floor = (x, z) => { const p = at(x, z), y = solid.floorAt(p[0], p[1], b.y0 + .24); return Math.abs(y - b.y0) < .25 ? y : null; };
  const quad = (x0, x1, z0, z1, y, e) => {
    const p = [[x0, z0, e[0]], [x0, z1, e[1]], [x1, z1, e[2]], [x1, z0, e[3]]].map(([x, z, q]) => [...at(x, z), q]);
    for (const i of [0, 1, 2, 0, 2, 3]) out.push(p[i][0], y + LIFT, p[i][1], p[i][2][0], p[i][2][1], k);
  };
  const side = {};
  // 長牆每 2.5 公尺一段，門口和高低差不會被一起塗黑
  for (const [name, L] of [['x-', hz], ['x+', hz], ['z-', hx], ['z+', hx]]) {
    const n = Math.min(80, Math.max(1, Math.round(L * 2 / 2.5))), g = name[1] === '+' ? 1 : -1, X = name[0] === 'x';
    for (let i = 0; i < n; i++) {
      const a = -L + 2 * L * i / n, d = -L + 2 * L * (i + 1) / n, mid = (a + d) / 2;
      const y = X ? floor(g * (hx + m * .5), mid) : floor(mid, g * (hz + m * .5));
      if (i === 0) side[name + '-'] = y; if (i === n - 1) side[name + '+'] = y;
      if (y === null) continue;
      if (X) g > 0 ? quad(hx, hx + m, a, d, y, [[0, 0], [0, 0], [1, 0], [1, 0]]) : quad(-hx - m, -hx, a, d, y, [[1, 0], [1, 0], [0, 0], [0, 0]]);
      else g > 0 ? quad(a, d, hz, hz + m, y, [[0, 0], [0, 1], [0, 1], [0, 0]]) : quad(a, d, -hz - m, -hz, y, [[0, 1], [0, 0], [0, 0], [0, 1]]);
    }
  }
  for (const gx of [-1, 1]) for (const gz of [-1, 1]) {
    const y = side['x' + (gx > 0 ? '+' : '-') + (gz > 0 ? '+' : '-')], y2 = side['z' + (gz > 0 ? '+' : '-') + (gx > 0 ? '+' : '-')];
    if (y === null || y !== y2) continue;
    const x0 = gx > 0 ? hx : -hx - m, z0 = gz > 0 ? hz : -hz - m, e = (x, z) => [gx > 0 ? x : 1 - x, gz > 0 ? z : 1 - z];
    quad(x0, x0 + m, z0, z0 + m, y, [e(0, 0), e(0, 1), e(1, 1), e(1, 0)]);
  }
  // 車、機器這種底下看得到的，盒子正下方也要暗
  if (out.length && hx * hz < 6 && h < 3.2) { const y = floor(0, 0) ?? b.y0; quad(-hx, hx, -hz, hz, Math.min(y, b.y0 + .02), [[0, 0], [0, 0], [0, 0], [0, 0]]); }
  return out.length ? out : null;
}

export class ContactShadows {
  constructor(scene, solid) {
    this.root = new THREE.Group(); this.root.name = '地面接觸陰影'; scene.add(this.root);
    this.track = []; this.t = 0;
    const cells = new Map();
    for (const b of solid.list) {
      const p = contactPatches(b, solid); if (!p) continue;
      const key = Math.floor((b.x0 + b.x1) / 2 / CELL) + ',' + Math.floor((b.z0 + b.z1) / 2 / CELL) + ',' + (b.y0 < -1 ? 'b' : 'a');
      let l = cells.get(key); if (!l) cells.set(key, l = { data: [], items: [] });
      l.items.push([b, l.data.length / 6, p.length / 6]); for (const v of p) l.data.push(v);
    }
    const mat = material();
    for (const l of cells.values()) {
      const g = new THREE.BufferGeometry(), n = l.data.length / 6, P = new Float32Array(n * 3), E = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) for (let j = 0; j < 3; j++) { P[i * 3 + j] = l.data[i * 6 + j]; E[i * 3 + j] = l.data[i * 6 + 3 + j]; }
      g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('edge', new THREE.BufferAttribute(E, 3)); g.computeBoundingSphere();
      const mesh = new THREE.Mesh(g, mat); mesh.name = '接觸陰影'; mesh.renderOrder = -2; mesh.matrixAutoUpdate = false; mesh.userData.noAO = true; this.root.add(mesh);
      for (const [b, start, count] of l.items) this.track.push({ b, start, count, edge: g.attributes.edge, k: E[start * 3 + 2], x: b.x0, z: b.z0, on: true });
    }
  }
  // 打壞、收走或開走的東西把影子一起收掉；每 0.25 秒看一遍
  tick(dt, eye) {
    for (const m of this.root.children) { const s = m.geometry.boundingSphere; m.visible = Math.hypot(s.center.x - eye.x, s.center.z - eye.z) < FAR + s.radius && Math.abs(s.center.y - eye.y) < s.radius + 30; }
    if ((this.t -= dt) > 0) return; this.t = .25;
    for (const q of this.track) {
      const on = !q.b.dead && Math.abs(q.b.x0 - q.x) + Math.abs(q.b.z0 - q.z) < .05;
      if (on === q.on) continue; q.on = on;
      for (let i = 0; i < q.count; i++) q.edge.array[(q.start + i) * 3 + 2] = on ? q.k : 0;
      q.edge.needsUpdate = true;
    }
  }
}
