"use strict";

const W = 800;
const H = 480;
const GRAVITY = 1320;
const SPEED = 240;
const JUMP = 560;
const MAX_HEARTS = 3;
const COLORS = ["#ff5296", "#ffbf00", "#c45eff"];
const get = (id) => document.getElementById(id);
const canvas = get("screen");
const ctx = canvas.getContext("2d");
const overlay = get("overlay");
const action = get("action");
const help = get("instructions");
const mutedKey = "bubble-valley-muted";
const bestKey = "bubble-valley-best";
const progressKey = "bubble-valley-progress";
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
const formatter = new Intl.NumberFormat("zh-TW");
const translatedElements = [
  ["data-en", null],
  ["data-en-label", "aria-label"]
].flatMap(([data, attribute]) => Array.from(document.querySelectorAll(`[${data}]`), (node) => ({
  node, attribute, zh: attribute ? node.getAttribute(attribute) : node.textContent, en: node.getAttribute(data)
})));

function read(name) {
  try { return localStorage.getItem(name); } catch { return null; }
}
function store(name, value) {
  try { localStorage.setItem(name, value); } catch { /* Preferences also work for the current visit. */ }
}

function readProgress() {
  try {
    const [index, score, hearts] = JSON.parse(read(progressKey)) ?? [];
    if (Number.isInteger(index) && index >= 0 && index <= STAGES.length &&
      Number.isSafeInteger(score) && score >= 0 && Number.isInteger(hearts) && hearts > 0 &&
      hearts <= MAX_HEARTS) return [index, score, hearts];
  } catch { /* Invalid progress starts a new game. */ }
  return [0, 0, MAX_HEARTS];
}

function saveProgress(index, score, hearts = MAX_HEARTS) {
  store(progressKey, JSON.stringify([index, score, hearts]));
}

const keys = new Set();
const touches = new Map();
const pads = ["left", "right", "jump", "puff"].map(get);
const sprites = {};
// Bake a light rim once so the characters stand out on every backdrop.
function outline(image) {
  const art = document.createElement("canvas");
  const pad = Math.round(image.naturalWidth * .05);
  art.width = image.naturalWidth + pad * 2;
  art.height = image.naturalHeight + pad * 2;
  const brush = art.getContext("2d");
  for (let i = 0; i < 12; i++) {
    const angle = i * Math.PI / 6;
    brush.drawImage(image, pad + pad * .8 * Math.cos(angle), pad + pad * .8 * Math.sin(angle));
  }
  brush.globalCompositeOperation = "source-in";
  brush.fillStyle = "#fffefa";
  brush.fillRect(0, 0, art.width, art.height);
  brush.globalCompositeOperation = "source-over";
  brush.drawImage(image, pad, pad);
  return art;
}

function loadSprite(name) {
  if (sprites[name]) return;
  const image = new Image();
  sprites[name] = image;
  image.onload = () => {
    if (!name.startsWith("ledge-") && name !== "bubble") sprites[name] = outline(image);
    if (!game || game.mode === "ready") return;
    if (name.startsWith("ledge-")) makeScenery();
    draw();
  };
  image.src = "./assets/" + name + ".webp";
}
["idle", "run", "leap", "sprout", "honey", "cat", "bubble"].forEach(loadSprite);
let scenery;
let game;
let previousTime;
let audio;
let english = read("lang") === "en";
let muted = read(mutedKey) === "true";
let best = Math.max(0, Number.parseInt(read(bestKey), 10) || 0);
const t = (zh, en) => english ? en : zh;
const clamp = (n, low, high) => Math.min(high, Math.max(low, n));

function chime(pitches, volume = .035) {
  if (muted) return;
  const Audio = window.AudioContext || window.webkitAudioContext;
  if (!Audio) return;
  try {
    audio ??= new Audio();
    if (audio.state === "suspended") audio.resume().catch(() => {});
    pitches.forEach((pitch, i) => {
      const start = audio.currentTime + i * .065;
      const wave = audio.createOscillator();
      const gain = audio.createGain();
      wave.type = "sine";
      wave.frequency.setValueAtTime(pitch, start);
      wave.frequency.exponentialRampToValueAtTime(pitch * 1.13, start + .08);
      gain.gain.setValueAtTime(.001, start);
      gain.gain.linearRampToValueAtTime(volume, start + .012);
      gain.gain.exponentialRampToValueAtTime(.001, start + .13);
      wave.connect(gain).connect(audio.destination);
      wave.start(start);
      wave.stop(start + .14);
    });
  } catch { /* The game runs without audio. */ }
}

