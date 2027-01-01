import { HILL_MOUND, HILL_STRETCH, PORTAL, hillU } from './hillside-layout.mjs';
import { ImprovedNoise } from 'three/addons/math/ImprovedNoise.js';
import { kobeElevation } from './kobe-relief.mjs';
import { LANDFORMS } from './landforms.mjs';
import { landingGround, landingShore } from './landing-layout.mjs?v=7';
const noise = new ImprovedNoise();
// 關卡場地：沿用既有任務路線，路線周圍整平，地形與掩體只在換關時建立。
export const BATTLEFIELDS = {
  city: { mode: 0, label: '神戶街區', relief: 0, trees: 0, rocks: 0 },
  avenue: { mode: 0, strip: true, label: '神戶東西大街', relief: 0, trees: 0, rocks: 0 },
  wangan: { mode: 0, strip: true, label: '灣岸高速線', relief: 0, trees: 0, rocks: 0 },
  simulation: { mode:3, label:'虛擬演習', relief:0, trees:0, rocks:0 },
  kl: { mode:2, label:'吉隆坡環線', relief:190, trees:0, rocks:0 },
  tokyo: { mode:3, label:'東京灣岸', relief:0, trees:0, rocks:0 },
  taipei: { mode:1, label:'台北盆地', relief:140, trees:0, rocks:0 },
  // axis＝長條的前進軸；trees 只算走廊兩旁真的種下去的樹，遠坡的林相由地面貼圖表現
  valley: { mode: 1, label: '山谷砲兵陣地', relief: 260, trees: 420, rocks: 150, axis: 'z',
    clear: [[-56,-566,40],[188,-1352,36]],
    bounds: { x0: -120, x1: 240, z0: -1770, z1: 1770 }, grid: { x: [-520, 640], z: [-2100, 2100] }, roads: { i0: 0, i1: 1, j0: -14, j1: 14 } },
  // clear＝建物、營地、神社周圍不種樹的空地 [x, z, 半徑]
  forest: { mode: 2, label: '山麓林地', relief: 210, trees: 2100, rocks: 60, axis: 'z',
    clear: [[166,258,36],[148,292,28],[184,305,42],[196,348,16],[62,1560,48],[-58,1450,18],[178,884,26],[62,858,18],[186,640,22],[184,590,16],[302,560,18],[165,84,34],[165,-120,12],[165,-360,12],[165,-596,34],[-20,-1010,14],[-40,-1010,14],[-60,-1010,14],[-86,-1010,18],[66,-1190,28],[-58,-1440,34],[58,-1450,24],[-62,-1670,34],[62,-1670,40]],
    bounds: { x0: -160, x1: 400, z0: -1830, z1: 1770 }, grid: { x: [-560, 820], z: [-2100, 2100] }, roads: { i0: 0, i1: 2, j0: -15, j1: 14 } },
  depot: { mode: 3, label: '工業補給基地', relief: 60, trees: 0, rocks: 0, axis: 'x',
    bounds: { x0: -1770, x1: 1830, z0: -230, z1: 350 }, grid: { x: [-2000, 2000], z: [-900, 1000] }, roads: { i0: -14, i1: 14, j0: -1, j1: 2 } },
  badlands: { mode: 4, label: '荒野防線', relief: 130, trees: 0, rocks: 130 },
  fortress: { mode: 6, label: '山隘要塞', relief: 330, trees: 200, rocks: 190, axis: 'x', vault: { x0: -318, x1: 78, z0: -300, z1: -180 },
    bounds: { x0: -1780, x1: 1770, z0: -420, z1: 170 }, grid: { x: [-2100, 2100], z: [-800, 560] }, roads: { i0: -14, i1: 14, j0: -2, j1: 0 } },
  skyline: { mode: 0, strip: true, label: '神戶市政大街', relief: 0, trees: 0, rocks: 0 },
  bayside: { mode: 0, strip: true, label: '神戶灣航空基地', relief: 0, trees: 0, rocks: 0 },
  hillside: { mode: 2, label: '神戶山麓疏散線', relief: 193, trees: 460, rocks: 60,
    bounds: { x0: -700, x1: 2020, z0: -470, z1: 420 }, grid: { x: [-820, 2200], z: [-640, 540] } },
  // bounds＝機體活動範圍；grid＝地形頂點集中的範圍（x 起訖、z 起訖），長條場地用
  landing: { mode: 7, label: '神戶外港', relief: 142, trees: 150, rocks: 40,
    bounds: { x0: -700, x1: 700, z0: -700, z1: 2690 }, grid: { x: [-700, 1300], z: [-700, 2900] }, annex: 'naval' },
};
// 市區街道的場地：1.5 公里見方的神戶市區，以及各關專用的長條城區
export const isTown = (name) => name === 'city' || !!BATTLEFIELDS[name]?.strip;
// 第 8 關的航道：|x|<shore、z>z0 是海
export const BAY = { shore:420, z0:-700, level:-1.5, bed:-8 };
// 第 10 關的運河：北邊來的主河道 → 沿運河大道轉東 → 往南出海。v＝南北向；街道跨河的地方是橋，照走
export const RIVER = [{ x0:738, x1:822, z0:-820, z1:222, v:true }, { x0:822, x1:1422, z0:138, z1:222 }, { x0:1338, x1:1422, z0:222, z1:820, v:true }];
export const RIVER_LEVEL = -2.4, RIVER_BED = -6;
export function inRiver(x, z) {
  for (const q of RIVER) if (x > q.x0 && x < q.x1 && z > q.z0 && z < q.z1) {
    const t = q.v ? z : x;
    return !((!q.v || Math.abs(z) < 260) && Math.abs(t - 120 * Math.round(t / 120)) < 17);
  }
  return false;
}
export const inBay = (x, z) => Math.abs(x) < BAY.shore && z > BAY.z0;
export function overBay(world, pos) {
  return world.fieldRoute?.bayCrossing && inBay(pos.x, pos.z);
}
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
// vault＝山腹坑道的範圍，裡面不長樹、不放石頭
export const inVault = (F, x, z, m = 0) => !!F?.vault && x > F.vault.x0 - m && x < F.vault.x1 + m && z > F.vault.z0 - m && z < F.vault.z1 + m;
export const inClearing = (F, x, z, m = 0) => !!F?.clear?.some(([u, v, r]) => Math.hypot(x - u, z - v) < r + m);
export function routeDistance(x, z, pts) {
  let d = Infinity;
  for (let i = 1; i < pts.length; i++) {
    const [ax, az] = pts[i - 1], [bx, bz] = pts[i], dx = bx - ax, dz = bz - az;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
    d = Math.min(d, Math.hypot(x - ax - dx * t, z - az - dz * t));
  }
  return d;
}
export function fieldHeight(x, z, profile, route, base = 0) {
  const F = BATTLEFIELDS[profile];
  if (!F || !F.mode) return base;
  if(profile==='simulation')return 0;
  if(profile==='kl')return base*smooth(960,1540,Math.hypot(x,z));
  if(profile==='tokyo')return -4*smooth(116,131,z);
  if(profile==='taipei'){
    if(route.district==='grassland'){
      const edge=smooth(600,1500,Math.hypot(x,z));
      return base*(.32+.68*edge);
    }
    const relief=base*smooth(730,1220,Math.hypot(x,z));
    return relief-(route.riverBed?.(x,z) || 0);
  }
  if (profile === 'landing') {
    const h=landingGround(x,z);
    if(x<landingShore(z))return h+(base-h)*smooth(4100,5000,Math.max(Math.abs(x),Math.abs(z)));
    // 基地與東側市街是平地；山從市街後面、指揮庭後面升起
    const plain=smooth(150,330,z), from=430+plain*320, upper=Math.max(smooth(from,from+750,x),.8*smooth(2790,3500,z)*smooth(-230,140,x))*F.relief;
    const ridge=.45+.55*(1-Math.abs(noise.noise(x/318,7,z/333)));
    const valleys=noise.noise(z/440,24,x/1050);
    const outerRidge=Math.pow(1-Math.abs(noise.noise((x+valleys*290)/495,18,z/650)),2.3);
    const foothills=smooth(550+plain*230,1410+plain*120,x)*F.relief*(outerRidge*.76+valleys*.42);
    const edge=Math.max(smooth(1400,4500,x),smooth(4100,5000,Math.abs(z)));
    return (h+upper*ridge+foothills)*(1-edge)+base*edge;
  }
  if(profile==='hillside'){
    // 戰線在坡麓緩台上。台地以北銜接既有神戶高程，以南向市區下降。
    // 新拉開的路段沿用同一道坡，兩側各有自己的山形：山溪、台地、杉林谷、貯木場、切通；最後整座山擋在隧道後面
    const wide=x,off=Math.abs(z-10);let flank=0;
    for(const [k,[a,c]] of HILL_STRETCH.entries()){
      const on=smooth(a-20,a+70,x)*(1-smooth(c-70,c+20,x));if(!on||!k)continue;
      const [n0,nh,s0,sh]=[[],[165,34,230,16],[190,48,999,0],[128,64,140,50],[170,70,185,34],[104,58,104,58]][k];
      const crag=.62+.38*Math.pow(1-Math.abs(noise.noise(x/105,31,z/130)),2)+.10*noise.noise(x/34,7,z/34);
      flank+=on*crag*(z<10?nh*smooth(n0,n0+(k===5?95:230),off):sh*smooth(s0,s0+(k===5?95:170),off)*(k===5?1:1-smooth(420,640,off)));
    }
    if(x>PORTAL-90){
      const side=smooth(52,80,Math.abs(z-38)),deep=smooth(PORTAL+72,PORTAL+104,x);
      flank=Math.max(flank,HILL_MOUND(x,z)*Math.max(side*smooth(PORTAL-88,PORTAL-22,x),deep));
    }
    x=hillU(x);
    const bench=smooth(-650,700,x)*48,north=-z;
    const rise=Math.max(0,north-155);
    const terrace=bench+Math.min(rise,440)*(.085+.018*noise.noise(x/185,2,z/248));
    const blend=Math.max(smooth(420,1150,north),smooth(165,650,z),smooth(710,1190,Math.abs(x)));
    if(!blend)return terrace+flank;
    const foothill=route.relief?kobeElevation(route.relief,x-950,z-1430):
      13+smooth(90,1750,north)*(205+80*noise.noise(x/390,4,z/460));
    const slope=terrace+(foothill-terrace)*blend+flank*(1-smooth(900,1400,Math.max(off,wide-PORTAL+500)));
    const edge=smooth(3850,5000,Math.max(Math.abs(wide),Math.abs(z)));
    return slope*(1-edge)+base*edge;
  }
  if (LANDFORMS[profile]) {
    let clear = routeDistance(x, z, route.pts);
    for (const sec of route.secs) for (const t of sec.targets || []) clear = Math.min(clear, Math.hypot(x - t.x, z - t.z));
    for (const t of route.pads || []) clear = Math.min(clear, Math.hypot(x - t.x, z - t.z));
    if (Math.max(Math.abs(x), Math.abs(z)) >= 5000) return base;
    // 坑道裡是整平的地板
    const V = F.vault, level = V ? smooth(0, 14, Math.max(V.x0 - x, x - V.x1, V.z0 - z, z - V.z1)) : 1;
    return level && level * LANDFORMS[profile](x, z, clear, route, base, F.relief);
  }
  const r = Math.hypot(x, z);
  if (r > 2400) {
    const strength=smooth(2400,3400,r)*(1-smooth(4400,5000,Math.max(Math.abs(x),Math.abs(z))));
    const ridge=1-Math.abs(noise.noise(x/480,13,z/480));
    return base+strength*(ridge*ridge*180+noise.noise(x/190,29,z/190)*95);
  }
  // 近處為可作戰的緩坡，山稜從戰場邊緣抬起；路線與目標旁保留安全走廊。
  let clear = routeDistance(x, z, route.pts);
  for (const sec of route.secs) for (const t of sec.targets || []) clear = Math.min(clear, Math.hypot(x - t.x, z - t.z));
  const wx=x+noise.noise(x/600,7,z/600)*180,wz=z+noise.noise(x/600,19,z/600)*180;
  const ridge = .24+Math.pow(1-Math.abs(noise.noise(wx/350,11,wz/350)),2)*.65+noise.noise(wx/130,23,wz/130)*.18;
  const outer = smooth(650, 1250, r), inner = smooth(70, 170, clear);
  const h = F.relief * ridge * (outer + (1 - outer) * 0.24) * inner;
  return h * (1 - smooth(1650, 2400, r)) + base * smooth(1650, 2400, r);
}
export function fieldLayout(profile, route) {
  if (profile === 'simulation' || profile === 'kl' || profile === 'tokyo' || profile === 'taipei') return { ...BATTLEFIELDS[profile], structures:[] };
  if (profile === 'landing') return { ...BATTLEFIELDS.landing, structures: [] };
  if (profile === 'hillside') return { ...BATTLEFIELDS.hillside, structures: [] };
  const targets = route.secs.flatMap(s => s.targets || []).map(t => ({ x: t.x, z: t.z, target: true, name: t.name }));
  const structures = [...targets];
  for(const s of structures) {
    if(/防空|彈藥/.test(s.name))s.kind='bunker';
  }
  return { ...BATTLEFIELDS[profile], structures };
}

