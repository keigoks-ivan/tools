const TAU = Math.PI * 2;
const wrap = (value, length) => ((value % length) + length) % length;
const clamp = (value, lo, hi) => Math.max(lo, Math.min(hi, value));
const angleDelta = (a, b) => wrap(b - a + Math.PI, TAU) - Math.PI;

// An original clockwise coastal circuit. The west straight faces north (+Z);
// the water lies west of the road and the tighter inland section climbs gently.
const coastalAnchors = [
  [-170, -190], [-170, -60], [-170, 90], [-165, 185],
  [-110, 260], [-12, 292], [56, 272], [83, 197], [163, 157],
  [163, 86], [108, 25], [63, -37], [98, -112], [181, -181],
  [155, -275], [45, -320], [-80, -300], [-170, -250],
];

function pointOnSpline(anchors, segment, t) {
  const n = anchors.length;
  const p0 = anchors[(segment - 1 + n) % n], p1 = anchors[segment];
  const p2 = anchors[(segment + 1) % n], p3 = anchors[(segment + 2) % n];
  const at = axis => .5 * ((2 * p1[axis]) + (-p0[axis] + p2[axis]) * t
    + (2 * p0[axis] - 5 * p1[axis] + 4 * p2[axis] - p3[axis]) * t * t
    + (-p0[axis] + 3 * p1[axis] - 3 * p2[axis] + p3[axis]) * t * t * t);
  return { x: at(0), z: at(1) };
}

