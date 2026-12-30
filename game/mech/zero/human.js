// 真人士兵：100STYLE 真人動捕（走／跑）＋程序層（上身瞄準、雙手 IK 握槍、蹲姿、中彈晃動、布娃娃倒地）
//   同一個模型換塗裝：敵軍步兵（橄欖綠＋紅眼）、狙擊兵、指揮官（紅）、重裝兵（鐵灰）、自己的駕駛員（白＋深藍，只留手臂）
//   座標：root 的 +Z＝面向，+Y＝上，右手在 −X（和機體同一套）
import * as THREE from 'three';
import { crossingFrame, crossingPath } from './player.js';
import { createContactMesh } from '../foot-contact.mjs?v=2';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { Cloth, GEARED, buildGear, gearMaterial } from './soldier-gear.mjs';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';

const clamp = THREE.MathUtils.clamp, lerp = THREE.MathUtils.lerp;
const UP = new THREE.Vector3(0, 1, 0), DOWN = new THREE.Vector3(0, -1, 0);
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _d = new THREE.Vector3(), _e = new THREE.Vector3();
const _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _q3 = new THREE.Quaternion();
const _m = new THREE.Matrix4(), _m2 = new THREE.Matrix4();
const DIRECTIONAL = ['WalkForward','WalkBack','StrafeLeft','StrafeRight','RunForward','RunBack','RunLeft','RunRight'];
const SIDES = ['Left', 'Right'], RIGHT = new THREE.Vector3(1,0,0);
const footGoal = new THREE.Vector3(), kneePole = new THREE.Vector3();
const footRotation = new THREE.Quaternion(), capturedRotation = new THREE.Quaternion();
const thighDir = new THREE.Vector3(), shinDir = new THREE.Vector3(), kneeAxis = new THREE.Vector3();
const gripRight = new THREE.Vector3(), gripLeft = new THREE.Vector3(), gripCorrection = new THREE.Vector3();
const rightPole = new THREE.Vector3(), leftPole = new THREE.Vector3();
const gunRight = new THREE.Vector3(), gunForward = new THREE.Vector3(), gunUp = new THREE.Vector3();

// ---------------------------------------------------------------- 塗裝
// armor＝硬甲、cloth＝布料、accent＝原本紅條紋、under＝黑色內襯的色偏、eye＝面罩發光（>1 會泛光）
export const LOOKS = {
  trooper: { armor: 0x838977, cloth: 0x41473f, accent: 0xbd4b2e, under: 0x272c30, eye: [3.2, 0.25, 0.15] },
  sniper: { armor: 0x677177, cloth: 0x42483f, accent: 0x6b5a3a, under: 0x19191a, eye: [5, 0.9, 0.2] },
  officer: { armor: 0x6a2b27, cloth: 0x2e2a2e, accent: 0x2a2a2e, under: 0x161515, eye: [6, 0.4, 0.3] },
  heavy: { armor: 0x5c6876, cloth: 0x353c44, accent: 0xb85c18, under: 0x151617, eye: [6, 2.2, 0.3] },
  dog: { armor: 0x1d2025, cloth: 0x15161a, accent: 0xa3141b, under: 0x0d0e10, eye: [2.6, 2.9, 3.2] },
  pilot: { armor: 0xdfe2de, cloth: 0x1c2f63, accent: 0xb6262e, under: 0x14161b, eye: [0.3, 2.2, 3] },
};

// 共用布料微表面，沿模型 UV 固定，不增加材質數或下載。
function fabricSurface(sh) {
  sh.fragmentShader = sh.fragmentShader
    .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
      float fabricK = smoothstep(0.78, 0.93, roughnessFactor);
      vec2 weaveUV = vMapUv * 900.0;
      float weaveFade = 1.0 - smoothstep(0.25, 0.8, max(fwidth(weaveUV.x), fwidth(weaveUV.y)));
      float weave = sin(weaveUV.x * 6.283185) * sin(weaveUV.y * 6.283185) * weaveFade * fabricK;
      roughnessFactor = clamp(roughnessFactor + weave * 0.035, 0.18, 1.0);`)
    .replace('#include <opaque_fragment>', `
      vec3 panelNormal = inverseTransformDirection(normal, viewMatrix);
      float grazing = 1.0 - saturate(dot(normal,normalize(vViewPosition)));
      float skyEdge = grazing*grazing * smoothstep(-0.35,0.62,panelNormal.y);
      outgoingLight += skyEdge * mix(vec3(.062,.081,.102),vec3(.013,.017,.022),fabricK);
      #include <opaque_fragment>`)
    .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      vec3 wx = dFdx(-vViewPosition), wy = dFdy(-vViewPosition);
      vec3 wrx = cross(wy, normal), wry = cross(normal, wx);
      float wd = dot(wx, wrx);
      if (abs(wd) > 1e-10) normal = normalize(abs(wd) * normal - sign(wd) * (dFdx(weave) * wrx + dFdy(weave) * wry) * 0.000035);`);
}

// Sample the same sky and ground directions as the level lighting, even in deep shade.
function visorSurface(shader) {
  shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', `
    vec3 reflected = inverseTransformDirection(reflect(-normalize(vViewPosition), normal), viewMatrix);
    float sky = smoothstep(-0.05, 0.32, reflected.y);
    float rim = pow(1.0 - saturate(dot(normalize(vViewPosition), normal)), 3.0);
    outgoingLight += vec3(.025, .054, .083) * (sky + rim) + vec3(.027, .016, .009) * (1.0 - sky);
    #include <opaque_fragment>`);
}

// Breastplate in the Vanguard atlas, using the 512 px reference layout.
function unitMark(cx, look, size) {
  cx.save();
  cx.scale(size / 512, size / 512);
  cx.fillStyle = 'rgba(24,32,37,.82)';
  cx.fillRect(251, 87, 13, 10);
  cx.fillStyle = look === 'heavy' ? '#e6a347' : '#dfd9bf';
  for (const y of [0, 3]) {
    cx.beginPath();
    cx.moveTo(252,88+y); cx.lineTo(257.5,90+y); cx.lineTo(263,88+y);
    cx.lineTo(263,90+y); cx.lineTo(257.5,92+y); cx.lineTo(252,90+y); cx.fill();
  }
  cx.fillStyle = 'rgba(29,36,40,.74)';
  cx.fillRect(285, 92, 14, 3);
  cx.fillStyle = '#dc9862';
  for (let i=0; i<3; i++) cx.fillRect(286+i*3,92.5,2,2);
  cx.restore();
}

// ---------------------------------------------------------------- 資源
export class HumanKit {
  static async load(url) {
    const loader = new GLTFLoader();
    const [gltf, motion] = await Promise.all([loader.loadAsync(url), loader.loadAsync(new URL('./assets/soldier-motion.glb?v=2', import.meta.url).href)]);
    gltf.animations.push(...motion.animations);
    return new HumanKit(gltf);
  }
  constructor(gltf) {
    this.gltf = gltf;
    // 動作只留旋轉＋腰部位移（縮放、其他位移軌都是常數，拿掉省 mixer 工）
    this.clips = {};
    for (const c of gltf.animations) {
      c.tracks = c.tracks.filter((t) => t.name.endsWith('.quaternion') || /Hips\.position$/.test(t.name));
      this.clips[c.name] = c;
    }
    gltf.scene.traverse((o) => {
      if (!o.isSkinnedMesh) return;
      if (/visor/i.test(o.name)) this.visor = o; else this.body = o;
    });
    this.baseMap = this.body.material.map;
    this.normalMap = this.body.material.normalMap;
    this._prepMasks();
    this.mats = {};
    this._calibrate();
  }

  // 貼圖分區（硬甲／布／紅條／金屬／黑內襯），每種塗裝都用同一份遮罩重新上色；另外做粗糙度＋金屬度貼圖
  _prepMasks() {
    const img = this.baseMap.image, W = img.width, H = img.height;
    const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    const cx = cv.getContext('2d', { willReadFrequently: true });
    cx.drawImage(img, 0, 0);
    const src = cx.getImageData(0, 0, W, H).data;
    cx.drawImage(this.normalMap.image, 0, 0, W, H);
    const normals = cx.getImageData(0, 0, W, H).data;
    const n = W * H, M = new Float32Array(n * 5);
    const orm = new Uint8ClampedArray(n * 4);
    const s = (e0, e1, x) => { const t = clamp((x - e0) / (e1 - e0), 0, 1); return t * t * (3 - 2 * t); };
    // Bake clustered field paint and edge highlights once for all uniforms.
    const pattern = new Float32Array(128*128);
    let seed = 7123;
    for (const step of [32, 16, 8, 4]) {
      const cells = 128/step, grid = new Float32Array(cells*cells);
      for (let i=0; i<grid.length; i++) {
        seed = (Math.imul(seed,1664525)+1013904223) >>> 0;
        grid[i] = seed/4294967296 - .5;
      }
      for (let y=0; y<128; y++) for (let x=0; x<128; x++) {
        const a = Math.floor(x/step), b = Math.floor(y/step)*cells;
        const c = (a+1)%cells, d = (b+cells)%grid.length, u = x%step/step;
        pattern[y*128+x] += Math.sqrt(step/32)*lerp(lerp(grid[b+a],grid[b+c],u),lerp(grid[d+a],grid[d+c],u),y%step/step);
      }
    }
    for (let i = 0; i < n; i++) {
      const r = src[i * 4], g = src[i * 4 + 1], b = src[i * 4 + 2];
      const L = 0.3 * r + 0.59 * g + 0.11 * b, mx = Math.max(g, b);
      const red = s(40, 90, r - mx) * s(70, 110, r);
      const tan = s(18, 45, r - b) * s(80, 140, L) * (1 - red);
      const green = s(2, 14, g - b) * s(-18, -4, g - r) * (1 - tan) * (1 - red);
      const metal = s(4, 16, b - r) * s(50, 90, L) * (1 - tan) * (1 - green);
      const dark = (1 - s(35, 70, L)) * (1 - red) * (1 - tan) * (1 - green) * (1 - metal);
      M[i * 5] = tan; M[i * 5 + 1] = green; M[i * 5 + 2] = red; M[i * 5 + 3] = metal; M[i * 5 + 4] = dark;
      const x = i%W, y = Math.floor(i/W), p = 4*i;
      const field = pattern[((y>>1)&127)*128+((x>>1)&127)];
      const paint = 1 - .25*s(.10,.16,field) + .13*s(.21,.27,-field);
      const ridge = x && y && x<W-1 && y<H-1 ? clamp((normals[p+4]-normals[p-4]
        + normals[p+4*W+1]-normals[p-4*W+1])/180,-1,1) : 0;
      // Store the paint modulation and signed curvature in spare channels of the shared map.
      const rough = 0.4 * tan + 0.94 * green + 0.44 * red + 0.3 * metal + 0.86 * dark + 0.75 * (1 - tan - green - red - metal - dark) + (1 - L / 255) * tan * 0.16;
      orm[i * 4] = paint*200; orm[i * 4 + 1] = clamp(rough - tan*(.07 + .17*ridge) + field*.08, .21, 1) * 255; orm[i * 4 + 2] = clamp(metal * 0.78 + tan * (.17+.38*Math.max(0,ridge)), 0, 1) * 255; orm[i * 4 + 3] = 128+ridge*127;
    }
    this.src = src; this.masks = M; this.W = W; this.H = H;
    const ot = new THREE.DataTexture(orm, W, H, THREE.RGBAFormat);
    ot.flipY = this.baseMap.flipY; ot.wrapS = ot.wrapT = THREE.RepeatWrapping; ot.generateMipmaps = true;
    ot.minFilter = THREE.LinearMipmapLinearFilter; ot.magFilter = THREE.LinearFilter; ot.needsUpdate = true;
    this.orm = ot;
  }

