// Paint small cel-shaded parts once, then articulate them around the character's joints.
const castArt = (() => {
  const ink = "#182237";
  const gold = "#ffc455";

  function layer(x, y, w, h, draw) {
    const art = document.createElement("canvas");
    art.width = w * 4;
    art.height = h * 4;
    const c = art.getContext("2d");
    c.scale(4, 4);
    c.translate(-x, -y);
    c.lineCap = c.lineJoin = "round";

    function path(d, color, stroke, width = 1.5) {
      const shape = new Path2D(d);
      if (color) {
        c.fillStyle = color;
        c.fill(shape);
      }
      if (stroke) {
        c.strokeStyle = stroke;
        c.lineWidth = width;
        c.stroke(shape);
      }
    }
    function oval(cx, cy, rx, ry, color, stroke, width = 1) {
      c.beginPath();
      c.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
      c.fillStyle = color;
      c.fill();
      if (stroke) {
        c.strokeStyle = stroke;
        c.lineWidth = width;
        c.stroke();
      }
    }
    draw(path, oval);
    return ctx => ctx.drawImage(art, x, y, w, h);
  }

  const head = layer(-22, -31, 44, 34, (path, oval) => {
    // Wing-tipped cap and windblown locks. The chin is the pivot.
    path("M-12 -17 Q-16 -12 -19 -13 Q-18 -9 -14 -9 L-19 -6 Q-16 -4 -12 -5 Q-13 -3 -16 -2 Q-12 0 -9 -1 Q-6 2 -2 -1 L9 -4 L14 -9 L14 -18Z", "#612f26", ink, 1.8);
    path("M-12 -14 Q-14 -11 -17 -11 L-12 -10 L-16 -7 L-10 -9 L-11 -5 Q-7 -9 -6 -14", "#bb5833");
    path("M-18 -12 Q-15 -11 -13 -13 M-18 -6 L-14 -8", null, "#ffa454", 1);
    path("M-7 -13 Q-8 -9 -8 -6 C-9 -2 -1 .8 6 0 Q14 -1 14 -7 L13 -16Z", "#f4945f", ink, 1.6);
    path("M-2 -12 Q-4 -7 -2 -3 Q1 -.3 7 -1 Q15 -2 13 -10 L8 -13Z", "#ffdaa0");
    path("M-6 -16 L13 -15 L13 -10 L10 -12 L10 -9 L6 -12 L6 -10 Q0 -10 -3 -6 L-3 -4 L-6 -6", "#de7957");
    oval(-6.7, -6.1, 3.25, 3, "#ffbe7a", "#592f33");
    oval(-7, -6, 1.5, 1.3, "#ea7548");
    path("M-12 -15 Q-5 -18 7 -17 L13 -16 L14 -11 Q11 -12 9 -14 L9 -11 L5 -14 Q4 -11 -1 -9 L0 -12 Q-4 -9 -4 -5 L-6 -8 L-10 -8 L-8 -12Z", "#783024", "#462236", 1.2);
    path("M-10 -12 Q-5 -12 -1 -15 Q-3 -12 -8 -10 L-6 -12Z M3 -15 L8 -12 L7 -15", "#dc7238");
    oval(-1.5, -3.4, 2.3, 1.1, "#ff8e6a");
    oval(12, -4.2, 1.2, .9, "#ff8e6a");
    path("M5 -3 Q6.5 -1.8 8.1 -3.4", null, "#883e35", .9);

    path("M-15 -15 Q-20 -20 -14 -25 Q-9 -30 3 -28 Q14 -28 15 -20 L13 -16 Q-5 -16 -11 -12Z", "#116575", ink, 1.8);
    path("M-15 -18 Q-18 -25 -6 -27 Q5 -29 13 -24 Q1 -25 -4 -21 L-10 -17Z", "#1ca1a0");
    path("M-15 -22 Q-10 -28 4 -27 Q-8 -27 -12 -21Z", "#8dedcd");
    path("M-15 -23 Q-11 -28 0 -28", null, "#fff1b6", 1.15);
    path("M-6 -20 Q-4 -25 1 -27 Q-2 -24 -3 -20Z", "#156379");
    path("M-15 -17 L11 -21 L14 -17 Q-6 -15 -13 -12Z", "#793d2d", ink, 1.2);
    path("M-13 -14 Q0 -18 14 -18", null, gold, 1);
    path("M-2 -16 C6 -17 15 -19 19 -16 Q20 -13 8 -13Z", "#154755", ink, 1.5);
    path("M-1 -16 Q14 -19 18 -16 Q12 -16 8 -14Z", "#31b6a8");
    path("M11 -17 Q15 -17 18 -16", null, "#a4f2d0", .9);
    path("M-10 -14 Q-17 -12 -18 -16 L-15 -16 Q-20 -18 -20 -22 Q-15 -19 -10 -19 L-7 -16Z", "#fff4c5", ink, 1.2);
    path("M-18 -20 L-11 -17 L-11 -16Z M-16 -15 L-10 -15 L-12 -14Z", "#75c8c4");
    oval(-9.6, -15.8, 2.35, 2.3, "#d6782d", ink, .9);
    oval(-10.1, -16.4, 1.35, 1.3, "#fff198");
    for (const [x, y, r] of [[11, -21.8, 4.1], [1.5, -21, 5]]) {
      oval(x, y, r, 5, gold, ink, 1.4);
      oval(x, y, r * .68, 3.4, "#783e28", "#af5925", .7);
      oval(x + .3, y + 1.2, r * .54, 2, "#f99024");
      oval(x + .9, y + 2, r * .32, 1, "#ffe267");
      oval(x - 1, y - 1.3, 1.4, 1.15, "#ffffda");
    }
  });

  const eyes = [false, true].map(closed => layer(-2, -12, 18, 11, (path, oval) => {
    if (closed) {
      path("M0 -6 Q2 -8 4 -6 M9 -6 Q11 -8 12 -6", null, ink, 1.55);
      return;
    }
    for (const [x, w] of [[2, 2.5], [10.8, 1.9]]) {
      oval(x, -6.9, w + .35, 3.25, "#fffcda");
      oval(x + .45, -7, w, 3.4, ink);
      oval(x + .65, -5.45, w * .62, 1.14, "#b76224");
      oval(x - .27, -8.4, .97, 1, "#fffdf3");
    }
    path("M-1 -9 Q1 -11 4 -9 M9 -10 Q11 -11 12 -10", null, ink, 1.25);
  }));

  const coat = layer(-15, -20, 28, 26, (path, oval) => {
    path("M-7 -14 L6 -14 C9 -11 7 -5 10 -1 L3 2 L1 0 Q-3 3 -12 1 Q-8 -5 -9 -10Z", "#115262", ink, 1.8);
    path("M-7 -13 L6 -13 Q5 -6 8 -2 L3 0 L1 -2 Q-2 0 -8 0 Q-5 -6 -7 -13", "#13989c");
    path("M2 -12 L5 -12 L6 -4 L3 -3Z M-6 -10 L-2 -11 L-5 -4", "#63dbbd");
    path("M-11 0 Q-5 2 1 -1 L3 1 L9 -2", null, gold, 1.2);
    path("M-10 -3 Q-1 -7 5 -14", null, "#4d2c33", 4.1);
    path("M-10 -4 Q-1 -8 5 -15", null, "#d97933", 2.1);
    oval(4.8, -6, 1, 1, "#fff48d");
  });

  const bag = layer(-10, -10, 20, 20, (path, oval) => {
    path("M-7 -5 Q-1 -7 7 -5 L7 5 Q1 8 -7 6Z", "#a24a25", ink, 1.8);
    path("M-6 -6 L4 -9 L6 -3 L-4 0Z", "#ffffdb", ink, 1.1);
    path("M-5 -6 L0 -4 L4 -8", null, "#bf6341", 1);
    path("M-8 -3 Q0 -5 7 -4 L7 1 Q2 4 -8 2Z", "#e88835", "#63332a", 1.25);
    path("M-7 -2 L7 -3 L3 -1 L-7 0Z", "#ffca62");
    oval(.3, 2, 2.15, 2.15, gold, "#70372f");
    oval(-.25, 1.6, 1, 1, "#fff9bb");
  });

  const collar = layer(-13, -21, 26, 13, (path, oval) => {
    path("M-10 -18 Q-4 -14 8 -17 Q12 -13 7 -11 Q-1 -8 -10 -13Z", "#af2140", ink, 1.5);
    path("M-10 -17 Q-3 -13 8 -16 L8 -13 Q-2 -10 -10 -15Z", "#fc4435");
    path("M-6 -15 Q-1 -13 7 -15", null, "#ff9060", 1.2);
    oval(-9, -14, 3.6, 3.65, "#f43a29", "#5b2531");
    oval(-10, -15, 1.8, 1.55, "#ff9d49");
  });

  const boots = [false, true].map(near => layer(-5, -7, 14, 13, path => {
    path("M-3 -4 L3 -4 L3 -1 Q8 0 7 3 Q4 4 -3 3Z", near ? "#b85427" : "#743933", ink, 1.6);
    path("M-3 -3 L3 -3", null, near ? "#ffdf9a" : "#d99357", 1.65);
    path("M0 0 Q5 -2 6 1 L1 2Z", near ? "#f58f44" : "#bd6435");
    path("M-3 2 L7 2", null, "#442433", 1.3);
  }));

  const letter = layer(-3, -10, 14, 12, (path, oval) => {
    path("M-1 -8 H9 V-1 H-1Z", "#ffedb0", ink, 1.3);
    path("M-1 -8 L4 -4 L9 -8", "#fff8d9", "#965034", .8);
    oval(4, -4.5, 1.5, 1.5, "#c73227");
  });

  const beetle = layer(-20, -30, 40, 31, (path, oval) => {
    path("M-16 -9 C-17 -29 9 -33 15 -16 Q20 -6 9 -4 L-11 -5Z", "#96263a", ink, 1.8);
    path("M-15 -14 C-12 -28 8 -30 14 -16 L7 -13 Q-2 -9 -15 -11Z", "#ee342d");
    path("M-14 -16 Q-8 -28 6 -23 Q-3 -23 -5 -16 L-13 -13Z", "#ff6940");
    path("M-13 -19 Q-5 -29 8 -22", null, "#ffb251", 1.5);
    path("M-7 -10 Q-9 -22 1 -25", null, "#702438", 2.4);
    path("M-8 -10 Q-10 -22 0 -25", null, "#ffac40", 1.2);
    oval(-10, -20, 2.3, 1.2, "#fff3b4");
    path("M-15 -11 L1 -11 L11 -7 L9 -4 Q-4 -1 -14 -5Z", "#363954", ink, 1.7);
    path("M-16 -11 L-2 -10", null, "#fb9950", 2);
    oval(-8.6, -12, 4.6, 4.6, "#e98b37", ink, 1.3);
    oval(-8.6, -12, 3.2, 3.2, "#7e3b24");
    oval(-8.6, -12, 1.8, 1.8, "#ffcf63");
    path("M-2 -14 Q-2 -20 6 -17 L10 -15 Q18 -21 18 -12 Q17 -4 8 -5 Q-2 -5 -2 -14Z", "#11182c", "#862035", 1.55);
    path("M0 -14 Q5 -13 8 -11 C7 -5 0 -8 0 -14 M12 -11 Q14 -13 16 -14 C17 -9 13 -7 12 -11", "#ff8a12");
    path("M1 -13 L7 -11 Q3 -8 1 -13 M13 -11 L16 -13 Q15 -9 13 -11", "#fff788");
    path("M-1 -17 Q3 -18 9 -14 M11 -15 L15 -18", null, "#ff723b", 1.6);
  });

  return { head, eyes, coat, bag, collar, boots, letter, beetle };
})();

