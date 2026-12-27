// 關卡積木：材質（Poly Haven CC0 照片貼圖，世界座標貼 UV）、合併幾何、3D 碰撞盒（移動／子彈／視線）
//   所有同材質的東西合併成一個網格：整張地圖約 12 個 draw call
import * as THREE from 'three';
import { uploadNow } from '../image-release.mjs';

const ASSET = new URL('./assets/', import.meta.url).href;
export const clamp = THREE.MathUtils.clamp;

// ---------------------------------------------------------------- 材質
// tile＝一張貼圖代表幾公尺
const SURF = {
  concrete: { tex: 'concrete_wall_006', alt: 'painted_concrete', tile: 3.6, color: [1.12, 1.27, 1.48] },   // 清水模掃描；乘色把偏褐的底片拉回水泥灰
  wall: { tex: 'concrete_wall_008', tile: 3.0, color: 0xc4beb2 },
  brick: { tex: 'red_brick_03', tile: 2.4, color: 0xc9b5a5, ceil: 'concrete_wall_006' },
  // 牆面以完整的油漆灰泥為主，只有成片剝落處露出紅磚；天花板是樓板底面的清水模
  plaster: { tex: 'damaged_plaster', tile: 2.6, color: 0xd2cbc0, clean: 'painted_plaster_wall', ceil: 'concrete_wall_006' },
  floor: { tex: 'concrete_floor_02', tile: 4.0, color: 0xa39d95, slab: 4.8 },   // 底片的斑駁太像泥土：壓低對比、去黃，加澆置分縫
  tile: { tex: 'floor_tiles_02', tile: 1.8, color: 0xb8b2a6 },
  metal: { tex: 'metal_plate', tile: 2.0, color: 0x9ca1a6, metal: true },
  rust: { tex: 'rusty_metal_02', tile: 2.5, color: 0xb0a090, metal: true, fade: .62 },
  fabric: { tex: 'fabric_pattern_07', tile: 0.9, color: 0xb5aa92 },
  corr: { tex: 'corrugated_iron_02', tile: 2.2, color: 0xa7aca8, metal: true },
};
export const SURFACES = Object.keys(SURF);

export async function loadSurfaces(renderer, onStep = () => {}) {
  const tl = new THREE.TextureLoader();
  const aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const T = (n, srgb) => tl.loadAsync(ASSET + n).then((t) => {
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = aniso;
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    uploadNow([t]); onStep(); return t;
  });
  const out = {}, shared = {};
  const S = (n, srgb) => (shared[n] ||= T(n, srgb));
  await Promise.all(Object.entries(SURF).map(async ([k, s]) => {
    // 新貼圖萬一抓不到，退回舊的一套，遊戲照樣能進
    const set = (n) => Promise.all([S(n + '_col.webp', true), S(n + '_nor.webp'), S(n + '_arm.webp')]);
    const extra = (n) => n ? Promise.all([S(n + '_col.webp', true), S(n + '_nor.webp')]).catch(() => null) : null;
    const [[map, normalMap, arm], clean, ceil] = await Promise.all([s.alt ? set(s.tex).catch(() => set(s.alt)) : set(s.tex), extra(s.clean), extra(s.ceil)]);
    const m = new THREE.MeshStandardMaterial({ map, normalMap, roughnessMap: arm, aoMap: arm, metalnessMap: s.metal ? arm : null, metalness: s.metal ? 1 : 0, roughness: 1, color: Array.isArray(s.color) ? new THREE.Color(...s.color) : s.color, vertexColors: true });
    m.aoMapIntensity = .72;
    m.normalScale.setScalar(k === 'floor' || k === 'tile' ? .42 : s.metal ? .7 : .65);
    // aoMap 預設吃第二組 UV：這裡直接用第一組（每個頂點都用同一套世界 UV）
    m.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <aomap_fragment>', AO_CHUNK); grimeShader(sh, m); layerShader(sh, clean, ceil, s.slab); };
    m.customProgramCacheKey = function () { return this.onBeforeCompile.toString() + (clean ? 'c' : '') + (ceil ? 'u' : '') + (s.slab ? 's' : ''); };
    m.userData.tile = s.tile; m.userData.grime = s.metal ? 0.6 : 1; m.userData.fade = s.fade || 0;
    out[k] = m;
  }));
  return out;
}
const AO_CHUNK = `
#ifdef USE_AOMAP
  float ambientOcclusion = ( texture2D( aoMap, vAoMapUv ).r - 1.0 ) * aoMapIntensity + 1.0;
  reflectedLight.indirectDiffuse *= ambientOcclusion;
  #if defined( USE_CLEARCOAT )
    clearcoatSpecularIndirect *= ambientOcclusion;
  #endif
  #if defined( USE_ENVMAP ) && defined( STANDARD )
    float dotNV = saturate( dot( geometryNormal, geometryViewDir ) );
    reflectedLight.indirectSpecular *= computeSpecularOcclusion( dotNV, ambientOcclusion, material.roughness );
  #endif
#endif`;

