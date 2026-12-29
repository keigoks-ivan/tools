// 把機械龍烘成一個檔：node dev/bake/wyrm-bake.mjs [只做這幾塊,…] → lastline/assets/wyrm.bin
import { writeFileSync, mkdirSync } from 'node:fs';
import * as P from './wyrm-parts.mjs';
const NAMES = Object.keys(P).sort(), out = new URL('../../lastline/assets/wyrm.bin', import.meta.url), chunks = [], head = { parts: {} }; let at = 0, tris = 0;
const put = (a) => { const b = Buffer.from(a.buffer, a.byteOffset, a.byteLength), pad = (4 - b.length % 4) % 4, o = at; chunks.push(b, Buffer.alloc(pad)); at += b.length + pad; return o; }, u8 = (x) => Math.max(0, Math.min(255, Math.round(x * 255)));
for (const n of NAMES) {
  const t = performance.now(), k = P[n](), lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (const v of k.v) for (let c = 0; c < 3; c++) { lo[c] = Math.min(lo[c], v.p[c]); hi[c] = Math.max(hi[c], v.p[c]); } const sc = Math.max(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]) / 65535;
  const map = new Map(), pos = [], nor = [], mat = [], aux = [], idx = k.i.map((i) => { const v = k.v[i], q = [...v.p.map((x, c) => Math.round((x - lo[c]) / sc)), 0], m = [...v.n.map((x) => Math.round(x * 127)), 0], a = [u8(v.m[0] / 2), u8(v.m[1]), u8(v.m[2]), v.m[3] * 60], b = [u8(Math.max(0, v.edge) / 8), u8(v.ao), u8(v.rand), u8(v.ridge)], key = q.join() + m.join() + a.join() + b.join(); let j = map.get(key); if (j === undefined) { j = map.size; map.set(key, j); pos.push(...q); nor.push(...m); mat.push(...a); aux.push(...b); } return j; }), big = map.size > 65535;
  if (k.v.some((v) => [...v.p, ...v.n].some((x) => !Number.isFinite(x)))) throw new Error(n + ' 有壞掉的點');
  head.parts[n] = { lo, sc, nv: map.size, ni: idx.length, big, pos: put(Uint16Array.from(pos)), nor: put(Int8Array.from(nor)), mat: put(Uint8Array.from(mat)), aux: put(Uint8Array.from(aux)), idx: put(big ? Uint32Array.from(idx) : Uint16Array.from(idx)) }; tris += idx.length / 3; console.log(n.padEnd(8), (idx.length / 3 | 0) + ' 三角形', map.size + ' 點', Math.round(performance.now() - t) + 'ms', lo.map(Math.round).join(), hi.map(Math.round).join());
}
let h = Buffer.from(JSON.stringify(head)); h = Buffer.concat([h, Buffer.alloc((4 - h.length % 4) % 4, 32)]); const n4 = Buffer.alloc(4); n4.writeUInt32LE(h.length); mkdirSync(new URL('.', out), { recursive: true }); writeFileSync(out, Buffer.concat([n4, h, ...chunks])); console.log('共', tris | 0, '三角形', ((at + h.length) / 1e6).toFixed(2) + ' MB');
