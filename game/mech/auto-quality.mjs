// 太慢時自動降畫質。只看實際格數：進關穩定後連續兩段都太慢才降一級，不會自己升回來。
export const LOWEST = -3;   // -1 是最低級；-2、-3 是同一級再降解析度
export class SpeedWatch {
  // slow：低於這個格數算太慢（瀏覽器省電模式鎖 30 格不算）；very：慢成這樣就直接跳到最低級
  constructor({ slow = 26, very = 14, warm = 3000, span = 2000 } = {}) { Object.assign(this, { slow, very, warm, span }); this.reset(); }
  reset() { this.last = null; this.busy = 0; this.calm = 0; this.settled = 0; this.time = 0; this.n = 0; this.bad = 0; }
  // now＝這一格的時間（毫秒）。回傳 null，或這一段的格數（已確定太慢）。
  // 看平均、不看單格：顯示卡來不及時瀏覽器會先連送十幾格再停好幾秒，單看間隔會以為很順。
  // 偶爾一次大卡頓只會弄壞一段，要連續兩段都慢才算；暫停與切分頁由呼叫端 reset
  // work：著色程式與貼圖的數量。剛進關時顯示卡在編譯、上傳，再快的電腦也會停好幾秒，數量變動時不算；
  // 最後一次變動後要再穩定 2 秒、8 格。最多等 40 秒，免得一直有新東西就永遠不判斷
  frame(now, work = 0) {
    const gap = this.last === null ? 0 : now - this.last; this.last = now;
    if (gap <= 0) return null;
    if (gap > 12000) { this.reset(); this.last = now; return null; }       // 電腦睡眠、載入
    if (work !== this.work) { this.work = work; this.calm = 0; this.calmN = 0; } else { this.calm += gap; this.calmN++; }
    if (work && this.busy < 40000 && (this.calm < 2000 || this.calmN < 8)) { this.busy += gap; this.time = 0; this.n = 0; return null; }
    if ((this.settled += gap) < this.warm) return null;
    this.time += gap; this.n++;
    if (this.time < this.span || this.n < 5) return null;
    const fps = this.n * 1000 / this.time; this.time = 0; this.n = 0;
    if (fps >= this.slow) { this.bad = 0; return null; }
    if (++this.bad < 2) return null;
    this.reset(); this.last = now; return fps;
  }
}
export const nextLevel = (level, fps, very = 14) => fps < very && level > -1 ? -1 : Math.max(LOWEST, level - 1);

// 只有 Windows 上的內建顯示卡才需要教怎麼換；Mac、手機和獨立顯示卡都不顯示
export function builtInGPU(renderer = '', agent = '') {
  if (!/Windows/i.test(agent)) return false;
  return /Intel/i.test(renderer) ? !/\bArc\b/i.test(renderer) : /AMD|ATI|Radeon/i.test(renderer) && /Radeon(\(TM\))? (Graphics|Vega \d+ Graphics|\d{3}M)\b/i.test(renderer);
}
export function gpuName(gl) { try { const x = gl.getExtension('WEBGL_debug_renderer_info'); return String(gl.getParameter(x ? x.UNMASKED_RENDERER_WEBGL : gl.RENDERER)); } catch { return ''; } }
export const GPU_TIP = '現在用的是內建顯示卡。電腦有獨立顯示卡的話，到 Windows「設定 → 系統 → 顯示器 → 圖形」把瀏覽器設成「高效能」再重開，會順很多。';

// 接到遊戲上：playing()＝正在玩（不是標題、暫停、載入）；set(級) 換畫質；store 是該遊戲自己的存檔
export function autoQuality({ gl, store, set, level, playing, limit = 60 }) {
  const watch = new SpeedWatch({ slow: Math.min(26, limit * .6), very: Math.min(14, limit * .35) });
  let manual = store.get('qset', store.get('q', 1) === 1 ? 0 : 1) === 1, told = false, box = null, timer = 0;
  const name = gpuName(gl);
  const builtIn = builtInGPU(name, navigator.userAgent), buttons = [...document.querySelectorAll('[data-q]')], auto = buttons.find((b) => b.dataset.q === 'auto');
  const mark = () => { if (auto) auto.style.background = manual ? '' : 'rgba(127,243,255,0.25)'; };
  const close = () => { box?.remove(); box = null; clearTimeout(timer); };
  const say = (text) => {
    close(); box = document.createElement('div'); box.id = 'speedNote'; box.setAttribute('role', 'status');
    box.style.cssText = 'position:fixed;left:50%;top:26%;transform:translateX(-50%);z-index:60;box-sizing:border-box;width:min(560px,calc(100vw - 32px));padding:12px 44px 12px 16px;background:rgba(8,14,18,.86);border-left:3px solid #ffb347;color:#e8f1f2;font:15px/1.6 var(--type-body,sans-serif);pointer-events:auto';
    box.textContent = text;
    const x = document.createElement('button'); x.type = 'button'; x.textContent = '×'; x.setAttribute('aria-label', '關閉提示');
    x.style.cssText = 'position:absolute;right:4px;top:4px;width:36px;height:36px;border:0;background:none;color:inherit;font-size:22px;cursor:pointer'; x.onclick = close;
    box.append(x); document.body.append(box); timer = setTimeout(close, 20000);
  };
  buttons.forEach((b) => b.addEventListener('click', () => {
    if (b === auto) { manual = false; set(1); } else { manual = true; set(+b.dataset.q); }
    store.set('qset', manual ? 1 : 0); watch.reset(); close(); mark();
  }));
  mark();
  // 內建顯示卡的說明在暫停選單裡一直看得到
  const note = document.getElementById('gpuNote'); if (note && builtIn) { note.textContent = GPU_TIP; note.hidden = false; }
  return {
    get manual() { return manual; }, name, builtIn, watch,
    frame(now, info) {
      if (!playing()) { watch.reset(); return; }
      const fps = watch.frame(now, info ? info.programs.length * 1e5 + info.memory.textures : 0); if (fps === null) return;
      const from = level(), to = manual ? from : nextLevel(from, fps, watch.very);
      if (to !== from) set(to);
      if (told) return; told = true;
      const tip = builtIn && !store.get('gputip', 0); if (tip) store.set('gputip', 1);
      if (to !== from) say('遊戲跑得太慢，已自動調低畫質，按 Esc 可以改。' + (tip ? GPU_TIP : ''));
      else if (from > LOWEST) say('遊戲跑得太慢。按 Esc 把畫質調低會比較順。' + (tip ? GPU_TIP : ''));
      else if (tip) say(GPU_TIP);
    },
  };
}
