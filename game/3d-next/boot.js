import { installGameGestures } from '../2d/touch-gestures.js';
import { assetPlan, createPreloader } from './preload.js?v=20261002bg8';
import { CHAPTERS } from './campaign.js?v=20261213a';

// 手機防誤觸縮放：連點放大、雙指縮放（iOS gesture*）一律擋下；萬一仍被放大，重設 viewport 讓畫面縮回原比例
installGameGestures(document.getElementById('game'));
for (const type of ['gesturestart', 'gesturechange', 'gestureend']) {
  document.addEventListener(type, event => { if (event.cancelable) event.preventDefault(); }, { passive: false });
}
const viewportMeta = document.querySelector('meta[name="viewport"]');
const baseViewport = viewportMeta?.getAttribute('content') || '';
function resetZoom() {
  if (!viewportMeta || !window.visualViewport || window.visualViewport.scale <= 1.01) return;
  viewportMeta.setAttribute('content', `${baseViewport},maximum-scale=1`);
  setTimeout(() => viewportMeta.setAttribute('content', baseViewport), 300);
}
window.visualViewport?.addEventListener('resize', resetZoom);

// 全螢幕（電腦版）：標題與 HUD 各一顆按鈕＋F 鍵；Esc 由瀏覽器處理。觸控裝置與不支援的瀏覽器不顯示。
// 進出全螢幕會觸發 window resize，battle.js 原本的 resize() 會重設畫布與鏡頭比例。
function setupFullscreenUi() {
  const root = document.documentElement;
  const request = root.requestFullscreen || root.webkitRequestFullscreen;
  const exit = document.exitFullscreen || document.webkitExitFullscreen;
  const enabled = document.fullscreenEnabled || document.webkitFullscreenEnabled;
  if (!request || !exit || !enabled || matchMedia('(pointer: coarse)').matches) return;
  const current = () => document.fullscreenElement || document.webkitFullscreenElement || null;
  const buttons = [document.getElementById('fullscreenToggle'), document.getElementById('fullscreenBtn')].filter(Boolean);
  const render = () => {
    const on = !!current();
    for (const button of buttons) {
      button.hidden = false;
      button.setAttribute('aria-pressed', String(on));
      button.setAttribute('aria-label', on ? '離開全螢幕' : '全螢幕');
    }
    document.querySelector('[data-fullscreen-help]')?.removeAttribute('hidden');
  };
  const flip = () => {
    const done = current() ? exit.call(document) : request.call(root);
    Promise.resolve(done).catch(() => {});   // 被瀏覽器拒絕（例如沒有使用者手勢）時保持原狀
  };
  for (const button of buttons) button.addEventListener('click', flip);
  window.addEventListener('keydown', event => {
    if (event.code !== 'KeyF' || event.repeat || event.ctrlKey || event.metaKey || event.altKey) return;
    if (event.target.closest?.('input, textarea, select')) return;
    flip();
  });
  document.addEventListener('fullscreenchange', render);
  document.addEventListener('webkitfullscreenchange', render);
  render();
}
setupFullscreenUi();

const startButton = document.getElementById('start');
const loadStatus = document.getElementById('loadstatus');
let loading = false;

// ?hero=vroid：有聲試作（audio.js，程式合成的原創配樂＋音效）；預設 Rumi 頁面不載入音訊、維持靜音
const params = new URLSearchParams(location.search);
const vroid = params.get('hero') !== 'rumi';   // 預設紫刃；?hero=rumi 為舊版靜音頁
// 預載器：標題畫面畫好後在背景下載開戰要用的檔案；判斷角色／關卡的規則與 battle.js 相同
const assets = createPreloader({
  plan: assetPlan({ hero: vroid ? 'vroid' : 'rumi', march: vroid && params.get('level') !== 'single' }),
  loadEngine: () => loadBattleModule().then(async module => { await module.loadLazyModules(); return module; }),
});
const loadBattleModule = () => import('./battle.js?v=20261213j');
if (params.has('debug')) window.__assets = assets;   // ?debug：各項下載／步驟的開始與完成時間（__assets.progress.items）
let audio = null;
const audioReady = vroid
  ? import('./audio.js?v=20260927a').then(({ createAudio }) => {
    // mp3 由預載器提供（開戰要用的檔案下載完才抓）；解碼仍在按下開始、解鎖音訊之後
    audio = createAudio({ baseUrl: '../assets/audio/march/', fetchImpl: (url, init) => assets.fetchAudio(url, init) });
    if (params.get('mute') === '1') audio.setMuted(true);
    if (params.has('debug')) window.__audio = audio;
    setupSoundUi();
    return audio;
  })
    .catch(error => { console.warn('audio unavailable', error); return null; })
  : Promise.resolve(null);

