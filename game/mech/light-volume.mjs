// 光照格點：讀 dev/bake/light-bake.mjs 算好的間接光，接進所有標準材質
//   燈光的反彈與主方向直接加進漫射；天空可見度壓暗室內的天光與環境反射，屋內不再像被整片天空照亮
import * as THREE from 'three';

async function inflate(buf) {
  const s = new Blob([buf]).stream().pipeThrough(new DecompressionStream('deflate'));
  return new Uint8Array(await new Response(s).arrayBuffer());
}
export class LightVolume {
  static async load(url) {
    const file = THREE.DefaultLoadingManager.resolveURL(url);
    let r = await fetch(file).catch(() => null);
    if (!r?.ok && file !== url) r = await fetch(url).catch(() => null);
    if (!r?.ok) throw new Error('light volume ' + r?.status);
    const raw = await r.arrayBuffer(), h = new DataView(raw), V = new LightVolume();
    V.min = [0,4,8].map((o) => h.getFloat32(o, true)); V.size = [12,16,20].map((o) => h.getFloat32(o, true)); V.n = [24,28,32].map((o) => h.getUint32(o, true));
    const P = await inflate(raw.slice(36)), N = V.n[0]*V.n[1]*V.n[2];
    if (P.length !== N*8) throw new Error('light volume size');
    V.data = [new Uint8Array(N*4), new Uint8Array(N*4)];
    for (let ch = 0; ch < 8; ch++) { const out = V.data[ch >> 2], k = ch & 3; let v = 0; for (let c = 0; c < N; c++) { v = (v + P[ch*N+c]) & 255; out[c*4+k] = v; } }
    return V;
  }
  // 材質第一次編譯前呼叫。gain＝燈光倍率，floor＝全暗處保留的天光（看得清楚路）
  install({ gain = 1, floor = .1 } = {}) {
    const tex = this.data.map((d) => { const t = new THREE.Data3DTexture(d, ...this.n); t.format = THREE.RGBAFormat; t.minFilter = t.magFilter = THREE.LinearFilter; t.unpackAlignment = 1; t.needsUpdate = true; return t; });
    this.dark = { x: 0, y: 0, z: 0, w: 0 };   // 停電的範圍（x0, x1, z0, z1），knob.z＝黑到什麼程度
    this.knob = { x: gain, y: floor, z: 0 };   // 用普通物件：材質複製 uniforms 時只抄參照，改一處全部跟著變
    for (const k of ['physical', 'standard']) { const u = THREE.ShaderLib[k].uniforms; u.lightVolume = { value: tex[0] }; u.lightAxis = { value: tex[1] }; u.lightKnob = { value: this.knob }; u.lightDark = { value: this.dark }; }
    const v3 = (a) => `vec3(${a.map((x) => x.toFixed(4)).join(',')})`, S = THREE.ShaderChunk;
    S.lights_pars_begin += `
      #ifdef STANDARD
        uniform highp sampler3D lightVolume, lightAxis; uniform vec3 lightKnob; uniform vec4 lightDark;
      #endif`;
    S.lights_fragment_maps = `
      #if defined( STANDARD ) && defined( RE_IndirectDiffuse )
        float roomSky = 1.0;
        // 第一人稱的槍在鏡頭座標裡畫，由程式另外打光
        if ( dot( cameraPosition, cameraPosition ) > 1e-6 ) {
          mat3 toWorld = transpose( mat3( viewMatrix ) );
          vec3 wp = cameraPosition - toWorld * vViewPosition, wn = toWorld * geometryNormal, wg = toWorld * normalize( cross( dFdx( vViewPosition ), dFdy( vViewPosition ) ) );
          if ( dot( wg, toWorld * geometryViewDir ) < 0.0 ) wg = -wg;
          vec3 vp = ( wp + wg * 0.55 - ${v3(this.min)} ) / ${v3(this.size)};
          vec3 lim = min( vp, 1.0 - vp );
          float room = smoothstep( 0.0, 0.03, min( lim.x, lim.z ) ) * smoothstep( 0.0, 0.12, 1.0 - vp.y ) * step( 0.0, vp.y );
          if ( room > 0.0 ) {
            vec4 cell = texture( lightVolume, vp ); vec3 axis = texture( lightAxis, vp ).xyz * 2.0 - 1.0;
            vec3 lamp = cell.rgb * cell.rgb * 24.0; float r = min( length( axis ), 1.0 );
            float c = dot( wn, axis / max( r, 1e-3 ) ) * 0.5 + 0.5;
            irradiance = irradiance * mix( 1.0, mix( lightKnob.y, 1.0, cell.a ), room ) + lamp * mix( 0.25, 0.16 + 0.84 * c * c, r ) * lightKnob.x * room;
            roomSky = mix( 1.0, mix( lightKnob.y * 0.8, 1.0, cell.a * cell.a ), room );
          }
          vec3 dp = wp + wg * 0.12;
          float lit = 1.0 - lightKnob.z * step( lightDark.x, dp.x ) * step( dp.x, lightDark.y ) * step( lightDark.z, dp.z ) * step( dp.z, lightDark.w ) * step( dp.y, 7.9 ) * step( -0.5, dp.y );
          irradiance *= lit; roomSky *= lit;
        }
      #endif
      ` + S.lights_fragment_maps + `
      #if defined( STANDARD ) && defined( RE_IndirectDiffuse )
        iblIrradiance *= roomSky;
        #if defined( RE_IndirectSpecular )
          radiance *= roomSky;
          #ifdef USE_CLEARCOAT
            clearcoatRadiance *= roomSky;
          #endif
        #endif
      #endif`;
    return this;
  }
  // 某個位置的光（給第一人稱的槍打光）：out.lamp 顏色、out.axis 主方向、out.sky 天空可見度
  at(p, out) {
    const c = [p.x, p.y, p.z].map((v, i) => Math.min(this.n[i]-1.001, Math.max(0, (v-this.min[i])/this.size[i]*this.n[i]-.5))), b = c.map(Math.floor), f = c.map((v, i) => v-b[i]);
    let r = 0, g = 0, l = 0, s = 0, x = 0, y = 0, z = 0; const [A, B] = this.data, [nx, ny] = this.n;
    for (let q = 0; q < 8; q++) {
      const i = q&1, j = q>>1&1, k = q>>2, w = (i?f[0]:1-f[0])*(j?f[1]:1-f[1])*(k?f[2]:1-f[2]), o = (((b[2]+k)*ny+b[1]+j)*nx+b[0]+i)*4;
      r += A[o]*w; g += A[o+1]*w; l += A[o+2]*w; s += A[o+3]*w; x += B[o]*w; y += B[o+1]*w; z += B[o+2]*w;
    }
    const e = (v) => (v/255)**2*24*(this.knob?.x ?? 1);
    const inside = [p.x, p.y, p.z].every((v, i) => v > this.min[i] && v < this.min[i]+this.size[i]);
    if (!inside) { out.lamp.setRGB(0,0,0); out.axis.set(0,1,0); out.sky = 1; return out; }
    out.lamp.setRGB(e(r), e(g), e(l)); out.axis.set(x/127.5-1, y/127.5-1, z/127.5-1); const floor = this.knob?.y ?? .1; out.sky = floor+(1-floor)*s/255;
    const D = this.dark, k = this.knob?.z || 0; if (k && p.x > D.x && p.x < D.y && p.z > D.z && p.z < D.w && p.y < 7.9) { out.lamp.multiplyScalar(1 - k); out.sky *= 1 - k * .93; }
    return out;
  }
}
