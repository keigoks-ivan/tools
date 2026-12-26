// 河流下切模擬：node erode.mjs 高度.f32 寬 高 每格公尺 次數。就地覆寫。
// 每一輪：從低處往上淹（優先佇列）排出順序與流向 → 累積集水面積 → 隱式下切＋緩慢抬升＋坡面蠕動
import fs from 'node:fs';
const [file, ws, hs, cs, ts] = process.argv.slice(2), W = +ws, H = +hs, dx = +cs, T = +ts, N = W * H;
const h = new Float32Array(new Uint8Array(fs.readFileSync(file)).buffer), h0 = h.slice(), lap = new Float32Array(N);
const ord = new Int32Array(N), rec = new Int32Array(N), area = new Float32Array(N), seen = new Uint8Array(N), lev = new Float32Array(N), D = [[-1, 0, 1], [1, 0, 1], [0, -1, 1], [0, 1, 1], [-1, -1, 1.4142], [1, -1, 1.4142], [-1, 1, 1.4142], [1, 1, 1.4142]];
const hk = new Float32Array(N + 1), hv = new Int32Array(N + 1); let hn = 0;
const push = (k, v) => { let i = hn++; while (i) { const p = (i - 1) >> 1; if (hk[p] <= k) break; hk[i] = hk[p]; hv[i] = hv[p]; i = p; } hk[i] = k; hv[i] = v; };
const pop = () => { const v = hv[0], k = hk[--hn], u = hv[hn]; let i = 0; for (;;) { let c = 2 * i + 1; if (c >= hn) break; if (c + 1 < hn && hk[c + 1] < hk[c]) c++; if (hk[c] >= k) break; hk[i] = hk[c]; hv[i] = hv[c]; i = c; } hk[i] = k; hv[i] = u; return v; };
for (let t = 0; t < T; t++) {
  seen.fill(0); hn = 0; let n = 0;
  for (let i = 0; i < N; i++) { const x = i % W, y = (i / W) | 0; if (h0[i] < 70 || !x || !y || x === W - 1 || y === H - 1) { seen[i] = 1; rec[i] = i; lev[i] = h[i]; push(h[i], i); } }
  while (hn) { const i = pop(), x = i % W, y = (i / W) | 0; ord[n++] = i;
    if (rec[i] !== i) { let b = 0, r = rec[i]; for (const [a, c, l] of D) { const j = i + a + c * W, s = (h[i] - h[j]) / l; if (s > b) { b = s; r = j; } } rec[i] = r; }
    for (const [a, c] of D) { const X = x + a, Y = y + c; if (X < 0 || Y < 0 || X >= W || Y >= H) continue; const j = Y * W + X; if (seen[j]) continue; seen[j] = 1; rec[j] = i; lev[j] = Math.max(lev[i] + 1e-3, h[j]); push(lev[j], j); } }
  area.fill(dx * dx); for (let k = N - 1; k >= 0; k--) { const i = ord[k]; if (rec[i] !== i) area[rec[i]] += area[i]; }
  for (let k = 0; k < N; k++) { const i = ord[k], r = rec[i]; if (r === i) continue; const F = .030 * Math.pow(area[i], .44) / dx; const u = h0[i] * .0125; h[i] = Math.max((h[i] + u + F * h[r]) / (1 + F), Math.min(h[r], h[i])); }
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) { const i = y * W + x; lap[i] = h[i - 1] + h[i + 1] + h[i - W] + h[i + W] - 4 * h[i]; } for (let i = 0; i < N; i++) if (h0[i] >= 70) h[i] += lap[i] * .018;
}
fs.writeFileSync(file, Buffer.from(h.buffer));