function setupSoundUi() {
  const toggle = document.getElementById('soundToggle');
  const hudButton = document.getElementById('soundBtn');
  const state = document.getElementById('soundState');
  const render = s => {
    for (const button of [toggle, hudButton]) {
      button.hidden = false;
      button.setAttribute('aria-pressed', String(s.muted));
      button.setAttribute('aria-label', s.muted ? '開啟聲音' : '靜音');
    }
    if (state) state.textContent = s.muted ? '已靜音（M）' : '聲音開（M）';
  };
  const flip = () => { audio.unlock(); audio.toggleMuted(); audio.ui(); };
  audio.subscribe(render);
  render(audio.state());
  toggle?.addEventListener('click', flip);
  hudButton?.addEventListener('click', flip);
  window.addEventListener('keydown', event => { if (event.code === 'KeyM' && !event.repeat) flip(); });
  document.addEventListener('click', event => { if (event.target.closest?.('#pauseBtn, #resume, #retry')) audio.ui(); });
}

// ---- 預載與進度條 ----
// 背景建好的戰場（createBattle）；失敗時清掉，按開始會重新下載失敗的檔案再建一次
let battlePromise = null, battleReady = false, prefetching = false;
// battle.js 的 import 圖：一次全部送出請求，不用等 battle.js 下載完才發現要抓 three.js（版本字串與 battle.js 相同，測試會比對）
const ENGINE_MODULES = ['../lib/three.module.js', '../lib/addons/loaders/GLTFLoader.js', '../lib/addons/utils/SkeletonUtils.js',
  '../2d/combat.js?v=20261002j', '../frame-pacing.js', './world.js', './oni.js?v=20261213d', './oni-art.js?v=20261213b', './touch-input.js',
  './battle-light.js', './battle-optics.js?v=20261213d', './boss-crest.js', './contact-shadows.js?v=20261213d', './field-map.js',
  ...(vroid ? ['./combat-fx.js?v=20261213b'] : []), ...(vroid && params.get('level') !== 'single' ? ['./march.js?v=20261213a', './chapter-sky.js?v=20261213c', './march-art.js?v=20261213c'] : [])];
function preloadModules() {
  for (const href of ENGINE_MODULES) {
    const link = document.createElement('link');
    link.rel = 'modulepreload';
    link.href = href;
    document.head.append(link);
  }
}
function prepare() {
  if (!prefetching) preloadModules();
  prefetching = true;
  assets.start();
  if (!battlePromise) {
    battlePromise = Promise.all([loadBattleModule(), audioReady])
      .then(([{ createBattle }]) => createBattle(document.getElementById('battle'), { audio, assets }));
    battlePromise.then(battle => {
      battleReady = true;
      // 還在標題畫面：趁空檔先編 shader、上傳貼圖（約 0.5～1 秒 CPU），按開始後就不用等
      if (!loading) setTimeout(() => { if (!loading) battle.warm?.(); }, 50);
    }, error => { battlePromise = null; if (!loading) console.warn('background preload failed; Start will retry', error); });
  }
  return battlePromise;
}
// 省流量模式不預載；其餘在標題畫面（含背景圖）載完、畫出第一格之後才開始，不跟標題搶頻寬
function schedulePrefetch() {
  if (navigator.connection?.saveData) return;
  const go = () => requestAnimationFrame(() => setTimeout(prepare, 0));
  if (document.readyState === 'complete') go(); else window.addEventListener('load', go, { once: true });
}

const panel = document.getElementById('loadPanel');
const stageText = panel?.querySelector('.load-stage');
const pctText = panel?.querySelector('.load-pct');
const bar = panel?.querySelector('.load-progress');
const barFill = bar?.querySelector('i');
let shownPct = -1, shownText = '';
function renderProgress() {
  const mode = document.body.dataset.mode;
  if (!panel || (mode !== 'title' && mode !== 'loading')) return false;
  const pct = Math.floor(assets.progress.display() * 100);
  panel.hidden = !prefetching;
  if (pct !== shownPct) {
    shownPct = pct;
    barFill.style.transform = `scaleX(${pct / 100})`;
    bar.setAttribute('aria-valuenow', String(pct));
    pctText.textContent = `${pct}%`;
  }
  const stage = assets.progress.stage();
  if (stageText.textContent !== stage) stageText.textContent = stage;
  let text = shownText;
  if (mode === 'loading') text = '載入完成後自動開始';
  else if (loadStatus.dataset.error) text = loadStatus.dataset.error;
  else if (battleReady) text = '已準備好，按下即可開始';
  else if (prefetching) text = `背景預載 ${pct}%，可直接開始`;
  if (text && text !== shownText) { shownText = text; loadStatus.textContent = text; }
  return true;
}
function progressLoop() { if (renderProgress()) requestAnimationFrame(progressLoop); }
const nextPaint = () => new Promise(resolve => requestAnimationFrame(() => setTimeout(resolve, 0)));

