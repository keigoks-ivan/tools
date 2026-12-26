// 神戶灣航空基地：第 8 關專用的長條地圖。由東往西（−x）一路前進：
//   東區商店街 → 臨港大道 → 倉庫街 → 東碼頭 → 飛越 840 公尺寬的航道 → 西防波堤 → 填海機場（跑道、機庫、管制塔）→ 防空指揮所。
//   東岸街區用 env.js 市區那一套；海面、碼頭、大橋與整座機場由這裡蓋。機場的鋪面畫在 AIRSIDE_GROUND（地形著色器）。
import { dressAvenue, avenueHeight } from './avenue.mjs';
import { BAY } from './battlefields.js';
import { harborWater } from './urban.js';
import { cargoShip, controlTower, detailKit, fighter, quayCrane, transport } from './airfield-bay.mjs';
import { fieldRadar } from './fieldart.js';
import { RUNWAY } from './runway.mjs';
import * as THREE from 'three';

const B = 120, EAST = 480, WEST = -BAY.shore;
export const BAYSIDE = {
  half: 1800, side: 240, east: BAY.shore + 20,
  bounds: { x0: -1785, x1: 1745, z0: -345, z1: 236 },
  roads: { i0: -14, i1: 14, j0: -1, j1: 1 },
  rect: { x0: BAY.shore, z0: -240, x1: 1800, z1: 240 },   // 照市區畫路面的範圍：只有東岸
  decks: [],
  yard: () => true,
  open: (x) => x < BAY.shore + 20,
  tree: (x) => (x < 900 ? null : x < 1320 ? 2 : 1),
};
export const baysideHeight = avenueHeight;
// 任務目標：路線旁的可破壞設施。z 都離開戰車走的 0、±120 車道
export const BAYSIDE_TARGETS = [
  { x: 548, z: -62, w: 24, d: 26, H: 11, kind: 'mast' }, { x: 548, z: 62, w: 24, d: 26, H: 11, kind: 'mast' },
  { x: -540, z: -62, w: 30, d: 32, H: 12, kind: 'radar' }, { x: -1020, z: -66, w: 52, d: 40, H: 17, kind: 'hangar' },
  { x: -1500, z: -62, w: 32, d: 32, H: 13, kind: 'radar' }, { x: -1735, z: -62, w: 40, d: 34, H: 15, kind: 'command' },
];

export function baysidePlan() {
  const cells = [];
  for (let bi = EAST / B; bi < BAYSIDE.half / B; bi++) for (let bj = -2; bj < 2; bj++) cells.push([bi, bj]);
  const offices = { '-5,-3': [[-590, -494, -332, -286, 5]], '-13,-3': [[-1550, -1462, -334, -284, 6]] };   // 機場端的聯檢大樓與航管辦公樓
  for (const k of Object.keys(offices)) cells.push(k.split(',').map(Number));
  const control = { '10,-1': [[1236, 1280, -86, -34, 10]], ...offices };
  return {
    strip: BAYSIDE, seed: 5923, chunks: 8, cells, half: BAYSIDE.half,
    chunkOf: (x) => (x < 0 ? 7 : Math.min(6, Math.max(0, Math.floor((x - EAST) / (BAYSIDE.half - EAST) * 7)))),
    kind(bi, bj, roll) {
      const x = (bi + .5) * B;
      if (control[bi + ',' + bj]) return 'build';
      if (bi === 4) return bj === -1 || bj === 0 ? 'plaza' : 'lot';
      if (x < 1080) return roll < .24 ? 'lot' : 'depot';
      return roll < .06 ? 'park' : roll < .2 ? 'ruin' : roll < .26 ? 'lot' : 'build';
    },
    scale: (x) => (x > 1320 ? .46 : .8),
    district: (x) => (x > 1320 ? 'old' : x > 0 ? 'east' : 'base'),
    lots: (bi, bj) => control[bi + ',' + bj],
    clear: () => false, tone: 1.25,
    // 背景街廓讓開航道、機場與碼頭
    reserve: (x0, x1, z0, z1) => (x1 > EAST - 60 && x0 < BAYSIDE.half + 20 && z0 < 248 && z1 > -248) || (x0 < EAST - 20 && x1 > WEST - 20 && z1 > BAY.z0 - 60)
      || (x0 < WEST + 10 && x1 > -2050 && z1 > -420),
    paved: [[420, 620, 236, 820], [420, 470, -700, 240]],
  };
}