// 同一面牆的分層：完整灰泥／剝落處／樓板底面，另用自己的低頻明暗打散重複感。貼圖都是掃描材質，沒有多 draw call。
function layerShader(sh, clean, ceil, slab) {
  if (clean) { sh.uniforms.cleanMap = { value: clean[0] }; sh.uniforms.cleanNor = { value: clean[1] }; }
  if (ceil) { sh.uniforms.ceilMap = { value: ceil[0] }; sh.uniforms.ceilNor = { value: ceil[1] }; }
  const decl = (clean ? 'uniform sampler2D cleanMap, cleanNor;' : '') + (ceil ? 'uniform sampler2D ceilMap, ceilNor;' : '') + ' float surfClean = 0.0, surfCeil = 0.0;';
  // 保留 #include 標記：路面、磁磚等材質還會在後面接著改同一段
  sh.fragmentShader = sh.fragmentShader
    .replace('#include <common>', '#include <common>\n' + decl)
    .replace('#include <map_fragment>', `#include <map_fragment>
    #ifdef USE_MAP
    {
      vec3 texel = texture2D( map, vMapUv ).rgb;
      vec3 broad = texture2D( map, vMapUv * 0.173 + 0.41 ).rgb, mean = textureLod( map, vMapUv, 9.0 ).rgb;
      float swing = clamp( dot( broad, vec3( 0.333 ) ) / max( dot( mean, vec3( 0.333 ) ), 0.02 ), 0.72, 1.3 );
      texel *= mix( 1.0, swing, 0.38 );
      ${clean ? `
        float al = abs( vGN.x ) > abs( vGN.z ) ? vGW.z : vGW.x;
        vec2 q = vec2( al, vGW.y ) + vGW.xz * 0.13;
        float worn = texture2D( grimeMap, q * 0.021 + 0.17 ).r * 0.72 + texture2D( grimeMap, q * 0.083 ).b * 0.28;
        surfClean = 1.0 - smoothstep( 0.60, 0.635, worn );
        vec3 paint = texture2D( cleanMap, vMapUv * 0.9 + 0.13 ).rgb * vec3( 0.83, 0.82, 0.78 );
        paint *= mix( 0.72, 1.0, 1.0 - smoothstep( 0.555, 0.60, worn ) );   // 剝落邊緣的底灰
        texel = mix( texel, paint, surfClean );` : ''}
      ${slab ? `
        if ( abs( normalize( vGN ).y ) > 0.5 ) {
          vec3 W = vec3( 0.2126, 0.7152, 0.0722 );
          float base = dot( mean, W ), rel = dot( texel, W ) / max( base, 0.02 );
          vec2 cell = vGW.xz / ${slab.toFixed(1)}, id = floor( cell ), e = ( 0.5 - abs( fract( cell ) - 0.5 ) ) * ${slab.toFixed(1)};
          float edge = min( e.x, e.y ), fw = fwidth( vGW.x ) + fwidth( vGW.z );
          float joint = ( 1.0 - smoothstep( 0.006, 0.016 + fw, edge ) ) * 0.016 / ( 0.016 + fw * 0.5 );
          float tone = 0.93 + 0.14 * fract( sin( dot( id, vec2( 12.99, 78.23 ) ) ) * 43758.5 );
          texel = vec3( 1.0, 0.985, 0.955 ) * base * 1.22 * mix( 1.0, rel, 0.36 ) * tone * ( 1.0 - 0.55 * joint ) * ( 1.0 - 0.14 * ( 1.0 - smoothstep( 0.0, 0.22, edge ) ) );
        }` : ''}
      ${ceil ? `
        surfCeil = smoothstep( 0.5, 0.75, -normalize( vGN ).y );
        texel = mix( texel, texture2D( ceilMap, vGW.xz / 3.6 ).rgb * vec3( 1.35, 1.52, 1.72 ), surfCeil );
        surfClean *= 1.0 - surfCeil;` : ''}
      diffuseColor.rgb = diffuse * texel;
    }
    #endif`);
  if (clean || ceil) sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
    #ifdef USE_NORMALMAP_TANGENTSPACE
    {
      vec3 layerN = texture2D( normalMap, vNormalMapUv ).xyz * 2.0 - 1.0;
      ${clean ? 'layerN = mix( layerN, texture2D( cleanNor, vNormalMapUv * 0.9 + 0.13 ).xyz * 2.0 - 1.0, surfClean );' : ''}
      ${ceil ? 'layerN = mix( layerN, texture2D( ceilNor, vGW.xz / 3.6 ).xyz * 2.0 - 1.0, surfCeil );' : ''}
      layerN.xy *= normalScale; normal = normalize( tbn * layerN );
    }
    #endif`);
}
// ---------------------------------------------------------------- 風化：大範圍明暗（打破貼圖重複）、牆上往下流的水痕、成片的污漬
//   一張程式畫的 256² 雜訊圖（不用下載）；依世界座標取樣，所以合併網格、實例化模型都接得起來
let GRIME = null;
export function grimeTex() {
  if (GRIME) return GRIME;
  const N = 256, px = new Uint8Array(N * N * 4);
  const hash = (x, y, s) => { let h = (x * 374761393 + y * 668265263 + s * 982451653) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
  // 可循環的值雜訊：橫向 cx 格、縱向 cy 格
  const vn = (u, v, cx, cy, s) => {
    const x = u * cx, y = v * cy, x0 = Math.floor(x), y0 = Math.floor(y), fx = x - x0, fy = y - y0, sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
    const h = (i, j) => hash((x0 + i) % cx, (y0 + j) % cy, s);
    return (h(0, 0) * (1 - sx) + h(1, 0) * sx) * (1 - sy) + (h(0, 1) * (1 - sx) + h(1, 1) * sx) * sy;
  };
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const u = i / N, v = j / N, k = (j * N + i) * 4;
    px[k] = 255 * (0.45 * vn(u, v, 4, 4, 1) + 0.28 * vn(u, v, 8, 8, 2) + 0.17 * vn(u, v, 16, 16, 3) + 0.1 * vn(u, v, 32, 32, 4));   // 大範圍明暗
    px[k + 1] = 255 * (0.55 * vn(u, v, 48, 3, 5) + 0.3 * vn(u, v, 96, 5, 6) + 0.15 * vn(u, v, 24, 2, 7));                           // 直向拉長：水痕
    px[k + 2] = 255 * (0.5 * vn(u, v, 24, 24, 8) + 0.3 * vn(u, v, 48, 48, 9) + 0.2 * vn(u, v, 96, 96, 10));                         // 污漬（跟大範圍明暗同一次取樣，頻率高一點）
    px[k + 3] = 255;
  }
  const t = new THREE.DataTexture(px, N, N); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true;
  return (GRIME = t);
}
// 插進任何 MeshStandardMaterial 的 shader（onBeforeCompile 裡呼叫）；m.userData.grime＝強度（0 關掉）
export function grimeShader(sh, m) {
  const k = m.userData.grime ?? 1; if (!k) return;
  sh.uniforms.grimeMap = { value: grimeTex() }; sh.uniforms.grimeK = { value: k }; sh.uniforms.fadeK = { value: m.userData.fade || 0 };
  sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vGW; varying vec3 vGN;').replace('#include <begin_vertex>', `#include <begin_vertex>
    vec4 gw = vec4( transformed, 1.0 ); vec3 gn = objectNormal;
    #ifdef USE_INSTANCING
      gw = instanceMatrix * gw; gn = mat3( instanceMatrix ) * gn;
    #endif
    vGW = ( modelMatrix * gw ).xyz; vGN = mat3( modelMatrix ) * gn;`);
  sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D grimeMap; uniform float grimeK, fadeK; varying vec3 vGW; varying vec3 vGN;').replace('#include <map_fragment>', `#include <map_fragment>
    float surfaceDirt = 0.0, surfaceWet = 0.0;
    {
      vec3 gn = normalize( vGN ); float wallK = 1.0 - abs( gn.y );
      float al = abs( gn.x ) > abs( gn.z ) ? vGW.z : vGW.x;
      vec2 gu = vGW.xz + vec2( al * wallK, vGW.y );
      vec4 gm = texture2D( grimeMap, gu * 0.011 ); float mac = gm.r, bl = gm.b;
      float st = texture2D( grimeMap, vec2( al * 0.035, vGW.y * 0.06 ) ).g;
      float d = ( 0.52 - mac ) * 0.55 + wallK * smoothstep( 0.52, 0.8, st ) * 0.42 + smoothstep( 0.56, 0.8, bl ) * 0.3;
      surfaceDirt = clamp(d * grimeK, 0.0, 0.65);
      // 掃描材質上的薄水膜與灰塵交錯，不將整片地面變成鏡子。
      surfaceWet = (1.0-wallK) * smoothstep(.54,.68,mac) * (1.0-smoothstep(.48,.62,bl));
      diffuseColor.rgb = mix( diffuseColor.rgb, vec3( dot( diffuseColor.rgb, vec3( 0.3, 0.55, 0.15 ) ) ) * vec3( 0.92, 0.84, 0.76 ), fadeK );   // 褪色：掃描底片的鏽太鮮豔
      diffuseColor.rgb *= clamp( 1.0 - grimeK * d * vec3( 0.88, 1.0, 1.14 ), 0.25, 1.3 );
    }`).replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
      roughnessFactor = clamp(roughnessFactor + surfaceDirt * 0.2, 0.08, 1.0);
      roughnessFactor = mix(roughnessFactor, max(.32,roughnessFactor*.55),surfaceWet*.55);`);
}

