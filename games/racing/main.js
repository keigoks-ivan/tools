import * as THREE from 'three';
import { createRenderPipeline } from './render-pipeline.js?v=apex-18';
import { TRACK, TRACKS } from './track.mjs?v=apex-21';
import { VEHICLES } from './vehicles.mjs?v=city-drive-17';
import { readLapRecord, writeLapRecord, lapRecordTrackId } from './records.mjs?v=city-drive-17';
import { createDrivingState, resetDriving, stepDriving } from './physics.mjs?v=apex-21';
import { createCar } from './car.js?v=apex-20';
import { createWorld } from './world.js?v=apex-22';
import { createRace, stepRace, standings } from './race.mjs?v=apex-21';
import { createProductionCar } from './cars-production.js?v=apex-20';
import { installTouchControls } from './touch-controls.mjs?v=city-drive-17';
import { createTiltSteering } from './tilt-steering.mjs?v=city-drive-17';
import { createRacingAudio } from './audio.mjs?v=city-drive-17';
import { createCockpit } from './cockpit.js?v=city-drive-17';
import { getSeasons, getSeason, defaultSeason } from './seasons.mjs?v=city-drive-17';
import { roadPose } from './road-pose.mjs?v=city-drive-17';

const $ = id => document.getElementById(id);
const clamp = THREE.MathUtils.clamp;
const mobile = matchMedia('(pointer: coarse), (max-height:540px) and (max-width:1100px)').matches || innerWidth < 760;
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
let orbit = -.87, elevation = .18, orbitDrag = null;
let track = TRACKS.taipei || TRACK, vehicle = VEHICLES.porsche911gt3rs || VEHICLES.ferrari458;
let seasonId = '', season = defaultSeason(track), drivingVehicle = vehicle;
const state = createDrivingState(track);
let race = null, opponentModels = [];
const held = new Set(), touches = { steer: 0, throttle: 0, brake: 0, handbrake: 0 };
const paints = { ivory: '#ebece9', graphite: '#4c555e', red: '#e32112', blue: '#1456c4', yellow: '#ffb00a', green: '#146155' };
let renderer, renderPipeline, world, camera, cockpit, car, ghost, touchControls, tilt;
let active = false, paused = false, ready = false, view = 0, elapsed = 0, last = 0, accumulator = 0, lastHUD = 0;
let sound = true, musicVolume = .55, effectsVolume = .8, audio, toastTimer, lastPadButtons = [], averageFrame = 16, quality = 'medium';
let lapSamples = [], bestGhost = [], ghostCursor = 0, lastSample = 0, bestStored = null, paint = 'signature';
const lastCarPosition = new THREE.Vector3(), cameraShift = new THREE.Vector3();
const cameraPosition = new THREE.Vector3(), cameraTarget = new THREE.Vector3();
const forward = new THREE.Vector3(), right = new THREE.Vector3(), desiredPosition = new THREE.Vector3(), desiredTarget = new THREE.Vector3();
try {
  const settings = JSON.parse(localStorage.getItem('apex.settings.v1') || '{}');
  if (TRACKS[settings.track]) track = TRACKS[settings.track];
  if (VEHICLES[settings.vehicle]) vehicle = VEHICLES[settings.vehicle];
  if (typeof settings.season === 'string') seasonId = settings.season;
  if (['easy','normal','hard'].includes(settings.mode)) $('race-mode').value = settings.mode;
  if ([1,2,3].includes(settings.laps)) $('race-laps').value = settings.laps;
  if (Object.hasOwn(paints, settings.paint)) paint = settings.paint;
  if (['auto', 'high', 'medium', 'low'].includes(settings.quality)) $('quality').value = settings.quality;
  if (typeof settings.assist === 'boolean') $('assist').checked = settings.assist;
  if (typeof settings.sound === 'boolean') sound = settings.sound;
  if (Number.isFinite(settings.musicVolume)) musicVolume = clamp(settings.musicVolume, 0, 1);
  if (Number.isFinite(settings.effectsVolume)) effectsVolume = clamp(settings.effectsVolume, 0, 1);
} catch {}
season = getSeason(track, seasonId); drivingVehicle = { ...vehicle, grip: vehicle.grip * season.grip };
resetDriving(state, track); loadRecord();
function recordTrackId() { return lapRecordTrackId(track, season.id, defaultSeason(track).id); }
function loadRecord() {
  bestStored = null; bestGhost = []; ghostCursor = 0;
  try { const saved = readLapRecord(localStorage, recordTrackId(), vehicle.id); bestStored = saved.best; bestGhost = saved.ghost; } catch {}
  state.bestLap = bestStored;
}
function formatTime(seconds) {
  if (!Number.isFinite(seconds)) return '—';
  const ms = Math.floor(seconds * 1000), minutes = Math.floor(ms / 60000);
  return `${String(minutes).padStart(2, '0')}:${String(Math.floor(ms / 1000) % 60).padStart(2, '0')}.${String(ms % 1000).padStart(3, '0')}`;
}
function toast(text) {
  clearTimeout(toastTimer); $('toast').textContent = text; $('toast').hidden = false;
  toastTimer = setTimeout(() => { $('toast').hidden = true; }, 3600);
}
function clearInput() {
  held.clear(); touches.steer = touches.throttle = touches.brake = touches.handbrake = 0;
  touchControls?.clear();
  tilt?.recalibrate();
  $('tilt-wheel').style.transform = 'rotate(0deg)';
}
function saveSettings() {
  try { localStorage.setItem('apex.settings.v1', JSON.stringify({ paint, quality: $('quality').value, assist: $('assist').checked, track: track.id, vehicle: vehicle.id, season: season.id, sound, musicVolume, effectsVolume, mode: $('race-mode').value, laps: Number($('race-laps').value) })); } catch {}
}
function racing() { return $('race-mode').value !== 'solo'; }
function startLabel() {
  if (racing()) return active ? '繼續比賽' : '開始比賽 · 5 車';
  return active ? '繼續駕駛' : '開始駕駛';
}
function updateSelectionUI() {
  $('track-select').value = track.id; $('car-select').value = vehicle.id;
  $('season-select').replaceChildren(...getSeasons(track).map(item => {
    const option = document.createElement('option'); option.value = item.id;
    option.textContent = `${item.label} · ${item.temperature}°C`; return option;
  }));
  $('season-select').value = season.id; $('season-description').textContent = season.description;
  $('track-name').textContent = track.name; $('track-label').textContent = track.label;
  $('track-description').textContent = `${(track.length / 1000).toFixed(2)} km · ${track.description}`;
  const cars = $('car-select');
  $('car-index').textContent = String(cars.selectedIndex + 1).padStart(2, '0') + ' / ' + cars.length;
  $('car-name').textContent = vehicle.shortName;
  $('car-name').classList.toggle('long-name', vehicle.shortName.length > 12);
  $('car-description').textContent = vehicle.description;
  $('race-quick').hidden = racing(); $('race-laps').disabled = !ready || !racing();
  $('session-label').textContent = `${track.name} · ${season.label} · ${racing() ? 'GRID RACE' : 'TIME ATTACK'}`;
  $('scene-track-name').textContent = track.name; $('scene-track-label').textContent = `${track.label} / ${season.label} / ${racing() ? '電腦競賽' : '計時練習'}`;
  $('map-label').textContent = `${track.name} / ${track.label}`;
  $('track-map').setAttribute('aria-label', `${track.label}地圖與車輛位置`);
  renderer?.domElement.setAttribute('aria-label', `${track.label}即時 3D 畫面`);
}
function prepareSelectionUI() {
  for (const [id, items] of [['track-select', TRACKS], ['car-select', VEHICLES]]) {
    $(id).replaceChildren(...Object.values(items).map(item => {
      const option = document.createElement('option'); option.value = item.id;
      option.textContent = item.label || item.name;
      return option;
    }));
  }
  updateSelectionUI();
  const credits = $('vehicle-credits');
  const production = document.createElement('div'); production.className = 'credit-item';
  const heading = document.createElement('h3'); heading.textContent = '市售跑車與城市賽道';
  const text = document.createElement('p');
  text.textContent = '新增跑車依車廠尺寸與外形資料製作原創 3D 模型；操控參數為遊戲調校。城市依真實地標與街景特色製作，路線為競速改編布局。本遊戲為獨立作品。';
  const sources = document.createElement('p');
  for (const [href, label] of [
    ['./assets/PRODUCTION-CARS.md', '車款資料來源'], ['./assets/COCKPIT-REFERENCES.md', '駕駛艙參考'],
    ['./assets/CITY-SOURCES.md', '城市與地標'], ['./assets/CITY-PHOTO-SOURCES.md', '19 座城市全景照片與授權'],
    ['./assets/CITY-STREET-REFERENCES.md', '當地街景'], ['./assets/FACADE-REFERENCES.md', '建築立面'],
    ['./assets/SCENIC-REFERENCES.md', '原創賽道參考'], ['./assets/SEASONS.md', '季節資料來源'],
  ]) {
    const link = document.createElement('a'); link.href = href; link.target = '_blank'; link.rel = 'noopener noreferrer'; link.textContent = `${label} ↗`;
    sources.append(link, '　');
  }
  production.append(heading, text, sources); credits.replaceChildren(production);
}
function setSelectionLoading(loading) {
  $('previous-car').disabled = $('next-car').disabled = loading;
  $('race-mode').disabled = $('race-quick').disabled = loading; $('race-laps').disabled = loading || !racing();
  ready = !loading; $('track-select').disabled = $('car-select').disabled = $('season-select').disabled = $('start-button').disabled = loading;
  $('loading').hidden = !loading; $('start-label').textContent = loading ? '正在準備…' : startLabel();
}
function clearGhost() {
  if (!ghost) return;
  world.scene.remove(ghost);
  const materials = new Set(); ghost.traverse(node => { if (node.isMesh) materials.add(node.material); });
  materials.forEach(material => material.dispose()); ghost = null;
}
function applyPaint() {
  const color = paints[paint] || car.signaturePaint;
  car.setPaint(color); cockpit.setPaint(color);
  document.querySelectorAll('[data-paint]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.paint === paint)));
}
function setCarCityReflections() {
  car.setWetness(season.wet * (1 - season.snow));
  car.group.traverse(node => {
    for (const mat of Array.isArray(node.material) ? node.material : [node.material]) {
      if (!mat?.isMeshPhysicalMaterial || !mat.clearcoat || mat.emissiveIntensity > 1) continue;
      mat.userData.skyEnvMapIntensity ??= mat.envMapIntensity;
      mat.envMap = world.reflections || null;
      mat.envMapIntensity = world.reflections ? (mat.name === 'body-paint' ? 1.38 : .88) : mat.userData.skyEnvMapIntensity;
      mat.needsUpdate = true;
    }
  });
}
async function changeSelection() {
  if (!ready) return;
  const nextTrack = TRACKS[$('track-select').value], nextVehicle = VEHICLES[$('car-select').value];
  const nextSeason = getSeason(nextTrack, $('season-select').value);
  if (!nextTrack || !nextVehicle || (nextTrack === track && nextVehicle === vehicle && nextSeason === season)) return;
  setPaused(true); setSelectionLoading(true);
  $('loading-label').textContent = `正在準備 ${nextTrack.label} · ${nextVehicle.name}…`;
  const results = await Promise.allSettled([
    nextTrack === track && nextSeason === season ? world : createWorld(renderer, { mobile, track: nextTrack, season: nextSeason }),
    nextVehicle === vehicle ? car : createCar({ renderer, mobile, vehicle: nextVehicle.id }),
  ]);
  if (results.some(result => result.status === 'rejected')) {
    if (results[0].status === 'fulfilled' && results[0].value !== world) results[0].value.dispose();
    if (results[1].status === 'fulfilled' && results[1].value !== car) results[1].value.dispose();
    results.filter(result => result.status === 'rejected').forEach(result => console.error('Selection could not load:', result.reason));
    updateSelectionUI(); setSelectionLoading(false); toast('賽道或車輛載入失敗，請再選一次。'); return;
  }
  const previousWorld = world, previousCar = car;
  clearRace(); clearGhost(); previousWorld.scene.remove(previousCar.group);
  world = results[0].value; car = results[1].value; track = nextTrack; vehicle = nextVehicle;
  season = nextSeason; drivingVehicle = { ...vehicle, grip: vehicle.grip * season.grip };
  world.scene.add(car.group, camera); applyPaint();
  setCarCityReflections();
  if (previousWorld !== world) previousWorld.dispose();
  if (previousCar !== car) previousCar.dispose();
  active = false; resetDriving(state, track); state.rpm = vehicle.idle; loadRecord(); createGhost();
  lapSamples = []; lastSample = 0; clearInput(); view = 0; accumulator = 0; last = 0;
  $('camera-button').setAttribute('aria-label', '切換鏡頭（C）');
  $('menu').hidden = false; $('hud').hidden = $('touch-controls').hidden = true; document.body.classList.remove('is-driving');
  updateSelectionUI(); configureQuality(); updateCamera(1, true); world.update(state, elapsed, camera, vehicle); updateHUD();
  setPaused(false); setSelectionLoading(false); saveSettings();
}
function softwareRenderer() {
  try { const gl = renderer.getContext(), extension = gl.getExtension('WEBGL_debug_renderer_info'); return !!extension && /swiftshader|llvmpipe|software/i.test(gl.getParameter(extension.UNMASKED_RENDERER_WEBGL)); } catch { return false; }
}
function configureQuality() {
  const software = softwareRenderer(), automatic = $('quality').value === 'auto';
  const limited = mobile || renderer.capabilities.maxTextureSize < 8192 || (navigator.deviceMemory && navigator.deviceMemory <= 4);
  quality = automatic ? (software ? 'low' : limited ? 'medium' : 'high') : $('quality').value;
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, software && automatic ? .85 : quality === 'high' ? 1.65 : quality === 'medium' ? 1.2 : .8));
  renderer.shadowMap.enabled = quality !== 'low'; world?.setQuality(quality); renderPipeline?.setQuality(quality); resize(); saveSettings();
  $('render-device').textContent = `${software ? '軟體繪圖' : 'GPU · WebGL 2'} · ${automatic ? '自動畫質' : { high: '高畫質', medium: '標準畫質', low: '效能優先' }[quality]}`;
}
function resize() {
  if (!renderer) return;
  renderer.setSize(innerWidth, innerHeight); renderPipeline?.resize(innerWidth * renderer.getPixelRatio(), innerHeight * renderer.getPixelRatio()); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
}
function setPaused(next) {
  paused = !!next; clearInput(); accumulator = 0;
  $('race-restart').hidden = !race;
  $('pause-overlay').hidden = !active || !paused || !$('menu').hidden || [...document.querySelectorAll('dialog')].some(d => d.open);
  $('pause-button').setAttribute('aria-pressed', String(paused));
  updateAudio();
}
function showMenu() {
  if (!ready) return;
  setPaused(true); $('menu').hidden = false; $('hud').hidden = true; $('touch-controls').hidden = true;
  document.body.classList.remove('is-driving'); $('pause-overlay').hidden = true;
  $('start-label').textContent = startLabel();
  updateCamera(1, true);
}
function clearRace() {
  for (const model of opponentModels) { model.group.removeFromParent(); model.dispose(); }
  opponentModels = []; race = null;
  $('race-signal').hidden = true; $('hud').classList.remove('racing');
}
function changeMode() {
  if (!ready) return;
  active = false; clearRace(); clearInput(); resetDriving(state, track);
  state.rpm = vehicle.idle; state.bestLap = bestStored;
  updateSelectionUI(); $('start-label').textContent = startLabel(); saveSettings();
}
function startRace() {
  race = createRace(track, state, vehicle, $('race-mode').value, Number($('race-laps').value), season.grip);
  if (!opponentModels.length) opponentModels = race.rivals.map(driver => {
    const model = createProductionCar({ mobile: true, vehicle: driver.id });
    model.setPaint(driver.color);
    model.group.traverse(node => {
      if (!node.isMesh) return;
      if (node.material.name === 'body-paint' && world.reflections) node.material.envMap = world.reflections;
      if (mobile) node.castShadow = false;
    });
    world.scene.add(model.group); return model;
  });
  $('hud').classList.add('racing');
  $('toast').hidden = true;
}
function updateOpponents(dt) {
  const signal = $('race-signal');
  signal.hidden = race.time > 1 || paused;
  if (!signal.hidden) {
    signal.textContent = race.countdown > 0 ? Math.ceil(race.countdown) : 'GO';
    signal.classList.toggle('go', race.countdown <= 0);
  }
  opponentModels.forEach((model, i) => {
    const p = race.rivals[i], dx = p.x - state.x, dz = p.z - state.z;
    const behind = dx * Math.sin(state.heading) + dz * Math.cos(state.heading);
    const obstruction = view === 0 && behind < -2 && Math.abs(dx * Math.cos(state.heading) - dz * Math.sin(state.heading)) < 1.35;
    model.group.visible = $('menu').hidden && !obstruction && Math.hypot(dx,dz) < (mobile ? 145 : 245) && p.distance < race.target + 65;
    if (!model.group.visible) return;
    const pose = roadPose(p.heading, p.roadHeading, p.roadSlope);
    model.group.position.set(p.x, p.y + .04, p.z); model.group.rotation.set(pose.pitch, p.heading, pose.roll, 'YXZ');
    model.update(p, dt);
  });
}
function startDriving(restart = false) {
  if (!ready) return;
  unlockAudio();
  if (!active || restart) {
    resetDriving(state, track); state.rpm = vehicle.idle; state.bestLap = bestStored; lapSamples = [[0, state.x, state.y, state.z, state.heading, state.s]]; lastSample = 0; ghostCursor = 0;
    if (racing()) startRace();
  }
  active = true; $('menu').hidden = true; $('hud').hidden = false; $('touch-controls').hidden = false;
  document.body.classList.add('is-driving'); setPaused(false);
  [...document.querySelectorAll('dialog')].forEach(d => { if (d.open) d.close(); });
  cameraPosition.copy(desiredPosition); updateCamera(1, true); $('start-button').blur();
  updateHUD();
  if (race) return;
  toast(tilt?.enabled ? '傾斜手機轉向；手煞車甩尾，停下後持續按煞車可倒車。' : mobile ? '按手煞車甩尾；停下後持續按煞車可倒車。' : 'Space 手煞車甩尾；停下後持續按 S／↓ 可倒車。');
}
function resetOnTrack() {
  if (!active || paused) return;
  if (race) {
    if (race.countdown > 0) return;
    const p = track.sample(state.s);
    const offset = clamp(state.offset, -track.width * .3, track.width * .3);
    state.x = state._lastX = p.x + p.nx * offset; state.z = state._lastZ = p.z + p.nz * offset;
    state.heading = state.roadHeading = p.heading; state.offset = offset;
    state.vx = state.vz = state.speed = state.yawRate = state.steering = state._lastSpeed = 0;
    state.reverse = false; state.gear = 1; clearInput(); updateCamera(1, true);
    return;
  }
  const best = state.bestLap, previousLap = state.lap;
  resetDriving(state, track); state.rpm = vehicle.idle; state.bestLap = best; state.lap = previousLap; state.invalidLap = true;
  lapSamples = [[0, state.x, state.y, state.z, state.heading, state.s]]; lastSample = 0; ghostCursor = 0; clearInput(); updateCamera(1, true);
  toast('已回到起點；這一圈不計入最佳圈速。');
}
function cycleCamera() {
  if (!$('menu').hidden) { orbit += Math.PI / 2; updateCamera(1, true); return; }
  view = (view + 1) % 4;
  $('camera-button').setAttribute('aria-label', ['追車視角', '引擎蓋視角', '高位追車視角', '駕駛艙視角'][view]);
  toast(['追車視角', '引擎蓋視角', '高位追車視角', '駕駛艙視角'][view]); updateCamera(1, true);
}
function openDialog(id) {
  if (active) setPaused(true); $(id).showModal(); $('pause-overlay').hidden = true;
}
function closeDialog(id) {
  $(id).close(); if (active && $('menu').hidden) setPaused(false);
}
function updateCamera(dt, snap = false) {
  if (!camera || !car) return;
  const grade = roadPose(state.heading, state.roadHeading, state.roadSlope).grade;
  const menuOpen = !$('menu').hidden;
  forward.set(Math.sin(state.heading), !menuOpen && (view === 1 || view === 3) ? grade : 0, Math.cos(state.heading)); right.set(forward.z, 0, -forward.x);
  let menuFov;
  if (menuOpen) {
    const portrait = innerWidth <= 720 && innerHeight > innerWidth;
    const angle = orbit + (reducedMotion.matches || orbitDrag ? 0 : Math.sin(elapsed * .16) * .048);
    const { length, height } = car.dimensions;
    const distance = Math.min(length * 1.75, track.wallOffset - .85);
    const panel = portrait ? 0 : clamp(410 / innerWidth, .26, .46);
    const span = Math.max((length + .65) / ((1 - panel) * .86 * camera.aspect), height * 2.5);
    menuFov = THREE.MathUtils.radToDeg(2 * Math.atan(span / (2 * distance)));
    desiredTarget.set(state.x, state.y + height * .52, state.z);
    const radius = Math.cos(elevation) * distance;
    desiredPosition.copy(desiredTarget).addScaledVector(right, Math.sin(angle)*radius).addScaledVector(forward, -Math.cos(angle)*radius);
    desiredPosition.y += Math.sin(elevation) * distance;
    camera.setViewOffset(innerWidth, innerHeight, -innerWidth * panel * .5, innerHeight * (portrait ? .235 : .018), innerWidth, innerHeight);
  } else if (view === 3) {
    desiredPosition.set(state.x, state.y + car.dimensions.height * .75 + .05, state.z).addScaledVector(forward, .1);
    desiredTarget.copy(desiredPosition).addScaledVector(forward, 60); desiredTarget.y -= .5;
  } else if (view === 1) {
    desiredPosition.set(state.x, state.y + Math.max(1.25, car.dimensions.height * .88), state.z).addScaledVector(forward, car.dimensions.length * .29);
    desiredTarget.copy(desiredPosition).addScaledVector(forward, 60); desiredTarget.y -= .6;
  } else if (view === 2) {
    desiredPosition.set(state.x, state.y + 10, state.z).addScaledVector(forward, -15);
    desiredTarget.set(state.x, state.y + 1, state.z).addScaledVector(forward, 10);
  } else {
    const distance = car.dimensions.length * .5 + 4.58 + Math.max(0, 1 - camera.aspect)*3.8;
    desiredPosition.set(state.x, state.y + 2.10 + Math.max(0, car.dimensions.height - 1.35), state.z).addScaledVector(forward, -distance - state.speed * .009);
    if (race && !reducedMotion.matches) {
      const launch = 1 - THREE.MathUtils.smoothstep(race.time,0,2.6);
      desiredPosition.y += launch * .78;
      desiredPosition.addScaledVector(forward, -launch * 1.05);
    }
    desiredTarget.set(state.x, state.y + .94, state.z).addScaledVector(forward, 9 + state.speed * .08);
  }
  if (!menuOpen) {
    // Leave space for the touch controls and speedometer in portrait.
    if (view === 0 && camera.aspect < 1 && mobile) {
      const lift = innerHeight < 640 ? .157 : .115;
      camera.setViewOffset(innerWidth,innerHeight,0,innerHeight*lift,innerWidth,innerHeight);
    } else if (camera.view?.enabled) camera.clearViewOffset();
  }
  // Smooth heading changes without pulling the camera away as speed increases.
  if (!snap && !menuOpen) {
    cameraShift.set(state.x, state.y, state.z).sub(lastCarPosition);
    cameraPosition.add(cameraShift); cameraTarget.add(cameraShift);
  }
  lastCarPosition.set(state.x, state.y, state.z);
  const smoothing = snap || menuOpen || view === 3 ? 1 : 1 - Math.exp(-dt * (view === 1 ? 18 : 8));
  cameraPosition.lerp(desiredPosition, smoothing); cameraTarget.lerp(desiredTarget, smoothing);
  camera.position.copy(cameraPosition); camera.lookAt(cameraTarget);
  const fov = menuOpen ? menuFov : view === 3 ? 72 : view === 1 ? 67 : (view === 2 ? 58 : 54) + Math.min(8, state.speed * .16);
  camera.fov = THREE.MathUtils.lerp(camera.fov, fov, snap ? 1 : Math.min(1, dt * 4)); camera.updateProjectionMatrix();
}
function inputState(dt) {
  let steer = Number(held.has('KeyD') || held.has('ArrowRight')) - Number(held.has('KeyA') || held.has('ArrowLeft'));
  let throttle = Number(held.has('KeyW') || held.has('ArrowUp')), brake = Number(held.has('KeyS') || held.has('ArrowDown')), handbrake = Number(held.has('Space'));
  const pad = navigator.getGamepads?.()[0];
  if (pad) {
    if (Math.abs(pad.axes[0]) > .08) steer = pad.axes[0];
    throttle = Math.max(throttle, pad.buttons[7]?.value || 0); brake = Math.max(brake, pad.buttons[6]?.value || 0); handbrake = Math.max(handbrake, pad.buttons[1]?.value || 0);
    if (pad.buttons[3]?.pressed && !lastPadButtons[3]) cycleCamera();
    if (pad.buttons[9]?.pressed && !lastPadButtons[9] && active && $('menu').hidden && ![...document.querySelectorAll('dialog')].some(d => d.open)) setPaused(!paused);
    lastPadButtons = pad.buttons.map(b => b.pressed);
  }
  const tiltInput = active && !paused ? (tilt?.sample(dt) || 0) : 0;
  $('tilt-wheel').style.transform = `rotate(${tiltInput * 45}deg)`;
  // Positive yaw turns toward +X; viewed along +Z, the driver's right is -X.
  return { steer: -(touches.steer || steer || tiltInput), throttle: Math.max(throttle, touches.throttle), brake: Math.max(brake, touches.brake), handbrake: Math.max(handbrake, touches.handbrake), stability: $('assist').checked };
}
function drawMap() {
  const canvas = $('track-map'), ctx = canvas.getContext('2d'), w = canvas.width, h = canvas.height;
  const { minX, maxX, minZ, maxZ } = track.bounds;
  const scale = Math.min((w - 30) / (maxX - minX), (h - 22) / (maxZ - minZ));
  const px = x => w / 2 + (x - (maxX + minX) / 2) * scale, py = z => h / 2 - (z - (maxZ + minZ) / 2) * scale;
  ctx.clearRect(0, 0, w, h); ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  for (const [width, color] of [[7, 'rgba(8,15,22,.75)'], [3, 'rgba(248,248,238,.92)']]) {
    ctx.lineWidth = width; ctx.strokeStyle = color; ctx.beginPath(); track.samples.forEach((p, i) => { if (i === 0) ctx.moveTo(px(p.x), py(p.z)); else ctx.lineTo(px(p.x), py(p.z)); }); ctx.closePath(); ctx.stroke();
  }
  const start = track.spawn; ctx.fillStyle = '#e6d7b2'; ctx.fillRect(px(start.x) - 4, py(start.z) - 1, 8, 2);
  if (race) for (const driver of race.rivals) {
    if (driver.finish !== null) continue;
    ctx.fillStyle = driver.color; ctx.strokeStyle = '#121b23'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(px(driver.x),py(driver.z),5.5,0,Math.PI*2); ctx.fill(); ctx.stroke();
  }
  ctx.save(); ctx.translate(px(state.x), py(state.z)); ctx.rotate(state.heading);
  ctx.fillStyle = '#ffc45c'; ctx.strokeStyle = '#14191c'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(0,-11); ctx.lineTo(8,8); ctx.lineTo(0,5); ctx.lineTo(-8,8); ctx.closePath();
  ctx.stroke(); ctx.fill(); ctx.restore();
}
function ghostAt(time) {
  if (bestGhost.length < 2 || time > bestStored) return null;
  while (ghostCursor < bestGhost.length - 2 && bestGhost[ghostCursor + 1][0] < time) ghostCursor++;
  const a = bestGhost[ghostCursor], b = bestGhost[ghostCursor + 1], t = clamp((time - a[0]) / Math.max(.001, b[0] - a[0]), 0, 1);
  const dh = Math.atan2(Math.sin(b[4] - a[4]), Math.cos(b[4] - a[4]));
  return { x: THREE.MathUtils.lerp(a[1], b[1], t), y: THREE.MathUtils.lerp(a[2], b[2], t), z: THREE.MathUtils.lerp(a[3], b[3], t), heading: a[4] + dh * t, s: THREE.MathUtils.lerp(a[5], b[5], t) };
}
function createGhost() {
  if (ghost || !bestGhost.length) return;
  ghost = car.group.clone(true); ghost.name = 'Personal best ghost';
  const material = new THREE.MeshBasicMaterial({ color: '#b7e4df', transparent: true, opacity: .13, depthWrite: false });
  ghost.traverse(node => { if (node.isMesh) { node.material = material; node.castShadow = false; node.receiveShadow = false; if (node.geometry.type === 'PlaneGeometry') node.visible = false; } });
  ghost.visible = false; world.scene.add(ghost);
}
function lapComplete() {
  $('result-heading').textContent = 'LAP COMPLETE'; $('result-title').textContent = '完成一圈';
  $('result-record').hidden = false; $('race-back').hidden = $('standings').hidden = true;
  $('restart-label').textContent = '再跑一圈';
  if (state.lastLapValid && state.bestLap !== null && (bestStored === null || state.bestLap < bestStored)) {
    bestStored = state.bestLap; bestGhost = lapSamples; createGhost();
    try { writeLapRecord(localStorage, recordTrackId(), vehicle.id, bestStored, bestGhost); } catch {}
  }
  $('result-time').textContent = formatTime(state.lastLap); $('result-best').textContent = formatTime(bestStored);
  $('result-status').textContent = state.lastLapValid ? (state.lastLap === bestStored ? '新的個人最佳圈速' : '有效圈速') : '本圈有超出賽道，不列入最佳圈速';
  lapSamples = [[0, state.x, state.y, state.z, state.heading, state.s]]; lastSample = 0; ghostCursor = 0; openDialog('result-dialog');
}
function raceComplete() {
  const order = standings(race), rank = order.indexOf(race.player) + 1;
  $('result-heading').textContent = 'RACE FINISH'; $('result-title').textContent = `第 ${rank} 名 / ${order.length} 車`;
  $('result-status').textContent = `${track.label} · ${race.laps} 圈 · 衝線時排名`;
  $('result-time').textContent = formatTime(race.time); $('result-record').hidden = true;
  $('restart-label').textContent = '再比一次'; $('race-back').hidden = $('standings').hidden = false;
  $('standings').replaceChildren(...order.map((driver, i) => {
    const row = document.createElement('li'), name = document.createElement('span'), time = document.createElement('span');
    const mine = driver === race.player;
    name.textContent = `${i + 1}　${mine ? '你 · ' : ''}${VEHICLES[driver.id].shortName}`;
    time.textContent = driver.finish === null ? `剩 ${Math.ceil(race.target - driver.distance)} m` : formatTime(driver.finish);
    row.classList.toggle('mine', mine); row.append(name, time); return row;
  }));
  updateHUD(); openDialog('result-dialog');
}
function exitResults() {
  if (!race) return closeDialog('result-dialog');
  $('result-dialog').close(); changeMode(); showMenu();
}
function updateHUD() {
  $('speed-value').textContent = Math.round(state.speed * 3.6); $('gear-value').textContent = state.reverse ? 'R' : state.gear;
  $('rpm-bar').style.width = `${clamp(state.rpm / vehicle.redline, 0, 1) * 100}%`;
  $('lap-value').textContent = String(state.lap).padStart(2, '0'); $('lap-time').textContent = formatTime(state.lapTime); $('best-time').textContent = formatTime(bestStored);
  $('grip-value').textContent = state.collision > .1 ? '護欄接觸' : state.reverse ? '倒車 · 油門切回前進' : state.handbrake > .15 && state.speed > 3 ? '手煞車 · 甩尾' : state.offTrack ? '路肩 · 低抓地' : state.slip > .65 ? '側滑 · 反打方向' : season.snow ? '薄雪 · 低抓地' : season.wet >= .2 ? '濕地 · 注意煞車' : '正常';
  $('grip-value').style.color = state.offTrack || state.slip > .65 ? '#f3bd72' : '';
  if (race) {
    const order = standings(race), rank = order.indexOf(race.player), next = order[rank ? rank - 1 : 1];
    $('timing-label').textContent = `P${rank + 1} / ${order.length}`;
    $('lap-value').textContent = `${Math.min(state.lap, race.laps)} / ${race.laps}`; $('lap-time').textContent = formatTime(race.time);
    $('best-label').textContent = rank ? '距前車' : '領先';
    $('best-time').textContent = next.finish === null ? `${Math.round(Math.abs(next.distance - race.player.distance))} m` : '已完賽';
    $('delta-value').textContent = race.contact > 0 ? '擦撞' : Math.cos(state.heading - state.roadHeading) < -.3 || state.reverse ? '逆向' : `剩 ${Math.max(0, Math.ceil(race.target - race.player.distance))} m`;
    $('delta-value').style.color = 'var(--amber)'; drawMap(); return;
  }
  $('timing-label').textContent = 'CURRENT LAP'; $('best-label').textContent = '最佳';
  const previous = bestGhost.find(p => p[5] >= state.s);
  const delta = previous ? state.lapTime - previous[0] : null;
  $('delta-value').textContent = state.invalidLap ? '本圈無效' : delta !== null ? `${delta >= 0 ? '+' : '−'}${Math.abs(delta).toFixed(2)}` : '首圈練習';
  $('delta-value').style.color = state.invalidLap ? '#f3bd72' : delta < 0 ? '#a8d5b6' : '';
  drawMap();
}
function updateAudio() {
  audio?.update({ state, vehicle, driving: active && !paused && $('menu').hidden && !document.hidden });
}
function updateAudioUI() {
  $('sound-button').setAttribute('aria-pressed', String(sound));
  $('audio-enabled').checked = sound;
  $('music-volume').value = Math.round(musicVolume * 100);
  $('effects-volume').value = Math.round(effectsVolume * 100);
  $('music-level').textContent = `${Math.round(musicVolume * 100)}%`;
  $('effects-level').textContent = `${Math.round(effectsVolume * 100)}%`;
  audio?.setMix({ enabled: sound, musicVolume, effectsVolume });
  updateAudio();
}
async function unlockAudio() {
  if (!sound) return;
  try {
    if (!audio) audio = createRacingAudio();
    if (!audio) { toast('此瀏覽器無法播放聲音。'); return; }
    audio.setMix({ enabled: sound, musicVolume, effectsVolume });
    const unlocked = await audio.unlock();
    if (!unlocked) toast('聲音尚未啟動，可按右上角聲音按鈕重試。');
    updateAudio();
  } catch (error) {
    console.warn('Audio could not start:', error);
    toast('聲音尚未啟動，可按右上角聲音按鈕重試。');
  }
}
function toggleSound() {
  sound = !sound; updateAudioUI(); saveSettings();
  if (sound) unlockAudio();
  toast(sound ? '引擎音效與熱血配樂已開啟' : '聲音已關閉');
}
const tiltMessages = {
  off: '橫握手機，左右傾斜轉向', requesting: '請允許感測器，保持手機正中',
  waiting: '保持正中，稍微移動手機', ready: '左右傾斜手機，按住油門',
  flat: '螢幕稍微朝向自己，再左右傾斜', calibrating: '保持正中，等待回正',
  stale: '暫無感測器資料，可切回按鈕', denied: '感測器未獲允許，可用按鈕操作',
  unavailable: '未收到感測器資料，可在 Safari／Chrome 開啟重試',
};
function updateTiltUI(status = tilt?.status || 'off') {
  const enabled = !!tilt?.enabled, pending = !!tilt?.pending;
  $('tilt-enable').textContent = pending ? '正在啟用…' : enabled ? '改用觸控按鈕' : '啟用手機方向盤';
  $('tilt-toggle').textContent = pending ? '正在啟用…' : enabled ? '改用觸控按鈕' : '手機方向盤';
  for (const id of ['tilt-enable', 'tilt-toggle']) { $(id).disabled = pending; $(id).setAttribute('aria-pressed', String(enabled)); }
  $('tilt-setup-status').textContent = tiltMessages[status]; $('tilt-status').textContent = tiltMessages[status];
  $('tilt-panel').hidden = !enabled; $('steer-pad').hidden = enabled;
  document.body.classList.toggle('tilt-enabled', enabled);
  document.querySelector('.menu-controls.touch-copy').textContent = enabled ? '左右傾斜手機轉向 · 按住油門或煞車' : '先啟用手機方向盤 · 或按住左／右轉向';
}
async function toggleTilt() {
  if (tilt.pending) return;
  if (tilt.enabled) { tilt.disable(); clearInput(); toast('已切換為觸控轉向。'); return; }
  const wasDriving = active && !paused;
  if (wasDriving) setPaused(true);
  const enabled = await tilt.enable();
  if (wasDriving && active && $('menu').hidden && !document.hidden && ![...document.querySelectorAll('dialog')].some(d => d.open)) setPaused(false);
  toast(enabled ? '手機方向盤已啟用；目前握姿為回正位置。' : tiltMessages[tilt.status]);
}
function installControls() {
  const canvas = renderer.domElement;
  canvas.addEventListener('pointerdown', event => {
    if ($('menu').hidden || orbitDrag || event.button !== 0) return;
    orbitDrag = { id: event.pointerId, x: event.clientX, y: event.clientY, angle: orbit, elevation };
    canvas.setPointerCapture(event.pointerId);
  });
  canvas.addEventListener('pointermove', event => {
    if (event.pointerId !== orbitDrag?.id) return;
    orbit = orbitDrag.angle + (event.clientX - orbitDrag.x) * Math.PI * 2 / innerWidth;
    elevation = clamp(orbitDrag.elevation + (event.clientY - orbitDrag.y) * 1.25 / innerHeight, .05, .70);
  });
  canvas.addEventListener('lostpointercapture', () => { orbitDrag = null; });
  $('track-select').addEventListener('change', changeSelection); $('car-select').addEventListener('change', changeSelection);
  for (const [id, step] of [['previous-car', -1], ['next-car', 1]]) {
    $(id).addEventListener('click', () => {
      const cars = $('car-select');
      cars.selectedIndex = (cars.selectedIndex + step + cars.length) % cars.length;
      changeSelection();
    });
  }
  $('season-select').addEventListener('change', changeSelection);
  $('race-mode').addEventListener('change', changeMode); $('race-laps').addEventListener('change', changeMode);
  $('race-quick').addEventListener('click', () => { $('race-mode').value = 'normal'; changeMode(); });
  $('race-restart').addEventListener('click', () => startDriving(true));
  tilt = createTiltSteering({ onStatus: updateTiltUI }); updateTiltUI();
  $('tilt-enable').addEventListener('click', toggleTilt); $('tilt-toggle').addEventListener('click', toggleTilt);
  $('tilt-calibrate').addEventListener('click', () => { clearInput(); toast('已回正；保持這個握姿直行，左右傾斜轉向。'); });
  $('start-button').addEventListener('click', () => startDriving());
  $('menu-button').addEventListener('click', showMenu); $('brand-button')?.addEventListener('click', showMenu);
  $('camera-button').addEventListener('click', cycleCamera); $('pause-button').addEventListener('click', () => { if (active && $('menu').hidden) setPaused(!paused); });
  $('resume-button').addEventListener('click', () => { unlockAudio(); setPaused(false); }); $('sound-button').addEventListener('click', toggleSound);
  updateAudioUI();
  $('audio-settings-button').addEventListener('click', () => openDialog('audio-dialog'));
  $('close-audio').addEventListener('click', () => { unlockAudio(); closeDialog('audio-dialog'); });
  $('audio-enabled').addEventListener('change', () => { sound = $('audio-enabled').checked; updateAudioUI(); saveSettings(); if (sound) unlockAudio(); });
  for (const id of ['music-volume', 'effects-volume']) $(id).addEventListener('input', () => {
    musicVolume = Number($('music-volume').value) / 100; effectsVolume = Number($('effects-volume').value) / 100;
    updateAudioUI(); saveSettings();
  });
  $('help-button').addEventListener('click', () => openDialog('help-dialog')); $('close-help').addEventListener('click', () => closeDialog('help-dialog'));
  $('credits-button').addEventListener('click', () => openDialog('credits-dialog')); $('close-credits')?.addEventListener('click', () => closeDialog('credits-dialog'));
  $('result-close').addEventListener('click', exitResults); $('race-back').addEventListener('click', exitResults);
  $('result-dialog').addEventListener('cancel', event => { if (race) { event.preventDefault(); exitResults(); } });
  $('restart-button').addEventListener('click', () => { closeDialog('result-dialog'); startDriving(true); });
  for (const dialog of document.querySelectorAll('dialog')) dialog.addEventListener('cancel', () => { if (active && $('menu').hidden) setPaused(false); });
  $('quality').addEventListener('change', configureQuality); $('assist').addEventListener('change', () => { saveSettings(); toast($('assist').checked ? '循跡與穩定輔助已開啟' : '輔助已關閉；出彎時留意後輪抓地。'); });
  for (const button of document.querySelectorAll('[data-paint]')) {
    const key = button.dataset.paint;
    if (paints[key]) button.style.setProperty('--paint-color', paints[key]);
    button.addEventListener('click', () => {
      paint = key; applyPaint(); saveSettings();
    });
  }
  addEventListener('keydown', event => {
    if (event.defaultPrevented || event.target.matches('input, select, textarea') || [...document.querySelectorAll('dialog')].some(d => d.open)) return;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'KeyW', 'KeyA', 'KeyS', 'KeyD'].includes(event.code)) { event.preventDefault(); if (active && !paused) held.add(event.code); }
    if (event.repeat) return;
    if (event.code === 'KeyR') resetOnTrack(); else if (event.code === 'KeyC') cycleCamera(); else if (event.code === 'KeyP' && active && $('menu').hidden) setPaused(!paused); else if (event.code === 'KeyM') toggleSound(); else if (event.code === 'Escape' && active) showMenu();
  });
  addEventListener('keyup', event => held.delete(event.code));
  addEventListener('blur', () => { clearInput(); if (active && $('menu').hidden) setPaused(true); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) { clearInput(); if (active && $('menu').hidden) setPaused(true); } });
  touchControls = installTouchControls({ left: $('steer-left'), right: $('steer-right'), throttle: $('throttle-button'), brake: $('brake-button'), handbrake: $('handbrake-button') }, {
    canDrive: () => active && !paused,
    onChange: input => Object.assign(touches, input),
  });
  $('game').addEventListener('touchstart', event => {
    if (active && $('menu').hidden && !event.target.closest('button, input, select, dialog')) event.preventDefault();
  }, { passive: false });
  $('game').addEventListener('touchend', event => {
    if (active && $('menu').hidden && !event.target.closest('button, input, select, dialog')) event.preventDefault();
  }, { passive: false });
  $('game').addEventListener('dblclick', event => event.preventDefault());
  addEventListener('resize', resize);
}
function frame(now) {
  if (!ready) { last = now; return; }
  const driving = active && !paused && $('menu').hidden;
  if (!driving && last && now - last < 1000 / 30) return;
  const dt = Math.min(.08, last ? (now - last) / 1000 : .016); last = now; elapsed += dt;
  if (driving) averageFrame = averageFrame * .98 + dt * 1000 * .02;
  if (driving && $('quality').value === 'auto' && elapsed > 7 && averageFrame > 42 && renderer.getPixelRatio() > 1) {
    renderer.setPixelRatio(1); resize();
    $('render-device').textContent = `${softwareRenderer() ? '軟體繪圖' : 'GPU · WebGL 2'} · 已調整解析度`;
  }
  const input = inputState(dt);
  if (active && !paused) {
    accumulator += dt;
    while (accumulator >= 1 / 120) {
      if (race) {
        if (race.countdown <= 0) stepDriving(state, input, 1 / 120, track, drivingVehicle);
        stepRace(race, state, 1 / 120); accumulator -= 1 / 120;
        if (race.player.finish !== null) { raceComplete(); break; }
        continue;
      }
      const lap = state.lap, lapTime = state.lapTime; stepDriving(state, input, 1 / 120, track, drivingVehicle); accumulator -= 1 / 120;
      if (state.lap > lap) {
        lapSamples.push([state.lastLap, state.x, state.y, state.z, state.heading, track.length]);
        lapComplete(); break;
      }
      if (state.lapTime < lapTime) { lapSamples = [[0, state.x, state.y, state.z, state.heading, state.s]]; lastSample = 0; ghostCursor = 0; }
      if (state.lapTime - lastSample >= .15 || !lapSamples.length) {
        lapSamples.push([state.lapTime, state.x, state.y, state.z, state.heading, state.s].map(v => Math.round(v * 1000) / 1000)); lastSample = state.lapTime;
        if (lapSamples.length > 8000) lapSamples.shift();
      }
    }
  }
  const pose = roadPose(state.heading, state.roadHeading, state.roadSlope);
  car.group.position.set(state.x, state.y + .04, state.z); car.group.rotation.set(pose.pitch, state.heading, pose.roll, 'YXZ'); car.update({ ...state, steerAngle: state.steeringAngle }, paused || !active ? 0 : dt);
  cockpit.group.visible = view === 3 && active && $('menu').hidden;
  car.group.visible = !cockpit.group.visible;
  cockpit.update(state, vehicle, track, paused || !active ? 0 : dt);
  if (ghost) {
    const p = ghostAt(state.lapTime); ghost.visible = !race && !!p && active && $('menu').hidden && Math.hypot(p.x - state.x, p.z - state.z) > 3;
    if (p) {
      const road = track.sample(p.s), slope = (track.sample(p.s + 2).y - track.sample(p.s - 2).y) / 4, pose = roadPose(p.heading, road.heading, slope);
      ghost.position.set(p.x, p.y + .08, p.z); ghost.rotation.set(pose.pitch, p.heading, pose.roll, 'YXZ');
    }
  }
  if (race) updateOpponents(driving ? dt : 0);
  world.setStartLights(race && $('menu').hidden ? race : null);
  updateCamera(dt); world.update(state, elapsed, camera, vehicle); updateAudio();
  if (now - lastHUD > 80) { updateHUD(); lastHUD = now; }
  renderPipeline.render(world.scene, camera, state.y, $('menu').hidden ? 0 : cameraPosition.distanceTo(cameraTarget),
    driving && view !== 3 && !reducedMotion.matches ? state.speed : 0);
}
async function boot() {
  prepareSelectionUI();
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = .92; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderPipeline = createRenderPipeline(renderer, { mobile });
    renderer.domElement.setAttribute('aria-label', '海岸環線即時 3D 畫面'); $('view').appendChild(renderer.domElement);
    camera = new THREE.PerspectiveCamera(45, innerWidth / innerHeight, .05, 4200);
    cockpit = createCockpit({ mobile }); camera.add(cockpit.group);
    $('loading-label').textContent = `正在準備${track.label}…`; world = await createWorld(renderer, { mobile, track, season }); configureQuality();
    $('loading-label').textContent = `正在載入 ${vehicle.name}…`;
    try { car = await createCar({ renderer, mobile, vehicle: vehicle.id }); }
    catch (error) {
      if (vehicle.id === 'porsche911gt3rs') throw error;
      console.warn('Vehicle asset unavailable, using Porsche 911 GT3 RS:', error);
      vehicle = VEHICLES.porsche911gt3rs; loadRecord(); car = await createCar({ renderer, mobile, vehicle: vehicle.id });
      drivingVehicle = { ...vehicle, grip: vehicle.grip * season.grip };
      toast('車輛模型未完成載入，已改用 Porsche 911 GT3 RS；也可以重新選車。');
    }
    applyPaint(); world.scene.add(car.group, camera);
    setCarCityReflections();
    createGhost(); car.group.position.set(state.x, state.y + .04, state.z); car.group.rotation.y = state.heading;
    updateCamera(1, true); world.update(state, 0, camera, vehicle); renderPipeline.render(world.scene, camera, state.y, cameraPosition.distanceTo(cameraTarget));
    installControls(); setSelectionLoading(false); state.rpm = vehicle.idle; updateSelectionUI(); updateHUD(); saveSettings();
    renderer.setAnimationLoop(frame);
  } catch (error) {
    console.error('APEX could not start:', error); $('loading-label').textContent = '3D 畫面載入失敗，請重新載入或使用支援 WebGL 2 的瀏覽器。';
    $('start-button').disabled = false; $('start-label').textContent = '重新載入'; $('start-button').onclick = () => location.reload();
  }
}
boot();