  material(look) {
    if (this.mats[look]) return this.mats[look];
    const P = LOOKS[look], W = this.W, H = this.H, n = W * H, M = this.masks, src = this.src;
    const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    const cx = cv.getContext('2d');
    const id = cx.createImageData(W, H), o = id.data;
    const col = (hex) => { const c = new THREE.Color(hex).convertLinearToSRGB(); return [c.r * 255, c.g * 255, c.b * 255]; };
    // 新顏色 × (像素亮度 ÷ 該區平均亮度)：保留刮痕、掉漆、髒污
    const finish = this.orm.image.data;
    const A = col(P.armor), C = col(P.cloth), R = col(P.accent), U = col(P.under);
    for (let i = 0; i < n; i++) {
      const r = src[i * 4], g = src[i * 4 + 1], b = src[i * 4 + 2];
      const L = 0.3 * r + 0.59 * g + 0.11 * b;
      const tan = M[i * 5], green = M[i * 5 + 1], red = M[i * 5 + 2], dark = M[i * 5 + 4];
      const keep = Math.max(0, 1 - tan - green - red - dark * 0.6);
      const paint = look==='pilot' ? 1 : finish[4*i]/200;
      const edge = (finish[4*i+3]-128)/127;
      const ka = Math.pow(L / 200, 1.25) * 1.19 * paint, kc = L / 72, kr = L / 70, ku = (L + 8) / 34;
      for (let k = 0; k < 3; k++) {
        const orig = src[i * 4 + k];
        o[i * 4 + k] = orig * keep + A[k] * ka * tan + C[k] * kc * green + R[k] * kr * red + U[k] * ku * dark * 0.6 + edge * (tan*59+green*12+red*26);
      }
      o[i * 4 + 3] = 255;
    }
    cx.putImageData(id, 0, 0);
    unitMark(cx, look, W);
    const map = new THREE.CanvasTexture(cv);
    map.colorSpace = THREE.SRGBColorSpace; map.flipY = this.baseMap.flipY; map.anisotropy = 4;
    map.wrapS = map.wrapT = THREE.RepeatWrapping;
    const body = new THREE.MeshStandardMaterial({ map, emissiveMap: map, normalMap: this.normalMap, roughnessMap: this.orm, metalnessMap: this.orm, roughness: 1, metalness: 1, envMapIntensity: 1.42, normalScale: this.body.material.normalScale.clone().multiplyScalar(.95) });
    body.onBeforeCompile = fabricSurface;
    const visor = new THREE.MeshStandardMaterial({ color: 0x223241, roughness: .19, metalness: .68, envMapIntensity: 1.65 });
    visor.onBeforeCompile = visorSurface;
    const eye = new THREE.MeshBasicMaterial({ color: new THREE.Color(...P.eye), vertexColors: true, fog: true });
    return (this.mats[look] = { body, visor, eye });
  }
  // 立體裝備：同兵種共用一份幾何
  gear(look, name = look) {
    if (!GEARED.includes(name) || !this.rest) return null;
    return ((this.gears ||= {})[name] ||= buildGear(name, this.rest, this.body, LOOKS[look]));
  }
  // 中彈閃光用：同一套塗裝的亮版（貼圖共用、只多一個自發光色）；armor＝重裝兵裝甲擋下，偏冷白
  flashMat(look, armor = false) {
    const k = look + (armor ? ':armor' : ':hit'), F = (this.flashMats ||= {});
    if (F[k]) return F[k];
    const m = this.material(look).body.clone();
    m.onBeforeCompile = fabricSurface;
    // 換成純白貼圖而不是拿掉：著色器跟平常同一支，第一次打中人才不會停下來重編
    m.emissiveMap = this.white ||= Object.assign(new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1), { colorSpace: THREE.SRGBColorSpace, needsUpdate: true });
    m.emissive = armor ? new THREE.Color(0.5, 0.68, 1) : new THREE.Color(1, 0.4, 0.16); m.emissiveIntensity = armor ? 0.38 : 0.3;
    return (F[k] = m);
  }

  // 用 T 姿勢量測：手的指向／指節方向（算握槍手型）、手指彎曲軸、頭的前方、各段骨長、自然走跑速度
  _calibrate() {
    const m = SkeletonUtils.clone(this.gltf.scene);
    m.rotation.y = Math.PI;
    const g = new THREE.Group(); g.add(m);
    const B = boneMap(m);
    const mixer = new THREE.AnimationMixer(m);
    mixer.clipAction(this.clips.TPose).play(); mixer.update(0);
    g.updateMatrixWorld(true);
    this.rest = new Map(); m.traverse((o) => { if (o.isBone) this.rest.set(o.name, o.matrixWorld.clone()); });   // T 姿勢，套裝備用
    const wp = (b, v = new THREE.Vector3()) => b.getWorldPosition(v);
    const wq = (b, q = new THREE.Quaternion()) => b.getWorldQuaternion(q);
    const cal = { hand: {}, finger: {}, fingerRest: {} };
    for (const side of ['Left', 'Right']) {
      const hand = B[side + 'Hand'];
      const h = wp(hand), mid = wp(B[side + 'HandMiddle1']), idx = wp(B[side + 'HandIndex1']), pky = wp(B[side + 'HandPinky1']), th = wp(B[side + 'HandThumb2']);
      const D = mid.clone().sub(h).normalize();
      const S = pky.clone().sub(idx); S.addScaledVector(D, -S.dot(D)).normalize();
      // 掌心方向：拇指在掌心那一側
      const P = th.clone().sub(h); P.addScaledVector(D, -P.dot(D)); P.addScaledVector(S, -P.dot(S)).normalize();
      const Q = wq(hand);
      const basis = basisOf(D, S);
      cal.hand[side] = { Q, basis, D, S, P };
      // 手指彎曲：繞指節線轉，方向要讓指尖往掌心那側收
      const sign = Math.sign(_a.crossVectors(S, D).dot(P)) || 1;
      for (const f of ['Index', 'Middle', 'Ring', 'Pinky', 'Thumb']) {
        for (let k = 1; k <= 3; k++) {
          const fb = B[side + 'Hand' + f + k]; if (!fb) continue;
          let axis;
          if (f === 'Thumb') {
            const t0 = wp(B[side + 'Hand' + 'Thumb' + k]), t1 = wp(B[side + 'Hand' + 'Thumb' + (k + 1)]);
            const td = t1.sub(t0).normalize();
            axis = _b.crossVectors(td, P).normalize().clone();
          } else axis = S.clone().multiplyScalar(sign);
          const inv = wq(fb).invert();
          cal.finger[side + f + k] = axis.applyQuaternion(inv).normalize();
          cal.fingerRest[side + f + k] = fb.quaternion.clone();
        }
      }
    }
    const head = B.Head;
    cal.headFwd = new THREE.Vector3(0, 0, 1).applyQuaternion(wq(head).invert());
    cal.chestFwd = new THREE.Vector3(0, 0, 1).applyQuaternion(wq(B.Spine2).invert());
    cal.eye = wp(B.Head).add(new THREE.Vector3(0, 0.09, 0.11));
    cal.len = {
      armU: wp(B.RightArm).distanceTo(wp(B.RightForeArm)), armL: wp(B.RightForeArm).distanceTo(wp(B.RightHand)),
      legU: wp(B.RightUpLeg).distanceTo(wp(B.RightLeg)), legL: wp(B.RightLeg).distanceTo(wp(B.RightFoot)),
    };
    cal.sole = {}; cal.toes = {};
    for (const side of SIDES) {
      cal.sole[side] = wq(B[side+'Foot']);
      cal.toes[side] = B[side+'ToeBase'].quaternion.clone();
    }
    cal.footY = wp(B.LeftFoot).y;
    // 自然速度：支撐腳貼地時，腳相對身體往後滑的速度＝這個動作「應該」的前進速度
    cal.speed = {}; cal.strike = {};
    cal.duration = Object.fromEntries(Object.entries(this.clips).map(([name,clip])=>[name,clip.duration]));
    for (const name of DIRECTIONAL) cal.strike[name]=0;
    for (const name of ['Walk', 'Run', 'CrouchWalk']) {
      mixer.stopAllAction();
      const act = mixer.clipAction(this.clips[name]); act.reset().play();
      const dur = this.clips[name].duration, N = 48, pts = [];
      for (let i = 0; i <= N; i++) { act.time=i*dur/N; mixer.update(0); g.updateMatrixWorld(true); pts.push(wp(B.LeftFoot)); }
      const minY = Math.min(...pts.map((p) => p.y));
      let strike=0, best=-Infinity, sum=0, count=0;
      for (let i=0; i<N; i++) {
        const lead = pts[i].z - 2*Math.max(0,pts[i].y-minY-.07);
        if (lead > best) { best=lead; strike=i; }
        if (pts[i].y < minY+.035 && pts[i+1].y < minY+.035) {
          sum+=Math.abs(pts[i+1].z-pts[i].z); count++;
        }
      }
      cal.strike[name] = (strike/N + .5) % 1;
      cal.speed[name] = count ? sum/count*N/dur : (name === 'Run' ? 4 : 1.4);
    }
    // A flexed frame defines the hinge plane even on rigs with rolled local bone axes.
    mixer.stopAllAction();
    const walk = mixer.clipAction(this.clips.Walk); walk.reset().play();
    walk.time = this.clips.Walk.duration*.94; mixer.update(0); g.updateMatrixWorld(true);
    cal.legFrame = {};
    for (const side of SIDES) {
      const thigh=B[side+'UpLeg'], shin=B[side+'Leg'];
      const upper=wp(shin).sub(wp(thigh)).normalize(), lower=wp(B[side+'Foot']).sub(wp(shin)).normalize();
      const hinge=new THREE.Vector3().crossVectors(upper,lower).normalize();
      const restFrame = (bone, segment) => {
        const frame = new THREE.Quaternion().setFromRotationMatrix(basisOf(segment,hinge));
        return frame.invert().multiply(wq(bone));
      };
      cal.legFrame[side] = { thigh:restFrame(thigh,upper), shin:restFrame(shin,lower), shinAxis:B[side+'Foot'].position.clone().normalize() };
    }
    this.cal = cal;
  }
}

function boneMap(root) {
  const B = {};
  root.traverse((o) => { if (o.isBone || /^mixamorig/.test(o.name)) B[o.name.replace(/^mixamorig:?/, '')] = o; });
  return B;
}
// 正交基底：X＝d，Y＝s（對 d 正交化），Z＝X×Y
function basisOf(d, s, out = new THREE.Matrix4()) {
  const x = _c.copy(d).normalize();
  const y = _d.copy(s).addScaledVector(x, -s.dot(x)).normalize();
  const z = _e.crossVectors(x, y);
  return out.makeBasis(x, y, z);
}

// 把骨頭在世界空間轉 q（左乘）
function rotW(bone, q) {
  bone.parent.getWorldQuaternion(_q2);
  bone.getWorldQuaternion(_q3);
  _q3.premultiply(q);
  bone.quaternion.copy(_q2.invert().multiply(_q3));
  bone.updateMatrixWorld(true);
}
// 設定骨頭的世界旋轉
function setW(bone, qw) {
  bone.parent.getWorldQuaternion(_q2);
  bone.quaternion.copy(_q2.invert().multiply(qw));
  bone.updateMatrixWorld(true);
}
// 旋轉 bone，讓它現在的 child 位置轉向 target（只擺動、不扭）
function aimChild(bone, child, target, k = 1) {
  const p = bone.getWorldPosition(_a), c = child.getWorldPosition(_b);
  const v0 = c.sub(p).normalize(), v1 = _c.copy(target).sub(p).normalize();
  _q.setFromUnitVectors(v0, v1);
  if (k < 1) _q.slerp(_q3.identity(), 1 - k);
  rotW(bone, _q);
}
// 兩節 IK：upper→lower→end 伸到 target，pole＝手肘／膝蓋要朝的點
export function ik2(upper, lower, end, target, pole) {
  const a = upper.getWorldPosition(new THREE.Vector3());
  const lab = a.distanceTo(lower.getWorldPosition(_b)), lbc = _b.distanceTo(end.getWorldPosition(_c));
  const dir = _d.copy(target).sub(a);
  const d = clamp(dir.length(), 0.02, (lab + lbc) * 0.999);
  dir.normalize();
  const pv = _e.copy(pole).sub(a); pv.addScaledVector(dir, -pv.dot(dir));
  if (pv.lengthSq() < 1e-8) pv.set(0, -1, 0); pv.normalize();
  const x = (lab * lab - lbc * lbc + d * d) / (2 * d), h = Math.sqrt(Math.max(0, lab * lab - x * x));
  const elbow = a.clone().addScaledVector(dir, x).addScaledVector(pv, h);
  const tgt = a.clone().addScaledVector(dir, d);
  aimChild(upper, lower, elbow);
  aimChild(lower, end, tgt);
}

// ---------------------------------------------------------------- 士兵（敵人）
// 每幀：先設 this.move（世界速度）、this.aimYaw/aimPitch、this.mode，再呼叫 update(dt)
// 每個兵種的身體習慣：lean 前傾、bounce 起伏、stance 站姿加寬（公尺）、low 舉槍時壓低（公尺）、kick 後座力晃動
const STYLE = {
  trooper: { lean: 1, bounce: 1, stance: .05, low: .045, kick: 1 }, landing: { lean: 1, bounce: 1, stance: .05, low: .045, kick: 1 },
  officer: { lean: .72, bounce: .8, stance: .035, low: .02, kick: .8 }, heavy: { lean: .8, bounce: 1.7, stance: .085, low: .07, kick: 1.5 },
  sniper: { lean: 1.2, bounce: .8, stance: .06, low: .075, kick: 1.6 }, dog: { lean: 1.2, bounce: 1.1, stance: .06, low: .06, kick: .9 },
};
export class Soldier {
  constructor(kit, look = 'trooper', o = {}) {
    this.kit = kit; this.look = look; this.cal = kit.cal;
    this.root = new THREE.Group();
    const m = (this.model = SkeletonUtils.clone(kit.gltf.scene));
    m.rotation.y = Math.PI;   // 原模型面向 −Z
    this.root.add(m);
    const S = o.scale || 1;
    this.root.scale.setScalar(S);
    const mats = kit.material(look);
    this.meshes = [];
    m.traverse((x) => {
      if (!x.isSkinnedMesh) return;
      x.material = /visor/i.test(x.name) ? mats.visor : mats.body;
      x.castShadow = true; x.receiveShadow = true;
      x.frustumCulled = false;   // 骨架動畫會超出原本的包圍盒；由 AI 距離自己剔除
      this.meshes.push(x);
    });
    const outfit = o.gear === false ? null : kit.gear?.(look, o.gear), skin = this.meshes.find((x) => !/visor/i.test(x.name));
    if (outfit && skin) {
      const g = (this.gear = new THREE.SkinnedMesh(outfit, gearMaterial()));
      g.name = 'Gear'; g.position.copy(skin.position); g.quaternion.copy(skin.quaternion); g.scale.copy(skin.scale);
      g.castShadow = g.receiveShadow = true; g.frustumCulled = false; g.bind(skin.skeleton, skin.bindMatrix); skin.parent.add(g);
    }
    this.B = boneMap(m); this.style = STYLE[look] || STYLE.trooper;
    if (outfit?.userData.cloth && skin) this.cloth = new Cloth(this.gear, this.B.Spine2);
    // 面罩上的單眼（和獵犬機體同一套設計語言）
    const eye = (this.eye = new THREE.Mesh(EYE_GEO, mats.eye));
    eye.position.set(.04, 11.35, 16.02);   // 頭骨座標（公分）
    this.B.Head.add(eye);
    // 動作
    this.mixer = new THREE.AnimationMixer(m);
    this.act = {};
    for (const k of ['Idle', 'Walk', 'Run', 'CrouchIdle', 'CrouchWalk', ...DIRECTIONAL]) { const a = this.mixer.clipAction(kit.clips[k]); a.play(); a.setEffectiveWeight(0); this.act[k] = a; }
    this.act.Idle.setEffectiveWeight(1);
    this.hitAct = {};
    for (const name of ['HitChest', 'HitHead', 'Reload']) {
      const clip = kit.clips[name].clone();
      clip.tracks = clip.tracks.filter((t) => /Spine|Neck|Head/.test(t.name));
      THREE.AnimationUtils.makeClipAdditive(clip, 0, kit.clips[name]);
      this.hitAct[name] = this.mixer.clipAction(clip).setLoop(THREE.LoopOnce, 1);
      this.hitAct[name].clampWhenFinished = true;
    }
    this.world = o.world || null;
    this.contacts = createContactMesh(this.root, 2);
    this.contacts.visible = false;
    this.root.addEventListener('removed', () => {
      this.spent?.removeFromParent(); this.cloth?.dispose();
      this.contacts.geometry.dispose();
      this.contacts.dispose();
    });
    this.feet = Object.fromEntries(SIDES.map(side=>[side,{
      lock:new THREE.Vector3(), from:new THREE.Vector3(), target:new THREE.Vector3(), ankle:new THREE.Vector3(),
      normal:UP.clone(), tilt:new THREE.Quaternion(), rotation:new THREE.Quaternion(), ready:false, planted:true,
    }]));
    this.gait = { angle:0, travel:0, active:[], aim:0, settling:0, moving:false, mix:0, stride:1, support:.575 };
    this.turn = null; this.supportBias = 0;
    this.glanceK = this.restK = this.signalK = this.nodK = this.listenK = 0;
    this.grade = this.brakeK = this.injuryT = this.injuryK = this.vaultK = 0;
    this.startle = 0; this.spent = null; this.spentV = 0;
    this.traverse = null;
    this.hipOffset = new THREE.Vector3();
    this.hipDrop = 0; this.footBlend = 0; this.captureGait = 0;
    this.lastFootOrigin = new THREE.Vector3();
    this.clipHips = new THREE.Vector3();
    this.clipLegs = SIDES.flatMap(side=>['UpLeg','Leg','Foot','ToeBase'].map(joint=>[this.B[side+joint],new THREE.Quaternion()]));
    this.savedLegs = false;
    this.sway = 0; this.bounce = 0; this.bank = 0;
    this.upperPose = ['Spine','Spine1','Spine2','Head'].map(name => [this.B[name],this.B[name].quaternion.clone()]);
    if(!o.weapon && this.world)for(const bone of [this.B.LeftArm,this.B.LeftForeArm]){
      this.upperPose.push([bone,bone.quaternion.clone()]);
    }
    this.lastVX = 0; this.lastVZ = 0; this.inertiaX = 0; this.inertiaZ = 0;
    this.idleSeed = Math.random() * 7; this.phase = Math.random(); this.idleT = Math.random() * 2;
    // 狀態
    this.pos = this.root.position;
    this.vel = new THREE.Vector3();         // 實際位移速度（由 AI 算好給這裡）
    this.yaw = 0; this.bodyYaw = 0;         // 目標面向、腳的面向
    this.aimYaw = 0; this.aimPitch = 0;     // 上身瞄準
    this.mode = 'patrol';                   // patrol（低姿持槍）、aim（舉槍）、run（跑步持槍）
    this.aimW = 0; this.runW = 0; this.crouch = 0; this.crouchT = 0;
    this.hit = new THREE.Vector3(); this.hitV = new THREE.Vector3();  // 中彈晃動（彈簧）
    this.recoil = 0; this.reloadT = -1;
    this.dead = false; this.rag = null;
    this.weapon = o.weapon || null;         // 自己的座標：原點＝槍托，+Z＝槍口方向
    this.grip = o.grip || this.weapon?.userData.gripR || new THREE.Vector3(0, -0.07, 0.27);
    this.fore = o.fore || this.weapon?.userData.gripL || new THREE.Vector3(-0.005, -0.045, 0.56);
    this._wq = new THREE.Quaternion(); this._wp = new THREE.Vector3();
    this.lod = 0;
  }

