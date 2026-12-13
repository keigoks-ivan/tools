const landscapes = new Map();
const terrain = {
  dusk: ["#152927", "#283e32", "#a9a572", "#596e43", "#f6ce8c"],
  morning: ["#163234", "#294e43", "#b2bf83", "#567c59", "#e1edae"],
  millstream: ["#162e36", "#28484b", "#9db9a2", "#537e74", "#abd9ce"],
  leafbridge: ["#332725", "#504037", "#d6a16e", "#8c5c44", "#f8ad72"],
  copper: ["#352e29", "#46372e", "#d7ad71", "#836449", "#ffd28f"],
  "gale-ridge": ["#253440", "#3a4c54", "#c2c7a9", "#687e77", "#e4e3bf"],
  night: ["#222b40", "#313b51", "#b4b3d6", "#596282", "#b8c7ff"],
  starwood: ["#192c36", "#2d434d", "#9bbed1", "#4c727d", "#9ee3d9"],
  bellworks: ["#242937", "#3a4050", "#bcb5c9", "#6a6379", "#d5bfef"],
  summit: ["#203134", "#394a47", "#d4be91", "#7e795b", "#ffdda2"],
};

function landscape(key) {
  if (!landscapes.has(key)) {
    const image = new Image();
    image.src = `${key}.webp`;
    landscapes.set(key, image);
  }
  return landscapes.get(key);
}

function noise(seed) {
  const n = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
  return n - Math.floor(n);
}

function fill(ctx, color, x, y, w, h) {
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x), Math.round(y), w, h);
}

function polygon(ctx, color, points) {
  ctx.beginPath();
  ctx.moveTo(points[0][0], points[0][1]);
  for (let i = 1; i < points.length; i += 1) ctx.lineTo(points[i][0], points[i][1]);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
}

function halo(ctx, x, y, radius, color) {
  const gradient = ctx.createRadialGradient(x, y, 1, x, y, radius);
  gradient.addColorStop(0, color);
  gradient.addColorStop(1, color.startsWith("#") ? color.slice(0, 7) + "00" : "transparent");
  ctx.fillStyle = gradient;
  ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
}

function shine(ctx, x, y, r, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x, y - r);
  ctx.quadraticCurveTo(x + r * .1, y - r * .1, x + r * .78, y);
  ctx.quadraticCurveTo(x + r * .1, y + r * .1, x, y + r);
  ctx.quadraticCurveTo(x - r * .1, y + r * .1, x - r * .78, y);
  ctx.quadraticCurveTo(x - r * .1, y - r * .1, x, y - r);
  ctx.fill();
}

// Fine linework and enamel are drawn once and reused at different zoom levels.
function stamp(size, draw) {
  const tile = document.createElement("canvas");
  tile.width = tile.height = size * 3;
  const c = tile.getContext("2d");
  c.scale(3, 3);
  c.translate(size / 2, size / 2);
  c.lineJoin = c.lineCap = "round";
  const path = (d, color, edge, weight = 1.5) => {
    const shape = new Path2D(d);
    if (color) {
      c.fillStyle = color;
      c.fill(shape);
    }
    if (edge) {
      c.strokeStyle = edge;
      c.lineWidth = weight;
      c.stroke(shape);
    }
  };
  draw(c, path);
  return (ctx, x, y) => ctx.drawImage(tile, x - size / 2, y - size / 2, size, size);
}

const mailBird = stamp(52, (c, path) => {
  for (const dir of [1, -1]) {
    c.save();
    c.scale(dir, 1);
    path("M9 -1Q15 -4 22 -9Q22 -3 17 -1L20 -1Q17 4 14 4L16 5Q12 9 6 7Z", "#ffe8a9", "#793b21", 2);
    path("M7 1Q16 -3 21 -8Q18 -2 10 2L18 0L9 5Z", "#fffef2");
    c.restore();
  }
});
const crystal = stamp(34, (c, path) => {
  path("M0 -13L9 0L0 13L-9 0Z", "#ff9714", "#6a321d", 3);
  path("M0 -13L9 0L0 13L-9 0Z", null, "#fff2a3", 1.2);
  path("M0 -11L0 0L-7 0Z", "#fff9ce");
  path("M0 -11L7 0H0Z", "#ffd52c");
  path("M7 0L0 11V0Z", "#f46016");
  path("M0 -6L4 0L0 6L-4 0Z", "#ffde54");
  shine(c, -1, -1, 5, "#fffce3");
});

function paintSeed(ctx, seed, time) {
  const t = time * 3.7 + seed.x * .044;
  const x = seed.x;
  const y = seed.y + 2.5 * Math.sin(t);
  halo(ctx, x, y, 26, "#ffbf2294");
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(.83, .66 + .27 * Math.sin(2 * t));
  mailBird(ctx, 0, 0);
  ctx.restore();
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(.92 + .1 * Math.cos(t), .94);
  crystal(ctx, 0, 0);
  ctx.restore();
  const glint = Math.max(0, Math.cos(t * 1.34));
  if (glint > .4) shine(ctx, x + 4, y - 6, glint * 5, "#ffffff");
}