// ---------------------------------------------------------------- 合併幾何
// 會長大的浮點陣列：一般陣列每個數要 8 位元組，還會留下一堆搬家的舊份，建城市時多吃幾百 MB
class Floats {
  constructor() { this.a = new Float32Array(3072); this.n = 0; }
  room(k) { if (this.n + k > this.a.length) { const b = new Float32Array(Math.ceil(this.a.length * 1.6)); b.set(this.a); this.a = b; } return this.a; }
  add(x, y, z) { const a = this.room(3); a[this.n++] = x; a[this.n++] = y; a[this.n++] = z; }
  add2(x, y) { const a = this.room(2); a[this.n++] = x; a[this.n++] = y; }
  get view() { return this.a.subarray(0, this.n); }
  clear() { this.a = new Float32Array(0); this.n = 0; }
}
class Bucket {
  constructor(tile) { this.tile = tile; this.P = new Floats(); this.N = new Floats(); this.U = new Floats(); this.C = new Floats(); }
  // 對外就像陣列：length、[i] 讀寫、slice、fill；不能存著用（長大會換一塊記憶體）
  get p() { return this.P.view; } get n() { return this.N.view; } get u() { return this.U.view; } get c() { return this.C.view; }
  // 四邊形 a b c d（逆時針朝外），n＝法線，shade＝頂點亮度（暗角／室內）
  quad(a, b, c, d, n, shade = [1, 1, 1, 1], uvs = null, tint = null) {
    const T = this.tile, t = tint || ONE;
    const P = [a, b, c, d];
    const ax = Math.abs(n[0]) > 0.5 ? [2, 1] : Math.abs(n[1]) > 0.5 ? [0, 2] : [0, 1];
    const uv = uvs || P.map((p) => [p[ax[0]] / T * (n[0] < -0.5 || n[2] > 0.5 ? 1 : n[1] > 0.5 ? 1 : -1), p[ax[1]] / T]);
    for (const i of [0, 1, 2, 0, 2, 3]) {
      this.P.add(P[i][0], P[i][1], P[i][2]); this.N.add(n[0], n[1], n[2]);
      this.U.add2(uv[i][0], uv[i][1]); const s = shade[i]; this.C.add(s * t[0], s * t[1], s * t[2]);
    }
  }
  // 方塊；skip＝不畫的面 'px nx py ny pz nz'；shade(y)＝依高度的亮度（牆腳髒一點）
  box(x0, x1, y0, y1, z0, z1, o = {}) {
    const sk = o.skip || '', S = o.shade || shadeY;
    const sh = (ys) => ys.map((y) => S(y, o)), t = o.tint;
    if (!sk.includes('px')) this.quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [1, 0, 0], sh([y0, y0, y1, y1]), null, t);
    if (!sk.includes('nx')) this.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], [-1, 0, 0], sh([y0, y0, y1, y1]), null, t);
    if (!sk.includes('pz')) this.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [0, 0, 1], sh([y0, y0, y1, y1]), null, t);
    if (!sk.includes('nz')) this.quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], [0, 0, -1], sh([y0, y0, y1, y1]), null, t);
    if (!sk.includes('py')) this.quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], [0, 1, 0], sh([y1, y1, y1, y1]), null, t);
    if (!sk.includes('ny')) this.quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], [0, -1, 0], sh([y0, y0, y0, y0]), null, t);
  }
  // 任意朝向的方塊（中心、半尺寸、繞 Y 轉）：道具用
  obox(cx, cy, cz, hx, hy, hz, ry = 0, o = {}) {
    const c = Math.cos(ry), s = Math.sin(ry);
    const P = (x, y, z) => [cx + x * c + z * s, cy + y, cz - x * s + z * c];
    const N = (x, y, z) => [x * c + z * s, y, -x * s + z * c];
    const S = o.shade || shadeY;
    const f = (a, b, cc, d, n) => { const pts = [a, b, cc, d].map((q) => P(...q)); this.quad(pts[0], pts[1], pts[2], pts[3], N(...n), pts.map((q) => S(q[1], o)), null, o.tint); };
    f([hx, -hy, hz], [hx, -hy, -hz], [hx, hy, -hz], [hx, hy, hz], [1, 0, 0]);
    f([-hx, -hy, -hz], [-hx, -hy, hz], [-hx, hy, hz], [-hx, hy, -hz], [-1, 0, 0]);
    f([-hx, -hy, hz], [hx, -hy, hz], [hx, hy, hz], [-hx, hy, hz], [0, 0, 1]);
    f([hx, -hy, -hz], [-hx, -hy, -hz], [-hx, hy, -hz], [hx, hy, -hz], [0, 0, -1]);
    f([-hx, hy, hz], [hx, hy, hz], [hx, hy, -hz], [-hx, hy, -hz], [0, 1, 0]);
    if (!o.noBottom) f([-hx, -hy, -hz], [hx, -hy, -hz], [hx, -hy, hz], [-hx, -hy, hz], [0, -1, 0]);
  }
  // 任意幾何（已套好世界矩陣）：依法線方向重新算世界 UV
  geo(g, M, shade = 1, tint = null) {
    const G = g.index ? g.toNonIndexed() : g;
    const P = G.attributes.position, N = G.attributes.normal, T = this.tile, C = G.attributes.color, t = tint || ONE;   // C：幾何自帶的頂點色（煙燻、鏽）
    const nm = new THREE.Matrix3().getNormalMatrix(M);
    const v = new THREE.Vector3(), n = new THREE.Vector3();
    for (let i = 0; i < P.count; i++) {
      v.fromBufferAttribute(P, i).applyMatrix4(M); n.fromBufferAttribute(N, i).applyMatrix3(nm).normalize();
      this.P.add(v.x, v.y, v.z); this.N.add(n.x, n.y, n.z);
      const ax = Math.abs(n.x), ay = Math.abs(n.y), az = Math.abs(n.z);
      if (ax >= ay && ax >= az) this.U.add2(v.z / T, v.y / T); else if (ay >= az) this.U.add2(v.x / T, v.z / T); else this.U.add2(v.x / T, v.y / T);
      const s = typeof shade === 'function' ? shade(v.y) : shade; if (C) this.C.add(s * t[0] * C.getX(i), s * t[1] * C.getY(i), s * t[2] * C.getZ(i)); else this.C.add(s * t[0], s * t[1], s * t[2]);
    }
  }
  geometry() {
    if (!this.P.n) return null;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.computeBoundingSphere();
    return g;
  }
}
const ONE = [1, 1, 1];
// 牆腳 0.6 m 內變暗（髒污＋接地陰影），室內（o.dim）整體暗一點
function shadeY(y, o) { const base = o.dim ?? 1; const g = Math.max(0,y - (o.ground ?? 0)); return base * (g < 0.8 ? 0.62 + 0.38 * (g / 0.8) : 1); }