  // 世界座標的槍口位置（AI 開槍用）
  muzzle(out = new THREE.Vector3()) {
    if (!this.weapon) return this.B.Head.getWorldPosition(out);
    return this.weapon.localToWorld(out.copy(this.weapon.userData.muzzle || _a.set(0, 0, 1.1)));
  }
  headPos(out = new THREE.Vector3()) { return this.B.Head.getWorldPosition(out).add(_a.set(0, 0.08 * this.root.scale.y, 0)); }
  chestPos(out = new THREE.Vector3()) { return this.B.Spine2.getWorldPosition(out); }

  // 中彈晃動：dir＝子彈方向（世界），k＝力道
  impact(dir, k = 1, head = false, leg = false) {
    this.injuryT = leg ? 2.4 : .85; this.buckle = Math.min(1, (this.buckle || 0) + (leg ? 1 : .55) * Math.min(1.2, k)); this.twistV = (this.twistV || 0) + (Math.cos(this.bodyYaw)*dir.x-Math.sin(this.bodyYaw)*dir.z) * 5.5 * k + (Math.random() - .5) * 4 * k;
    this.injurySide = Math.cos(this.bodyYaw)*dir.x-Math.sin(this.bodyYaw)*dir.z<0 ? 1 : -1;
    this.hitV.addScaledVector(dir, (head ? 6.5 : 4.8) * k);
    this.headSnap = head ? 1 : 0.35;
    for (const name of ['HitChest', 'HitHead']) this.hitAct[name].stop();
    this.hitAction = this.hitAct[head ? 'HitHead' : 'HitChest'];
    this.hitAction.reset().setEffectiveWeight(0).play(); this.hitT = 0;
  }

  // 子彈從旁邊擦過：縮頭、聳肩，不影響瞄準和移動
  flinch(dir) {
    if (this.dead || this.startle > .5) return;
    this.startle = 1; this.hitV.addScaledVector(dir, .7); this.headSnap = .6;
  }

  // 中彈閃一下：身體換成亮版材質 0.08 秒（面罩不換）
  flash(armor = false) {
    const m = this.kit.flashMat(this.look, armor), V = this.kit.material(this.look).visor;
    for (const x of this.meshes) if (x.material !== V) x.material = m;
    this.flashT = 0.08;
  }

  tryTraverse(dir,goal) {
    if(this.dead || this.traverse || this.reloadT>=0 || !this.world?.ceilAt || this.crouch>.45)return false;
    const d=_a.copy(dir).setY(0).normalize();
    if(d.x*Math.sin(this.bodyYaw)+d.z*Math.cos(this.bodyYaw)<.72)return false;
    // 平坦路段只做一次近鄰查詢；避免每次導航都掃描一整段步行軌跡。
    const p=this.pos,x=p.x+d.x*.66,z=p.z+d.z*.66;
    if(!this.world.near(x,z,.95,[]).some(b=>!b.noMove&&!b.noFloor&&!b.ramp &&
      b.y1>p.y+.48 && b.y1<=p.y+1.26 && b.y0<p.y+.45 &&
      b.x0<x+.67 && b.x1>x-.67 && b.z0<z+.67 && b.z1>z-.67))return false;
    const v=crossingPath(this.world,p,d,this.root.scale.x);
    if(!v || goal && Math.hypot(goal.x-p.x,goal.z-p.z)<Math.hypot(v.end.x-p.x,v.end.z-p.z)-.16)return false;
    if(v.climb && goal && this.world.floorAt(goal.x,goal.z,v.end.y+.36)<v.end.y-.4)return false;
    this.traverse=v;
    v.yaw=Math.atan2(d.x,d.z);v.duration*=1.24;
    this.vel.set(0,0,0);
    this.captureGait=0;
    return true;
  }
  stepTraverse(dt) {
    const v=this.traverse;
    if(!v)return false;
    const next=crossingFrame(v,dt),sc=this.root.scale.x;
    if(this.world.pushOut(next,.34*sc,next.y+.006,next.y+1.76*sc,0)){
      this.pos.copy(v.t<.5?v.start:v.end);
      this.world.pushOut(this.pos,.34*sc,this.pos.y,this.pos.y+1.76*sc,.45);
      v.t=1;
    }else this.pos.copy(next);
    this.mode='patrol';this.yaw=this.aimYaw=v.yaw;
    this.aimPitch=-.16*Math.sin(v.t*Math.PI);
    this.vaultK=Math.sin(v.t*Math.PI);
    this.crouchT=this.vaultK*.91;
    this.update(dt);
    if(v.t===1){
      this.traverse=null;this.crouchT=this.vaultK=0;this.brakeK=.75;
      this.feet.Left.ready=this.feet.Right.ready=false;
    }
    return true;
  }

  update(dt, far = false) {
    if (this.flashT > 0 && (this.flashT -= dt) <= 0) { const M = this.kit.material(this.look); for (const x of this.meshes) if (x.material !== M.visor) x.material = M.body; }
    if (this.rag) { this.rag.step(dt); return; }
    for (const [bone,q] of this.upperPose) bone.quaternion.copy(q);
    if (this.savedLegs) {
      // The mixer skips unchanged tracks, so undo last frame's IK before sampling this frame.
      this.B.Hips.position.copy(this.clipHips);
      for (const [bone,q] of this.clipLegs) bone.quaternion.copy(q);
      this.savedLegs=false;
    }
    if (this.death) {
      const d = this.death; d.t += dt;
      const w = clamp(d.t / 0.16, 0, 1);
      for (const [key, a] of Object.entries(this.act)) a.setEffectiveWeight(d.weights[key] * (1 - w));
      d.action.setEffectiveWeight(w); this.mixer.update(dt);
      // 從中彈當下的姿勢（雙手還握著槍）接過去，不會先跳回空手的站姿
      if (w < 1) { const k = w * w * (3 - 2 * w); for (const [b, q] of d.from) b.quaternion.slerp(_q.copy(q), 1 - k); this.B.Hips.position.lerp(d.hips, 1 - k); }
      this.root.updateMatrixWorld(true);
      if (this.weapon && d.grip) {
        this.weapon.position.copy(this.B.RightHand.localToWorld(d.grip.p.clone()));
        this.weapon.quaternion.copy(this.B.RightHand.getWorldQuaternion(_q)).multiply(d.grip.q);
      }
      if (d.t >= d.duration) {
        this.rag = new Ragdoll(this, d.dir, d.k, d.part, d.world);
        // 停掉動作時混合器會把骨頭還原成雙手平舉的原始姿勢，先記下來再放回去
        const pose = d.from.map(([b]) => [b, b.quaternion.clone()]), hips = this.B.Hips.position.clone();
        this.mixer.stopAllAction(); this.death = null;
        for (const [b, q] of pose) b.quaternion.copy(q); this.B.Hips.position.copy(hips); this.root.updateMatrixWorld(true);
        if (this.weapon) this.weapon.userData.drop = true;
      }
      return;
    }
    const cal = this.cal, sc = this.root.scale.x;
    const sp = Math.hypot(this.vel.x,this.vel.z)/sc;
    const dy=this.pos.y-this.lastFootOrigin.y;
    const slope=!far && sp>.16 && !this.traverse && Math.abs(dy)<.42*sc?clamp(dy/Math.max(.01,dt*sp*sc),-.59,.59):0;
    this.grade=damp(this.grade,slope,11,dt);
    const decel=Math.hypot(this.lastVX,this.lastVZ)-sp;
    this.brakeK=Math.max(this.brakeK*Math.exp(-dt*8),clamp((decel-4*dt)/Math.max(.01,18*dt),0,1));
    this.injuryT=Math.max(0,this.injuryT-dt);
    this.startle*=Math.exp(-dt*3.6);
    this.injuryK=damp(this.injuryK,Math.min(1,this.injuryT*.95),10,dt);
    const wRun = this._locomotion(dt,sp);
    const resting = !far && sp<.3 && !this.traverse && !this.turn && this.mode==='patrol' && this.reloadT<0;
    this.restK = damp(this.restK,resting ? this.rest||0 : 0,6,dt);
    this.nodK=damp(this.nodK,resting?this.nod||0:0,13,dt);
    this.listenK=damp(this.listenK,resting?this.listen||0:0,12,dt);
    this.glanceK = damp(this.glanceK,resting ? this.glance||0 : 0,9,dt);
    this.signalK = damp(this.signalK,resting ? this.signal||0 : 0,resting?12:20,dt);
    if (this.reloadT >= 0) { this.reloadT += dt; if (this.reloadT > 1.6) this.reloadT = -1; }
    if (this.hitAction) {
      this.hitT += dt; const duration = this.hitAction.getClip().duration;
      this.hitAction.time = Math.min(this.hitT, duration);
      this.hitAction.setEffectiveWeight(Math.sin(Math.PI * clamp(this.hitT / duration, 0, 1)) * 0.8);
      if (this.hitT >= duration) { this.hitAction.stop(); this.hitAction = null; }
    }
    const reload = this.hitAct.Reload;
    if (this.reloadT >= 0) {
      reload.play(); reload.time = this.reloadT / 1.6 * reload.getClip().duration;
      reload.setEffectiveWeight(Math.sin(Math.PI * clamp(this.reloadT / 1.6, 0, 1)) * 0.65);
    } else reload.stop();
    this.mixer.update(0);
    this.root.updateMatrixWorld(true);
    const B = this.B;
    for (const [bone,q] of this.upperPose) q.copy(bone.quaternion);
    this.footBlend=clamp(this.footBlend+(far?-1:1)*dt*7,0,1);
    if (this.footBlend>0) {
      this.clipHips.copy(B.Hips.position);
      for (const [bone,q] of this.clipLegs) q.copy(bone.quaternion);
      this.savedLegs=true;
      this._feet(dt,sp);
      const placement = this.footBlend*(1-this.captureGait);
      if (placement>0 && placement<1) {
        B.Hips.position.lerp(this.clipHips,1-placement);
        for (const [bone,q] of this.clipLegs) bone.quaternion.slerp(q,1-placement);
      }
    } else {
      this.captureGait = 0; this.hipOffset.set(0,0,0);
      this.feet.Left.ready = this.feet.Right.ready = false; this.hipDrop = 0;
      this.supportBias = 0;
    }
    this.contacts.visible = !far && !this.traverse && this.footBlend>0;
    if (this.contacts.visible) this._bootShadows();
    // Filter the change in world velocity. Turning the head alone carries no momentum.
    const vx = this.vel.x / sc, vz = this.vel.z / sc, decay = Math.exp(-7 * dt);
    this.inertiaX = clamp(this.inertiaX * decay + (vx - this.lastVX) * .078, -.36, .36);
    this.inertiaZ = clamp(this.inertiaZ * decay + (vz - this.lastVZ) * .078, -.36, .36);
    this.lastVX = vx; this.lastVZ = vz;
    // ---- 姿勢權重
    const wantAim = this.mode === 'aim' ? 1 : 0, wantRun = this.mode === 'run' || wRun > 0.5 ? 1 : 0;
    const wasAim = this.aimW; this.aimW = damp(this.aimW, wantAim, 7, dt);
    // 舉槍的那一下踏開一步站穩；轉身或移動就不補這一步
    this.stanceT = sp>.2 || this.turn ? 0 : wasAim<=.7 && this.aimW>.7 ? .8 : Math.max(0,(this.stanceT||0)-dt);
    this.runW = damp(this.runW, wantRun * (1 - wantAim), 6, dt);
    // Follow the actual support exchange when sidestepping. Let the shoulders lag the hips.
    const phase = 2*Math.PI*this.phase, Y = this.style;
    const moving = THREE.MathUtils.smoothstep(sp,.2,1.45);
    // 喘：跑過之後胸口起伏變大變快，慢慢緩下來
    this.pant = clamp((this.pant || 0) + dt * (sp > 3 ? .28 : -.10), 0, 1);
    this.breathT = (this.breathT || this.idleT) + dt * (1.5 + 3.4 * this.pant);
    const breath = Math.sin(this.breathT) * (.012 + .034 * this.pant) * (1 - .55 * this.aimW), still = 1 - moving;
    // 站著也會換重心、偶爾低頭調一下槍
    const calm = still * (1 - this.aimW) * (1 - this.crouch) * (this.traverse || this.turn ? 0 : 1);
    this.idleShift = damp(this.idleShift || 0, calm * clamp(1.5 * Math.sin(this.idleT * .47 + this.idleSeed) + .4 * Math.sin(this.idleT * 1.03), -1, 1), 2.4, dt);
    const beat = (this.idleT * .105 + this.idleSeed) % 1;
    this.fidget = damp(this.fidget || 0, calm * (beat > .84 ? 1 : 0) * (this.duty ? 0 : 1), 6, dt);
    this.buckle = (this.buckle || 0) * Math.exp(-dt * 5.5);
    this.twistV = ((this.twistV || 0) - (this.twist || 0) * 90 * dt) * Math.exp(-dt * 8); this.twist = clamp((this.twist || 0) + this.twistV * dt, -.7, .7);
    const carry = 1-this.aimW;
    const upperSwing = this.supportBias + (1-Math.abs(this.supportBias))*Math.sin(phase);
    this.sway = damp(this.sway, moving*upperSwing, 15, dt);
    this.bounce = damp(this.bounce, moving*Math.cos(2*phase-.6), 19, dt);
    this.bank = damp(this.bank, clamp(this.turnSp*.06,-.21,.21)*moving, 8, dt);
    // ---- 上身扭向瞄準方向（三節脊椎平分）＋俯仰
    const tw = clamp(wrap(this.aimYaw - this.bodyYaw), -1.10, 1.10) * (0.35 + 0.65 * (1 - this.runW));
    const pitch = clamp(this.aimPitch, -0.9, 0.9) * (0.4 + 0.6 * this.aimW);
    const brace = this.weapon ? .064 + (.115*this.aimW + .36*this.runW)*Y.lean : 0;
    const climb=this.grade*moving;
    const lean = Math.min(.54 + .3*this.vaultK, brace + (.022+.030*this.runW)*Y.bounce*this.bounce - this.recoil*.075*Y.kick + .28*climb + .42*this.vaultK + .17*this.injuryK + .20*this.startle + .24*this.buckle - breath*.6);
    this.leanNow = lean;
    const braceLeg=(this.injurySide||0)*this.injuryK*(.04+.05*Math.sin(phase));
    const roll = this.bank + braceLeg + this.restK*.042 + this.idleShift*.05 + this.sway*(.035-.025*this.aimW);
    const bodyRight = _b.set(-Math.cos(this.bodyYaw), 0, Math.sin(this.bodyYaw));
    const forward = _c.set(Math.sin(this.bodyYaw),0,Math.cos(this.bodyYaw));
    _q.setFromAxisAngle(bodyRight,-lean).multiply(_q2.setFromAxisAngle(forward,-roll));
    rotW(B.Spine, _q);
    for (const bn of ['Spine', 'Spine1', 'Spine2']) {
      _q.setFromAxisAngle(UP, (tw - this.sway*carry*(.09+.17*this.runW) - .27*this.aimW - .07*this.recoil*Y.kick + this.twist) / 3);
      rotW(B[bn], _q);
      const right = _b.set(-Math.cos(this.aimYaw), 0, Math.sin(this.aimYaw));
      _q.setFromAxisAngle(right, pitch / 3 * 0.8);
      rotW(B[bn], _q);
    }
    // ---- 中彈：彈簧（往子彈方向彎）
    this.hitV.addScaledVector(this.hit, -60 * dt);
    this.hitV.multiplyScalar(Math.exp(-9 * dt));
    this.hit.addScaledVector(this.hitV, dt);
    const hl = this.hit.length();
    if (hl > 1e-3) {
      const ax = _b.crossVectors(UP, this.hit).normalize();
      _q.setFromAxisAngle(ax, clamp(hl, 0, 0.85) * 1.15); rotW(B.Spine1, _q);
      _q.setFromAxisAngle(ax, clamp(hl, 0, 0.7) * 0.5 * (this.headSnap || 0.3)); rotW(B.Head, _q);
    }
    // 探頭：身體往側邊傾（lean －1 左、＋1 右）
    this.leanK = damp(this.leanK || 0, this.lean || 0, 6, dt);
    if (Math.abs(this.leanK) > 0.01) { _q.setFromAxisAngle(_d.set(Math.sin(this.bodyYaw), 0, Math.cos(this.bodyYaw)), this.leanK * 0.32); rotW(B.Spine1, _q); }
    const tilt = Math.hypot(this.inertiaX,this.inertiaZ);
    if (!far && tilt > .006) {
      _q.setFromAxisAngle(_a.set(this.inertiaZ,0,-this.inertiaX).normalize(), Math.min(.38 - .22*this.runW,tilt));
      rotW(B.Spine, _q);
    }
    // 遠處保留雙手握槍，省略腳掌接地與手指細節。
    if (this.weapon) this._placeWeapon(dt, far);
    else if(!far && this.traverse)this._braceHand();
    else if(!far && this.evacuee)this._freeArms();
    if (this.gear) this.gear.castShadow = !far;
    if (far) return;
    if (this.cloth) { const c = Math.cos(this.bodyYaw), n = Math.sin(this.bodyYaw); this.cloth.step(dt, vx * n + vz * c, vx * c - vz * n, this.turnSp || 0, lean); }
    // ---- 頭看向瞄準方向
    const gaze = this.bodyYaw + clamp(wrap(this.aimYaw-this.bodyYaw)+this.glanceK,-1.65,1.65);
    const eyes=this.aimPitch-this.nodK*.39-Math.abs(climb)*.32-this.fidget*.5+breath*.5;
    const ad = _d.set(Math.sin(gaze)*Math.cos(eyes),Math.sin(eyes),Math.cos(gaze)*Math.cos(eyes));
    const hf = _e.copy(cal.headFwd).applyQuaternion(B.Head.getWorldQuaternion(_q3)).normalize();
    _q.setFromUnitVectors(hf, ad); _q.slerp(_q2.identity(), .3 - .2*this.aimW - .16*this.runW);
    rotW(B.Head, _q);
    // 臉頰貼上槍托
    if (this.weapon && this.aimW > .01) { _q.setFromAxisAngle(ad, .19 * this.aimW); rotW(B.Head, _q); }
  }

