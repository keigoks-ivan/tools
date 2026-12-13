// Sculpt the dress panels in the rig's rest coordinates so they join the
// same per-bone batches as the mantle, sleeve caps and jewellery.
export function dressHero(T, id, { add, line, yoke, cloth, dark, trim, steel, glow }) {
  const chest = 'J_Bip_C_UpperChest', hips = 'J_Bip_C_Hips';
  const violet = id === 'violet', azure = id === 'azure', jade = id === 'jade';
  const fan = violet ? 5 : azure ? 3 : jade ? 6 : 4;
  const arc = (count, fn) => Array.from({ length: count + 1 }, (_, i) => fn(i / count));
  const bead = (bone, point, r, material = trim) => add(bone, new T.SphereGeometry(r, 7, 5), material, point);
  function panel(bone, cols, rows, fn, material, pattern = 0) {
    const g = new T.PlaneGeometry(1, 1, cols, rows);
    const { position, uv } = g.attributes;
    for (let i = 0; i < position.count; i++) {
      const u = uv.getX(i), v = 1 - uv.getY(i);
      position.setXYZ(i, ...fn(u, v));
      // Out-of-tile UVs tag the brocade and enamel patches. The atlas
      // sampler wraps through fract, so the base weave stays continuous.
      if (pattern) uv.setX(i, u + 4 * pattern);
    }
    g.computeVertexNormals();
    add(bone, g, material);
  }
  const seam = (bone, count, fn, r = .002, m = trim) => line(bone, arc(count, fn), m, r, count * 2);

  // The cloth collar turns under a row of individually convex enamel leaves.
  for (const side of [-1, 1]) {
    for (let i = 0; i < fan; i++) {
      const step = 1.42 / fan;
      const center = (i + .57) * step;
      const leaf = (u, v, h = 0) => {
        const w = 2 * u - 1;
        const sweep = (jade ? .21 : azure ? -.06 : .115) * v;
        const profile = azure ? .87 + .09 * v : .36 + .64 * Math.sin(Math.PI * (.19 + .8 * v));
        const a = center + w * step * .47 * profile + sweep;
        const drop = .11 + .71 * v + .05 * Math.cos(i * 2) * v - .12 * v * w * w;
        return yoke(side * a, drop, .0025 + (.007 * (1 - Math.abs(w))) * Math.sin(Math.PI * v) + h);
      };
      panel(chest, 6, 8, leaf, (i % 2 && !azure) ? dark : cloth, 1);
      for (const u of [0, 1]) seam(chest, 6, v => leaf(u, v, .001), .0012);
      seam(chest, 5, u => leaf(u, 1, .001), .0015);
      seam(chest, 5, v => leaf(.5, .21 + v * .63, .0009), .001, steel);
      bead(chest, leaf(.5, .62, .0021), .0037, i === 0 ? glow : trim);
    }
    // The openwork cords run from each brooch to the centre setting.
    for (let j = 0; j < 2; j++) {
      const festoon = t => {
        const a = .09 + 1.16 * t;
        const drop = .70 - t * .27 + Math.sin(Math.PI * t) * (.24 + j * .145);
        return yoke(side * a, drop, .006);
      };
      seam(chest, 14, festoon, .00135);
      if (!j) for (let k = 1; k < 10; k++) bead(chest, festoon(k / 10), k === 5 ? .0043 : .0022, k === 5 ? glow : trim);
    }
    // Curve the shoulder armour around the arm, keeping both elbows free.
    const limb = side === 1 ? 'L' : 'R';
    const upper = 'J_Bip_' + limb + '_UpperArm';
    const layers = azure ? 3 : violet ? 2 : 1;
    for (let i = 0; i < layers; i++) {
      const shell = (u, v, h = 0) => {
        const a = (u - .5) * 3.93, wing = Math.cos(a);
        const r = .081 - .0065 * i + .007 * Math.sin(Math.PI * v) + h;
        const width = (.058 + .013 * (azure ? 0 : 1)) * v;
        const tip = .018 * Math.cos(a * 4) + (azure ? .009 : .034) * wing;
        return [side * (.141 + i * .041 + width + tip * v * v),
          1.38 + r * wing * .92 + .023 * v * v * wing ** 4, -.019 + r * Math.sin(a)];
      };
      panel(upper, 22, 5, shell, i % 2 === 0 ? dark : cloth, 1);
      for (const v of [0, 1]) seam(upper, 18, u => shell(u, v, .0015), .0024);
      for (const u of [.13,.28,.5,.72,.87]) {
        bead(upper, shell(u, .86, .001), .004);
        seam(upper, 5, v => shell(u, .1 + .63 * v, .001), .0014, steel);
      }
    }
    const forearm = 'J_Bip_' + limb + '_LowerArm';
    function cuff(u, v, h = 0) {
      const a = (u - .5) * 5.65;
      const r = .044 - .01 * v + h;
      const point = .027 * Math.cos(a * 2) * (1 - v);
      return [side * (.378 + .121 * v - point), 1.379 + r * Math.cos(a), -.02 + r * Math.sin(a)];
    }
    panel(forearm, 16, 6, cuff, dark, 1);
    for (const v of [0, .15, .88]) seam(forearm, 16, u => cuff(u, v, .001), .00245);
    for (const u of [.28,.5,.72]) seam(forearm, 4, v => cuff(u, .18 + .67 * v, .001), .0015);

    // Independent skirt tassets. No triangle spans the space between the
    // two thighs during wide stances, lunges or kicks.
    const thigh = 'J_Bip_' + limb + '_UpperLeg';
    const length = violet ? .40 : azure ? .275 : jade ? .244 : .177;
    for (let j = 0; j < 3; j++) {
      function flap(u, v, h = 0) {
        const a = .29 + j * .87 + u * .96;
        const fall = v * (length * (.74 + j * .109) - .044 * Math.abs(2 * u - 1) + .035 * u);
        const r = .109 + .023 * v + .029 * v * v + .007 * Math.cos(u * 2 * Math.PI) + .006 * j + h;
        return [side * (.081 + r * Math.sin(a)), .984 - fall, -.007 + r * Math.cos(a) - v * v * .041];
      }
      panel(thigh, 8, 8, flap, j === 1 ? dark : cloth, 2);
      for (const u of [0, 1]) seam(thigh, 7, v => flap(u, v, .001), .002);
      for (const v of [.92, 1]) seam(thigh, 8, u => flap(u, v, .001), v === 1 ? .0028 : .00155);
      for (const u of [.24, .75]) bead(thigh, flap(u, .15, .001), .0041);
    }
  }
  // Two crossing bands over a fitted sash. The setting and the fastening
  // sit on the same pelvis transform as the belt.
  function belt(u, v, h = 0) {
    const a = u * 2 * Math.PI;
    const r = .155 - .011 * v + h;
    return [Math.sin(a) * r, .961 + .117 * v - .021 * Math.cos(a * 2) + .018 * Math.sin(a), Math.cos(a) * (r - .011)];
  }
  panel(hips, 44, 6, belt, dark, 1);
  for (const v of [0, .15, .88, 1]) seam(hips, 40, u => belt(u, v, .002), v === 0 || v === 1 ? .0042 : .00175);
  for (const phase of [-1, 1]) seam(hips, 40, u => belt(u, .51 + phase * .18 * Math.sin(u * Math.PI * 6), .003), .004, cloth);
  for (let i = 0; i < 12; i++) {
    const u = i / 12, r = i % 6 ? .015 : .031;
    const rotation = [0, u * Math.PI * 2, 0];
    add(hips, new T.OctahedronGeometry(r).scale(1.4,1.25,.48), trim, belt(u,.5,.007), rotation);
    add(hips, new T.OctahedronGeometry(r * .65).scale(1.35,1.35,.51), i % 6 ? steel : glow, belt(u,.5,.015), rotation);
  }
}