async function start() {
  if (loading) return;
  loading = true;
  // the Start click is the user gesture iOS / Android need: unlock synchronously, before any await
  audio?.unlock();
  audio?.ui();
  startButton.disabled = true;
  delete loadStatus.dataset.error;
  document.body.dataset.mode = 'loading';
  requestAnimationFrame(progressLoop);
  try {
    const battle = await prepare();
    audio?.unlock();   // no-op when already unlocked; covers a click that beat the audio module download
    // 最後一步（編 shader、畫第一格）會佔住主執行緒：先把「準備戰場」畫出來
    assets.progress.begin('start');
    renderProgress();
    await nextPaint();
    document.getElementById('title').hidden = true;
    document.body.dataset.mode = 'play';
    battle.configure?.({ character: selectedCharacter, chapter: selectedChapter });
    battle.start();
    assets.progress.complete('start');
  } catch (error) {
    console.error(error);
    loadStatus.dataset.error = '載入失敗，請檢查連線後重試。';
    document.body.dataset.mode = 'title';
    startButton.disabled = false;
    loading = false;
    requestAnimationFrame(progressLoop);
  }
}

let selectedCharacter = params.get('character') || 'violet';
let selectedChapter = Number(params.get('chapter')) || 0;
const loadout = document.getElementById('loadout');
const heroButtons = [...loadout.querySelectorAll('[data-character]')];
function selectCharacter(id) {
  selectedCharacter = heroButtons.some(button => button.dataset.character === id) ? id : 'violet';
  document.body.dataset.character = selectedCharacter;
  for (const button of heroButtons) button.setAttribute('aria-pressed', String(button.dataset.character === selectedCharacter));
}
selectCharacter(selectedCharacter);
const chapterSelect = document.getElementById('chapterSelect');
const fieldMode = params.get('level') === 'stronghold';
if (fieldMode) {
  document.getElementById('storyLink').removeAttribute('aria-current');
  document.getElementById('fieldLink').setAttribute('aria-current', 'page');
  document.getElementById('loadoutTitle').textContent = '烽火戰場';
  document.getElementById('fieldBrief').hidden = false;
  chapterSelect.hidden = document.querySelector('.chapter-label').hidden = true;
  document.querySelector('.loadout-note').textContent = '青旗為我軍　·　擊破守將後站進旗圈奪營　·　本陣失守即敗';
  document.querySelector('.hud-footer span:last-child').textContent = 'STRONGHOLD';
  document.getElementById('battle').setAttribute('aria-label', '3D 烽火戰場');
}
for (const link of document.querySelectorAll('.mode-choices a')) {
  link.addEventListener('click', event => {
    if (link.hasAttribute('aria-current')) { event.preventDefault(); return; }
    const url = new URL(link.href);
    url.searchParams.set('character', selectedCharacter);
    if (params.get('look') === 'real') url.searchParams.set('look', 'real');
    if (fieldMode && link.id === 'portraitLink') url.searchParams.set('level', 'stronghold');
    if (audio?.state().muted ?? params.get('mute') === '1') url.searchParams.set('mute', '1');
    else url.searchParams.delete('mute');
    if (params.has('debug')) url.searchParams.set('debug', '1');
    url.searchParams.set('chapter', selectedChapter);
    link.href = url.href;
  });
}
selectedChapter = Math.max(0, Math.min(CHAPTERS.length - 1, Math.floor(selectedChapter)));
chapterSelect.value = String(selectedChapter);
chapterSelect.addEventListener('change', () => { selectedChapter = Number(chapterSelect.value); });
for (const button of heroButtons) button.addEventListener('click', () => { selectCharacter(button.dataset.character); audio?.ui(); });
const campaignMode = vroid && params.get('level') !== 'single';
function openLoadout() {
  loadout.hidden = false;
  document.getElementById('deploy').focus({ preventScroll: true });
}
startButton.addEventListener('click', campaignMode ? openLoadout : start);
if (campaignMode && params.get('select') === '1') openLoadout();
document.getElementById('loadoutBack').addEventListener('click', () => { loadout.hidden = true; startButton.focus(); });
document.getElementById('chooseLoadout').addEventListener('click', () => {
  loading = false; startButton.disabled = false;
  document.getElementById('result').hidden = true;
  document.getElementById('title').hidden = false;
  document.body.dataset.mode = 'title';
  renderProgress();
  openLoadout();
});
document.getElementById('deploy').addEventListener('click', () => { loadout.hidden = true; start(); });
window.addEventListener('keydown', event => {
  if (loadout.hidden || event.repeat || event.target.closest?.('select')) return;
  const choice = { Digit1: 'violet', Digit2: 'azure', Digit3: 'amber', Digit4: 'jade' }[event.code];
  if (choice) selectCharacter(choice);
  if (event.code === 'Escape') { loadout.hidden = true; startButton.focus(); }
});
// 按開始時音訊模組若還沒下載完，改在下一次觸碰（仍是使用者手勢）時解鎖
audioReady.then(a => {
  if (!a || a.state().unlocked) return;
  const late = () => { if (!loading) return; a.unlock(); for (const t of ['pointerdown', 'touchend', 'click']) document.removeEventListener(t, late, true); };
  for (const t of ['pointerdown', 'touchend', 'click']) document.addEventListener(t, late, true);
});
requestAnimationFrame(progressLoop);
schedulePrefetch();