  // 槍的位置：以胸口為基準，依姿勢（低姿／舉槍／跑步斜抱）混合
  _weaponFrame(outP, outQ) {
    const B = this.B, sc = this.root.scale.x;
    const chest = B.Spine2.getWorldPosition(_a);
    // During a turn the gaze leads, but both hands stay within reach of the chest.
    const bodyYaw = this.bodyYaw ?? this.aimYaw;
    // Let the stance turn underneath the hands instead of twisting the wrists through the chest.
    const turn = clamp(wrap(this.aimYaw-bodyYaw),-1.22,1.22);
    const yaw = bodyYaw + lerp(clamp(turn,-.86,.86), turn, this.aimW);
    const pitch = this.aimPitch * (0.4 + 0.6 * this.aimW);
    const sway = this.sway || 0, bounce = this.bounce || 0;
    const F = _b.set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch));
    if (this.cal && this.aimW < .99) {
      // The carried rifle follows the shoulders through the stride; aiming still uses the sight line.
      const chestForward = _e.copy(this.cal.chestFwd).applyQuaternion(B.Spine2.getWorldQuaternion(_q));
      F.lerp(chestForward,(1-this.aimW)*.55).normalize();
    }
    const R = _c.crossVectors(F, UP).normalize();
    const U = _d.crossVectors(R, F).normalize();
    const aw = this.aimW, rw = this.runW * (1 - aw), pw = 1 - aw - rw;
    // 舉槍：槍托頂右肩窩
    const aimP = _e.copy(chest).addScaledVector(R, 0.13 * sc).addScaledVector(U, 0.13 * sc).addScaledVector(F, -0.04 * sc);
    outP.copy(aimP).multiplyScalar(aw);
    // 低姿：槍托收近胸側，槍口朝下前方
    outP.addScaledVector(_e.copy(chest).addScaledVector(R, (.174+.023*sway)*sc).addScaledVector(U, (-.047+.013*bounce)*sc).addScaledVector(F, .047*sc), Math.max(0, pw));
    // 跑步：槍斜抱胸前
    outP.addScaledVector(_e.copy(chest).addScaledVector(R, (.196+.043*sway)*sc).addScaledVector(U, (-.063+.028*bounce)*sc).addScaledVector(F, (.119+.025*sway)*sc), rw);
    const recoil = this.recoil;
    outP.addScaledVector(F, -(.05 + .035 * (this.style?.kick ?? 1)) * recoil * sc);
    // 中彈時槍口掉下去；閒著時把槍提起來看一眼
    const drop = clamp((this.hit?.length() || 0) * .9 + (this.buckle || 0) * .5, 0, 1), peek = this.fidget || 0;
    outP.addScaledVector(U, (-.10 * drop + .05 * peek) * sc);
    _m.makeBasis(_a.copy(R).negate(), U, F);   // 槍的 +X 在左（和身體座標一致：右在 −X）
    outQ.setFromRotationMatrix(_m);
    // 巡邏和奔跑時槍口斜下，雙肘留在身側。
    if (pw > .001) {
      outQ.multiply(_q.setFromAxisAngle(UP, (.43+.06*sway)*pw));
      outQ.multiply(_q.setFromAxisAngle(RIGHT, (.46+.035*bounce)*pw));
    }
    if (drop > .01) outQ.multiply(_q.setFromAxisAngle(RIGHT, .42 * drop));
    if (peek > .01) outQ.multiply(_q.setFromAxisAngle(_a.set(0,0,1), .5 * peek)).multiply(_q.setFromAxisAngle(RIGHT, -.3 * peek));
    if (rw > .001) {
      outQ.multiply(_q.setFromAxisAngle(UP, (.84+.105*sway)*rw));
      outQ.multiply(_q.setFromAxisAngle(RIGHT, (.24+.075*bounce)*rw));
      outQ.multiply(_q.setFromAxisAngle(_a.set(0,0,1), (.15+.085*sway)*rw));
    }
    if (this.reloadT >= 0) {
      const u = clamp(this.reloadT / 1.6, 0, 1);
      const inspect = THREE.MathUtils.smoothstep(u, 0, .19) * (1 - THREE.MathUtils.smoothstep(u, .65, 1));
      outP.addScaledVector(U, -.13 * inspect * sc).addScaledVector(F, .05 * inspect * sc);   // 槍放低到胸前，看得到彈匣口
      outQ.multiply(_q.setFromAxisAngle(_a.set(0,0,1), -.44 * inspect));
      outQ.multiply(_q.setFromAxisAngle(_a.set(1,0,0), -.18 * inspect));
    }
    if (recoil > 0) { _q.setFromAxisAngle(_a.set(1, 0, 0), -(.10 + .06 * (this.style?.kick ?? 1)) * recoil); outQ.multiply(_q); }
  }

  // Sample travel and foot contacts from one distance-driven gait cycle.
  // The directional walk/run takes start on right contact, then left at half a cycle.
  _locomotion(dt, speed) {
    const g = this.gait, act = this.act, cal = this.cal, sc = this.root.scale.x;
    const moving = speed > (g.moving ? .16 : .31);
    const velocityYaw = Math.atan2(this.vel.x, this.vel.z);
    const off = wrap(velocityYaw - this.aimYaw);
    const reversing = moving && g.moving && Math.abs(wrap(velocityYaw - g.travel))>1.51;
    g.travel = velocityYaw;
    if (moving) {
      let travel = velocityYaw;
      if (this.mode === 'aim') {
        // Open the stance a little on a sidestep, without flipping the pelvis on diagonal retreats.
        const sideLead = THREE.MathUtils.smoothstep(Math.cos(off),-.36,-.08);
        const bias = Math.sin(off)*lerp(-.65,.75,sideLead)*THREE.MathUtils.smoothstep(speed,.36,1.58);
        travel = this.aimYaw + bias;
      } else if (Math.abs(off) > 2.02) travel = this.aimYaw;
      const delta = wrap(travel - this.bodyYaw);
      this.turnSp = clamp(delta * (1 - Math.exp(-dt * 11)) / Math.max(dt, .0001), -4.4, 4.4);
      const {Left:left,Right:right} = this.feet;
      if (left.ready && right.ready && left.planted && right.planted) {
        // A planted pair must open before the pelvis can follow a sharp cut.
        const next = this.bodyYaw + this.turnSp*dt;
        const dx = left.lock.x-right.lock.x, dz = left.lock.z-right.lock.z;
        const gap = dx*Math.cos(next)-dz*Math.sin(next);
        if (gap<.11*sc && gap<dx*Math.cos(this.bodyYaw)-dz*Math.sin(this.bodyYaw)) this.turnSp = 0;
      }
      this.bodyYaw += this.turnSp * dt;
      this.turn = null;
    } else {
      const delta = wrap(this.aimYaw - this.bodyYaw);
      if (!this.turn && Math.abs(delta) > .77) {
        // Commit both footsteps to one heading. Small changes of gaze stay in the spine.
        this.turn = { yaw: this.bodyYaw, delta, t: 0, duration: .37 + Math.abs(delta) * .136,
          lead: delta > 0 ? 'Left' : 'Right' };
      }
      const turn = this.turn;
      this.turnSp = 0;
      if (turn) {
        const goal = wrap(this.aimYaw-turn.yaw);
        if (turn.t < .48 && Math.sign(goal) === Math.sign(turn.delta) && Math.abs(goal) > Math.abs(turn.delta)) {
          turn.delta = goal;
          turn.duration = .37+Math.abs(goal)*.136;
        }
        turn.t = Math.min(1, turn.t + dt / turn.duration);
        const next = turn.yaw + turn.delta * THREE.MathUtils.smoothstep(turn.t, 0, 1);
        this.turnSp = (next - this.bodyYaw) / Math.max(.0001, dt);
        this.bodyYaw = next;
        if (turn.t >= 1) this.turn = null;
      }
    }
    this.root.rotation.y = this.bodyYaw;
    this.crouch = damp(this.crouch, this.crouchT, 8, dt);
    // Preserve heading during the stop blend so the last step can settle without swapping clips.
    if (moving) {
      const a = wrap(velocityYaw - this.bodyYaw);
      g.angle = g.moving && !reversing ? lerpAngle(g.angle, a, 1-Math.exp(-dt*19)) : a;
    }
    const forward = Math.cos(g.angle), lateral = Math.sin(g.angle);
    const side = Math.abs(lateral) / (Math.abs(forward) + Math.abs(lateral));
    const walkX = lateral >= 0 ? 'StrafeLeft' : 'StrafeRight', runX = lateral >= 0 ? 'RunLeft' : 'RunRight';
    const wRun = THREE.MathUtils.smoothstep(speed,cal.speed.Walk,cal.speed.Run);
    g.aim = damp(g.aim,this.mode==='aim' ? 1 : 0,15,dt);
    if (g.aim<.001) g.aim=0;
    if (g.aim>.999) g.aim=1;
    const jog = THREE.MathUtils.smoothstep(speed,.86,1.92);
    const strideZ = lerp(lerp(cal.speed.Walk*cal.duration.Walk,cal.speed.Run*cal.duration.Run,wRun),
      lerp(1.28,1.58,jog),g.aim);
    const back = Math.max(0,-forward);
    const across = Math.min(1, Math.abs(lateral) + back);
    // Shorten lateral travel to keep both boots on their own side of the pelvis.
    const retreat = clamp(.60 + speed * .21,.77,1.88);
    const sideStride = (.642 + .14*wRun) / Math.max(.20,Math.abs(lateral));
    let stride = Math.min(lerp(strideZ,retreat,across),sideStride);
    stride = lerp(stride, Math.min(stride,1.08),this.crouch);
    // 上下樓縮短步距，讓後腳在膝蓋被拉直前離開支撐面。
    const stairs=THREE.MathUtils.smoothstep(Math.abs(this.grade),.09,.33);
    stride=lerp(stride,Math.min(stride,.79+.16*speed),stairs);
    if (moving && (!g.moving || reversing)) {
      const {Left:left,Right:right} = this.feet;
      const leadLeft = Math.abs(lateral) > .43 ? lateral > 0 :
        (left.lock.x-right.lock.x)*this.vel.x+(left.lock.z-right.lock.z)*this.vel.z < 0;
      // On a reversal, release the foot trailing the new velocity before it can pull
      // the pelvis back towards a stance from the previous direction.
      const releaseLeft = Math.abs(lateral)>.43 && left.planted!==right.planted ? !left.planted : leadLeft;
      this.phase = releaseLeft ? .075 : .575;
      if (reversing || !left.planted || !right.planted) {
        const active = releaseLeft ? left : right, anchor = releaseLeft ? right : left;
        active.from.copy(active.lock); active.fromYaw=active.yaw;
        active.progress=0;
        // During the flight phase neither foot has landed. Discard the projected landing
        // in the previous direction instead of snapping the new support to that stale point.
        if (!anchor.planted) {
          anchor.planted = true;
          anchor.progress = 1;
          anchor.sampleIn = 0;
          if (Math.hypot(anchor.lock.x-this.pos.x,anchor.lock.z-this.pos.z)>.45*sc) anchor.ready=false;
        }
      }
    }
    if (moving) this.phase = (this.phase + dt*speed/stride) % 1;
    g.settling = moving || this.turn ? 0 : g.moving ? .42 : Math.max(0,g.settling-dt);
    g.moving = moving;
    g.support = lerp(.575-.067*stairs,.32,wRun*(1-this.crouch));
    g.mix = damp(g.mix, moving ? clamp(speed/.78,0,1) : 0, moving ? 21 : 14,dt);
    if (g.mix > .999) g.mix = 1;
    if (g.mix < .001) g.mix = 0;
    g.stride = stride;
    this.idleT += dt;
    const crouch = this.crouch*lerp(.78,.45,g.mix);
    const low = crouch*(1-across);
    const travel = g.mix*(1-low);
    act.Idle.time = this.idleT % cal.duration.Idle;
    act.CrouchIdle.time = this.idleT % cal.duration.CrouchIdle;
    act.Idle.setEffectiveWeight((1-g.mix)*(1-crouch));
    act.CrouchIdle.setEffectiveWeight((1-g.mix)*crouch);
    for (const name of g.active) act[name].setEffectiveWeight(0);
    g.active.length = 0;
    if (travel > 0) {
      const depth = travel*(1-side);
      if (forward >= 0) {
        this._clip('Walk',depth*(1-g.aim)*(1-wRun));
        this._clip('Run',depth*(1-g.aim)*wRun);
        this._clip('WalkForward',depth*g.aim*(1-jog));
        this._clip('RunForward',depth*g.aim*jog);
      } else {
        this._clip('WalkBack',depth*(1-jog));
        this._clip('RunBack',depth*jog);
      }
      this._clip(walkX,travel*side*(1-jog));
      this._clip(runX,travel*side*jog);
      this._clip('CrouchWalk',g.mix*low);
    }
    return wRun;
  }

  _clip(name,weight) {
    if (weight < 1e-6) return;
    const a = this.act[name];
    a.time = ((this.phase+this.cal.strike[name])%1)*this.cal.duration[name];
    a.setEffectiveWeight(weight);
    this.gait.active.push(name);
  }

  // Skinning moves the boots independently of the root. Reuse the terrain samples from _feet.
  _bootShadows() {
    const mesh = this.contacts, opacity = mesh.geometry.attributes.contactOpacity, sc = this.root.scale.x;
    const inverse = _m2.copy(this.root.matrixWorld).invert();
    for (const [i,side] of SIDES.entries()) {
      const foot = this.B[side+'Foot'], state = this.feet[side];
      const rotation = foot.getWorldQuaternion(_q).multiply(_q2.copy(this.cal.sole[side]).invert());
      const forward = _b.set(0,0,1).applyQuaternion(rotation);
      const center = _a.set(0,-this.cal.footY,.066).applyQuaternion(rotation).multiplyScalar(sc);
      center.add(foot.getWorldPosition(_c));
      const gap = Math.max(0,(center.y-state.ground)/sc);
      opacity.setX(i,.64*(1-THREE.MathUtils.smoothstep(gap,0,.19)));
      // The ground-level paving in the market sits 2–3 cm above the collision plane.
      center.y = state.ground + (state.ground===0 ? .033 : .006);
      rotation.setFromAxisAngle(UP,Math.atan2(forward.x,forward.z)).premultiply(state.tilt);
      const size = sc*(1+gap);
      mesh.setMatrixAt(i,_m.compose(center,rotation,_d.set(.265*size,1,.465*size)).premultiply(inverse));
    }
    opacity.needsUpdate = true;
    mesh.instanceMatrix.needsUpdate = true;
  }

  // Plan both contacts before bending either knee so a planted sole can lower the shared pelvis.
  _feet(dt, speed) {
    const B = this.B, sc = this.root.scale.x, yaw = this.bodyYaw;
    const {moving, support, stride} = this.gait;
    const cos = Math.cos(yaw), sin = Math.sin(yaw);
    const lateral = moving ? (this.vel.x*cos-this.vel.z*sin)/(speed*sc) : 0;
    const forward = moving ? (this.vel.x*sin+this.vel.z*cos)/(speed*sc) : 0;
    const across = Math.abs(lateral);
    const run = THREE.MathUtils.smoothstep(speed,this.cal.speed.Walk,this.cal.speed.Run)*(1-this.crouch);
    const width = lerp(.106+.038*this.crouch,.225,THREE.MathUtils.smoothstep(across,.13,.76));
    const reach = (this.cal.len.legU+this.cal.len.legL)*sc*.997;
    const forwardCapture = THREE.MathUtils.smoothstep(forward,.82,.995)*(1-this.crouch);
    const braced = moving && this.mode==='aim' && forward<.8;
    let lower = 0;
    if (this.lastFootOrigin.distanceToSquared(this.pos)>4*sc*sc) {
      this.feet.Left.ready = this.feet.Right.ready = false;
      this.hipDrop = 0;
      this.hipOffset.set(0,0,0);
    }
    this.lastFootOrigin.copy(this.pos);
    // Use the same phase edge for lift-off, swing and contact. A hold cannot drift from the source pose.
    for (const side of SIDES) {
      const f = this.feet[side], left = side==='Left', sign = left ? 1 : -1;
      const other = this.feet[left ? 'Right' : 'Left'];
      const phase = (this.phase+(left ? .5 : 0))%1;
      const turn = this.turn;
      const lead = turn?.lead===side;
      const turnPhase = turn ? (turn.t-(lead ? 0 : .50))/.48 : -1;
      const pivot = turnPhase>=0 && turnPhase<1;
      const opening = turn && lead ? THREE.MathUtils.smoothstep(Math.abs(turn.delta),1.57,3.14) : 0;
      const placementYaw = turn ? turn.yaw+turn.delta*(lead ? .806-.139*opening : 1) : yaw;
      const stance = moving ? width : (turn ? .168+.137*opening : .147+this.style.stance*this.aimW)+.025*this.crouch;
      const x = stance*sign, z = turn ? sign*.07*this.aimW : -.029+sign*(moving ? .016 : .052+.075*this.aimW);
      const px = Math.cos(placementYaw), pz = Math.sin(placementYaw);
      footGoal.set(this.pos.x+(x*px+z*pz)*sc,0,this.pos.z+(z*px-x*pz)*sc);
      if (!f.ready) {
        f.lock.copy(footGoal); f.yaw=yaw; f.progress=1; f.planted=true;
        f.ground=this.pos.y; f.sampleIn=0; f.normal.copy(UP); f.ready=true;
      }
      const settle = !moving && !turn && other.planted &&
        (Math.hypot(footGoal.x-f.lock.x,footGoal.z-f.lock.z)>(this.gait.settling ? .156 : this.stanceT>0 ? .07 : .32+.06*this.aimW)*sc || Math.abs(wrap(yaw-f.yaw))>.82);
      const swing = moving ? phase>=support || (!f.planted && phase>.25) : pivot || settle;
      if (swing && f.planted) {
        f.from.copy(f.lock); f.fromYaw=f.yaw; f.progress=0; f.planted=false;
        f.target.copy(footGoal); f.targetYaw=placementYaw;
      }
      let lift=0, pitch=0, recover=0;
      if (!f.planted) {
        const t = moving ? (swing ? Math.max(0,(phase-support)/(1-support)) : 1) :
          pivot ? turnPhase : Math.min(1,f.progress+dt/.165);
        const blend = t*t*(3-2*t), arc = Math.sin(Math.PI*t);
        if (t<.85 || f.progress===0) {
          const leadTime = moving ? Math.min(.94,(1-phase+support*.5)*stride)/speed : 0;
          footGoal.x+=this.vel.x*leadTime; footGoal.z+=this.vel.z*leadTime;
          // Keep the trailing heel outside the supporting ankle while crossing a lane.
          if (moving && other.ready && other.planted) {
            const gap = sign*((footGoal.x-other.lock.x)*cos-(footGoal.z-other.lock.z)*sin);
            const shift = sign*clamp(clamp(gap,.105*sc,(.785+.10*run)*sc)-gap,-.16*sc,.16*sc);
            footGoal.x+=cos*shift; footGoal.z-=sin*shift;
          }
          f.target.lerp(footGoal, f.progress===0 ? 1 : 1-Math.exp(-dt*29));
          f.targetYaw = placementYaw+(turn ? .16*opening*turn.delta : 0);
        }
        f.progress = t;
        f.lock.lerpVectors(f.from,f.target,blend);
        if (moving && other.planted) {
          const gap = sign*((f.lock.x-other.lock.x)*cos-(f.lock.z-other.lock.z)*sin);
          const shift = sign*Math.max(0,.11*sc-gap);
          f.lock.x += cos*shift; f.lock.z -= sin*shift;
        }
        f.yaw = lerpAngle(f.fromYaw,f.targetYaw,blend);
        if (moving) {
          recover = arc*arc;
          const foot = B[side+'Foot'];
          const rawHeight = (foot.getWorldPosition(footGoal).y-this.pos.y)/sc - this.cal.footY;
          const cap = .185+.28*run;
          lift = (lerp(.078+.13*run-.022*this.crouch,clamp(rawHeight,.055,cap),.80)+.22*Math.abs(this.grade))*recover;
          pitch = forward*(1-.65*this.crouch)*(.29*Math.sin(2*Math.PI*t))*arc;
        } else {
          lift = (pivot ? .087 : .053)*arc*arc;
          if (pivot) {
            f.lock.x+=sign*cos*.058*arc*sc;
            f.lock.z-=sign*sin*.058*arc*sc;
          }
        }
        if (t===1) { f.planted=true; f.sampleIn=0; }
      } else if (moving) {
        const stancePhase=phase/support;
        const heel=1-THREE.MathUtils.smoothstep(stancePhase,0,.18);
        const toe=THREE.MathUtils.smoothstep(stancePhase,.66,1);
        pitch=forward*(1-.65*this.crouch)*(braced ? .06 : 1)*(.20*toe-.08*heel);
      }
      f.sampleIn -= dt;
      if (f.sampleIn<=0) {
        const ref = this.pos.y+.48*sc, world = this.world;
        f.ground = world ? world.floorAt(f.lock.x,f.lock.z,ref) : this.pos.y;
        // 懸空平台邊緣不把支撐腳拉向遠低於膝蓋的下一層。
        if(Math.abs(f.ground-this.pos.y)>.67*sc)f.ground=this.pos.y;
        if (world) {
          const d=.10*sc;
          const dx=(world.floorAt(f.lock.x+d,f.lock.z,ref)-f.ground)/d;
          const dz=(world.floorAt(f.lock.x,f.lock.z+d,ref)-f.ground)/d;
          f.normal.set(-clamp(dx,-.6,.6),1,-clamp(dz,-.6,.6)).normalize();
        }
        f.sampleIn = f.planted ? .12 : .065;
      }
      f.tilt.setFromUnitVectors(UP,f.normal);
      if (turn && f.planted) {
        const twist = wrap(yaw-f.yaw);
        f.yaw += (twist-clamp(twist,-.69,.69))*(1-Math.exp(-dt*15));
      }
      f.rotation.setFromAxisAngle(UP,f.yaw+sign*.083).premultiply(f.tilt);
      const sole = pitch>0 ? .21 : -.085;
      f.ankle.set(0,this.cal.footY,-sole).applyAxisAngle(RIGHT,pitch);
      f.ankle.z+=sole; f.ankle.y+=lift;
      f.ankle.multiplyScalar(sc).applyQuaternion(f.rotation);
      f.rotation.multiply(_q.setFromAxisAngle(RIGHT,pitch)).multiply(this.cal.sole[side]);
      f.ankle.x+=f.lock.x; f.ankle.z+=f.lock.z; f.ankle.y+=f.ground;
      if (recover>0) {
        // Follow the recorded recovery arc. Constrain only the approach to the next support.
        const foot = B[side+'Foot'];
        const raw = foot.getWorldPosition(footGoal);
        const rawWeight = lerp(.56,1,forwardCapture)*recover;
        const dx=(raw.x-f.ankle.x)*cos-(raw.z-f.ankle.z)*sin;
        const dz=(raw.x-f.ankle.x)*sin+(raw.z-f.ankle.z)*cos;
        const lateralCorrection = clamp(dx,-.075*sc,.075*sc)*rawWeight;
        const forwardCorrection = clamp(dz,-.21*sc,.21*sc)*rawWeight;
        f.ankle.x+=cos*lateralCorrection+sin*forwardCorrection;
        f.ankle.z+=cos*forwardCorrection-sin*lateralCorrection;
        const height=Math.max(raw.y,f.ground+(this.cal.footY+Math.abs(this.grade)*.19*recover)*sc);
        f.ankle.y=lerp(f.ankle.y,height,rawWeight);
        f.rotation.slerp(foot.getWorldQuaternion(capturedRotation),recover);
      }
      if(this.traverse){
        // 一腳先上、一腳後收，支撐腳在落地前打開，不讓腳踝被地面 IK 拉回牆後。
        const t=this.traverse.t,w=this.vaultK,lead=left?1:-1;
        const lift=.31*Math.sin(Math.PI*clamp((t-(left?.03:.18))/.78,0,1))**2;
        const forward=lead*.24*w+.05;
        f.ankle.set(this.pos.x+(sign*cos*.143+sin*forward)*sc,this.pos.y+(this.cal.footY+lift)*sc,
          this.pos.z+(-sign*sin*.143+cos*forward)*sc);
        f.rotation.setFromAxisAngle(UP,yaw).multiply(_q.setFromAxisAngle(RIGHT,(left?-.12:.35)*w)).multiply(this.cal.sole[side]);
      }
    }

    // Preserve the captured hip, knee and ankle timing on level forward travel.
    // Use both sole samples so a curb under either boot restores terrain placement.
    const {Left:left, Right:right} = this.feet;
    const uneven = Math.max(Math.abs(left.ground-this.pos.y),Math.abs(right.ground-this.pos.y))/sc;
    const level = THREE.MathUtils.smoothstep(Math.min(left.normal.y,right.normal.y),.9996,.99996)
      * (1-THREE.MathUtils.smoothstep(uneven,.015,.09));
    const locomotion = THREE.MathUtils.smoothstep(forward,.82,.99)
      * THREE.MathUtils.smoothstep(speed,.32,1.1)*(1-this.crouch);
    // 疏散者需在狹窄室內跟隨拐彎，腳掌只在離地時跟隨動捕，接地全程鎖定。
    this.captureGait = this.evacuee?0:damp(this.captureGait,locomotion*level,12,dt);
    // Keep contact samples warm, but skip both leg solves on a settled, level stride.
    if (this.captureGait>.999 && locomotion*level>.999) {
      this.captureGait = 1;
      // On level ground the capture drives the boots. Keep contact anchors on those actual
      // boots so braking does not pull the next step toward a stale running projection.
      for (const side of SIDES) {
        const f = this.feet[side];
        B[side+'Foot'].getWorldPosition(f.ankle);
        f.lock.copy(f.ankle); f.lock.y = 0;
        f.yaw = yaw;
        if (!f.planted) { f.from.copy(f.lock); f.fromYaw=yaw; f.target.copy(f.lock); }
      }
      this.hipDrop = 0;
      this.supportBias = 0; this.hipOffset.set(0,0,0);
      return;
    }
    // Balance over the feet before calculating leg reach, especially just after a direction change.
    const feet = this.feet, hips = B.Hips;
    const weight = (feet.Right.planted ? 0 : Math.sin(feet.Right.progress*Math.PI))
                 - (feet.Left.planted ? 0 : Math.sin(feet.Left.progress*Math.PI));
    const exchange = braced ? -Math.sin(Math.PI*2*(this.phase+.068)) : weight;
    this.supportBias = damp(this.supportBias,exchange,34,dt);
    const shift = (this.restK*.034 + (this.idleShift||0)*.034 + this.supportBias*(braced ? .037 : this.turn ? .081 : .040))*sc;
    const center = footGoal.addVectors(feet.Left.ankle,feet.Right.ankle).multiplyScalar(.5).sub(this.pos);
    const balance = braced ? .52 : .42, limit = .095*sc;
    center.set(clamp(center.x*balance,-limit,limit)+cos*shift,0,clamp(center.z*balance,-limit,limit)-sin*shift);
    this.hipOffset.lerp(center.multiplyScalar(1-forwardCapture),1-Math.exp(-(braced ? 32 : 18)*dt));
    const shiftX = this.hipOffset.x, shiftZ = this.hipOffset.z;
    for (const side of SIDES) {
      const hip = B[side+'UpLeg'].getWorldPosition(footGoal), ankle = feet[side].ankle;
      const dx = hip.x+shiftX-ankle.x, dz = hip.z+shiftZ-ankle.z;
      const verticalReach = Math.sqrt(Math.max(reach*reach*.25, reach*reach-dx*dx-dz*dz));
      lower = Math.max(lower, hip.y-ankle.y-verticalReach);
    }
    // Absorb contact through the knees. A sidestep keeps the pelvis low enough that the
    // supporting leg need not straighten fully, including crouched diagonal travel.
    const hipsY = hips.getWorldPosition(footGoal).y-this.pos.y;
    const height = lerp(.962,.79,this.crouch)*sc;
    const absorb = (1-forwardCapture)*this.gait.mix*.72;
    lower = Math.max(lower,absorb*(hipsY-height));
    this.hipDrop = Math.max(lower, damp(this.hipDrop,lower,12,dt));
    const pivotDrop = this.turn ? .035*sc*Math.sin(this.turn.t*Math.PI) : 0;
    footGoal.y -= Math.min(.34*sc, this.hipDrop)+pivotDrop+sc*(.075*this.brakeK+.045*this.injuryK+.10*(this.buckle||0)+this.style.low*this.aimW*(1-this.crouch)*(1-.6*this.gait.mix));
    footGoal.x += shiftX; footGoal.z += shiftZ;
    hips.position.copy(hips.parent.worldToLocal(footGoal)); hips.updateWorldMatrix(false, true);
    for (const side of SIDES) {
      const footState = this.feet[side], foot = B[side+'Foot'], knee = B[side+'Leg'];
      const thigh = B[side+'UpLeg'], hip = thigh.getWorldPosition(footGoal);
      const axis = shinDir.subVectors(footState.ankle,hip);
      const upper = this.cal.len.legU*sc, lower = this.cal.len.legL*sc;
      const distance = clamp(axis.length(),Math.abs(upper-lower)+.0001,(upper+lower)*.999);
      axis.normalize();
      const heading = lerpAngle(yaw,footState.yaw,.55) + (side==='Left' ? .09 : -.09);
      kneePole.set(Math.sin(heading),0,Math.cos(heading));
      if (moving) {
        // Keep the captured knee direction, with a stable fallback as the leg straightens.
        const rawAxis = foot.getWorldPosition(_a).sub(hip).normalize();
        const rawKnee = knee.getWorldPosition(_b).sub(hip);
        rawKnee.addScaledVector(rawAxis,-rawKnee.dot(rawAxis));
        const bend = THREE.MathUtils.smoothstep(rawKnee.length(),.032,.095);
        if (bend && rawKnee.dot(kneePole)>0) kneePole.lerp(rawKnee.normalize(),bend*.84);
      }
      kneePole.addScaledVector(axis,-kneePole.dot(axis)).normalize();
      const along = (upper*upper-lower*lower+distance*distance)/(2*distance);
      thighDir.copy(axis).multiplyScalar(along).addScaledVector(kneePole,Math.sqrt(Math.max(0,upper*upper-along*along)));
      shinDir.multiplyScalar(distance).sub(thighDir).normalize();
      thighDir.normalize(); kneeAxis.crossVectors(thighDir,shinDir).normalize();
      // The thigh carries the hinge plane; the shin can flex without twisting the kneecap sideways.
      const frame = this.cal.legFrame[side];
      capturedRotation.copy(knee.quaternion);
      setW(thigh,footRotation.setFromRotationMatrix(basisOf(thighDir,kneeAxis,_m)).multiply(frame.thigh));
      setW(knee,footRotation.setFromRotationMatrix(basisOf(shinDir,kneeAxis,_m)).multiply(frame.shin));
      // Retain a little of the captured axial rotation as the lower leg folds.
      const delta = _q.copy(knee.quaternion).invert().multiply(capturedRotation);
      const twist = 2*Math.atan2(delta.x*frame.shinAxis.x+delta.y*frame.shinAxis.y+delta.z*frame.shinAxis.z,delta.w);
      knee.quaternion.multiply(_q.setFromAxisAngle(frame.shinAxis,.10*Math.tanh(3*wrap(twist))));
      setW(foot,footState.rotation);
      const touch = footState.planted ? 1 : 1-Math.sin(Math.PI*footState.progress);
      B[side+'ToeBase'].quaternion.slerp(this.cal.toes[side],touch);
    }
  }

  // 沿用動捕的擺臂時序與彎肘角度，僅限縮超出身形的外張和侵入雨衣的軌跡。
  // 胸骨的局部空間會隨轉身、坡度和蹲姿變化，不需要為每種姿勢重算世界軸。
  _freeArms(){
    const B=this.B,chest=B.Spine2;
    for(const side of SIDES) {
      const sign=side==='Left'?1:-1;
      const arm=B[side+'Arm'],elbow=B[side+'ForeArm'],hand=B[side+'Hand'];
      const e=chest.worldToLocal(elbow.getWorldPosition(rightPole));
      const reach=clamp(Math.abs(e.z)*.045,0,1);
      e.x=sign*clamp(e.x*sign,26.4-reach*2,28.5+reach);
      aimChild(arm,elbow,chest.localToWorld(e));
      const w=chest.worldToLocal(hand.getWorldPosition(leftPole));
      const front=THREE.MathUtils.smoothstep(w.z,17,34);
      const outer=lerp(29,24,front);
      w.x=sign*clamp(w.x*sign,26.8-8*front,outer);
      aimChild(elbow,hand,chest.localToWorld(w));
    }
  }

  _braceHand(){
    const v=this.traverse,B=this.B,sc=this.root.scale.x;
    const w=THREE.MathUtils.smoothstep(v.t,0,.18)*(1-THREE.MathUtils.smoothstep(v.t,.38,.62));
    const dx=Math.sin(v.yaw),dz=Math.cos(v.yaw);
    gripLeft.set(v.start.x+dx*(v.first+.18)+dz*.22*sc,v.top-.055,v.start.z+dz*(v.first+.18)-dx*.22*sc);
    leftPole.copy(gripLeft);leftPole.x+=dz*.5-dx*.3;leftPole.z-=dx*.5+dz*.3;
    gripLeft.lerp(B.LeftHand.getWorldPosition(_a),1-w);
    ik2(B.LeftArm,B.LeftForeArm,B.LeftHand,gripLeft,leftPole);
  }

  _placeWeapon(dt, far = false) {
    const B = this.B, w = this.weapon, sc = this.root.scale.x;
    this.recoil = Math.max(0, this.recoil - dt * 6);
    this._weaponFrame(this._wp, this._wq);
    w.position.copy(this._wp); w.quaternion.copy(this._wq); w.scale.setScalar(sc);
    if (this.shield) this._placeShield(w, sc);
    w.updateMatrixWorld(true);
    // 右手握把、左手護木（換彈時左手去彈匣）
    w.localToWorld(gripRight.copy(this.grip));
    let fore = this.fore;
    let leftCurl = .78, belt = 0;
    if (this.reloadT >= 0) {
      const t = this.reloadT;
      // 左手：握住空匣 → 往下抽掉 → 腰側拿新匣 → 插回去 → 回護木
      const to = THREE.MathUtils.smoothstep(t,0,.24), back = THREE.MathUtils.smoothstep(t,1.22,1.48);
      const pull = THREE.MathUtils.smoothstep(t,.26,.42)*(1-THREE.MathUtils.smoothstep(t,.98,1.16));
      belt = THREE.MathUtils.smoothstep(t,.40,.70)*(1-THREE.MathUtils.smoothstep(t,.78,1.04));
      leftCurl -= .42 * (Math.sin(Math.PI * to) + Math.sin(Math.PI * back)) + .3 * belt;
      fore = _e.copy(this.fore).lerp(MAG_HOLD, to * (1 - back)); fore.y -= .13 * pull;
    }
    w.localToWorld(gripLeft.copy(fore));
    if (belt > 0) {
      B.Hips.getWorldPosition(_a); const s = Math.sin(this.bodyYaw), c = Math.cos(this.bodyYaw);
      _a.x += (c * .21 + s * .13) * sc; _a.z += (c * .13 - s * .21) * sc; _a.y += .07 * sc;
      gripLeft.lerp(_a, belt);
    }
    if (this.shield) this.shield.root.localToWorld(gripLeft.fromArray(this.shield.grip));
    // Translate the whole rifle towards the shoulders if either wrist would have to detach.
    B.RightArm.getWorldPosition(rightPole).sub(gripRight);
    B.LeftArm.getWorldPosition(leftPole).sub(gripLeft);
    const reach = (this.cal.len.armU + this.cal.len.armL) * sc * .96;
    const worstSq = Math.max(rightPole.lengthSq(),leftPole.lengthSq());
    if (worstSq > reach * reach && !this.shield) {
      const distance = Math.sqrt(worstSq), centered = .5 * rightPole.distanceTo(leftPole);
      const fraction = centered >= reach ? 1 : (distance - reach) / (distance - centered);
      gripCorrection.addVectors(rightPole,leftPole).multiplyScalar(.5 * fraction);
      w.position.add(gripCorrection); w.updateMatrixWorld(true);
      gripRight.add(gripCorrection); gripLeft.add(gripCorrection);
    }
    gunRight.set(-1, 0, 0).applyQuaternion(this._wq);
    const recover = this.sway*(1-this.aimW);
    rightPole.copy(gripRight).addScaledVector(DOWN,sc).addScaledVector(gunRight, (.32 + .245*this.aimW + .14*recover) * sc);
    leftPole.copy(gripLeft).addScaledVector(DOWN,sc).addScaledVector(gunRight, -(.22 + .16*this.aimW - .09*recover) * sc);
    ik2(B.RightArm, B.RightForeArm, B.RightHand, gripRight, rightPole);
    if (this.signalK>.002) {
      // 交班時向同伴抬手示意，肩、手肘和指尖一起放鬆。
      const k=this.signalK;
      B.LeftArm.getWorldPosition(_a).addScaledVector(gunRight,-.19*sc);
      _a.x+=Math.sin(this.bodyYaw)*sc*.31;_a.z+=Math.cos(this.bodyYaw)*sc*.31;
      _a.y+=.08*sc;
      gripLeft.lerp(_a,k);
      leftPole.addScaledVector(gunRight,-.21*sc*k);
      leftCurl*=1-.87*k;
    }
    if(this.listenK>.002){
      const k=this.listenK;
      B.Head.getWorldPosition(_a).addScaledVector(gunRight,-.182*sc);
      _a.y+=.076*sc;
      gripLeft.lerp(_a,k);leftPole.addScaledVector(gunRight,-.27*sc*k);
      leftCurl*=1-.78*k;
    }
    ik2(B.LeftArm, B.LeftForeArm, B.LeftHand, gripLeft, leftPole);
    this._magazine(dt, far);
    if(this.traverse){this._braceHand();leftCurl*=1-this.vaultK;}
    // 手型：握把（右）／托護木（左）
    gunForward.set(0, 0, 1).applyQuaternion(this._wq); gunUp.set(0, 1, 0).applyQuaternion(this._wq);
    const triggerCurl = clamp(.12+.25*this.aimW+.55*this.recoil,0,1);
    const tension = this.aimW*.06+this.recoil*.08;
    leftCurl += tension - .045*this.runW*(1+this.sway);
    this._hand('Right', rightPole.copy(gunForward).addScaledVector(gunUp,-.45), leftPole.copy(gunUp).negate().addScaledVector(gunForward,.35), .74+tension, !far, triggerCurl);
    rightPole.copy(gunRight).addScaledVector(gunForward,.45).addScaledVector(gunUp,.2);
    leftPole.copy(gunForward).negate();
    if(this.listenK>.002){
      rightPole.lerp(UP,this.listenK);leftPole.lerp(gunRight,this.listenK);
    }
    if(this.shield){rightPole.copy(gunRight).addScaledVector(gunForward,.5);leftPole.copy(DOWN);leftCurl=.92;}
    this._hand('Left',rightPole,leftPole,leftCurl,!far);
  }
  // 左手的盾立在身前偏左，槍從盾的右緣伸出去
  _placeShield(w, sc) {
    const r = this.shield.root, yaw = this.aimYaw, s = Math.sin(yaw), c = Math.cos(yaw), low = this.crouch || 0, aw = this.aimW;
    const f = (.47 + .03 * aw - .03 * this.recoil) * sc, l = (.15 - .02 * aw) * sc;
    r.position.set(this.pos.x + s * f + c * l, this.pos.y + (1.0 + .05 * aw - .3 * low + .012 * (this.bounce || 0)) * sc, this.pos.z + c * f - s * l);
    r.rotation.set(-.07 + .05 * (1 - aw), yaw + .06, 0, 'YXZ'); r.scale.setScalar(sc); r.updateMatrixWorld(true);
    w.position.x -= c * .10 * sc; w.position.z += s * .10 * sc;
  }

  // 彈匣跟著左手走；空匣放手後掉到腳邊，留到下次換彈
  _magazine(dt, far) {
    const w = this.weapon, mag = w.userData.mag; if (!mag) return;
    const t = this.reloadT, held = t > .26 && t < 1.16;
    if (held) w.worldToLocal(mag.position.copy(gripLeft)).sub(MAG_HOLD); else mag.position.set(0, 0, 0);
    mag.visible = !(t > .44 && t < .72);
    if (t < 0 || t > .44) this.magHeld = false; else if (held) this.magHeld = true;
    if (this.magWas && !this.magHeld && t > .44 && !far && this.root.parent) {
      const m = this.spent ||= Object.assign(new THREE.Mesh(mag.geometry, mag.material), { castShadow: true });
      if (m.parent !== this.root.parent) this.root.parent.add(m);
      mag.updateMatrixWorld(true); mag.matrixWorld.decompose(m.position, m.quaternion, m.scale); this.spentV = -.4;
      // 網格以槍的原點為準，改成以彈匣自己為準才會原地翻倒
      m.position.add(_a.copy(MAG_AT).applyQuaternion(m.quaternion).multiplyScalar(m.scale.x)); this.spentFloor = this.pos.y + .025 * m.scale.x;
      m.userData.q = m.quaternion.clone(); m.userData.s = 0;
    }
    this.magWas = this.magHeld;
    const m = this.spent;
    if (m && this.spentV !== 0) {
      const c = m.userData.c ||= m.position.clone(); if (m.userData.s === 0) c.copy(m.position);
      m.userData.s += dt; this.spentV -= 9.8 * dt; c.y += this.spentV * dt;
      if (c.y <= this.spentFloor) { c.y = this.spentFloor; this.spentV = this.spentV < -1 ? -this.spentV * .22 : 0; }
      const flat = clamp(m.userData.s / .42, 0, 1);
      m.quaternion.copy(m.userData.q).slerp(_q.setFromAxisAngle(_b.set(0, 0, 1), Math.PI / 2).premultiply(_q2.setFromAxisAngle(UP, this.bodyYaw + .7)), flat);
      m.position.copy(c).sub(_a.copy(MAG_AT).applyQuaternion(m.quaternion).multiplyScalar(m.scale.x));
    }
  }

  // 手的世界朝向：D＝手指方向、S＝食指→小指方向；curl＝握拳程度
  _hand(side, D, S, curl, fingers = true, indexCurl = curl) {
    const c = this.kit.cal.hand[side];
    const hand = this.B[side + 'Hand'];
    basisOf(D, S, _m); basisOf(c.D, c.S, _m2); _m2.invert();
    _q.setFromRotationMatrix(_m.multiply(_m2));
    // 標定時 root 沒轉，這裡的 Q 已是世界朝向，所以直接乘標定的手朝向
    _q.multiply(c.Q);
    setW(hand, _q);
    if (fingers) curlFingers(this.B, this.kit.cal, side, curl, indexCurl, true);
  }

  // ---- 死亡：切成布娃娃
  die(dir, k = 1, hitPart = 'chest', world = null) {
    if (this.dead) return;
    this.dead = true;
    this.contacts.visible = false;
    for (const a of Object.values(this.hitAct)) a.stop();
    const facingHit = dir.x * Math.sin(this.bodyYaw) + dir.z * Math.cos(this.bodyYaw);
    const deathClip = hitPart === 'head' ? 'DeathA' : facingHit > 0.25 ? 'DeathB' : 'Death';
    const action = this.mixer.clipAction(this.kit.clips[deathClip]).reset().setLoop(THREE.LoopOnce, 1);
    action.clampWhenFinished = true; action.setEffectiveWeight(0).play();
    this.root.updateMatrixWorld(true);
    const grip = this.weapon ? { p: this.B.RightHand.worldToLocal(this.weapon.position.clone()),
      q: this.B.RightHand.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(this.weapon.quaternion) } : null;
    const from = [...new Set(Object.values(this.B))].filter((b) => b?.isBone).map((b) => [b, b.quaternion.clone()]);
    this.death = { from, hips: this.B.Hips.position.clone(), action, clip: deathClip, grip, weights: Object.fromEntries(Object.entries(this.act).map(([n, a]) => [n, a.getEffectiveWeight()])), t: 0,
      duration: hitPart === 'blast' ? .05 : hitPart === 'melee' ? .1 : hitPart === 'head' ? 0.22 : hitPart === 'legs' ? 0.48 : 0.36, dir: dir.clone(), k, part: hitPart, world };
  }
}

