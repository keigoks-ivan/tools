// 夜視鏡：B 鍵開關。畫面在 post.js（nvg 前綴的 uniform），這裡管開關動作、什麼時候能用，以及只有夜視鏡看得到的紅外線雷射。
import * as THREE from 'three';

const _m = new THREE.Vector3(), _d = new THREE.Vector3(), _e = new THREE.Vector3();
export const FLIP = { shut: .13, open: .42 };   // 鏡筒蓋下來多久、管子亮起來多久

// 開關動作：t＝按下後過幾秒 → 夜視畫面占多少、鏡筒遮住多少、剛通電時多亮
export function flip(on, t) {
  const shut = t < FLIP.shut ? t / FLIP.shut : Math.max(0, 1 - (t - FLIP.shut) / (FLIP.open * .5)), seen = t >= FLIP.shut;
  return { mix: seen === on ? 1 : 0, shut, surge: on && seen ? Math.exp(-(t - FLIP.shut) * 7) : 0 };
}

export function createNvg(scene, post, audio) {
  const u = post.u; let on = false, t = 9, shown = false;
  // 紅外線雷射：槍口到落點的一條細光加一個光點；平常看不到，不必進光線計算
  const mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { k: { value: 1 } },
    vertexShader: 'varying float vL;void main(){vL=position.z;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: 'varying float vL;uniform float k;void main(){gl_FragColor=vec4(vec3(k*mix(.55,.16,sqrt(vL))),1.);}' });
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 6, 1, true).rotateX(Math.PI / 2).translate(0, 0, .5), mat); beam.name = '紅外線雷射';
  const dot = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(7, 7, 7), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); dot.name = '紅外線光點';
  for (const o of [beam, dot]) { o.visible = false; o.frustumCulled = false; o.userData.noAO = true; o.renderOrder = 7; scene.add(o); }

  const api = {
    get on() { return on; }, get shown() { return shown; }, beam, dot,
    toggle(v = !on) { if (v === on) return; on = v; t = 0; audio?.nightVision?.(on); },
    dispose() { api.reset(); for (const o of [beam, dot]) { o.removeFromParent(); o.geometry.dispose(); o.material.dispose(); } },
    reset() { on = false; t = 9; api.update(0, { ok: false }); },
    // ok：現在可不可以用（過場、無人機、陣亡時不行）；gun：{ from, to, live } 雷射的兩端
    update(dt, { ok = true, gun = null } = {}) {
      t += dt; const f = flip(on, t); shown = ok && !!f.mix;
      u.nvg.value = ok ? f.mix : 0; u.nvgShut.value = ok ? f.shut : 0; u.nvgSurge.value = f.surge;
      const lit = shown && !!gun; beam.visible = dot.visible = lit; if (!lit) return;
      _m.copy(gun.from); _d.copy(gun.to).sub(_m); const L = Math.max(.1, _d.length()); _d.divideScalar(L);
      beam.position.copy(_m); beam.quaternion.setFromUnitVectors(_e.set(0, 0, 1), _d); beam.scale.set(.0035, .0035, L);
      dot.position.copy(gun.to).addScaledVector(_d, -.02); dot.scale.setScalar(.012 + Math.min(.09, gun.range * .0016));
    },
  };
  return api;
}