// ---------------------------------------------------------------- 碰撞盒
// 每個盒子 {x0,x1,y0,y1,z0,z1, mat}；可選 ramp:{axis:'x'|'z', dir:±1}（樓梯：頂面沿軸線從 y0 升到 y1）
// 兩種材質剛好貼在同一個平面時會互相閃爍（牆上的磚、水泥上的草）。替材質排前後：數字大的蓋在上面，只差幾格深度，看不出位移
const LAYER = { concrete: 0, wall: 1, plaster: 1, kplaster: 1, metal: 1, kitanoGarden: 1, corr: 2, tile: 2, brick: 2, kbrick: 2, facade: 3, jpconcrete: 4, rust: 4, kitanoHeritage: 4, painted: 5, landmarkPaint: 5, void: 5 };
export function layerOffset(m, k) {
  const n = LAYER[k]; if (!n || m.transparent || m.polygonOffset) return;
  m.polygonOffset = true; m.polygonOffsetFactor = 0; m.polygonOffsetUnits = -2 * n;   // 只差 1 格時遠看還是有條紋
}
export class Solid {
  constructor(cell = 6) { this.list = []; this.cell = cell; this.grid = new Map(); this.stamp = 0; }
  add(b) {
    b.id = this.list.length; b.st = 0; this.list.push(b);
    const c = this.cell;
    for (let gx = Math.floor(b.x0 / c); gx <= Math.floor(b.x1 / c); gx++)
      for (let gz = Math.floor(b.z0 / c); gz <= Math.floor(b.z1 / c); gz++) {
        const k = gx * 73856 + gz;
        let l = this.grid.get(k); if (!l) this.grid.set(k, (l = [])); l.push(b);
      }
    return b;
  }
  near(x, z, r, out) {
    out.length = 0; const c = this.cell, st = ++this.stamp;
    for (let gx = Math.floor((x - r) / c); gx <= Math.floor((x + r) / c); gx++)
      for (let gz = Math.floor((z - r) / c); gz <= Math.floor((z + r) / c); gz++) {
        const l = this.grid.get(gx * 73856 + gz); if (!l) continue;
        for (const b of l) if (b.st !== st) { b.st = st; if (!b.dead) out.push(b); }
      }
    return out;
  }
  // 頂面高度（樓梯是斜的）
  top(b, x, z) {
    if (!b.ramp) return b.y1;
    const t = b.ramp.axis === 'x' ? (x - b.x0) / (b.x1 - b.x0) : (z - b.z0) / (b.z1 - b.z0);
    return b.y0 + (b.y1 - b.y0) * clamp(b.ramp.dir > 0 ? t : 1 - t, 0, 1);
  }
  // 腳下最高的可站立面（不高於 yRef）
  floorAt(x, z, yRef, r = 0) {
    let h = 0;
    if (this.lowerLevels) for (const l of this.lowerLevels) {
      if (x > l.x0 && x < l.x1 && z > l.z0 && z < l.z1) { h = l.y; break; }
    }
    // 連續的山坡（北野）：格子內插出來的高度，不用一格一個碰撞盒
    if (this.hills) for (const l of this.hills) if (x > l.x0 && x < l.x1 && z > l.z0 && z < l.z1) h = Math.max(h, l.at(x, z));
    for (const b of this.near(x, z, r + 0.1, this._n1 || (this._n1 = []))) {
      if (b.noFloor || b.noMove || x < b.x0 - r || x > b.x1 + r || z < b.z0 - r || z > b.z1 + r) continue;
      const t = this.top(b, clamp(x, b.x0, b.x1), clamp(z, b.z0, b.z1));
      if (t <= yRef + 1e-3 && t > h) h = t;
    }
    return h;
  }
  // 天花板（頭頂上方最近的底面）
  ceilAt(x, z, y, r = 0) {
    let h = 1e9;
    for (const b of this.near(x, z, r, this._n2 || (this._n2 = []))) {
      if (b.ramp || b.noMove || x < b.x0 - r || x > b.x1 + r || z < b.z0 - r || z > b.z1 + r) continue;
      if (b.y0 >= y - 1e-3 && b.y0 < h) h = b.y0;
    }
    return h;
  }
  // 直立圓柱（腳 y0～頭 y1）推出盒子；回傳是否碰到
  pushOut(p, r, y0 = p.y, y1 = p.y + 1.7, step = 0.45) {
    let hit = false;
    for (const b of this.near(p.x, p.z, r + 0.5, this._n3 || (this._n3 = []))) {
      if (b.noMove) continue;
      const top = b.ramp ? this.top(b, clamp(p.x, b.x0, b.x1), clamp(p.z, b.z0, b.z1)) : b.y1;
      if (top <= y0 + step || b.y0 >= y1) continue;
      if (b.ramp && top <= y0 + 0.9) continue;   // 樓梯：踩上去，不當牆
      const cx = clamp(p.x, b.x0, b.x1), cz = clamp(p.z, b.z0, b.z1);
      const dx = p.x - cx, dz = p.z - cz, d2 = dx * dx + dz * dz;
      if (d2 >= r * r) continue;
      if (d2 < 1e-8) {
        const l = p.x - b.x0, rr = b.x1 - p.x, f = p.z - b.z0, bk = b.z1 - p.z, m = Math.min(l, rr, f, bk);
        if (m === l) p.x = b.x0 - r; else if (m === rr) p.x = b.x1 + r; else if (m === f) p.z = b.z0 - r; else p.z = b.z1 + r;
      } else { const d = Math.sqrt(d2); p.x = cx + dx / d * r; p.z = cz + dz / d * r; }
      hit = true;
    }
    return hit;
  }
  // 射線：o 起點、d 單位方向、maxT；回傳 {t, n, b} 或 null
  ray(o, d, maxT, skip = null) {
    const c = this.cell, st = ++this.stamp;
    let best = maxT, bn = -1, bs = 0, bb = null;
    // 沿射線走格子（DDA）
    let gx = Math.floor(o.x / c), gz = Math.floor(o.z / c);
    const sx = d.x > 0 ? 1 : -1, sz = d.z > 0 ? 1 : -1;
    const tdx = Math.abs(d.x) > 1e-9 ? c / Math.abs(d.x) : 1e9, tdz = Math.abs(d.z) > 1e-9 ? c / Math.abs(d.z) : 1e9;
    let tx = Math.abs(d.x) > 1e-9 ? ((sx > 0 ? (gx + 1) * c - o.x : o.x - gx * c) / Math.abs(d.x)) : 1e9;
    let tz = Math.abs(d.z) > 1e-9 ? ((sz > 0 ? (gz + 1) * c - o.z : o.z - gz * c) / Math.abs(d.z)) : 1e9;
    let t0 = 0;
    for (let guard = 0; guard < 400 && t0 <= best; guard++) {
      const l = this.grid.get(gx * 73856 + gz);
      if (l) for (const b of l) {
        if (b.st === st || b === skip || b.noRay || b.dead) continue; b.st = st;
        let lo = 0, hi = best, ax = -1, sg = 0;
        const L = [[o.x, d.x, b.x0, b.x1], [o.y, d.y, b.y0, b.ramp ? (b.y0 + b.y1) / 2 : b.y1], [o.z, d.z, b.z0, b.z1]];
        let ok = true;
        for (let k = 0; k < 3; k++) {
          const [oo, dd, mn, mx] = L[k];
          if (Math.abs(dd) < 1e-9) { if (oo < mn || oo > mx) { ok = false; break; } continue; }
          let ta = (mn - oo) / dd, tb = (mx - oo) / dd;
          if (ta > tb) { const q = ta; ta = tb; tb = q; }
          if (ta > lo) { lo = ta; ax = k; sg = dd > 0 ? -1 : 1; }
          if (tb < hi) hi = tb;
          if (lo > hi) { ok = false; break; }
        }
        if (ok && lo < best && lo >= 0 && ax >= 0) { best = lo; bn = ax; bs = sg; bb = b; }
      }
      if (tx < tz) { t0 = tx; tx += tdx; gx += sx; } else { t0 = tz; tz += tdz; gz += sz; }
    }
    // 街道只在地表生效。地下室的頂板與梯口由上面的實際碰撞盒判定，
    // 包含沒有另外鋪碰撞板的車站在內，各層的地坪都只能命中射線前方。
    if (d.y < -1e-6) {
      const street = -o.y / d.y;
      if (street >= 0 && street < best) {
        const x = o.x + street*d.x, z = o.z + street*d.z;
        if (!this.lowerLevels?.some(l => x > l.x0 && x < l.x1 && z > l.z0 && z < l.z1)) {
          best = street; bn = 1; bs = 1; bb = null;
        }
      }
      if (this.lowerLevels) for (const l of this.lowerLevels) {
        const t = (l.y-o.y) / d.y;
        if (t < 0 || t >= best) continue;
        const x = o.x + t*d.x, z = o.z + t*d.z;
        if (x > l.x0 && x < l.x1 && z > l.z0 && z < l.z1) {
          best = t; bn = 1; bs = 1; bb = null;
        }
      }
    }
    if (this.hills) for (const l of this.hills) {
      let a = 0, e = best;   // 射線在山坡範圍內的那一段，每公尺看一次有沒有鑽到地面下
      for (const [oo, dd, mn, mx] of [[o.x, d.x, l.x0, l.x1], [o.z, d.z, l.z0, l.z1], [o.y, d.y, -1e9, l.y1]]) {
        if (Math.abs(dd) < 1e-9) { if (oo < mn || oo > mx) e = -1; continue; }
        const p = (mn - oo) / dd, q = (mx - oo) / dd; a = Math.max(a, Math.min(p, q)); e = Math.min(e, Math.max(p, q));
      }
      if (e <= a) continue;
      const over = (t) => o.y + t * d.y - l.at(o.x + t * d.x, o.z + t * d.z);
      let last = a; if (over(a) < 0) continue;
      for (let t = a; last < e; t++) {
        const c = Math.min(t, e); if (over(c) < 0) { let lo = last, hi = c; for (let i = 0; i < 8; i++) { const m = (lo + hi) / 2; if (over(m) < 0) hi = m; else lo = m; } best = lo; bn = 1; bs = 1; bb = null; break; }
        last = c;
      }
    }
    if (bn < 0 && best >= maxT) return null;
    const n = new THREE.Vector3(); n.setComponent(bn, bs);
    return { t: best, n, b: bb, mat: bb ? bb.mat : 'floor' };
  }
  // 視線（兩點之間有沒有擋）
  sees(a, b) {
    const d = _v.subVectors(b, a); const L = d.length(); d.divideScalar(L);
    const h = this.ray(a, d, L - 0.05);
    return !h;
  }
}
const _v = new THREE.Vector3();