// A recessed light strip follows the curved faceplate. The bezel and lens share one draw.
function visorLens() {
  const points = [], colors = [], indices = [];
  const profile = [[-.71,0,.012],[-.32,.12,.024],[-.22,.13,.55],[0,.16,1],[.22,.13,.55],[.32,.12,.024],[.69,0,.012]];
  for (let i=0; i<=16; i++) {
    const u = (i-8)/8;
    for (const [height,depth,intensity] of profile) {
      points.push(4.2*u, height*(1-.36*u*u)+.45*u*u, depth-3.58*u*u-height*.13);
      const value = intensity * (Math.abs(u)>.84 ? .04 : Math.abs(u)<.18 ? 1.6 : .57);
      colors.push(value,value,value);
    }
    if (!i) continue;
    for (let row=0; row<profile.length-1; row++) {
      const a = (i-1)*profile.length+row, b = a+profile.length;
      indices.push(a,b,a+1,b,b+1,a+1);
    }
  }
  const lens = new THREE.BufferGeometry();
  lens.setAttribute('position',new THREE.Float32BufferAttribute(points,3));
  lens.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  lens.setIndex(indices);
  return lens;
}
const EYE_GEO = visorLens();
const MAG_AT = new THREE.Vector3(0, -.09, .45), MAG_HOLD = new THREE.Vector3(.055, -.17, .42);   // 敵槍彈匣中心、左手握匣的手腕位置（槍座標）
const FINGER_BEND = [1.05, 1.1, .75], INDEX_BEND = [.9, .8, .5], THUMB_BEND = [.25, .45, .45];

