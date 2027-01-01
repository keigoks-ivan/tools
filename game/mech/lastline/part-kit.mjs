// 載具與機械的零件：把方塊、圓管合成一個模型（頂點色，亮過 1.9 的當燈），以及配套的材質。各章與本篇共用。
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), _m = new THREE.Matrix4(), _e = new THREE.Euler();
export const C = { stone: [.5, .51, .5], pale: [.66, .68, .67], steel: [.3, .33, .35], dark: [.07, .08, .09], navy: [.055, .075, .1], hull: [.4, .43, .45], red: [.45, .06, .035], amber: [.8, .4, .04], green: [.28, .38, .35],
  lampWarm: [5, 2.7, .9], lampWhite: [4, 4.4, 4.6], lampRed: [6, .22, .08], lampCyan: [.5, 4.2, 5] };
// 零件合批：頂點色；顏色亮過 1.9 的當燈
export function kit() {
  const list = [];
  const put = (g, tint) => {
    if (g.index) { const f = g.toNonIndexed(); g.dispose(); g = f; }
    const n = g.attributes.position.count, c = new Float32Array(n * 3), uv = g.attributes.uv || new THREE.BufferAttribute(new Float32Array(n * 2), 2); g.setAttribute('uv', uv); g.setAttribute('seam', uv.clone());
    const P = g.attributes.position, N = g.attributes.normal;
    for (let i = 0; i < n; i++) {
      const nx = Math.abs(N.getX(i)), ny = Math.abs(N.getY(i)), nz = Math.abs(N.getZ(i)); uv.setXY(i, (nx > nz && nx > ny ? P.getZ(i) : P.getX(i)) * .21, (ny > nx && ny > nz ? P.getZ(i) : P.getY(i)) * .21);
      const k = tint[0] > 1.9 || tint[2] > 1.9 ? 1 : 1 + .16 * Math.min(0, N.getY(i)); for (let j = 0; j < 3; j++) c[i * 3 + j] = tint[j] * k;
    }
    g.setAttribute('color', new THREE.BufferAttribute(c, 3)); for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv', 'seam', 'color'].includes(k)) g.deleteAttribute(k); list.push(g);
  };
  const box = (x, y, z, w, h, d, tint, rx = 0, ry = 0, rz = 0) => { const g = new THREE.BoxGeometry(w, h, d); if (rx || ry || rz) g.applyMatrix4(_m.makeRotationFromEuler(_e.set(rx, ry, rz))); put(g.translate(x, y, z), tint); };
  const tube = (x, y, z, r0, r1, L, tint, axis = 'y', n = 14, open = false) => { const g = new THREE.CylinderGeometry(r0, r1, L, n, 1, open); if (axis === 'z') g.rotateX(Math.PI / 2); if (axis === 'x') g.rotateZ(Math.PI / 2); put(g.translate(x, y, z), tint); };
  const bar = (a, b, w, tint, h = w) => { const A = V(...a), B = V(...b), L = A.distanceTo(B), g = new THREE.BoxGeometry(w, h, L); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), B.clone().sub(A).normalize())); put(g.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2), tint); };
  return { put, box, tube, bar, build() { const g = mergeGeometries(list); for (const q of list) q.dispose(); g.computeBoundingSphere(); return g; } };
}
// 鋼板與水泥共用一個材質：邊緣磨亮、接縫積灰、燈會發光
export function skin(scene, stone = false, gain = { value: 1 }, maps = null) {   // stone＝水泥；gain＝燈的亮度
  const T = (n, srgb) => { const t = new THREE.TextureLoader().load(new URL('../zero/assets/concrete_wall_008_' + n + '.webp', import.meta.url).href); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.setScalar(.62); t.anisotropy = 4; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; };
  const src = stone ? { map: T('col', true), normalMap: T('nor') } : maps || scene.getObjectByName('lvl-metal')?.material, m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: stone ? .92 : .66, metalness: stone ? 0 : .3, map: src?.map || null, normalMap: src?.normalMap || null, roughnessMap: src?.roughnessMap || null });
  m.normalScale.setScalar(stone ? .9 : .5);
  m.onBeforeCompile = (sh) => { sh.uniforms.lampGain = gain;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 seam; varying vec2 vSeam;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvSeam = seam;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vSeam; float lampOn; uniform float lampGain;')
      .replace('#include <map_fragment>', `#include <map_fragment>
        lampOn = step(1.9, max(vColor.r, vColor.b)); float dirt = dot(diffuseColor.rgb, vec3(.333));
        diffuseColor.rgb = vec3(.62 + dirt * .95);
        vec2 sw = max(fwidth(vSeam), vec2(.0001)), sb = min(vSeam, 1. - vSeam) / sw; float edge = (1. - smoothstep(0., 1.3, min(sb.x, sb.y))) * (1. - smoothstep(.15, .7, max(sw.x, sw.y))) * step(-.5, min(sb.x, sb.y));
        ${stone ? 'vec2 jp = abs(fract(vSeam / vec2(2.5, 3.2)) - .5) * vec2(2.5, 3.2), jw = max(sw, vec2(.02)); float big = step(1.5, max(abs(vSeam.x), abs(vSeam.y))), jt = big * (1. - min(1., min((1.25 - jp.x) / (jw.x + .03), (1.6 - jp.y) / (jw.y + .03)))) * (1. - smoothstep(.3, 1.2, max(sw.x, sw.y))); diffuseColor.rgb *= 1. - .55 * clamp(jt, 0., 1.); diffuseColor.rgb *= 1. - big * .35 * smoothstep(20., 34., vSeam.y);' : ''}`)
      .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb = mix(diffuseColor.rgb + vec3(.09) * edge, vec3(0.), lampOn);')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += lampOn * lampGain * vColor.rgb;');
  };
  m.customProgramCacheKey = () => 'dash-skin-v3' + stone; return m;
}
