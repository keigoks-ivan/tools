// All drift is in screen space. Only the farther landscape follows route progress.
const valley = (() => {
  const cover = new Image();
  cover.src = "windspire.jpg";
  const wind = (n, width) => n - width * Math.floor(n / width);
  const TAU = 2 * Math.PI;
  const foliage = new Map();
  const climates = {
    dusk:         ["#ffda89", "#d27029", "#142837", "leaves"],
    morning:      ["#fff59b", "#9ccc4f", "#102d32", "leaves"],
    millstream:   ["#dbfffd", "#93dfff", "#102d3f", "spray"],
    leafbridge:   ["#ffae54", "#fa5023", "#411831", "maple"],
    copper:       ["#ffd77b", "#ff762c", "#31192a", "embers"],
    "gale-ridge": ["#fffffb", "#c6eaff", "#213653", "snow"],
    night:        ["#fff7ba", "#f3b1ff", "#111239", "stars"],
    starwood:     ["#9affec", "#4efcfa", "#101335", "fireflies"],
    bellworks:    ["#ffbd98", "#cd99fe", "#1d1132", "stars"],
    summit:       ["#fff8c8", "#ffbb48", "#142742", "feathers"],
  };

  const airship = stamp(190, (c, path) => {
    const ink = "#302844";
    const canvas = c.createLinearGradient(0, -40, 0, 24);
    canvas.addColorStop(0, "#fff4ba");
    canvas.addColorStop(.27, "#ffd48c");
    canvas.addColorStop(.68, "#c5714a");
    canvas.addColorStop(1, "#52374b");
    path("M-45 -19L-73 -41L-68 -21L-81 -22L-63 -9L-74 13L-33 0Z", "#873841", ink, 2);
    path("M-76 -21L-48 -16M-66 -33L-49 -19M-66 7L-44 -4", null, "#ffbd63");
    path("M-38 -2L-23 42L-2 -3L19 43L42 0M0 0V43", null, ink);
    path("M-65 -13C-34 -56 62 -51 70 -13C66 29 -35 29 -65 -13Z", canvas, ink, 2);
    path("M-58 -13Q10 -41 68 -13Q14 15 -58 -13Z", "#a53632");
    path("M-32 -33Q-46 -9 -26 6L-18 10Q-38 -7 -24 -35Z M28 -38Q54 -14 27 12L36 9Q60 -12 36 -36Z", "#664047");
    path("M-62 -14Q-2 -43 67 -14M-62 -12Q4 13 67 -11M-32 -33Q-46 -9 -26 6M36 -35Q60 -12 36 9", null, "#f3b95e", 1.3);
    path("M-6 -19H16V-6H-6Z", "#fff5ca");
    path("M-6 -19L5 -10L16 -19", null, "#bd673a", 2);
    path("M-28 34L-24 24H16L21 34L34 32Q22 53 -11 49L-32 42L-39 32Z", "#674138", ink, 2);
    path("M-35 35Q-1 42 31 34M-21 43L9 46", null, "#d89245", 2);
    path("M-30 24L-18 18H15L22 24Z", "#973431", ink);
    for (let i = 0; i < 5; i++) {
      c.fillStyle = "#ffdf76";
      c.fillRect(-21 + i * 7, 26, 4, 7);
    }
    halo(c, -5, 30, 23, "#ffb53686");
  });

  function mailFlight(ctx, span, camera, time) {
    const x = wind(span * .198 + 110 + time * 13 - camera * .163, span + 400) - 110;
    if (x > span + 105) return;
    ctx.save();
    ctx.translate(x, 188 + 17 * Math.sin(time * .74) + 8 * Math.sin(camera * .0013));
    const size = clamp(span / 1050, .49, 1);
    ctx.scale(size, size);
    ctx.rotate(-.074 + Math.sin(time * 1.27) * .042);
    ctx.globalAlpha = .78;
    airship(ctx, 0, 0);
    ctx.strokeStyle = "#52354b";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-31, 38);
    ctx.lineTo(-44, 38);
    ctx.stroke();
    ctx.fillStyle = "#d99f6a";
    ctx.beginPath();
    ctx.ellipse(-43, 38, 1.5, 2 + Math.abs(Math.sin(time * 18)) * 13, -.13, 0, TAU);
    ctx.fill();
    halo(ctx, 17, 31, 10, "#ffbf4699");
    ctx.restore();
  }

  function title(ctx, span, time) {
    const h = PLAYFIELD.height;
    const portrait = span <= 1.2 * h && ctx.canvas.clientHeight > 500;
    const size = portrait ? h * .69 : Math.max(h, span / 2);
    const anchor = portrait ? .858 : Math.max(.63, .91 - span / 620 * .14);
    const x = (span - size * 2) * anchor;
    ctx.fillStyle = "#071f37";
    ctx.fillRect(0, 0, span, h);
    if (cover.naturalWidth) ctx.drawImage(cover, x, 0, size * 2, size);
    if (portrait) {
      const shade = ctx.createLinearGradient(0, size * .64, 0, size);
      shade.addColorStop(0, "#071f3700");
      shade.addColorStop(1, "#071f37");
      ctx.fillStyle = shade;
      ctx.fillRect(0, size * .64, span, size);
    }
    ctx.globalAlpha = .16 + .06 * Math.sin(time * 1.54);
    halo(ctx, x + size * 1.84, 15, size * .55, "#ffe999");
    ctx.globalAlpha = 1;
    weather(ctx, span, 0, time, "dusk", true);
  }

  function weather(ctx, span, camera, time, key, isTitle = false) {
    const [light, accent, , kind] = climates[key];
    const count = Math.ceil(span / 15);
    const snow = kind === "snow";
    const spray = kind === "spray";
    const ember = kind === "embers";
    const leaf = kind === "leaves" || kind === "maple" || kind === "feathers";
    const dark = kind === "stars" || kind === "fireflies";
    ctx.save();
    for (let i = 0; i < count; i++) {
      const depth = noise(i + 12);
      const t = time * (.78 + depth * .54) + i;
      const speed = (snow ? 62 : leaf ? 41 : 14) * (.4 + depth);
      const x = wind(noise(i + 99) * span - speed * time - camera * (.23 + depth * .6), span + 50) - 25;
      const vy = snow ? 33 : ember || spray ? -45 : dark ? -6 : 8;
      const y = wind(noise(i + 400) * 617 + Math.sin(t) * 15 + time * vy, 645) - 15;
      const size = 1 + depth * 1.35;
      const alpha = .43 + .31 * Math.sin(t * 1.8);
      ctx.globalAlpha = alpha;
      if (leaf && i % (kind === "maple" ? 3 : 6) === 0) {
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(Math.sin(t * 2) * 1.4 + i);
        ctx.scale(size * 1.3, (.2 + Math.abs(Math.sin(t * 3))) * size);
        ctx.fillStyle = kind === "feathers" ? "#fffae2" : accent;
        ctx.beginPath();
        ctx.moveTo(-4, 0);
        ctx.quadraticCurveTo(-2, -3.2, 4, 0);
        ctx.quadraticCurveTo(-1, 4.3, -4, 0);
        ctx.fill();
        polygon(ctx, light, [[-4,0],[2,-.25],[0,.65]]);
        ctx.restore();
      } else {
        if (dark || i % 5 === 0) halo(ctx, x, y, size * (dark ? 6 : 4), accent + "9c");
        if (i % 8 === 0 && !snow) shine(ctx, x, y, size * 2.4, light);
        else {
          ctx.fillStyle = i % 3 ? light : accent;
          ctx.beginPath();
          ctx.ellipse(x, y, size * .85, size * (ember ? .33 : .65), -.56, 0, TAU);
          ctx.fill();
        }
      }
    }
    if (!isTitle) {
      if (dark) {
        for (let i = 0; i < 2; i++) {
          const t = wind(time * .26 + .71 * i, 1);
          if (t > .24) continue;
          const x = (.86 - .44 * i) * span - t * 690;
          const y = 85 + t * 392;
          ctx.globalAlpha = .82 * Math.sin(t / .24 * Math.PI);
          const tail = ctx.createLinearGradient(x, y, x + 90, y - 51);
          tail.addColorStop(0, light);
          tail.addColorStop(1, "#b3e8ff00");
          polygon(ctx, tail, [[x - 1, y], [x + 90,y - 51], [x + 1, y + 1.5]]);
          shine(ctx, x, y, 3, "#fffcee");
        }
      } else if (!snow && !ember) {
        // A loose flock tacks across the wind, with the wings on separate beats.
        const left = wind(span * .31 + 17 * time - camera * .071, span + 320) - 68;
        ctx.fillStyle = "#19283b";
        for (let i = 0; i < 6; i++) {
          const x = left + i * 17;
          const y = 144 + Math.sin(time * .62 + i) * 6 + Math.abs(i - 3) * 8 + noise(i) * 12;
          const f = Math.sin(time * 5 + i * 6.93) * 4 - 2;
          ctx.globalAlpha = .56 + noise(i) * .23;
          ctx.beginPath();
          ctx.moveTo(x - 7, y + f);
          ctx.quadraticCurveTo(x - 3, y + f * .32 - 2.8, x, y);
          ctx.quadraticCurveTo(x + 3, y + f * .32 - 2.8, x + 7, y + f);
          ctx.quadraticCurveTo(x + 2, y + f * .46, x, y + 2);
          ctx.quadraticCurveTo(x - 3, y + f * .46, x - 7, y + f);
          ctx.fill();
        }
      }
      for (let i = 0; i < 5; i++) {
        const x = wind(span * noise(34 + i) - 120 * time - camera * .36, span + 240) - 240;
        const y = 174 + noise(i + 2) * 232;
        const curve = Math.sin(i + time * 2) * 9;
        const g = ctx.createLinearGradient(x, 0, x + 195, 0);
        g.addColorStop(0, "#fffffb00");
        g.addColorStop(.24, light);
        g.addColorStop(1, "#fffef900");
        ctx.globalAlpha = snow ? .53 : .21;
        ctx.strokeStyle = g;
        ctx.lineWidth = .9;
        ctx.beginPath();
        ctx.moveTo(x, y + curve);
        ctx.bezierCurveTo(x + 60, y - curve, x + 75, y + curve, x + 195, y - 17);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  // Small, reusable clusters cross at a different speed from the cliff and distant sky.
  function bough(tone, bright, id) {
    const key = tone + bright + id;
    if (foliage.has(key)) return foliage.get(key);
    const tile = document.createElement("canvas");
    tile.width = 540;
    tile.height = 288;
    const ctx = tile.getContext("2d");
    ctx.scale(2, 2);
    ctx.translate(135, 143);
    for (let i = 0; i < 55; i++) {
      const n = id * 832 + i;
      const x = -95 + 190 * noise(n);
      const height = (24 + noise(n + 65) * 98) * (1 - Math.abs(x / 130));
      const lean = (noise(n + 900) - .55) * 54;
      ctx.strokeStyle = ctx.fillStyle = tone;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.quadraticCurveTo(x, -height * .73, x + lean, -height);
      ctx.stroke();
      for (let j = 0; j < 8; j++) {
        const k = n + j * 63;
        const fraction = .3 + j * .095;
        const u = x + lean * fraction * fraction;
        const v = -height * fraction;
        const a = (j % 2 ? -1 : 1) * (.38 + noise(k + 20) * .77);
        const r = 3 + noise(k + 50) * 9;
        ctx.fillStyle = tone;
        ctx.beginPath();
        ctx.ellipse(u + Math.cos(a) * r * (j % 2 ? 1 : -1), v - Math.sin(Math.abs(a)) * r, r, r * .35, a, 0, TAU);
        ctx.fill();
        if (j === 7 && i % 3 === 1) {
          ctx.globalAlpha = .66;
          ctx.fillStyle = bright;
          ctx.beginPath();
          ctx.ellipse(u, v - 4, 2.5, 5.7, -.34, 0, TAU);
          ctx.fill();
          ctx.globalAlpha = 1;
        }
      }
    }
    if (foliage.size >= 8) foliage.delete(foliage.keys().next().value);
    foliage.set(key, tile);
    return tile;
  }

  function backdrop(ctx, span, width, camera, time, course, lift) {
    const key = course.background;
    const [light, accent, tone] = climates[key];
    const image = landscape(key);
    if (image.naturalWidth) {
      const progress = camera / Math.max(1, course.end - width);
      const scale = Math.max(660 / image.naturalHeight, span * 1.14 / image.naturalWidth);
      const w = scale * image.naturalWidth;
      const h = scale * image.naturalHeight;
      const drift = (span < 515 ? .725 : .6) + (span < 515 ? .245 : .37) * progress;
      const x = (span - w) * drift;
      ctx.drawImage(image, x, Math.min(0, (620 - h) * .34 + lift * .08), w, h);
    } else {
      const sky = ctx.createLinearGradient(0, 0, 0, 620);
      sky.addColorStop(0, tone);
      sky.addColorStop(.6, accent);
      sky.addColorStop(1, tone);
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, span, 620);
    }
    const shade = ctx.createLinearGradient(0, 0, 0, 620);
    shade.addColorStop(0, "#05192b90");
    shade.addColorStop(.23, "#10244300");
    shade.addColorStop(.36, "#10244300");
    shade.addColorStop(.74, tone + "64");
    shade.addColorStop(1, tone + "da");
    ctx.fillStyle = shade;
    ctx.fillRect(0, 0, span, 620);
    // Separate the landing area from the detailed panorama.
    for (let i = 0; i < 4; i++) {
      const x = wind(128 - camera * .14 + 427 * i, 1708) - 210;
      const beam = ctx.createLinearGradient(x, 0, x + 187, 98);
      beam.addColorStop(0, "#fff9df00");
      beam.addColorStop(.6, light + "0e");
      beam.addColorStop(1, "#fff9df00");
      ctx.fillStyle = beam;
      ctx.fillRect(0, 0, span, 620);
    }
    const scroll = camera * .54;
    ctx.globalAlpha = .78;
    for (let i = Math.floor(scroll / 153) - 1; i <= (scroll + span) / 153 + 1; i++) {
      const x = i * 153 - scroll;
      const size = 160 + 159 * noise(i + 99);
      ctx.drawImage(bough(tone, accent, Math.abs(i) % 3), x - size / 2, baseline + lift * .55 - size * .29, size, size * .51);
    }
    ctx.globalAlpha = 1;
    if (key === "dusk" || key === "copper" || key === "summit") mailFlight(ctx, span, camera, time);
    weather(ctx, span, camera, time, key);
  }

  function near(ctx, span, camera, key) {
    const [, accent, tone] = climates[key];
    const scroll = camera * fieldScale * 1.32;
    const start = Math.floor(scroll / 258);
    for (let i = start; i <= (scroll + span) / 258 + 1; i++) {
      const x = i * 258 - scroll;
      const size = 265 + noise(i + 211) * 186;
      ctx.drawImage(bough("#051627", accent, Math.abs(i) % 3), x - size / 2, 620 - size * .234, size, size * .51);
    }
    const dark = ctx.createLinearGradient(0, 620 - Math.min(85, (620 - baseline) * .79), 0, 620);
    dark.addColorStop(0, tone + "00");
    dark.addColorStop(1, "#041325ab");
    ctx.fillStyle = dark;
    ctx.fillRect(0, baseline, span, 620 - baseline);
  }
  return { title, backdrop, near };
})();
