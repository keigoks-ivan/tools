// 離開頁面就把顯示卡與大塊記憶體放掉。瀏覽器會把離開的整頁留在背景給「上一頁」用，
// 三部來回換幾次，舊頁面疊起來會讓分頁因記憶體不足當掉。
export function releaseOnLeave(renderer, win = globalThis) {
  if (!win.addEventListener) return;
  let gone = false;
  const free = () => { if (gone) return; gone = true; try { renderer.setAnimationLoop?.(null); renderer.forceContextLoss(); renderer.dispose(); } catch {} };
  win.addEventListener('unload', () => {});              // 桌面瀏覽器看到這個就不會把頁面留在背景
  win.addEventListener('pagehide', free);
  win.addEventListener('pageshow', (e) => { if (e.persisted) win.location.reload(); });   // 還是被留住、又按上一頁回來：畫面已放掉，重新載入
}
