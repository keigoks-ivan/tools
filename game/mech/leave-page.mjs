// 離開頁面就把顯示卡與大塊記憶體放掉。瀏覽器會把離開的整頁留在背景給「上一頁」用，
// 三部來回換幾次，舊頁面疊起來會讓分頁因記憶體不足當掉。
// scenes()：離開當下的場景清單；裡面的貼圖原檔與模型資料一起清空（頁面不會再畫）
export function releaseOnLeave(renderer, scenes = () => [], win = globalThis) {
  if (!win.addEventListener) return;
  let gone = false;
  const free = () => {
    if (gone) return; gone = true;
    try { renderer.setAnimationLoop?.(null); renderer.forceContextLoss(); renderer.dispose(); } catch {}
    try { for (const s of scenes()) s?.traverse(empty); } catch {}
  };
  win.addEventListener('pagehide', free);
  win.addEventListener('pageshow', (e) => { if (e.persisted) win.location.reload(); });   // 按上一頁回到留在背景的頁面：畫面已放掉，重新載入
}
function empty(o) {
  for (const m of [].concat(o.material || [])) for (const k in m) { const t = m[k]; if (t?.isTexture) t.image?.close?.(); }
  const g = o.geometry; if (!g) return;
  for (const a of [g.index, ...Object.values(g.attributes)]) { const b = a?.data || a; if (b?.array) b.array = b.array.subarray(0, 0).slice(); }
}
