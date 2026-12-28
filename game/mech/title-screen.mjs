// 讀取與標題畫面：讀取時主視覺隨進度亮起來，讀完融進即時畫面。版面在 title-visual.css。
import { signFamily } from './sign-type.mjs?v=3';
// 大標題字體：把會用到的字登記進去，並給樣式表用
export function titleType(...texts) {
  const stack = signFamily('title', texts.flat().join(''));
  globalThis.document?.documentElement?.style?.setProperty('--type-title', stack); return stack;
}
export function titleScreen() {
  const el = document.getElementById('title'), $ = (s) => el.querySelector(s), bar = $('#bar i'), status = $('#status'), pct = $('.title-pct'), art = $('.title-art');
  titleType($('.zh').textContent); let now = 0;
  const step = (p, text) => {
    now = Math.max(now, Math.min(1, p)); bar.style.width = (now * 100).toFixed(1) + '%'; pct.textContent = Math.round(now * 100); el.style.setProperty('--p', now.toFixed(3));
    if (text) status.textContent = text;
    return new Promise((r) => setTimeout(r, 20));   // 讓畫面先更新，再做下一段會卡住的工作
  };
  const ready = (text) => { step(1, text); el.classList.replace('loading', 'ready'); setTimeout(() => art?.remove(), 1800); };
  return { step, ready };
}
