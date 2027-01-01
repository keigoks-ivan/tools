// 介面（2D canvas）：準心、命中標記、彈量、生命／護盾、受擊方向、目標標記、無線電字幕、狙擊鏡、互動提示
import * as THREE from 'three';
import { chapterCard, hideCard, titleShowing } from '../chapter-card.mjs?v=4';
import { BODY, DISPLAY, drawCaption, layoutText } from '../typography.mjs';

const clamp = THREE.MathUtils.clamp;
const CY = '#7ff3ff', AM = '#ffb347', RD = '#ff4a4a';

export class HUD {
  constructor(canvas, camera) {
    this.c = canvas; this.x = canvas.getContext('2d'); this.cam = camera;
    this.hit = 0; this.head = 0; this.kill = 0;
    this.dmg = [];          // 受擊方向 {a, t}
    this.sub = null;        // 字幕 {who, text, t, T}
    this.subQ = [];
    this.layouts = {};
    this.prompt = null;
    this.obj = null;        // 目標 {p: Vector3, text}
    this.foes = [];         // 尋敵提示 {p: 搜索區域／殘敵即時位置, h: 標記高度, search, exact}
    this.pins = [];         // 任務標記：要炸的目標、要撿的東西 {p, h}
    this.notes = [];
    this.resize(); addEventListener('resize', () => this.resize());
  }
  resize() { const d = Math.min(devicePixelRatio, 2); this.c.width = innerWidth * d; this.c.height = innerHeight * d; this.d = d; this.touchLayout = globalThis.matchMedia?.('(pointer: coarse)').matches && innerWidth >= 650 && innerWidth > innerHeight; }
  // now＝戰鬥喊話（發現敵人、狙擊手、重裝兵）：插隊馬上播，不排在一長串劇情對白後面；
  //   被打斷的劇情句還沒看完七成就放回隊伍最前面，喊話播完從頭再播一次
  blank() { const x = this.x; x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, this.c.width, this.c.height); }
  hush() { this.sub = null; this.subQ.length = 0; }
  say(who, text, t = 3.5, now = false) {
    const it = { who, text, t, T: t, now };
    if (!now) { this.subQ.push(it); return; }
    const cur = this.sub;
    if (cur && !cur.now) { if (cur.T - cur.t < cur.T * 0.7) { cur.t = cur.T; this.subQ.unshift(cur); } this.sub = null; }
    let i = 0; while (i < this.subQ.length && this.subQ[i].now) i++;
    this.subQ.splice(i, 0, it);
  }
  // 章節大標題由 chapter-card 畫；clear＝重新進關，整個介面先讓開。
  title(big, small, t = 4, clear = false) { chapterCard(big, small, t, clear); }
  clearTitle() { hideCard(); }
  note(text, color = CY) { this.notes.push({ text, t: 2, color }); if (this.notes.length > 4) this.notes.shift(); }
  hurt(angle, yaw, shield = false) {
    // InfantryHUD 沿用相對角度與 1.2 秒的弧線提示。
    if (yaw === undefined) { this.dmg.push({ a: angle, t: 1.2 }); return; }
    // 存世界方位，鏡頭轉動時同步轉向。相同方向的連擊只更新同一個指示。
    const bearing = angle - yaw;
    const old = this.dmg.find(o => Math.cos(bearing - o.a) > .93);
    if (old) this.dmg.splice(this.dmg.indexOf(old), 1);
    if (this.dmg.length >= 3) this.dmg.shift();
    this.dmg.push({ a: bearing, t: .9, shield });
  }
  // 命中標記：kind＝hit（白）｜armor（冷藍：重裝兵的裝甲擋掉一部分）｜head（琥珀）｜kill（紅、大）；還亮著時不會被比較輕的蓋掉
  marker(kind) { const R = { hit: 0, armor: 1, head: 2, kill: 3 }; if (this.hit > 0.12 && R[this.mk] > R[kind]) return; this.mk = kind; this.hit = kind === 'kill' ? 0.5 : 0.32; }

  draw(dt, G) {
    const x = this.x, d = this.d, W = this.c.width / d, H = this.c.height / d;
    x.setTransform(d, 0, 0, d, 0, 0);
    x.clearRect(0, 0, W, H);
    if (!G || !G.playing) { this._subs(dt, W, H);  return; }
    const vm = G.vm, P = G.player, cx = W / 2, cy = H / 2;
    this.clearAim = 0;
    this.inCombat = P.hurtT < 2 || G.t - G.lastHit < 2 || G.t - G.lastShot < 2;
    for (let i = this.dmg.length - 1; i >= 0; i--) {
      if ((this.dmg[i].t -= dt) <= 0) this.dmg.splice(i, 1);
    }
    if(G.road?.booting&&!P.dead)return;
    if(G.road?.active){G.road.draw(this,W,H,dt);if(!P.dead){if(this.touchLayout)this._touchVitals(W,H,G,true);else this._vitals(W,H,G,true);}this._subs(dt,W,H);return;}
    if(G.railInput&&this.rail&&!P.dead){
      this._rail(W,H);this._subs(dt,W,H);
      this.hit=Math.max(0,this.hit-dt);
      return;
    }
    if(G.ground?.occupied){this._orders(W,H,G);G.ground.draw(this,W,H);if(this.obj)this._objective(W,H,G);this._radar(W,H,G);this._subs(dt,W,H);this.hit=Math.max(0,this.hit-dt);return;}
    if (G.scout?.active) { this._scout(W, H, G); this.hit = Math.max(0, this.hit - dt); this._radar(W, H, G); this._subs(dt, W, H);  return; }
    const reflex = vm.reflexReady && !P.dead && P.sprintK < .35;
    if (reflex || this.inCombat) this.clearAim = Math.min(W,H) * .09;
    // ---- 狙擊鏡
    if (vm.scoped) this._scope(W, H, G);
    // ---- 準心（依散布張開）
    else if (!P.dead) {
      const W0 = vm.W, spread = vm.spreadNow ?? THREE.MathUtils.lerp(W0.spread * (1 + P.moveK * 0.8 + (P.grounded ? 0 : 1.5)), W0.adsSpread, vm.ads);   // 跟子彈用同一個散布（連射會張開）
      const px = spread / Math.tan(THREE.MathUtils.degToRad(this.cam.fov / 2)) * (H / 2) + 4 + vm.kick.z * 2;
      const a = 1 - vm.ads * (vm.cur === 'smg' ? 1 : 0.85) - P.sprintK;
      if (a > 0.05 && !reflex && !G.unarmed) {
        x.globalAlpha = clamp(a, 0, 1);
        x.strokeStyle = 'rgba(230,250,255,0.9)'; x.lineWidth = 1.5; x.shadowColor = 'rgba(0,0,0,0.6)'; x.shadowBlur = 3;
        x.beginPath();
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { x.moveTo(cx + dx * px, cy + dy * px); x.lineTo(cx + dx * (px + 8), cy + dy * (px + 8)); }
        x.stroke();
        x.fillStyle = 'rgba(230,250,255,0.9)'; x.fillRect(cx - 1, cy - 1, 2, 2);
        x.shadowBlur = 0; x.globalAlpha = 1;
      }
      // 衝鋒槍的反射瞄點對準實際射線；黑邊在亮天空和暗室內都能辨識。
      if (reflex) {
        x.beginPath(); x.arc(cx,cy,2.2,0,Math.PI*2); x.fillStyle='rgba(18,13,9,.85)'; x.fill();
        x.beginPath(); x.arc(cx,cy,1.2,0,Math.PI*2); x.fillStyle='#ffb568'; x.fill(); x.globalAlpha=1;
      } else if (vm.cur === 'pistol' && vm.ads > .5) { x.fillStyle = 'rgba(127,243,255,0.9)'; x.fillRect(cx - 1.5, cy - 1.5, 3, 3); }
    }
    // ---- 被打到的敵人頭上的血條
    if (G.enemies) this._bars(dt, W, H, G);
    if (this.hit > 0) {
      this._confirm(cx, cy);
      this.hit = Math.max(0, this.hit - dt);
    }
    // 方位由尖端指示；內圈短線的顏色區分護盾吸收和生命受損。
    for (const o of this.dmg) {
      const fade = Math.min(1, o.t * 2.15);
      const r = Math.min(W, H) * .21 + 13 * (1 - o.t / .9);
      x.save(); x.translate(cx, cy); x.rotate(o.a + P.yaw);
      x.globalAlpha = fade;
      x.beginPath(); x.moveTo(-r * .23, -r + 3); x.lineTo(-8, -r - 3);
      x.lineTo(0, -r - 9); x.lineTo(8, -r - 3); x.lineTo(r * .23, -r + 3);
      x.lineTo(0, -r + 1); x.closePath();
      x.lineWidth = 2; x.strokeStyle = 'rgba(15,4,3,.7)'; x.stroke();
      x.fillStyle = RD; x.fill();
      x.fillStyle = o.shield ? CY : '#ffb18b'; x.fillRect(-9, -r + 5, 18, 2);
      x.restore();
    }
    // ---- 潛入：誰快發現你了。準心外側一段短弧，填滿＝被發現
    if (G.night?.watch) for (const w of G.night.watch) {
      const a = -Math.atan2(Math.sin(Math.atan2(w.x - P.pos.x, w.z - P.pos.z) - P.yaw), Math.cos(Math.atan2(w.x - P.pos.x, w.z - P.pos.z) - P.yaw)), k = Math.min(1, w.k), r = Math.min(W, H) * .15, s = .2;
      x.save(); x.translate(cx, cy); x.rotate(a - Math.PI / 2); x.lineCap = 'round';
      x.beginPath(); x.arc(0, 0, r, -s, s); x.lineWidth = 5; x.strokeStyle = 'rgba(6,10,14,.55)'; x.stroke();
      x.beginPath(); x.arc(0, 0, r, -s * k, s * k); x.lineWidth = 3; x.strokeStyle = k > .7 ? RD : '#f4f1e6'; x.stroke(); x.restore();
    }
    // ---- 連殺：打得到、還沒發現你的人
    if (G.night?.chain) {
      const c = G.night.chain; x.fillStyle = RD;
      for (const e of c.marks) { if (e.dead) continue; const p = e.s.headPos(this._mk ||= P.pos.clone()); p.y += .34; p.project(this.cam); if (p.z > 1 || Math.abs(p.x) > 1 || Math.abs(p.y) > 1) continue; const X = (p.x * .5 + .5) * W, Y = (-p.y * .5 + .5) * H; x.beginPath(); x.moveTo(X - 7, Y - 9); x.lineTo(X + 7, Y - 9); x.lineTo(X, Y); x.closePath(); x.fill(); }
      const w = 86 * Math.max(0, Math.min(1, c.t / 2.3)); x.fillStyle = 'rgba(6,10,14,.5)'; x.fillRect(cx - 44, cy + 34, 88, 4); x.fillStyle = RD; x.fillRect(cx - w / 2, cy + 35, w, 2);
    }
    // ---- 隊友頭上的名字
    if (G.mate?.on && G.mate.armed && !vm.scoped) {
      const p = G.mate.s.headPos(this._mk ||= P.pos.clone()), d = p.distanceTo(P.pos); p.y += .36; p.project(this.cam);
      if (p.z < 1 && Math.abs(p.x) < 1 && Math.abs(p.y) < 1 && d > 2.4) { const X = (p.x * .5 + .5) * W, Y = (-p.y * .5 + .5) * H; x.globalAlpha = Math.min(.9, Math.hypot(X - cx, Y - cy) / 120); x.font = `600 13px ${BODY}`; x.textAlign = 'center'; x.lineWidth = 3; x.strokeStyle = 'rgba(6,10,14,.7)'; x.strokeText('黑犬', X, Y); x.fillStyle = '#f0f3f2'; x.fillText('黑犬', X, Y); x.globalAlpha = 1; }
    }
    // ---- 目標標記
    if (this.obj && !vm.scoped) this._objective(W, H, G);
    // ---- 搜索區域（畫面外貼邊用箭頭指方向）
    if (!vm.scoped) for (const f of this.foes) { const p = f.p.clone(); p.y += f.h; this._pin(W, H, p, P.pos.distanceTo(f.p), f.search ? AM : RD, f.exact ? 10 : 7, !!f.exact, f.label || (f.search ? '搜索區域' : '')); }
    if (!vm.scoped && G.field?.waypoint()) { const w = G.field.waypoint(); this._pin(W, H, w.p, P.pos.distanceTo(w.p), '#ceadff', 10, true, w.name); }
    if (!vm.scoped) for (const p of G.roofs?.pins || []) { const d = P.pos.distanceTo(p); if (d < 32) this._pin(W, H, p, d, '#8dffb0', 7, false, '屋頂'); }
    if (!vm.scoped) for (const f of this.pins) { const p = f.p.clone(); p.y += f.h; this._pin(W, H, p, P.pos.distanceTo(f.p), AM, 8, true); }
    // ---- 地上的手榴彈（敵人掉的）：15 m 內、還帶得下才標
    if (!vm.scoped && G.nadeN < 5) for (const L of G.loot) { const dd = P.pos.distanceTo(L.p); if (dd < 15) this._lootTag(W, H, L.p, dd, L.n); }
    // unarmed：1＝坐在機器上（只留血量），2＝手上沒槍、沒有敵人（全部收起來）
    if (G.unarmed !== 2) { if (this.touchLayout) this._touchVitals(W, H, G, !!G.unarmed || !!G.assault?.manned); else this._vitals(W, H, G, !!G.unarmed || !!G.assault?.manned); }
    // ---- 互動提示
    if (this.prompt) {
      x.textAlign = 'center'; x.font = `600 19px ${BODY}`;
      const compact = this.touchLayout && H < 520;
      const px = this.touchLayout ? cx - 60 : cx, py = compact ? cy - 70 : cy + (G.unarmed === 1 ? 118 : 60);
      const room = this.touchLayout ? W - 446 : W - 12;
      const t = this.prompt, tw = Math.min(room,x.measureText(t).width+36);
      x.fillStyle = 'rgba(5,12,16,0.85)'; x.fillRect(px - tw / 2, py, tw, 30);
      x.strokeStyle = 'rgba(127,243,255,0.6)'; x.strokeRect(px - tw / 2, py, tw, 30);
      const value = t.match(/(\d{1,3})%$/);
      if(value){x.fillStyle=CY;x.fillRect(px-tw/2,py+29,tw*clamp(+value[1]/100,0,1),3);}
      x.fillStyle = '#e8f3f6'; x.fillText(t, px, py + 20, tw - 20); x.textAlign = 'left';
    }
    // ---- 提示訊息（右上）
    let ny = G.ground?.shortcuts && !G.ground.shortcuts.hidden ? 69 : 40;
    for (let i = this.notes.length - 1; i >= 0; i--) {
      const o = this.notes[i]; o.t -= dt; if (o.t <= 0) { this.notes.splice(i, 1); continue; }
      x.globalAlpha = clamp(o.t * 2, 0, 1); x.textAlign = 'right'; x.font = `600 17px ${BODY}`; x.fillStyle = o.color;
      x.fillText(o.text, W - 24, ny, W*.43); ny += 20; x.globalAlpha = 1; x.textAlign = 'left';
    }
    this._orders(W,H,G);
    if (G.unarmed !== 2 && !G.noRadar) this._radar(W, H, G);
    G.ground?.draw(this,W,H);
    this._subs(dt, W, H);
    
  }

  _rail(W,H) {
    const x=this.x,p=this.rail,compact=H<500||W<680;
    const w=Math.min(492,W-(compact?96:172)),h=compact?84:100;
    const speedWidth=compact?70:94, track=w-32,accent=CY;
    x.save();x.translate(Math.min((W-w)/2,Math.max(10,W-w-86)),compact?10:22);
    x.fillStyle='rgba(5,17,24,.90)';x.fillRect(0,0,w,h);
    x.fillStyle=accent;x.fillRect(0,0,3,h);
    x.textBaseline='middle';x.textAlign='center';
    x.font='700 '+(compact?29:36)+'px '+DISPLAY;
    x.fillStyle='#f4fcff';x.fillText(p.speed,speedWidth*.53,h*.28);
    x.font='600 13px '+DISPLAY;x.fillStyle='#aec6cf';x.fillText('KM/H',speedWidth*.53,h*.54);
    x.fillStyle='#35515d';x.fillRect(speedWidth,12,1,h*.54);
    x.textAlign='left';x.fillStyle=accent;x.font='600 '+(compact?14:16)+'px '+BODY;
    x.fillText(p.status+'  ·  '+p.distance+' m',speedWidth+14,h*.22,w-speedWidth-28);
    x.font='700 '+(compact?17:21)+'px '+BODY;x.fillStyle='#f3fbff';
    x.fillText(p.instruction,speedWidth+14,h*.5,w-speedWidth-28);
    x.translate(16,h-17);x.fillStyle='#2a464f';x.fillRect(0,-2,track,4);
    x.fillStyle=CY;x.fillRect(0,-2,track*p.progress,4);
    x.fillStyle='#f8fbfa';x.beginPath();x.arc(p.progress*track,0,5,0,Math.PI*2);x.fill();
    x.restore();
  }

  _orders(W,H,G) {
    if(!G.objText)return;
    const x=this.x, small=H<500||W<700;
    const inset=small?14:24, y0=small?12:20;
    const limit=Math.max(205,Math.min(W-2*inset-26,W*.46,530));
    const detail=G.ground?.occupied?'':G.objSub;
    const titleFont=`600 ${small?16:19}px ${BODY}`, detailFont=`500 ${small?15:17}px ${BODY}`;
    x.save();x.textAlign='left';x.textBaseline='alphabetic';
    x.font=titleFont;
    const title=layoutText(x,this.layouts,'objective',G.objText,limit);
    x.font=detailFont;
    const sub=detail&&layoutText(x,this.layouts,'objectiveDetail',detail,limit);
    const line=small?21:25;
    const h=29+line*title.lines.length+(line-3)*(sub?sub.lines.length:0);
    const width=Math.max(161,title.widest||0,sub?.widest||0)+28;
    x.fillStyle='rgba(7,17,24,.72)';x.fillRect(inset,y0,width,h);
    x.fillStyle=AM;x.fillRect(inset,y0,3,h);
    const left=inset+13;
    x.font=`600 14px ${DISPLAY}`;x.fillText(G.chapterTag||'',left,y0+18,width-19);
    let y=y0+line+16;
    x.font=titleFont;x.fillStyle='#f5f8fa';
    for(const t of title.lines){x.fillText(t,left,y);y+=line;}
    if(sub){
      y-=3;x.font=detailFont;x.fillStyle='#afe9ed';
      for(const t of sub.lines){x.fillText(t,left,y);y+=line-3;}
    }
    if(G.field&&!G.haul?.active&&!this.inCombat&&!G.ground?.occupied&&!G.ground?.story?.current&&!small){
      x.shadowColor='black';x.shadowBlur=4;x.font=`500 15px ${BODY}`;x.fillStyle='#d9d8f9';
      x.fillText(G.touch?.on?'戰術地圖 · 自由攻略哨站':'[M] 戰術地圖 · 自由攻略哨站',inset,y0+h+19);
    }
    x.restore();
  }

  _confirm(cx, cy) {
    const x = this.x, kind = this.mk, finish = kind === 'kill', armor = kind === 'armor';
    const t = clamp(this.hit / (finish ? .5 : .32), 0, 1);
    const r = 7 + (finish ? 5 : 1) + 4 * Math.sin((1 - t) * Math.PI);
    const size = finish ? 9 : 6;
    x.save(); x.translate(cx, cy);
    x.globalAlpha = Math.min(1, t * 2.25);
    x.beginPath();
    for (const [sx, sy] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) {
      x.moveTo(sx * r, sy * r);
      if (armor) { x.lineTo(sx * (r + size), sy * r); x.lineTo(sx * (r + size), sy * (r - size)); }
      else {
        x.lineTo(sx * (r + size), sy * (r + size));
        if (finish) x.lineTo(sx * (r + size - 5), sy * (r + size));
      }
    }
    x.strokeStyle = 'rgba(5,10,14,.8)'; x.lineWidth = finish ? 5 : 4; x.stroke();
    x.strokeStyle = finish ? '#ff6351' : kind === 'head' ? AM : armor ? CY : '#fff';
    x.lineWidth = finish ? 2.8 : 2; x.stroke();
    x.restore();
  }

  _touchVitals(W, H, G, bare = false) {
    const x = this.x, vm = G.vm, P = G.player;
    const left = 155, right = W - 215, mid = (left + right) / 2;
    const bars = Math.min(110, (right - left) * .23);
    x.save();
    x.fillStyle = 'rgba(5,15,20,.85)'; x.fillRect(left, H - 58, bare ? bars + 62 : right - left, 52);
    x.textAlign = 'left'; x.textBaseline = 'middle'; x.font = `600 15px ${BODY}`;
    x.fillStyle = '#d3e4e7'; x.fillText('護盾', left + 9, H - 43); x.fillText('生命', left + 9, H - 21);
    this._bar(left + 48, H - 47, bars, 7, P.shield / 60, CY, '#33494f');
    this._bar(left + 48, H - 25, bars, 7, P.hp / 100, P.hp < 35 ? RD : '#e8f3f6', '#33494f');
    if (bare) { x.restore(); return; }
    x.fillStyle = CY; x.fillText(vm.reloadT >= 0 ? '換彈中…' : vm.W.name, mid + 8, H - 43, right - mid - 20);
    x.fillStyle = AM; x.fillText(`手榴彈 ×${G.nadeN}`, mid + 8, H - 20);
    x.textAlign = 'right'; x.font = `700 23px ${DISPLAY}`; x.fillStyle = vm.ammo[vm.cur] ? '#eef6f8' : RD;
    x.fillText(vm.ammo[vm.cur] + ' / ∞', right - 8, H - 20);
    this._bar(mid + 8, H - 9, right - mid - 16, 2, vm.reloadT >= 0 ? vm.reloadT / vm.W.reload : vm.ammo[vm.cur] / vm.W.mag, vm.reloadT >= 0 ? AM : CY, '#33494f');
    x.restore();
  }

  // bare＝只畫生命和護盾（開車逃命時手上沒有槍）
  _vitals(W, H, G, bare = false) {
    const x = this.x, vm = G.vm, P = G.player;
    x.save(); x.shadowColor = 'rgba(0,0,0,.9)'; x.shadowBlur = 3;
    // ---- 左下：生命＋護盾
    const bx = 34, by = H - 60, bw = Math.min(260, W * 0.3);
    x.font = `600 15px ${BODY}`; x.textBaseline = 'alphabetic';
    x.fillStyle = '#d4e6ec';
    x.fillText('護盾', bx, by - 26); x.fillText('生命', bx, by + 2);
    x.shadowBlur = 0;
    this._bar(bx + 52, by - 36, bw, 8, P.shield / 60, CY, 'rgba(127,243,255,0.15)');
    this._bar(bx + 52, by - 8, bw, 12, P.hp / 100, P.hp < 35 ? RD : '#e8f3f6', 'rgba(255,255,255,0.12)');
    if (bare) { x.restore(); return; }
    // ---- 右下：武器與彈量
    const n = vm.ammo[vm.cur], mag = vm.W.mag;
    const rx = W - 34;
    x.shadowBlur = 3; x.textAlign = 'right';
    x.font = `700 46px ${DISPLAY}`; x.fillStyle = n === 0 ? RD : n <= mag * 0.25 ? AM : '#eef6f8';
    x.fillText(String(n), rx - 70, H - 38);
    x.font = `600 23px ${DISPLAY}`; x.fillStyle = '#8aa3ab'; x.fillText('/ ∞', rx, H - 40);
    x.font = `600 16px ${BODY}`; x.fillStyle = CY;
    x.fillText(vm.reloadT >= 0 ? 'RELOADING…' : vm.W.name, rx, H - 88);
    x.shadowBlur = 0;
    // 彈匣格
    for (let i = 0; i < mag; i++) { x.fillStyle = i < n ? 'rgba(127,243,255,0.9)' : 'rgba(127,243,255,0.15)'; const w = Math.min(10, 180 / mag - 2); x.fillRect(rx - (mag - i) * (w + 2), H - 30, w, 5); }
    if (vm.reloadT >= 0) { const k = vm.reloadT / vm.W.reload; x.fillStyle = 'rgba(255,179,71,0.9)'; x.fillRect(rx - 180, H - 22, 180 * k, 2); }
    x.shadowBlur = 3;
    // 武器切換
    if (!this.inCombat) {
      x.font = `600 14px ${BODY}`; x.fillStyle = '#c3d3da';
      x.fillText('[1] 長槍  [2] 手槍  [3] 衝鋒槍 · Q', rx, H - 106);
    }
    // 手榴彈
    x.font = `600 16px ${BODY}`; x.fillStyle = G.nadeN ? '#b8e07a' : '#5d7178';
    x.fillText(`[G] 手榴彈 ×${G.nadeN}`, rx, H - (this.inCombat ? 109 : 124));
    // 防彈盾：耐久條，剩越少越紅
    const guard = G.guard;
    if (guard?.shield) {
      const y = H - (this.inCombat ? 133 : 148), k = guard.k, col = k > .7 ? '#b9d6dc' : k > .35 ? AM : RD;
      x.fillStyle = col; x.globalAlpha = guard.up ? 1 : .7; x.fillText(`[4] 防彈盾${guard.up ? '' : '（收起）'}`, rx - 92, y);
      x.fillStyle = 'rgba(200,220,225,.18)'; x.fillRect(rx - 82, y - 10, 82, 8); x.fillStyle = col; x.fillRect(rx - 82, y - 10, 82 * k, 8); x.globalAlpha = 1;
    }
    x.restore();
  }

  _radar(W, H, G) {
    if (!G.contacts || W < 320 || H < 320) return;
    const narrow=G.touch?.on && H<500;
    const x=this.x, r=narrow?32:H<550?42:54, cx=narrow?56:34+r;
    const cy=narrow?Math.max(137,H-189-r):H-(G.touch?.on?228:154)-r;
    const origin=G.scout.active?G.scout.pos:G.player.pos, yaw=G.scout.active?G.scout.yaw:G.player.yaw;
    x.save();x.translate(cx,cy);x.fillStyle='rgba(5,15,20,.78)';x.strokeStyle='rgba(127,243,255,.4)';x.lineWidth=1;
    x.beginPath();x.arc(0,0,r,0,Math.PI*2);x.fill();x.stroke();
    x.strokeStyle='rgba(127,243,255,.15)';x.beginPath();x.arc(0,0,r*.5,0,Math.PI*2);x.moveTo(-r,0);x.lineTo(r,0);x.moveTo(0,-r);x.lineTo(0,r);x.stroke();
    x.save();x.beginPath();x.arc(0,0,r-2,0,Math.PI*2);x.clip();
    const plot=(p,col,hollow=false,size=3)=>{const dx=p.x-origin.x,dz=p.z-origin.z;let px=(-dx*Math.cos(yaw)+dz*Math.sin(yaw))*r/90,py=-(dx*Math.sin(yaw)+dz*Math.cos(yaw))*r/90;const L=Math.hypot(px,py),edge=r-size-3;if(L>edge){px*=edge/L;py*=edge/L;}x.beginPath();x.arc(px,py,size,0,Math.PI*2);x.fillStyle=x.strokeStyle=col;hollow?x.stroke():x.fill();return {px,py};};
    const exactIds=new Set((G.cleanupTargets||[]).map(c=>c.id).filter(id=>id!==undefined));
    for(const area of G.contacts.search||[]){x.globalAlpha=.55;plot(area.p,AM,true,Math.max(6,area.radius*r/90));}
    for(const [id,c] of G.contacts.items){if(exactIds.has(id))continue;x.globalAlpha=c.fresh?1:.8;plot(c.p,c.fresh?RD:AM,!c.fresh);}
    for(const c of G.cleanupTargets||[]){x.globalAlpha=1;const {px,py}=plot(c.p,RD,false,4.5);if(Math.abs(c.altitude)>1.5){x.textAlign='center';x.font=`600 13px ${DISPLAY}`;x.fillText(c.altitude>0?'▲':'▼',px,py-7);}}
    x.globalAlpha=1;const w=G.field?.waypoint();if(w)plot(w.p,'#ceadff',true,5);if(G.scout.active)plot(G.player.pos,CY);x.restore();
    x.fillStyle=CY;x.beginPath();x.moveTo(0,-5);x.lineTo(4,4);x.lineTo(0,2);x.lineTo(-4,4);x.closePath();x.fill();
    if(narrow)x.translate(r+74,0);
    x.shadowColor='rgba(0,0,0,.9)';x.shadowBlur=4;x.textAlign='center';x.font=`500 14px ${BODY}`;x.fillStyle=CY;x.fillText(G.cleanupTargets?.length?`殘敵定位 ${G.cleanupTargets.length} 名 · 90 m`:`已發現 ${G.contacts.items.size} 名 · 90 m`,0,narrow?-8:-r-9);if (!narrow && !this.inCombat) {
      x.fillStyle='#ded6ba';if(G.cleanupTargets?.length)x.fillText('紅點・即時位置 ▲高 ▼低',0,r+17);
      else if(G.contacts.search?.length)x.fillText('黃圈・搜索區域',0,r+17);
      else if(G.enemies?.some(e=>e.searchT>0&&!e.dead&&e.state!=='combat'&&G.contacts.items.has(e.id)))x.fillText('巡邏隊正在搜索',0,r+17);
      else if([...G.contacts.items.values()].some(o=>!o.fresh))x.fillText('黃點・最後目擊',0,r+17);
    }
    x.textAlign=narrow?'center':'left';if(!G.scout.locked)x.fillText(G.scout.destroyed ? `無人機整備 ${Math.ceil(G.scout.cooldown)} 秒` : `${G.touch?.on?'':'[N] '}無人機${G.scout.escort?'　掩護中':''} ${Math.ceil(G.scout.battery/(G.scout.max?.battery||45)*100)}%`,narrow?0:-r,narrow?12:r+(this.inCombat?20:38));x.restore();
  }
  _scout(W, H, G) { G.scout.draw(this, W, H); }

  _bar(x0, y0, w, h, k, col, bg) {
    const x = this.x;
    x.fillStyle = bg; x.fillRect(x0, y0, w, h);
    x.fillStyle = col; x.fillRect(x0, y0, w * clamp(k, 0, 1), h);
  }

  // 敵人頭上的血條：剛被打到的才顯示（ai.js 的 barT，2.6 秒）；白＝剩下的血（剩一半以下變紅）、淡黃＝這幾發打掉的（慢慢退掉）；
  //   外框冷藍＝重裝兵（有裝甲，打身體只吃六成，打頭才痛）；倒下時血條空掉再消失
  _bars(dt, W, H, G) {
    const x = this.x, v = this._bv || (this._bv = new THREE.Vector3()), R = Math.min(W, H) * 0.46;
    for (const e of G.enemies) {
      if (!(e.barT > 0) || !e.hp0) continue;
      e.barT = e.dead ? Math.min(e.barT, 0.4) - dt : e.barT - dt;
      const f = clamp(e.hp / e.hp0, 0, 1); e.barG = Math.max(f, (e.barG ?? 1) - dt * 0.7);
      if (e.s) e.s.headPos(v).y += 0.34 * e.s.root.scale.y; else v.copy(e.pos).y += (e.tall || 0) + 0.6;
      v.project(this.cam); if (v.z > 1) continue;
      const sx = (v.x * 0.5 + 0.5) * W, sy = (-v.y * 0.5 + 0.5) * H, bw = 46, bh = 5;
      if (G.vm.scoped && Math.hypot(sx - W / 2, sy - H / 2) > R) continue;
      x.globalAlpha = clamp(e.barT / 0.4, 0, 1);
      x.fillStyle = 'rgba(0,0,0,0.55)'; x.fillRect(sx - bw / 2 - 1.5, sy - 1.5, bw + 3, bh + 3);
      x.fillStyle = 'rgba(255,214,130,0.95)'; x.fillRect(sx - bw / 2, sy, bw * e.barG, bh);
      x.fillStyle = f > 0.5 ? '#eef6f8' : RD; x.fillRect(sx - bw / 2, sy, bw * f, bh);
      if (e.T && e.T.armor) { x.strokeStyle = '#9ec3dc'; x.lineWidth = 1.5; x.strokeRect(sx - bw / 2 - 3, sy - 3, bw + 6, bh + 6); }
      x.globalAlpha = 1;
    }
  }

  // 目標標記：實心菱形（會輕輕閃）＋剩下幾公尺；跑到畫面外或背後時，貼在畫面邊緣、用箭頭指出方向
  // 地上撿得到的手榴彈：綠色小字，只在畫面內才畫
  _lootTag(W, H, p0, dist, n) {
    const v = p0.clone(); v.y += 0.3; v.project(this.cam);
    if (v.z > 1 || Math.abs(v.x) > 0.95 || Math.abs(v.y) > 0.95) return;
    const x = this.x, sx = (v.x * 0.5 + 0.5) * W, sy = (-v.y * 0.5 + 0.5) * H;
    x.save(); x.globalAlpha = clamp(1.4 - dist / 15, 0.35, 1); x.textAlign = 'center';
    x.shadowColor = 'rgba(0,0,0,0.7)'; x.shadowBlur = 4;
    x.fillStyle = '#b8e07a'; x.beginPath(); x.arc(sx, sy, 3.5, 0, Math.PI * 2); x.fill();
    x.font = `600 15px ${BODY}`; x.fillText(`手榴彈 ×${n}`, sx, sy - 9);
    x.restore();
  }
  _objective(W, H, G) { this._pin(W, H, this.obj.p, this.obj.left ?? G.player.pos.distanceTo(this.obj.p), AM, 12, true); }
  // 畫一個菱形標記（目標用琥珀色大的、敵人用紅色小的）；pulse＝會不會一閃一閃
  _pin(W, H, p0, dist, col, r0, pulseOn, label = '') {
    const x = this.x, p = p0.clone();
    const v = p.clone().project(this.cam);
    const behind = v.z > 1;
    let sx = (v.x * 0.5 + 0.5) * W, sy = (-v.y * 0.5 + 0.5) * H;
    if (!behind && Math.hypot(sx-W/2,sy-H/2) < this.clearAim) return;
    if (behind) { sx = W - sx; sy = H - sy; }
    const m = 56, cx = W / 2, cy = H / 2;
    const off = behind || sx < m || sx > W - m || sy < m || sy > H - m;
    if (off) {
      // 從畫面中心往目標方向，貼到邊框上
      let dx = sx - cx, dy = sy - cy; if (behind && Math.abs(dy) < 1) dy = 1;
      const k = Math.min((W / 2 - m) / Math.max(1e-3, Math.abs(dx)), (H / 2 - m) / Math.max(1e-3, Math.abs(dy)));
      sx = cx + dx * k; sy = cy + dy * k;
    }
    // 路線標記是輔助：畫小、不跳動；越靠近準星越淡，舉槍方向保持乾淨。敵人標記（紅）維持醒目。
    const route = col !== RD, near = off ? 1 : clamp((Math.hypot(sx - cx, sy - cy) - 50) / 210, 0, 1), veil = route ? .3 + .55 * near : 1;
    if (route) r0 *= .68;
    const pulse = pulseOn && !route ? 0.5 + 0.5 * Math.sin(performance.now() * 0.006) : 0.5;
    x.save(); x.translate(sx, sy);
    x.shadowColor = 'rgba(0,0,0,0.6)'; x.shadowBlur = 6;
    if (off) {
      const a = Math.atan2(sy - cy, sx - cx);
      const k = r0 / 12;
      x.save(); x.rotate(a); x.fillStyle = col; x.globalAlpha = (0.85 + 0.15 * pulse) * veil;
      x.beginPath(); x.moveTo(30 * k, 0); x.lineTo(14 * k, -13 * k); x.lineTo(14 * k, 13 * k); x.closePath(); x.fill(); x.restore();
    }
    const r = r0 + pulse * 2;
    x.globalAlpha = 0.86 * veil; x.fillStyle = col; x.strokeStyle = '#1b1206'; x.lineWidth = route ? 1.2 : 2;
    x.beginPath(); x.moveTo(0, -r); x.lineTo(r, 0); x.lineTo(0, r); x.lineTo(-r, 0); x.closePath(); x.fill(); x.globalAlpha = 0.95 * veil; x.stroke();
    x.fillStyle = '#1b1206'; x.beginPath(); x.arc(0, 0, r0 * 0.27, 0, Math.PI * 2); x.fill();
    x.shadowBlur = 4; x.font = `700 ${route ? 14 : r0 > 10 ? 18 : 15}px ${DISPLAY}`; x.fillStyle = col; x.textAlign = 'center';
    // 箭頭朝下時字放上面，不和箭頭疊在一起
    x.fillText(`${dist.toFixed(0)} m`, 0, off && sy > H - m - 2 ? -r - 7 : r + (r0 > 10 ? 18 : 14));
    if (label) { x.font = `500 14px ${BODY}`; x.fillText(label, 0, r + 29); }
    x.restore(); x.globalAlpha = 1;
  }

  _scope(W, H, G) {
    const x = this.x, cx = W / 2, cy = H / 2, R = Math.min(W, H) * 0.46;
    // 鏡外全黑、鏡緣暗角
    x.fillStyle = '#000';
    x.beginPath(); x.rect(0, 0, W, H); x.arc(cx, cy, R, 0, Math.PI * 2, true); x.fill();
    const g = x.createRadialGradient(cx, cy, R * 0.75, cx, cy, R);
    g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,0.85)');
    x.fillStyle = g; x.beginPath(); x.arc(cx, cy, R, 0, Math.PI * 2); x.fill();
    // 十字＋刻度
    x.strokeStyle = 'rgba(10,14,16,0.95)'; x.lineWidth = 2;
    x.beginPath(); x.moveTo(cx - R, cy); x.lineTo(cx - 14, cy); x.moveTo(cx + 14, cy); x.lineTo(cx + R, cy); x.moveTo(cx, cy + 14); x.lineTo(cx, cy + R); x.moveTo(cx, cy - R); x.lineTo(cx, cy - 14); x.stroke();
    x.lineWidth = 5; x.beginPath(); x.moveTo(cx - R, cy); x.lineTo(cx - R * 0.55, cy); x.moveTo(cx + R * 0.55, cy); x.lineTo(cx + R, cy); x.moveTo(cx, cy + R * 0.55); x.lineTo(cx, cy + R); x.stroke();
    x.lineWidth = 1.5;
    for (let i = 1; i <= 5; i++) { const o = i * R * 0.08; x.beginPath(); x.moveTo(cx - 5, cy + o); x.lineTo(cx + 5, cy + o); x.moveTo(cx + o, cy - 4); x.lineTo(cx + o, cy + 4); x.moveTo(cx - o, cy - 4); x.lineTo(cx - o, cy + 4); x.stroke(); }
    // 中心紅點
    x.fillStyle = 'rgba(255,60,40,0.95)'; x.beginPath(); x.arc(cx, cy, 2.2, 0, 7); x.fill();
    // 測距、屏息條
    x.font = `600 16px ${DISPLAY}`; x.fillStyle = 'rgba(255,179,71,0.9)'; x.textAlign = 'left';
    x.fillText(`RNG ${G.scopeRange ? G.scopeRange.toFixed(1) : '---'} m`, cx + R * 0.2, cy + R * 0.25);
    x.fillText(`x${(70 / (G.vm.scopeFov ?? G.vm.W.fov)).toFixed(1)}`, cx + R * 0.2, cy + R * 0.25 + 18);
    const b = G.vm.breath;
    x.fillStyle = 'rgba(127,243,255,0.2)'; x.fillRect(cx - 60, cy + R * 0.72, 120, 4);
    x.fillStyle = G.vm.holding ? CY : 'rgba(127,243,255,0.6)'; x.fillRect(cx - 60, cy + R * 0.72, 120 * b, 4);
    x.textAlign = 'center'; x.fillStyle = 'rgba(200,230,240,0.6)'; x.font = `500 14px ${BODY}`;
    x.fillText(G.vm.holding ? '屏息中' : 'SHIFT 屏息', cx, cy + R * 0.72 + 18);
    x.textAlign = 'left';
  }

  _subs(dt, W, H) {
    const x = this.x;
    if (titleShowing()) return;
    if (!this.sub && this.subQ.length) this.sub = this.subQ.shift();
    const s = this.sub; if (!s) return;
    s.t -= dt; if (s.t <= 0) { this.sub = null; return; }
    const a = clamp(Math.min(s.t, s.T - s.t) * 4, 0, 1);
    x.globalAlpha = a;
    const color = /^(獵犬|黑犬)/.test(s.who) ? RD : AM;
    drawCaption(x, this.layouts, W, H - (W < 700 ? 143 : 102) - (this.lift || 0), s.who, s.text, color);
    x.globalAlpha = 1;
  }
}