function paintEnemy(ctx, enemy, time) {
  const walk = time * 17 + enemy.min;
  ctx.save();
  ctx.translate(enemy.x + enemy.w / 2, enemy.y + enemy.h);
  ctx.scale(enemy.dir, 1);
  ctx.imageSmoothingQuality = "medium";
  ctx.lineCap = ctx.lineJoin = "round";
  ctx.beginPath();
  ctx.ellipse(0, .5, 17, 2.5, 0, 0, Math.PI * 2);
  ctx.fillStyle = "#160d28a8";
  ctx.fill();
  for (let i = 0; i < 6; i++) {
    const x = i % 3 * 10 - 12 + (i < 3 ? 4 : 0);
    const phase = walk + i * Math.PI;
    const tip = x + Math.sin(phase) * 2.8;
    ctx.beginPath();
    ctx.moveTo(x * .65, -7);
    ctx.lineTo(tip + 2, -5);
    ctx.lineTo(tip, -1.4 - Math.max(0, Math.cos(phase)) * 2.5);
    ctx.strokeStyle = "#14182c";
    ctx.lineWidth = 3.4;
    ctx.stroke();
    if (i >= 3) {
      ctx.strokeStyle = "#8d94ac";
      ctx.lineWidth = 1.1;
      ctx.stroke();
    }
  }
  ctx.translate(0, -Math.abs(Math.sin(walk)) * 1.1);
  ctx.rotate(.055 * Math.cos(walk));
  const antenna = 4 + 1.4 * Math.sin(walk * .5);
  ctx.strokeStyle = "#271b32";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(6, -22);
  ctx.lineTo(antenna, -28);
  ctx.moveTo(10, -20);
  ctx.lineTo(antenna + 11, -26);
  ctx.stroke();
  for (let i = 0; i < 2; i++) {
    ctx.beginPath();
    ctx.arc(antenna + 11 * i, -28 + 2 * i, 1.6, 0, 2 * Math.PI);
    ctx.stroke();
    ctx.fillStyle = "#ffb63e";
    ctx.fill();
  }
  castArt.beetle(ctx);
  ctx.restore();
}