const STRUCT = /concrete|brick|plaster|wall|tile|floor|asph|corr|^c[A-Z]|sand|shutter/;
const vol = (s) => (s.x1 - s.x0) * (s.y1 - s.y0) * (s.z1 - s.z0);
// 從合併網格抹掉一段頂點，只上傳那一段
export function eraseRange(bucket, start, end) {
  const a = bucket.mesh?.geometry.attributes.position; if (!a) return;
  a.array.fill(0, start, end); a.addUpdateRange?.(start, end - start); a.needsUpdate = true;
}

// ---------------------------------------------------------------- 建造器：把積木寫進材質桶＋碰撞
export class Builder {
  constructor(mats, solid) {
    this.mats = mats; this.solid = solid;
    this.B = {}; this.T = {};
    for (const k of Object.keys(mats)) if (!mats[k].userData.alias) this.B[k] = new Bucket(mats[k].userData.tile || 3);
    // 別名：只差顏色的材質共用同一個桶（同一個 draw call），顏色改寫進頂點色（aliasTint）
    for (const k of Object.keys(mats)) { const u = mats[k].userData; if (u.alias) { this.B[k] = this.B[u.alias]; this.T[k] = u.aliasTint; } }
    this.breakables = []; this.pieces = [];
    this.extra = [];   // 其他網格（窗戶玻璃、燈）
  }
  // 實心方塊＋碰撞
  // 別名材質的顏色乘進 tint
  _t(mat, o) { const a = this.T[mat]; if (!a) return o; const t = o.tint || ONE; return { ...o, tint: [a[0] * t[0], a[1] * t[1], a[2] * t[2]] }; }
  block(mat, x0, x1, y0, y1, z0, z1, o = {}) {
    o = this._t(mat, o);
    if (x1 < x0) [x0, x1] = [x1, x0];
    if (z1 < z0) [z0, z1] = [z1, z0];
    const bucket = this.B[mat], start = bucket.p.length;
    bucket.box(x0, x1, y0, y1, z0, z1, o);
    const bounds = { x0, x1, y0, y1, z0, z1, mat: o.hitMat || mat, noFloor: o.noFloor, noMove: o.noMove, ramp: o.ramp };
    const box = o.solid !== false ? this.solid.add(bounds) : null;
    if (o.breakable) {
      const count = bucket.p.length - start;
      this.breakables.push({ bounds, box, mat: this.mats[mat], tile: bucket.tile, kind: o.breakable, options: o,
        hide() { eraseRange(bucket, start, start + count); } });
    } else if (!o.struct) this._note(bucket, start, mat);
    if (o.struct && box) box.claimed = true;   // 房間的牆：不當成家具
  }
  // 只有外觀
  deco(mat, x0, x1, y0, y1, z0, z1, o = {}) { this.block(mat, x0, x1, y0, y1, z0, z1, { ...o, solid: false }); }
  obox(mat, cx, cy, cz, hx, hy, hz, ry = 0, o = {}) {
    const start = this.B[mat].p.length;
    this.B[mat].obox(cx, cy, cz, hx, hy, hz, ry, this._t(mat, o)); this._note(this.B[mat], start, mat);
    if (o.solid !== false) {
      // 碰撞用外接 AABB
      const c = Math.abs(Math.cos(ry)), s = Math.abs(Math.sin(ry));
      const ex = hx * c + hz * s, ez = hx * s + hz * c;
      // 斜放的另外記下真正的斜方塊（obb）：玩家的子彈用它判斷，外接盒多出來的四角不會擋子彈
      this.solid.add({ x0: cx - ex, x1: cx + ex, y0: cy - hy, y1: cy + hy, z0: cz - ez, z1: cz + ez, mat: o.hitMat || mat, obb: Math.abs(Math.sin(2 * ry)) > 0.01 ? { cx, cz, hx, hz, ry } : undefined });
    }
  }
  // 任意幾何放到 (x,y,z)、繞 Y 轉 ry；solid＝要不要加外接碰撞盒
  mesh(mat, g, x, y, z, ry = 0, o = {}) {
    const M = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), ry), new THREE.Vector3(1, 1, 1).multiplyScalar(o.scale || 1));
    const start = this.B[mat].p.length;
    this.B[mat].geo(g, M, o.shade ?? ((yy) => (yy - y < 0.5 ? 0.7 + 0.6 * (yy - y) : 1)), this._t(mat, o).tint); this._note(this.B[mat], start, mat);
    if (o.solid) { g.computeBoundingBox(); const bb = g.boundingBox.clone().applyMatrix4(M); this.solid.add({ x0: bb.min.x, x1: bb.max.x, y0: bb.min.y, y1: o.top ?? bb.max.y, z0: bb.min.z, z1: bb.max.z, mat: o.hitMat || mat }); }
  }
  // 記下每一筆寫進合併網格的範圍，讓 furniture() 事後認出哪些是同一件家具
  _note(bucket, start, mat) { if (bucket.p.length > start) this.pieces.push({ bucket, start, end: bucket.p.length, mat }); }
  // 找出獨立的家具、設備、燈管：碰撞盒大小像家具、不是結構材質的，連同盒子裡的所有外觀算成一件，整件一起打壞。
  //   牆、柱、樓梯、平台、貨櫃、整片的門板不算：打掉會破壞關卡路線。
  furniture() {
    const cell = 3, grid = new Map(), out = [];
    for (const q of this.pieces) {
      const p = q.bucket.p; let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9, z0 = 1e9, z1 = -1e9;
      for (let i = q.start; i < q.end; i += 3) { x0 = Math.min(x0, p[i]); x1 = Math.max(x1, p[i]); y0 = Math.min(y0, p[i + 1]); y1 = Math.max(y1, p[i + 1]); z0 = Math.min(z0, p[i + 2]); z1 = Math.max(z1, p[i + 2]); }
      if (x1 - x0 > 5 || z1 - z0 > 5) continue;
      Object.assign(q, { x0, x1, y0, y1, z0, z1 });
      const k = Math.floor((x0 + x1) / 2 / cell) + ',' + Math.floor((z0 + z1) / 2 / cell);
      let l = grid.get(k); if (!l) grid.set(k, (l = [])); l.push(q);
    }
    const seeds = this.solid.list.filter((s) => {
      if (s.obj || s.ramp || s.noRay || s.noMove || s.geometryHandle || s.claimed || STRUCT.test(s.mat || '')) return false;
      const w = s.x1 - s.x0, d = s.z1 - s.z0, h = s.y1 - s.y0, thin = Math.min(w, d);
      return Math.max(w, d) <= 4.6 && thin <= 2.7 && h >= 0.3 && h <= 2.2 && !(h > 1.7 && thin < 0.3);
    }).sort((a, b) => vol(a) - vol(b));
    for (const s of seeds) {
      const e = 0.16, got = [];
      for (let gx = Math.floor((s.x0 - e) / cell); gx <= Math.floor((s.x1 + e) / cell); gx++) for (let gz = Math.floor((s.z0 - e) / cell); gz <= Math.floor((s.z1 + e) / cell); gz++)
        for (const q of grid.get(gx + ',' + gz) || []) if (!q.used && q.y1 - s.y0 > 0.06 && q.x0 >= s.x0 - e && q.x1 <= s.x1 + e && q.z0 >= s.z0 - e && q.z1 <= s.z1 + e && q.y0 >= s.y0 - e && q.y1 <= s.y1 + 0.6) got.push(q);
      // 盒子裡的外觀要撐滿盒子的大半，才是這個盒子的本體（不是剛好放在旁邊的小東西）
      if (!got.length || Math.max(...got.map((q) => q.y1)) - s.y0 < (s.y1 - s.y0) * 0.6) continue;
      for (const q of got) q.used = true;
      out.push({ box: s, mat: s.mat, pieces: got });
    }
    // 燈管：沒有碰撞，補一個只接子彈的盒子
    for (const l of grid.values()) for (const q of l) if (!q.used && q.mat === 'lamp' && q.y1 - q.y0 < 0.2 && q.y0 > 1.8) {
      q.used = true;
      out.push({ box: this.solid.add({ x0: q.x0, x1: q.x1, y0: q.y0 - 0.02, y1: q.y1, z0: q.z0, z1: q.z1, mat: 'glass', noMove: true, noFloor: true }), mat: 'lamp', pieces: [q] });
    }
    this.pieces.length = 0;
    return out.map((f) => ({ box: f.box, mat: f.mat, hide() { for (const q of f.pieces) eraseRange(q.bucket, q.start, q.end); } }));
  }
  // 頂點都抄進幾何、家具也認完之後，把建模用的大陣列放掉（前傳約 110 MB）
  release() { for (const b of Object.values(this.B)) if (b.mesh) for (const f of [b.P, b.N, b.U, b.C]) f.clear(); }
  build(scene) {
    const out = [];
    for (const [k, b] of Object.entries(this.B)) {
      if (this.T[k]) continue;   // 別名：跟本尊同一個桶，不要畫兩次
      const g = b.geometry(); if (!g) continue;
      const m = new THREE.Mesh(g, this.mats[k]);
      layerOffset(this.mats[k], k);
      m.castShadow = !this.mats[k].userData.noCast; m.receiveShadow = true;   // noCast：燈片、玻璃、地上的警示線投影子沒意義，省影子那一趟
      m.name = 'lvl-' + k; b.mesh = m;
      scene.add(m); out.push(m);
    }
    return out;
  }
}

// 崩落後的牆段沿用原材質與世界 UV，同材質一次合併。
export function surfaceGeometry(parts, tile) {
  const b = new Bucket(tile);
  for (const p of parts) b.box(p.x0, p.x1, p.y0, p.y1, p.z0, p.z1, p.options || {});
  return b.geometry();
}
