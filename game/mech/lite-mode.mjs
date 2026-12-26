// 最低畫質：給內建顯示卡用。關太陽影子、收掉遠處的靜態模型、大量重複物件與座艙改用合併過頂點的簡化索引。
// 重點是三角形數：內建顯示卡每十萬個約要 7 毫秒，比像素還吃緊。
// 只改「畫什麼」：碰撞、敵人、命中判定都讀原本的資料；切回其他畫質時全部還原。
import { BufferAttribute, BufferGeometry, ShaderChunk, Sphere } from 'three';
import { reach } from './instance-crowd.mjs';

// 材質帶 LITE 時，環境光只取一次最粗的那層，反光直接沿用（原本要取兩次、混三層）
{
  const at = '#ifdef USE_ENVMAP', S = ShaderChunk.envmap_physical_pars_fragment;
  if (!S.includes('LITE')) ShaderChunk.envmap_physical_pars_fragment = `#if defined( USE_ENVMAP ) && defined( LITE ) && defined( ENVMAP_TYPE_CUBE_UV )
    vec3 liteEnv = vec3( 0.0 );
    vec3 getIBLIrradiance( const in vec3 normal ) {
      liteEnv = textureCubeUV( envMap, envMapRotation * inverseTransformDirection( normal, viewMatrix ), 1.0 ).rgb * envMapIntensity;
      return PI * liteEnv;
    }
    vec3 getIBLRadiance( const in vec3 viewDir, const in vec3 normal, const in float roughness ) { return liteEnv; }
    #else
    ${S}
    #endif`;
}
const _s = new Sphere(), LIGHTER = new WeakMap();
const tris = (g) => (g.index?.count ?? g.attributes.position?.count ?? 0) / 3;

// 同一小格、同一朝向的頂點併成一個，塌掉的三角形拿掉。頂點資料共用原本的，只多一份索引
export function mergedIndex(position, normal, index, cell) {
  const count = position.count, rep = new Uint32Array(count), seen = new Map();
  for (let i = 0; i < count; i++) {
    const x = Math.round(position.getX(i) / cell) + 16384, y = Math.round(position.getY(i) / cell) + 16384, z = Math.round(position.getZ(i) / cell) + 16384;
    let f = 0;
    if (normal) { const a = normal.getX(i), b = normal.getY(i), c = normal.getZ(i), A = Math.abs(a), B = Math.abs(b), C = Math.abs(c); f = A >= B && A >= C ? (a > 0 ? 0 : 1) : B >= C ? (b > 0 ? 2 : 3) : c > 0 ? 4 : 5; }
    const key = ((x * 32768 + y) * 32768 + z) * 6 + f, at = seen.get(key);
    if (at === undefined) { seen.set(key, i); rep[i] = i; } else rep[i] = at;
  }
  const out = [], N = index ? index.count : count, get = index ? (i) => rep[index.getX(i)] : (i) => rep[i];
  for (let i = 0; i + 2 < N; i += 3) { const a = get(i), b = get(i + 1), c = get(i + 2); if (a !== b && b !== c && a !== c) out.push(a, b, c); }
  return out;
}
export function lighter(geometry, cell) {
  let made = LIGHTER.get(geometry); if (!made) LIGHTER.set(geometry, made = new Map());
  if (made.has(cell)) return made.get(cell);
  let to = geometry; const { position, normal } = geometry.attributes, whole = geometry.drawRange.start === 0 && geometry.drawRange.count === Infinity;
  if (position && whole && !Object.keys(geometry.morphAttributes).length) {
    const list = mergedIndex(position, normal, geometry.index, cell);
    // 省不到三成就用原本的；併到只剩一點點代表格子太粗，也不用
    if (list && list.length / 3 < tris(geometry) * .7 && list.length >= 24) {
      to = new BufferGeometry();
      for (const k in geometry.attributes) to.setAttribute(k, geometry.attributes[k]);
      to.setIndex(new BufferAttribute(position.count > 65535 ? new Uint32Array(list) : new Uint16Array(list), 1));
      geometry.boundingSphere || geometry.computeBoundingSphere(); to.boundingSphere = geometry.boundingSphere; to.boundingBox = geometry.boundingBox; to.userData = geometry.userData;
    }
  }
  made.set(cell, to); return to;
}