function announce(message) {
  get("announcement").textContent = message;
}

function setLanguage() {
  document.documentElement.lang = t("zh-Hant", "en");
  document.title = t("泡泡跳跳谷 · Bubble Valley", "Bubble Valley · 泡泡跳跳谷");
  for (const { node, attribute, zh, en } of translatedElements) {
    if (attribute) node.setAttribute(attribute, t(zh, en));
    else node.textContent = t(zh, en);
  }
  get("language").textContent = t("EN", "中文");
  get("language").setAttribute("aria-label", t("Switch to English", "切換成中文"));
  updateSound();
  if (game) {
    updateHud();
    updateOverlay();
  }
}

function updateSound() {
  get("sound").setAttribute("aria-pressed", String(!muted));
  get("sound").setAttribute("aria-label", muted ? t("開啟音效", "Turn sound on") : t("關閉音效", "Turn sound off"));
}

function startLevel(index, score = 0, hearts = MAX_HEARTS, mode = "playing") {
  const level = STAGES[index];
  const ground = { x: 0, y: FLOOR, width: W };
  const platforms = [...level.shelves.map(([x, y, width]) => ({ x, y, width })), ground];
  const jellies = mode === "clear" ? [] : level.jellies;
  game = {
    index, level, score, startingScore: score, hearts, mode, platforms, ground, time: 0, prompt: null,
    jellySpeed: 58 + Math.min(index, 2) * 11 + Math.max(0, index - 2) * 2,
    player: { x: 73, y: FLOOR, vx: 0, vy: 0, dir: 1, on: ground, cooldown: 0, immune: 0, jumpBuffer: 0 },
    enemies: jellies.map(([x, y, kind], i) => ({
      x, y, kind, vy: 0, dir: i % 2 ? 1 : -1, on: platforms.find((p) => p.y === y && x >= p.x && x <= p.x + p.width),
      step: i * 1.1 + .7, trap: 0, angry: false
    })),
    bubbles: [], stars: [], combo: 0, comboTime: 0
  };
  clearInputs();
  document.body.classList.toggle("ready", mode === "ready");
  const theme = Math.floor(index / 6);
  document.body.style.setProperty("--world", "url('./assets/world-" + theme + ".webp')");
  loadSprite("ledge-" + theme);
  if (mode !== "ready") resize();
  updateHud();
  updateOverlay();
  if (mode === "playing") {
    canvas.focus({ preventScroll: true });
    announce(t(`第 ${index + 1} 關，${level.zh}`, `Level ${index + 1}, ${level.en}`));
  }
}

function updateHud() {
  if (game.score > best) {
    best = game.score;
    store(bestKey, String(best));
  }
  get("record").textContent = formatter.format(best);
  const progress = `${game.index + 1} / ${STAGES.length}`;
  get("level-number").textContent = t(`第 ${progress} 關`, `Lv. ${progress}`);
  get("level-name").textContent = t(game.level.zh, game.level.en);
  get("score").textContent = formatter.format(game.score);
  get("remaining").textContent = String(game.enemies.length);
  get("best").textContent = formatter.format(best);
  get("hearts").setAttribute("aria-label", t(`剩下 ${game.hearts} 顆心`, `${game.hearts} hearts left`));
  Array.from(get("hearts").children).forEach((heart, i) => heart.classList.toggle("spent", i >= game.hearts));
  pads.forEach((button) => { button.disabled = game.mode !== "playing"; });
}

