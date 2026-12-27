"""試聽檔：用遊戲的音訊引擎離線算一段機甲戰與一段步行戰（配樂由平靜到激戰），輸出 mp3。
用法：python dev/audio/demo.py <埠> <輸出目錄> [mech|foot]"""
import sys, os, base64, subprocess
from playwright.sync_api import sync_playwright
port, out, which = sys.argv[1], sys.argv[2], sys.argv[3]
JS = r"""async (foot) => {
  const [{Audio}, {ZeroAudio}, {Bank}, {StemPlayer}] = await Promise.all([import('/game/mech/audio.js'), import('/game/mech/zero/sfx.js'), import('/game/mech/audio-bank.mjs'), import('/game/mech/music-stems.mjs')]);
  const B = await new Bank().load(['common', 'mech', 'foot']), D = foot ? 42 : 48, c = new OfflineAudioContext(2, 44100 * D, 44100), a = new (foot ? ZeroAudio : Audio)();
  a.vol = .8; a._attach(c, false); a.fxb = B; a._startAmbience(); a._ambReal(B); a.rec = new StemPlayer(c, a.musRec); await a.rec.play(foot ? 'zFall' : 'battle1');
  const P = (x, z) => ({x, y: 0, z}), E = [], on = (t, f) => E.push([t, f]), rnd = (l, h) => l + Math.random() * (h - l), I = (t) => t < 9 ? .1 : t < 15 ? .4 : t < D - 8 ? 1 : .15;
  for (let t = .1; t < D; t += .1) on(t, () => { a.rec.tick(I(t)); a._tick(); });
  if (!foot) {
    for (let t = 1; t < 12; t += .78) on(t, () => a.footstep(1)); on(3.4, () => a.servo(.8)); on(6.2, () => a.servo(.6));
    for (let t = 5; t < 40; t += rnd(2, 4)) on(t, () => a.cannon(P(rnd(-300, 300), -rnd(180, 420)))); on(9, () => a.enemyStep(P(20, -45), 1)); on(9.9, () => a.enemyStep(P(16, -42), 1));
    for (let s = 11; s < 38; s += rnd(3, 5)) for (let i = 0; i < 9; i++) on(s + i * .1, () => a.mg(P(-40, -60)));
    for (const t of [12.6, 14.1, 18.2, 19.3, 24.5, 30.2, 31.2]) { on(t, () => a.beam()); on(t + .18, () => a.impact(P(rnd(-20, 20), -70), 'armor')); }
    on(16, () => a.quickBoost()); for (let t = 16; t < 18; t += .1) on(t, () => a.boost(.8)); on(18.6, () => a.land(1.3)); on(20.2, () => a.explosion(P(25, -80), 2)); on(22, () => a.reload());
    for (let i = 0; i < 4; i++) { on(26 + i * .16, () => a.missileLaunch(i)); on(27.3 + i * .2, () => a.explosion(P(rnd(-30, 30), -110), 1.1)); } on(28.8, () => a.hurt(1, -.5)); on(23.4, () => a.whiz(P(4, -3))); on(23.6, () => a.impact(P(8, -14), 'building'));
    on(32.4, () => a.saberOn()); on(33.2, () => a.saberSwing()); on(33.45, () => a.impact(P(2, -8), 'saber')); on(34.1, () => a.saberSwing()); on(34.35, () => a.impact(P(-2, -8), 'saber')); on(35, () => a.explosion(P(0, -30), 3)); on(36.2, () => a.saberOff()); on(37, () => a.collapse(P(60, -150), 1.5, 3));
  } else {
    for (let t = .6; t < 10; t += .42) on(t, () => a.step(t < 5 ? 'concrete' : t < 7.5 ? 'gravel' : 'metal', .7)); for (let t = 3; t < 40; t += rnd(3, 6)) on(t, () => a.cannon(P(rnd(-300, 300), -rnd(250, 420))));
    for (const s of [11, 12.2, 14, 17.6, 24.3, 27]) for (let i = 0; i < 3; i++) { on(s + i * .13, () => a.rifle(true)); on(s + .08 + i * .13, () => a.hit(P(rnd(-3, 3), -22), ['concrete', 'metal', 'body'][i])); }
    for (let s = 11.6; s < 30; s += rnd(1.4, 2.6)) for (let i = 0; i < 3; i++) { on(s + i * .14, () => a.enemyShot(P(12, -26), 'rifle')); on(s + .05 + i * .14, () => Math.random() < .4 ? a.whiz(P(1.5, -1)) : a.hit(P(rnd(-4, 4), -4), 'concrete')); }
    on(14.6, () => a.bodyFall(P(3, -20))); on(15.4, () => a.reload('rifle', 'out')); on(16.1, () => a.reload('rifle', 'in')); on(16.8, () => a.reload('rifle', 'ready'));
    on(19.4, () => a.throw()); on(20.6, () => a.grenade(P(5, -16))); on(21.8, () => a.explosion(P(6, -20), .8)); on(22.2, () => a.bodyFall(P(6, -20))); on(23, () => a.enemyShot(P(-50, -90), 'sniper')); on(23.06, () => a.whiz(P(-1, -1))); on(25.2, () => a.hurt(.7, .5));
    for (let i = 0; i < 12; i++) on(28.4 + i * .075, () => a.smg()); for (const t of [30, 30.4, 30.8]) on(t, () => a.pistol()); on(30.9, () => a.hit(P(0, -10), 'head')); on(31.2, () => a.bodyFall(P(0, -10))); on(32.6, () => a.door(P(6, -18)));
  }
  E.sort((x, y) => x[0] - y[0]); const Q = new Map(); for (const [t, f] of E) { const k = Math.max(1, Math.round(t * 44100 / 128)) * 128 / 44100; (Q.get(k) || Q.set(k, []).get(k)).push(f); }
  for (const [k, L] of Q) c.suspend(k).then(() => { for (const f of L) f(); c.resume(); });
  const b = await c.startRendering(), l = b.getChannelData(0), r = b.getChannelData(1), q = new Int16Array(l.length * 2); for (let i = 0; i < l.length; i++) { q[2 * i] = l[i] * 32000; q[2 * i + 1] = r[i] * 32000; }
  const u = new Uint8Array(q.buffer); let s = ''; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i + 32768)); return [btoa(s), a.lastError?.message || ''];
}"""
with sync_playwright() as p:
    b = p.chromium.launch(headless=True); g = b.new_page(); g.route('**/__blank', lambda r: r.fulfill(content_type='text/html', body='<meta name="robots" content="noindex">')); g.goto(f'http://127.0.0.1:{port}/__blank')
    w, e = g.evaluate(JS, which == 'foot'); b.close()
os.makedirs(out, exist_ok=True); f = f'{out}/{which}.mp3'
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 's16le', '-ar', '44100', '-ac', '2', '-i', '-', '-b:a', '192k', f], input=base64.b64decode(w), check=True); print(f, os.path.getsize(f) // 1024, 'KB', e or '沒有錯誤')
