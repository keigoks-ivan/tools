// 讀取中有程式檔抓不到（網路或主機一時不通）：自動重讀一次，還是不行就請玩家按一下重試，不會停在 0% 不動
(() => {
  const key = 'load-retry', title = () => document.querySelector('#title.loading');
  let failed = false;
  const fail = () => {
    const el = title(); if (!el || failed) return; failed = true;
    let tried = true; try { tried = !!sessionStorage.getItem(key); sessionStorage.setItem(key, '1'); } catch {}
    if (!tried) { setTimeout(() => location.reload(), 1500); return; }
    el.querySelector('#status').textContent = '連線不穩，按一下重試';
    el.style.cursor = 'pointer'; addEventListener('pointerdown', () => location.reload(), { once: true }); addEventListener('keydown', () => location.reload(), { once: true });
  };
  addEventListener('error', (e) => { if (e.target?.tagName === 'SCRIPT' && e.target.type === 'module') fail(); }, true);
  addEventListener('unhandledrejection', (e) => { if (/dynamically imported module|Importing a module script failed/i.test(e.reason?.message || '')) fail(); });
  addEventListener('error', (e) => { if (/dynamically imported module|Importing a module script failed/i.test(e.message || '')) fail(); });
  // 讀成功就把記號清掉，下次出錯仍會自動重讀
  const done = setInterval(() => { if (document.querySelector('#title.ready')) { clearInterval(done); try { sessionStorage.removeItem(key); } catch {} } }, 1000);
})();
