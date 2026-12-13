import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { toonVroidHero } from './battle.js?v=20261213j';
import { createHeroEquipment } from './hero-equipment.js?v=20261213j';
import { createHeroEnvironment } from './hero-hair.js?v=20261213h';
import { createGreatswordClips, createArcherClips } from './hero-motion.js?v=20261213d';
import { HEROES } from './heroes.js?v=20261002w';

const $ = id => document.getElementById(id);
const params = new URLSearchParams(location.search);
const realistic = params.get('look') === 'real';
const profiles = Object.values(HEROES);
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const canvas = $('view');
let selected = Math.max(0, profiles.findIndex(p => p.id === params.get('character')));
let equipment, model, chooseStance, angle = -.24, pitch = 0, spin = false, drag = null, focus = 'face';
const pose = { action: 'idle', actionTime: 0 };

function mark(selector, active) {
  for (const b of document.querySelectorAll(selector)) b.setAttribute('aria-pressed', String(b === active));
}
function change(index) {
  selected = (index + profiles.length) % profiles.length;
  const profile = profiles[selected];
  $('name').textContent = profile.name;
  canvas.setAttribute('aria-label', profile.name + '的 3D 模型，可拖曳旋轉或使用方向鍵切換角色');
  $('style').textContent = profile.weapon;
  $('special').textContent = profile.special;
  $('serial').textContent = '0' + (selected + 1) + ' / 04';
  document.body.style.setProperty('--tone', profile.color);
  mark('#heroes button', $('heroes').children[selected]);
  const link = new URL('./?select=1', location.href);
  for (const key of ['level', 'mute', 'chapter', 'debug', 'look']) if (params.has(key)) link.searchParams.set(key, params.get(key));
  link.searchParams.set('character', profile.id);
  $('return').href = link;
  if (equipment) {
    equipment.apply(profile);
    showEquipment();
  }
}
function showEquipment() {
  chooseStance?.();
  model?.traverse(o => {
    if (o.name.startsWith(profiles[selected].id + '_') && o.name.endsWith('_Hand_weapon')) o.visible = focus === 'full';
  });
}
function rotate(on) {
  spin = on;
  $('rotate').setAttribute('aria-pressed', String(on));
  $('rotate').textContent = on ? '停止旋轉' : '自動旋轉';
}
for (const [index, profile] of profiles.entries()) {
  const button = document.createElement('button');
  button.textContent = profile.name;
  button.setAttribute('aria-label', profile.name);
  button.append(document.createElement('i'));
  button.style.setProperty('--slice', (index * 100 / 3) + '%');
  button.onclick = () => change(index);
  $('heroes').append(button);
}
change(selected);
for (const b of document.querySelectorAll('[data-look]')) {
  const real = b.dataset.look === 'real';
  b.setAttribute('aria-pressed', String(real === realistic));
  b.onclick = () => {
    if (real === realistic) return;
    const url = new URL(location.href);
    url.searchParams.set('character', profiles[selected].id);
    if (real) url.searchParams.set('look', 'real');
    else url.searchParams.delete('look');
    location.replace(url);
  };
}
for (const b of document.querySelectorAll('[data-action]')) {
  b.onclick = () => {
    mark('[data-action]', b);
    pose.action = b.dataset.action;
    pose.actionTime = 0;
  };
}
for (const b of document.querySelectorAll('[data-focus]')) {
  b.onclick = () => {
    mark('[data-focus]', b);
    focus = b.dataset.focus;
    showEquipment();
  };
}
$('rotate').onclick = () => rotate(!spin);
$('reset').onclick = () => { rotate(false); angle = pitch = 0; };
canvas.onpointerdown = e => {
  if (!e.isPrimary) return;
  rotate(false);
  canvas.setPointerCapture(e.pointerId);
  drag = { x: e.clientX, y: e.clientY, angle, pitch };
};
canvas.onpointermove = e => {
  if (!drag || !e.isPrimary) return;
  angle = drag.angle + (e.clientX - drag.x) / Math.min(innerWidth, innerHeight) * 5;
  pitch = T.MathUtils.clamp(drag.pitch + (e.clientY - drag.y) / innerHeight, -.27, .32);
};
canvas.onlostpointercapture = () => { drag = null; };
window.onkeydown = e => {
  if (e.key === 'ArrowLeft') change(selected - 1);
  if (e.key === 'ArrowRight') change(selected + 1);
  if (e.key === 'Escape') $('return').click();
};

