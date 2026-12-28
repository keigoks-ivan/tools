// 本篇的耐打倍率：小兵照樣幾發就倒，大台的撐得久一點，斷手斷腿、處決才看得到。
//   外傳與前傳有自己的平衡（C.sturdy 是 false），不套用
export const STURDY = { grunt: 1.1, brawler: 1.45, heavy: 1.38, ace: 1.42, boss: 1.15 };
export const toughness = (C, kind) => C.sturdy ? STURDY[kind] || 1 : 1;
// 頭目：關卡資料裡的倍率 k，換成頭目那一級的耐打倍率
export function bossAP(C, e, k) { e.ap = e.apMax = Math.round(e.apMax / (e.tough || 1) * toughness(C, 'boss') * k); }
