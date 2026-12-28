// 無人機的飛行畫面：機載熱像儀的樣子。中央準心帶砲管熱度，敵人自動框起來（框、距離、血量），右鍵鎖定時菱形收進去
//   文字只留數字；外圈是羅盤、速度／高度刻度、電量、機體、飛彈
import * as THREE from 'three';

const CY = '#8df1ff', DIM = 'rgba(141,241,255,.42)', WH = '#eef8fa', RD = '#ff5a48', AM = '#ffb84d', clamp = (v, a, b) => Math.min(b, Math.max(a, v)), TAU = Math.PI * 2;
const v = new THREE.Vector3(), NUM = "600 13px 'Barlow Condensed', 'Rajdhani', sans-serif";
let noise = null;
function speck() {
  if (noise || typeof document === 'undefined') return noise; noise = document.createElement('canvas'); noise.width = 256; noise.height = 128; const x = noise.getContext?.('2d'); if (!x?.createImageData) return (noise = null);
  const d = x.createImageData(256, 128); for (let i = 0; i < d.data.length; i += 4) { const q = Math.random(); d.data[i] = d.data[i + 1] = d.data[i + 2] = 190 + q * 65; d.data[i + 3] = q > .55 ? 150 : 0; } x.putImageData(d, 0, 0); return noise;
}
export function drawDroneHUD(hud, W, H, G, S) {
  const x = hud.x, D = S.max, cam = hud.cam, cx = W / 2, cy = H / 2, t = S.t, u = Math.min(W, H) / 720, boot = clamp(S.bootT / .55, 0, 1), hurt = S.hurtT > 0, P = G.player, link = clamp(1 - S.pos.distanceTo(P.pos) / S.range, 0, 1);
  const line = (...p) => { x.beginPath(); for (let i = 0; i < p.length; i += 2) i ? x.lineTo(p[i], p[i + 1]) : x.moveTo(p[i], p[i + 1]); x.stroke(); };
  const text = (s, px, py, c = WH, a = 'center', f = NUM) => { x.font = f; x.textAlign = a; x.fillStyle = c; x.fillText(s, px, py); };
  const screen = (p) => { v.copy(p).project(cam); return { x: (v.x * .5 + .5) * W, y: (-v.y * .5 + .5) * H, back: v.z > 1 }; };
  x.save(); x.lineCap = 'butt';
  // 感測器底層：四角壓暗、細掃描線、訊號弱或中彈時的雜訊
  const g = x.createRadialGradient(cx, cy, Math.min(W, H) * .42, cx, cy, Math.hypot(W, H) * .54); g.addColorStop(0, 'rgba(2,10,14,0)'); g.addColorStop(1, 'rgba(2,10,14,.62)'); x.fillStyle = g; x.fillRect(0, 0, W, H);
  x.fillStyle = 'rgba(4,16,20,.06)'; for (let y = (t * 22) % 4; y < H; y += 4) x.fillRect(0, y, W, 1);
  const bad = Math.max(hurt ? S.hurtT * 1.5 : 0, clamp(.16 - link, 0, .16) * 4, boot);
  if (bad > .02 && speck()) { x.globalAlpha = clamp(bad * .55, 0, .7); for (let i = 0; i < 7; i++) { const h = 3 + Math.random() * 26 * bad; x.drawImage(noise, Math.random() * 90, Math.random() * 90, 160, 12, 0, Math.random() * H, W, h); } x.globalAlpha = 1; }
  if (hurt) { x.strokeStyle = RD; x.globalAlpha = S.hurtT; x.lineWidth = 6; x.strokeRect(8, 8, W - 16, H - 16); x.globalAlpha = 1; }
  if (boot > 0) { x.fillStyle = 'rgba(2,8,11,.92)'; const h = H * .5 * boot * boot; x.fillRect(0, 0, W, h); x.fillRect(0, H - h, W, h); x.fillStyle = CY; x.fillRect(0, h - 2, W, 2); x.fillRect(0, H - h, W, 2); }
  x.shadowColor = 'rgba(0,8,12,.9)'; x.shadowBlur = 3;
  // 外框
  x.strokeStyle = DIM; x.lineWidth = 2; const mx = Math.max(26, W * .035), my = Math.max(22, H * .04), c = 34 * u;
  for (const [sx, sy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { const px = sx ? W - mx : mx, py = sy ? H - my : my; line(px + (sx ? -c : c), py, px, py, px, py + (sy ? -c : c)); }
  // 羅盤：刻度、任務（琥珀）、主角（白）
  const cw = Math.min(W * .34, 420), top = my + 8, deg = (a) => Math.atan2(Math.sin(a - S.yaw), Math.cos(a - S.yaw));
  x.strokeStyle = DIM; x.lineWidth = 1; for (let i = 0; i < 24; i++) { const a = deg(i * Math.PI / 12); if (Math.abs(a) > .8) continue; const px = cx - a / .8 * cw / 2, big = i % 6 === 0; x.globalAlpha = 1 - Math.abs(a) / .95; line(px, top, px, top + (big ? 11 : 6)); if (big) text('SENW'[i / 6] || '', px, top + 25, WH); } x.globalAlpha = 1;
  const mark = (p, col) => { const a = clamp(deg(Math.atan2(p.x - S.pos.x, p.z - S.pos.z)), -.8, .8), px = cx - a / .8 * cw / 2; x.fillStyle = col; x.beginPath(); x.moveTo(px, top - 1); x.lineTo(px - 5, top - 9); x.lineTo(px + 5, top - 9); x.fill(); };
  if (hud.obj?.p) mark(hud.obj.p, AM); mark(P.pos, WH);
  // 地平線：跟著傾斜
  const roll = S.bank * .42, hz = cy + Math.tan(clamp(S.pitch, -1.2, 1.2)) * H / 2 / Math.tan(cam.fov * Math.PI / 360); x.save(); x.translate(cx, clamp(hz, H * .2, H * .8)); x.rotate(roll); x.strokeStyle = 'rgba(141,241,255,.26)'; line(-W * .2, 0, -W * .10, 0); line(W * .10, 0, W * .2, 0); x.restore();
  // 左：速度；右：離地高度
  const tape = (px, dir, val, step, unit) => { const h = 150 * u; x.strokeStyle = DIM; x.lineWidth = 1; line(px, cy - h, px, cy + h); for (let q = Math.ceil((val - 8 * step) / step) * step; q < val + 8 * step; q += step) { if (q < 0) continue; const y = cy - (q - val) / step * h / 8; if (Math.abs(y - cy) > h) continue; line(px, y, px + dir * (Math.round(q / step) % 4 ? 5 : 10), y); } x.fillStyle = 'rgba(3,14,18,.72)'; const w = 54; x.fillRect(dir > 0 ? px + 12 : px - 12 - w, cy - 13, w, 25); text(`${Math.round(val)}`, px + dir * (12 + w / 2), cy + 6, WH, 'center', "600 18px 'Barlow Condensed', sans-serif"); text(unit, px + dir * (12 + w / 2), cy + 27, DIM, 'center', "500 11px 'Barlow Condensed', sans-serif"); };
  const wide = W > 760; if (wide) { tape(cx - Math.min(W * .27, 390), -1, S.vel.length() * 3.6, 5, 'KM/H'); tape(cx + Math.min(W * .27, 390), 1, S.pos.y - (G.solid?.floorAt?.(S.pos.x, S.pos.z, S.pos.y) ?? 0), 1, 'M'); }
  // 敵人：看得到的框起來；失去視線的留下暗色三角
  const locks = new Map(); for (const e of S.locks || []) locks.set(e, (locks.get(e) || 0) + 1);
  for (const e of G.enemies || []) {
    const k = G.contacts?.items?.get(e.id); if (e.dead || !k) continue;
    const foot = screen(k.fresh ? e.pos : k.p); if (foot.back) continue; const dist = S.pos.distanceTo(e.pos);
    if (!k.fresh) { x.strokeStyle = 'rgba(255,184,77,.6)'; x.lineWidth = 1.5; const y = foot.y - 24; x.beginPath(); x.moveTo(foot.x, y); x.lineTo(foot.x - 6, y - 10); x.lineTo(foot.x + 6, y - 10); x.closePath(); x.stroke(); continue; }
    const tall = e.s ? 1.85 : e.tall || .5, head = screen(v.copy(e.pos).setY(e.pos.y + tall)), y0 = e.s ? head.y : screen(v.copy(e.pos).setY(e.pos.y + .35)).y, y1 = e.s ? foot.y : screen(v.copy(e.pos).setY(e.pos.y - .35)).y, h = Math.max(20, y1 - y0), w = e.s ? h * .52 : h * 1.6, x0 = foot.x - w / 2, n = locks.get(e) || 0, hot = e.scoutSeen, col = n ? AM : RD, q = Math.min(11, w * .32), top0 = (y0 + y1) / 2 - h / 2;
    x.strokeStyle = col; x.lineWidth = hot || n ? 2.4 : 1.6;
    for (const [sx, sy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { const px = x0 + sx * w, py = top0 + sy * h; line(px + (sx ? -q : q), py, px, py, px, py + (sy ? -q : q)); }
    const f = clamp(e.hp / (e.hp0 || e.T?.hp || 90), 0, 1), bw = Math.max(26, w); x.fillStyle = 'rgba(0,0,0,.55)'; x.fillRect(foot.x - bw / 2, top0 - 9, bw, 4); x.fillStyle = f > .5 ? WH : RD; x.fillRect(foot.x - bw / 2, top0 - 9, bw * f, 4);
    text(`${Math.round(dist)}`, foot.x, top0 + h + 14, col, 'center', "600 12px 'Barlow Condensed', sans-serif");
    if (n) { x.save(); x.translate(foot.x, top0 + h / 2); x.rotate(t * 1.6); x.lineWidth = 2; const r = Math.max(17, h * .42) + 4 * Math.sin(t * 14); x.strokeRect(-r * .7, -r * .7, r * 1.4, r * 1.4); x.restore(); for (let i = 0; i < n; i++) { x.fillStyle = AM; x.fillRect(foot.x - n * 5 + i * 10 + 1, top0 - 18, 8, 5); } }
  }
  // 準心：左弧砲管熱度、右弧飛彈裝填；鎖定時外圈張開
  const r = 34 * u + S.kick * 5, warm = S.hot ? (Math.sin(t * 30) > 0 ? RD : 'rgba(255,90,72,.3)') : S.heat > .7 ? AM : CY;
  x.lineWidth = 2; x.strokeStyle = CY; for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2, d0 = 7 + S.heat * 7 + S.kick * 3; line(cx + Math.cos(a) * d0, cy + Math.sin(a) * d0, cx + Math.cos(a) * (d0 + 9), cy + Math.sin(a) * (d0 + 9)); } x.fillStyle = WH; x.fillRect(cx - 1, cy - 1, 2.5, 2.5);
  x.lineWidth = 4; x.strokeStyle = 'rgba(141,241,255,.2)'; x.beginPath(); x.arc(cx, cy, r, Math.PI * .7, Math.PI * 1.3); x.stroke(); x.beginPath(); x.arc(cx, cy, r, -Math.PI * .3, Math.PI * .3); x.stroke();
  x.strokeStyle = warm; x.beginPath(); x.arc(cx, cy, r, Math.PI * .7, Math.PI * (.7 + .6 * S.heat)); x.stroke();
  const mk = (S.missiles + (S.missiles < D.missile.max ? S.loadT / D.missile.reload : 0)) / D.missile.max; x.strokeStyle = S.missiles ? AM : 'rgba(255,184,77,.45)'; x.beginPath(); x.arc(cx, cy, r, Math.PI * .3 - Math.PI * .6 * mk, Math.PI * .3); x.stroke();
  if (S.aiming) { const R = Math.tan(D.missile.cone) / Math.tan(cam.fov * Math.PI / 360) * H / 2; x.strokeStyle = 'rgba(255,184,77,.75)'; x.lineWidth = 1.5; for (let i = 0; i < 8; i++) { x.beginPath(); x.arc(cx, cy, R, i * TAU / 8 + t * .5, i * TAU / 8 + t * .5 + .45); x.stroke(); } }
  if (hud.hit > 0) hud._confirm(cx, cy);
  // 下緣：機體、電量、四發飛彈
  const bw = Math.min(210, W * .22), by = H - my - 14, bar = (px, k, col, label, dir) => { x.fillStyle = 'rgba(3,14,18,.7)'; x.fillRect(px, by, bw, 9); const n = 20, on = Math.ceil(k * n); for (let i = 0; i < on; i++) { x.fillStyle = col; const q = dir > 0 ? i : n - 1 - i; x.fillRect(px + 1.5 + q * (bw - 3) / n, by + 2, (bw - 3) / n - 1.5, 5); } text(label, dir > 0 ? px : px + bw, by - 6, WH, dir > 0 ? 'left' : 'right'); };
  const hp = S.hp / D.hp, bt = S.battery / D.battery; bar(cx - bw - 62, hp, hp < .35 ? RD : CY, `機體 ${Math.ceil(hp * 100)}`, -1); bar(cx + 62, bt, bt < .2 ? RD : CY, `電量 ${Math.ceil(bt * 100)}`, 1);
  for (let i = 0; i < D.missile.max; i++) { const px = cx - 39 + i * 22, on = i < S.missiles; x.globalAlpha = on ? 1 : .35; x.fillStyle = on ? AM : WH; x.beginPath(); x.moveTo(px + 6, by - 15); x.lineTo(px + 11, by - 6); x.lineTo(px + 11, by + 9); x.lineTo(px + 1, by + 9); x.lineTo(px + 1, by - 6); x.fill(); } x.globalAlpha = 1;
  // 主角的狀態：只在受傷時亮出來
  if (P.hp < 99 || P.shield < 59 || S.bodyT > 0) { const on = S.bodyT > 0 && Math.sin(t * 22) > 0, w = 130; text('主角', mx + 12, my + 26, on ? RD : WH, 'left'); x.fillStyle = 'rgba(3,14,18,.7)'; x.fillRect(mx + 46, my + 15, w, 11); x.fillStyle = CY; x.fillRect(mx + 47, my + 16, (w - 2) * clamp(P.shield / 60, 0, 1), 4); x.fillStyle = P.hp < 40 ? RD : WH; x.fillRect(mx + 47, my + 21, (w - 2) * clamp(P.hp / 100, 0, 1), 4); }
  if (link < .16) text('訊號弱', cx, cy + 92 * u, Math.sin(t * 9) > 0 ? RD : WH);
  x.restore();
}
