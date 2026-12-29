// 回憶篇每一章的天光：天空圖（跟機甲關共用）、太陽、霧、環境反射、跟著鏡頭走的影子
import * as THREE from 'three';
const RANGE = 2.2, LOW = -10, SUN_U = .6125;   // 跟 env.js 的天空圖一致：亮度倍率、裁到幾度、太陽在圖上的位置
export const MOODS = {
  ember: { sky: 'ember', az: 2.35, el: 15, sun: [1, .70, .40], power: 3.9, hemi: [0x9aa0ac, 0x6a4c34, .62], env: .85, gain: 1.05, fog: .0046, disc: [1.1, .55, .2], haze: [1.05, .82, .62] },
  site: { sky: 'dusk', az: 2.75, el: 24, sun: [1, .80, .58], power: 3.6, hemi: [0x9fb0c4, 0x5c4f42, .75], env: .9, gain: 1.0, fog: .0058, disc: [1.0, .62, .32], haze: [.98, .92, .84] },
  cold: { sky: 'cold', az: 2.45, el: 27, sun: [1, .93, .84], power: 3.0, hemi: [0xa6b4c2, 0x5a564c, .85], env: .95, gain: 1.0, fog: .0052, disc: [.7, .66, .6], haze: [.94, .97, 1.0] },
  snow: { sky: 'cold', az: 2.75, el: 17, sun: [.86, .92, 1], power: 1.9, hemi: [0x9fb2cc, 0x5e6570, .95], env: .82, gain: .74, fog: .0072, disc: [.35, .38, .42], haze: [.86, .95, 1.10], veil: .62 },
  gorge: { sky: 'cold', az: 2.2, el: 14, sun: [.70, .84, 1], power: 1.55, hemi: [0x8aa0c0, 0x4a525e, 1.05], env: .74, gain: .56, fog: .0058, disc: [.24, .29, .36], haze: [.74, .90, 1.12], veil: .55 },
};
const v3 = (c) => `vec3(${c.r.toFixed(4)},${c.g.toFixed(4)},${c.b.toFixed(4)})`;
function horizon(img, gain) {
  const c = document.createElement('canvas'); c.width = 128; c.height = 64; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(img, 0, 0, 128, 64);
  const row = Math.round(64 * (1 - (4 - LOW) / (90 - LOW))), d = x.getImageData(0, row - 2, 128, 4).data, sun = new THREE.Color(0, 0, 0), all = new THREE.Color(0, 0, 0), q = new THREE.Color(); let a = 0, b = 0;
  for (let i = 0; i < 128 * 4; i++) { q.setRGB(d[i * 4] / 255, d[i * 4 + 1] / 255, d[i * 4 + 2] / 255, THREE.SRGBColorSpace).multiplyScalar(gain * RANGE); const off = Math.abs((i % 128) / 128 - SUN_U); if (off < .05) { sun.add(q); a++; } else if (off > .16) { all.add(q); b++; } }
  return { sun: sun.multiplyScalar(1 / a), all: all.multiplyScalar(1 / b) };
}
function fogChunks(dir) {   // 朝太陽那側的霧比較亮、比較暖；高處的霧比較薄
  const S = THREE.ShaderChunk, d = `vec3(${dir.x.toFixed(4)},${dir.y.toFixed(4)},${dir.z.toFixed(4)})`;
  S.fog_pars_vertex = '#ifdef USE_FOG\n varying vec3 vFogWorld;\n#endif';
  S.fog_vertex = `#ifdef USE_FOG
    vec4 fogWP = vec4(transformed, 1.);
    #ifdef USE_INSTANCING
      fogWP = instanceMatrix * fogWP;
    #endif
    vFogWorld = (modelMatrix * fogWP).xyz;
  #endif`;
  S.fog_pars_fragment = `#ifdef USE_FOG
    uniform vec3 fogColor; varying vec3 vFogWorld; uniform float fogDensity;
  #endif`;
  return (sun) => { S.fog_fragment = `#ifdef USE_FOG
    { vec3 ray = vFogWorld - cameraPosition; float L = length(ray), dy = ray.y * .02, t = abs(dy) > 1e-4 ? (1. - exp(-dy)) / dy : 1.;
      float od = fogDensity * exp(-max(cameraPosition.y, 0.) * .02) * t * L, s = pow(max(dot(ray / max(L, .001), ${d}), 0.), 6.);
      vec3 fc = mix(fogColor, ${v3(sun)}, s * .85);
      gl_FragColor.rgb = mix(gl_FragColor.rgb, fc, 1. - exp(-od)); }
  #endif`; };
}
export class Stage {
  static async load(renderer, scene, name, base) {
    const M = MOODS[name], tex = await new THREE.TextureLoader().loadAsync(new URL(`../assets/sky-${M.sky}.webp`, base).href);
    tex.wrapS = THREE.RepeatWrapping; tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4; return new Stage(renderer, scene, M, tex);
  }
  constructor(renderer, scene, M, tex) {
    this.scene = scene; this.mood = M; const el = M.el * Math.PI / 180, dir = this.lightDir = new THREE.Vector3(Math.cos(M.az) * Math.cos(el), Math.sin(el), Math.sin(M.az) * Math.cos(el));
    const H = horizon(tex.image, M.gain), fog = this.fog = H.all.clone().multiply(new THREE.Color(...M.haze)); fogChunks(dir)(H.sun);
    scene.fog = new THREE.FogExp2(fog, M.fog);
    const off = SUN_U - (M.az / (Math.PI * 2) + .5);
    const mat = new THREE.ShaderMaterial({ depthWrite: false, side: THREE.BackSide, fog: false, uniforms: { map: { value: tex }, fogCol: { value: fog }, sunFog: { value: H.sun }, dir: { value: dir }, disc: { value: new THREE.Color(...M.disc) } },
      vertexShader: 'varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.); gl_Position = p.xyww; }',
      fragmentShader: `uniform sampler2D map; uniform vec3 fogCol, sunFog, dir, disc; varying vec3 vD;
        void main(){ vec3 d = normalize(vD); float u = atan(d.z, d.x) / 6.2831853 + .5 + ${off.toFixed(5)}, e = asin(clamp(d.y, -1., 1.)) * 57.29578, v = clamp((e - ${LOW.toFixed(1)}) / ${(90 - LOW).toFixed(1)}, .002, .999);
          vec2 dx = dFdx(vec2(u, v)), dy = dFdy(vec2(u, v)); dx.x -= floor(dx.x + .5); dy.x -= floor(dy.x + .5);
          vec3 c = textureGrad(map, vec2(u, v), dx, dy).rgb * ${(M.gain * RANGE).toFixed(3)}; float s = max(dot(d, dir), 0.), open = smoothstep(.55, 1.5, dot(c, vec3(.2126, .7152, .0722)));
          c += disc * (pow(s, 9000.) * 14. + pow(s, 900.) * .9) * open;
${M.veil ? `          c = mix(c, fogCol * (1.02 + .25 * smoothstep(.1, .9, d.y)), ${M.veil.toFixed(2)});
` : ''}          c = mix(c, mix(fogCol, sunFog, pow(s, 6.) * .85), 1. - smoothstep(-.01, .16, d.y));
          gl_FragColor = vec4(c, 1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }` });
    const sky = this.sky = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 24), mat); sky.name = '天空'; sky.frustumCulled = false; sky.renderOrder = -1000; sky.userData.noAO = true; sky.scale.setScalar(3000);
    sky.onBeforeRender = (r, s, cam) => sky.position.setFromMatrixPosition(cam.matrixWorld);
    const pm = new THREE.PMREMGenerator(renderer), room = new THREE.Scene(); room.add(sky); this.env = pm.fromScene(room, 0, .1, 5000); pm.dispose();
    scene.add(sky); scene.environment = this.env.texture; scene.environmentIntensity = M.env;
    const sun = this.sun = new THREE.DirectionalLight(new THREE.Color(...M.sun), M.power); sun.castShadow = true; sun.shadow.bias = -.00006; sun.shadow.normalBias = .03; sun.shadow.autoUpdate = false; scene.add(sun, sun.target);
    const hemi = this.hemi = new THREE.HemisphereLight(...M.hemi); scene.add(hemi); this.reach(46);
  }
  reach(r) { const c = this.sun.shadow.camera; if (this.r === r) return; this.r = r; c.left = c.bottom = -r; c.right = c.top = r; c.near = 100; c.far = 700; c.updateProjectionMatrix(); this.sun.shadow.needsUpdate = true; }
  // 影子跟著鏡頭走，對齊貼圖格子才不會閃；兩格重畫一次
  follow(p, fwd = null) {
    const s = this.sun, z = this.lightDir, x = new THREE.Vector3(0, 1, 0).cross(z).normalize(), y = z.clone().cross(x), f = p.clone(); if (fwd) f.addScaledVector(fwd, this.r * .55); f.y *= .3;
    if (this.odd = !this.odd) s.shadow.needsUpdate = true; else return;
    const k = this.r * 2 / s.shadow.mapSize.x, c = x.multiplyScalar(Math.round(f.dot(x) / k) * k).addScaledVector(y, Math.round(f.dot(y) / k) * k).addScaledVector(z, f.dot(z));
    s.target.position.copy(c); s.position.copy(c).addScaledVector(z, 400); s.target.updateMatrixWorld(); s.updateMatrixWorld();
  }
}

