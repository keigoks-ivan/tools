// 讀取與標題畫面：讀取時主視覺隨進度亮起來，讀完融進即時畫面。版面在 title-visual.css。
import { signFamily } from './sign-type.mjs?v=4';
// 大標題字體：把會用到的字登記進去，並給樣式表用
export function titleType(...texts) {
  const stack = signFamily('brush', texts.flat().join(''));
  globalThis.document?.documentElement?.style?.setProperty('--type-title', stack); return stack;
}
export function titleScreen() {
  const el = document.getElementById('title'), $ = (s) => el.querySelector(s), status = $('#status'), art = $('.title-art');
  titleType($('.zh').textContent); let now = 0, label = '讀取中';
  const step = (p, text) => {
    now = Math.max(now, Math.min(1, p)); el.style.setProperty('--p', now.toFixed(3));
    if (text) label = text; status.textContent = `${label}　${Math.round(now * 100)}%`;
    return new Promise((r) => setTimeout(r, 20));   // 讓畫面先更新，再做下一段會卡住的工作
  };
  const ready = () => { step(1); status.textContent = ''; el.classList.replace('loading', 'ready'); setTimeout(() => art?.remove(), 1800); };
  return { step, ready };
}
