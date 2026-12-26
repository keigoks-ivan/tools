// 長條戶外關卡的地形。每關一條貫穿全圖的走廊，地貌各不相同：
//   valley 溪谷：平底、兩側岩壁，溪流在路的另一側蜿蜒，過路處是涵洞
//   forest 山腰林道：西側上坡、東側是深谷   fortress 雪線上的山口   depot 海邊的平坦廠區
// 走廊與目標旁一律平整在 0 公尺；離走廊遠了才接回神戶的實際高程。
import { ImprovedNoise } from 'three/addons/math/ImprovedNoise.js';
const perlin = new ImprovedNoise();
const n = (x, k, z) => perlin.noise(x, k, z);
export const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// 前進軸上任一點的路線橫向位置。axis：'z' 表示沿 z 前進，回傳 x
export function centreAt(pts, u, axis) {
  const a = axis === 'z' ? 1 : 0, b = 1 - a, sign = Math.sign(pts.at(-1)[a] - pts[0][a]);
  if ((u - pts[0][a]) * sign <= 0) return pts[0][b];
  for (let i = 1; i < pts.length; i++) {
    const p = pts[i - 1], q = pts[i];
    if ((u - q[a]) * sign <= 0) return p[b] + (q[b] - p[b]) * (u - p[a]) / (q[a] - p[a] || 1);
  }
  return pts.at(-1)[b];
}
const ridged = (x, z, s, k) => Math.pow(1 - Math.abs(n(x / s, k, z / s)), 2);

// ---- 溪谷
export const VALLEY = { mid: 60, dams: [[0, 997], [120, -143]] };
// 溪流中心線；on＝這一段有沒有露天河道（堰體前後改走引水道）
export function riverAt(route, z) {
  const c = centreAt(route.pts, z, 'z');
  let x = 60 - Math.max(-62, Math.min(62, (c - 60) * 1.35)) + 13 * Math.sin(z / 61) + 7 * Math.sin(z / 27 + 1), on = 1;
  for (const [dx, dz] of VALLEY.dams) {
    on *= 1 - smooth(-95, -60, z - dz) * (1 - smooth(66, 84, z - dz));
    const near = smooth(60, 80, z - dz) * (1 - smooth(120, 260, z - dz));
    x += (dx + 32 - x) * near;
  }
  return { x, on };
}
function valley(x, z, clear, route, base, relief) {
  const off = x - VALLEY.mid, side = Math.sign(off) || 1, w = 122 + 20 * n(z / 260, side * 3, 1) + 7 * n(z / 60, side * 5, 2);
  const u = Math.abs(off) - w;
  let h = 0;
  if (u > -40) {
    // 支流切出的缺口讓岩壁一段段斷開；層狀的平台疊在岩壁上
    const gully = 1 - .72 * smooth(.16, .46, n(z / 175, side * 11, 4));
    const step = smooth(0, 46, u) * 46 + smooth(62, 104, u) * 40 + smooth(130, 190, u) * 34;
    const crag = 1 + .34 * n(x / 42, 8, z / 42) + .2 * n(x / 17, 9, z / 17);
    h = step * gully * crag + smooth(90, 640, u) * relief * (.35 + .9 * ridged(x, z, 420, 11)) + smooth(-40, 10, u) * 4;
  }
  h += (1.1 + 1.5 * n(x / 23, 5, z / 23)) * smooth(17, 40, clear) * (1 - smooth(-30, 10, u));
  const r = riverAt(route, z), d = Math.abs(x - r.x);
  h -= (3.9 * (1 - smooth(8, 17, d)) + h * (1 - smooth(14, 30, d))) * r.on * smooth(13, 19, clear);
  return blend(x, z, h * smooth(12, 26, clear), base, Math.abs(off), z);
}

// ---- 山腰林道
function forest(x, z, clear, route, base, relief) {
  const c = centreAt(route.pts, z, 'z'), off = x - c, a = Math.abs(off), crag = 1 + .3 * n(x / 46, 8, z / 46) + .16 * n(x / 18, 9, z / 18);
  let h;
  if (off < 0) h = smooth(40, 96, a) * 27 * crag + smooth(80, 720, a) * relief * (.75 + .85 * ridged(x, z, 360, 12)) - 26 * smooth(.2, .5, n(z / 190, 13, 2)) * smooth(60, 150, a);
  else h = -smooth(86, 330, a) * 104 * (1 + .2 * n(x / 90, 8, z / 90)) + smooth(760, 1700, a) * relief * (.7 + 1.3 * ridged(x, z, 420, 14));
  h += (.5 + .9 * n(x / 21, 5, z / 21)) * smooth(17, 34, clear);
  return blend(x, z, h * smooth(12, 34, clear), base, a, z);
}

