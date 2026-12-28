// 大樓外觀的變化：每棟的外牆色（依位置決定，同一棟永遠同色）、玻璃反光、白天室內燈的亮度
// 立面貼圖本來就有底色，這裡是乘上去的倍率：[住宅塗裝] [辦公磁磚] [玻璃帷幕]
const PAINT = [[1.22, 1.24, 1.26], [1.22, 1.13, .96], [.98, .82, .66], [1.0, .68, .54], [.88, .92, .98], [.84, .95, 1.06], [.92, .92, .76], [1.12, 1.02, .90], [.70, .62, .56]];
const TILE = [[1.55, 1.92, 2.30], [1.02, 1.26, 1.52], [.62, .76, .92], [1.0, 1.0, 1.0], [1.30, .98, .84], [1.55, 1.72, 1.72], [.90, .84, .80]];
const GLASS = [[1.05, 1.08, 1.12], [.86, .98, 1.06], [.88, 1.02, .96], [1.10, 1.0, .88], [.72, .78, .86]];
export function wallTint(x, z, style, k = 1) {
  const list = style === 0 ? GLASS : style === 1 ? TILE : style === 2 ? null : PAINT;
  if (!list) return [k, k * .98, k * .94];
  const h = Math.abs(Math.sin(Math.round(x) * 12.9898 + Math.round(z) * 78.233) * 43758.5453) % 1, t = list[Math.floor(h * list.length)], v = .92 + .16 * ((h * 97) % 1);
  return t.map((q) => q * k * v);
}
export const roomLight = { value: 1 };   // 窗內燈光：白天壓低，黃昏最亮（skies.mjs 換天氣時設定）

// 窗戶那幾格把外牆色拿掉，再加上整片玻璃的反射；每片玻璃裝得不完全平行，反光才會一格一格不同
export const GLASS_TINT = `{ float wv = max(dot(vColor.rgb, vec3(.333)), .05); diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(wv) / max(vColor.rgb, vec3(.05)) / max(wv, 1.0), winMask); }`;
export const GLASS_TILT = `#include <normal_fragment_maps>
        { float wm = winMask * (1.0 - bfac), pf = max(fwidth(vMapUv.x), fwidth(vMapUv.y));
          vec3 lean = vec3(bh(paneCell + 2.3) - .5, bh(paneCell + 6.1) - .5, 0.0) * .085 + vec3(sin(paneUV.x * 6.283), sin(paneUV.y * 6.283), 0.0) * .010;
          normal = normalize(normal + lean * wm * (1.0 - smoothstep(.02, .10, pf))); }`;
export const GLASS_SHINE = `#include <lights_physical_fragment>
        { float wm = winMask * (1.0 - bfac); vec3 rd = inverseTransformDirection(reflect(-normalize(vViewPosition), normal), viewMatrix);
          float open = smoothstep(-6.0, 34.0, vBW.y + rd.y * 70.0);   // 低樓層照到的是對街的樓，不是天空
          material.specularColor = mix(material.specularColor, vec3(.20, .215, .23) * mix(.22, 1.0, open), wm); }`;

// 樓內火災：每棟一個起火點（牆面展開後第幾格窗、第幾層、還在燒嗎），火從那裡往兩側與樓上蔓延
export const fireTime = { value: 0 };   // World.update 推進
const FACES = (b) => { const w = b.x1 - b.x0, d = b.z1 - b.z0; return [[b.x0, b.z1, 1, 0, 0, 1, w], [b.x1, b.z1, 0, -1, 1, 0, d], [b.x1, b.z0, -1, 0, 0, -1, w], [b.x0, b.z0, 0, 1, -1, 0, d]]; };   // 起點、走向、朝外、長度（與立面貼圖展開的順序相同）
function seatOn(b, face, along, y, F, uo, vo, live) {
  const L = FACES(b), f = L[face]; let u = uo; for (let i = 0; i < face; i++) u += L[i][6] / F.w;
  return { seat: [(u + along / F.w) * F.cols, (y / F.h + vo) * F.rows, live], x: f[0] + f[2] * along, z: f[1] + f[3] * along, nx: f[4], nz: f[5] };
}
// 開場就在燒（或已經燒完）的樓：位置由座標決定，不抽亂數；faces＝哪幾面看得到
export function fireSeat(b, H, F, uo, vo = 0, faces = [true, true, true, true], share = .45) {
  const h = (k) => Math.abs(Math.sin(Math.round(b.x0) * 12.9898 + Math.round(b.z0) * 78.233 + k * 37.719) * 43758.5453) % 1;
  const open = [0, 1, 2, 3].filter((i) => faces[i]), face = open.length ? open[Math.floor(h(1) * open.length)] : 0, len = FACES(b)[face][6], floor = F.h / F.rows;
  const y = (Math.floor(Math.max(1, H / floor * (.28 + .34 * h(2)))) + .5) * floor;
  return { ...seatOn(b, face, len * (.28 + .44 * h(3)), y, F, uo, vo, h(4) < share ? 1 : 0), y };
}
// 被打到起火的樓：起火點就在中彈的地方
export function woundSeat(b, p, F, uo, vo, y) {
  let best = 0, bd = Infinity; const L = FACES(b);
  L.forEach((f, i) => { const d = Math.abs((p.x - f[0]) * f[4] + (p.z - f[1]) * f[5]); if (d < bd) { bd = d; best = i; } });
  const f = L[best], along = Math.min(f[6], Math.max(0, (p.x - f[0]) * f[2] + (p.z - f[1]) * f[3]));
  return seatOn(b, best, along, y, F, uo, vo, 1).seat;
}
export const FIRE_HEAD = `flat varying vec3 vSeat; uniform float fireTime;
        // 這一格窗燒到了嗎：離起火點越近越確定，邊緣一格一格參差；往樓上燒得比往下快
        float burnCell(vec2 c) { float k = smoothstep(.25, 1.0, vBurn); vec2 d = c + .5 - vSeat.xy; d /= vec2(mix(2.9, 8.0, k), mix(1.5, 3.8, k) * (d.y > 0.0 ? 1.6 : 1.0));
          return smoothstep(-.06, .10, 1.0 - length(d) - .62 * bh(c * 1.37 + 3.0)); }`;
