// 章節開場畫面：電影字幕式的大標題，左側排版、上下黑邊，三部遊戲共用。
//   chapterCard＝進關時疊在畫面上，幾秒後自己退場，不擋操作；briefCard＝出擊前的整頁；prologue＝開場旁白，一次一句。
import { signFamily } from './sign-type.mjs?v=2';
const CSS = `
.cc{position:fixed;inset:0;z-index:6;pointer-events:none;color:#f4efe6;overflow:hidden;--t:4s;--hot:#ff9a3d}
.cc *{box-sizing:border-box}
.cc-bar{position:absolute;left:0;right:0;height:10.5vh;background:#000;animation:ccBar var(--t) both}
.cc-bar.t{top:0;--y:-101%}.cc-bar.b{bottom:0;--y:101%}
.cc-shade{position:absolute;inset:0;background:linear-gradient(90deg,rgba(3,5,8,.86),rgba(3,5,8,.6) 34%,rgba(3,5,8,0) 72%);animation:ccFade var(--t) both}
.cc-body{position:absolute;left:clamp(26px,7.4vw,150px);top:50%;transform:translateY(-54%);max-width:86vw}
.cc-ghost{position:absolute;left:-.09em;top:50%;transform:translateY(-52%);font:700 clamp(210px,43vh,520px)/.8 "Sortie Display",sans-serif;letter-spacing:-.03em;color:transparent;-webkit-text-stroke:1.5px rgba(255,214,170,.13);white-space:nowrap}
.cc-top{position:relative;display:flex;align-items:center;gap:.9em;font:700 clamp(15px,1.45vw,25px)/1 "Sortie Display",var(--type-body,sans-serif);letter-spacing:.26em;color:var(--hot);text-transform:uppercase}
.cc-top i{flex:none;width:clamp(30px,4vw,74px);height:3px;background:var(--hot);transform-origin:0 50%}
.cc h2{position:relative;margin:.24em 0 .2em -.04em;font-weight:900;font-size:clamp(46px,min(8.2vw,15.5vh),150px);line-height:1.12;letter-spacing:.1em;text-shadow:0 .04em .5em rgba(0,0,0,.75);white-space:nowrap}
.cc h2.long{font-size:clamp(38px,min(6.1vw,12.5vh),112px);letter-spacing:.06em}
.cc h2 span{display:inline-block}
.cc-en{position:relative;font:700 clamp(17px,1.75vw,31px)/1.25 "Sortie Display",sans-serif;letter-spacing:.42em;color:#d9d2c4;text-shadow:0 1px 8px #000}
.cc-place h2{font-size:clamp(30px,3.6vw,64px);letter-spacing:.12em}.cc-place .cc-en{letter-spacing:.16em;font-family:var(--type-body,sans-serif);font-size:clamp(15px,1.3vw,22px)}
.cc-place .cc-body{top:auto;bottom:37vh;transform:none}
body:has(.cc-bar) .groundShortcuts{opacity:0;pointer-events:none}.cc-yield,#hud2,#hud{transition:opacity .6s}body:has(.cc-title) :is(.cc-yield,#hud2,#hud){opacity:0!important;transition:none}
.cc-wait *{animation-play-state:paused!important}.cc-wait .cc-body,.cc-wait .cc-bar{visibility:hidden}
.cc-live .cc-body{animation:ccOut var(--t) both}
.cc-live .cc-top,.cc-live .cc-en{animation:ccIn .7s .25s both cubic-bezier(.2,.7,.2,1)}
.cc-live .cc-top i{animation:ccRule .8s .2s both cubic-bezier(.2,.7,.1,1)}.cc-live .cc-en{animation-delay:.85s}
.cc-live h2 span{animation:ccChar .75s calc(.38s + var(--i)*.075s) both cubic-bezier(.16,.8,.24,1)}
.cc-live .cc-ghost{animation:ccGhost var(--t) both linear}
@keyframes ccBar{0%{transform:translateY(var(--y))}12%,80%{transform:none}100%{transform:translateY(var(--y))}}
@keyframes ccFade{0%{opacity:0}10%,78%{opacity:1}100%{opacity:0}}
@keyframes ccOut{0%,80%{opacity:1}97%,100%{opacity:0}}
@keyframes ccIn{from{opacity:0;transform:translateX(-18px)}}
@keyframes ccRule{from{transform:scaleX(0)}}
@keyframes ccChar{from{opacity:0;transform:translateY(.16em) scale(1.12);filter:blur(9px)}}
@keyframes ccGhost{from{opacity:0;transform:translate(-26px,-52%)}25%{opacity:1}to{opacity:1;transform:translate(14px,-52%)}}
#brief.cc{z-index:30;pointer-events:auto;cursor:pointer}
#brief.cc .cc-shade{background:linear-gradient(90deg,rgba(3,5,8,.95),rgba(3,5,8,.8) 40%,rgba(3,5,8,.28) 74%,rgba(3,5,8,.12)),linear-gradient(0deg,rgba(3,5,8,.7),transparent 34%);animation:none}
#brief.cc .cc-bar{animation:none}
.cc-line{position:relative;margin:1.5em 0 0;max-width:24em;padding-left:.95em;border-left:3px solid var(--hot);font:600 clamp(18px,1.85vw,31px)/1.55 var(--type-body,sans-serif);color:#ece7dc;text-wrap:balance;text-shadow:0 1px 6px #000}
.cc-line span{display:inline-block}
.cc .launchPrompt{position:absolute;left:clamp(26px,7.4vw,150px);bottom:3.3vh;font:600 clamp(15px,1.35vw,21px)/1.4 var(--type-body,sans-serif);letter-spacing:.14em;color:#f1d3ae;animation:ccPulse 1.9s infinite ease-in-out}
@keyframes ccPulse{50%{opacity:.45}}
#intro.cc{z-index:7;background:radial-gradient(ellipse at 74% 78%,#2c150b 0,#120b0a 32%,#040506 70%);pointer-events:auto;cursor:pointer;text-align:left}
#intro.cc::after{content:"";position:absolute;inset:-12%;background:radial-gradient(ellipse at 78% 86%,rgba(255,122,44,.17),transparent 42%);animation:ccGlow 5s infinite alternate ease-in-out}
@keyframes ccGlow{to{opacity:.4;transform:translateX(-3%)}}
#intro.cc #introText{position:absolute;inset:0;max-width:none}
#intro.cc p{position:absolute;left:clamp(26px,9vw,180px);right:9vw;top:50%;margin:0;max-width:none;width:auto;transform:translateY(-50%);font-weight:600;font-size:clamp(25px,min(3.5vw,6.6vh),62px);line-height:1.72;letter-spacing:.05em;color:#f1ebdf;opacity:0;transition:opacity .75s,filter .75s;filter:blur(7px);text-shadow:0 2px 24px #000}
#intro.cc p.on{opacity:1;filter:none}#intro.cc p b{display:block;font-weight:inherit}#intro.cc p span{display:inline-block}
#intro.cc .cc-dots{position:absolute;z-index:1;left:clamp(26px,9vw,180px);bottom:9vh;display:flex;gap:10px}
#intro.cc .cc-dots i{width:clamp(26px,3.4vw,62px);height:3px;background:#ffffff26}#intro.cc .cc-dots i.on{background:#ff9a3d}
#intro.cc .skip{position:absolute;z-index:1;right:9vw;bottom:7.6vh;margin:0;font-size:clamp(14px,1.2vw,18px);letter-spacing:.1em;color:#a79c8d;opacity:1}
@media (max-width:700px){.cc h2,.cc h2.long{white-space:normal;font-size:clamp(36px,11.5vw,64px)}.cc-en{letter-spacing:.2em}}
@media (max-height:480px){.cc-bar{height:7vh}.cc-line{margin-top:.7em}}
@media (prefers-reduced-motion:reduce){.cc-live *{animation-duration:.01s;animation-delay:0s}.cc-live .cc-body,.cc-live .cc-shade,.cc-live .cc-bar{animation-duration:var(--t)}}
`;
let styled = false;
function style() { if (styled) return; styled = true; const s = document.createElement('style'); s.textContent = CSS; document.head.appendChild(s); }
const esc = (t) => String(t ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const clauses = (t) => t.replace(/.+?(?:[，。；：]|——|$)/g, '<span>$&</span>');   // 斷行只斷在標點
const pad = (n) => String(n).padStart(2, '0');
// 「第 2 章　封鎖線」→ { no: 2, name: '封鎖線' }；沒有章號就是地點名
export function splitTitle(big) { const m = /^(?:第\s*(\d+)\s*章|CHAPTER\s*(\d+))[\s\u3000]*(.+)$/.exec(big); return m ? { no: +(m[1] || m[2]), name: m[3] } : { no: 0, name: String(big) }; }
export const titleHTML = ({ no, name, en, kicker }) => (no ? `<div class="cc-ghost">${pad(no)}</div>` : '')
  + `<div class="cc-top"><i></i>${esc(kicker || (no ? `CHAPTER ${pad(no)}` : ''))}</div>`
  + `<h2${[...name].length > 5 ? ' class="long"' : ''}>${[...name].map((c, i) => `<span style="--i:${i}">${c === ' ' || c === '\u3000' ? '&ensp;' : esc(c)}</span>`).join('')}</h2>`
  + (en ? `<div class="cc-en">${esc(en)}</div>` : '');
// 先把各章標題用到的字要好，進關時就是正確字體
export const warmTitles = (names, prose = []) => { if (typeof document === 'undefined') return; signFamily('title', names.join('')); if (prose.length) signFamily('prose', prose.join('')); };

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
  el.innerHTML = (T.no ? `<div class="cc-shade"></div>${clear ? '<i class="cc-bar t"></i><i class="cc-bar b"></i>' : ''}` : '') + `<div class="cc-body">${titleHTML({ ...T, en })}</div>`;
  el.querySelector('h2').style.fontFamily = signFamily('title', T.name);
  document.body.appendChild(el); live = el;
  whenSmooth(el, () => { el.classList.remove('cc-wait'); timer = setTimeout(() => { el.classList.remove('cc-title'); timer = setTimeout(hideCard, 550); }, seconds * 1000 - 550); }); return el;
}
export function briefCard(el, { no, name, en, line, prompt, kicker }) {
  style(); el.className = 'cc cc-live';
  el.innerHTML = `<div class="cc-shade"></div><i class="cc-bar t"></i><i class="cc-bar b"></i><div class="cc-body" style="animation:none">${titleHTML({ no, name, en, kicker })}${line ? `<p class="cc-line">${clauses(esc(line))}</p>` : ''}</div><div class="launchPrompt">${esc(prompt)}</div>`;
  el.querySelector('h2').style.fontFamily = signFamily('title', name);
}
// 旁白：一次一句，按任何鍵直接開始
export function prologue(el, lines, then) {
  style(); el.className = 'cc'; el.style.display = 'block';
  const box = el.querySelector('#introText'), all = lines.join('');
  box.innerHTML = lines.map((t) => `<p>${esc(t).replace(/[^。]+。?/g, (s) => `<b>${clauses(s)}</b>`)}</p>`).join('') ; box.style.fontFamily = signFamily('prose', all);
  el.querySelector('.cc-dots')?.remove(); const dots = document.createElement('div'); dots.className = 'cc-dots'; dots.innerHTML = lines.map(() => '<i></i>').join(''); el.appendChild(dots);
  const ps = [...box.querySelectorAll('p')]; let i = -1, tm = 0, over = false; const t0 = performance.now();
  const finish = () => { if (over) return; over = true; clearTimeout(tm); el.style.display = 'none'; removeEventListener('keydown', skip); el.removeEventListener('pointerdown', skip); then(); };
  const next = () => { ps[i]?.classList.remove('on'); if (++i >= ps.length) return finish(); ps[i].classList.add('on'); dots.children[i].classList.add('on'); tm = setTimeout(next, 2100 + ps[i].textContent.length * 55); };
  const skip = () => { if (performance.now() - t0 > 350) finish(); };
  addEventListener('keydown', skip); el.addEventListener('pointerdown', skip); tm = setTimeout(next, 250);
}