// 機場鋪面（接在地形著色器算完底色之後）：跑道、滑行道、停機坪、草地。座標是世界公尺
export const AIRSIDE_GROUND = /* glsl */`
  float airRough=-1.0;
  if(bayCrossing>.5 && vTW.x<${(WEST + 1).toFixed(1)}) {
    vec2 q=vTW.xz; float fw=max(fwidth(q.x),fwidth(q.y)), near=1.0-smoothstep(.15,1.4,fw);
    float inX=step(-1905.0,q.x), rz=q.y-${RUNWAY.z.toFixed(1)};
    float run=inX*step(abs(rz),${RUNWAY.half.toFixed(1)}+7.0)*step(${RUNWAY.x0.toFixed(1)}-60.0,q.x)*step(q.x,${RUNWAY.x1.toFixed(1)}+40.0);
    float apron=inX*step(-352.0,q.y)*step(q.y,90.0);
    float link=0.0; for(int i=0;i<4;i++) link=max(link,step(abs(q.x+${(720).toFixed(1)}+float(i)*300.0-(q.y-64.0)*.32),13.0));
    link*=step(89.0,q.y)*step(q.y,150.0);
    float n1=tn(q*.045),n2=tn(q*.31),n3=tn(q*1.9);
    // 草地：割過的條紋、排水溝邊枯黃
    vec3 lawn=mix(grass*vec3(.66,.80,.52),grass*vec3(.96,.88,.56),smoothstep(.4,.8,n1))*(.80+.16*step(.5,fract(q.x/26.0)))*(.8+.35*n2);
    base=mix(base,lawn,inX*step(-420.0,q.y));
    // 停機坪：7.5 公尺分格的混凝土板，板與板深淺不一，有修補、油漬、輪痕
    vec2 cell=floor(q/7.5), lp=abs(fract(q/7.5)-.5); float ct=th(cell);
    vec3 slab=mix(vec3(.30,.30,.285),(surfaceReady>.5?scanned(q/3.4,vec2(.5,.5)):vec3(.30)),.42)*vec3(1.02,1.0,.95)*(.62+.16*ct+.26*n1);
    slab*=1.0-.42*near*(1.0-smoothstep(.006,.016,.5-max(lp.x,lp.y)));
    slab=mix(slab,slab*.52,smoothstep(.62,.86,n1*.55+n2*.45)*.7);
    slab=mix(slab,vec3(.10,.10,.10),step(.965,ct)*.62);
    float roll=smoothstep(.9,.0,abs(abs(q.y+6.0+3.0*sin(q.x*.011))-3.4)-.5);
    slab*=1.0-.22*roll*(.5+.5*n2);
    base=mix(base,slab,max(apron,link)); airRough=mix(airRough,.88-.34*smoothstep(.66,.86,n1*.55+n2*.45),max(apron,link));
    // 跑道：瀝青、溝槽、落地胎痕
    float centre=exp(-abs(rz)*.11), tdz=exp(-pow((q.x+640.0)/170.0,2.0))+exp(-pow((q.x+1600.0)/170.0,2.0));
    vec3 tar=texture2D(asphD,q/7.0).rgb*(.62+.22*n1+.1*n3)*mix(1.0,.58,min(1.0,centre*(.25+tdz)*(.55+.6*tn(vec2(q.x*.02,q.y*1.1)))));
    base=mix(base,tar,run); airRough=mix(airRough,.86,run);
    // 白線：邊線、中心虛線、跑道頭斑馬紋、瞄準點
    float in1=step(${RUNWAY.x0.toFixed(1)},q.x)*step(q.x,${RUNWAY.x1.toFixed(1)}), endD=min(q.x-(${RUNWAY.x0.toFixed(1)}),${RUNWAY.x1.toFixed(1)}-q.x);
    float white=aaLine(abs(abs(rz)-28.4),.5)+aaLine(abs(rz),.45)*step(fract(q.x/60.0),.55)*step(70.0,endD);
    white+=step(6.0,endD)*step(endD,42.0)*step(fract((rz+27.0)/4.5),.45)*step(abs(rz),26.5)*step(2.0,abs(rz));
    white+=step(150.0,endD)*step(endD,196.0)*step(abs(abs(rz)-11.0),3.4);
    base=mix(base,vec3(.62,.62,.58)*(.72+.3*n2),run*in1*clamp(white,0.0,1.0)*(.45+.5*smoothstep(.2,.65,n3))*(1.0-.5*centre));
    // 黃線：滑行道中線、停機導引弧線、紅色服務道邊線
    float yel=aaLine(abs(q.y-22.0),.17)*apron+aaLine(abs(q.x+720.0+300.0*floor((-q.x-720.0+(q.y-64.0)*.32)/300.0+.5)-(q.y-64.0)*.32),.17)*link;
    float bay1=mod(q.x+60.0,120.0)-60.0; yel+=apron*aaLine(abs(bay1),.15)*step(-128.0,q.y)*step(q.y,22.0)*step(abs(abs(q.y+52.0)),74.0);
    base=mix(base,vec3(.60,.40,.05),clamp(yel,0.0,1.0)*(.5+.45*n3));
    float red=apron*(aaLine(abs(q.y+134.0),.14)+aaLine(abs(q.y+146.0),.14)); base=mix(base,vec3(.42,.07,.05),clamp(red,0.0,1.0)*.75);
    float dash=apron*aaLine(abs(q.y+140.0),.1)*step(fract(q.x/6.0),.5); base=mix(base,vec3(.6),dash*.7);
    G=vec4(0.0,max(max(apron,link),run),0.0,0.0); airside=max(max(apron,link),run);
  }`;