export const fireSoot = (F) => `
        vec2 fGrid = vMapUv * vec2(${F.cols.toFixed(1)}, ${F.rows.toFixed(1)}), fc = floor(fGrid), fu = fract(fGrid);
        float bHere = 0.0;
        if (vBurn > .02) {
          bHere = burnCell(fc);
          // 燻黑：從燒掉的窗口往上竄，越高越寬越淡
          float clean = 1.0, rag = bf(vec2(hz * .55, vBW.y * .16)) * .9 + bn(vec2(hz * 2.6, vBW.y * .5)) * .35;
          for (int i = 0; i < 4; i++) for (int j = -1; j < 2; j++) {
            float up = float(i) + fu.y - .55, side = (fu.x - .5 - float(j)) / (.58 + .20 * max(up, 0.0));
            clean *= 1.0 - burnCell(fc + vec2(float(j), -float(i))) * smoothstep(-.35, .15, up) * exp(-side * side * 1.6) * exp(-max(up, 0.0) * .42) * .97;
          }
          soot = max(soot, clamp(max((1.0 - clean) * (.62 + rag), bHere * (.45 + rag * .7)), 0.0, .98));
        }`;
// 窗內：玻璃震破只剩邊角，裡面是燒黑的房間
export const FIRE_ROOM = `
        float shard = smoothstep(.0, .07, min(min(paneUV.x, 1.0 - paneUV.x), min(paneUV.y, 1.0 - paneUV.y)) - .13 * bn(paneUV * 7.0 + paneCell * 3.1));
        float gutted = winMask * bHere * mix(1.0, shard, .7);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.010, .009, .008), gutted); bfac = max(bfac, bHere);`;
export const FIRE_GLOW = `
        if (bHere > .01 && vSeat.z > .5) {
          // 火焰：從窗台往上捲的雜訊，底部最亮；太遠時雜訊收成平均值，不閃爍
          float hf = bh(fc + 5.0), T = fireTime * (.85 + .4 * hf), pf = max(fwidth(fGrid.x), fwidth(fGrid.y));
          float burning = smoothstep(.70, .60, hf), flick = .68 + .32 * bn(vec2(T * 6.0, hf * 91.0));
          vec2 q = vec2(fu.x * 2.3 + hf * 31.0, fu.y * 1.7 - T * 1.25); q.x += .5 * (bn(vec2(q.x * 1.4, q.y * 1.6 + T * .5)) - .5);
          float n = mix(bf(q * 1.7), .47, smoothstep(.10, .45, pf)), shape = n * 1.9 + .10 - fu.y * .95;
          float body = smoothstep(.22, .78, shape), core = smoothstep(.62, 1.12, shape);
          vec3 flame = vec3(1.7, .34, .035) * body + vec3(3.6, 1.75, .42) * core + vec3(.34, .070, .012) * (.4 + .9 * fu.y);
          totalEmissiveRadiance += winMask * bHere * mix(vec3(.16, .030, .005) * pow(1.0 - fu.y, 5.0) * smoothstep(.45, .8, bn(fu * 9.0 + fc)) * flick, flame * flick, burning);
          totalEmissiveRadiance += (1.0 - winMask) * bHere * burning * flick * vec3(.045, .011, .002) * smoothstep(.62, .30, length(fu - vec2(.5, .55)));   // 窗框被火光照亮
        }`;
