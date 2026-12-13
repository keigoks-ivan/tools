// A loom pattern in cloth UVs. Red carries the metallic thread, green a
// second dyed yarn and blue the small gemstone highlights. Mips keep even
// the thinnest lines steady as the wearer runs away from the camera.
const patterns = new Map();
const gold = '#ff0000', silk = '#00ff00', pearl = '#0000ff', ink = '#000000';

function pattern(T, id, cape) {
  const canvas = document.createElement('canvas');
  canvas.width = cape ? 384 : 192;
  canvas.height = 640;
  const c = canvas.getContext('2d');
  c.scale(canvas.width / 512, canvas.height / 896);
  c.lineJoin = 'round';
  c.lineCap = 'round';
  c.fillStyle = ink;
  c.fillRect(0, 0, 512, 896);
  function draw(d, color = gold, weight = 0) {
    const path = new Path2D(d);
    if (weight) {
      c.strokeStyle = color;
      c.lineWidth = weight;
      c.stroke(path);
    } else {
      c.fillStyle = color;
      c.fill(path, 'evenodd');
    }
  }
  function mirrored(paint) {
    c.save(); paint(); c.translate(512, 0); c.scale(-1, 1); paint(); c.restore();
  }
  function star(x, y, r, color = gold) {
    c.save(); c.translate(x, y); c.scale(r, r * .93);
    draw('M0 -1.55 Q.15 -.18 1 0 Q.15 .19 0 1.55 Q-.15 .19 -1 0 Q-.15 -.18 0 -1.55', color);
    c.restore();
  }
  // Paired cloud scrolls running up from the border.
  function cloud(x, y, s, color) {
    c.save(); c.translate(x, y); c.scale(s, s);
    draw('M0 24 H71 C115 24 116 -15 91 -15 C76 -15 75 6 90 1 M28 12 H59 C95 12 63 -24 96 -28 C130 -33 137 25 93 33 H58', color, 5);
    c.restore();
  }
  function border() {
    mirrored(() => {
      draw('M0 0H47V780L148 846H256V896H0Z','#004800');
      // A row of turnbacks and tiny couching stitches just inside the selvedge.
      for (let y=37; y<776; y+=22) draw(`M40 ${y}l7 9`, '#ba0000', 3);
      for (let y=336; y<649; y+=63) draw(`M23 ${y}l8 17-8 18-8-18Z`, '#c40000');
      draw('M10 0V880H256',gold,10);
      draw('M35 0V779L131 854H256',gold,4);
      draw('M24 836V788L116 863H54L24 836 M35 835L73 854H45Z');
      draw('M62 40V277L49 317V555L67 603V754L184 836',silk,4);
      for (const y of [83,190,297,636,743]) {
        draw(`M23 ${y-21}l11 21-11 21-11-21Z`);
      }
      draw('M256 156 Q95 134 31 15 Q152 85 256 80 L256 98 Q145 90 93 69 Q183 137 256 125Z',silk);
      draw('M256 163 Q141 144 51 66 Q156 197 236 183L256 205Z');
      draw('M35 106 Q114 198 222 215 Q180 208 124 200 Q174 240 212 253 Q94 227 35 106Z','#009400');
      star(87,268,13);
      star(187,778,12);
    });
    draw('M256 97L301 169L256 241L211 169Z');
    draw('M256 117L284 169L256 221L228 169Z',ink);
    star(256,169,31,pearl);
    mirrored(() => {
      cloud(31,694,.79,gold);
      cloud(37,736,1.1,silk);
      draw('M256 865 Q172 773 75 758 Q136 752 225 784L256 821Z');
      draw('M256 829 Q217 776 159 760 L213 768L256 794Z',silk);
    });
    draw('M256 706L290 791L256 858L222 791Z');
    draw('M256 728L277 791L256 836L235 791Z',ink);
    star(256,790,22,pearl);
  }

  function moon() {
    // A broad crescent crossed by a long tapered slash. The broken orbit
    // and clouds are fine enough to recede at gameplay scale.
    draw('M85 445 A170 170 0 1 1 374 564 M333 591 A170 170 0 0 1 145 578', '#00b700', 5);
    draw('M268 264 A183 183 0 0 1 426 510 M233 630 A183 183 0 0 1 90 537',gold,3);
    draw('M374 312 C269 278 166 363 180 462 C193 564 324 584 397 477 C377 604 192 651 117 524 C51 408 157 226 374 312Z');
    draw('M176 357 C101 448 158 571 272 570 C151 597 64 443 176 357Z',ink);
    draw('M127 397Q115 466 142 505 Q109 470 127 397 M212 348Q245 313 297 311 Q240 302 212 348Z', '#ad1200');
    draw('M100 517Q76 420 130 344 M318 552 Q351 535 380 494', '#af1700', 5);
    draw('M86 647 C184 517 316 432 441 283 C387 409 250 491 86 647Z',ink,26);
    draw('M86 647 C184 517 316 432 441 283 C387 409 250 491 86 647Z');
    draw('M239 527 Q352 447 407 352 Q302 482 239 527Z',pearl);
    draw('M155 610 Q262 584 348 503 Q286 598 155 610Z',silk);
    star(271,386,45,pearl);
    star(319,348,11);
    star(357,613,22);
    star(415,561,9,pearl);
    star(117,300,12,pearl);
    star(254,664,22);
    cloud(315,676,1.03,silk);
    cloud(34,337,.6,gold);
  }

  function dragon() {
    // Coiled river dragon with a swept-back mane, forked antler and pearl.
    draw('M207 731 C477 555 98 588 122 402 C129 353 155 315 201 296 C-44 503 553 457 318 678 L423 609 Q388 681 207 731Z');
    draw('M117 457 C170 572 434 562 280 695 Q356 587 191 568Z',silk);
    draw('M180 464Q168 498 192 525Q176 503 207 483 M219 490Q195 508 216 544Q208 521 245 504 M252 506Q224 532 254 565Q242 537 279 522 M284 523Q260 548 283 578Q279 547 307 537 M314 540Q293 565 306 596Q306 571 330 553',ink,4);
    draw('M201 466Q242 518 320 547 Q256 499 201 466 M317 633Q352 592 341 576Q373 621 317 633Z',silk);
    draw('M199 415L89 344L170 353L78 267L213 319L154 241L236 276L226 224L309 300L254 388Z',silk);
    draw('M278 319L186 220L204 277L110 247L169 302L104 287L226 355Z');
    draw('M128 465L168 358L251 281L329 325L358 374L427 385L392 437L322 413L292 442L226 420L250 486L172 427L161 461Z');
    draw('M225 340L332 384L279 388Z M172 373L253 398L188 405L143 435Z',ink);
    draw('M185 296L252 330L183 318L142 356L195 346L166 372L235 337Z M320 355L344 366L342 355Z', '#001800');
    draw('M238 342L326 381L264 380Z',ink);
    draw('M253 354L303 376L275 375Z',pearl);
    draw('M211 304L263 328L240 307 M155 383L192 352L202 367 M211 396L243 410L221 417 M383 393L401 402L384 403Z',silk);
    draw('M284 452Q401 475 405 427L357 449L317 420Z');
    draw('M370 405 C419 391 462 331 396 286 Q442 359 365 388 M264 422 Q362 562 446 449 Q385 525 264 422Z');
    star(367,553,40,pearl);
    star(151,579,22);
    cloud(38,642,.94,silk);
  }

  function feather() {
    draw('M345 231Q414 365 319 487L275 510L319 510Q288 577 228 594L168 694L176 633Q63 539 146 415L163 460Q137 358 239 309L228 371Q282 266 345 231Z');
    draw('M334 271Q381 379 308 458L255 478Q333 427 334 271Z M243 499L291 481Q275 518 216 551Z M190 566L202 525Q163 468 212 397Q151 483 190 566Z',ink);
    draw('M155 733Q218 533 322 324Q220 443 155 733Z',ink,16);
    draw('M155 733Q218 533 322 324Q220 443 155 733Z',pearl);
    draw('M345 328Q436 476 271 578Q364 548 393 449Q404 390 345 328 M108 530Q112 633 153 645L138 672Q83 638 108 530Z',silk);
    star(297,368,32,pearl);
    star(396,301,16);
    star(326,631,35);
    cloud(55,333,.72,silk);
  }

  function swallow() {
    draw('M73 43L176 181L256 254L336 181L439 43L384 227L256 304L128 227Z');
    draw('M65 190L208 293L256 347L304 293L447 190L403 275L256 400L109 275Z',silk);
    draw('M63 307Q224 333 244 411Q269 367 308 369L366 383L305 400L298 418Q330 363 449 307Q379 433 295 450L341 615L250 515L135 619L213 450Q101 428 63 307Z');
    draw('M69 329L182 395L104 371 M449 315L365 393L443 362',ink,7);
    draw('M104 555L74 691L242 827L427 690L408 556Q379 655 256 700Q125 650 104 555Z',silk);
    draw('M144 614L256 688L367 614L256 777Z');
    star(256,607,59,pearl);
    star(256,220,36,pearl);
  }

  // Low-contrast overlapping waves form the figured ground of the silk.
  for (let j=2; j<17; j++) {
    for (let i=-1; i<6; i++) {
      c.save(); c.translate(i*102+(j%2)*51,j*51);
      draw('M-49 0A49 49 0 0 1 49 0M-34 -6A35 35 0 0 1 34 -6M-16 -6A17 17 0 0 1 16 -6','#003600',3);
      c.restore();
    }
  }
  border();
  if (id === 'violet') moon();
  else if (id === 'azure') dragon();
  else if (id === 'amber') swallow();
  else feather();

  const texture = new T.CanvasTexture(canvas);
  texture.name = 'Brocade ' + id + (cape ? ' mantle' : ' sash');
  texture.anisotropy = 4;
  return texture;
}