function curlFingers(B, cal, side, curl, indexCurl = curl, fromRest = false) {
  for (const f of ['Index', 'Middle', 'Ring', 'Pinky', 'Thumb']) {
    const index = f === 'Index' && side === 'Right';
    const bend = index ? INDEX_BEND : f === 'Thumb' ? THUMB_BEND : FINGER_BEND;
    const amount = index ? indexCurl : curl;
    for (let k = 1; k <= 3; k++) {
      const fb = B[side + 'Hand' + f + k]; if (!fb) continue;
      const joint = side + f + k, ax = cal.finger[joint];
      _q.setFromAxisAngle(ax, amount * bend[k - 1]);
      if (fromRest) fb.quaternion.copy(cal.fingerRest[joint]);
      fb.quaternion.multiply(_q);
    }
  }
}

// ---------------------------------------------------------------- 布娃娃（Verlet 質點＋距離約束，再把骨頭轉回去對齊質點）
const RAG = ['Hips', 'Spine2', 'HeadTop_End', 'LeftArm', 'LeftForeArm', 'LeftHand', 'RightArm', 'RightForeArm', 'RightHand',
  'LeftUpLeg', 'LeftLeg', 'LeftFoot', 'RightUpLeg', 'RightLeg', 'RightFoot', 'LeftToeBase', 'RightToeBase'];
