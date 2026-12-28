// 電影鏡頭：光劍處決、擊破頭目時，畫面切到機體外面拍，拍完切回原本的視角
//   exec＝貼地側拍兩台機體衝上去、一刀劈開；boss＝先貼近看它連環爆，再退到自機背後看它炸開
//   時間用真實秒數，慢動作不會拖長鏡頭；四面都被大樓擋住就不切。開火或空白鍵可以跳過
import * as THREE from 'three';

export const KILLCAM = {
  exec: { gap: 14, tail: .42, max: 2.6 },              // gap＝兩次處決鏡頭至少隔幾秒、tail＝劈完多留多久
  boss: { close: 1.25, tail: 1.5, max: 5.2, slow: 1.1 }, // close＝近拍幾秒、tail＝炸開後多留多久、slow＝開頭慢動作幾秒
};
const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const UP = V3(0, 1, 0), _f = V3(), _s = V3(), _p = V3(), _l = V3(), _a = V3(), _b = V3();
const ease = (x) => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };

export class KillCam {
  constructor(C, on = {}) { this.C = C; this.on = on; this.active = null; this.last = -99; this.now = 0; }

  // 從 at 往 dir 的方向拍，dist 公尺外擺不擺得下鏡頭：回傳 0–1
  room(at, to) { const h = this.C.world.raycast(at, to, null); return h < 0 ? 1 : h; }
  side(at, f, dist, up) {
    let best = 0, sign = 1;
    for (const s of [1, -1]) { const r = this.room(at, _p.set(at.x + f.z * s * dist, at.y + up, at.z - f.x * s * dist)); if (r > best + .05) { best = r; sign = s; } }
    return { sign, room: best };
  }

  exec(e, big = false) {
    const C = this.C; if (this.active || !this.on.allow?.() || !big && this.now - this.last < KILLCAM.exec.gap) return false;
    _f.subVectors(e.pos, C.player.pos).setY(0); if (_f.lengthSq() < 1) return false; _f.normalize();
    const mid = _a.copy(e.pos).setY(e.pos.y + 9), k = this.side(mid, _f, 34, -2);
    if (k.room < .62) return false;
    return this.begin({ kind: 'exec', e, f: _f.clone(), sign: k.sign, shot: Math.random() < .5 ? 0 : 1 });
  }
  boss(e) {
    const C = this.C; if (this.active?.kind === 'boss' || !this.on.allow?.(true)) return false;
    _f.subVectors(e.pos, C.player.pos).setY(0); if (_f.lengthSq() < 1) _f.set(0, 0, 1); _f.normalize();
    const at = e.chest(_a), k = this.side(at, _f, 24, -6);
    if (k.room < .35) return false;
    if (this.active) this.end();
    C.slowmo = Math.max(C.slowmo, KILLCAM.boss.slow);
    return this.begin({ kind: 'boss', e, f: _f.clone(), sign: k.sign, home: e.pos.clone() });
  }
  begin(X) { X.t = 0; X.over = -1; this.active = X; this.last = this.now; this.arm = null; this.on.start?.(X); return true; }
  end() { const X = this.active; if (!X) return; this.active = null; this.on.end?.(X); }

  update(rdt, skip) {
    this.now += rdt;
    const X = this.active, C = this.C; if (!X) return;
    X.t += rdt; C.cq.safeT = Math.max(C.cq.safeT, .4);   // 看鏡頭的時候不會挨打
    const K = KILLCAM[X.kind], done = X.kind === 'exec' ? !C.cq.exec : X.e.gone;
    if (done && X.over < 0) X.over = X.t;
    if (skip && X.t > .35 && !C.cq.exec || X.t > K.max || X.over >= 0 && X.t - X.over > K.tail || C.dead) this.end();
  }

  place(cam, rdt) {
    const X = this.active, C = this.C, W = C.world, e = X.e, f = X.f, s = _s.set(f.z * X.sign, 0, -f.x * X.sign), k = e.scale || 1;
    let fov = 46, shake = 0;
    if (X.kind === 'exec') {
      // 兩台都在鏡頭裡：看向兩台之間，靠近之後跟著收緊；劈到的瞬間推近
      const me = _a.copy(C.player.pos), it = _b.copy(e.gone ? X.last || e.pos : e.pos); X.last = (X.last || V3()).copy(it);
      const gap = Math.min(70, me.distanceTo(it)), cut = C.cq.exec?.struck || X.over >= 0 ? 1 : 0; X.cut = (X.cut || 0) + (cut - (X.cut || 0)) * (1 - Math.exp(-rdt * 7));
      _l.copy(it).lerp(me, .42 * Math.min(1, 20 / Math.max(12, gap))); _l.y += 9 * k;
      const d = 27 + gap * .22 - 6 * X.cut + X.t * 1.2;
      _p.copy(_l).addScaledVector(s, d).addScaledVector(f, X.shot ? -13 + 9 * X.cut : 10 - 4 * X.cut); _p.y = it.y + (X.shot ? 5.5 : 3.2) + 1.6 * X.cut;
      fov = 50 - 7 * X.cut; shake = C.hitstop > 0 ? .5 : 0;
    } else if (X.t < KILLCAM.boss.close && !e.gone) {
      const u = X.t / KILLCAM.boss.close; e.chest(_l); _l.y += 1.5 * k;
      _p.copy(_l).addScaledVector(s, (20 - 5 * u) * k).addScaledVector(f, (-13 + 8 * u) * k); _p.y -= (7 - 3 * u) * k; fov = 44; shake = .16;
    } else {
      // 自機背影在前景，看著它炸開
      if (!X.wide) { X.wide = true; this.arm = null; }
      const u = ease((X.t - KILLCAM.boss.close) / 2.6); _l.copy(X.home).setY(X.home.y + 11 * k);
      _p.copy(C.player.pos).addScaledVector(f, -20 - 5 * u).addScaledVector(s, 9 + 5 * u); _p.y = C.player.pos.y + 8 + 5 * u; fov = 48; shake = e.gone && X.over >= 0 ? Math.max(0, .9 - (X.t - X.over)) : .05;
    }
    _p.y = Math.max(_p.y, W.height(_p.x, _p.z) + 1.6);
    // 被建築擋到就往目標縮
    const r = this.room(_l, _p), arm = r < 1 ? Math.max(.12, r - .06) : 1;
    this.arm = this.arm === null ? arm : arm < this.arm ? arm : Math.min(arm, this.arm + rdt * 1.4);
    cam.position.lerpVectors(_l, _p, this.arm); cam.up.copy(UP); cam.lookAt(_l);
    if (shake) { const t = X.t * 60; cam.position.x += Math.sin(t * 1.7) * .3 * shake; cam.position.y += Math.sin(t * 2.3 + 1) * .3 * shake; cam.rotateZ(Math.sin(t * 1.9) * .006 * shake); }
    if (Math.abs(cam.fov - fov) > .05) { cam.fov = fov; cam.updateProjectionMatrix(); }
  }
}