function updateOverlay() {
  overlay.hidden = game.mode === "playing" || game.mode === "ready";
  if (game.mode === "ready") {
    get("start").textContent = game.index > 0 ? t(`繼續第 ${game.index + 1} 關`, `Continue level ${game.index + 1}`) : t("開始玩", "Start game");
  }
  if (overlay.hidden) return;
  let title, detail, label;
  document.querySelector(".overlay-mascot").src = game.mode === "lost" ? "./assets/idle.webp" : "./assets/leap.webp";
  if (game.mode === "lost") {
    title = t("咻咻需要休息一下", "Zuzu needs a breather");
    detail = t(`目前總分 ${formatter.format(game.score)}。補滿愛心，再挑戰這一關吧！`, `You scored ${formatter.format(game.score)}. Try this level again with full hearts!`);
    label = t("重試本關", "Retry level");
  } else {
    const final = game.index === STAGES.length - 1;
    title = final ? t("果凍全部抓回來了！", "You caught every jelly!") : t("這關的果凍抓完了！", "Level cleared!");
    detail = t(`目前總分 ${game.score}。`, `Your score is ${game.score}.`);
    label = final ? t("再玩一次", "Play again") : t("下一關", "Next level");
  }
  get("overlay-title").textContent = title;
  get("overlay-text").textContent = detail;
  action.textContent = label;
}

function finish(mode) {
  game.mode = mode;
  if (mode === "clear") {
    saveProgress(game.index + 1, game.score, Math.min(MAX_HEARTS, game.hearts + 1));
  }
  clearInputs();
  updateHud();
  updateOverlay();
  action.focus({ preventScroll: true });
  announce(get("overlay-title").textContent);
  chime(mode === "clear" ? [554, 659, 830, 1108] : [375, 294], .055);
}

function land(body, dt, inset = 10) {
  const oldY = body.y;
  body.y += body.vy * dt;
  body.on = null;
  if (body.vy >= 0) {
    for (const p of game.platforms) {
      if (oldY > p.y + .01 || body.y < p.y || body.x + inset < p.x || body.x - inset > p.x + p.width) continue;
      if (!body.on || p.y < body.on.y) body.on = p;
    }
    if (body.on) {
      body.y = body.on.y;
      body.vy = 0;
    }
  }
  if (body.y < 35) {
    body.y = 35;
    body.vy = Math.max(0, body.vy);
  }
}

function hold(name) {
  return keys.has(name) || [...touches.values()].includes(name);
}

function clearInputs() {
  keys.clear();
  touches.clear();
  for (const button of pads) button.classList.remove("is-held");
  if (game) {
    game.player.jumpBuffer = 0;
    game.puffQueued = false;
  }
}

function puff() {
  const p = game.player;
  p.cooldown = .28;
  game.bubbles.push({ x: p.x + p.dir * 22, y: p.y - 25, vx: p.dir * 380, time: 0, r: 12 });
  chime([482]);
}

function updatePlayer(dt) {
  const p = game.player;
  const dx = Number(hold("right")) - Number(hold("left"));
  p.vx = dx * SPEED;
  if (dx) p.dir = dx;
  p.x = clamp(p.x + p.vx * dt, 18, W - 18);
  p.cooldown = Math.max(0, p.cooldown - dt);
  p.immune = Math.max(0, p.immune - dt);
  if ((hold("puff") || game.puffQueued) && p.cooldown === 0) {
    puff();
    game.puffQueued = false;
  }
  if (p.jumpBuffer > 0 && p.on) {
    p.vy = -JUMP;
    p.on = null;
    p.jumpBuffer = 0;
    chime([350, 493], .024);
  }
  p.jumpBuffer = Math.max(0, p.jumpBuffer - dt);
  p.vy += GRAVITY * dt;
  land(p, dt);
}