function paintCourier(ctx, p, time, zoom = 1) {
  const speed = Math.min(1, Math.abs(p.vx) / 345);
  const run = p.grounded ? speed : 0;
  const rise = p.grounded ? 0 : clamp(-p.vy / 550, -1, 1);
  const spring = p.springing && rise > 0;
  const hurt = p.invulnerable > 1.15 && p.vx * p.facing < 0;
  const step = time * 21;
  const stride = Math.sin(step) * run;
  const breath = Math.sin(time * 3.6);
  const lift = 2.55 * stride * stride + breath * (1 - speed) * .6;
  const lean = hurt ? -.35 : speed * .21 - rise * .09;
  ctx.save();
  ctx.translate(p.x + p.w / 2, p.y + p.h);
  ctx.scale(p.facing * zoom, zoom);
  ctx.imageSmoothingQuality = "medium";
  ctx.lineJoin = ctx.lineCap = "round";
  if (p.invulnerable > 0) ctx.globalAlpha *= .76 + Math.cos(p.invulnerable * 31) * .23;

  function limb(x, y, elbowX, elbowY, tipX, tipY, color) {
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(elbowX, elbowY);
    ctx.lineTo(tipX, tipY);
    ctx.lineWidth = 7.6;
    ctx.strokeStyle = "#152036";
    ctx.stroke();
    ctx.lineWidth = 4.65;
    ctx.strokeStyle = color;
    ctx.stroke();
  }

  // Keep the support foot flat until push-off. The other boot folds up behind.
  for (let side = 0; side < 2; side++) {
    const sign = side ? -1 : 1;
    const swing = Math.max(0, .56 - Math.cos(step) * sign) * run;
    const x = p.grounded ? (4 * (1 - run) - 13 * stride) * sign : sign * (11 + 2 * rise);
    const y = p.grounded ? -4 - 6 * swing : (side ? -9.5 - 1.5 * rise : -7 - rise);
    const kneeX = x * .48 + (p.grounded ? 4 * swing : 4.2);
    const kneeY = (y - 14 - lift) / 2 - .29 * x;
    limb(2 * sign, -13 - lift, kneeX, kneeY, x, y, side ? "#455e75" : "#32455e");
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(p.grounded ? swing * (.43 - .043 * x) : side ? .91 : -.28 + rise * .13);
    castArt.boots[side](ctx);
    ctx.restore();
  }

  ctx.translate(0, -13 - lift);
  ctx.rotate(lean);
  // The two scarf tails follow the vertical airflow with slightly different lag.
  ctx.save();
  ctx.translate(-7, -14);
  ctx.rotate(-lean - .16 * (1 - speed) - .43 * rise);
  const length = 26 + 12 * speed;
  for (let i = 0; i < 2; i++) {
    const phase = time * 8 + i * 2;
    const a = Math.sin(phase) * 5;
    const b = Math.sin(phase - 1.8) * 5;
    const tip = length - (1 - i) * 9;
    ctx.beginPath();
    ctx.moveTo(0, -2);
    ctx.bezierCurveTo(-11, a - 5, -18, b - 4, -tip, b - 3);
    ctx.lineTo(-tip + 4, b);
    ctx.lineTo(-tip - 1, b + 3);
    ctx.bezierCurveTo(-19, b + 4, -9, a + 4, 0, 3);
    ctx.closePath();
    ctx.strokeStyle = "#602133";
    ctx.lineWidth = 2.7;
    ctx.stroke();
    ctx.fillStyle = i ? "#ff3624" : "#a41d35";
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-3, -1);
    ctx.bezierCurveTo(-11, a - 3.8, -18, b - 3, -tip + 3, b - 2.2);
    ctx.lineWidth = 1.35;
    ctx.strokeStyle = i ? "#ff9960" : "#e94937";
    ctx.stroke();
    ctx.rotate(-.185);
  }
  ctx.restore();

  function sleeve(near) {
    const sign = near ? -1 : 1;
    const swing = sign * stride;
    const x = p.grounded ? sign * (9 - 4 * run) + swing * 12 : sign * (18.3 - .5 * rise);
    const y = p.grounded ? -2 - 8 * swing * swing : near ? -8 + 4 * rise : spring ? -24 : -14 - 2 * rise;
    const elbowY = p.grounded ? -6 + 2 * run : (y - 8) / 2;
    limb(sign * 5, -11, (sign * 7 + x) / 2 - 2, elbowY, x, y, near ? "#1eb3aa" : "#126578");
    ctx.lineWidth = 1.75;
    ctx.strokeStyle = near ? "#ffe282" : "#bf753f";
    ctx.beginPath();
    ctx.moveTo(sign * 5, -10);
    ctx.lineTo(sign * 5 * .63 + x * .37 - 1.5, elbowY * .69 - 3.2);
    ctx.stroke();
    if (!near) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(-lean - .27 - .13 * rise);
      castArt.letter(ctx);
      ctx.restore();
    }
    ctx.beginPath();
    ctx.arc(x, y, 3.3, 0, Math.PI * 2);
    ctx.fillStyle = near ? "#ffc282" : "#e49953";
    ctx.fill();
    ctx.strokeStyle = "#202239";
    ctx.lineWidth = 1.45;
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(x + .2, y - 1.3, 1.7, .95, -.3, 0, 2 * Math.PI);
    ctx.fillStyle = "#ffecad";
    ctx.fill();
  }
  sleeve(false);
  castArt.coat(ctx);
  ctx.save();
  ctx.translate(-10 - speed * 2, -5 - lift * .42);
  ctx.rotate(-.12 - speed * .17 + stride * .16);
  castArt.bag(ctx);
  ctx.restore();
  sleeve(true);
  castArt.collar(ctx);
  ctx.translate(.6, -15);
  ctx.rotate(-lean * .72 - rise * .17 + .037 * (stride + breath));
  castArt.head(ctx);
  castArt.eyes[hurt || (p.grounded && (time + .93) % 3.73 < .11) ? 1 : 0](ctx);
  ctx.restore();
}
