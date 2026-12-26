import { ImprovedNoise } from 'three/addons/math/ImprovedNoise.js';
import { kobeElevation } from './kobe-relief.mjs';
import { landingGround, landingShore } from './landing-layout.mjs?v=4';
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
  valley: { mode: 1, label: '山谷砲兵陣地', relief: 220, trees: 220, rocks: 90 },
  forest: { mode: 2, label: '山麓林地', relief: 110, trees: 1200, rocks: 45 },
  depot: { mode: 3, label: '工業補給基地', relief: 35, trees: 0, rocks: 25 },
  badlands: { mode: 4, label: '荒野防線', relief: 130, trees: 0, rocks: 130 },
  airfield: { mode: 5, label: '高原航空基地', relief: 55, trees: 20, rocks: 35 },
  fortress: { mode: 6, label: '山隘要塞', relief: 270, trees: 140, rocks: 105 },
  hillside: { mode: 2, label: '神戶山麓疏散線', relief: 193, trees: 260, rocks: 42 },
  landing: { mode: 7, label: '神戶外港', relief: 142, trees: 36, rocks: 20 },
};
// 市區街道的場地：1.5 公里見方的神戶市區，以及各關專用的長條城區
export const isTown = (name) => name === 'city' || !!BATTLEFIELDS[name]?.strip;
export const BAY = { shore:220, limit:1500, level:-1.5, bed:-8 };
export function overBay(world, pos) {
  return world.fieldRoute?.bayCrossing && Math.abs(pos.x) < BAY.shore && Math.abs(pos.z) < BAY.limit;
}
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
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
    const upper=smooth(430,1180,x)*F.relief;
    const ridge=.45+.55*(1-Math.abs(noise.noise(x/318,7,z/333)));
    const valleys=noise.noise(z/440,24,x/1050);
    const outerRidge=Math.pow(1-Math.abs(noise.noise((x+valleys*290)/495,18,z/650)),2.3);
    const foothills=smooth(550,1410,x)*F.relief*(outerRidge*.76+valleys*.42);
    const edge=Math.max(smooth(1400,4500,x),smooth(4100,5000,Math.abs(z)));
    return (h+upper*ridge+foothills)*(1-edge)+base*edge;
  }
  if(profile==='hillside'){
    // 戰線在坡麓緩台上。台地以北銜接既有神戶高程，以南向市區下降。
    const bench=smooth(-650,700,x)*48,north=-z;
    const rise=Math.max(0,north-155);
    const terrace=bench+Math.min(rise,440)*(.085+.018*noise.noise(x/185,2,z/248));
    const blend=Math.max(smooth(420,1150,north),smooth(165,650,z),smooth(710,1190,Math.abs(x)));
    if(!blend)return terrace;
    const foothill=route.relief?kobeElevation(route.relief,x-950,z-1430):
      13+smooth(90,1750,north)*(205+80*noise.noise(x/390,4,z/460));
    const slope=terrace+(foothill-terrace)*blend;
    const edge=smooth(3850,5000,Math.max(Math.abs(x),Math.abs(z)));
    return slope*(1-edge)+base*edge;
  }
  if(profile==='airfield'&&route.bayCrossing){
    if(Math.abs(x)<BAY.shore&&Math.abs(z)<BAY.limit)return BAY.bed;
    return base*smooth(1050,2350,Math.max(Math.abs(x),Math.abs(z)));
  }
  const r = Math.hypot(x, z);
  if (r > 2400) {
    const strength=smooth(2400,3400,r)*(1-smooth(4400,5000,Math.max(Math.abs(x),Math.abs(z))));
    const ridge=1-Math.abs(noise.noise(x/480,13,z/480));
    return base+strength*(ridge*ridge*180+noise.noise(x/190,29,z/190)*95);
  }
  // 近處為可作戰的緩坡，山稜從戰場邊緣抬起；路線與目標旁保留安全走廊。
  let clear = routeDistance(x, z, route.pts);
  if (profile === 'airfield') clear = Math.min(clear, Math.hypot(Math.max(0,Math.abs(x+420)-48),Math.max(0,Math.abs(z)-900)));
  for (const sec of route.secs) for (const t of sec.targets || []) clear = Math.min(clear, Math.hypot(x - t.x, z - t.z));
  for (const t of route.pads || []) clear = Math.min(clear, Math.hypot(x - t.x, z - t.z));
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
  const bay=profile==='airfield'&&route.bayCrossing;
  if(bay) {
    // 西岸兩列機庫與整備棟。主跑道及進場滑行道不放置儲槽。
    for(const [x,z,kind] of [
      [-285,-715],[-285,-620,'office'],[-285,-515],[-285,-435],[-285,-220,'workshop'],
      [-285,-130],[-285,-50],[-285,90,'office'],[-285,520],[-285,605],
      [-716,380],[-716,296],[-716,212,'workshop'],[-716,80],[-716,-10],[-716,-100],
      [-716,-287,'office'],[-716,-370],[-716,-450],[-716,-530],[-716,-665,'workshop'],
    ]) {
      if(routeDistance(x,z,route.pts)<72||structures.some(s=>Math.hypot(s.x-x,s.z-z)<70))continue;
      structures.push({x,z,target:false,kind,width:kind?26:54,depth:kind?24:42});
      if(structures.length>=30)break;
    }
  } else for (let i = 1; i < route.pts.length; i += 2) {
    const [x, z] = route.pts[i];
    const sx = Math.round(x / 120) * 120 + (i % 4 === 1 ? 60 : -60), sz = Math.round(z / 120) * 120 + 60;
    if (routeDistance(sx, sz, route.pts) < 42 || structures.some(t => Math.hypot(t.x - sx, t.z - sz) < 55)) continue;
    structures.push({ x: sx, z: sz, target: false });
  }
  if(!bay&&(profile==='airfield'||profile==='depot')) {
    // 服務建物集中在既有設施旁，保留任務走廊與跑道。
    const anchors=structures.filter(s=>!s.target);
    for(const [i,a] of anchors.entries())for(const side of [-1,1]) {
      const x=a.x+side*95,z=a.z+(i%2?90:-90);
      if(routeDistance(x,z,route.pts)<65||structures.some(s=>Math.hypot(s.x-x,s.z-z)<72))continue;
      if(profile==='airfield'&&Math.abs(x+420)<95&&Math.abs(z)<980)continue;
      structures.push({x,z,target:false,kind:(i+side)%2?'workshop':'office',width:26,depth:24});
    }
  }
  for(const s of structures) {
    if(bay&&s.target&&/機庫/.test(s.name)){s.hangar=true;s.width=51;s.depth=38;}
    else if(profile==='airfield'&&s.target&&/指揮|主雷達/.test(s.name))s.kind='tower';
    else if(s.target&&/防空|彈藥/.test(s.name))s.kind='bunker';
  }
  if(bay)return { ...BATTLEFIELDS.airfield, label:'神戶港・海上航空基地', structures, trees:0, rocks:0, bayCrossing:true };
  return { ...BATTLEFIELDS[profile], structures };
}

// 同一張網格將 65% 的頂點集中在中央 3 公里；反函數供碰撞取樣使用。
export function fieldGridCoordinate(i, segments, size, detailed = false) {
  const t = i / segments * 2 - 1;
  if (!detailed) return t * size / 2;
  const a = Math.abs(t), core = Math.min(1500, size * 0.3);
  return Math.sign(t) * (a <= 0.65 ? a / 0.65 * core : core + (a - 0.65) / 0.35 * (size / 2 - core));
}
export function fieldGridIndex(x, segments, size, detailed = false) {
  if (!detailed) return (x + size / 2) / size * segments;
  const a = Math.abs(x), core = Math.min(1500, size * 0.3);
  const t = a <= core ? a / core * 0.65 : 0.65 + (a - core) / (size / 2 - core) * 0.35;
  return (Math.sign(x) * t + 1) * segments / 2;
}