function moveJelly(jelly, dt) {
  if (jelly.trap > 0) {
    jelly.trap -= dt;
    jelly.y = Math.max(68, jelly.y - dt * 19);
    jelly.x = clamp(jelly.x + Math.sin(game.time * 4 + jelly.kind) * 10 * dt, 22, W - 22);
    if (jelly.trap <= 0) {
      jelly.trap = 0;
      jelly.angry = true;
      jelly.on = null;
      jelly.vy = 12;
    }
    return;
  }
  const p = jelly.on;
  if (p && (jelly.x < p.x + 16 || jelly.x > p.x + p.width - 16)) {
    jelly.dir = jelly.x < p.x + 16 ? 1 : -1;
  }
  if (jelly.x < 18 || jelly.x > W - 18) jelly.dir = jelly.x < 18 ? 1 : -1;
  const speed = game.jellySpeed + jelly.kind * 9 + (jelly.angry ? 36 : 0);
  jelly.x = clamp(jelly.x + speed * jelly.dir * dt, 14, W - 14);
  jelly.step -= dt;
  if (jelly.step <= 0 && p && (jelly.kind !== 0 || jelly.angry)) {
    jelly.step = 1.65 + jelly.kind * .37;
    jelly.vy = -215 - jelly.kind * 22;
  }
  jelly.vy += GRAVITY * dt;
  land(jelly, dt, 8);
}

function advanceBubbles(dt) {
  for (const bubble of game.bubbles) {
    bubble.time += dt;
    bubble.r = Math.min(20, 12 + bubble.time * 19);
    if (bubble.time < .56) {
      bubble.x += bubble.vx * dt;
      if (bubble.x - bubble.r < 0 || bubble.x + bubble.r > W) {
        bubble.x = clamp(bubble.x, bubble.r, W - bubble.r);
        bubble.time = .56;
      }
    } else {
      bubble.x = clamp(bubble.x + Math.sin(bubble.time * 6) * 20 * dt, 18, W - 18);
      bubble.y -= dt * 68;
    }
    if (bubble.time > 3.3 || bubble.y < 15) bubble.done = true;
    if (bubble.done) continue;
    const jelly = game.enemies.find((enemy) => !enemy.trap &&
      Math.hypot(enemy.x - bubble.x, enemy.y - 16 - bubble.y) < bubble.r + 14);
    if (jelly) {
      jelly.trap = 7;
      bubble.done = true;
      burst(jelly.x, jelly.y - 16, "#f3ffff", 5);
      chime([540, 715]);
      announce(t("果凍被包在泡泡裡了", "A jelly is trapped in a bubble"));
    }
  }
  game.bubbles = game.bubbles.filter((bubble) => !bubble.done);
}

function burst(x, y, color, count = 9) {
  if (reduced.matches) return;
  for (let i = 0; i < count; i++) {
    const angle = i / count * Math.PI * 2;
    const speed = 48 + Math.random() * 105;
    game.stars.push({ x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, ttl: .42 + Math.random() * .35, color });
  }
}

function collide() {
  const p = game.player;
  for (let i = game.enemies.length - 1; i >= 0; i--) {
    const jelly = game.enemies[i];
    const x = p.x - jelly.x;
    const y = p.y - 23 - (jelly.y - 16);
    const reach = jelly.trap ? 37 : 29;
    if (Math.hypot(x, y) >= reach) continue;
    if (jelly.trap > 6.88) continue;
    if (jelly.trap) {
      game.enemies.splice(i, 1);
      game.combo = game.comboTime > 0 ? game.combo + 1 : 1;
      game.comboTime = 2.2;
      const points = 100 + (game.combo - 1) * 50;
      game.score += points;
      game.prompt = { x: jelly.x, y: jelly.y - 37, text: `+${points}`, until: game.time + .75 };
      burst(jelly.x, jelly.y - 16, COLORS[jelly.kind]);
      chime([680, 870, 1120], .045);
      updateHud();
      announce(t(`抓到果凍，加 ${points} 分`, `Jelly caught. Plus ${points} points.`));
      if (!game.enemies.length) {
        finish("clear");
        return;
      }
    } else if (p.immune <= 0) {
      game.hearts--;
      updateHud();
      if (game.hearts === 0) {
        finish("lost");
        return;
      }
      burst(p.x, p.y - 20, "#f980a0");
      p.x = 73;
      p.y = FLOOR;
      p.vy = 0;
      p.on = game.ground;
      p.immune = 1.5;
      chime([310, 230], .04);
      announce(t(`失去一顆心，還剩 ${game.hearts} 顆`, `Lost a heart. ${game.hearts} left.`));
      return;
    }
  }
}

