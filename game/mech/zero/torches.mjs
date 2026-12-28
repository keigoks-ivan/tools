// 夜裡的敵兵：每人一支手電筒，光束、照到牆上的光斑、直射鏡頭的刺眼一次畫完；最近的三支真的照亮牆面。
import * as THREE from 'three';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), rr = (a, b) => a + Math.random() * (b - a), clamp = THREE.MathUtils.clamp;
const _a = V(), _b = V(), _c = V(), _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _s = V(), _z = V(0, 0, 1), _n = new THREE.Color();
export const BEAM = 15;                          // 手電筒照得到多遠

function beams(scene, max) {
  const cone = new THREE.CylinderGeometry(1, .03, 1, 20, 5, true).rotateX(Math.PI / 2).translate(0, 0, .5);
  const mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    vertexShader: 'varying float vL;varying float vF;varying vec3 vC;void main(){vL=position.z;vC=instanceColor;mat4 m=modelViewMatrix*instanceMatrix;vec4 p=m*vec4(position,1.);vec3 n=normalize(mat3(m)*vec3(position.xy,0.));vF=abs(dot(n,normalize(-p.xyz)));gl_Position=projectionMatrix*p;}',
    fragmentShader: 'varying float vL;varying float vF;varying vec3 vC;void main(){float a=.15*pow(vF,1.8)*mix(1.,.1,sqrt(vL))*smoothstep(1.,.8,vL);gl_FragColor=vec4(vC*a,a);}' });
  const disc = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -2,
    vertexShader: 'varying vec2 vP;varying vec3 vC;void main(){vP=position.xy;vC=instanceColor;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}',
    fragmentShader: 'varying vec2 vP;varying vec3 vC;void main(){float r=length(vP);float a=exp(-r*r*5.)*(1.-smoothstep(.8,1.,r));gl_FragColor=vec4(vC*a,a);}' });
  const make = (geo, m, order) => { const q = new THREE.InstancedMesh(geo, m, max); q.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(max * 3), 3); q.count = 0; q.frustumCulled = false; q.userData.noAO = true; q.renderOrder = order; q.castShadow = q.receiveShadow = false; scene.add(q); return q; };
  const quad = new THREE.CircleGeometry(1, 20), beam = make(cone, mat, 6), spot = make(quad, disc, 5), glare = make(quad, disc, 7); beam.name = '手電筒';
  const put = (q, i, p, r, s, c) => { q.setMatrixAt(i, _m.compose(p, r, s)); q.setColorAt(i, c); };
  return {
    beam, spot, glare,
    begin() { this.n = 0; },
    // from→dir；len＝照到牆的距離；k＝亮度；face＝有沒有直射鏡頭（0～1）
    add(from, dir, len, k, face, camera) {
      const i = this.n; if (i >= max) return; this.n++;
      _n.setRGB(1, .93, .78).multiplyScalar(k); const r = .2 * len;
      _q.setFromUnitVectors(_z, dir); put(beam, i, from, _q, _s.set(r, r, len), _n);
      put(spot, i, _a.copy(from).addScaledVector(dir, len - .05), _q.setFromUnitVectors(_z, _b.copy(dir).negate()), _s.set(r * 1.2, r * 1.2, 1), _n.multiplyScalar(.35));
      _n.setRGB(1, .93, .78).multiplyScalar(k * (.3 + 1.5 * face)); put(glare, i, from, camera.quaternion, _s.setScalar(.06 + .3 * face), _n);
    },
    end() { for (const q of [beam, spot, glare]) { q.count = this.n; q.visible = this.n > 0; if (this.n) { q.instanceMatrix.needsUpdate = true; q.instanceColor.needsUpdate = true; } } },
  };
}

export function createTorches(scene, lights, max = 24) {
  const fan = beams(scene, max), near = [], state = new WeakMap(); let t = 0;
  const glow = [0, 1, 2].map(() => { const L = { p: V(0, -50, 0), c: 0xffecc8, i: 0, d: 8 }; lights.push(L); return L; });
  return {
    fan,
    // level＝亮度（0 就全關）；holds＝這個敵兵現在要不要拿手電筒
    update(dt, G, level, holds) {
      t += dt; fan.begin(); near.length = 0; const cam = G.camera;
      if (level > 0) for (const e of G.enemies) {
        if (!e.s || !holds(e) || e.pos.distanceToSquared(G.player.pos) > 46 * 46) continue;
        let q = state.get(e); if (!q) state.set(e, (q = { k: 1, len: 6, cd: rr(0, .12), yaw: e.s.aimYaw, sway: rr(0, 6), n: V(0, 0, 1) }));
        q.k += ((e.dead ? 0 : 1) - q.k) * (1 - Math.exp(-(e.dead ? 3 : 8) * dt)); if (q.k < .04) continue;
        const calm = e.state !== 'combat', yaw = e.s.aimYaw + (calm ? Math.sin(t * .9 + q.sway) * .42 : Math.sin(t * 5 + q.sway) * .02), pitch = calm ? -.16 + Math.sin(t * .6 + q.sway) * .08 : -.05;
        const from = e.s.headPos(V()); from.y -= .24; from.x += Math.sin(yaw) * .24; from.z += Math.cos(yaw) * .24; const dir = V(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch) + (e.dead ? -.5 : 0), Math.cos(yaw) * Math.cos(pitch)).normalize();
        if ((q.cd -= dt) < 0) { q.cd = .1; const h = G.solid.ray(from, dir, BEAM); q.to = h ? h.t : BEAM; }
        q.len += ((q.to ?? 6) - q.len) * (1 - Math.exp(-20 * dt)); _c.subVectors(cam.position, from); const D = _c.length(); const face = clamp((_c.dot(dir) / D - .8) / .2, 0, 1) ** 2;
        fan.add(from, dir, Math.max(.6, q.len), q.k * level, face, cam); near.push({ d: D, p: from.clone().addScaledVector(dir, Math.max(.4, q.len - .7)), k: q.k, len: q.len });
      }
      fan.end(); near.sort((x, y) => x.d - y.d);
      glow.forEach((L, i) => { const n = near[i]; if (!n) { L.i = 0; return; } L.p.copy(n.p); L.i = 15 * n.k * level * (.5 + Math.min(1, n.len / 8)); });
    },
    off() { fan.begin(); fan.end(); for (const L of glow) L.i = 0; },
  };
}
