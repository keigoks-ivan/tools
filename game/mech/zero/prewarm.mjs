// 還沒出場的大場景，趁空檔每一格先畫幾個零件到一張小圖上：模型、貼圖、著色器分批送進顯示卡，
// 真的出現那一刻就不用一次全部上傳。用的是正式場景的燈和霧，編出來的著色器跟遊玩時同一份。
import * as THREE from 'three';

const LAYER = 31;   // 只有這裡用的圖層：燈都開，零件輪到才開

export class Prewarm {
  constructor(roots) {
    this.list = []; this.i = 0; this.camera = null; this.target = null;
    for (const root of roots) if (root) root.traverse((o) => { if ((o.isMesh || o.isPoints || o.isSprite) && o.material) this.list.push(o); });
  }
  get done() { return this.i >= this.list.length; }
  // ms：這一格最多花多久；each(o)：畫之前要先套用的設定（省電版材質）
  step(renderer, scene, { ms = 2.5, each = null, now = () => performance.now() } = {}) {
    if (this.done) return false;
    this.camera ||= new THREE.PerspectiveCamera(60, 1, .1, 4000); this.camera.layers.set(LAYER);
    this.target ||= new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType });
    const back = renderer.getRenderTarget(), S = renderer.shadowMap, auto = S.autoUpdate, need = S.needsUpdate, sky = scene.background, matrices = scene.matrixWorldAutoUpdate, lights = [];
    scene.traverseVisible((o) => { if (o.isLight && !o.layers.isEnabled(LAYER)) { o.layers.enable(LAYER); lights.push(o); } });
    S.autoUpdate = S.needsUpdate = false; scene.background = null; scene.matrixWorldAutoUpdate = false;
    try {
      renderer.setRenderTarget(this.target); const t0 = now();
      do this.draw(renderer, scene, this.list[this.i++], each); while (!this.done && now() - t0 < ms);
    } finally {
      renderer.setRenderTarget(back); S.autoUpdate = auto; S.needsUpdate = need; scene.background = sky; scene.matrixWorldAutoUpdate = matrices;
      for (const l of lights) l.layers.disable(LAYER);
    }
    if (this.done) { this.target.dispose(); this.target = null; }
    return true;
  }
  draw(renderer, scene, o, each) {
    const hidden = [], culled = o.frustumCulled, mask = o.layers.mask;
    for (let p = o; p && p !== scene; p = p.parent) if (!p.visible) { p.visible = true; hidden.push(p); }
    try { each?.(o); o.updateWorldMatrix(true, false); o.frustumCulled = false; o.layers.set(LAYER); renderer.render(scene, this.camera); }
    finally { o.layers.mask = mask; o.frustumCulled = culled; for (const p of hidden) p.visible = false; }
  }
}
