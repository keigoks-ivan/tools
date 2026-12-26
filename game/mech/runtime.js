// 畫質 -1 最低（內建顯示卡用，見 lite-mode.mjs；-2、-3 是同一級再降解析度，只有自動判斷會用）、0 低、1 中、2 高。
// 共用繪製預算：限制像素與刷新率，畫質切換不會改變遊戲速度。
import { FramePacer } from '../frame-pacing.js';
export function qualityLevel(value) {
  const n = Number(value);
  return Number.isFinite(n) ? Math.max(-3, Math.min(2, Math.round(n))) : 1;
}
export function pixelRatio(width, height, dpr, quality) {
  const q = qualityLevel(quality);
  const pixels = [480 * 270, 640 * 360, 800 * 450, 1280 * 720, 1920 * 1080, 2560 * 1440][q + 3];
  return Math.min(Math.max(0.5, dpr || 1), [0.5, 0.5, 0.5, 0.75, 1, 1.5][q + 3], Math.sqrt(pixels / Math.max(1, width * height)));
}
export class FrameGate {
  constructor() { this.pacer = null; this.fps = null; }
  ready(now, fps = 60) {
    if (!(fps > 0)) return true;
    if (!this.pacer || this.fps !== fps) { this.pacer = new FramePacer(fps); this.fps = fps; }
    return this.pacer.shouldRender(now);
  }
}