// grain：簡化的粗細倍率，機甲 1、步行 .08（人看得到輪胎和貨架）
// far：超過這個距離的靜態模型不畫；haze：霧的濃度下限，讓收掉的地方融進天色；alive()：會動、要一直看得到的（敵人、機體）
export class LiteMode {
  constructor(scene, { far = 700, haze = .0011, cockpit = null, alive = () => [], grain = 1 } = {}) {
    Object.assign(this, { scene, far, haze, cockpit, alive, grain, on: false, n: 0, mask: new Map(), swap: new Map(), order: new Map(), cheap: new Set(), fog: null });
  }
  set(on, sun) {
    if (this.on === on) return;
    this.on = on; this.n = 0;
    if (sun) { if (on) this.sun = sun.castShadow; sun.castShadow = on ? false : this.sun ?? true; if (!on) sun.shadow.needsUpdate = true; }
    reach.near = on ? 110 : Infinity; reach.far = on ? 420 : Infinity;   // 樹、車、路燈
    if (!on) this.restore();
    // 影子開關會讓每個材質重新編譯：先放掉舊的著色程式，不然新舊兩份同時占記憶體（貼圖不受影響）
    const old = new Set(); this.scene.traverse((o) => { if (o.isMesh) for (const m of [].concat(o.material)) old.add(m); });
    for (const m of old) { if (on && m.isMeshStandardMaterial) { (m.defines ??= {}).LITE = 1; this.cheap.add(m); } m.dispose(); }
  }
  restore() {
    for (const [o, m] of this.mask) o.layers.mask = m;
    for (const [o, [from, to]] of this.swap) if (o.geometry === to) o.geometry = from;
    for (const [o, r] of this.order) o.renderOrder = r;
    for (const m of this.cheap) { delete m.defines.LITE; m.needsUpdate = true; }
    this.mask.clear(); this.swap.clear(); this.order.clear(); this.cheap.clear();
    const f = this.scene.fog; if (this.fog && f?.density === this.fog[1]) f.density = this.fog[0]; this.fog = null;
  }
  // cell：世界座標的格子大小（公尺）。一次掃描只新算一部分，不會卡一大格
  lighten(o, cell) {
    if (o.isSkinnedMesh || Array.isArray(o.material) || o.material.isShaderMaterial || o.userData.level) return;
    const was = this.swap.get(o), from = was && was[1] === o.geometry ? was[0] : o.geometry, size0 = from.boundingSphere?.radius ?? Infinity;
    const k = Math.min(cell / o.matrixWorld.getMaxScaleOnAxis(), o.isInstancedMesh ? size0 * .4 : Infinity);   // 重複物件的大小在各自的矩陣裡，看模型本身的比例
    const size = Number(k.toPrecision(2)); if (!LIGHTER.get(from)?.has(size)) { if (this.work <= 0) return; this.work -= tris(from); }
    const to = lighter(from, size); if (to !== from) { o.geometry = to; this.swap.set(o, [from, to]); }
  }
  cheapen(o) {
    for (const m of [].concat(o.material)) if (m.isMeshStandardMaterial && !this.cheap.has(m)) { (m.defines ??= {}).LITE = 1; m.needsUpdate = true; this.cheap.add(m); }
  }
  // 每幾格掃一次場景；p＝鏡頭位置
  update(p) {
    if (!this.on || this.n++ % 15) return;
    const f = this.scene.fog;
    if (f?.density !== undefined && f.density !== this.fog?.[1] && f.density < this.haze) { this.fog = [f.density, this.haze]; f.density = this.haze; }
    const keep = new Set(this.alive()); this.work = 160000;
    const walk = (o) => {
      if (!o.visible || o.isLight || keep.has(o)) return;
      if (o.isMesh && o.geometry?.attributes.position) {
        const T = tris(o.geometry) * (o.isInstancedMesh ? o.count : 1);
        let s = o.boundingSphere; if (!s) { o.geometry.boundingSphere || o.geometry.computeBoundingSphere(); s = o.geometry.boundingSphere; }
        _s.copy(s).applyMatrix4(o.matrixWorld);
        // 天空、遠山這種涵蓋整張圖的留著；整座遠景城市例外，它本來就融在霧裡
        const hide = _s.radius > 2500 ? T > 60000 && !o.userData.crowd : _s.center.distanceTo(p) - _s.radius > this.far;
        if (hide) { if (!this.mask.has(o)) { this.mask.set(o, o.layers.mask); o.layers.mask = 0; } }
        else {
          if (this.mask.has(o)) { o.layers.mask = this.mask.get(o); this.mask.delete(o); }
          this.cheapen(o);
          // 地面材質最貴：排到其他不透明物件後面畫，被擋住的地方就不用算
          if (o.material.userData?.cityLandUse && !this.order.has(o)) { this.order.set(o, o.renderOrder); o.renderOrder = 5; }
          // 遠山最粗；整段街道站在外面看時粗一點；小零件與重複物件細一點
          if (_s.radius > 2500) { if (T > 20000 && o.material.isMeshStandardMaterial) this.lighten(o, 90); }
          else if (o.isInstancedMesh ? T > 3000 && tris(o.geometry) > 40 : T > 3000) this.lighten(o, this.grain * (o.isInstancedMesh ? (o.userData.crowd ? .3 : 1.3) : _s.center.distanceTo(p) > _s.radius ? 1.2 : .5));
        }
      }
      for (const c of o.children) walk(c);
    };
    walk(this.scene);
    this.cockpit?.traverseVisible((o) => { if (o.isMesh && !o.isInstancedMesh && (this.swap.has(o) || tris(o.geometry) > 3000)) this.lighten(o, .014); if (o.isMesh) this.cheapen(o); });
  }
}