async function portrait() {
  const renderer = new T.WebGLRenderer({ canvas, alpha: true, antialias: true });
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.07;
  const scene = new T.Scene();
  scene.environment = createHeroEnvironment(T, renderer).texture;
  const camera = new T.PerspectiveCamera(30, 1, .025, 15);
  scene.add(new T.HemisphereLight(0xfff0ed, 0x826889, .88));
  for (const [color, power, position] of [[0xffe6cf, 2.85, [-5, 4, 5]], [0xc8d7ff, .86, [4, 2, 3]], [0xb8caff, 4.1, [4, 2, -5]]]) {
    const light = new T.DirectionalLight(color, power);
    light.position.set(...position);
    scene.add(light);
  }
  const source = await new GLTFLoader().loadAsync('../assets/heroes/swordswoman-v4.glb?v=20260925d');
  const swivel = new T.Group();
  model = source.scene;
  scene.add(swivel); swivel.add(model);
  const stances = {
    violet: source.animations.find(c => c.name === 'idle'),
    azure: createGreatswordClips(T, model).find(c => c.name === 'azureIdle'),
    jade: createArcherClips(T, model).find(c => c.name === 'jadeIdle'),
  };
  toonVroidHero(model);
  equipment = createHeroEquipment(T, model, model.getObjectByName('Hero_sword'), realistic);
  change(selected);
  await equipment.ready;
  const mixer = new T.AnimationMixer(model);
  let current;
  chooseStance = () => {
    const clip = (focus === 'full' && stances[profiles[selected].id]) || stances.violet;
    if (current === clip) return;
    mixer.stopAllAction();
    mixer.clipAction(clip).reset().play();
    mixer.setTime(.6);
    current = clip;
  };
  chooseStance();
  const head = model.getObjectByName('J_Bip_C_Head');
  const headPos = new T.Vector3(), facing = new T.Vector3(), rotation = new T.Quaternion();
  let narrow;
  function resize() {
    const w = innerWidth, h = innerHeight;
    narrow = w <= h || w <= 620;
    renderer.setPixelRatio(Math.min(2, Math.sqrt(3800000 / (w * h))));
    renderer.setSize(w, h, false);
    camera.setViewOffset(w, h, narrow ? 0 : -.04 * w, 0, w, h);
    camera.updateProjectionMatrix();
  }
  resize();
  window.addEventListener('resize', resize);
  $('status').hidden = true;
  let last = 0, distance, center;
  function frame(time) {
    requestAnimationFrame(frame);
    if (document.hidden) return;
    const dt = Math.min(.05, (time - last) / 1000);
    last = time;
    if (spin) angle += dt * .59;
    pose.actionTime += dt;
    // Keep a consistent eyeline across the four faces. Aim the camera at the
    // animated head, so a slow breath never cuts the crown out of the frame.
    swivel.rotation.y = 0;
    if (!reduced.matches) mixer.update(.46 * dt);
    head.getWorldQuaternion(rotation);
    facing.set(0,0,1).applyQuaternion(rotation);
    swivel.rotation.y = angle - Math.atan2(facing.x, facing.z);
    swivel.updateMatrixWorld(true);
    equipment.update(pose, dt);
    head.getWorldPosition(headPos);
    const d = (focus === 'face' ? .96 : focus === 'bust' ? 1.98 : profiles[selected].id === 'azure' ? 5.01 : 4.23) * (narrow ? 1.29 : 1);
    const y = focus === 'face' ? .060 : focus === 'bust' ? -.14 : profiles[selected].id === 'azure' ? -.44 : -.58;
    const k = reduced.matches ? 1 : 1 - Math.exp(-dt * 11);
    distance = T.MathUtils.lerp(distance ?? d, d, k);
    center = T.MathUtils.lerp(center ?? y, y, k);
    const x = headPos.x * Math.min(1, .96 / distance);
    // The idle stance looks down. Ease to eye level for the close-up only.
    const elevation = pitch - .12 * (1 - T.MathUtils.smoothstep(distance, 1.24, 1.98));
    camera.position.set(x, headPos.y + center + distance * Math.sin(elevation), headPos.z + distance * Math.cos(elevation));
    camera.lookAt(x, headPos.y + center, headPos.z);
    renderer.render(scene, camera);
  }
  requestAnimationFrame(frame);
}
portrait().catch(error => {
  console.error(error);
  $('status').hidden = false;
  $('status').textContent = '模型載入失敗，請重新整理頁面。';
});