export function embroider(T, material, id, cape, palette, lining, rear) {
  if (!material.map || typeof document === 'undefined') return;
  // Dark rust under the swallow gives the gilt wings room against her sash.
  if (id === 'amber') material.color.setHex(0xab3d1d);
  const key = id + (cape ? '-cape' : '-panel');
  if (!patterns.has(key)) patterns.set(key, { texture: pattern(T, id, cape), users: 0 });
  const entry = patterns.get(key);
  entry.users++;
  function release() {
    material.removeEventListener('dispose', release);
    if (--entry.users === 0) { patterns.delete(key); entry.texture.dispose(); }
  }
  material.addEventListener('dispose', release);
  const sample = material.onBeforeCompile, programKey = material.customProgramCacheKey();
  material.onBeforeCompile = shader => {
    sample(shader);
    Object.assign(shader.uniforms, {
      thread: { value: new T.Color(palette.trim) },
      silk: { value: new T.Color(palette.glow) },
      backing: { value: new T.Color(lining) },
      rear: { value: rear },
      brocade: { value: entry.texture },
    });
    shader.fragmentShader = 'uniform vec3 thread, silk, backing; uniform bool rear; uniform sampler2D brocade;\n' + shader.fragmentShader;
    shader.fragmentShader = shader.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      vec2 stitchUV = vec2(rear ? 1.-vMapUv.x : vMapUv.x, vMapUv.y);
      vec3 stitches = texture2D(brocade,stitchUV).rgb;
      float edge = min(min(stitchUV.x,1.-stitchUV.x),stitchUV.y * 1.7);
      float u = stitchUV.x-.5, h = stitchUV.y;
      float wave = cos(u*24.+.92*sin(h*5.1+u*1.3));
      float crest = pow(max(0.,wave),3.);
      float rim = 1.-abs(dot(normal,normalize(vViewPosition)));
      // Same folded mesh, separate silk lining and a narrow turned edge.
      bool inside = gl_FrontFacing == rear;
      float mask = inside ? 1.-smoothstep(.025,.084,edge) : 1.;
      float foil = stitches.r*mask;
      float jewel = stitches.b*mask;
      vec3 dye = inside ? backing : diffuseColor.rgb;
      vec3 yarn = dye*(.47+.93*h)*(1.+.23*wave);
      float outside = 1.-smoothstep(.055,.12,edge);
      yarn *= 1.-.32*outside;
      float sheen = .086*crest + .14*rim*rim;
      yarn += silk*(sheen+.014);
      yarn += stitches.g*(dye*.52+silk*.29)*(inside ? .2 : 1.);
      yarn *= .68+.32*smoothstep(.012,.091,edge);
      // Metallic embroidery picks up the pleats. Small glints of chrysoprase,
      // pearl and amethyst are visible against the darker hem in shadow.
      // Directional satin stitches resolve up close and smoothly recede at
      // combat distance. The relief catches light on either side of a seam.
      float grain = dot(stitchUV,vec2(52.,107.));
      float weave = sin(grain*6.283185)*max(0.,1.-2.*fwidth(grain));
      vec2 slope = vec2(dFdx(foil),dFdy(foil))*.28;
      normal = normalize(normal + vec3(slope,0.));
      vec3 metal = thread*(.64+.25*wave+.13*h+.1*weave);
      yarn *= 1.+.056*weave;
      diffuseColor.rgb = mix(yarn,metal,foil);
      diffuseColor.rgb = mix(diffuseColor.rgb,mix(silk,vec3(1.),.52),jewel);
      roughnessFactor = mix(.77-.15*crest,.32,foil);
      metalnessFactor = .39*foil;
      totalEmissiveRadiance += .16*thread*foil + silk*(jewel*.76+.14*rim*rim+.012);
    `);
  };
  material.customProgramCacheKey = () => programKey + ':reversible-brocade';
}