const lamps = [false, true].map(lit => stamp(108, (c, path) => {
  const ink = "#152538";
  path("M-6 45L-5 38L-3 35L-2 -36L2 -36L3 35L5 38L6 45Z", "#324655", ink, 2.6);
  path("M-1 37V-35M-6 40H5M-4 32H4M-4 -18H4M-4 -22H4", null, "#c28846", 1.5);
  path("M0 -24Q7 -32 13 -31M-2 -33Q11 -40 23 -35", null, ink, 4);
  path("M1 -34Q12 -40 22 -36", null, "#e6ab59", 1.5);
  path("M-5 -37L0 -47L5 -37L0 -33Z", "#cb8135", ink);
  path("M0 -45L0 -36L-3 -37Z", "#fff3ab");
  path("M18 -36V-30M0 -20Q9 -22 12 -35", null, ink);
  path("M8 -22L18 -31L28 -22L25 -5L18 0L11 -5Z", ink, ink, 2.3);
  path("M10 -20H26L24 -7H12Z", lit ? "#ff8e2c" : "#657479");
  path("M14 -20H22L21 -7H15Z", lit ? "#ffdf5b" : "#82918c");
  path("M8 -22H28M10 -5H26M18 0V3", null, "#ebaf53", 1.5);
  path("M13 -24L18 -29L23 -24Z", "#95633d");
  if (lit) {
    halo(c, 18, -14, 34, "#ff97229c");
    halo(c, 18, -14, 16, "#ffea8194");
    shine(c, 18, -14, 7, "#fffddd");
  }
}));

function paintLantern(ctx, x, y, time, lit = true) {
  lamps[Number(lit)](ctx, x, y - 45);
  if (lit) halo(ctx, x + 18, y - 59, 36 + 5 * Math.sin(time * 4 + x), "#ffc36065");
}

function paintSign(ctx, x, reached, time) {
  paintLantern(ctx, x - 29, PLAYFIELD.floor, time, reached);
  ctx.save();
  ctx.translate(x, PLAYFIELD.floor);
  ctx.strokeStyle = "#172a36";
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(0, -72);
  ctx.stroke();
  ctx.strokeStyle = "#c28444";
  ctx.lineWidth = 2;
  ctx.stroke();
  polygon(ctx, "#ffdd8a", [[-5,-71],[0,-78],[5,-71],[0,-66]]);
  const tip = Math.sin(time * 5) * 3;
  const wave = new Path2D(`M2 -66Q14 -70 24 -66T47 ${-66 + tip}L38 -55L47 ${-43 + tip}Q35 -39 22 -43T2 -43Z`);
  ctx.fillStyle = reached ? "#fa4e27" : "#147684";
  ctx.fill(wave);
  ctx.strokeStyle = "#ffd681";
  ctx.lineWidth = 1.4;
  ctx.stroke(wave);
  polygon(ctx, "#fff2c8", [[10,-61],[28,-61],[19,-54]]);
  polygon(ctx, "#fff2c8", [[10,-59],[19,-52],[28,-59],[28,-49],[10,-49]]);
  if (reached) halo(ctx, 20, -56, 42, "#ffcb526c");
  ctx.restore();
}

const postbox = stamp(146, (c, path) => {
  const ink = "#251d2c";
  path("M-32 60V-31A32 32 0 0 1 32 -31V60Z", "#93232a", ink, 4);
  path("M-29 54V-30A28 28 0 0 1 27 -30V54Z", "#de3c29");
  path("M-24 -36Q-18 -53 0 -54M-24 -11V41", null, "#ff9060", 3.5);
  path("M-34 -29L-36 -23H36L34 -29Z M-36 47H36V54H-36Z M-39 55H39V62H-39Z", "#a16338", ink, 2);
  path("M-33 -28H33M-35 48H35M-38 56H38", null, "#ffd676", 2.4);
  path("M-22 -13H22V-2H-22Z", "#321c2a", "#ffba55", 2);
  path("M-17 10H17V33H-17Z", "#ffe99e", "#832027", 2);
  path("M-17 33L-3 20M17 33L3 20M-17 10L0 24L17 10", null, "#bd783d", 1.8);
  path("M-4 22A4 4 0 1 1 4 22A4 4 0 1 1 -4 22", "#bf2827");
  shine(c, 0, -42, 11, "#ffde74");
});

function paintMailbox(ctx, x, time) {
  const y = PLAYFIELD.floor;
  // The final ledge sometimes spans spikes. Keep the destination in the clear beyond them.
  const beam = ctx.createLinearGradient(x - 17, y, x + 41, y);
  beam.addColorStop(0, "#fff38200");
  beam.addColorStop(.5, "#fff3824f");
  beam.addColorStop(1, "#fff38200");
  ctx.fillStyle = beam;
  ctx.fillRect(x - 17, y - 226, 58, 226);
  halo(ctx, x + 12, y - 226, 77, "#ffbd4580");
  ctx.save();
  ctx.translate(x + 12, y - 226 + Math.sin(time * 3) * 3);
  ctx.save();
  ctx.scale(2.32, 1.8 + .55 * Math.sin(time * 7));
  mailBird(ctx, 0, 0);
  ctx.restore();
  ctx.scale(.58, .58);
  postbox(ctx, 0, 0);
  ctx.restore();
  for (let i = 0; i < 8; i++) {
    const t = (time * .5 + i / 8) % 1;
    shine(ctx, x + 12 + Math.sin(i * 7.9) * 17, y - 5 - t * 190, 4.8 * Math.sin(t * Math.PI), "#fff2b1");
  }
}

