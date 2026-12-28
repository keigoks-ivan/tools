// 招牌字體：照日本街上的習慣分類。毛筆＝居酒屋、蕎麥、旅館；明體＝飯店、百貨、事務所；圓體＝藥局、麵包、洗衣；
//   粗黑＝電器、停車場、不動產；POP＝拉麵、烤雞；UD 黑體＝車站、醫院、道路。
// 只下載實際寫到的字（登記過的字一起要一次）；載入前先用內建日文字型，載入後各張招牌重畫。
const FACES = {
  gothic: 'Noto Sans JP:wght@800', ud: 'BIZ UDPGothic:wght@700', road: 'M PLUS Rounded 1c:wght@800', round: 'Zen Maru Gothic:wght@900',
  heavy: 'Dela Gothic One', pop: 'Potta One', brush: 'Yuji Boku', mincho: 'Shippori Mincho B1:wght@800', title: 'Noto Serif TC:wght@900', prose: 'Noto Serif TC:wght@600',
};
const SANS = '"Noto Sans JP","Hiragino Kaku Gothic ProN","BIZ UDPGothic","Yu Gothic","Meiryo",sans-serif', SERIF = '"Hiragino Mincho ProN","Yu Mincho","BIZ UDPMincho",serif';
const BATCHES = 6, MORE = { title: 14 }, stacks = {}, wanted = {}, asked = {}, count = {}, redraws = new Set();
for (const k of Object.keys(FACES)) {
  stacks[k] = Array.from({ length: MORE[k] || BATCHES }, (_, i) => `"sign-${k}-${i}"`).join(',') + ',' + (k === 'title' || k === 'prose' ? '"Noto Serif TC","Songti TC","PMingLiU",serif' : k === 'mincho' || k === 'brush' ? SERIF : SANS);
  wanted[k] = new Set(); asked[k] = new Set(); count[k] = 0;
}
// 店名或業種 → 字體。排在前面的先算
const RULES = [
  ['road', /止まれ|徐行|駐車禁止|横断/],
  ['heavy', /駐車場|時計|貴金属|電機|家電|カメラ|カラオケ|30分|不動産|賃貸|売買|広告|ストア|^[質空P満]$/],
  ['pop', /ラーメン|営業中|焼鳥|牛丼|中華|料理|即日/],
  ['brush', /酒|そば|うどん|焼肉|炭火|波止場|波ノ音|はまかぜ|すき焼|六甲庵|旅館|食堂|銘|明治|神社|素泊|^[秋市祭]$/],
  ['mincho', /ホテル|HOTEL|港町$|呉服|百貨|DEPARTMENT|法律|税理|囲碁|将棋|バー|ミナト$|異人館|の館|の家|書籍|理容/],
  ['round', /薬局|くすり|処方|パン|喫茶|珈琲|青果|野菜|美容|整体|クリーニング|学習塾|歯科|自転車|修理|商店街|みなと|生命|この街|レジ|カット/],
  ['ud', /./],
];
export const signKind = (text) => RULES.find(([, r]) => r.test(String(text).replace(/\s/g, '')))?.[0] || 'ud';

let timer = 0;
export function signFont(kind, px, text, weight = 700) {
  const K = kind in stacks ? kind : 'ud';
  for (const ch of String(text)) if (ch.trim() && !asked[K].has(ch)) wanted[K].add(ch);
  if (wanted[K].size && !timer && typeof document !== 'undefined' && globalThis.FontFace && document.fonts?.add) timer = setTimeout(load, 40);
  return `${weight} ${px}px ${stacks[K]}`;
}
// 網頁文字用：登記要用的字，回傳 font-family
export const signFamily = (kind, text) => { signFont(kind, 10, text); return stacks[kind]; };
// 字型到齊時重畫；同一張圖只登記一次。
export function onSignType(redraw) { redraws.add(redraw); return redraw; }

async function load() {
  const jobs = Object.keys(FACES).filter(k => wanted[k].size && count[k] < (MORE[k] || BATCHES)).map(async (k) => {
    const chars = [...wanted[k]].slice(0, 420), id = count[k]++; for (const c of chars) { wanted[k].delete(c); asked[k].add(c); }
    const css = await (await fetch(`https://fonts.googleapis.com/css2?family=${FACES[k].replace(/ /g, '+')}&text=${encodeURIComponent(chars.join(''))}&display=swap`)).text();
    const url = css.match(/url\((https:\/\/fonts\.gstatic\.com\/[^)]+)\)/)?.[1]; if (!url) return false;
    const face = new FontFace(`sign-${k}-${id}`, `url(${url})`, { weight: '100 900' }); document.fonts.add(await face.load()); return true;
  });
  const got = await Promise.allSettled(jobs); timer = 0;
  if (got.some(r => r.value)) for (const f of redraws) f();
}
