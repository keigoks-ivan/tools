// 機甲關的 HUD 標記：目標在哪裡（畫面外就貼在邊上）、現在按空白會跳到哪裡。
import * as THREE from 'three';
const _q = new THREE.Vector3(), clamp = THREE.MathUtils.clamp, FONT = '"Zen Kaku Gothic New","Noto Sans TC",sans-serif';
export function place(h, camera, p) { const q = _q.copy(p).project(camera), back = q.z > 1; let x = (q.x * .5 + .5) * h.w, y = (.5 - q.y * .5) * h.h; if (back) { x = h.w - x; y = h.h * .8; } return [x, y, back]; }
export function pin(h, camera, p, name, sub = '') {
  const X = h.x, s = Math.max(.85, h.s); let [x, y, back] = place(h, camera, p); const out = back || x < 60 || x > h.w - 60 || y < 90 || y > h.h - 130; x = clamp(x, 60 * s, h.w - 60 * s); y = clamp(y, 120 * s, h.h - 170 * s);
  X.save(); X.globalAlpha = 1; X.fillStyle = '#ffc46b'; X.strokeStyle = 'rgba(5,12,16,.85)'; X.lineWidth = 3 * s; X.beginPath(); X.moveTo(x, y + 13 * s); X.lineTo(x - 11 * s, y - 3 * s); X.lineTo(x + 11 * s, y - 3 * s); X.closePath(); X.stroke(); X.fill(); X.font = `700 ${Math.max(15, 16 * s)}px ${FONT}`; X.textAlign = 'center'; X.textBaseline = 'alphabetic'; X.strokeText(name, x, y - 11 * s); X.fillText(name, x, y - 11 * s); if (sub && !out) { X.strokeText(sub, x, y - 31 * s); X.fillStyle = '#fff'; X.fillText(sub, x, y - 31 * s); } X.restore(); h._f = null;
}
// 看準了：四個角框住，下面一顆按鍵
export function hopMark(h, camera, p, name, key, r = 1) {
  const X = h.x, s = Math.max(.85, h.s), [x, y] = place(h, camera, p), k = 24 * s * r; X.save(); X.globalAlpha = 1; X.lineJoin = 'miter';
  for (const [c, w] of [['rgba(5,12,16,.7)', 6], ['#8ff0c4', 3]]) { X.strokeStyle = c; X.lineWidth = w * s; for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { X.beginPath(); X.moveTo(x + a * k, y + b * k * .45); X.lineTo(x + a * k, y + b * k); X.lineTo(x + a * k * .45, y + b * k); X.stroke(); } }
  X.font = `700 ${Math.max(15, 16 * s)}px ${FONT}`; X.textBaseline = 'middle'; const w1 = X.measureText(key).width + 16 * s, w2 = X.measureText(name).width, gap = 8 * s, x0 = x - (w1 + gap + w2) / 2, y0 = y + k + 20 * s; X.fillStyle = '#8ff0c4'; X.beginPath(); X.roundRect(x0, y0 - 13 * s, w1, 26 * s, 4 * s); X.fill(); X.fillStyle = '#08161a'; X.textAlign = 'center'; X.fillText(key, x0 + w1 / 2, y0 + s); X.textAlign = 'left'; X.lineWidth = 3 * s; X.strokeStyle = 'rgba(5,12,16,.85)'; X.strokeText(name, x0 + w1 + gap, y0 + s); X.fillStyle = '#fff'; X.fillText(name, x0 + w1 + gap, y0 + s); X.restore(); h._f = null;
}
