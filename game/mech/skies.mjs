// 每一關的天氣與時段：天空圖（dev/sky-src/bake.py 烘的立體雲）、日照角度與顏色、補光、霧，一起換
//   沒列在 STAGE_SKY 的場地（第 2、5、7 關、前傳、續作）維持黃昏。同時只留一張額外的天空圖，換關就釋放
import * as THREE from 'three';
import { roomLight } from './facade-look.mjs?v=1';

export const STAGE_SKY = { avenue: 'day', hillside: 'day', bayside: 'day', valley: 'cold', fortress: 'cold', depot: 'ember', skyline: 'ember' };
// el＝太陽仰角（跟烘焙用的一樣）、sun＝日光顏色與強度、hemi＝天光／地面反光／強度、env＝環境反射、fog＝霧的濃度倍率、disc＝日輪顏色
export const SKIES = {
  dusk: { disc: [1, .80, .54] },
  day: { lit: .10, el: 38, sun: [1, .965, .90, 3.75], hemi: [0xc2d2e6, 0x6a6455, .64], env: .74, fog: .70, disc: [1, .95, .84] },
  cold: { lit: .5, el: 34, sun: [.90, .95, 1, 2.15], hemi: [0xb6c4d4, 0x585c60, .86], env: .82, fog: 1.7, disc: [.42, .43, .42] },
  ember: { el: 13, sun: [1, .66, .36, 3.7], hemi: [0x8e98ae, 0x5c4636, .52], env: .78, fog: 1.35, disc: [1.1, .55, .20] },
};

// 霧裡靠太陽那側的顏色：所有材質共用同一個值，換天氣不用重編著色器。clone 回傳自己，材質複製 uniforms 時不會斷開
export const fogSun = { value: new THREE.Color() };
fogSun.value.clone = () => fogSun.value;
export function shareFogSun() {
  THREE.UniformsLib.fog.fogSun = fogSun;
  for (const lib of Object.values(THREE.ShaderLib)) if (lib.uniforms?.fogColor) lib.uniforms.fogSun = fogSun;
}

export class SkyRoom {
  // horizon(tex)＝從天空圖取地平線的霧色
  constructor(world, { base, load, horizon }) { Object.assign(this, { world, load, horizon, name: 'dusk', ticket: 0, extra: null }); this.dusk = base; }
  pick(profile) { return STAGE_SKY[profile] || 'dusk'; }
  aim(name, dir) {
    const m = SKIES[name];
    if (!m.el) return;
    const az = Math.atan2(dir.z, dir.x), el = THREE.MathUtils.degToRad(m.el);
    dir.set(Math.cos(az) * Math.cos(el), Math.sin(el), Math.sin(az) * Math.cos(el));
  }
  // 換場地時：燈光立刻換；天空圖要下載，先用黃昏頂著，到了再換上
  enter(name) {
    const w = this.world, m = SKIES[name], my = ++this.ticket;
    if (this.extra && this.extra.name !== name) { this.extra.tex.dispose(); this.extra.env?.dispose(); this.extra = null; }
    this.name = name; roomLight.value = m.lit ?? 1; w.hemi.color.setHex(0x9faec0); w.hemi.groundColor.setHex(0x514a3d);
    if (m.sun) {
      w.sun.color.setRGB(m.sun[0], m.sun[1], m.sun[2]); w.sun.intensity = m.sun[3];
      w.hemi.color.setHex(m.hemi[0]); w.hemi.groundColor.setHex(m.hemi[1]); w.hemi.intensity = m.hemi[2];
      w.scene.fog.density *= m.fog;
    }
    this.show(name === 'dusk' ? this.dusk : this.extra || this.dusk);
    if (name === 'dusk' || this.extra) return Promise.resolve();
    return this.ready = this.load(name).then((tex) => {
      if (my !== this.ticket) { tex.dispose(); return; }
      this.extra = { name, tex, ...this.horizon(tex) };
      this.show(this.extra);
    }).catch(() => {});   // 抓不到就留著黃昏的天空
  }
  show(sky) {
    const w = this.world, u = w.skyDome.material.uniforms, m = SKIES[sky.name];
    u.map.value = sky.tex; u.disc.value.setRGB(...m.disc);
    w.fogColor.copy(sky.fog); w.sunFogColor.copy(sky.sunFog); fogSun.value.copy(sky.sunFog);
    w.scene.fog.color.copy(sky.fog); u.fogCol.value.copy(sky.fog); u.sunFog.value.copy(sky.sunFog);
    if (sky !== this.dusk) {
      const bearing = Math.atan2(w.lightDir.z, w.lightDir.x) - Math.atan2(w.sunDir.z, w.sunDir.x);
      if (!sky.env) { sky.env = w.captureSky(); sky.bearing = bearing; }
      w.scene.environment = sky.env.texture; w.scene.environmentRotation.y = sky.bearing - bearing; w.scene.environmentIntensity = m.env;
    }
    w.onSky?.();
  }
}