const I = Object.fromEntries(RAG.map((n, i) => [n, i]));
const RIGID = ['Hips', 'Spine2', 'LeftArm', 'RightArm', 'LeftUpLeg', 'RightUpLeg'];
const LINKS = [['Spine2', 'HeadTop_End'], ['LeftArm', 'HeadTop_End'], ['RightArm', 'HeadTop_End'],
  ['LeftArm', 'LeftForeArm'], ['LeftForeArm', 'LeftHand'], ['RightArm', 'RightForeArm'], ['RightForeArm', 'RightHand'],
  ['LeftUpLeg', 'LeftLeg'], ['LeftLeg', 'LeftFoot'], ['RightUpLeg', 'RightLeg'], ['RightLeg', 'RightFoot'],
  ['LeftFoot', 'LeftToeBase'], ['RightFoot', 'RightToeBase'], ['LeftLeg', 'LeftToeBase'], ['RightLeg', 'RightToeBase']];
// 不能折太緊（膝、肘最多彎到這個距離比例）
const MINL = [['LeftUpLeg', 'LeftFoot', 0.42], ['RightUpLeg', 'RightFoot', 0.42], ['LeftArm', 'LeftHand', 0.3], ['RightArm', 'RightHand', 0.3],
  ['Hips', 'HeadTop_End', 0.8], ['LeftHand', 'RightHand', 0.12], ['LeftFoot', 'RightFoot', 0.1], ['LeftHand', 'Hips', 0.15], ['RightHand', 'Hips', 0.15]];
const RAD = { HeadTop_End: 0.12, Hips: 0.13, Spine2: 0.14, LeftArm: 0.08, RightArm: 0.08, LeftHand: 0.05, RightHand: 0.05, LeftForeArm: 0.06, RightForeArm: 0.06,
  LeftUpLeg: 0.1, RightUpLeg: 0.1, LeftLeg: 0.08, RightLeg: 0.08, LeftFoot: 0.07, RightFoot: 0.07, LeftToeBase: 0.04, RightToeBase: 0.04 };