function buildTrack({ id, name, label, description, anchors, height, width = 12, wallOffset = 10.5, layoutVersion = 1 }) {
  const dense = [{ ...pointOnSpline(anchors, 0, 0), s: 0 }];
  let length = 0;
  for (let segment = 0; segment < anchors.length; segment++) {
    for (let j = 1; j <= 96; j++) {
      const p = pointOnSpline(anchors, segment, j / 96), previous = dense[dense.length - 1];
      length += Math.hypot(p.x - previous.x, p.z - previous.z);
      dense.push({ ...p, s: length });
    }
  }

  const count = Math.ceil(length / 2), spacing = length / count, samples = [];
  let cursor = 0;
  for (let i = 0; i < count; i++) {
    const s = i * spacing;
    while (dense[cursor + 1].s < s) cursor++;
    const a = dense[cursor], b = dense[cursor + 1], t = (s - a.s) / (b.s - a.s);
    const phase = s / length * TAU;
    samples.push({
      x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t,
      y: height(phase),
      s, heading: 0, nx: 0, nz: 0, curvature: 0,
    });
  }
  for (let i = 0; i < count; i++) {
    const a = samples[(i - 1 + count) % count], b = samples[(i + 1) % count];
    const p = samples[i];
    p.heading = Math.atan2(b.x - a.x, b.z - a.z);
    p.nx = Math.cos(p.heading); p.nz = -Math.sin(p.heading);
  }
  for (let i = 0; i < count; i++) {
    samples[i].curvature = angleDelta(samples[(i - 1 + count) % count].heading,
      samples[(i + 1) % count].heading) / (2 * spacing);
  }

  function sample(distance) {
    const s = wrap(distance, length), index = Math.floor(s / spacing);
    const a = samples[index], b = samples[(index + 1) % count], t = (s - a.s) / spacing;
    const heading = a.heading + angleDelta(a.heading, b.heading) * t;
    return {
      x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t,
      z: a.z + (b.z - a.z) * t, s, heading,
      nx: Math.cos(heading), nz: -Math.sin(heading),
      curvature: a.curvature + (b.curvature - a.curvature) * t,
    };
  }

  // A local hint is the usual 120 Hz path. A spatial index handles spawn,
  // resets and queries made elsewhere in the scene without a full road scan.
  const cellSize = 32, cells = new Map();
  const cellKey = (x, z) => `${x},${z}`;
  for (let i = 0; i < count; i++) {
    const a = samples[i], b = samples[(i + 1) % count];
    for (let x = Math.floor(Math.min(a.x, b.x) / cellSize); x <= Math.floor(Math.max(a.x, b.x) / cellSize); x++) {
      for (let z = Math.floor(Math.min(a.z, b.z) / cellSize); z <= Math.floor(Math.max(a.z, b.z) / cellSize); z++) {
        const key = cellKey(x, z);
        if (!cells.has(key)) cells.set(key, []);
        cells.get(key).push(i);
      }
    }
  }

  function nearest(x, z, hint) {
    let best = null, bestSquared = Infinity;
    const check = index => {
      const a = samples[index], b = samples[(index + 1) % count];
      const dx = b.x - a.x, dz = b.z - a.z;
      const t = clamp(((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz), 0, 1);
      const px = a.x + dx * t, pz = a.z + dz * t;
      const squared = (x - px) ** 2 + (z - pz) ** 2;
      if (squared < bestSquared) { bestSquared = squared; best = { index, t, x: px, z: pz }; }
    };
    if (Number.isFinite(hint)) {
      const index = Math.floor(wrap(hint, length) / spacing);
      for (let j = -18; j <= 18; j++) check(wrap(index + j, count));
    }
    if (bestSquared > 144) {
      const cx = Math.floor(x / cellSize), cz = Math.floor(z / cellSize);
      for (let ix = cx - 1; ix <= cx + 1; ix++) {
        for (let iz = cz - 1; iz <= cz + 1; iz++) {
          for (const index of cells.get(cellKey(ix, iz)) || []) check(index);
        }
      }
      // Far-away scenery queries still receive the closest road position.
      if (bestSquared > cellSize * cellSize) for (let i = 0; i < count; i++) check(i);
    }
    const road = sample((best.index + best.t) * spacing);
    return {
      s: road.s, offset: (x - best.x) * road.nx + (z - best.z) * road.nz,
      distance: Math.sqrt(bestSquared), y: road.y, heading: road.heading,
      curvature: road.curvature, nx: road.nx, nz: road.nz,
    };
  }

  const spawn = sample(0);
  const bounds = Object.freeze({
    minX: Math.min(...samples.map(p => p.x)), maxX: Math.max(...samples.map(p => p.x)),
    minZ: Math.min(...samples.map(p => p.z)), maxZ: Math.max(...samples.map(p => p.z)),
  });
  return Object.freeze({
    id, name, label, description, theme: id, length, width, shoulderWidth: 2, layoutVersion,
    wallOffset, spacing, bounds, spawn: Object.freeze(spawn),
    samples: Object.freeze(samples.map(Object.freeze)), sample, nearest,
  });
}

export const TRACKS = Object.freeze({
  costa: buildTrack({
    id: 'costa', layoutVersion: 2, name: 'Capo Azzurro', label: '蔚藍海岸',
    description: '沿著地中海奔馳，海岸長直線接上起伏的內陸彎道。',
    anchors: coastalAnchors,
    height: phase => 11.5 + 3 * Math.sin(phase - .9) + 1.2 * Math.sin(phase * 2 + .3),
  }),
  alpine: buildTrack({
    id: 'alpine', layoutVersion: 2, name: 'Alpine Pass', label: '高山松林',
    description: '穿過冷杉與雪峰，連續山路彎道考驗煞車與路線。',
    anchors: [[-245, -185], [-245, -40], [-209, 65], [-244, 157], [-192, 251], [-95, 310],
      [45, 332], [190, 303], [236, 231], [193, 166], [26, 161], [-40, 102], [12, 41], [180, 36], [240, -23],
      [197, -82], [95, -118], [80, -203], [116, -294], [20, -327], [-49, -247],
      [-130, -280], [-230, -265]],
    height: phase => 29 + 15 * Math.sin(phase - .59) + 4 * Math.sin(phase * 3 + .5),
    width: 11, wallOffset: 10,
  }),
  canyon: buildTrack({
    id: 'canyon', layoutVersion: 2, name: 'Red Rock Run', label: '赤岩峽谷',
    description: '砂岩台地間的高速公路，寬廣長彎與沙漠光影。',
    anchors: [[-310, -155], [-310, 0], [-269, 185], [-133, 279], [42, 284],
      [246, 224], [335, 113], [280, 12], [110, -30], [93, -122], [246, -185], [252, -279],
      [140, -356], [-10, -330], [-135, -240], [-275, -240]],
    height: phase => 15 + 4.5 * Math.sin(phase + .4) + 1.7 * Math.sin(phase * 3),
    width: 13, wallOffset: 12,
  }),
  grandprix: buildTrack({
    id: 'grandprix', layoutVersion: 2, name: 'Apex International', label: '國際大獎賽',
    description: '寬闊主直線、重煞車區與複合彎，完整賽道場館。',
    anchors: [[-265, -215], [-265, -35], [-265, 165], [-262, 278], [-188, 340], [-125, 304], [-69, 316],
      [65, 335], [210, 250], [296, 136], [265, 70], [113, 97],
      [27, 38], [82, -52], [226, -72], [345, -113], [362, -196], [293, -256], [176, -205], [96, -229],
      [20, -315], [-95, -255], [-230, -290]],
    height: phase => 5 + .75 * Math.sin(phase - .5) + .3 * Math.sin(phase * 2),
    width: 15, wallOffset: 13,
  }),
  taipei: buildTrack({
    id: 'taipei', layoutVersion: 4, name: 'Taipei Xinyi', label: '台北・信義大道',
    description: '台北 101、騎樓商街與象山天際線；大道直線接信義街廓連續彎的改編封閉賽道。',
    anchors: [[-325, -255], [-325, -90], [-325, 80], [-305, 260], [-170, 335],
      [5, 335], [140, 335], [212, 270], [305, 235], [320, 150], [288, 69],
      [210, 28], [159, -37], [224, -107], [308, -160], [310, -246],
      [195, -325], [20, -325], [-165, -325], [-295, -325]],
    height: phase => 5 + .18 * Math.sin(phase), width: 14, wallOffset: 10.5,
  }),
  kualalumpur: buildTrack({
    id: 'kualalumpur', layoutVersion: 3, name: 'Kuala Lumpur KLCC', label: '吉隆坡・KLCC',
    description: '雙峰塔、KLCC 公園與熱帶街景；公園大道接高樓街區與甘榜商街連續彎的改編封閉賽道。',
    anchors: [[-340, -230], [-340, -65], [-280, 37], [-306, 150], [-270, 275], [-150, 335],
      [10, 345], [133, 264], [264, 284], [345, 208], [341, 85], [285, 25],
      [225, -47], [231, -144], [138, -183], [96, -275], [10, -326],
      [-88, -363], [-196, -337], [-295, -310]],
    height: phase => 5 + .4 * Math.sin(phase + .3), width: 14.4, wallOffset: 11,
  }),
  kobe: buildTrack({
    id: 'kobe', layoutVersion: 4, name: 'Kobe Meriken Harbor', label: '神戶・港灣大道',
    description: '紅色港塔、海洋博物館與六甲山景；港邊巡航接商業街區複合彎的改編封閉賽道。',
    anchors: [[-325, -240], [-325, -70], [-325, 100], [-296, 204], [-197, 240], [-133, 326],
      [4, 347], [124, 322], [199, 235], [177, 154], [247, 96], [337, 104],
      [390, 24], [363, -104], [312, -218],
      [185, -280], [20, -325], [-150, -310], [-290, -300]],
    height: phase => 5 + .22 * Math.sin(phase + .6), width: 12.8, wallOffset: 10.4,
  }),
  london: buildTrack({
    id: 'london', layoutVersion: 3, name: 'London Westminster', label: '倫敦・西敏河岸',
    description: '大笨鐘、國會大廈與泰晤士河岸；石砌商街接河岸長直線與花園街區連續彎的改編封閉賽道。',
    // The Thames occupies x=101..357; the full driving corridor stays on its west bank.
    anchors: [[-325, -230], [-325, -65], [-390, 28], [-392, 150], [-337, 223], [-238, 219], [-153, 317],
      [25, 330], [65, 285], [75, 175], [75, 15], [70, -120],
      [55, -285], [-5, -354], [-88, -350], [-146, -268], [-208, -283],
      [-302, -311]],
    height: phase => 5 + .2 * Math.sin(phase - .4), width: 12.8, wallOffset: 10.1,
  }),
  sydney: buildTrack({
    id: 'sydney', layoutVersion: 3, name: 'Sydney Harbour', label: '雪梨・港灣巡航',
    description: '歌劇院、港灣大橋與岩石區街景；港灣巡航接砂岩商街與市中心連續彎的改編封閉賽道。',
    anchors: [[-340, -245], [-340, -80], [-300, 53], [-204, 123], [-188, 221], [-108, 313],
      [20, 340], [167, 315], [283, 215], [301, 117], [232, 54],
      [128, 36], [72, -36], [116, -117], [258, -171], [260, -263], [157, -312], [30, -345],
      [-150, -320], [-305, -315]],
    height: phase => 5 + 1.2 * Math.sin(phase + .2), width: 12.8, wallOffset: 10.4,
  }),
  goldcoast: buildTrack({
    id: 'goldcoast', layoutVersion: 3, name: 'Gold Coast Surfers', label: '黃金海岸・衝浪天堂',
    description: '海灘長直線、Q1 天際線與棕櫚海濱；海岸高速路段接度假商街複合彎的改編封閉賽道。',
    anchors: [[-290, -240], [-290, -100], [-290, 85], [-290, 264], [-248, 365], [-132, 362],
      [18, 319], [130, 203], [230, 176], [314, 86], [265, -7],
      [115, -47], [49, -121], [90, -218], [66, -311],
      [-35, -340], [-160, -335], [-290, -340]],
    height: phase => 5 + .15 * Math.sin(phase), width: 13.6, wallOffset: 10.4,
  }),
  melbourne: buildTrack({
    id: 'melbourne', layoutVersion: 3, name: 'Melbourne Yarra', label: '墨爾本・雅拉河岸',
    description: '弗林德斯車站、電車與雅拉河岸；維多利亞商街接市中心街口連續彎的改編封閉賽道。',
    anchors: [[-340, -230], [-340, -60], [-340, 93], [-271, 170], [-168, 168], [-108, 239], [-108, 314],
      [2, 365], [160, 340], [300, 286], [361, 167], [324, 76],
      [250, 0], [218, -99], [301, -180], [284, -269],
      [190, -300], [35, -335], [-135, -310], [-295, -300]],
    height: phase => 5 + .35 * Math.sin(phase + .8), width: 12.8, wallOffset: 10,
  }),
  paris: buildTrack({
    id: 'paris', layoutVersion: 4, name: 'Paris Seine', label: '巴黎・塞納河畔',
    description: '艾菲爾鐵塔、咖啡座與石砌街廓；林蔭大道接街口連續彎與塞納河岸的改編封閉賽道。',
    anchors: [[-335, -245], [-335, -75], [-335, 117], [-305, 264], [-197, 345], [-97, 340],
      [-4, 278], [101, 281], [203, 322], [299, 270], [323, 163], [269, 81],
      [184, 2], [179, -88], [245, -188],
      [185, -270], [20, -335], [-150, -320], [-305, -310]],
    height: phase => 5 + .3 * Math.sin(phase - .2), width: 12.8, wallOffset: 10,
  }),
  prague: buildTrack({
    id: 'prague', layoutVersion: 3, name: 'Prague Vltava', label: '布拉格・伏爾塔瓦',
    description: '查理大橋、尖塔與紅瓦屋頂；舊城短直線接連續街口彎與伏爾塔瓦河岸的改編封閉賽道。',
    anchors: [[-320, -245], [-320, -90], [-266, -17], [-270, 65], [-345, 151], [-323, 248], [-218, 289], [-119, 261],
      [-27, 334], [98, 335], [176, 249], [275, 218], [300, 132], [244, 55],
      [214, -70], [167, -167], [215, -235], [161, -309], [20, -325],
      [-155, -305], [-280, -315]],
    height: phase => 5 + .75 * Math.sin(phase + .3), width: 9, wallOffset: 8.2,
  }),
  newcastle: buildTrack({
    id: 'newcastle', layoutVersion: 3, name: 'Newcastle Quayside', label: '紐卡索・泰恩河岸',
    description: '泰恩大橋、千禧橋與港城倉庫；河岸長彎接坡地住宅和石砌商街的改編封閉賽道。',
    anchors: [[-340, -250], [-340, -80], [-345, 76], [-311, 239], [-170, 336],
      [5, 345], [185, 342], [322, 298], [348, 188], [266, 90], [126, 80],
      [49, -1], [129, -93], [262, -157], [244, -262], [110, -310], [-40, -335],
      [-170, -320], [-305, -310]],
    height: phase => 5 + 1.5 * Math.sin(phase - .4), width: 9.4, wallOffset: 8.5,
  }),
  bangkok: buildTrack({
    id: 'bangkok', layoutVersion: 3, name: 'Bangkok Chao Phraya', label: '曼谷・昭披耶河',
    description: '鄭王廟、金色寺院與昭披耶河；店屋短直線接寺院長彎與商街複合彎的改編封閉賽道。',
    anchors: [[-330, -230], [-330, -60], [-251, 52], [-236, 174], [-292, 274], [-231, 351], [-96, 345],
      [25, 309], [154, 327], [292, 286], [353, 172], [314, 67], [224, 29],
      [194, -61], [178, -147], [95, -210], [52, -317], [-65, -344], [-210, -310], [-290, -300]],
    height: phase => 5 + .18 * Math.sin(phase + .2), width: 12.8, wallOffset: 10.4,
  }),
  sanfrancisco: buildTrack({
    id: 'sanfrancisco', layoutVersion: 4, name: 'San Francisco Pacific', label: '舊金山・太平洋山城',
    description: '金門大橋、彩色維多利亞住宅與起伏坡道；依山城景觀改編的封閉賽道。',
    anchors: [[-330, -250], [-330, -80], [-331, 55], [-252, 148], [-280, 251], [-206, 338], [-95, 360],
      [95, 345], [216, 252], [277, 149], [189, 73], [184, -12], [303, -77], [350, -164],
      [275, -305], [105, -350], [-40, -290], [-205, -365], [-305, -335]],
    height: phase => 24 + 11 * Math.sin(phase - .3) + 3.9 * Math.sin(phase * 3 + .6) + 1.12 * Math.sin(phase * 6 - .5), width: 9.6, wallOffset: 8.7,
  }),
  newyork: buildTrack({
    id: 'newyork', layoutVersion: 4, name: 'New York Manhattan', label: '紐約・曼哈頓街廓',
    description: '布魯克林大橋、帝國大廈與黃牌計程車；長直線接街口重煞車的改編封閉賽道。',
    anchors: [[-335, -310], [-335, -120], [-335, 100], [-335, 290], [-275, 350],
      [-110, 350], [101, 350], [253, 325], [316, 247], [316, 117],
      [316, -32], [253, -98], [145, -100], [86, -164],
      [142, -231], [265, -235], [286, -310], [217, -350], [50, -350], [-150, -350], [-270, -400], [-335, -395]],
    height: phase => 5 + .22 * Math.sin(phase), width: 14, wallOffset: 10.7,
  }),
  vancouver: buildTrack({
    id: 'vancouver', layoutVersion: 3, name: 'Vancouver Coal Harbour', label: '溫哥華・煤港海灣',
    description: '加拿大廣場白帆、港灣與北岸山景；海灣長彎接市中心街廓的改編封閉賽道。',
    anchors: [[-330, -230], [-330, -70], [-330, 105], [-320, 248], [-225, 334], [-96, 347],
      [44, 336], [223, 266], [340, 141], [355, -21], [278, -148], [159, -150],
      [81, -207], [20, -328], [-100, -353], [-204, -304], [-314, -307]],
    height: phase => 6 + .55 * Math.sin(phase + .5), width: 13.2, wallOffset: 10.3,
  }),
  hanoi: buildTrack({
    id: 'hanoi', layoutVersion: 3, name: 'Hanoi Hoan Kiem', label: '河內・還劍湖',
    description: '還劍湖、龜塔、紅色棲旭橋與老城店屋；湖濱巡航接狹長商街連續彎的改編封閉賽道。',
    anchors: [[-280, -195], [-280, -55], [-231, 62], [-234, 160], [-134, 212], [-49, 286],
      [63, 291], [165, 215], [231, 114], [198, 17], [231, -94], [209, -205], [86, -253], [-60, -270], [-144, -240], [-246, -251]],
    height: phase => 5 + .15 * Math.sin(phase), width: 8.4, wallOffset: 8,
  }),
  lisbon: buildTrack({
    id: 'lisbon', layoutVersion: 4, name: 'Lisbon Tagus Hills', label: '里斯本・特茹山城',
    description: '貝倫塔、紅色大橋、黃電車與瓷磚街景；高低起伏的河岸改編封閉賽道。',
    anchors: [[-325, -230], [-325, -65], [-244, 54], [-243, 165], [-145, 236], [-94, 331],
      [24, 349], [148, 296], [214, 196], [154, 128], [59, 96], [34, 15],
      [112, -40], [241, -64], [316, -142],
      [260, -275], [115, -335], [-30, -280], [-190, -330], [-300, -315]],
    height: phase => 17 + 10 * Math.sin(phase - .6) + 3.4 * Math.sin(phase * 4), width: 8.6, wallOffset: 8.2,
  }),
  marseille: buildTrack({
    id: 'marseille', layoutVersion: 3, name: 'Marseille Vieux Port', label: '馬賽・舊港',
    description: '聖母守護聖殿、舊港帆船與普羅旺斯街景；港灣長彎接舊城坡道與商街連續彎的改編封閉賽道。',
    anchors: [[-320, -225], [-320, -60], [-321, 80], [-277, 241], [-166, 317], [-59, 301],
      [68, 312], [174, 283], [220, 194], [335, 109], [320, 17], [255, -66],
      [284, -169], [338, -267], [257, -349], [92, -349], [-55, -340],
      [-171, -297], [-292, -307]],
    height: phase => 7 + 1.7 * Math.sin(phase + .4), width: 9.4, wallOffset: 8.5,
  }),
  nice: buildTrack({
    id: 'nice', layoutVersion: 3, name: 'Nice Promenade', label: '尼斯・蔚藍海濱',
    description: '英國人散步大道、藍色座椅與內格雷斯科粉紅圓頂；海濱高速直線接老城複合彎的改編封閉賽道。',
    anchors: [[-305, -300], [-305, -110], [-305, 105], [-305, 315], [-189, 357],
      [-15, 311], [139, 258], [190, 143], [264, 108], [352, 36],
      [289, -59], [155, -82], [113, -170], [155, -268], [79, -360],
      [-85, -350], [-260, -375]],
    height: phase => 5 + .2 * Math.sin(phase), width: 13.2, wallOffset: 10.3,
  }),
  warwick: buildTrack({
    id: 'warwick', layoutVersion: 3, name: 'Warwick Castle Run', label: '華威・城堡河畔',
    description: '華威城堡、埃文河石橋與半木構小鎮；鄉間長彎接小鎮連續彎的改編封閉賽道。',
    anchors: [[-285, -195], [-285, -55], [-311, 74], [-277, 193], [-198, 274], [-112, 268],
      [-23, 273], [61, 317], [168, 316], [203, 239], [176, 132], [267, 52], [288, -28],
      [218, -117], [141, -176], [136, -270], [57, -308], [-70, -295],
      [-160, -270], [-260, -275]],
    height: phase => 8 + 1.8 * Math.sin(phase - .2), width: 7.8, wallOffset: 8.3,
  }),
});

export const TRACK = TRACKS.costa;
