// 抬頭顯示（HUD）：畫在 #hud 2D 畫布上，戰機式投影——細線、等寬數字、同一套顏色（青＝正常、琥珀＝注意、紅＝警告），
//   每條線、每個字都有一圈深色描邊，亮天空和暗街道上都看得清楚。
//   上：任務列、航向帶、主注意／主警告；左右：對地速度帶、離地高度帶；中：俯仰梯、飛行路徑標、準心、目標指示框（距離＋接近率）、鎖定符號；
//   下：AP／EN、武器存量；另有飛彈鎖定圈、受擊方向、遭遇戰目標點、橫幅、警報
import * as THREE from 'three';
import { BODY as SANS, DISPLAY, MONO, drawCaption, layoutText } from './typography.mjs';
import { han } from './chapter-card.mjs?v=4';
import { signFamily } from './sign-type.mjs?v=4';
import { PARTS } from './mech-parts.mjs?v=1';
import { DUEL } from './boss-phases.mjs?v=2';

const clamp = THREE.MathUtils.clamp;
const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
const _v = new THREE.Vector3(), _w = new THREE.Vector3(), _o = new THREE.Vector3(), _a = new THREE.Vector3(), _c = new THREE.Vector3(), _L = new THREE.Vector3();
const COL = { cy: '127,243,255', am: '255,184,80', rd: '255,74,74', gr: '130,255,170', dim: '150,175,185', pk: '255,120,210', ink: '4,14,18', ink2: '238,246,248' };
const rgba = (c, a) => `rgba(${COL[c] || c},${a})`;
const HALO = (a) => `rgba(0,10,14,${a})`;
const D = Math.PI / 180;
const pad = (n, k = 3) => String(Math.max(0, Math.round(n))).padStart(k, '0');
const wrapD = (a) => ((a % 360) + 540) % 360 - 180;
const PN = { head: 'HEAD', torso: 'TRSO', armL: 'ARM L', armR: 'ARM R', legL: 'LEG L', legR: 'LEG R' };

export class HUD {
  constructor(canvas, camera) {
    this.c = canvas; this.x = canvas.getContext('2d'); this.cam = camera;
    this.w = 0; this.h = 0; this.s = 1; this.t = 0;
    this.fov0 = camera.fov;
    this.fwd = new THREE.Vector3();
    this.vc = 0; this.vcT = null; this.vcR = 0;   // 鎖定目標的接近率（km/h）
    this._f = null;
    this.layouts = {};
    this.resize();
    addEventListener('resize', () => this.resize());
  }
  resize() {
    const d = Math.min(2, devicePixelRatio);
    this.c.width = innerWidth * d; this.c.height = innerHeight * d;
    this.w = innerWidth; this.h = innerHeight; this.d = d;
    this.s = clamp(Math.min(this.w / 1400, this.h / 820), 0.6, 1.4);
    this._f = null;
  }
  // 駕駛艙的 tan 空間（z＝-1 平面）→ 螢幕；用開機時的視角，不跟衝刺縮放跑
  tp(x, y) {
    const th = Math.tan(THREE.MathUtils.degToRad(this.fov0 / 2)), ta = th * this.w / this.h;
    return [this.w / 2 + x / ta * this.w / 2, this.h / 2 - y / th * this.h / 2];
  }
  caption(y, on) {
    const S = this.C.sub, X = this.x; if (!S) return;
    X.globalAlpha = clamp(Math.min(S.t, S.T - S.t) * 4, 0, 1) * on;
    const color = /獵犬|黑犬|灰狼/.test(S.who) ? 'rd' : S.who === '零號' ? 'cy' : 'am';
    drawCaption(X, this.layouts, this.w, y, S.who, S.text, rgba(color, 1)); X.globalAlpha = on;
  }
  clear() { this.x.setTransform(1, 0, 0, 1, 0, 0); this.x.clearRect(0, 0, this.c.width, this.c.height); }

  // 世界座標 → 螢幕；回傳 {x,y,front}（p 可以是任何暫存向量）
  proj(p, out = {}) {
    const c = this.cam.position, f = this.fwd;
    out.front = (p.x - c.x) * f.x + (p.y - c.y) * f.y + (p.z - c.z) * f.z > 0;
    _v.copy(p).project(this.cam);
    out.x = (_v.x * 0.5 + 0.5) * this.w; out.y = (-_v.y * 0.5 + 0.5) * this.h;
    return out;
  }

  fontSize(size) {
    return Math.max(size < 13 ? 12 : size < 17 ? 15 : 18, Math.round(size * this.s * 1.18));
  }

  // 字：先描一圈深色邊，再填色
  text(str, x, y, size, color, a = 1, align = 'left', weight = 400, font = MONO, maxWidth) {
    const X = this.x, fnt = `${font === MONO ? 500 : weight} ${this.fontSize(size)}px ${font}`;   // 等寬字只有一種粗細
    if (this._f !== fnt) { X.font = fnt; this._f = fnt; }
    X.textAlign = align; X.textBaseline = 'middle';
    X.lineWidth = font === MONO ? 3 : 4; X.strokeStyle = HALO((this.lit && font === MONO ? .42 : .6) * a); X.strokeText(str, x, y, maxWidth);
    if (this.lit && font === MONO) { X.lineWidth = 4.5; X.strokeStyle = rgba(color, .15 * a); X.strokeText(str, x, y, maxWidth); }   // 投影光暈
    X.fillStyle = rgba(color, a); X.fillText(str, x, y, maxWidth);
  }
  // 描線：先畫一道深色底，再畫彩色細線；座艙內的投影外圍多一圈光暈
  sk(col, a = 0.95, lw = 1.3) {
    const X = this.x;
    X.strokeStyle = HALO((this.lit ? .3 : .45) * a); X.lineWidth = lw + 2; X.stroke();
    if (this.lit) { X.strokeStyle = rgba(col, .16 * a); X.lineWidth = lw + 4; X.stroke(); }
    X.strokeStyle = rgba(col, a); X.lineWidth = lw; X.stroke();
  }

  // g：遊戲狀態（main.js 組好）
  draw(dt, g) {
    this.t += dt;
    this.clear();
    const X = this.x, s = this.s, W = this.w, H = this.h;
    X.setTransform(this.d, 0, 0, this.d, 0, 0);
    X.lineCap = 'round'; X.lineJoin = 'round';
    const boot = g.boot;
    if (boot < 0.8) { this.drawBoot(g); return; }
    const on = clamp((boot - 0.8) / 0.2, 0, 1);
    X.globalAlpha = on;
    const C = g.combat, P = g.player;
    if (!C) return;
    this.C = C;
    if (g.film) { X.globalAlpha = 1; this.caption(H - 70 * s, 1); return; }   // 演戲時只留對白
    this.inCab = !g.tp && !g.scoped; this.called = !!C.callout;
    this.framed = this.inCab && !C.cockpit?.panorama;
    this.panoramic = this.inCab && !this.framed;
    this.lit = this.inCab;
    this.ink = C.cockpit?.look?.hud || COL.cy;
    this.cam.getWorldDirection(this.fwd);
    const northOffset = C.world?.bearingOffset || 0;
    const f = this.fwd, hdg = ((northOffset-Math.atan2(f.x, f.z) / D) % 360 + 360) % 360;

    // ---- 受傷：畫面邊緣紅光
    if (C.damageFx > 0.01) {
      const gr = X.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.35, W / 2, H / 2, Math.max(W, H) * 0.7);
      gr.addColorStop(0, 'rgba(255,40,30,0)'); gr.addColorStop(1, `rgba(255,40,30,${0.35 * C.damageFx})`);
      X.fillStyle = gr; X.fillRect(0, 0, W, H);
    }

    if (C.world.scenicPoints && !C.lockTarget && !C.soft) {
      const guide = C.enc?.wp && this.proj(C.enc.wp,{});
      for (const landmark of C.world.scenicPoints) {
        const p=this.proj(landmark.p,{});
        if (guide?.front && Math.abs(guide.x-p.x)<94 && Math.abs(guide.y-p.y)<42) continue;
        if (p.front && Math.abs(p.x-W/2)<W*.17 && p.y>H*.13 && p.y<H*.52)
          this.text(landmark.name,p.x,p.y-12*s,12,'ink2',.86,'center',600,SANS);
      }
    }
    // ---- 準心位置＝瞄準方向投影
    const aimP = C.def.pilot === '斑鳩' ? {x: W/2, y: H/2} : this.proj(_a.copy(C.eye).addScaledVector(C.aimDir, 400), {});
    const ax = aimP.x, ay = aimP.y;

    // ---- 俯仰梯、飛行路徑標（機體實際往哪移動）
    if (!g.scoped) {
      this.ladder();
      this.fpm(P, ax, ay);
    }

    for (const ally of [C.companion, C.secondaryCompanion]) {
      if (!ally || ally.pos.distanceToSquared(P.pos) >= 180 ** 2) continue;
      const marker = this.proj(_w.copy(ally.pos).add(_c.set(0, ally.mech.height + 2, 0)));
      if (marker.front && marker.x > 26 && marker.x < W - 26 && marker.y > 28 && marker.y < H - 44) {
        const r = 4 * s;
        X.beginPath(); X.moveTo(marker.x, marker.y - r); X.lineTo(marker.x + r, marker.y);
        X.lineTo(marker.x, marker.y + r); X.lineTo(marker.x - r, marker.y); X.closePath();
        this.sk('gr');
        this.text(`友軍 ${ally.name}`, marker.x, marker.y - 11 * s, 12, 'gr', .98, 'center', 700, SANS);
      }
    }

    // ---- 鎖定目標的接近率
    const tgt = C.fireTarget(), LT = C.lockTarget, L = LT && !LT.dead && !LT.gone ? LT : null;
    if (L) {
      const r = L.chest(_c).distanceTo(P.pos);
      if (this.vcT === L) { if (dt > 1e-4) this.vc = damp(this.vc, (this.vcR - r) / dt * 3.6, 5, dt); } else this.vc = 0;
      this.vcT = L; this.vcR = r;
    } else this.vcT = null;