export function dressBayside(world, kit, plan, r) {
  const { GeoBucket, addBox, architecturalMaterial } = kit, scene = world.scene, out = dressAvenue(world, kit, plan, r);
  const mat = architecturalMaterial(world.A); mat.color.setHex(0xffffff);
  const put = (bucket, material = mat) => { const m = new THREE.Mesh(bucket.geometry(), material); m.castShadow = m.receiveShadow = true; scene.add(m); bucket.geo = m.geometry; return m; };
  const tools = { box: addBox, bucket: () => new GeoBucket(), put };
  const steel = [.17, .195, .21, 0, 2], white = [.80, .80, .76, 0, 6], red = [.50, .075, .045, 0, 6], concrete = [.56, .57, .53, 0, 1], glass = [.07, .13, .16, 0, 4], yellow = [.80, .43, .06, 0, 6], rubber = [.043, .049, .055, 0, 3], grey = [.50, .53, .53, 0, 2];

  // ---- 海面：跟神戶灣同一種水。航道一塊、機場南側一塊
  const seaMat = harborWater('z', 820), sea = [];
  for (const [x0, x1, z0, z1] of [[-BAY.shore, BAY.shore, BAY.z0, 822], [-3000, -BAY.shore, 300, 822]]) {
    const g = new THREE.PlaneGeometry(x1 - x0, z1 - z0).rotateX(-Math.PI / 2).translate((x0 + x1) / 2, BAY.level, (z0 + z1) / 2);
    const m = new THREE.Mesh(g, seaMat); m.name = 'kobe-bay'; m.receiveShadow = true; m.userData.noAO = true; scene.add(m); sea.push(m);
    m.onBeforeRender = () => { seaMat.userData.seaTime.value = performance.now() * .001; };
  }

  // ---- 兩岸岸壁、碼頭吊車、貨輪
  const shore = detailKit(world, tools), { box, beam } = shore, S = BAY.shore;
  for (const s of [-1, 1]) {
    for (let z = BAY.z0; z < 820; z += 40) box(s * S - 1, s * S + 1, -8, .3, z, z + 40, concrete);
    for (let z = BAY.z0 + 8; z < 800; z += 22) { box(s * S - 1.6, s * S + 1.6, -1.8, .34, z, z + 1.7, rubber); box(s * S + s * 1.2 - .5, s * S + s * 1.2 + .5, .3, .95, z + 6, z + 7, steel); }
    for (let z = BAY.z0; z < 815; z += 1.6 * 14) box(s * S + s * .4 - .22, s * S + s * .4 + .22, .3, .55, z, z + 11, yellow);
  }
  for (let x = -2990; x < -S; x += 40) { box(x, x + 40, -8, .3, 299, 301.5, concrete); box(x, x + 40, .3, 1.5, 299, 299.7, concrete); }
  box(-S, S, -8, .3, BAY.z0 - 1, BAY.z0 + 1, concrete);
  for (const z of [-214, -138, 142, 214, 330, 404]) quayCrane({ ...shore, solid: (a, b, c, d, t) => shore.solid(a + 200, b + 200, c, d, t), box: (a, b, ...v) => box(a + 200, b + 200, ...v), beam: (a, b, ...v) => beam([a[0] + 200, a[1], a[2]], [b[0] + 200, b[1], b[2]], ...v) }, z);
  const freight = [[.16, .32, .45, .2, 2], [.45, .13, .07, .2, 2], [.60, .61, .57, .2, 2], [.12, .30, .27, .2, 2], [.50, .28, .10, .2, 2]];
  const container = (x, y, z, i) => { box(x, x + 12, y, y + 2.76, z, z + 2.46, freight[i % 5]); for (const a of [x, x + 12]) box(a - .06, a + .06, y + .1, y + 2.66, z + .2, z + 2.26, steel); };
  cargoShip(shore, container, 200 - 14, 40); cargoShip(shore, container, 200 - 14, 260);
  // 沿著碼頭放低的貨櫃列；0 號街口前面留空，讓機體起跑
  for (let z = -330; z < 330; z += 16) { if (Math.abs(z) < 52 || Math.abs(z - 120) < 20 || Math.abs(z + 120) < 20) continue; const n = 1 + ((r() * 2.4) | 0); for (let k = 0; k < n; k++) for (let j = 0; j < 4; j++) container(447, k * 2.8, z + j * 2.9, (r() * 5) | 0); shore.solid(447, 459, z, z + 11.4, n * 2.8); }
  // 航道浮標與西防波堤：消波塊堤身、燈塔
  for (const z of [-250, -90, 95, 260]) for (const x of [-60, 150]) {
    const c = x > 0 ? red : [.05, .36, .18, 0, 6]; box(x - 1.6, x + 1.6, -2, -.6, z - 1.6, z + 1.6, c); beam([x, -.7, z], [x, 5, z], .5, c); box(x - .7, x + .7, 4.6, 6, z - .7, z + .7, c);
  }
  const hs = (k) => { const v = Math.sin(k * 127.1) * 43758.5; return v - Math.floor(v); };
  for (let z = -300; z < 300; z += 20) { if (Math.abs(z) < 60) continue; box(-309, -301, -8, 3.4, z, z + 20, concrete); box(-309, -307.6, 3.4, 5, z, z + 20, concrete); }
  for (let k = 0; k < 230; k++) { const z = -304 + hs(k) * 608; if (Math.abs(z) < 58) continue; const s = hs(k + 7) < .5 ? -1 : 1, x = -305 + s * (6 + hs(k + 3) * 8), a = hs(k + 5) * 6.28, y = -1.6 + hs(k + 9) * 2.6, L = 2.6; for (let j = 0; j < 3; j++) { const t = a + j * 2.09; beam([x, y + 1.2, z], [x + Math.cos(t) * L, y - .7, z + Math.sin(t) * L], 1.25, concrete); } beam([x, y + 1, z], [x, y + 3.4, z], 1.2, concrete); }
  for (const s of [-1, 1]) { const z = s * 66; for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4, b = a + Math.PI / 4, P = (t, y, q) => [-305 + Math.cos(t) * q, y, z + Math.sin(t) * q]; for (let j = 0; j < 5; j++) { const q0 = 3.2 - j * .3, q1 = 2.9 - j * .3; shore.face(P(a, 3.4 + j * 4, q0), P(a, 7.4 + j * 4, q1), P(b, 7.4 + j * 4, q1), P(b, 3.4 + j * 4, q0), s > 0 ? (j % 2 ? white : red) : white); } shore.face(P(a, 23.4, 1.5), P(a, 26, 1.5), P(b, 26, 1.5), P(b, 23.4, 1.5), glass); shore.face(P(a, 26, 2.1), P(a, 27.6, .1), P(b, 27.6, .1), P(b, 26, 2.1), red); } box(-307.4, -302.6, 23, 23.4, z - 2.4, z + 2.4, steel); shore.solid(-308, -302, z - 3, z + 3, 27); }

  // ---- 北口的跨海大橋：雙層橋面、兩座塔、斜張索
  const bz = -560, deck = 40;
  for (let x = -760; x < 760; x += 20) { box(x, x + 20, deck, deck + 2.4, bz - 13, bz + 13, grey); box(x, x + 20, deck + 2.4, deck + 3.6, bz + 12.6, bz + 13, white); box(x, x + 20, deck - 5, deck - 4.2, bz - 11, bz + 11, steel); for (const s of [-1, 1]) { beam([x, deck, bz + s * 11.4], [x + 10, deck - 4.6, bz + s * 11.4], .7, steel); beam([x + 10, deck - 4.6, bz + s * 11.4], [x + 20, deck, bz + s * 11.4], .7, steel); } }
  for (const x of [-740, -640, -540, 540, 640, 740]) box(x - 3, x + 3, 0, deck - 4, bz - 9, bz + 9, concrete);
  for (const x of [-250, 250]) {
    for (const s of [-1, 1]) { for (let k = 0; k < 6; k++) { const y0 = -8 + k * 22, y1 = y0 + 22, q = (y) => 17 - y * .055; beam([x, y0, bz + s * q(y0)], [x, y1, bz + s * q(y1)], 6 - k * .45, white); }
      for (let k = 1; k <= 9; k++) for (const t of [-1, 1]) beam([x, 118 - k * 5, bz + s * 11.4], [x + t * k * 25, deck + 2.4, bz + s * 12], .34, white); }
    for (const y of [36, 84, 118]) box(x - 2.6, x + 2.6, y, y + 4, bz - 14, bz + 14, white);
  }

  // ---- 機場
  controlTower(shore, -1380, -178);
  for (const [x, z, a] of [[-662, 58, 1], [-1140, 60, 1], [-1262, 60, -1], [-1380, 60, 1], [-660, -66, 1], [-780, -64, -1], [-900, -66, 1], [-1262, -66, 1], [-1382, -64, -1]]) transport(shore, x, z, a);
  // 航站大樓：長條玻璃立面、弧形屋頂、空橋
  const T = { x0: -960, x1: -640, z0: -214, z1: -176 };
  box(T.x0, T.x1, 0, 1, T.z0, T.z1, concrete); shore.solid(T.x0, T.x1, T.z0, T.z1, 18);
  for (let x = T.x0; x < T.x1; x += 8) {
    box(x, x + 8, 1, 6, T.z1 - 2, T.z1 - 1.4, glass); box(x, x + 8, 6, 7, T.z1 - 3, T.z1 + 1.6, concrete); box(x, x + 8, 7, 14, T.z1 - .6, T.z1, glass); box(x, x + 8, 1, 13, T.z0, T.z0 + .8, grey);
    for (const y of [9.2, 11.6]) box(x, x + 8, y, y + .16, T.z1, T.z1 + .16, grey); box(x - .18, x + .18, 1, 15, T.z1 - .1, T.z1 + .5, white); beam([x, 13, T.z1 + 5], [x, 9, T.z1], .35, white);
    const n = 8, P = (k, u) => { const t = k / n; return [x + u, 14 + 5.4 * Math.sin(t * Math.PI) + t * 1.5, T.z0 - 3 + (T.z1 - T.z0 + 11) * t]; };
    for (let k = 0; k < n; k++) { shore.face(P(k, 0), P(k + 1, 0), P(k + 1, 8), P(k, 8), k === 4 ? glass : grey); shore.face(P(k, 8).map((v, i) => v - (i === 1 ? .7 : 0)), P(k + 1, 8).map((v, i) => v - (i === 1 ? .7 : 0)), P(k + 1, 0).map((v, i) => v - (i === 1 ? .7 : 0)), P(k, 0).map((v, i) => v - (i === 1 ? .7 : 0)), white); }
  }
  for (const x of [T.x0, T.x1]) box(x - .4, x + .4, 1, 14.5, T.z0, T.z1, grey);
  for (const x of [-920, -800, -680]) { box(x - 2, x + 2, 5.4, 9, T.z1, -138, white); box(x - 2.1, x + 2.1, 6.4, 8, T.z1 + 3, -140, glass); box(x - 2.8, x + 2.8, 5, 9.4, -141, -135, grey); for (const z of [-150, -166]) box(x - .4, x + .4, 0, 5.4, z - .4, z + .4, steel); shore.solid(x - 2.8, x + 2.8, -152, -135, 9.4); }
  // 大型機庫：拱形屋頂、半開的滑門，看得到裡面
  const hangar = (cx, k) => {
    const w = 78, z0 = -318, z1 = -256, wall = 11, rise = 12, n = 14, A = (t) => [cx - Math.cos(t) * w / 2, wall + Math.sin(t) * rise], skin = k % 2 ? [.46, .50, .49, .2, 2] : [.55, .54, .50, .2, 2];
    box(cx - w / 2, cx - w / 2 + 1, 0, wall, z0, z1, skin); box(cx + w / 2 - 1, cx + w / 2, 0, wall, z0, z1, skin); box(cx - w / 2, cx + w / 2, 0, wall, z0, z0 + 1, skin); box(cx - w / 2, cx + w / 2, .05, .14, z0, z1, [.20, .20, .19, 0, 1]);
    for (let i = 0; i < n; i++) { const [ax, ay] = A(i / n * Math.PI), [bx, by] = A((i + 1) / n * Math.PI);
      shore.face([ax, ay, z0 - 1], [ax, ay, z1 + 2], [bx, by, z1 + 2], [bx, by, z0 - 1], i % 7 === 3 ? glass : skin); shore.face([bx, by - .5, z0], [bx, by - .5, z1 + 2], [ax, ay - .5, z1 + 2], [ax, ay - .5, z0], [.16, .17, .17, 0, 2]);
      const far = [[ax, wall, z0], [bx, wall, z0], [bx, by, z0], [ax, ay, z0]]; shore.face(...far, skin);
      for (const z of [z0 + 14, z0 + 30, z0 + 46]) beam([ax, ay - 1.2, z], [bx, by - 1.2, z], .5, steel); }
    for (const [a, b, z] of [[-39, -20, 1.4], [-24, -9, .4], [22, 39, 1.4]]) { box(cx + a, cx + b, 0, wall + 5, z1 + z - .3, z1 + z, [.40, .43, .42, .2, 2]); for (let u = a + 1; u < b; u += 3) box(cx + u, cx + u + .3, 0, wall + 5, z1 + z, z1 + z + .2, steel); box(cx + a + 2, cx + b - 2, 8, 10, z1 + z, z1 + z + .1, glass); }
    box(cx - 12, cx + 24, wall + 4.4, wall + 5.4, z1, z1 + 1.4, yellow);
    for (let y = 2; y < wall; y += 3) box(cx - w / 2 - .2, cx + w / 2 + .2, y, y + .14, z0 - .3, z0, steel);
    shore.solid(cx - w / 2, cx + w / 2, z0, z1, 22);
  };
  [-1140, -1260, -1380, -1620].forEach(hangar);
  // 停機坪：混凝土掩體夾著戰機、水泥防爆牆、軍用貨櫃與油囊，讓空曠的坪上有掩護。避開 120 公尺一格的車道
  const wall = (x0, x1, z0, z1, h) => { const long = x1 - x0 > z1 - z0, n = Math.max(1, Math.round((long ? x1 - x0 : z1 - z0) / 2.4));
    for (let k = 0; k < n; k++) { const a = k / n, b = (k + 1) / n - .012, X = long ? [x0 + (x1 - x0) * a, x0 + (x1 - x0) * b] : [x0, x1], Z = long ? [z0, z1] : [z0 + (z1 - z0) * a, z0 + (z1 - z0) * b], c = concrete.map((v, i) => (i < 3 ? v * (.86 + hs(k + x0) * .2) : v));
      box(...X, 0, .6, Z[0] - (long ? .5 : 0), Z[1] + (long ? .5 : 0), c); box(...X, .6, h, ...Z, c); } shore.solid(x0, x1, z0, z1, h); };
  for (const [x, z, s] of [[-540, 74, 1], [-590, 74, 1], [-780, 76, 1], [-845, 76, 1], [-1020, 76, 1], [-1500, 76, 1], [-1560, 76, 1], [-1625, 76, 1]]) {
    fighter(shore, x, z - 8, s); for (const u of [-14, 13]) wall(x + u, x + u + 1, z - 22, z + 12, 5); wall(x - 14, x + 14, z + 12, z + 13, 5);
  }
  for (const [x, z, n] of [[-505, 30, 9], [-650, -28, 10], [-745, 30, 9], [-865, -30, 11], [-985, 32, 9], [-1110, 30, 8], [-1225, -30, 9], [-1290, 32, 10], [-1420, -30, 8], [-1545, 30, 10], [-1590, -34, 7]]) wall(x - n * 1.2, x + n * 1.2, z, z + .7, 3.4);
  for (const [x, z] of [[-615, 32], [-700, -98], [-880, 36], [-1090, -96], [-1160, -34], [-1425, 36], [-1660, 40], [-1690, -100], [-770, -98]]) for (let j = 0; j < 3; j++) for (let k = 0; k < 1 + (j + (x & 1)) % 2 + (j === 1 ? 1 : 0); k++) {
    container(x - 6, k * 2.8, z - 4.4 + j * 3, j + k); if (!k) shore.solid(x - 6, x + 6, z - 4.4 + j * 3, z - 1.9 + j * 3, 5.6); }
  for (const [x, z] of [[-1185, -98], [-1330, -96], [-920, -98]]) { for (let k = 0; k < 3; k++) { const g = [.20, .22, .15, 0, 3]; box(x + k * 9 - 3.6, x + k * 9 + 3.6, 0, 1, z - 5, z + 5, g); box(x + k * 9 - 2.8, x + k * 9 + 2.8, 1, 1.7, z - 4.2, z + 4.2, g); } wall(x - 6, x + 24, z - 8, z - 7.2, 2); }
  // 碼頭：跨載機與待運貨櫃
  for (const [x, z] of [[505, -170], [505, 175], [560, -190]]) { for (const a of [-3, 3]) { for (const b of [-6, 6]) box(x + a - .5, x + a + .5, 0, 12, z + b - .5, z + b + .5, yellow); box(x + a - .5, x + a + .5, 11.4, 12.8, z - 7, z + 7, yellow); box(x + a - .7, x + a + .7, 0, 1.6, z - 7.4, z + 7.4, rubber); } box(x - 3.4, x + 3.4, 12.6, 13.4, z - 4, z + 4, steel); box(x + 3.4, x + 5.4, 9.4, 11.8, z - 6, z - 3, glass); box(x - 1.3, x + 1.3, 5, 7.8, z - 6, z + 6, freight[0]); shore.solid(x - 3.7, x + 3.7, z - 7.4, z + 7.4, 13); }
  for (const [bx0, bz0] of [[492, 150], [530, 150], [568, 150], [530, -208], [568, -168]]) for (let j = 0; j < 7; j++) { const n = 1 + ((hs(bx0 + j * 3) * 3.4) | 0); for (let k = 0; k < n; k++) container(bx0, k * 2.8, bz0 + 34 + j * 2.7 - 34, (hs(bx0 * k + j) * 5) | 0); shore.solid(bx0, bx0 + 12, bz0 + j * 2.7, bz0 + j * 2.7 + 2.46, n * 2.8); }
  // 地勤：油罐車、拖車、行李車、發電車；進場燈、距離牌、風向袋、圍界
  const cart = (x, z, k) => {
    if (k === 0) { box(x - 5, x + 5, .7, 1.1, z - 1.2, z + 1.2, steel); box(x - 4.6, x + 2, 1.1, 3.1, z - 1.1, z + 1.1, white); box(x - 4.7, x + 2.1, 1.7, 2.1, z - 1.15, z + 1.15, red); box(x + 2.6, x + 4.8, 1, 3, z - 1.15, z + 1.15, yellow); box(x + 3.6, x + 4.85, 2, 2.8, z - 1, z + 1, glass); }
    else if (k === 1) { box(x - 2, x + 2, .5, 1.5, z - 1.1, z + 1.1, yellow); box(x - .6, x + .8, 1.5, 2.6, z - .9, z + .9, glass); }
    else { for (let j = 0; j < 4; j++) { box(x + j * 3 - 1.2, x + j * 3 + 1.2, .4, .7, z - .8, z + .8, steel); box(x + j * 3 - 1, x + j * 3 + 1, .7, 1.9, z - .7, z + .7, [[.30, .33, .36], [.42, .30, .18], [.22, .28, .22]][j % 3]); } }
    for (const a of [-3.4, 3]) for (const b of [-1.1, 1.1]) if (k === 0) box(x + a - .5, x + a + .5, 0, 1, z + b - .2, z + b + .2, rubber);
  };
  for (let k = 0; k < 26; k++) { const x = -610 - hs(k + 40) * 1100, z = [-152, -128, 34, 48, -226][(hs(k + 60) * 5) | 0]; if (Math.abs(x + 1020) < 40 || Math.abs(x + 1500) < 28 || world.nearBoxes(x, z, 9, []).length) continue; cart(x, z, k % 3); }
  for (let x = RUNWAY.x0; x <= RUNWAY.x1; x += 30) for (const s of [-1, 1]) { const z = RUNWAY.z + s * 33; box(x - .3, x + .3, 0, .4, z - .3, z + .3, steel); if (((x - RUNWAY.x0) % 300) === 0) box(x - .25, x + .25, .2, 1.7, z + s * 9 - 1.6, z + s * 9 + 1.6, [.05, .05, .05]); }
  for (let x = -1890; x < -430; x += 6) { box(x - .05, x + .05, 0, 2.6, 292, 292.1, steel); } for (const y of [1, 1.8, 2.5]) box(-1890, -430, y, y + .05, 292, 292.05, steel);
  for (let x = -1740; x < -440; x += 100) { box(x - .28, x + .28, 0, 26, -154.3, -153.7, grey); box(x - 3.4, x + 3.4, 25.4, 26, -154.6, -153.4, steel); for (const u of [-2.4, -.8, .8, 2.4]) box(x + u - .5, x + u + .5, 24.7, 25.4, -153.5, -153, white); }
  shore.finish();

  // ---- 任務設施：登記成可破壞建築
  const walls = new GeoBucket(), recs = [];
  const q = (a, b, c, d, tint) => { const n = new THREE.Vector3().subVectors(new THREE.Vector3(...b), new THREE.Vector3(...a)).cross(new THREE.Vector3().subVectors(new THREE.Vector3(...c), new THREE.Vector3(...a))).normalize(), k = Math.abs(n.y) > .5 ? [0, 2] : Math.abs(n.x) > .5 ? [2, 1] : [0, 1]; walls.quad(a, b, c, d, n.toArray(), [a, b, c, d].map((p) => [p[k[0]] / 4, p[k[1]] / 4]), tint); };
  const bx = (...a) => addBox(walls, ...a, 4);
  for (const t of BAYSIDE_TARGETS) {
    const x0 = t.x - t.w / 2, x1 = t.x + t.w / 2, z0 = t.z - t.d / 2, z1 = t.z + t.d / 2, H = t.H, f0 = walls.p.length / 3, base = t.kind === 'command' ? [.50, .50, .46, .1, 1] : [.60, .60, .55, .1, 1];
    if (t.kind === 'hangar') {
      const n = 12, A = (k) => [t.x - Math.cos(k / n * Math.PI) * t.w / 2, 9 + Math.sin(k / n * Math.PI) * (H - 9)], skin = [.55, .57, .54, .2, 2];
      bx(x0, x1, 0, 9, z0, z1, skin);
      for (let k = 0; k < n; k++) { const [ax, ay] = A(k), [cx, cy] = A(k + 1); q([ax, ay, z0 - .6], [ax, ay, z1 + .6], [cx, cy, z1 + .6], [cx, cy, z0 - .6], k % 4 === 1 ? glass : skin); q([ax, 9, z1], [cx, 9, z1], [cx, cy, z1], [ax, ay, z1], skin); q([cx, 9, z0], [ax, 9, z0], [ax, ay, z0], [cx, cy, z0], skin); }
      for (let k = 0; k < 6; k++) { const a = x0 + 4 + k * (t.w - 8) / 6; bx(a, a + (t.w - 8) / 6 - .3, .1, 11, z1 + (k % 2) * .4, z1 + .3 + (k % 2) * .4, [.36, .40, .40, .2, 2]); bx(a + 1, a + 6, 7.4, 9, z1 + .7, z1 + .8, glass); }
      bx(x0 + 3, x1 - 3, 11, 12, z1, z1 + 1.4, yellow);
    } else {
      const floors = Math.max(2, Math.round(H / 4)), fh = H / floors; bx(x0, x1, 0, H, z0, z1, base);
      for (let k = 0; k < floors; k++) { const y = k * fh + 1.3; for (const s of [-1, 1]) { const zz = s > 0 ? z1 : z0, xx = s > 0 ? x1 : x0; bx(x0 + 1, x1 - 1, y, y + 1.5, zz - .06, zz + .06, glass); bx(xx - .06, xx + .06, y, y + 1.5, z0 + 1, z1 - 1, glass); bx(x0 - .3, x1 + .3, y + 1.6, y + 1.85, zz - .4, zz + .4, base); bx(xx - .4, xx + .4, y + 1.6, y + 1.85, z0 - .3, z1 + .3, base); for (let a = x0 + 3; a < x1; a += 3.4) bx(a - .14, a + .14, y, y + 1.5, zz - .16, zz + .16, white); for (let a = z0 + 3; a < z1; a += 3.4) bx(xx - .16, xx + .16, y, y + 1.5, a - .14, a + .14, white); } }
      bx(x0 - .4, x1 + .4, H, H + .9, z0 - .4, z0, base); bx(x0 - .4, x1 + .4, H, H + .9, z1, z1 + .4, base); bx(x0 - .4, x0, H, H + .9, z0, z1, base); bx(x1, x1 + .4, H, H + .9, z0, z1, base);
      for (let k = 0; k < 3; k++) bx(x0 + 2 + k * 4, x0 + 4.6 + k * 4, H, H + 1.9, z1 - 5, z1 - 2.6, grey);
      fieldRadar(t.x, t.z, H, q, bx, t.kind === 'mast');
    }
    const rec = { fB: walls, rB: walls, sB: {}, f0, f1: walls.p.length / 3, r0: f0, r1: f0, s0: 0, s1: 0, lamp: -1, x0, x1, z0, z1, H }; rec.box = { x0, x1, z0, z1, top: H + .3 };
    world.addCollider(rec.box); recs.push(rec);
  }
  put(walls); world._registerBlds(recs);
  out.bay = { time: { value: 0 }, dispose() {} };
  return out;
}
