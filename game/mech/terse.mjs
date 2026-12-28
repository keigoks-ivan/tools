// 無線電只留一句短話：玩的時候不讀長字，任務目標看左上提示和光標就夠
// 一批對白挑第一句 4–16 字的完整句子；沒有夠短的就整批不播。兩次之間至少隔 GAP 秒，免得一直跳字
export const GAP = 11, LONG = 16, HOLD = 2.3;
const size = (t) => t.replace(/[\s，。！？…、：；「」（）—]/g, '').length;
export function shortLine(lines) {
  for (const [who, text, now] of lines || []) for (const s of String(text).replace(/（[^）]*）/g, '').match(/[^。！？]+[。！？]*/g) || []) {
    const t = s.trim(), n = size(t);
    if (n >= 4 && n <= LONG) return [who, t, now];
  }
  return null;
}