    // ---- 敵機框（細紅角框）／鎖定目標＝目標指示框（琥珀方框＋中點刻線）
    let Lp = null, Lon = false;
    for (const e of C.enemies) {
      if (e.dead || e.gone) continue;
      const c = e.chest(_c), p = this.proj(c, {}), dist = c.distanceTo(P.pos), locked = e === L;
      const onScr = this.inWindow(p, 20);
      if (locked) { Lp = p; Lon = onScr; _L.copy(c); }
      if (g.scoped && e === C.scopeContact?.enemy) continue;
      if (!onScr) { this.edgeArrow(p, e, dist, W, H, locked); continue; }
      const top = this.proj(_w.copy(c).setY(c.y + 9 * e.scale), {});
      const hh = Math.max(12 * s, Math.abs(p.y - top.y)), hw = hh * 0.7, soft = e === tgt;
      const warn = e.warn > 0 || e.lunge > 0;
      const col = warn && Math.sin(this.t * 30) > 0 ? 'rd' : e.stagT > 0 || locked ? 'am' : 'rd';
      let bx = hw, by = hh;
      X.beginPath();
      if (locked) {
        bx = by = Math.max(hw, hh) * 1.1 + 4 * s;
        X.rect(p.x - bx, p.y - by, bx * 2, by * 2);
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { X.moveTo(p.x + dx * bx, p.y + dy * by); X.lineTo(p.x + dx * (bx + 6 * s), p.y + dy * (by + 6 * s)); }
        this.sk(col, 1, 1.5);
      } else {
        const k = Math.min(hw, hh) * 0.35;
        for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
          const x0 = p.x + sx * hw, y0 = p.y + sy * hh;
          X.moveTo(x0 - sx * k, y0); X.lineTo(x0, y0); X.lineTo(x0, y0 - sy * k);
        }
        this.sk(col, soft ? 1 : 0.75, soft ? 1.6 : 1.1);
      }
      // 耐久條＋失衡條
      const bw = Math.max(bx * 2, 50 * s), yb = p.y + by + 6 * s;
      X.fillStyle = HALO(0.45); X.fillRect(p.x - bw / 2 - 1, yb - 1, bw + 2, 2 * s + 2);
      X.fillStyle = rgba('rd', 0.3); X.fillRect(p.x - bw / 2, yb, bw, 2 * s);
      X.fillStyle = rgba(e.stagT > 0 ? 'am' : 'rd', 0.95); X.fillRect(p.x - bw / 2, yb, bw * clamp(e.ap / e.apMax, 0, 1), 2 * s);
      if (e.stagT <= 0 && e.stag > 0) { X.fillStyle = rgba('am', 0.85); X.fillRect(p.x - bw / 2, yb + 4 * s, bw * clamp(e.stag / e.K.stag, 0, 1), 1.5 * s); }
      // 距離、代號；鎖定目標多一行接近率（VC＋＝越來越近）
      // 鎖定目標優先靠左標記，同一路線的其他敵機保留右側標記。
      const left = this.panoramic && locked && p.x - bx > Math.max(95,W*.23);
      const align = left ? 'right' : 'left';
      const tx = left ? p.x-bx-11*s : Math.min(p.x + bx + (locked ? 11 : 5) * s, this.framed ? W * .81 - 66 * s : W), ty = p.y - by + 5 * s;
      const line = Math.max(13,13*s);
      if (e===C.marked || e===C.boss && C.echoActive) this.text(e===C.marked ? `羽標 ${Math.ceil(C.markFor)}s` : '回音干擾・可用羽標',p.x,p.y-by-28*s,13,'cy',1,'center',700,SANS);
      const contact=C.enc?.approachContact===e && !C.enc.convoyChoice && !(C.enc.dispatchers?.length>1);
      this.text(`${Math.round(dist)}m`, tx, ty, locked ? 12 : 11, contact?'am':col, 0.95, align, 700);
      this.text(e.label || (e.kind === 'ace' ? 'ACE' : e.kind === 'heavy' ? 'HVY' : 'GNT'), tx, ty + line, contact?12:10, contact?'am':col, contact?1:.85, align, contact?700:400);
      if (locked) this.text(`VC ${this.vc >= 0 ? '+' : '-'}${pad(Math.abs(this.vc))}`, tx, ty + 2*line, 10, 'am', 0.9, align);
      if (e === C.cq?.target) this.finisher(p, bx, by);
      else if (e.openT > 0 && e.stagT <= 0) this.text('破綻', p.x, p.y - by - 14 * s, 17, 'am', .7 + .3 * Math.sin(this.t * 16), 'center', 800, SANS);
      else if (e.stagT > 0) this.text('STAGGER', p.x, p.y - by - (locked ? 16 : 10) * s, 12, 'am', 0.6 + 0.4 * Math.sin(this.t * 14), 'center', 700);
      if (warn) this.text(e.kind === 'heavy' ? 'MISSILE' : e.lunge > 0 ? 'MELEE' : 'CHARGE', p.x, yb + 16 * s, 12, 'rd', 1, 'center', 700);
      else if (locked && e.hull) this.hull(e, p.x, yb + 8 * s, bw);
      this.timing(e, p, hh);
      // 飛彈鎖定數：框外一圈小菱形
      const nl = C.msl.locks.filter((x) => x === e).length;
      if (nl) {
        X.beginPath();
        for (let i = 0; i < nl; i++) {
          const a = (i / 6) * Math.PI * 2 + this.t * 2, r = Math.max(bx, by) + 12 * s;
          const mx = p.x + Math.cos(a) * r, my = p.y + Math.sin(a) * r, q = 4.5 * s;
          X.moveTo(mx, my - q); X.lineTo(mx + q, my); X.lineTo(mx, my + q); X.lineTo(mx - q, my); X.closePath();
        }
        X.fillStyle = rgba('am', 0.95); X.fill();
        X.strokeStyle = HALO(0.5); X.lineWidth = 1; X.stroke();
      }
    }

    // ---- 敵方飛彈
    X.beginPath();
    let nm = 0;
    for (const M of C.missiles) {
      if (M.own !== 'enemy') continue;
      const p = this.proj(M.pos, {});
      if (!p.front) continue;
      X.moveTo(p.x + 7 * s, p.y); X.arc(p.x, p.y, 7 * s, 0, Math.PI * 2); nm++;
    }
    if (nm) this.sk('rd', 0.95, 1.2);

    // ---- 飛彈鎖定圈（按住右鍵時）
    if (C.msl.locking) {
      const r = Math.tan(0.42) / Math.tan(THREE.MathUtils.degToRad(this.cam.fov / 2)) * H / 2;
      X.setLineDash([6, 8]); X.beginPath(); X.arc(ax, ay, r, 0, Math.PI * 2); this.sk('am', 0.6, 1); X.setLineDash([]);
      this.text(`LOCK ${C.msl.locks.length}/${C.msl.max}`, ax, ay + r + 14 * s, 12, 'am', 1, 'center', 700);
    }

    // ---- 目標指引線：鎖定目標在畫面外時，從準心指過去＋偏離角
    if (L && Lp && !Lon) {
      let dx = Lp.x - ax, dy = Lp.y - ay;
      if (!Lp.front) { dx = -dx; dy = -dy; }
      const a = Math.atan2(dy, dx), ca = Math.cos(a), sa = Math.sin(a);
      X.beginPath(); X.moveTo(ax + ca * 26 * s, ay + sa * 26 * s); X.lineTo(ax + ca * 84 * s, ay + sa * 84 * s); this.sk('am', 0.9, 1.3);
      const ob = Math.acos(clamp(_w.subVectors(_L, this.cam.position).normalize().dot(f), -1, 1)) / D;
      this.text(`${Math.round(ob)}°`, ax + ca * 100 * s, ay + sa * 100 * s, 11, 'am', 0.95, 'center', 700);
    }

    // ---- 準心
    if (g.scoped) this.scopeReticle(ax, ay, C);
    else this.reticle(ax, ay, C);

    if (C.precisionShot) {
      const {age, hits} = C.precisionShot;
      const opacity = clamp((.85-age)/.25, 0, 1);
      for (const [i, hit] of hits.entries()) {
        const p = this.proj(hit.position);
        if (!p.front || p.x<0 || p.y<0 || p.x>W || p.y>H) continue;
        const r = (9 + 8*Math.max(0, 1-age/.18))*s;
        X.beginPath();
        for (const dx of [-1,1]) for (const dy of [-1,1]) {
          X.moveTo(p.x+dx*r,p.y+dy*r);
          X.lineTo(p.x+dx*(r+5*s),p.y+dy*(r+5*s));
        }
        this.sk('am',opacity,2);
        if (i===0) this.text(hit.label+(hits.length>1?'・命中 '+hits.length+' 機':''),p.x,p.y-30*s,17,'am',opacity,'center',700,SANS);
      }
    }

    // ---- 受擊方向
    for (const d of C.dmgDirs) {
      const a = d.ang, r = Math.min(W, H) * 0.2;
      const al = clamp(d.t / 1.2, 0, 1);
      X.strokeStyle = rgba('rd', 0.9 * al); X.lineWidth = (4 + 6 * Math.min(1, d.s)) * s;
      X.beginPath(); X.arc(W / 2, H / 2, r, -Math.PI / 2 - a - 0.3, -Math.PI / 2 - a + 0.3); X.stroke();
    }

    // ---- 上方：第幾關／區域、敵數、分數、時間
    const EN = C.enc, short = this.inCab && H < 620;
    const tY = short && !(C.boss && !C.boss.dead) ? Math.max(36, H * .1) : this.tp(0, 0.5)[1];
    if (this.panoramic) this.sortieStrip(g,tY);
    else {
      if (this.inCab) {
        // 天空、逆光或反射玻璃前也能讀清任務列
        const cx = W / 2, x = Math.min(W * .29, Math.max(186, 210 * s)), y = tY - Math.max(12, 14*s);
        const h = Math.max(38, 42*s);
        const band = X.createLinearGradient(cx-x, 0, cx+x, 0);
        band.addColorStop(0, HALO(.08)); band.addColorStop(.2, HALO(.64));
        band.addColorStop(.8, HALO(.64)); band.addColorStop(1, HALO(.08));
        X.fillStyle = band; X.fillRect(cx-x, y, x*2, h);
        X.fillStyle = rgba('cy',.46); X.fillRect(cx-34*s, y, 68*s, 1);
      }
      this.text(g.label || (EN ? `STAGE ${C.stage}  AREA ${Math.min(EN.sec + 1, EN.N)}/${EN.N}` : `STAGE ${C.stage}/${g.stages}`), W / 2 - 12 * s, tY, 14, 'cy', 1, 'right', 700);
      if (g.ceasefire) this.text('COMMS ONLY', W / 2 + 12 * s, tY, 14, 'dim', 1, 'left', 700);
      else {
        const alive = C.enemies.filter((e) => !e.dead).length + C.events.filter((ev) => ev.spawn).length + (EN && EN.queue ? EN.queue.length : 0);
        this.text(`HOSTILES ${alive}`, W / 2 + 12 * s, tY, 14, alive ? 'rd' : 'dim', 1, 'left', 700);
        const mm = Math.floor(C.stats.time / 60), ss = Math.floor(C.stats.time % 60);
        this.text(`SCORE ${C.stats.score.toLocaleString()}   ${mm}:${String(ss).padStart(2, '0')}`, W / 2, tY + Math.max(17, 17 * s), 11, 'cy', 0.75, 'center');
      }
    }
    // ---- 航向帶：±30°、每 5° 一格、每 10° 標數字（N／E／S／W）；中央框＝目前航向，下方小三角＝機頭
    const hx = W / 2, hy = Math.max(this.tp(0, 0.4)[1], this.inCab ? tY + 46 : 0), hw = this.inCab ? Math.max(108, 150 * s) : 150 * s, kp = hw / 30;
    X.save(); X.beginPath(); X.rect(hx - hw - 2, hy - 30 * s, hw * 2 + 4, 44 * s); X.clip();
    X.beginPath(); X.moveTo(hx - hw, hy); X.lineTo(hx + hw, hy);
    const h0 = Math.ceil((hdg - 30) / 5) * 5;
    for (let d = h0; d <= hdg + 30; d += 5) { const x = hx + (d - hdg) * kp; X.moveTo(x, hy); X.lineTo(x, hy - ((d % 10 + 10) % 10 ? 4 : 7) * s); }
    this.sk('cy', 0.8, 1.1);
    for (let d = Math.ceil((hdg - 30) / 10) * 10; d <= hdg + 30; d += 10) {
      const x = hx + (d - hdg) * kp, v = ((d % 360) + 360) % 360;
      if (Math.abs(x - hx) < (this.inCab ? Math.max(27, 30 * s) : 30 * s) || Math.abs(x - hx) > hw - 12 * s) continue;
      this.text(v % 90 ? pad(v) : 'NESW'[v / 90], x, hy - 15 * s, 10, 'cy', 0.8, 'center', v % 90 ? 400 : 700);
    }
    X.restore(); this._f = null;
    X.beginPath(); X.rect(hx - 22 * s, hy - 24 * s, 44 * s, 17 * s); X.fillStyle = HALO(0.55); X.fill(); this.sk('cy', 0.95, 1.2);
    this.text(pad(hdg % 360), hx, hy - 15.5 * s, 12, 'cy', 1, 'center', 700);
    X.beginPath(); X.moveTo(hx, hy + 2 * s); X.lineTo(hx - 4 * s, hy + 8 * s); X.lineTo(hx + 4 * s, hy + 8 * s); X.closePath(); this.sk('cy', 0.95, 1.2);
    // 航向帶上的方位記號：鎖定目標（琥珀直線）、遭遇戰目標點（青色菱形）；超出範圍就貼在帶子兩端
    const brg = (px, pz) => wrapD(northOffset-Math.atan2(px - this.cam.position.x, pz - this.cam.position.z) / D - hdg);
    if (L) {
      const rb = brg(_L.x, _L.z), x = hx + clamp(rb, -30, 30) * kp;
      X.beginPath(); X.moveTo(x, hy + 3 * s); X.lineTo(x, hy + 12 * s); this.sk('am', Math.abs(rb) > 30 ? 0.55 : 1, 2);
    }
    if (EN && EN.wp) {
      const rb = brg(EN.wp.x, EN.wp.z), x = hx + clamp(rb, -30, 30) * kp, q = 4 * s;
      X.beginPath(); X.moveTo(x, hy + 3 * s); X.lineTo(x + q, hy + 3 * s + q); X.lineTo(x, hy + 3 * s + q * 2); X.lineTo(x - q, hy + 3 * s + q); X.closePath();
      this.sk('cy', Math.abs(rb) > 30 ? 0.55 : 1, 1.3);
    }
    // 連殺升溫放在航向帶右端外側，正中央留給準星與敵人
    if (!g.ceasefire && C.heat?.value > 0) this.heat(C, hx + hw + 12 * s, hy - 4 * s);
    if (EN) this.objective(EN, hy + 25 * s, W, H, g.scoped);

    // ---- 主注意（琥珀、常亮）／主警告（紅、閃）：亮起時下面列出原因
    const R = C.rifle, apR = P.ap / P.apMax, pc = C.parts || {};
    const caut = [], wrn = [];
    if (C.incoming > 0) wrn.push('MSL LAUNCH');
    if (apR < 0.3 && !C.dead) wrn.push('AP LOW');
    if (C.lockAlert > 0.3) caut.push('RDR LOCK');
    if (P.overheat > 0) caut.push('EN OVHT');
    if (R.reload >= 0) caut.push('RIFLE RLD'); else if (R.ammo <= 3) caut.push('AMMO LOW');
    if (apR >= 0.3 && apR < 0.55) caut.push(`AP ${Math.round(apR * 100)}%`);
    for (const k in PN) if (pc[k] !== undefined && pc[k] < 0.3 && !(C.blade?.on && !C.blade.duel && k === 'armR')) { caut.push(`DMG ${PN[k]}`); break; }
    this.master(this.tp(-0.42, 0.4), 'CAUTION', 'am', caut, true);
    this.master(this.tp(0.42, 0.4), 'WARNING', 'rd', wrn, Math.sin(this.t * 10) > -0.2);

    // ---- 左：對地速度帶（km/h）；右：離地高度帶（m）＋升降率
    //   機體後方視角：機體在畫面左半邊，速度帶改放到高度帶右邊，不壓在機體上
    const sd = g.tp ? 1 : -1, [sx0, sy0] = this.tp(g.tp ? 0.58 : -0.4, 0.03), [lx0] = this.tp(0.4, 0.03), th = 78 * s;
    const kmh = (P.speed || 0) * 3.6;
    this.vtape(sx0, sy0, kmh, 1.2 * s, 10, 20, sd, 'cy');
    this.text('GS  KM/H', sx0 + sd * 22 * s, sy0 - th - 11 * s, 10, 'dim', 0.9, 'center');
    const mode = P.flying ? (P.boosting?'空中推進':'定高飛行') : P.boosting ? 'BOOST' : P.hovering ? 'HOVER' : P.grounded === false ? 'AIR' : 'GND';
    this.text(mode, sx0 + sd * 22 * s, sy0 + th + 12 * s, 11, P.boosting || P.hovering ? 'cy' : 'dim', 1, 'center', 700, SANS);
    const agl = Math.max(0, P.pos.y - (g.groundY ?? 0)), vs = P.vel ? P.vel.y : 0;
    this.vtape(lx0, sy0, agl, 3 * s, 5, 10, 1, 'cy');
    const vy = sy0 - clamp(vs, -th / (3 * s), th / (3 * s)) * 3 * s;   // 升降率指標：一秒後的高度
    X.beginPath(); X.moveTo(lx0 - 3 * s, vy); X.lineTo(lx0 - 10 * s, vy - 4 * s); X.lineTo(lx0 - 10 * s, vy + 4 * s); X.closePath(); this.sk('cy', 0.9, 1.1);
    this.text('AGL  M', lx0 + 22 * s, sy0 - th - 11 * s, 10, 'dim', 0.9, 'center');
    this.text(`VS ${vs >= 0 ? '+' : '-'}${Math.abs(vs).toFixed(1)}`, lx0 + 22 * s, sy0 + th + 12 * s, 11, Math.abs(vs) > 1 ? 'cy' : 'dim', 1, 'center', 700);

    // ---- 下方中央：AP（裝甲）、EN（能量）、武器存量
    const cx = W / 2, y0 = H - 98 * s, bw = 360 * s, x0 = cx - bw / 2;
    const deck = this.inCab && W >= 980 && H >= 615;
    const cb = deck ? Math.min(W*.375,536*s) : Math.min(W-16,Math.max(390,560*s)), cw=cb/5, wy=y0+38*s;
    if(this.panoramic && !deck) this.instrumentDeck(cx,y0,bw,cb);   // 桌面版面直接落在儀表台的實體玻璃上
    const apC = apR < 0.3 ? 'rd' : apR < 0.55 ? 'am' : this.panoramic ? this.ink : 'cy', apA = apR < 0.3 ? 0.6 + 0.4 * Math.sin(this.t * 10) : 1;
    this.text('AP', x0, y0 - 9 * s, 11, 'dim', 0.95);
    this.text(String(Math.ceil(P.ap)), x0 + 24 * s, y0 - 10 * s, 18, apC, apA, 'left', 700);
    this.text(`${Math.round(apR * 100)}%`, x0 + bw, y0 - 9 * s, 12, apC, apA, 'right', 700);
    this.bar(x0, y0 + 2 * s, bw, 4 * s, apR, apC, true);
    const enC = P.overheat > 0 ? 'rd' : P.odT > 0 ? 'pk' : 'cy';
    this.text('EN', x0 - 6 * s, y0 + 11 * s, 9, 'dim', 0.95, 'right');
    this.bar(x0, y0 + 10 * s, bw, 2 * s, P.en / 100, enC);
    if (P.overheat > 0) this.text('EN OVERHEAT', cx, y0 + 22 * s, 11, 'rd', 1, 'center', 700);
    else if(P.flying)this.text(P.boosting?'抬頭爬升　低頭俯衝':'Shift 照視線飛　空白鍵上升',cx,y0-9*s,11,'cy',.9,'center',600,SANS);
    const M = C.msl, SH = C.shield, CN = C.cannon, OD = C.od;
    const chip = (i, label, val, v, col, hot) => {   // 五格武器：比血條寬一點，字才不會擠在一起
      const x = cx - cb / 2 + i * cw + 4 * s, w = cw - 8 * s;
      if (deck && i > 0) {
        X.fillStyle = rgba('dim',.32);
        X.fillRect(x-4*s,wy-7*s,1,33*s);
      }
      this.text(label, x + w / 2, wy, 13, this.panoramic ? 'ink2' : deck ? 'dim' : hot ? col : 'dim', 0.95, 'center', 400, MONO, w);
      this.text(val, x + w / 2, wy + this.fontSize(13) + 3, 13, col, hot ? 1 : 0.75, 'center', 700, MONO, w);
      this.bar(x, Math.min(H-4, wy + this.fontSize(13) * 1.6 + 5), w, 2 * s, v, col);
    };
    const BO = C.blade?.on, SD = C.blade?.duel, off = SD ? '—' : 'LOST', oc = SD ? 'dim' : 'rd';   // SD＝拔刀單挑：手還在，只是不用槍
    if (BO) { chip(0, '光劍', '左鍵', 1, 'cy', true); chip(1, 'MSL', off, 0, oc, false); }
    else chip(0, C.def.pilot === '斑鳩' ? '平射炮' : C.weapons.rifle.mobile ? '掠翼' : 'RIFLE', R.reload >= 0 ? 'RELOAD' : `${R.ammo}/${R.mag}`, R.reload >= 0 ? R.reload : R.ammo / R.mag, R.reload >= 0 || R.ammo <= 3 ? 'am' : 'cy', true);
    if (BO) ; else if (C.def.pilot === '斑鳩') chip(1, '精準炮', M.cd >= 1 ? '就緒' : ((1-M.cd)*M.cooldownSeconds).toFixed(1)+'s', M.cd, M.cd >= 1 ? 'cy' : 'am', true);
    else chip(1, C.weapons.rifle.mobile ? '羽標' : 'MSL', M.cd >= 1 ? 'READY' : `${Math.ceil((1 - M.cd) * M.cooldownSeconds)}s`, M.cd, M.cd >= 1 ? 'gr' : 'dim', M.cd >= 1);
    const shieldReady = SH.cooldown <= 0 && !SH.active;
    const shieldText = SH.active ? `ON ${Math.ceil(SH.level * 100)}%` : shieldReady ? 'READY' : `${Math.ceil(SH.cooldown)}s`;
    if (SD) chip(2, 'SHIELD F', off, 0, oc, false);
    else chip(2, 'SHIELD F', shieldText, SH.level, SH.active ? (SH.level < 0.3 ? 'am' : 'cy') : shieldReady ? 'gr' : 'dim', shieldReady || SH.active);
    if (BO) { chip(3, 'CANNON', off, 0, oc, false); if (SD) chip(4, 'OD E', off, 0, oc, false); else chip(4, '一閃 E', OD.gauge >= 1 ? 'READY' : `${Math.floor(OD.gauge * 100)}%`, OD.gauge, 'cy', OD.gauge >= 1); }
    else chip(3, C.def.pilot === '斑鳩' ? '貫穿 E' : C.weapons.rifle.mobile ? '羽陣 E' : 'CANNON E', C.penetratorArmed ? '已裝填' : CN.phase ? (CN.phase === 'charge' ? 'CHARGE' : 'FIRE') : CN.cd >= 1 ? 'READY' : `${Math.ceil((1 - CN.cd) * C.weapons.cannon.cd)}s`, CN.phase ? 1 : CN.cd, CN.phase || CN.cd >= 1 ? 'cy' : 'dim', CN.cd >= 1 || !!CN.phase);
    if (!BO) chip(4, 'OD E', OD.active ? 'ACTIVE' : OD.gauge >= 1 ? 'READY' : `${Math.floor(OD.gauge * 100)}%`, OD.gauge, 'pk', OD.gauge >= 1 || OD.active);

    // ---- 頭目：畫面最上方名字＋血條
    const BS = C.boss;
    if (BS && !BS.dead) {
      const by = this.tp(0, 0.5)[1] - 34 * s, bw = 360 * s, r = Math.max(0, BS.ap / BS.apMax);
      const bossLabel=BS.shieldEscort && !BS.shieldEscort.dead ? BS.bossName+'・護盾連結中' : BS.bossName;
      const phased = C.duel?.eligible(BS), act = phased ? C.duel.name(BS) : '';
      this.text((bossLabel || 'ACE') + (act ? '　' + act : ''), W / 2, by - 8 * s, 15, BS.act >= 2 ? 'rd' : 'am', 1, 'center', 700, SANS);
      this.bar(W / 2 - bw / 2, by, bw, 5 * s, r, BS.shiftT > 0 ? 'dim' : r < 0.3 ? 'rd' : 'am', !phased);
      if (phased) { X.fillStyle = this.ink ? rgba('ink2', .95) : '#fff'; for (let i = 0; i < 2; i++) X.fillRect(W / 2 - bw / 2 + bw * C.duel.cut(BS, i) - 1, by - 3 * s, 2, 11 * s); }
    }
    // ---- 無線電對白（下方、AP 列上面）
    this.caption(H - 150 * s, on);
    // ---- 警報
    const ay0 = this.tp(0, 0.27)[1];
    const slam = C.duel?.slam?.slam;
    if (slam) this.slamAlert(DUEL.slam.T - slam.t, W, H, ay0);
    else if (C.incoming > 0) {
      const a = 0.55 + 0.45 * Math.sin(this.t * 22);
      this.text('▲ MISSILE ALERT ▲', W / 2, ay0, 18, 'rd', a, 'center', 700);
      this.text('點 SHIFT 閃避', W / 2, ay0 + 20 * s, 15, 'rd', 0.9, 'center', 700, SANS);
    } else if (C.lockAlert > 0.3) this.text('LOCKED ON', W / 2, ay0, 15, 'rd', 0.5 + 0.5 * Math.sin(this.t * 14), 'center', 700);
    if (apR < 0.3 && !C.dead) this.text('DANGER  AP LOW', W / 2, y0 - 30 * s, 14, 'rd', 0.5 + 0.5 * Math.sin(this.t * 9), 'center', 700);

    // ---- 小提示（準心右下外側）：連續擊毀只留最新一則
    const kills = C.notes.filter((n) => n.text.startsWith('DESTROYED')), last = kills[kills.length - 1];
    C.notes.filter((n) => n === last || !kills.includes(n)).forEach((n, i) => this.text(n.text, ax + (g.scoped ? 110 : 96) * s, ay + (58 + i * 18) * s, 13, n.color, clamp(n.t / 0.4, 0, 1) * .9, 'left', 700, SANS));

    // ---- 近身戰大字：處決、極限閃避、精準格擋
    if (C.callout && !g.scoped) {
      const B = C.callout, age = B.T - B.t, a = clamp(age / .06, 0, 1) * clamp(B.t / .35, 0, 1), y = H * (this.inCab ? .66 : .22), pop = 1 + .5 * Math.max(0, 1 - age / .12);
      const w = 190 * s * clamp(age / .16, 0, 1);
      X.fillStyle = rgba(B.color, .75 * a); X.fillRect(W / 2 - w, y + 20 * s, w * 2, 2);
      this.text(B.text, W / 2, y, 34 * pop, B.color, a, 'center', 800, SANS);
      if (B.sub) this.text(B.sub, W / 2, y + 36 * s, 15, this.ink, a * .95, 'center', 600, SANS);
    }
    // ---- 橫幅
    if (C.banner && !g.scoped && EN?.cur?.advance && C.def.route?.district) {
      if (!C.incoming && C.lockAlert<=.3) this.districtBanner(C.banner,W,H);
    } else if (C.banner && !g.scoped) {
      const B = C.banner, age = B.T - B.t;
      const a = clamp(age / 0.25, 0, 1) * clamp(B.t / 0.5, 0, 1);
      const y = H * .36, span = this.framed ? W * .58 : W - 32, m = /^STAGE (\d+)\s*(.+)$/.exec(B.text), name = m ? m[2] : B.text, zh = /[^\x00-\x7f]/.test(name);
      const shade = X.createLinearGradient(W / 2 - 360 * s, 0, W / 2 + 360 * s, 0); shade.addColorStop(0, HALO(0)); shade.addColorStop(.5, HALO(.66 * a)); shade.addColorStop(1, HALO(0));
      X.fillStyle = shade; X.fillRect(W / 2 - 360 * s, y - 38 * s, 720 * s, 92 * s);
      if (m) this.text(`第${han(+m[1])}關`, W / 2, y - 42 * s, 19, 'ink2', a, 'center', 700, signFamily('brush', `第${han(+m[1])}關`));
      this.text(name, W / 2, y, this.framed ? 38 : 48, 'ink2', a, 'center', zh ? 900 : 700, zh ? signFamily('brush', name) : DISPLAY, span);
      if (B.sub) this.text(B.sub, W / 2, y + Math.max(48 * s, 44), 16, 'ink2', a, 'center', 600, SANS, span);
    }
    X.globalAlpha = 1;
  }

  // 連殺升溫：四格火力，下面一條是冷卻倒數
  heat(C, x, y) {
    const X = this.x, s = this.s, T = C.heat, w = 15 * s, lv = T.level, full = lv >= 4, col = full ? 'rd' : 'am';
    this.text(full ? '火力全開' : lv ? `連殺火力 ${lv}` : '連殺火力', x, y, 14, col, full ? .8 + .2 * Math.sin(this.t * 9) : 1, 'left', 800, SANS);
    for (let i = 0; i < 4; i++) {
      X.fillStyle = HALO(.4); X.fillRect(x + i * (w + 3 * s) - 1, y + 10 * s - 1, w + 2, 5 * s + 2);
      X.fillStyle = rgba(col, .22); X.fillRect(x + i * (w + 3 * s), y + 10 * s, w, 5 * s);
      X.fillStyle = rgba(col, 1); X.fillRect(x + i * (w + 3 * s), y + 10 * s, w * clamp(T.value - i, 0, 1), 5 * s);
    }
    X.fillStyle = rgba('ink2', .8); X.fillRect(x, y + 17.5 * s, (w * 4 + 9 * s) * clamp(T.left / T.span, 0, 1), 1.5 * s);
  }
  // 鎖定目標的部位：準心壓著的那個顯示名稱與剩餘耐久，已經打壞的列在下面
  hull(e, x, y, bw) {
    const X = this.x, s = this.s, f = this.C?.wreck?.focus, H = e.hull;
    if (f?.e === e) {
      const w = Math.max(54 * s, bw * .7);
      this.text(PARTS[f.key].name, x, y + 9 * s, 14, 'cy', 1, 'center', 800, SANS);
      this.bar(x - w / 2, y + 18 * s, w, 3 * s, H[f.key].hp, 'cy'); y += 20 * s;
    }
    const lost = ['head', 'arm', 'legs', 'back'].filter((k) => H[k].broken).map((k) => PARTS[k].short + '損壞');
    if (lost.length) this.text(lost.join('・'), x, y + 9 * s, 12, 'dim', .95, 'center', 700, SANS);
  }
  // 頭目跳躍重擊：準星外一圈往內縮，縮到底就是落地
  slamAlert(left, W, H, y) {
    const X = this.x, s = this.s, now = left < .32, r = 34 * s;
    this.text('▼ 跳躍重擊 ▼', W / 2, y, 19, 'rd', .65 + .35 * Math.sin(this.t * 24), 'center', 800, SANS);
    this.text('點 SHIFT 閃開', W / 2, y + Math.max(20, 23 * s), 15, now ? 'cy' : 'rd', 1, 'center', 700, SANS);
    X.beginPath(); X.arc(W / 2, H / 2, r, 0, Math.PI * 2); this.sk(now ? 'cy' : 'rd', .8, 1.5);
    X.beginPath(); X.arc(W / 2, H / 2, r * (1 + 2.6 * clamp(left, 0, 1.4)), 0, Math.PI * 2); this.sk(now ? 'cy' : 'rd', 1, now ? 4 : 2.6);
  }
  // 可以處決的敵機：四角收緊的框＋按鍵
  finisher(p, bx, by) {
    const X = this.x, s = this.s, beat = .5 + .5 * Math.sin(this.t * 11), r = Math.max(bx, by) + (10 + 7 * beat) * s, c = 13 * s;
    X.beginPath();
    for (const [sx, sy] of [[0, -1], [1, 0], [0, 1], [-1, 0]]) {
      const x = p.x + sx * r, y = p.y + sy * r;
      X.moveTo(x - (sy ? c : -sx * c), y - (sx ? c : -sy * c)); X.lineTo(x, y); X.lineTo(x + (sy ? c : sx * c), y + (sx ? c : sy * c));
    }
    this.sk('am', .7 + .3 * beat, 2.6);
    const y = Math.max(p.y - by - 26 * s, this.h * (this.inCab ? .27 : this.called ? .32 : .16)), k = 13 * s, x = p.x - 32 * s;
    X.fillStyle = rgba('am', .92); X.fillRect(x - k, y - k, k * 2, k * 2);
    X.font = `800 ${Math.round(18 * s * 1.1)}px ${SANS}`; this._f = null; X.textAlign = 'center'; X.textBaseline = 'middle';
    X.fillStyle = '#10151b'; X.fillText('F', x, y + 1);
    this.text('處決', p.x + 14 * s, y, 20, 'am', 1, 'center', 800, SANS);
  }
  // 出手時機：外圈往內縮，縮到變成青色那一刻閃避或開防護罩
  timing(e, p, hh) {
    if (e.vehicle || e.stagT > 0) return;
    const left = e.lunge > .45 ? e.lunge - .45 : e.charge > 0 && e.kind !== 'grunt' ? e.charge : 0;
    if (!left || left > .8) return;
    const X = this.x, r0 = Math.max(26 * this.s, hh * .55), now = left < .3;
    X.beginPath(); X.arc(p.x, p.y, r0, 0, Math.PI * 2); this.sk(now ? 'cy' : 'rd', .8, 1.4);
    X.beginPath(); X.arc(p.x, p.y, r0 * (1 + 2.2 * left / .6), 0, Math.PI * 2); this.sk(now ? 'cy' : 'rd', 1, now ? 4 : 2.4);
  }

  // 俯仰梯（貼著真實地平線畫，機身側傾時跟著斜）：每 10° 一條，上方實線、下方虛線，兩端小勾指向地平線
  // 全景座艙的航電投影。只佔頂端一條窄帶，用亮段標出實際推進的區域。
  sortieStrip(g, y) {
    const x=this.x, s=this.s, W=this.w, c=W/2, C=g.combat, e=C.enc;
    const a=Math.min(W*.27,Math.max(164,215*s)), t=y-Math.max(13,16*s), b=y+Math.max(23,26*s);
    const ink=this.ink, k=Math.min(16,a*.08);
    x.beginPath();x.moveTo(c-a,t);x.lineTo(c+a,t);x.lineTo(c+a-k,b);x.lineTo(c-a+k,b);x.closePath();
    x.fillStyle=HALO(.3);x.fill();
    const n=e?.N||g.stages||1, current=e?Math.min(e.sec+1,n):C.stage;
    const rail=(a-k-8)*2/Math.max(n,1);
    for(let i=0;i<n;i++){
      x.fillStyle=rgba(ink,i < current ? .95 : .25);
      x.fillRect(c-a+k+8+i*rail,t,Math.max(1,rail-3),i===current-1?3:1.5);
    }
    const alive=C.enemies.filter(o=>!o.dead).length+C.events.filter(ev=>ev.spawn).length+(e?.queue?.length||0);
    const id=g.label||(e?'STG '+pad(C.stage,2)+'   '+pad(current,2)+' / '+pad(n,2):'STAGE '+C.stage+' / '+n);
    this.text(id,c-10*s,y,14,ink,1,'right',700,MONO,a-k-10);
    this.text(g.ceasefire?'COMMS ONLY':'HOSTILES  '+pad(alive,2),c+10*s,y,14,alive&&!g.ceasefire?'rd':ink,1,'left',700,MONO,a-k-10);
    if(!g.ceasefire) this.text('SCORE '+C.stats.score.toLocaleString()+'     '+pad(Math.floor(C.stats.time/60),2)+':'+pad(Math.floor(C.stats.time%60),2),c,y+Math.max(14,16*s),11,'ink2',.86,'center',500);
  }

  // 下方兩翼的切角跟隨實際顯示寬度，不把玻璃底色鋪到手或觸控鍵下方。
  instrumentDeck(cx,y,bw,cb) {
    const x=this.x, s=this.s, a=bw/2+30*s, b=cb/2+9*s, t=y-22*s, h=this.h-6*s;
    x.beginPath();x.moveTo(cx-a,t);x.lineTo(cx+a,t);
    x.lineTo(cx+a+17*s,y+17*s); x.lineTo(cx+b,y+27*s); x.lineTo(cx+b-18*s,h);
    x.lineTo(cx-b+18*s,h); x.lineTo(cx-b,y+27*s); x.lineTo(cx-a-17*s,y+17*s);
    x.closePath();x.fillStyle=HALO(.72);x.fill();
    x.lineWidth=1;x.strokeStyle=rgba(this.ink,.48);x.stroke();
    for(const side of [-1,1]){
      x.beginPath();x.moveTo(cx+side*(a-33*s),t);x.lineTo(cx+side*a,t);x.lineTo(cx+side*(a+7*s),t+16*s);
      x.lineWidth=2;x.strokeStyle=rgba(this.ink,.9);x.stroke();
    }
  }

  ladder() {
    const X = this.x, s = this.s, f = this.fwd, c = this.cam.position;
    const hz = Math.hypot(f.x, f.z);
    if (hz < 0.05) return;
    const hx = f.x / hz, hzz = f.z / hz, rx = -hzz, rz = hx, pit = Math.asin(clamp(f.y, -1, 1));
    const [l, t] = this.tp(-0.3, 0.3), [r, b] = this.tp(0.3, -0.3);
    X.save(); X.beginPath(); X.rect(l, t, r - l, b - t); X.clip();
    const p = {}, q = {};
    for (let e = -30; e <= 30; e += 10) {
      const er = e * D;
      if (Math.abs(er - pit) > 0.42) continue;
      const ce = Math.cos(er) * 100, se = Math.sin(er) * 100;
      this.proj(_a.set(c.x + hx * ce, c.y + se, c.z + hzz * ce), p);
      this.proj(_a.set(c.x + hx * ce + rx * 5, c.y + se, c.z + hzz * ce + rz * 5), q);
      if (!p.front) continue;
      let ux = q.x - p.x, uy = q.y - p.y;
      const ul = Math.hypot(ux, uy) || 1; ux /= ul; uy /= ul;
      const nx = -uy, ny = ux, g0 = (e ? 40 : 48) * s, g1 = (e ? 86 : 150) * s, tip = 6 * s * (e > 0 ? 1 : -1);
      X.beginPath();
      for (const k of [-1, 1]) {
        const x1 = p.x + ux * g1 * k, y1 = p.y + uy * g1 * k;
        X.moveTo(p.x + ux * g0 * k, p.y + uy * g0 * k); X.lineTo(x1, y1);
        if (e) X.lineTo(x1 + nx * tip, y1 + ny * tip);
      }
      X.setLineDash(e < 0 ? [7 * s, 5 * s] : []);
      this.sk('cy', e ? 0.5 : 0.6, 1.1);
      if (e) for (const k of [-1, 1]) this.text(String(Math.abs(e)), p.x + ux * (g1 + 12 * s) * k, p.y + uy * (g1 + 12 * s) * k, 10, 'cy', 0.6, 'center');
    }
    X.setLineDash([]);
    X.restore(); this._f = null;
  }
  // 飛行路徑標：小圓＋兩翼＋尾翼，靠近準心時變淡
  fpm(P, ax, ay) {
    const v = P.vel;
    if (!v || v.lengthSq() < 6.25) return;
    const X = this.x, s = this.s, W = this.w, H = this.h;
    const p = this.proj(_a.copy(this.cam.position).addScaledVector(_o.copy(v).normalize(), 200), {});
    if (!p.front || p.x < 40 || p.x > W - 40 || p.y < 40 || p.y > H - 40) return;
    const a = clamp((Math.hypot(p.x - ax, p.y - ay) - 12 * s) / (24 * s), 0.3, 1) * 0.9, r = 5.5 * s;
    X.beginPath(); X.arc(p.x, p.y, r, 0, Math.PI * 2);
    X.moveTo(p.x - r, p.y); X.lineTo(p.x - r - 8 * s, p.y); X.moveTo(p.x + r, p.y); X.lineTo(p.x + r + 8 * s, p.y);
    X.moveTo(p.x, p.y - r); X.lineTo(p.x, p.y - r - 5 * s);
    this.sk('cy', a, 1.3);
  }
  // 直式刻度帶（速度／高度）：dir＝刻度往哪邊長（−1 左、1 右）；指針框顯示目前值
  vtape(x, y, v, k, step, lab, dir, col) {
    const X = this.x, s = this.s, hh = 78 * s, r = hh / k;
    X.save(); X.beginPath(); X.rect(x - 70 * s, y - hh - 2, 140 * s, hh * 2 + 4); X.clip();
    X.beginPath(); X.moveTo(x, y - hh); X.lineTo(x, y + hh);
    for (let t = Math.max(0, Math.ceil((v - r) / step) * step); t <= v + r; t += step) {
      const yy = y - (t - v) * k;
      X.moveTo(x, yy); X.lineTo(x + dir * (t % lab ? 4 : 8) * s, yy);
    }
    this.sk('cy', 0.75, 1.1);
    for (let t = Math.max(0, Math.ceil((v - r) / lab) * lab); t <= v + r; t += lab) {
      const yy = y - (t - v) * k;
      if (Math.abs(yy - y) < 13 * s) continue;
      this.text(String(t), x + dir * 12 * s, yy, 10, 'cy', 0.75, dir < 0 ? 'right' : 'left');
    }
    X.restore(); this._f = null;
    const bw = 42 * s, bh = 17 * s, bx = x + dir * 6 * s;
    X.beginPath(); X.moveTo(x + dir * 1.5 * s, y); X.lineTo(bx, y - bh / 2); X.lineTo(bx + dir * bw, y - bh / 2); X.lineTo(bx + dir * bw, y + bh / 2); X.lineTo(bx, y + bh / 2); X.closePath();
    X.fillStyle = HALO(0.6); X.fill(); this.sk(col, 0.95, 1.2);
    this.text(pad(v), bx + dir * bw / 2, y + 0.5, 13, col, 1, 'center', 700);
  }
  // 主注意／主警告框：沒事就不顯示；lit＝實心亮框（深色字），否則空心框
  master([x, y], name, col, list, lit) {
    if (!list.length) return;
    const X = this.x, s = this.s, w = 70 * s, h = 16 * s;
    X.beginPath(); X.rect(x - w / 2, y - h / 2, w, h);
    if (lit) { X.fillStyle = rgba(col, 0.9); X.fill(); X.strokeStyle = HALO(0.5); X.lineWidth = 1; X.stroke(); this.text(name, x, y + 0.5, 11, 'ink', 1, 'center', 700); }
    else { X.fillStyle = HALO(0.5); X.fill(); this.sk(col, 0.95, 1.3); this.text(name, x, y + 0.5, 11, col, 1, 'center', 700); }
    list.slice(0, 3).forEach((t, i) => this.text(t, x, y + h / 2 + (9 + i * 12) * s, 10, col, 0.95, 'center'));
  }

  scopeReticle(x, y, C) {
    const X = this.x, s = this.s, contact = C.scopeContact;
    const col = contact?.part ? 'am' : 'cy';
    X.beginPath();
    for (const sign of [-1, 1]) {
      X.moveTo(x + sign * 4*s, y); X.lineTo(x + sign * 87*s, y);
      X.moveTo(x, y + sign * 4*s); X.lineTo(x, y + sign * 38*s);
      for (let i = 1; i <= 4; i++) {
        const tick = x + sign * i * 18*s, h = (i % 2 ? 2.5 : 5)*s;
        X.moveTo(tick, y-h); X.lineTo(tick, y+h);
      }
    }
    this.sk(col, .9, 1);
    if (C.msl.cd < 1) this.text('復位中', x, y-52*s, 12, 'am', 1, 'center', 700, SANS);
    this.text('6×', x-88*s, y+17*s, 12, 'cy', .95, 'left', 700);
    if (!contact) return;
    this.text(Math.round(contact.distance)+' m', x+88*s, y+17*s, 12, 'cy', .95, 'right', 700);
    for (const part of contact.parts) {
      const p = this.proj(part.position);
      if (!p.front) continue;
      const active = contact.part === part;
      const r = (active ? 6 : 4)*s;
      X.beginPath(); X.moveTo(p.x, p.y-r); X.lineTo(p.x+r, p.y);
      X.lineTo(p.x, p.y+r); X.lineTo(p.x-r, p.y); X.closePath();
      this.sk(part.disabled ? 'dim' : 'am', active ? 1 : .65, 1);
      if (active) this.text(part.name + (part.disabled ? '・已失效' : ''), x, y+54*s, 14, 'am', 1, 'center', 700, SANS);
    }
  }

  // 準心：細圓＋四根刻線＋中心點（有目標可打時變琥珀色）；右弧＝彈匣（一格一發）、左弧＝飛彈冷卻
  reticle(x, y, C) {
    const X = this.x, s = this.s, tgt = C.fireTarget(), col = tgt ? 'am' : 'cy', r = 15 * s;
    X.beginPath(); X.arc(x, y, r, 0, Math.PI * 2);
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { X.moveTo(x + dx * (r + 2 * s), y + dy * (r + 2 * s)); X.lineTo(x + dx * (r + 8 * s), y + dy * (r + 8 * s)); }
    this.sk(col, 0.95, tgt ? 1.6 : 1.3);
    X.beginPath(); X.arc(x, y, 1.8 * s, 0, Math.PI * 2); X.fillStyle = rgba(col, 1); X.fill();
    const R = C.rifle, rr = 30 * s, rl = R.reload >= 0, ammoR = rl ? R.reload : R.ammo / R.mag, rc = rl ? 'am' : 'cy';
    X.lineCap = 'butt'; X.lineWidth = 2.6 * s;
    if (!rl) X.setLineDash([Math.max(1, 1.4 * rr / R.mag - 1.5), 1.5]);
    X.strokeStyle = rgba(rc, 0.2); X.beginPath(); X.arc(x, y, rr, -0.7, 0.7); X.stroke();
    X.strokeStyle = rgba(rc, 0.9); X.beginPath(); X.arc(x, y, rr, 0.7 - 1.4 * ammoR, 0.7); X.stroke();
    X.setLineDash([]);
    X.strokeStyle = rgba('cy', 0.2); X.beginPath(); X.arc(x, y, rr, Math.PI - 0.7, Math.PI + 0.7); X.stroke();
    X.strokeStyle = rgba(C.msl.cd >= 1 ? 'gr' : 'dim', 0.9); X.beginPath(); X.arc(x, y, rr, Math.PI + 0.7 - 1.4 * C.msl.cd, Math.PI + 0.7); X.stroke();
    X.lineCap = 'round';
    // 蓄能時四瓣一起向準星靠攏。釋放時沿原方向退出，中心留給目標。
    const cn = C.cannon;
    if (cn?.phase === 'charge' || (cn?.phase === 'fire' && cn.t < .24)) {
      const charge = cn.phase === 'charge';
      const u = charge ? clamp(cn.t / C.weapons.cannon.charge, 0, 1) : cn.t / .24;
      const radius = (37 + (charge ? 33*(1-u)**2 : 36*u)) * s;
      const length = charge ? .10 + .39*u : .49 - .28*u;
      X.beginPath();
      for (let i=0; i<4; i++) {
        const a = (i+.5)*Math.PI/2 + (charge ? -.62*(1-u) : .19*u);
        X.moveTo(x + radius*Math.cos(a-length), y + radius*Math.sin(a-length));
        X.arc(x,y,radius,a-length,a+length);
      }
      this.sk(charge ? 'cy' : 'ink2', charge ? .55 + .43*u : 1-u, (charge ? 1.5+1.5*u : 3)*s);
    }
    // 命中記號
    if (C.hitMark > 0) {
      const k = C.hitMark, finish = C.killMark > .5;
      const a = (9 + (1 - k) * (finish ? 17 : 6)) * s, b = a + (finish ? 14 : 9) * s;
      X.beginPath();
      for (const [dx, dy] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) { X.moveTo(x + dx * a, y + dy * a); X.lineTo(x + dx * b, y + dy * b); }
      this.sk(finish ? 'rd' : '255,255,255', k, (finish ? 3.5 : 2.2) * s);
    }
    if (C.critMark > 0) this.text('CRITICAL', x, y - 46 * s, 16, 'am', C.critMark, 'center', 700);
  }

  // 橫條：深色底框＋底色＋填色（ticks＝四分刻度）
  bar(x, y, w, h, v, col, ticks = false) {
    const X = this.x;
    X.fillStyle = HALO(0.4); X.fillRect(x - 1, y - 1, w + 2, h + 2);
    X.fillStyle = rgba(col, 0.2); X.fillRect(x, y, w, h);
    X.fillStyle = rgba(col, 0.95); X.fillRect(x, y, w * clamp(v, 0, 1), h);
    if (ticks) { X.fillStyle = HALO(0.7); for (let i = 1; i < 4; i++) X.fillRect(x + w * i / 4 - 0.75, y, 1.5, h); }
  }

  // 透過實體艙框看不到的物件，改在玻璃內側提示方向。
  inWindow(p, margin) {
    const mx = this.framed ? this.w * .19 : margin;
    return p.front && p.x > mx && p.x < this.w - mx && p.y > margin && p.y < this.h - (this.framed ? this.h * .18 : margin);
  }
  edgeRadius(a, W, H, m) {
    const mx = this.framed ? .19 * W + m * .3 : m;
    const my = this.framed && Math.sin(a) > 0 ? .18 * H + m * .3 : m;
    return Math.min((W / 2 - mx) / Math.abs(Math.cos(a) || 1e-3), (H / 2 - my) / Math.abs(Math.sin(a) || 1e-3));
  }

  edgeArrow(p, e, dist, W, H, locked = false) {
    const X = this.x, s = this.s;
    let dx = p.x - W / 2, dy = p.y - H / 2;
    if (!p.front) { dx = -dx; dy = -dy; if (Math.abs(dx) < 1 && Math.abs(dy) < 1) dy = 1; }
    const a = Math.atan2(dy, dx);
    const m = 60 * s;
    const k = this.edgeRadius(a, W, H, m);
    const x = W / 2 + Math.cos(a) * k, y = H / 2 + Math.sin(a) * k;
    const warn = e.warn > 0 || e.lunge > 0;
    X.save(); X.translate(x, y); X.rotate(a);
    const k2 = (locked ? 1.5 : 1) * s;
    X.beginPath(); X.moveTo(12 * k2, 0); X.lineTo(-6 * k2, -7 * k2); X.lineTo(-3 * k2, 0); X.lineTo(-6 * k2, 7 * k2); X.closePath();
    X.fillStyle = rgba(locked ? 'am' : 'rd', warn ? 0.6 + 0.4 * Math.sin(this.t * 25) : 0.85); X.fill();
    X.strokeStyle = HALO(0.5); X.lineWidth = 1; X.stroke();
    X.restore(); this._f = null;
    this.text(locked ? `LOCK ${Math.round(dist)}m` : `${Math.round(dist)}`, x - Math.cos(a) * 26 * s, y - Math.sin(a) * 26 * s, locked ? 11 : 10, locked ? 'am' : 'rd', 0.95, 'center', 700);
  }

  districtBanner(B,W,H) {
    const X=this.x, a=clamp((B.T-B.t)/.19,0,1)*clamp(B.t/.38,0,1);
    const ink=B.color==='cy'?this.ink:B.color;
    const center=W/2, width=Math.min(W-32,Math.max(420,520*this.s));
    const size=this.fontSize(15), offset=this.fontSize(22);
    if(H<480) {
      // Leave room for the compass and waypoint above and the reticle below.
      const y=H*.365;
      X.fillStyle=HALO(.89*a); X.fillRect(center-width/2,y-size/2-5,width,size+10);
      this.text(B.sub||B.text,center,y,15,ink,a,'center',700,SANS,width-16);
      return;
    }
    X.font=this._f=`600 ${size}px ${SANS}`;
    const measure=X.measureText(B.sub||'').width, span=width-32;
    // Balance the two lines instead of leaving a lone final character and punctuation.
    const limit=measure<=span*1.08 ? Math.ceil(span*1.08) : Math.min(span,Math.ceil(measure/2+size*1.5));
    const sub=layoutText(X,this.layouts,'region',B.sub||'',limit);
    const height=offset+14+(B.sub?sub.lines.length*(size+4):0);
    const top=Math.min(this.C?.enc?.front ? H*.37 : H*.30,H*.46-height);
    X.fillStyle=HALO(.89*a); X.fillRect(center-width/2,top,width,height);
    X.fillStyle=rgba(ink,a); X.fillRect(center-width/2,top,3,height);
    this.text(B.text,center,top+offset/2+6,22,ink,a,'center',900,signFamily('brush',B.text),width-20);
    if(B.sub)sub.lines.forEach((line,i)=>this.text(line,center,top+offset+10+size/2+i*(size+4),15,'ink2',a,'center',600,SANS,span));
  }

  // 遭遇戰：前進距離、目標點（菱形／畫面外箭頭）、伏兵警示（紅色 !）
  objective(EN, y, W, H, scoped) {
    const X = this.x, s = this.s;
    const lead = EN.front || (EN.gunner?.on ? EN.gunner : EN.blaze?.live ? EN.blaze : EN.hound?.live ? EN.hound : null), front = lead?.objective;
    if (front) {
      this.text(front.title, W / 2, y, 19, 'cy', 1, 'center', 700, SANS, W - 32);
      const hintSize = this.fontSize(14);
      X.font = `700 ${hintSize}px ${SANS}`;
      this._f = X.font;
      const hint = layoutText(X, this.layouts, 'frontHint', front.hint, Math.min(820, W - 32));
      hint.lines.forEach((line, i) => this.text(line, W / 2, y + this.fontSize(19) + 4 + i * (hintSize + 4), 14, 'ink2', .96, 'center', 700, SANS));
      this.gauges(lead.gauges, W / 2, y + this.fontSize(19) + 12 + hint.lines.length * (hintSize + 4), scoped);
      this.streetChart(lead.chart, W, H, scoped);
      for (const { name, position, col = 'cy', on = false } of scoped ? [] : lead.waypoints) {
        const p = this.proj(position, {});
        if (!this.inWindow(p, 30) || p.y > H - 35) this.edgeMark(p, col, name, W, H);
        else {
          const r = (on ? 11 : 7) * s;
          X.beginPath();X.moveTo(p.x,p.y-r);X.lineTo(p.x+r,p.y);X.lineTo(p.x,p.y+r);X.lineTo(p.x-r,p.y);X.closePath();this.sk(col);
          this.text(name,p.x,p.y+(on?22:17)*s,on?20:15,col,1,'center',700,SANS);
        }
      }
    }
    // 要打爛的大樓：琥珀色框＋名字（還立著的才畫）
    for (const t of EN.tg || []) {
      if (t.b.st !== 0) continue;
      const p = this.proj(_o.set(t.b.cx, t.b.box.missionTarget ? t.b.gy+3 : Math.min(t.b.box.top, t.b.gy + 60), t.b.cz), {});
      if (!this.inWindow(p, 30)) { this.edgeMark(p, 'am', t.name || '目標', W, H, 0.85); continue; }
      const r = 14 * s;
      X.beginPath(); X.rect(p.x - r, p.y - r, r * 2, r * 2); this.sk('am', 0.95, 1.8);
      X.beginPath(); X.moveTo(p.x - r * 0.5, p.y); X.lineTo(p.x + r * 0.5, p.y); X.moveTo(p.x, p.y - r * 0.5); X.lineTo(p.x, p.y + r * 0.5); this.sk('am', 0.8, 1.2);
      this.text(t.name || '目標', p.x, p.y - r - 8 * s, 12, 'am', 0.95, 'center', 700, SANS);
    }
    const hl = EN.holdLeft;
    if (hl !== null && hl !== undefined) {
      const tl = EN.tg && EN.tg.length ? `　目標 ${EN.tg.filter((t) => t.b.st !== 0).length}/${EN.tg.length}` : '';
      this.text(hl > 0 ? `守住 ${Math.floor(hl / 60)}:${String(Math.floor(hl % 60)).padStart(2, '0')}${tl}` : `清掉剩下的敵人${tl}`, W / 2, y, 15, 'am', 0.85 + 0.15 * Math.sin(this.t * 4), 'center', 700, SANS);
    } else if (!front && EN.tg && EN.tg.length && EN.state === 'fight') this.text(`摧毀目標 ${EN.tg.filter((t) => t.b.st !== 0).length}/${EN.tg.length}`, W / 2, y, 15, 'am', 0.9, 'center', 700, SANS);
    for (const o of EN.warn || []) {
      const p = this.proj(_o.set(o.x, o.y, o.z), {}), a = 0.55 + 0.45 * Math.sin(this.t * 18);
      if (!this.inWindow(p, 30)) { this.edgeMark(p, 'rd', '!', W, H, a); continue; }
      const r = 13 * s;
      X.beginPath(); X.moveTo(p.x, p.y - r); X.lineTo(p.x + r * 0.95, p.y + r * 0.7); X.lineTo(p.x - r * 0.95, p.y + r * 0.7); X.closePath();
      this.sk('rd', a, 1.8);
      this.text('!', p.x, p.y + 2 * s, 13, 'rd', a, 'center', 700);
    }
    const choice=EN.fork || EN.convoyChoice;
    if (choice) {
      this.text(EN.fork ? '選一路接應・支援持續至公園' : '選擇街口・車隊跟隨', W / 2, y + this.fontSize(15) + 5, 15, 'am', 1, 'center', 700, SANS);
      for (const gate of choice.gates) {
        const at = this.proj(_o.set(gate.x, 10, gate.z), {});
        if (!at.front || at.x < 65 || at.x > W - 65 || at.y < 35 || at.y > H - 40)
          this.edgeMark(at, 'am', gate.name, W, H);
        else this.text('◇ '+gate.name, at.x, at.y, 16, 'am', 1, 'center', 700, SANS);
      }
    }
    if (EN.dispatchers?.length > 1) {
      for (const contact of EN.dispatchers) {
        if (contact.dead || contact.frontActor.dispatched) continue;
        const at = this.proj(contact.chest(_o), {});
        if (at.front && at.x > 60 && at.x < W - 60 && at.y > 60 && at.y < H - 60)
          this.text(contact.label + '・' + contact.frontActor.station.call.unit, at.x, at.y - 25 * s, 13, 'am', .95, 'center', 700, SANS);
      }
    }
    if (!EN.wp) return;
    if (!front && hl == null && !(EN.tg && EN.tg.length && EN.state === 'fight')) {
      const label=`${EN.deviceHint || '前進 ▶'} ${Math.round(EN.dist)}m`;
      if (EN.cur?.advance && EN.C.def.route?.district) {
        const size=this.fontSize(15), limit=Math.min(W-24,520);
        X.font=this._f=`700 ${size}px ${SANS}`;
        const width=Math.min(limit,X.measureText(label).width+26);
        X.fillStyle=HALO(.74); X.fillRect((W-width)/2,y-size/2-3,width,size+6);
        this.text(label,W/2,y,15,this.ink,1,'center',700,SANS,width-16);
      } else this.text(label,W/2,y,15,'cy',.8+.2*Math.sin(this.t*4),'center',700,SANS);
    }
    if (scoped) return;
    const p = this.proj(_o.set(EN.wp.x, EN.wp.y, EN.wp.z), {});
    // 目標就在正前方的上緣或腳下時不畫箭頭；箭頭只在需要轉向時出現
    if (p.front && Math.abs(p.x-W/2)<W*.16 && !this.inWindow(p, 30)) return;
    if (!this.inWindow(p, 30)) { this.edgeMark(p, 'cy', `${Math.round(EN.dist)}m`, W, H, 0.9); return; }
    // 距離已在任務列內；航向帶附近不重疊第二個標記。
    if (this.inCab && Math.abs(p.x-W/2)<Math.min(W*.29,245) && p.y < y + (front ? 64 : 32)) return;
    if (this.inCab && EN.C?.lockTarget && Math.abs(p.x-W/2)<46*s && Math.abs(p.y-H/2)<44*s) return;
    const r = 11 * s, b = 1 + 0.12 * Math.sin(this.t * 5);
    X.beginPath(); X.moveTo(p.x, p.y - r * b); X.lineTo(p.x + r * b, p.y); X.lineTo(p.x, p.y + r * b); X.lineTo(p.x - r * b, p.y); X.closePath();
    X.fillStyle = rgba('cy', 0.2); X.fill();
    this.sk('cy', 0.95, 1.6);
    this.text(`${Math.round(EN.dist)}m`, p.x, p.y + r + 11 * s, 11, 'cy', 0.95, 'center', 700);
  }
  // 車隊的街道圖：灰線＝街，粗線＝車隊可以走的下一條，方塊＝巴士，菱形＝終點，紅點＝敵機
  streetChart(m, W, H, scoped) {
    if (!m || scoped || this.inCab) return;   // 座艙裡畫在雷達上（cockpit.js drawRadar）
    const X = this.x, s = this.s, R = 3, k = 25 * s, w = k * R * 2, cx = W - w / 2 - 46 * s, cy = H * .36;
    const at = (x, z) => [cx + x / 160 * k, cy + z / 160 * k], line = (a, b, col, lw, al) => { X.beginPath(); X.moveTo(...at(a[0] * 160, a[1] * 160)); X.lineTo(...at(b[0] * 160, b[1] * 160)); this.sk(col, al, lw * s); };
    X.save(); X.fillStyle = 'rgba(5,12,16,.5)'; X.fillRect(cx - w / 2 - 14 * s, cy - w / 2 - 14 * s, w + 28 * s, w + 28 * s);
    for (let i = -R; i <= R; i++) for (let j = -R; j <= R; j++) for (const n of m.near([i, j])) if (n[0] > i || n[1] > j) line([i, j], n, 'dim', 1.4, .55);
    for (const o of m.opts || []) line(m.at, o.n, { block: 'rd', air: 'am', chase: 'am', people: 'gr', clear: 'cy' }[o.kind], o === m.choice ? 5 : 2.4, o === m.choice ? .7 + .3 * Math.sin(this.t * 7) : .8);
    const dot = (x, z, r, col) => { const p = at(clamp(x, -520, 520), clamp(z, -520, 520)); X.beginPath(); X.rect(p[0] - r * s, p[1] - r * s, r * 2 * s, r * 2 * s); X.fillStyle = rgba(col, 1); X.fill(); };
    for (const e of m.foes) if (!e.dead) dot(e.pos.x, e.pos.z, 2.2, 'rd');
    for (const b of m.buses) if (b.live) dot(b.x, b.z, 2.6, 'gr');
    const g = at(m.goal[0] * 160, m.goal[1] * 160), r = 7 * s; X.beginPath(); X.moveTo(g[0], g[1] - r); X.lineTo(g[0] + r, g[1]); X.lineTo(g[0], g[1] + r); X.lineTo(g[0] - r, g[1]); X.closePath(); this.sk('cy', 1, 2 * s);
    const p = at(clamp(m.me.pos.x, -520, 520), clamp(m.me.pos.z, -520, 520)); X.translate(...p); X.rotate(Math.PI - m.me.yaw); X.beginPath(); X.moveTo(0, -7 * s); X.lineTo(5 * s, 6 * s); X.lineTo(-5 * s, 6 * s); X.closePath(); X.fillStyle = '#fff'; X.fill();
    X.restore();
  }
  // 外傳任務的量表（速度增幅、追兵距離、暴露程度、車隊乘客…）：一排並列在任務提示下面
  //   {label 左上的字, sub 右上的數值, v 0～1, col 顏色, alert 閃爍}
  gauges(list, x, y, scoped) {
    if (!list?.length) return;
    const s = this.s, gap = 18 * s, w = Math.min((list.length > 3 ? 118 : 190) * s, (this.w * .8 - gap * (list.length - 1)) / list.length), fs = this.fontSize(13);
    let left = x - (w * list.length + gap * (list.length - 1)) / 2;
    for (const g of list) {
      const a = g.alert ? .55 + .45 * Math.sin(this.t * 14) : 1;
      this.text(g.label, left, y, 13, g.col, a, 'left', 700, SANS, w * .66);
      this.text(g.sub ?? '', left + w, y, 13, g.col, .95, 'right', 700, SANS, w * .5);
      this.bar(left, y + fs * .8, w, (scoped ? 3 : 5) * s, g.v, g.col);
      left += w + gap;
    }
  }
  edgeMark(p, col, label, W, H, al = 0.85) {
    const X = this.x, s = this.s;
    let dx = p.x - W / 2, dy = p.y - H / 2;
    if (!p.front) { dx = -dx; dy = -dy; if (Math.abs(dx) < 1 && Math.abs(dy) < 1) dy = 1; }
    const a = Math.atan2(dy, dx), m = 76 * s;
    const k = this.edgeRadius(a, W, H, m);
    const x = W / 2 + Math.cos(a) * k, y = H / 2 + Math.sin(a) * k;
    X.save(); X.translate(x, y); X.rotate(a);
    X.beginPath(); X.moveTo(15 * s, 0); X.lineTo(-7 * s, -10 * s); X.lineTo(-2 * s, 0); X.lineTo(-7 * s, 10 * s); X.closePath();
    X.fillStyle = rgba(col, al); X.fill();
    X.strokeStyle = HALO(0.5); X.lineWidth = 1; X.stroke();
    X.restore(); this._f = null;
    this.text(label, x - Math.cos(a) * 28 * s, y - Math.sin(a) * 28 * s, 12, col, al, 'center', 700);
  }

  // 開機自我檢測（BIT）：逐行跑出來，狀態字綠色；下方進度條
  drawBoot(g) {
    const X = this.x, W = this.w, H = this.h, b = g.boot, s = this.s;
    const lines = [g.combat.def.pilot === '斑鳩' ? '斑鳩 IKARUGA' : g.combat.weapons.rifle.mobile ? '白隼 WHITE FALCON' : 'M-07 AZURE FLAME', 'OS  IRON DUSK  COMBAT SYSTEM  v7.2', 'REACTOR ........ ONLINE', 'FRAME ........... OK', 'FCS ............. OK', 'THRUSTERS ....... OK', 'ALL-VIEW ........ ON'];
    const n = Math.floor(clamp(b / 0.7, 0, 1) * lines.length), x0 = W * 0.5 - 170 * s, y0 = H * 0.35;
    for (let i = 0; i < n; i++) {
      const Ln = lines[i], y = y0 + i * 22 * s;
      if (i < 2) { this.text(Ln, x0, y, i ? 12 : 15, i ? 'cy' : 'am', 0.95, 'left', 700); continue; }
      const k = Ln.lastIndexOf(' ') + 1, head = Ln.slice(0, k);
      this.text(head, x0, y, 12, 'cy', 0.85);
      this.text(Ln.slice(k), x0 + X.measureText(head).width, y, 12, 'gr', 1, 'left', 700);
    }
    const py = y0 + lines.length * 22 * s + 6 * s, pw = 340 * s, v = clamp(b / 0.8, 0, 1);
    this.bar(x0, py, pw, 3 * s, v, 'cy');
    this.text(`BIT ${pad(v * 100)}%`, x0 + pw, py + 14 * s, 11, 'dim', 0.95, 'right');
  }
}
