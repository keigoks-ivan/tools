// 章節開場畫面：毛筆字直排，像老電影的片名；沒有框線與裝飾。三部遊戲共用。
//   chapterCard＝進關時疊在畫面上，幾秒後自己退場，不擋操作；briefCard＝出擊前的整頁；prologue＝開場的幾個鏡頭。
import { signFamily } from './sign-type.mjs?v=4';
const CSS = `
.cc{position:fixed;inset:0;z-index:6;pointer-events:none;color:#fbf9f4;overflow:hidden;--t:4s}
.cc *{box-sizing:border-box}
.cc-dim{position:absolute;inset:0;background:#0009;animation:ccDim var(--t) both}
.cc-body{position:absolute;left:clamp(26px,8vw,170px);top:11vh;display:flex;flex-direction:row-reverse;align-items:flex-start;gap:clamp(8px,1.5vw,28px)}
.cc h2{writing-mode:vertical-rl;margin:0;font-weight:400;font-size:min(20vh,calc(76vh / var(--n)),24vw);line-height:1.08;letter-spacing:0;white-space:nowrap;-webkit-text-stroke:.012em currentColor;text-shadow:0 0 .18em #000a}
.cc-no{writing-mode:vertical-rl;margin-top:.5em;font-size:clamp(19px,3.3vh,38px);line-height:1.2;letter-spacing:.16em;text-shadow:0 0 8px #000}
.cc-place .cc-body{top:auto;bottom:37vh;display:block}
.cc-place h2{writing-mode:horizontal-tb;font-size:clamp(32px,3.6vw,64px)}
.cc-en{margin-top:.3em;font:500 clamp(15px,1.3vw,22px)/1.4 var(--type-body,sans-serif);text-shadow:0 1px 8px #000}
.cc-yield,#hud2,#hud{transition:opacity .6s}body:has(.cc-title) :is(.cc-yield,.groundShortcuts,#hud2,#hud){opacity:0!important;pointer-events:none;transition:none}
.cc-wait *{animation-play-state:paused!important}.cc-wait .cc-body{visibility:hidden}
.cc-live .cc-body{animation:ccOut var(--t) both}
.cc-ink{mask:linear-gradient(#000 40%,#0000 60%) 0 100%/100% 260% no-repeat;animation:ccInk 1.1s both cubic-bezier(.4,.1,.5,1)}
.cc-place .cc-ink{mask-image:linear-gradient(90deg,#000 40%,#0000 60%);mask-size:260% 100%;animation-name:ccInkX}
.cc-no.cc-ink{animation-delay:.1s}.cc h2.cc-ink{animation-delay:.35s}
@keyframes ccInk{from{mask-position:0 100%}to{mask-position:0 0}}
@keyframes ccInkX{from{mask-position:100% 0}to{mask-position:0 0}}
@keyframes ccDim{0%{opacity:0}8%{opacity:1}60%{opacity:.75}100%{opacity:0}}
@keyframes ccOut{0%,86%{opacity:1}100%{opacity:0}}
#brief.cc{z-index:30;pointer-events:auto;cursor:pointer}
#brief.cc .cc-dim,.cc-still .cc-dim{animation:none}.cc-still .cc-body{animation:none}
.cc-line{position:absolute;left:clamp(26px,8vw,170px);bottom:9.5vh;max-width:min(30em,84vw);margin:0;font:500 clamp(17px,1.5vw,25px)/1.6 var(--type-body,sans-serif);text-wrap:balance;text-shadow:0 1px 6px #000}
.cc-line span{display:inline-block}
.cc .launchPrompt{position:absolute;left:clamp(26px,8vw,170px);bottom:4vh;font:500 clamp(14px,1.1vw,18px)/1.4 var(--type-body,sans-serif);color:#cfc9bf}
.cc-still h2{font-size:min(17vh,calc(64vh / var(--n)),22vw)}
#intro.cc{z-index:7;background:#000;pointer-events:auto;cursor:pointer}
#intro.cc .cc-shot{position:absolute;inset:0;visibility:hidden}
#intro.cc .cc-shot.on{visibility:visible}
#intro.cc .cc-shot img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;object-position:68% 50%;filter:brightness(.86)}
#intro.cc .cc-shot.on img{animation:ccPush 6s both linear}
#intro.cc .cc-say{position:absolute;left:clamp(26px,8vw,170px);top:13vh;margin:0;writing-mode:vertical-rl;font-weight:400;font-size:clamp(34px,min(9.4vh,11vw),120px);line-height:1.42;letter-spacing:.03em;text-shadow:0 0 .22em #000c,0 0 .06em #0008}
#intro.cc .cc-say span{display:block;white-space:nowrap}
#intro.cc .on .cc-say span{animation-delay:calc(.25s + var(--i)*.5s)}
#intro.cc .skip{position:absolute;z-index:4;right:clamp(18px,3vw,56px);bottom:3.4vh;margin:0;font:500 clamp(13px,1vw,16px)/1 var(--type-body,sans-serif);letter-spacing:0;color:#d8d2c8;text-shadow:0 1px 5px #000}
@keyframes ccPush{from{transform:scale(1.02)}to{transform:scale(1.1)}}
@media (prefers-reduced-motion:reduce){.cc *{animation-duration:.01s!important;animation-delay:0s!important}.cc-live .cc-body,.cc-live .cc-dim{animation-duration:var(--t)!important}}
`;
let styled = false;
function style() { if (styled) return; styled = true; const s = document.createElement('style'); s.textContent = CSS; document.head.appendChild(s); }
const esc = (t) => String(t ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const clauses = (t) => t.replace(/.+?(?:[，。；：]|——|$)/g, '<span>$&</span>');   // 斷行只斷在標點
// 1～99 的國字數字
export const han = (n) => { const d = '〇一二三四五六七八九', t = Math.floor(n / 10), u = n % 10; return n < 10 ? d[n] : (t > 1 ? d[t] : '') + '十' + (u ? d[u] : ''); };
// 「第 2 章　封鎖線」→ { no: 2, name: '封鎖線' }；沒有章號就是地點名
export function splitTitle(big) { const m = /^(?:第\s*(\d+)\s*章|CHAPTER\s*(\d+))[\s\u3000]*(.+)$/.exec(big); return m ? { no: +(m[1] || m[2]), name: m[3] } : { no: 0, name: String(big) }; }
// 章號在右、章名在左，照直排的順序讀；地點名橫排，下面可以帶一行小字
export const titleHTML = ({ no, name, en, kicker }) => { const side = kicker ?? (no ? `第${han(no)}章` : '');
  return (side ? `<div class="cc-no cc-ink">${esc(side)}</div>` : '') + `<h2 class="cc-ink" style="--n:${Math.max(3, [...name].length)}">${esc(name)}</h2>` + (!no && !side && en ? `<div class="cc-en">${esc(en)}</div>` : ''); };
// 先把各章標題用到的字要好，進關時就是正確字體
export const warmTitles = (names) => { if (typeof document !== 'undefined') signFamily('brush', names.join('') + '第章關〇一二三四五六七八九十'); };

const brush = (el) => { for (const x of el.querySelectorAll('h2,.cc-no,.cc-say')) x.style.fontFamily = signFamily('brush', x.textContent); };
let live = null, timer = 0;
export function hideCard() { clearTimeout(timer); live?.remove(); live = null; }
// 大標題還在：劇情字幕先等著
export const titleShowing = () => !!live?.classList.contains('cc-title');
// 剛進關畫面會卡（載入、編譯）：連續幾格順了才開始演，最多等 5 秒
function whenSmooth(el, go) {
  const t0 = performance.now(); let last = t0, ok = 0;
  const step = () => { if (el !== live) return; const now = performance.now(); ok = now - last < 90 ? ok + 1 : 0; last = now; if (ok >= 5 || now - t0 > 5000) go(); else requestAnimationFrame(step); };
  requestAnimationFrame(step);
}
export function chapterCard(big, en, seconds = 4, clear = true) {
  if (typeof document === 'undefined' || !document.body?.appendChild) return null;
  style(); hideCard(); const T = splitTitle(big), el = document.createElement('div');
  el.className = 'cc cc-live cc-wait' + (T.no ? (clear ? ' cc-title' : '') : ' cc-place'); el.style.setProperty('--t', seconds + 's'); el.setAttribute('aria-live', 'polite');
  el.innerHTML = (T.no ? '<div class="cc-dim"></div>' : '') + `<div class="cc-body">${titleHTML({ ...T, en })}</div>`;
  brush(el);
  document.body.appendChild(el); live = el;
  whenSmooth(el, () => { el.classList.remove('cc-wait'); timer = setTimeout(() => { el.classList.remove('cc-title'); timer = setTimeout(hideCard, 550); }, seconds * 1000 - 550); }); return el;
}
export function briefCard(el, { no, name, en, line, prompt, kicker }) {
  style(); el.className = 'cc cc-live cc-still';
  el.innerHTML = `<div class="cc-dim"></div><div class="cc-body">${titleHTML({ no, name, en, kicker })}</div>${line ? `<p class="cc-line">${clauses(esc(line))}</p>` : ''}<div class="launchPrompt">${esc(prompt)}</div>`;
  brush(el);
}
// 開場：一個鏡頭一句話，直接切換；按任意鍵直接開始。cut＝每次換鏡頭時叫一聲（配音效）
export const preloadShots = (shots) => { if (typeof Image === 'undefined') return; for (const s of shots) { const i = new Image(); i.src = s.art; } };
export function prologue(el, shots, then, cut = () => {}) {
  style(); el.className = 'cc'; el.style.display = 'block';
  const HOLD = 3000, box = el.querySelector('#introText');
  box.innerHTML = shots.map((s) => `<div class="cc-shot"><img src="${esc(s.art)}" alt=""><p class="cc-say">${s.say.map((t, i) => `<span class="cc-ink" style="--i:${i}">${esc(t)}</span>`).join('')}</p></div>`).join('');
  brush(box);
  const cards = [...box.children], t0 = performance.now(); let i = -1, tm = 0, over = false;
  const finish = () => { if (over) return; over = true; clearTimeout(tm); el.style.display = 'none'; box.textContent = ''; removeEventListener('keydown', skip); el.removeEventListener('pointerdown', skip); then(); };
  const next = () => {
    cards[i]?.classList.remove('on'); if (++i >= cards.length) return finish();
    cards[i].classList.add('on'); cut(i); tm = setTimeout(next, HOLD + (i === cards.length - 1 ? 700 : 0));
  };
  const skip = () => { if (performance.now() - t0 > 350) finish(); };
  addEventListener('keydown', skip); el.addEventListener('pointerdown', skip);
  // 第一張圖備妥才開始，最多等 1.2 秒
  const first = box.querySelector('img'); let started = false; const start = () => { if (!started && !over) { started = true; next(); } };
  first?.decode?.().then(start, start); tm = setTimeout(start, 1200);
}