function paintBrambles(ctx, x, w) {
  const n = Math.round(w / 14);
  const spacing = w / n;
  const y = PLAYFIELD.floor;
  for (let j = 0; j < n; j++) {
    const left = x + spacing * j;
    const right = left + spacing;
    const peak = left + spacing * .5;
    polygon(ctx, "#371929", [[left-1,y+2],[peak,y-21],[right+1,y+2]]);
    polygon(ctx, "#ed3739", [[left+1,y-1],[peak,y-18],[right-1,y-1]]);
    polygon(ctx, "#ffb683", [[left+1,y-1],[peak,y-18],[peak-1,y-3]]);
    polygon(ctx, "#fff7ce", [[peak-2,y-11],[peak,y-18],[peak+2,y-11]]);
  }
  fill(ctx, "#481f2a", x, y, w, 4);
  fill(ctx, "#d55738", x, y, w, 1.5);
}

function paintMotes(ctx, particles) {
  for (const mote of particles) {
    const { type, x, y, life, size, color } = mote;
    ctx.globalAlpha = Math.min(1, life * 3);
    if (type === "ring") {
      const progress = 1 - life / .36;
      const r = 8 + (1 - (1 - progress) ** 2) * 32;
      ctx.beginPath();
      ctx.ellipse(x, y, r, r * (mote.flat ? .16 : 1), 0, 0, Math.PI * 2);
      ctx.lineWidth = life * 7;
      ctx.strokeStyle = color;
      ctx.stroke();
    } else if (type === "star") {
      shine(ctx, x, y, size * Math.min(2, 6 * life), color);
    } else {
      ctx.globalAlpha *= .54;
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.ellipse(x, y, size * 1.6, size, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
}

function paintGroundShadow(ctx, player, platforms) {
  const x = player.x + player.w / 2;
  const feet = player.y + player.h;
  const y = platforms.reduce((nearest, platform) => {
    if (platform.y >= feet - .03 && platform.x < x && x < platform.x + platform.w) {
      return Math.min(nearest, platform.y);
    }
    return nearest;
  }, Infinity);
  const height = y - feet;
  if (height > 115) return;
  ctx.fillStyle = `rgba(10, 20, 25, ${.66 * (1 - height / 116)})`;
  ctx.beginPath();
  ctx.ellipse(x, y + 2.5, 15 + Math.max(0, height) * .045, 3.5, 0, 0, 2 * Math.PI);
  ctx.fill();
}

function renderScene(ctx, width, run, camera, time, particles, titleScreen) {
  const span = width * fieldScale;
  const course = run.course;
  if (titleScreen) {
    valley.title(ctx, span, time);
    return;
  }
  const ambient = reducedMotion.matches ? 0 : time;
  // Above ordinary jumps, ease the camera up with the courier. Reserve space for the HUD.
  const crown = baseline + (run.player.y - 18 - PLAYFIELD.floor) * fieldScale;
  const delta = hudClearance - crown;
  const lift = delta > 48 ? delta : Math.max(0, delta + 48) ** 2 / 192;
  valley.backdrop(ctx, span, width, camera, ambient, course, lift);
  ctx.save();
  ctx.translate(0, baseline + lift);
  ctx.scale(fieldScale, fieldScale);
  ctx.translate(-camera, -PLAYFIELD.floor);
  const visible = (x, margin) => x >= camera - margin && x <= camera + width + margin;
  for (const platform of course.platforms) {
    paintPlatform(ctx, platform, camera, width, ambient, terrain[course.background]);
    if (!platform.ground || platform.w < 290) continue;
    const x = platform.x + (platform.x ? 43 : platform.w * .32);
    if (visible(x, 65) && !course.checkpoints.some(post => Math.abs(x - post) < 112)) {
      paintLantern(ctx, x, PLAYFIELD.floor, ambient);
    }
  }
  course.checkpoints.forEach((post, index) => {
    if (visible(post, 85)) paintSign(ctx, post, index < run.checkpoint, ambient);
  });
  if (visible(course.goal, 136)) paintMailbox(ctx, course.goal, ambient);
  for (const [x, w] of course.spikes) {
    if (x + w >= camera && x <= camera + width) paintBrambles(ctx, x, w);
  }
  for (const seed of run.seeds) {
    if (!seed.taken && visible(seed.x, 27)) paintSeed(ctx, seed, ambient);
  }
  for (const enemy of run.enemies) {
    if (enemy.alive && visible(enemy.x, 42)) paintEnemy(ctx, enemy, time);
  }
  paintGroundShadow(ctx, run.player, course.platforms);
  paintMotes(ctx, particles);
  paintCourier(ctx, run.player, time);
  ctx.restore();
  valley.near(ctx, span, camera, course.background);
}
