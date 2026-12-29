// 讀取與標題畫面：讀取時主視覺隨進度亮起來，讀完融進即時畫面。版面在 title-visual.css。
import { signFamily } from './sign-type.mjs?v=4';
// 大標題字體：把會用到的字登記進去，並給樣式表用
export function titleType(...texts) {
  const stack = signFamily('brush', texts.flat().join(''));
  globalThis.document?.documentElement?.style?.setProperty('--type-title', stack); return stack;
}
export function titleScreen() {
  const el = document.getElementById('title'), $ = (s) => el.querySelector(s), status = $('#status'), art = $('.title-art');
  // 暫停、結算的標題也用同一套字，換標題時補登記新的字
  const res = document.getElementById('resTitle'), rest = [...document.querySelectorAll('#pause h2,#result h2')].map((h) => h.textContent);
  if (res) new MutationObserver(() => titleType(res.textContent)).observe(res, { childList: true, characterData: true, subtree: true });
  titleType($('.zh').textContent, rest, '第關章失敗完成陣亡暫停蒼焰車隊倒沒了0123456789'); let now = 0, label = '讀取中';
  const step = (p, text) => {
    now = Math.max(now, Math.min(1, p)); el.style.setProperty('--p', now.toFixed(3));
    if (text) label = text; status.textContent = `${label}　${Math.round(now * 100)}%`;
    return new Promise((r) => setTimeout(r, 20));   // 讓畫面先更新，再做下一段會卡住的工作
  };
  const ready = () => { step(1); status.textContent = ''; el.classList.replace('loading', 'ready'); setTimeout(() => art?.remove(), 1800); };
  return { step, ready };
}
