// 換天色：一層罩住天空的雲煙，加上霧的顏色與濃度；用完一定還原（第 6 關的濃煙、第 9 關的暴風雪）
import * as THREE from 'three';

// 罩住天空的雲煙：靠地平線最厚、底部映著光；b＝光從哪一邊來
export function smokeDome({ dark = [.045, .03, .027], lit = [.3, .105, .035], glow = [1.1, .28, .04], cover = .42 } = {}) {
  const g = new THREE.SphereGeometry(1500, 40, 20, 0, Math.PI * 2, 0, Math.PI * .56);
  const m = new THREE.ShaderMaterial({ transparent: true, side: THREE.BackSide, depthWrite: false, uniforms: { t: { value: 0 }, k: { value: 0 }, b: { value: new THREE.Vector2(0, 1) }, dark: { value: new THREE.Vector3(...dark) }, lit: { value: new THREE.Vector3(...lit) }, glow: { value: new THREE.Vector3(...glow) }, cover: { value: cover } },
    vertexShader: 'varying vec3 d;void main(){d=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec3 d;uniform float t,k,cover;uniform vec2 b;uniform vec3 dark,lit,glow;
      float q(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
      float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(q(i),q(i+vec2(1,0)),f.x),mix(q(i+vec2(0,1)),q(i+vec2(1,1)),f.x),f.y);}
      float f(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*n(p);p=p*2.03+vec2(1.7,9.2);a*=.5;}return s;}
      void main(){vec3 v=normalize(d);float h=max(v.y,0.);vec2 p=v.xz/(h+.22)*1.5;float a=f(p+vec2(t*.05,0.)),c=f(p*2.1+vec2(a*2.2,-t*.07)),s=smoothstep(.22,.72,a*.5+c*.6);
        float r=.5+.5*dot(normalize(v.xz+1e-5),b),low=exp(-h*3.6);vec3 col=mix(dark,lit,s*.55+low*.5);col+=glow*low*(.22+.7*r*r)*(.45+.75*c);
        gl_FragColor=vec4(col,k*clamp(cover+.4*s+.5*low,0.,.94));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` });
  const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = -5; o.name = '濃煙'; return o;
}
const _c = new THREE.Color();
// 霧跟著天色走；給了 world 與 dim，太陽、天光、環境光也一起變暗。set(0) 或 dispose() 還原成原本的
export class Haze {
  constructor(scene, dome, color, tint = .78, thick = 3.4, world = null, dim = 0, sun = null) { this.scene = scene; if (world?.sun && dim) this.L = { w: world, dim, sun: sun && new THREE.Color(...sun), c: world.sun.color.clone(), i: world.sun.intensity, h: world.hemi.intensity, e: scene.environmentIntensity }; this.F = scene.fog; this.dome = dome; this.color = new THREE.Color(...color); this.tint = tint; this.thick = thick; if (this.F) { this.c = this.F.color.clone(); this.d = this.F.density; } }
  set(k) { this.k = k; const F = this.F, D = this.dome; if (F) { F.color.copy(this.c).lerp(this.color, this.tint * k); F.density = this.d * (1 + this.thick * k); } const L = this.L; if (L) { L.w.sun.intensity = L.i * (1 - L.dim * .6 * k); if (L.sun) L.w.sun.color.copy(L.c).lerp(L.sun, k); L.w.hemi.intensity = L.h * (1 - L.dim * k); this.scene.environmentIntensity = L.e * (1 - L.dim * k); } if (D) { D.visible = k > .01; D.material.uniforms.k.value = k; } }
  // 換關時新戰場可能已經先換好光線：只還原還停在我們手上的值
  dispose() {
    const F = this.F, L = this.L, k = this.k || 0, near = (a, b) => Math.abs(a - b) < 1e-7 + Math.abs(b) * 1e-5;
    if (F && k) { if (near(F.density, this.d * (1 + this.thick * k))) F.density = this.d; if (_c.copy(this.c).lerp(this.color, this.tint * k).getHex() === F.color.getHex()) F.color.copy(this.c); }
    if (L && k) { const s = L.w.sun; if (near(s.intensity, L.i * (1 - L.dim * .6 * k))) { s.intensity = L.i; s.color.copy(L.c); } if (near(L.w.hemi.intensity, L.h * (1 - L.dim * k))) L.w.hemi.intensity = L.h; if (near(this.scene.environmentIntensity, L.e * (1 - L.dim * k))) this.scene.environmentIntensity = L.e; }
    this.dome?.removeFromParent(); this.dome?.geometry.dispose(); this.dome?.material.dispose();
  }
}
// 橫著飛的雪：一直包著鏡頭，飛出去的從另一頭補回來
export function snowStorm(n = 900, R = 46) {
  const g = new THREE.InstancedBufferGeometry(), q = new THREE.PlaneGeometry(1, 1), a = new Float32Array(n * 4); g.index = q.index; g.setAttribute('position', q.attributes.position); for (let i = 0; i < n * 4; i++) a[i] = Math.random(); g.setAttribute('seed', new THREE.InstancedBufferAttribute(a, 4)); g.instanceCount = n;
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { t: { value: 0 }, k: { value: 0 }, at: { value: new THREE.Vector3() }, wind: { value: new THREE.Vector3(26, -7, 9) } },
    vertexShader: `attribute vec4 seed;uniform float t;uniform vec3 at,wind;varying vec2 q;varying float f;
      void main(){vec3 w=wind*(.7+.6*seed.w),c=seed.xyz*${(R * 2).toFixed(1)}+w*t+vec3(sin(t*1.7+seed.w*40.),cos(t*2.1+seed.x*40.),sin(t*1.3+seed.y*40.))*.8;
        c=at+mod(c-at,${(R * 2).toFixed(1)})-${R.toFixed(1)};vec4 v=viewMatrix*vec4(c,1.),e=viewMatrix*vec4(c+w*.022,1.);vec2 d=e.xy/max(.1,-e.z)-v.xy/max(.1,-v.z);float L=length(d);d=L>1e-4?d/L:vec2(1.,0.);
        float s=.045+.075*seed.w,len=max(s,L*-v.z);v.xy+=d*position.x*len*1.6+vec2(-d.y,d.x)*position.y*s*1.6;q=position.xy*2.;f=smoothstep(1.5,5.,-v.z)*smoothstep(${R.toFixed(1)},${(R * .6).toFixed(1)},-v.z);gl_Position=projectionMatrix*v;}`,
    fragmentShader: `uniform float k;varying vec2 q;varying float f;void main(){float a=smoothstep(1.,.2,length(q))*f*k*.8;if(a<.01)discard;gl_FragColor=vec4(vec3(.86,.9,.97),a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` });
  const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = 7; o.name = '暴風雪'; o.userData.noAO = true; return o;
}