// ---- 雪線上的山口（沿 x 前進）
function fortress(x, z, clear, route, base, relief) {
  const c = centreAt(route.pts, x, 'x'), off = z - c, a = Math.abs(off), side = Math.sign(off) || 1;
  const w = 78 + 26 * n(x / 210, side * 3, 1) + 8 * n(x / 50, side * 5, 2) + 58 * smooth(-1400, -1560, x), u = Math.max(0, a - w);
  const crag = 1 + .42 * n(x / 52, 8, z / 52) + .26 * n(x / 19, 9, z / 19), gully = 1 - .6 * smooth(.18, .5, n(x / 150, side * 11, 4));
  let h = (smooth(0, 80, u) * 52 * gully + smooth(40, 210, u) * 70) * crag + smooth(120, 620, u) * relief * (.35 + 1.25 * ridged(x, z, 330, 11));
  h += (.9 + 1.4 * n(x / 27, 5, z / 27)) * smooth(17, 40, clear);
  return blend(z, x, h * smooth(16, 46, clear), base, a, x);
}

// ---- 平坦的臨海廠區（沿 x 前進），遠處才有丘陵
function depot(x, z, clear, route, base, relief) {
  const a = Math.abs(z - 60);
  return blend(z, x, smooth(620, 1300, a) * relief * (.5 + 1.6 * ridged(x, z, 380, 11)), base, a, x);
}
// 橫向 1.5～2.7 公里、縱向 2.5～3.6 公里之間接回實際高程；最外圈完全等於 base
function blend(x, z, h, base, across, along) {
  const out = Math.max(smooth(1500, 2700, across), smooth(2500, 3600, Math.abs(along)));
  return h + (base - h) * out;
}
export const LANDFORMS = { valley, forest, fortress, depot };

// 廠區地坪（接在地形著色器算完底色之後）：混凝土板、碎石、油漬、縫裡的雜草；離廠區遠了才是荒草地
export const PLANT_GROUND = /* glsl */`
  if(battlefield>2.5&&battlefield<3.5&&longField>.5) {
    vec2 q=vTW.xz; float fw=max(fwidth(q.x),fwidth(q.y)), near=1.0-smoothstep(.12,1.3,fw), p1=tn(q*.021),p2=tn(q*.11),p3=tn(q*.74),p4=tn(q*3.1);
    float yard=(1.0-smoothstep(215.0,300.0,abs(q.y-60.0)+(p1-.5)*150.0+(p2-.5)*30.0))*(1.0-smoothstep(1840.0,1960.0,abs(q.x)));
    vec2 cell=floor(q/6.0),lp=abs(fract(q/6.0)-.5); float ct=th(cell),joint=smoothstep(.485,.496,max(lp.x,lp.y));
    vec3 slab=mix(vec3(.25,.245,.23),(surfaceReady>.5?scanned(q/3.6,vec2(.5,.5)):vec3(.27)),.5)*(.62+.20*ct+.30*p1);
    vec3 gravel=texture2D(rubD,q/3.3).rgb*vec3(.47,.44,.39)*(.75+.35*p3);
    float loose=smoothstep(.50,.62,p2*.55+p1*.45); vec3 floor_=mix(slab,gravel,loose);
    float oil=smoothstep(.66,.84,tn(q*.17+31.0)*.6+p3*.4)*(1.0-loose*.6); floor_*=1.0-.62*oil;
    floor_=mix(floor_,vec3(.085,.10,.045)*(.7+.7*p4),joint*near*smoothstep(.42,.68,p2)*(1.0-loose)); floor_*=1.0-.45*joint*near*(1.0-loose);
    float weed=smoothstep(.70,.82,p1*.5+p2*.5)*smoothstep(.35,.7,p3); floor_=mix(floor_,grass*vec3(.92,.88,.60),weed*.8);
    base=mix(base,floor_,yard); airRough=mix(airRough,mix(.88,.94,loose)-.42*oil,yard); airside=max(airside,yard*.999);
  }`;
