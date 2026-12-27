// 貼圖送進顯示卡之後，主記憶體那份原檔就沒用了：換成 64 像素的小圖，原檔放掉（前傳約省 0.6 GB）。
// 萬一之後又要重傳（換了取樣設定的複本、顯示卡重置），只會變糊，不會出錯。
// 之後還要讀像素的圖設 texture.userData.keepImage = true；程式畫的畫布預設不動，確定不再重畫的在畫布上設 settled = true。
import { shrink } from './texture-budget.mjs';
const TINY = 64;
const loaded = (i) => (typeof ImageBitmap !== 'undefined' && i instanceof ImageBitmap) || (typeof HTMLImageElement !== 'undefined' && i instanceof HTMLImageElement) || !!i?.settled;
const tiny = (i) => {
  const w = i.width, h = i.height, k = TINY / Math.max(w, h), c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w * k)); c.height = Math.max(1, Math.round(h * k));
  c.getContext('2d', { willReadFrequently: true }).drawImage(i, 0, 0, c.width, c.height); c.stand = true; return c;
};
// 載入器用：設定都定好的圖一載好就上傳並釋放，原檔才不會全部堆到第一格。沒有接 ImageRelease 的頁面不做事
let early = null;
export const uploadNow = (textures) => early?.upload([...new Set(textures)].filter((t) => t?.isTexture));
export const texturesOf = (root) => { const out = new Set(); root.traverse((o) => { for (const m of [].concat(o.material || [])) for (const k in m) if (m[k]?.isTexture) out.add(m[k]); }); return [...out]; };
export class ImageRelease {
  constructor(renderer, scenes) { this.renderer = renderer; this.scenes = scenes; this.done = new WeakSet(); this.t = 0; this.n = 0; this.freed = 0; }
  // max：內建顯示卡先把圖縮到這個尺寸
  early(max = 0) { this.max = max; early = this; return this; }
  upload(list) {
    const src = new Set();
    for (const t of list) { if (!loaded(t.source.data) || this.done.has(t.source)) continue; if (this.max && !src.has(t.source)) shrink(t, this.max); src.add(t.source); this.renderer.initTexture(t); this.settle(t); }
    for (const s of src) if (!list.some((t) => t.source === s && t.userData.keepImage)) this.free(s);
  }
  // 第一次畫之前呼叫：材質上看得到的圖，每張一上傳完就放，不等整格畫完（第一格要編譯幾秒，原檔和顯示卡的份同時在就是用量尖峰）
  arm() {
    const by = new Map();
    for (const scene of this.scenes()) scene?.traverse((o) => { for (const m of [].concat(o.material || [], o.customDepthMaterial || [])) for (const k in m) {
      const t = m[k], s = t?.isTexture && t.source; if (!s || !loaded(s.data)) continue; (by.get(s) || by.set(s, new Set()).get(s)).add(t);
    } });
    for (const [s, all] of by) {
      if ([...all].some((t) => t.userData.keepImage)) continue;
      const left = new Set(all);
      for (const t of all) { const was = t.onUpdate; t.onUpdate = (x) => { t.onUpdate = was; was?.(x); this.settle(t); left.delete(t); if (!left.size && !this.done.has(s)) this.free(s); }; }
    }
  }
  // 傳完大圖先等顯示卡做完：連續猛傳時驅動程式的暫存區會一直留著，同樣的圖要多佔七成記憶體
  settle(t) { const i = t.image; if (i?.width * i?.height >= 2.5e5) this.renderer.getContext().finish(); }
  free(s) {
    const i = s.data; this.done.add(s); if (!loaded(i) || !i.width || !i.height) return;
    try { s.data = tiny(i); this.freed += i.width * i.height * 4; if (i.close) i.close(); else if (i.settled) i.width = i.height = 0; } catch {}
  }
  // 開頭每半秒掃一次，之後每 4 秒；換關載入新東西也會掃到。一次最多花 budget 毫秒
  tick(now = performance.now(), budget = 6) {
    if (now < this.t) return; this.t = now + (++this.n < 60 ? 500 : 4000); this.sweep(budget);
  }
  sweep(budget = Infinity) {
    const P = this.renderer.properties, bySource = new Map(), mats = new Set();
    const add = (t) => {
      const s = t?.isTexture && t.source; if (!s || this.done.has(s) || !loaded(s.data)) return;
      let e = bySource.get(s); if (!e) bySource.set(s, e = { all: new Set(), wait: false }); if (e.all.has(t)) return; e.all.add(t);
      const p = P.get(t); if (t.userData.keepImage || !p.__webglTexture || p.__version !== t.version) e.wait = true;
    };
    for (const scene of this.scenes()) {
      if (!scene) continue; add(scene.background); add(scene.environment);
      scene.traverse((o) => { for (const m of [].concat(o.material || [], o.customDepthMaterial || [])) mats.add(m); });
    }
    for (const m of mats) {
      for (const k in m) add(m[k]);
      const u = P.has?.(m) === false ? null : P.get(m).uniforms; for (const k in u || m.uniforms) add((u || m.uniforms)[k]?.value);
    }
    const t0 = performance.now();
    for (const [s, e] of bySource) {
      if (e.wait) continue; if (performance.now() - t0 > budget) { this.t = 0; break; }
      if (s.data.width && s.data.height) this.free(s);
    }
  }
}