// Relief, thread sheen and bevel reflections are evaluated after the shared
// atlas. Unmarked parts of each batch keep their original UVs.
export function finishDress(T, p, { cloth, dark, steel, trim, glow }) {
  const thread = new T.Color(p.trim), silk = new T.Color(p.cloth);
  for (const material of [cloth, dark, steel, trim, glow]) {
    const fabric = material === dark || material === cloth;
    const gem = material === glow;
    if (fabric) material.side = T.DoubleSide;
    const sample = material.onBeforeCompile, key = material.customProgramCacheKey();
    const code = fabric ? `
      float leaf = step(3.5,vMapUv.x);
      if (leaf > .5) {
        vec2 cell = vec2(mod(vMapUv.x,4.), vMapUv.y);
        float stripe = abs(cell.x - .5);
        float hem = min(.5-stripe, min(cell.y, 1.-cell.y));
        vec2 grid = cell * vec2(5., 12.);
        grid.x += .5 * floor(grid.y);
        float scale = length((fract(grid)-.5)*vec2(.79,1.05));
        float aa = clamp(fwidth(scale), .012, .26);
        float lace = 1. - smoothstep(.013, .024 + aa*.46, abs(scale-.355));
        float weft = smoothstep(.0,.08,hem) * (1.-smoothstep(.10,.33,aa));
        float enamel = .25 + .75 * pow(1.-abs(dot(normal,normalize(vViewPosition))), 2.);
        diffuseColor.rgb = diffuseColor.rgb*(.31 + .69*smoothstep(.0,.13,hem)) +
                           (.13*silkDye + .14*diffuseColor.rgb)*lace*weft;
        diffuseColor.rgb *= .52 + .58*cell.y + .33*enamel;
        if (vMapUv.x > 7.5) {
          float stripeEdge = abs(stripe-.38);
          float wing = abs(stripe - .31 * pow(1.-abs(cell.y-.38), 6.));
          float diamond = abs(stripe + abs(cell.y-.38)*.73 - .179);
          float pattern = min(stripeEdge,min(diamond,wing));
          float gold = 1. - smoothstep(.001,.012+min(.026,fwidth(pattern)*.6),pattern);
          gold *= smoothstep(.03,.13,cell.y);
          diffuseColor.rgb = mix(diffuseColor.rgb,gilding,gold*.77);
          totalEmissiveRadiance += .082*gilding*gold;
        }
        roughnessFactor = .44+.22*cell.y-.11*lace*weft;
        metalnessFactor = .18;
        totalEmissiveRadiance += .065*silkDye*enamel;
      }
    ` : gem ? `
      vec3 viewGem = normalize(vViewPosition);
      vec3 facet = reflect(-viewGem,normal);
      float edgeLight = pow(1.-abs(dot(viewGem, normal)), 2.);
      float brilliance = pow(max(0.,dot(facet,normalize(vec3(.24,-.66,.71)))), 7.);
      float flash = smoothstep(.85,.98,dot(facet,normalize(vec3(-.52,.61,.59))));
      totalEmissiveRadiance *= .095 + edgeLight*.59 + brilliance*.88;
      totalEmissiveRadiance += vec3(.88,.93,1.) * (2.1*flash+.18*edgeLight);
      diffuseColor.rgb *= .22 + .36*abs(facet.x);
    ` : `
      vec3 reflected = reflect(-normalize(vViewPosition), normal);
      float band = dot(reflected, vec3(.29, .89, -.34));
      float shine = smoothstep(.11, .33, band)*(1.-smoothstep(.33,.48,band));
      float glint = pow(max(0.,dot(reflected,normalize(vec3(-.56,.72,.5)))),24.);
      float rim = 1. - abs(dot(normal,normalize(vViewPosition)));
      diffuseColor.rgb *= .48 + .53*smoothstep(-.5,.52,band);
      totalEmissiveRadiance += diffuseColor.rgb*(.47*shine+.18*rim*rim)+vec3(.73,.68,.61)*glint;
    `;
    material.onBeforeCompile = shader => {
      sample(shader);
      shader.uniforms.gilding = { value: thread };
      shader.uniforms.silkDye = { value: silk };
      shader.fragmentShader = 'uniform vec3 gilding, silkDye;\n' + shader.fragmentShader
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n' + code);
    };
    material.customProgramCacheKey = () => key + (gem ? ':gem' : fabric ? ':thread' : ':plate');
  }
}