function update(dt) {
  game.time += dt;
  game.comboTime -= dt;
  updatePlayer(dt);
  for (const jelly of game.enemies) moveJelly(jelly, dt);
  advanceBubbles(dt);
  collide();
  for (const star of game.stars) {
    star.x += star.vx * dt;
    star.y += star.vy * dt;
    star.vy += 180 * dt;
    star.ttl -= dt;
  }
  game.stars = game.stars.filter((star) => star.ttl > 0);
}

function oval(target, x, y, rx, ry, fill) {
  target.beginPath();
  target.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  target.fillStyle = fill;
  target.fill();
}

function sparkle(target, x, y, size, fill) {
  target.beginPath();
  target.moveTo(x, y - size);
  target.quadraticCurveTo(x + size * .22, y - size * .22, x + size, y);
  target.quadraticCurveTo(x + size * .22, y + size * .22, x, y + size);
  target.quadraticCurveTo(x - size * .22, y + size * .22, x - size, y);
  target.quadraticCurveTo(x - size * .22, y - size * .22, x, y - size);
  target.fillStyle = fill;
  target.fill();
}

function makeScenery() {
  scenery = document.createElement("canvas");
  scenery.width = canvas.width;
  scenery.height = canvas.height;
  const layer = scenery.getContext("2d");
  layer.scale(scenery.width / W, scenery.height / H);
  const theme = Math.floor(game.index / 6);
  const ledge = sprites["ledge-" + theme];
  layer.fillStyle = ["#edfaff52", "#fff0fb42", "#ffedda40", "#1429653d"][theme];
  layer.fillRect(0, 0, W, H);
  layer.shadowColor = "#19214575";
  layer.shadowOffsetY = 4 * scenery.height / H;
  layer.shadowBlur = 5 * scenery.height / H;
  for (const { x, y, width } of game.platforms) {
    const floor = y === FLOOR;
    if (ledge?.naturalWidth) {
      // Match the flat top of the art to the landing surface, ignoring leaves and flowers.
      const h = floor ? 46 : 22;
      const above = h * [.42, .59, .58, .51][theme];
      const left = floor ? -16 : x - 2;
      const length = width + (floor ? 32 : 4);
      const top = y - above - 2;
      const height = h + above;
      if (width <= 310) {
        layer.drawImage(ledge, left, top, length, height);
      } else {
        // Repeat the middle on long platforms so the end decorations stay in proportion.
        const w = ledge.naturalWidth;
        const cap = h * 1.65;
        const parts = Math.ceil((length - 2 * cap) / (h * 8));
        const span = (length - 2 * cap) / parts;
        const slice = (sx, sw, dx, dw) => layer.drawImage(ledge, sx, 0, sw, ledge.naturalHeight, dx, top, dw, height);
        slice(0, w * .14, left, cap);
        for (let i = 0; i < parts; i++) slice(w * .14, w * .72, left + cap + i * span - 1, span + 2);
        slice(w * .86, w * .14, left + length - cap, cap);
      }
    } else {
      layer.beginPath();
      layer.roundRect(x, y, width, floor ? 46 : 20, 9);
      layer.fillStyle = "#92da46";
      layer.fill();
      layer.strokeStyle = "#476c40";
      layer.stroke();
    }
  }
}

function drawBubble(x, y, r, trapped) {
  const ring = ctx.createLinearGradient(x, y - r, x, y + r);
  ring.addColorStop(0, "#fff");
  ring.addColorStop(.35, "#47f6ff");
  ring.addColorStop(.73, "#4371ed");
  ring.addColorStop(1, "#ff8fcf");
  oval(ctx, x, y, r, r, trapped ? "#b9faff32" : "#68edff88");
  ctx.lineWidth = trapped ? 4 : 2;
  ctx.strokeStyle = ring;
  ctx.stroke();
  if (sprites.bubble.naturalWidth) {
    ctx.globalAlpha = trapped ? .5 : 1;
    ctx.drawImage(sprites.bubble, x - r, y - r, r * 2, r * 2);
    ctx.globalAlpha = 1;
  }
  if (trapped) {
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = "#fff";
    ctx.stroke();
  }
  sparkle(ctx, x + r * .62, y - r * .65, r * .23, "#fff");
}