// 泥地：碎石掃描圖打底，混乾土、水窪、輪胎痕；水窪映天空
export function mudGround(tex, { size = 1500, tracks = 1, wet = .5, tint = [.40, .29, .20] } = {}) {
  const m = new THREE.MeshStandardMaterial({ map: tex.map, normalMap: tex.normalMap, roughness: .95, metalness: 0 }); m.normalScale.setScalar(.8);
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vGw;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvGw = (modelMatrix * vec4(position, 1.)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
        varying vec3 vGw; float gWet, gPool;
        float gh(vec2 p){ return fract(sin(dot(p, vec2(41.31, 289.17))) * 43758.5453); }
        float gn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(gh(i), gh(i+vec2(1,0)), f.x), mix(gh(i+vec2(0,1)), gh(i+vec2(1,1)), f.x), f.y); }
        float gf(vec2 p){ return gn(p) * .5 + gn(p * 2.03 + 7.) * .28 + gn(p * 4.1 + 3.) * .15 + gn(p * 8.3) * .07; }
        float ruts(vec2 p, float w){ float c = p.x + 1.7 * sin(p.y * .045 + w * 4.) + w; float a = min(abs(c - .85), abs(c + .85)); return smoothstep(.34, .10, a) * (.55 + .45 * smoothstep(.2, .7, gn(p * .11 + w * 9.))); }`)
      .replace('#include <map_fragment>', `
        { vec2 p = vGw.xz; vec3 a = texture2D(map, p * .46).rgb, b = texture2D(map, vec2(p.y, -p.x) * .13 + .3).rgb; float L = dot(a, vec3(.333)) * 1.4 + dot(b, vec3(.333)) * .6, big = gf(p * .055), mid = gf(p * .31 + 20.);
          float r = ${tracks ? 'max(max(ruts(p, 1.4), ruts(p, -4.6)), max(ruts(p.yx + vec2(-34., 0.), 2.2), ruts(vec2(p.x * .8 - p.y * .6, p.x * .6 + p.y * .8), -9.)))' : '0.'};
          float tread = r * (.5 + .5 * sin(p.y * 19. + sin(p.x * 14.) * 1.6));
          float far = smoothstep(.04, .5, fwidth(p.x) + fwidth(p.y)), low = gf(p * .19 + 41.), fine = mix(gn(p * 2.7) - .5, 0., far) * .035; // 水只積在低處：小片、斷斷續續，輪胎壓過的地方比較多
          float lie = big * .55 + low * .45 + (.5 - mid) * .22 + fine + r * .055 - (1. - ${wet.toFixed(2)}) * .05; gWet = smoothstep(.42, .57, lie); gPool = smoothstep(.525, .590, lie);
          vec3 dirt = vec3(${tint.join(',')}) * (.30 + L * 1.5) * (.62 + mid * .72); dirt = mix(dirt, vec3(.20, .17, .145) * (.6 + L * 2.2), smoothstep(.46, .60, mid) * .7); dirt *= .82 + .36 * gn(p * 23.);
          dirt *= 1. - tread * .30; dirt = mix(dirt, dirt * vec3(.46, .42, .39), gWet); dirt = mix(dirt, dirt * .42 + vec3(${tint.join(',')}) * .045, gPool);
          diffuseColor.rgb = dirt; }`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(mix(.96, .60, gWet), .11, gPool);')
      // 混濁的泥水：倒影淡；貼近地平線看過去映到的是暗的樓房，不是亮的天空
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n material.specularF90 = mix(mix(1., .30, gWet), .52, gPool); material.specularColor *= mix(1., .8, gPool);')
      .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n { float up = normalize(cameraPosition - vGw).y; reflectedLight.indirectSpecular *= mix(1., mix(.32, 1., smoothstep(.03, .42, up)), max(gPool, gWet * .8)); reflectedLight.directSpecular *= mix(1., .35, gWet); }')
      .replace('#include <normal_fragment_maps>', `
        { vec2 p = vGw.xz; vec3 n = texture2D(normalMap, p * .46).xyz * 2. - 1.; float e = .12, h = gf(p * .7), k = (1. - gPool) * (1. - smoothstep(.05, .5, fwidth(p.x) + fwidth(p.y)));
          vec3 w = normalize(vec3((h - gf(p * .7 + vec2(e, 0.))) * 1.5 + n.x * .7, 1. / max(k, .02), (h - gf(p * .7 + vec2(0., e))) * 1.5 - n.y * .7)); vec3 rip = vec3(gn(p * 5.) - .5 + (gn(p * 13.) - .5) * .5, 0., gn(p.yx * 5. + 9.) - .5 + (gn(p.yx * 13. + 4.) - .5) * .5) * .045 * (1. - smoothstep(.03, .3, fwidth(p.x) + fwidth(p.y))); w = normalize(mix(vec3(0., 1., 0.) + rip, w, k)); normal = normalize((viewMatrix * vec4(w, 0.)).xyz); }`);
  };
  m.customProgramCacheKey = () => 'ember-mud-v5' + tracks + wet + tint;
  const g = new THREE.PlaneGeometry(size, size, 1, 1).rotateX(-Math.PI / 2), o = new THREE.Mesh(g, m); o.receiveShadow = true; o.name = '泥地'; return o;
}
// 回憶的顏色：褪色、偏暖（或偏冷），只有圍巾的紅色留著；高光暈開、邊緣發暗
export function memoryGrade(post, { tint = [1.09, .985, .80], fade = .5 } = {}) {
  const m = post.monitor.material, a = '// 暗角'; if (!m.fragmentShader.includes(a)) return null;
  const u = m.uniforms; u.memTint = { value: new THREE.Color(...tint) }; u.memFade = { value: fade };
  m.fragmentShader = m.fragmentShader.replace('void main', 'uniform vec3 memTint; uniform float memFade;\nvoid main').replace(a, `
      { float mr = max(col.r, .001), red = smoothstep(.52, .72, (col.r - col.g) / mr) * smoothstep(.52, .72, (col.r - col.b) / mr) * (1. - smoothstep(.10, .26, (col.g - col.b) / mr)) * smoothstep(.05, .16, col.r);
        float ml = dot(col, vec3(.30, .59, .11)); vec3 old = memTint * (ml * .965 + .022 * (1. - ml));
        vec3 warm = mix(col, old, memFade); warm = mix(warm, warm * warm * (3. - 2. * warm), .22);
        col = mix(warm, vec3(col.r * 1.12, col.g * .62, col.b * .62), red); }
      ` + a);
  m.needsUpdate = true; return u;
}
