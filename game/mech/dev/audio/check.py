"""音效對照：每個方法用「即時合成」與「錄音庫」各離線算一次，量響度與峰值，並可輸出 wav。
用法：先開 dev/realism/serve.py，再跑 python dev/audio/check.py <埠> [wav 目錄] [只跑名稱含…]"""
import sys, os, json, base64
from playwright.sync_api import sync_playwright
port = sys.argv[1]; out = sys.argv[2] if len(sys.argv) > 2 else None; only = sys.argv[3] if len(sys.argv) > 3 else ''
JS = r"""async ([only, wav]) => {
  const [{Audio}, {ZeroAudio}, {Bank}] = await Promise.all([import('/game/mech/audio.js'), import('/game/mech/zero/sfx.js'), import('/game/mech/audio-bank.mjs')]);
  const B = await new Bank().load(['common', 'mech', 'foot']), P = (d) => ({x: 0, y: 0, z: -d});
  const M = [['footstep', 1], ['servo', .7], ['quickBoost'], ['jump'], ['land', 1.2], ['beam'], ['cannonCharge', 1.2], ['cannonFire', 1.5], ['missileLaunch', 0], ['reload'], ['saberOn'], ['saberSwing'], ['hurt', 1, .4], ['overdrive'],
    ['enemyStep', P(25), 1], ['enemyBeam', P(60)], ['mg', P(50)], ['cannon', P(90)], ['missileLaunch3d', P(50)], ['whiz', P(5)], ...['armor', 'building', 'saber', 'beam', 'ground'].map((k) => ['impact', P(20), k]),
    ['explosion', P(30), .7], ['explosion', P(60), 1.4], ['explosion', P(80), 3], ['explosion', P(400), 2], ['debris', P(20)], ['collapse', P(150), 1.5, 3], ['groan', P(60), 1], ['trample', P(12), 'car'], ['trample', P(12), 'lamp'], ['boost', .9], ['vehicleLoop', 1, P(25), 'tank', .8], ['vehicleLoop', 1, P(60), 'heli', .8], ['airflow', 1]];
  const Z = [['rifle', false], ['pistol'], ['smg'], ['dry'], ['reload', 'rifle', 'out'], ['reload', 'rifle', 'in'], ['reload', 'rifle', 'ready'], ['throw'], ['swap'], ...['concrete', 'metal', 'gravel', 'glass'].map((k) => ['step', k, .8]), ['jump'], ['land', 1], ['hurt', .8, .3],
    ...['rifle', 'heavy', 'sniper', 'drone'].map((k) => ['enemyShot', P(25), k]), ['whiz', P(3)], ...['armor', 'body', 'head', 'metal', 'glass', 'concrete'].map((k) => ['hit', P(15), k]), ['bodyFall', P(10)], ['trooperStep', P(6)], ['grenade', P(8)], ['door', P(20)], ['mechBoot', P(30)], ['droneLoop', 1, P(10), .7], ['alarm', true]];
  const R = [];
  for (const [T, tag, L] of [[Audio, 'M', M], [ZeroAudio, 'Z', Z]]) for (const [k, ...a] of L) {
    const name = tag + '.' + k + a.filter((x) => typeof x !== 'object' && x !== 1).map((x) => '-' + x).join('') + (a[0]?.z < -300 ? '-far' : ''); if (only && !name.includes(only)) continue;
    const row = [name];
    for (const real of [0, 1]) {
      const c = new OfflineAudioContext(2, 44100 * 4, 44100), au = new T(); au.vol = 1; au._attach(c, false); if (real) au.fxb = B; au.lastError = null;
      if (k === 'saberSwing') { au.saberOn(); }
      au[k](...a); const err = au.lastError; const b = await c.startRendering(), d = [b.getChannelData(0), b.getChannelData(1)], h = 882; let pk = 0, best = 0, on = 0; const e = [];
      for (let i = 0; i + h < d[0].length; i += h) { let s = 0; for (const x of d) for (let j = i; j < i + h; j++) { const y = x[j] - .97 * (x[j - 1] || 0); s += y * y * 60 + x[j] * x[j] * .5; pk = Math.max(pk, Math.abs(x[j])); } e.push(s / h / 2); }
      const w = 10; for (let i = 0; i < e.length; i++) { let s = 0; for (let j = i; j < Math.min(e.length, i + w); j++) s += e[j]; best = Math.max(best, s / w); }
      row.push(+(10 * Math.log10(best + 1e-9)).toFixed(1), +pk.toFixed(2)); if (err) row.push('ERR ' + err.message);
      if (wav && real) { const n = d[0].length, q = new Int16Array(n * 2); for (let i = 0; i < n; i++) { q[2 * i] = d[0][i] * 32000; q[2 * i + 1] = d[1][i] * 32000; } let s = ''; const u = new Uint8Array(q.buffer); for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i + 32768)); row.wav = btoa(s); }
    }
    R.push({r: row, w: row.wav});
  }
  return R;
}"""
with sync_playwright() as p:
    b = p.chromium.launch(headless=True); g = b.new_page(); g.route('**/__blank', lambda r: r.fulfill(content_type='text/html', body='<meta name="robots" content="noindex">')); g.goto(f'http://127.0.0.1:{port}/__blank')
    print('名稱                       舊響度 舊峰  新響度 新峰  差')
    for x in g.evaluate(JS, [only, bool(out)]):
        r = x['r']; print(f'{r[0]:26s}', *[f'{v:6}' for v in r[1:]], f'{r[3] - r[1]:+.1f}' if len(r) == 5 else '')
        if out:
            from scipy.io import wavfile; import numpy as np
            os.makedirs(out, exist_ok=True); wavfile.write(f'{out}/{r[0]}.wav', 44100, np.frombuffer(base64.b64decode(x['w']), np.int16).reshape(-1, 2))
    b.close()