function drawJelly(jelly) {
  const { x, kind, dir, trap } = jelly;
  const y = jelly.y - 16;
  const icon = sprites[["sprout", "honey", "cat"][kind]];
  if (jelly.on && !trap) oval(ctx, x, jelly.y + 1, 17, 4, "#46244362");
  ctx.save();
  ctx.translate(x, y);
  if (trap) ctx.rotate(Math.sin(game.time * 6 + x) * .16);
  if (icon.width) {
    const width = trap ? 36 : 47;
    const height = width * icon.height / icon.width;
    const bob = !trap && !reduced.matches ? Math.abs(Math.sin(game.time * 9 + x / 40)) * 3 : 0;
    ctx.scale(dir, 1);
    ctx.drawImage(icon, -width / 2, trap ? -height / 2 : 19 - height - bob, width, height);
  } else {
    oval(ctx, 0, 0, 17, 16, COLORS[kind]);
    for (const side of [-1, 1]) oval(ctx, side * 6, 0, 2, 3, "#422747");
  }
  if (jelly.angry && !trap) {
    ctx.beginPath();
    ctx.moveTo(-10, -10);
    ctx.lineTo(-4, -7);
    ctx.moveTo(10, -10);
    ctx.lineTo(4, -7);
    ctx.lineWidth = 3;
    ctx.strokeStyle = "#5d1834";
    ctx.stroke();
  }
  ctx.restore();
  if (trap) {
    drawBubble(x, y, 25 + Math.sin(game.time * 4 + x), true);
    if (trap < 2) {
      ctx.beginPath();
      ctx.arc(x, y, 29, -Math.PI / 2, -Math.PI / 2 + Math.PI * trap);
      ctx.lineWidth = 3;
      ctx.strokeStyle = "#ea285c";
      ctx.stroke();
    }
  }
}

function drawPlayer() {
  const p = game.player;
  if (p.on) oval(ctx, p.x, p.y + 1, 21, 4.6, "#24284e66");
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.scale(p.dir, 1);
  const running = p.on && p.vx && !reduced.matches;
  const step = Math.sin(game.time * 22);
  const bob = running ? -Math.max(0, step) * 3 : 0;
  if (p.immune > 0) ctx.globalAlpha = reduced.matches ? .67 : (Math.floor(game.time * 13) % 2 ? .4 : 1);
  const pose = !p.on ? sprites.leap : running && step > -.35 ? sprites.run : sprites.idle;
  const sprite = pose.width ? pose : sprites.idle;
  if (sprite.width) {
    const width = 66 * sprite.width / sprite.height;
    ctx.drawImage(sprite, -width * .55, -61 + bob, width, 66);
  } else {
    oval(ctx, 0, -19 + bob, 20, 19, "#70cda6");
    oval(ctx, 7, -26 + bob, 10, 12, "#a2e2b6");
    oval(ctx, 12, -26 + bob, 2.3, 3, "#266252");
  }
  ctx.restore();
}

function draw() {
  ctx.clearRect(0, 0, W, H);
  ctx.drawImage(scenery, 0, 0, W, H);
  if (!reduced.matches) {
    for (let i = 0; i < 16; i++) {
      const phase = game.time * 1.8 + i * 11;
      sparkle(ctx, (i * 247 + 40) % W, (i * 73 + 45) % FLOOR + Math.sin(phase) * 5, 2.8 + 2.4 * Math.sin(phase), "#fffde5cd");
    }
  }
  for (const bubble of game.bubbles) drawBubble(bubble.x, bubble.y, bubble.r, false);
  for (const jelly of game.enemies) drawJelly(jelly);
  drawPlayer();
  for (const star of game.stars) {
    ctx.globalAlpha = Math.min(1, star.ttl * 3);
    sparkle(ctx, star.x, star.y, 3 + star.ttl * 6, star.color);
  }
  ctx.globalAlpha = 1;
  if (game.prompt && game.prompt.until > game.time) {
    const x = clamp(game.prompt.x, 34, W - 34);
    const y = Math.max(28, game.prompt.y - (game.time + .75 - game.prompt.until) * 30);
    ctx.font = "900 23px system-ui";
    ctx.textAlign = "center";
    ctx.lineJoin = "round";
    ctx.lineWidth = 4;
    ctx.strokeStyle = "#fffbee";
    ctx.strokeText(game.prompt.text, x, y);
    ctx.fillStyle = "#216552";
    ctx.fillText(game.prompt.text, x, y);
  }
}

