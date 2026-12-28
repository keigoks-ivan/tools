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