// 同一張網格將 65% 的頂點集中在中央 3 公里；反函數供碰撞取樣使用。
//   detailed 傳 [起, 訖] 時改集中在那一段（長條場地），兩側各分 17.5%
export function fieldGridCoordinate(i, segments, size, detailed = false) {
  const t = i / segments * 2 - 1;
  if (!detailed) return t * size / 2;
  if (detailed.length) {
    const [lo, hi] = detailed, u = i / segments;
    return u < .175 ? -size / 2 + u / .175 * (lo + size / 2) : u > .825 ? hi + (u - .825) / .175 * (size / 2 - hi) : lo + (u - .175) / .65 * (hi - lo);
  }
  const a = Math.abs(t), core = Math.min(1500, size * 0.3);
  return Math.sign(t) * (a <= 0.65 ? a / 0.65 * core : core + (a - 0.65) / 0.35 * (size / 2 - core));
}
export function fieldGridIndex(x, segments, size, detailed = false) {
  if (!detailed) return (x + size / 2) / size * segments;
  if (detailed.length) {
    const [lo, hi] = detailed;
    return segments * (x < lo ? (x + size / 2) / (lo + size / 2) * .175 : x > hi ? .825 + (x - hi) / (size / 2 - hi) * .175 : .175 + (x - lo) / (hi - lo) * .65);
  }
  const a = Math.abs(x), core = Math.min(1500, size * 0.3);
  const t = a <= core ? a / core * 0.65 : 0.65 + (a - core) / (size / 2 - core) * 0.35;
  return (Math.sign(x) * t + 1) * segments / 2;
}
