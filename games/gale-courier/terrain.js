// Build each visible platform once at twice the playfield resolution. Its leaves
// and stonework stay put when the camera reverses or a checkpoint reloads.
const paintPlatform = (() => {
  // Deep foliage, leaves, sunlit tips, flowers and their highlights.
  const gardens = {
    dusk: ["#243a37", "#687d42", "#e6b953", "#e35731", "#ffda8e"],
    morning: ["#13413d", "#539343", "#dae965", "#e7f9ff", "#fff6ac"],
    millstream: ["#14454d", "#409075", "#c3e383", "#a3dfee", "#fffde1"],
    leafbridge: ["#5f3036", "#c44829", "#ffa832", "#ffe993", "#fff7c4"],
    copper: ["#512938", "#b44329", "#f89428", "#ed5c29", "#fff2a8"],
    "gale-ridge": ["#213d47", "#5c8873", "#c9d78a", "#efad60", "#fffad5"],
    night: ["#1d2656", "#5558a1", "#af99e6", "#bb82ff", "#f3defe"],
    starwood: ["#152b53", "#12637a", "#52dedb", "#a472fb", "#bdfbff"],
    bellworks: ["#26203d", "#664473", "#c88cc0", "#a98afd", "#ffdda0"],
    summit: ["#214244", "#889354", "#ffd274", "#ff852a", "#fff4bb"],
  };
  const styles = new Map(Object.entries(gardens).map(([key, colors]) => [
    terrain[key], { colors, pier: key === "millstream" || key === "night" },
  ]));
  const cache = new Map();
  let pixels = 0;

  function gradient(ctx, top, bottom, ...colors) {
    const g = ctx.createLinearGradient(0, top, 0, bottom);
    colors.forEach((color, i) => g.addColorStop(i / (colors.length - 1), color));
    return g;
  }

  function dab(ctx, color, x, y, w, h, angle = 0) {
    ctx.beginPath();
    ctx.ellipse(x, y, w, h, angle, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
  }

  function curve(ctx, color, weight, x, y, cx, cy, endX, endY) {
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(cx, cy, endX, endY);
    ctx.strokeStyle = color;
    ctx.lineWidth = weight;
    ctx.stroke();
  }

  function cliff(ctx, w, random, [rock, soil, edge, trim]) {
    // Staggered ancient blocks, chipped at the seams.
    ctx.beginPath();
    ctx.moveTo(0, 2);
    ctx.lineTo(w, 2);
    for (const side of [1, -1]) {
      const x = side === 1 ? w : 0;
      for (let i = 0; i <= 4; i++) {
        const y = side === 1 ? i * 16 : (4 - i) * 16;
        ctx.lineTo(x - side * (y * .18 + random() * 5), 13 + y);
      }
    }
    ctx.closePath();
    ctx.fillStyle = "#0e1822";
    ctx.fill();
    ctx.save();
    ctx.clip();
    for (let row = 0; row < 3; row++) {
      const y = 9 + row * 26;
      for (let x = -random() * 54; x < w;) {
        const s = 32 + random() * 59;
        const r = x + s - 1;
        const chip = random() * 12;
        const cut = 3 + random() * 6;
        const face = gradient(ctx, y, y + 28, soil, random() < .6 ? soil : rock, rock);
        polygon(ctx, face, [[x + chip, y], [r - cut, y], [r, y + cut], [r - 3, y + 21],
          [r - 8, y + 25], [x + 5, y + 25], [x, y + 20], [x, y + 8]]);
        polygon(ctx, trim + "a3", [[x + chip, y], [r - cut, y], [r, y + cut],
          [r - cut - 2, y + 3], [x + 14, y + 2], [x, y + 8]]);
        polygon(ctx, "#0a0d185c", [[x + 4, y + 13], [r - 13, y + 18], [r, y + cut],
          [r - 3, y + 21], [r - 8, y + 25], [x + 5, y + 25]]);
        for (let i = 0; i < 12; i++) {
          dab(ctx, i < 6 ? edge + "33" : "#10172455", x + 5 + random() * (s - 10),
            y + 3 + random() * 18, 1 + random() * 5, .3 + random(), -.18);
        }
        if (random() > .5) {
          const split = x + s * .46;
          polygon(ctx, "#0a121d9a", [[split, y], [split + 3, y], [split + 6, y + 6],
            [split + 2, y + 11], [split + 8, y + 17], [split, y + 11], [split + 4, y + 6]]);
        }
        x += s;
      }
    }
    ctx.fillStyle = gradient(ctx, 10, 75, "#0f1724b2", "#12192f08", "#0c1724bb");
    ctx.fillRect(0, 8, w, 69);
    ctx.restore();
  }

  function wharf(ctx, w, [rock, soil, edge, trim]) {
    // The creek and harbor stand on trestles. Keep the water visible below them.
    const spacing = (w - 36) / Math.round(w / 95);
    for (let x = 18; x < w; x += spacing) {
      for (const sign of [-1, 1]) {
        if (x + sign * 45 < 0 || x + sign * 45 > w) continue;
        const r = x + sign * 41;
        polygon(ctx, rock, [[x, 56], [r, 18], [r - sign * 13, 18], [x, 36]]);
        curve(ctx, trim, 1, x, 54, (x+r)/2, 35, r, 16);
      }
      ctx.fillStyle = rock;
      ctx.fillRect(x - 8, 12, 16, 63);
      ctx.fillStyle = soil;
      ctx.fillRect(x - 6, 12, 6, 63);
      ctx.fillStyle = trim;
      ctx.fillRect(x - 5, 23, 1, 52);
      for (let i = 0; i < 4; i++) {
        curve(ctx, i % 2 ? soil : edge, 2, x - 9, 29 + i * 2, x, 32 + i * 2, x + 9, 27 + i * 2);
      }
    }
  }

  function timber(ctx, w, random, spring) {
    const middle = w * .5;
    const brass = gradient(ctx, 2, 25, "#fff5aa", "#c07939", "#7c4128", "#f4b765", "#703323");
    polygon(ctx, "#14192a", [[0, 1], [w, 1], [w - 1, 15], [w - 9, 22],
      [middle + 19, 22], [middle, 30], [middle - 19, 22], [10, 22], [1, 16]]);
    const plank = gradient(ctx, 1, 17, "#ffc881", spring ? "#fc6928" : "#ab5d33", "#512f30", "#2a212b");
    polygon(ctx, plank, [[1, 2], [w - 1, 2], [w - 2, 14], [w - 7, 17], [5, 17], [1, 13]]);
    for (let i = 0; i < w * .35; i++) {
      const x = 2 + random() * (w - 24);
      const y = 4 + random() * 10;
      curve(ctx, i % 3 ? "#3d1b2677" : "#ffbd6855", random() + .3, x, y, x + 9, y - random() * 3, x + 20, y);
    }
    ctx.fillStyle = brass;
    ctx.fillRect(5, 16, w - 10, 1.5);
    const count = w > 180 ? Math.ceil(w / 107) : 1;
    for (let i = 0; i <= count; i++) {
      const x = 9 + i * (w - 18) / count;
      polygon(ctx, "#2a1e24", [[x-6, 3], [x+6, 3], [x+6, 19], [x, 24], [x-6, 19]]);
      polygon(ctx, brass, [[x-5, 3], [x+5, 3], [x+5, 18], [x, 22], [x-5, 18]]);
      dab(ctx, "#523031", x, 12, 3, 3);
      dab(ctx, "#ffc779", x, 11, 1.7, 1.7);
      dab(ctx, "#ffebc3", x - .4, 10.6, .75, .75);
    }
    if (w > 180) return;
    // A winged seal below the board echoes the courier’s mail.
    for (const s of [-1, 1]) {
      for (let i = 0; i < 2; i++) {
        const y = 19 + i * 3;
        curve(ctx, i ? "#af7048" : "#ffd58a", 1.5, middle + s * 5, y + 4,
          middle + s * 10, y, middle + s * (23 - i * 6), y);
      }
    }
    const gem = spring ? "#ff852a" : "#46dcc0";
    dab(ctx, "#191c28", middle, 21, 8, 8);
    dab(ctx, brass, middle, 21, 7, 7);
    dab(ctx, "#282534", middle, 21, 5.5, 5.5);
    polygon(ctx, gem, [[middle, 16], [middle+3, 21], [middle, 26], [middle-3, 21]]);
    dab(ctx, "#fffacd", middle, 20, 1.1, 2);
  }

  function vine(ctx, x, y, length, random, [dark, leaf, tip]) {
    const lean = (random() - .5) * Math.min(23, length * .67);
    const density = 2 + random() * 2.2;
    curve(ctx, dark, 1.5, x, y, x - lean, y + length * .45, x + lean, y + length);
    for (let i = 0, side = 1; i < length; i += density, side *= -1) {
      const a = i / length;
      const px = x + lean * a * (3 * a - 2);
      const size = 4 - a * 2.8 + random() * 3.5;
      dab(ctx, dark, px + side * 2, y + i + 1, size, size * .52, side * .7);
      dab(ctx, leaf, px + side * 2, y + i, size * .87, size * .4, side * .7);
      dab(ctx, tip + "a0", px + side * 3, y + i - .5, size * .45, .7, side * .7);
    }
  }

  function meadow(ctx, w, random, [dark, leaf, tip], ground) {
    const depth = ground ? 12 : 4;
    ctx.fillStyle = gradient(ctx, 0, depth, tip, leaf, dark);
    ctx.fillRect(0, 0, w, depth + 1);
    for (let x = 3; x < w - 3; x += 4 + random() * 5) {
      const h = depth * (.74 + random() * .72 + .3 * Math.sin(x / 30));
      const size = Math.min(9, x + 1, w - x, 5 + random() * 5);
      dab(ctx, dark, x, h * .71, size, h * .62);
      for (let i = 0; i < 8; i++) {
        const px = x + (random() - .5) * size * 1.5;
        const py = random() * h;
        dab(ctx, i < 4 ? leaf : tip + "88", px, py, 1 + random() * 3.5, 1 + random() * 1.6, random() - .5);
      }
      // Low tufts bend into the prevailing wind.
      for (let i = 0; i < 5; i++) {
        const px = x + random() * 7 - 3;
        const py = -random() * random() * 8;
        const lean = random() * 8 - 6;
        polygon(ctx, [dark, leaf, tip, leaf, tip][i], [[px, 3], [px + lean, py], [px+2, 2]]);
      }
    }
    // Looser clusters of broad leaves interrupt the grass fringe.
    for (let x = 12; x < w - 8; x += 26 + random() * 63) {
      const size = ground ? 5 + random() * 7 : 4 + random() * 4;
      for (let i = 0; i < 8; i++) {
        const dx = (random() - .56) * size * 2;
        const dy = -random() * size;
        ctx.beginPath();
        ctx.moveTo(x, 2);
        ctx.quadraticCurveTo(x + dx * .36 - 3, dy * .8, x + dx, dy);
        ctx.quadraticCurveTo(x + dx * .6 + 2, dy * .5, x, 2);
        ctx.fillStyle = i < 4 ? dark : leaf;
        ctx.fill();
        curve(ctx, i < 4 ? leaf : tip, .8, x + dx, dy, x + dx * .55, dy * .64, x, 2);
      }
    }
    ctx.fillStyle = tip;
    ctx.fillRect(0, 0, w, 1.6);
    for (let x = 1; x < w - 10; x += 3 + random() * 16) {
      dab(ctx, "#fffcc0c2", x + 4, .7 + random(), 2 + random() * 5, .7, random() * .25 - .125);
    }
  }

  function flowers(ctx, colors, buds) {
    const [dark, leaf, tip, petals, light] = colors;
    for (const { offset, height, color } of buds) {
      const y = -height;
      curve(ctx, dark, 1.7, 0, 1, .6 * offset, y, offset, y);
      curve(ctx, leaf, .9, 0, 0, .6 * offset, y, offset, y);
      dab(ctx, leaf, offset * .3 - 2, y * .42, 3.7, 1.7, .68);
      dab(ctx, tip, offset * .6 + 1, y * .5, 3.1, 1.2, -.63);
      dab(ctx, dark, offset, y + 1.2, 3.4, 2);
      for (let i = 0; i < 5; i++) {
        const angle = i * 1.256;
        dab(ctx, color ? petals : light, offset + Math.cos(angle) * 1.8, y + Math.sin(angle) * 1.4, 1.8, 1.4, angle);
      }
      dab(ctx, "#ffb128", offset, y, 1.5, 1.2);
      dab(ctx, "#fff9c5", offset, y - 1, .9, .6);
    }
  }

  function illustration({ x, y, w, ground, spring }, palette) {
    const { colors, pier } = styles.get(palette);
    let seed = x + y * 11;
    const random = () => noise(++seed);
    const image = document.createElement("canvas");
    image.width = 2 * (w + 20);
    image.height = 2 * (ground ? 87 : 61);
    const ctx = image.getContext("2d");
    ctx.setTransform(2, 0, 0, 2, 20, 24);
    ctx.lineCap = "round";
    const blooms = [];
    if (ground && !pier) cliff(ctx, w, random, palette);
    else {
      if (ground) wharf(ctx, w, palette);
      timber(ctx, w, random, spring);
    }
    if (spring) {
      ctx.fillStyle = gradient(ctx, 0, 7, "#fffbd0", "#ffd65a", "#ff6b13");
      ctx.fillRect(0, 0, w, 7);
      for (let i = 12; i < w - 15; i += 12) {
        polygon(ctx, "#ffc858", [[i, 14], [i+5, 9], [i+10, 14], [i+7, 14], [i+5, 12], [i+3, 14]]);
      }
    } else {
      for (let x = 7 + random() * 14; x < w - 8; x += 48 + random() * 67) {
        if (!ground && Math.abs(x - w / 2) < 18) continue;
        const length = ground ? 23 + random() * 44 : 11 + random() * 27;
        vine(ctx, x, 3, length, random, colors);
        if (ground && random() > .25) vine(ctx, x + 9, 3, length * .54, random, colors);
      }
      meadow(ctx, w, random, colors, ground && !pier);
      for (let x = 10 + random() * w * .1; x < w - 8; x += 32 + random() * 90) {
        const height = (ground ? 9 : 4) + random() * 8;
        const buds = [{ offset: -1, height, color: random() > .25 }];
        if (ground && random() > .28) {
          buds.push({ offset: -5 - random() * 5, height: height * .55, color: random() > .7 });
          if (random() > .46) buds.push({ offset: 7, height: height * .73, color: random() > .4 });
        }
        blooms.push({ x, buds });
        if (!ground) break;
      }
    }
    return { image, blooms, colors };
  }

  function updraft(ctx, x, y, time) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(1, .66);
    ctx.globalCompositeOperation = "lighter";
    halo(ctx, 0, 0, 53, "#ff802191");
    ctx.scale(1, 1 / .66);
    for (let i = 0; i < 3; i++) {
      const progress = (time * 1.1 + i / 3) % 1;
      const h = -3 - progress * 31;
      ctx.globalAlpha = Math.sin(progress * Math.PI);
      polygon(ctx, "#ffe293", [[-11, h], [0, h-7], [11, h], [0, h-3]]);
    }
    ctx.restore();
  }

  return function paintPlatform(ctx, platform, camera, width, time, palette) {
    const { x, y, w, spring } = platform;
    if (x + w < camera - 26 || x > camera + width + 26) return;
    if (!cache.has(platform)) {
      const art = illustration(platform, palette);
      pixels += art.image.width * art.image.height;
      // Keep a short trail for backtracking. Release canvas backing stores on iOS.
      while (pixels > 3000000 && cache.size) {
        const oldest = cache.keys().next().value;
        const { image } = cache.get(oldest);
        pixels -= image.width * image.height;
        image.width = 0;
        cache.delete(oldest);
      }
      cache.set(platform, art);
    }
    const { image, blooms, colors } = cache.get(platform);
    // Tall viewports can see below the cached strip of stone or trestles.
    if (platform.ground && baseline + 75 * fieldScale < PLAYFIELD.height) {
      if (styles.get(palette).pier) {
        const spacing = (w - 36) / Math.round(w / 95);
        for (let u = 18; u < w; u += spacing) fill(ctx, palette[0], x + u - 8, y + 74, 16, 145);
      } else {
        polygon(ctx, "#0e1822", [[x+17,y+72],[x+w-17,y+72],[x+w-23,y+220],[x+29,y+220]]);
      }
    }
    ctx.drawImage(image, x - 10, y - 12, image.width / 2, image.height / 2);
    if (spring) updraft(ctx, x + w / 2, y, time);
    for (const bloom of blooms) {
      const px = x + bloom.x;
      if (px < camera - 20 || px > camera + width + 20) continue;
      ctx.save();
      ctx.translate(px, y);
      ctx.rotate(-.13 + Math.sin(time * 2.3 + px * .024) * .18);
      flowers(ctx, colors, bloom.buds);
      ctx.restore();
    }
  };
})();