class Ragdoll {
  constructor(s, dir, k, hitPart, world) {
    this.s = s; this.world = world; this.t = 0; this.sleep = false;
    const B = s.B, n = RAG.length;
    s.root.updateMatrixWorld(true);
    this.p = new Float32Array(n * 3); this.o = new Float32Array(n * 3);
    const sc = s.root.scale.x;
    const hitI = I[hitPart === 'head' ? 'HeadTop_End' : hitPart === 'legs' ? 'LeftLeg' : 'Spine2'];
    const push = _a.copy(dir).setY(Math.max(dir.y, 0) * 0.3).normalize();
    for (let i = 0; i < n; i++) {
      const p = B[RAG[i]].getWorldPosition(_b);
      this.p[i * 3] = p.x; this.p[i * 3 + 1] = p.y; this.p[i * 3 + 2] = p.z;
      // 初速：身體原本的移動＋中彈點附近被推開（越靠近中彈點越大），往前倒時膝蓋先軟
      const hp = B[RAG[hitI]].getWorldPosition(_c);
      const near = Math.exp(-p.distanceTo(hp) * 2.2);
      const v = _d.copy(s.vel).multiplyScalar(0.9).addScaledVector(push, (0.6 + 3.4 * near) * k);
      if (RAG[i].includes('Leg') || RAG[i].includes('Foot') || RAG[i].includes('Toe')) v.addScaledVector(push, -0.35 * k);
      if (hitPart === 'blast') v.y += 2.6 + 1.6 * near;   // 被炸的整個人離地再摔下來
      const dt = 1 / 60;
      this.o[i * 3] = p.x - v.x * dt; this.o[i * 3 + 1] = p.y - v.y * dt; this.o[i * 3 + 2] = p.z - v.z * dt;
    }
    // 約束長度
    const d = (a, b) => { const i = I[a] * 3, j = I[b] * 3; return Math.hypot(this.p[i] - this.p[j], this.p[i + 1] - this.p[j + 1], this.p[i + 2] - this.p[j + 2]); };
    this.C = [];
    for (let i = 0; i < RIGID.length; i++) for (let j = i + 1; j < RIGID.length; j++) this.C.push([I[RIGID[i]], I[RIGID[j]], d(RIGID[i], RIGID[j]), 1]);
    for (const [a, b] of LINKS) this.C.push([I[a], I[b], d(a, b), 1]);
    this.M = MINL.map(([a, b, f]) => [I[a], I[b], (a === 'Hips' ? d(a, b) : d(a, b)) * f]);
    this.rad = RAG.map((nm) => RAD[nm] * sc);
    // 死亡當下的骨頭朝向（之後以「擺動」修正，保留原本的扭轉）
    this.q0 = {}; this.dir0 = {};
    for (const nm of ['Hips', 'Spine', 'Spine1', 'Spine2', 'Neck', 'Head', 'LeftArm', 'LeftForeArm', 'LeftHand', 'RightArm', 'RightForeArm', 'RightHand', 'LeftUpLeg', 'LeftLeg', 'LeftFoot', 'RightUpLeg', 'RightLeg', 'RightFoot', 'LeftShoulder', 'RightShoulder'])
      this.q0[nm] = B[nm].getWorldQuaternion(new THREE.Quaternion());
    this.f0 = { hips: this._frame('Hips', 'LeftUpLeg', 'RightUpLeg', 'Spine2', new THREE.Matrix4()), chest: this._frame('Hips', 'LeftArm', 'RightArm', 'Spine2', new THREE.Matrix4()) };
    this.seg = [['Spine2', 'HeadTop_End', 'Neck'], ['LeftArm', 'LeftForeArm', 'LeftArm'], ['LeftForeArm', 'LeftHand', 'LeftForeArm'], ['RightArm', 'RightForeArm', 'RightArm'], ['RightForeArm', 'RightHand', 'RightForeArm'],
      ['LeftUpLeg', 'LeftLeg', 'LeftUpLeg'], ['LeftLeg', 'LeftFoot', 'LeftLeg'], ['RightUpLeg', 'RightLeg', 'RightUpLeg'], ['RightLeg', 'RightFoot', 'RightLeg'], ['LeftFoot', 'LeftToeBase', 'LeftFoot'], ['RightFoot', 'RightToeBase', 'RightFoot']];
    for (const [a, b] of this.seg) this.dir0[a + b] = this._dir(a, b, new THREE.Vector3());
    this.acc = 0;
    this.fwd0 = new THREE.Vector3(Math.sin(s.bodyYaw), 0, Math.cos(s.bodyYaw));
  }
  // 已經倒下的又被炸到：再推一下
  push(at, k, r) {
    this.sleep = false; this.t = Math.min(this.t, 1); this.still = 0;
    for (let i = 0; i < RAG.length; i++) { const j = i * 3, x = this.p[j] - at.x, y = this.p[j + 1] - at.y, z = this.p[j + 2] - at.z, d = Math.hypot(x, y, z) || 1, f = Math.max(0, 1 - d / r) * k / 60 / d; this.o[j] -= x * f; this.o[j + 1] -= y * f + f * d * .5; this.o[j + 2] -= z * f; }
  }
  _pt(nm, v) { const i = I[nm] * 3; return v.set(this.p[i], this.p[i + 1], this.p[i + 2]); }
  _dir(a, b, v) { return this._pt(b, v).sub(this._pt(a, _e)).normalize(); }
  _frame(o, l, r, u, M) {
    const po = this._pt(o, new THREE.Vector3());
    const up = this._pt(u, new THREE.Vector3()).sub(po).normalize();
    const ac = this._pt(l, new THREE.Vector3()).sub(this._pt(r, new THREE.Vector3()));
    ac.addScaledVector(up, -ac.dot(up)).normalize();
    const f = new THREE.Vector3().crossVectors(ac, up);
    return M.makeBasis(ac, up, f);
  }

  step(dt) {
    this.t += dt;
    if (this.sleep) return;
    this.acc = Math.min(this.acc + dt, 0.05);
    const h = 1 / 60;
    while (this.acc >= h) { this.acc -= h; this._sim(h); }
    this._pose();
  }

  _sim(h) {
    const p = this.p, o = this.o, n = RAG.length, W = this.world;
    let moved = 0;
    for (let i = 0; i < n; i++) {
      const j = i * 3;
      const vx = (p[j] - o[j]) * 0.995, vy = (p[j + 1] - o[j + 1]) * 0.995, vz = (p[j + 2] - o[j + 2]) * 0.995;
      o[j] = p[j]; o[j + 1] = p[j + 1]; o[j + 2] = p[j + 2];
      p[j] += vx; p[j + 1] += vy - 9.8 * h * h; p[j + 2] += vz;
      moved = Math.max(moved, Math.abs(vx) + Math.abs(vy) + Math.abs(vz));
    }
    for (let it = 0; it < 8; it++) {
      for (const [a, b, L] of this.C) this._link(a, b, L, 1);
      for (const [a, b, L] of this.M) this._min(a, b, L);
      this._joints();
      // 地面、牆
      for (let i = 0; i < n; i++) {
        const j = i * 3, r = this.rad[i];
        const gy = (W ? W.floorAt(p[j], p[j + 2], p[j + 1] + 0.3) : 0) + r;
        if (p[j + 1] < gy) {
          p[j + 1] = gy;
          // 地面摩擦
          o[j] = p[j] - (p[j] - o[j]) * 0.55; o[j + 2] = p[j + 2] - (p[j + 2] - o[j + 2]) * 0.55;
          if (o[j + 1] < p[j + 1] - 0.0001) o[j + 1] = p[j + 1] + (p[j + 1] - o[j + 1]) * 0.1;
        }
        if (W) {
          // 質點是球，不是 1.7 m 高的人；從盒內沿最近面推出，包含上下方向。
          for (const box of W.near(p[j], p[j + 2], r + 0.1, this.near || (this.near = []))) {
            if (box.noMove || box.ramp) continue;
            const lo = [box.x0 - r, box.y0 - r, box.z0 - r], hi = [box.x1 + r, box.y1 + r, box.z1 + r];
            if ([0, 1, 2].some((a) => p[j + a] <= lo[a] || p[j + a] >= hi[a])) continue;
            let axis = 0, target = lo[0], dist = Infinity;
            for (let a = 0; a < 3; a++) for (const face of [lo[a], hi[a]]) if (Math.abs(face - p[j + a]) < dist) { dist = Math.abs(face - p[j + a]); axis = a; target = face; }
            p[j + axis] = o[j + axis] = target;
          }
        }
      }
    }
    if (this.t > 1.2 && moved < 0.0006) { this.still = (this.still || 0) + h; if (this.still > 0.5) this.sleep = true; } else this.still = 0;
    if (this.t > 8) this.sleep = true;
  }
  _link(a, b, L, k) {
    const p = this.p, i = a * 3, j = b * 3;
    const dx = p[j] - p[i], dy = p[j + 1] - p[i + 1], dz = p[j + 2] - p[i + 2];
    const d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-6, f = (d - L) / d * 0.5 * k;
    p[i] += dx * f; p[i + 1] += dy * f; p[i + 2] += dz * f;
    p[j] -= dx * f; p[j + 1] -= dy * f; p[j + 2] -= dz * f;
  }
  _min(a, b, L) {
    const p = this.p, i = a * 3, j = b * 3;
    const dx = p[j] - p[i], dy = p[j + 1] - p[i + 1], dz = p[j + 2] - p[i + 2];
    const d = Math.sqrt(dx * dx + dy * dy + dz * dz);
    if (d >= L || d < 1e-6) return;
    const f = (d - L) / d * 0.5;
    p[i] += dx * f; p[i + 1] += dy * f; p[i + 2] += dz * f;
    p[j] -= dx * f; p[j + 1] -= dy * f; p[j + 2] -= dz * f;
  }
  // 膝蓋只能往前彎、手肘只能往後彎（相對軀幹的前方）
  _joints() {
    this._frame('Hips', 'LeftUpLeg', 'RightUpLeg', 'Spine2', _m);
    const F = _c.setFromMatrixColumn(_m, 2);
    const fix = (a, k, e, s) => {
      const A = this._pt(a, new THREE.Vector3()), K = this._pt(k, new THREE.Vector3()), E = this._pt(e, new THREE.Vector3());
      const mid = A.clone().add(E).multiplyScalar(0.5);
      const off = K.clone().sub(mid).dot(F) * s;
      if (off < 0.02) {
        const j = I[k] * 3, push = (0.02 - off) * 0.5 * s;
        this.p[j] += F.x * push; this.p[j + 1] += F.y * push; this.p[j + 2] += F.z * push;
      }
    };
    fix('LeftUpLeg', 'LeftLeg', 'LeftFoot', 1); fix('RightUpLeg', 'RightLeg', 'RightFoot', 1);
    fix('LeftArm', 'LeftForeArm', 'LeftHand', -1); fix('RightArm', 'RightForeArm', 'RightHand', -1);
    const down = new THREE.Vector3().setFromMatrixColumn(_m, 1).negate();
    for (const side of ['Left', 'Right']) {
      this._cone(side + 'UpLeg', side + 'Leg', down, 1.55);
      this._cone(side + 'Arm', side + 'ForeArm', down, 2.55);
      for (const limb of ['Hand', 'ForeArm', 'Leg']) {
        const i = I[side + limb], a = this._pt('Hips', new THREE.Vector3()), b = this._pt('Spine2', new THREE.Vector3());
        const v = this._pt(side + limb, new THREE.Vector3()), ab = b.sub(a), t = clamp(v.clone().sub(a).dot(ab) / Math.max(ab.lengthSq(), 1e-6), 0, 1);
        const closest = a.addScaledVector(ab, t), delta = v.sub(closest), min = this.rad[i] + 0.12 * this.s.root.scale.x;
        if (delta.lengthSq() < min * min && delta.lengthSq() > 1e-8) {
          delta.setLength(min).add(closest); delta.toArray(this.p, i * 3);
        }
      }
    }
  }

  _cone(a, b, axis, angle) {
    const A = this._pt(a, new THREE.Vector3()), delta = this._pt(b, new THREE.Vector3()).sub(A), len = delta.length();
    if (len < 1e-6) return;
    delta.divideScalar(len); const dot = clamp(delta.dot(axis), -1, 1);
    if (dot >= Math.cos(angle)) return;
    const tangent = delta.addScaledVector(axis, -dot);
    if (tangent.lengthSq() < 1e-8) tangent.set(1, 0, 0).addScaledVector(axis, -axis.x);
    tangent.normalize().multiplyScalar(Math.sin(angle)).addScaledVector(axis, Math.cos(angle));
    tangent.multiplyScalar(len).add(A).toArray(this.p, I[b] * 3);
  }

  // 骨頭對齊質點
  _pose() {
    const s = this.s, B = s.B;
    const Mh = this._frame('Hips', 'LeftUpLeg', 'RightUpLeg', 'Spine2', new THREE.Matrix4());
    const Mc = this._frame('Hips', 'LeftArm', 'RightArm', 'Spine2', new THREE.Matrix4());
    const Rh = new THREE.Quaternion().setFromRotationMatrix(Mh.clone().multiply(this.f0.hips.clone().invert()));
    const Rc = new THREE.Quaternion().setFromRotationMatrix(Mc.clone().multiply(this.f0.chest.clone().invert()));
    // 脊椎旋轉不得超過髖部 28°。
    const twist = Rh.angleTo(Rc); if (twist > 0.49) Rc.copy(Rh.clone().slerp(Rc, 0.49 / twist));
    // 腰：位置＋旋轉
    const hp = this._pt('Hips', new THREE.Vector3());
    B.Hips.parent.updateMatrixWorld(true);
    B.Hips.position.copy(B.Hips.parent.worldToLocal(hp));
    setW(B.Hips, Rh.clone().multiply(this.q0.Hips));
    setW(B.Spine, _q.copy(Rh).slerp(Rc, 0.33).multiply(this.q0.Spine));
    setW(B.Spine1, _q.copy(Rh).slerp(Rc, 0.66).multiply(this.q0.Spine1));
    setW(B.Spine2, _q.copy(Rc).multiply(this.q0.Spine2));
    setW(B.LeftShoulder, _q.copy(Rc).multiply(this.q0.LeftShoulder));
    setW(B.RightShoulder, _q.copy(Rc).multiply(this.q0.RightShoulder));
    for (const [a, b, bone] of this.seg) {
      const d1 = this._dir(a, b, new THREE.Vector3());
      // 死亡當下的方向先跟著父段轉，再擺到新方向
      const parentR = bone === 'Neck' ? Rc : (bone.includes('UpLeg') ? Rh : (bone === 'LeftArm' || bone === 'RightArm') ? Rc : null);
      const d0 = this.dir0[a + b].clone();
      let base = this.q0[bone].clone();
      if (parentR) { d0.applyQuaternion(parentR); base.premultiply(parentR); }
      else {
        // 子段：以父段現在的轉動量為基準
        const pb = B[bone].parent; const pq = pb.getWorldQuaternion(new THREE.Quaternion());
        const pq0 = this.q0[pb.name.replace(/^mixamorig:?/, '')];
        if (pq0) { const R = pq.multiply(pq0.clone().invert()); d0.applyQuaternion(R); base.premultiply(R); }
      }
      _q.setFromUnitVectors(d0.normalize(), d1);
      setW(B[bone], _q.multiply(base));
    }
    // 頭跟著脖子
    if (s.weapon && s.weapon.userData.drop) this._dropWeapon();
  }
  // 槍掉地上：跟著右手一段時間，之後放在地上
  _dropWeapon() {
    const w = this.s.weapon;
    if (!this.wv) { this.wv = new THREE.Vector3(0, 1.2, 0).add(this.s.vel); this.wr = new THREE.Vector3((Math.random() - 0.5) * 6, (Math.random() - 0.5) * 4, (Math.random() - 0.5) * 6); }
    const dt = 1 / 60;
    if (this.wrest) return;
    this.wv.y -= 9.8 * dt;
    w.position.addScaledVector(this.wv, dt);
    w.rotation.x += this.wr.x * dt; w.rotation.y += this.wr.y * dt; w.rotation.z += this.wr.z * dt;
    const gy = (this.world ? this.world.floorAt(w.position.x, w.position.z, w.position.y + 0.3) : 0) + 0.04;
    if (w.position.y < gy) {
      w.position.y = gy; this.wv.multiplyScalar(0.3); this.wv.y = Math.abs(this.wv.y) * 0.2; this.wr.multiplyScalar(0.4);
      if (this.wv.length() < 0.2) { this.wrest = true; w.rotation.x = 0; w.rotation.z = Math.PI / 2 * Math.sign(w.rotation.z || 1); }
    }
  }
}

// ---------------------------------------------------------------- 小工具
export function wrap(a) { while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2; return a; }
export function lerpAngle(a, b, t) { return a + wrap(b - a) * t; }
export function damp(a, b, k, dt) { return lerp(a, b, 1 - Math.exp(-k * dt)); }