function resize() {
  if (!game || game.mode === "ready") return;
  const scale = clamp(canvas.getBoundingClientRect().width * (devicePixelRatio || 1) / W, .6, 2.25);
  canvas.width = Math.round(W * scale);
  canvas.height = Math.round(H * scale);
  ctx.setTransform(canvas.width / W, 0, 0, canvas.height / H, 0, 0);
  makeScenery();
  draw();
}

function loop(now) {
  const dt = Math.min(.032, (now - (previousTime ?? now)) / 1000);
  previousTime = now;
  if (game.mode === "playing" && !help.open) {
    update(dt);
    draw();
  }
  requestAnimationFrame(loop);
}

const bindings = {
  ArrowLeft: "left", KeyA: "left", ArrowRight: "right", KeyD: "right",
  Space: "jump", ArrowUp: "jump", KeyW: "jump", KeyJ: "puff"
};
document.addEventListener("keydown", (event) => {
  if (game.mode !== "playing" || help.open || event.metaKey || event.altKey || event.ctrlKey) return;
  const name = bindings[event.code];
  if (!name || (event.target instanceof Element && event.target.closest("button,a"))) return;
  event.preventDefault();
  keys.add(name);
  if (!event.repeat && name === "jump") game.player.jumpBuffer = .12;
  if (!event.repeat && name === "puff") game.puffQueued = true;
});
document.addEventListener("keyup", (event) => keys.delete(bindings[event.code]));
window.addEventListener("blur", clearInputs);
document.addEventListener("visibilitychange", () => {
  if (document.hidden) clearInputs();
});

for (const button of pads) {
  const name = button.id;
  button.addEventListener("pointerdown", (event) => {
    if (event.button !== 0 || game.mode !== "playing") return;
    event.preventDefault();
    canvas.focus({ preventScroll: true });
    button.setPointerCapture(event.pointerId);
    touches.set(event.pointerId, name);
    button.classList.add("is-held");
    if (name === "jump") game.player.jumpBuffer = .12;
    if (name === "puff") game.puffQueued = true;
  });
  button.addEventListener("lostpointercapture", (event) => {
    touches.delete(event.pointerId);
    button.classList.toggle("is-held", [...touches.values()].includes(name));
  });
  button.addEventListener("click", (event) => {
    if (event.detail !== 0 || game.mode !== "playing") return;
    if (name === "puff") game.puffQueued = true;
    if (name === "jump") game.player.jumpBuffer = .12;
  });
}

get("start").addEventListener("click", advanceLevel);
action.addEventListener("click", advanceLevel);
function advanceLevel() {
  if (game.mode === "ready") {
    startLevel(game.index, game.score, game.hearts);
  } else if (game.mode === "lost") {
    saveProgress(game.index, game.startingScore);
    startLevel(game.index, game.startingScore);
  } else if (game.index < STAGES.length - 1) {
    startLevel(game.index + 1, game.score, Math.min(MAX_HEARTS, game.hearts + 1));
  } else {
    restartGame();
  }
  chime([509, 650]);
}
function restartGame() {
  saveProgress(0, 0);
  startLevel(0);
}
get("restart").addEventListener("click", restartGame);
get("help").addEventListener("click", () => {
  clearInputs();
  help.showModal();
});
get("sound").addEventListener("click", () => {
  muted = !muted;
  store(mutedKey, String(muted));
  updateSound();
  chime([650]);
});
get("language").addEventListener("click", () => {
  english = !english;
  store("lang", t("zh", "en"));
  setLanguage();
});

setLanguage();
const [savedLevel, savedScore, savedHearts] = readProgress();
const completed = savedLevel === STAGES.length;
startLevel(Math.min(savedLevel, STAGES.length - 1), savedScore, savedHearts, completed ? "clear" : "ready");
new ResizeObserver(resize).observe(canvas);
requestAnimationFrame(loop);
