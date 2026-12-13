// The top of march-sky is painted cloud and starlight. The city occupies
// the lower two thirds and would show through the mountains from low angles.
const skies = {
  night:   { low: 0xd27b9b, high: 0x170e43, ridge: 0x291939, sun: 0xffebff, bearing: [-.16, .136, -1] },
  ember:   { low: 0xff7732, high: 0x200e20, ridge: 0x401728, sun: 0xff663b, bearing: [-.11, .095, -1] },
  rift:    { low: 0x1c5978, high: 0x080625, ridge: 0x11182a, sun: 0x92fffa, bearing: [.105, .117, -1] },
  frost:   { low: 0x91d9f8, high: 0x112754, ridge: 0x234164, sun: 0xcefaff, bearing: [-.21, .146, -1] },
  citadel: { low: 0xffbf65, high: 0x5c214f, ridge: 0x622238, sun: 0xffda83, bearing: [.25, .114, -1] },
};

export function createChapterSky(T, kind, texture, time) {
  const palette = skies[kind];
  const name = kind === 'night' ? 'march-sky' : kind + '-sky';
  const material = new T.ShaderMaterial({
    name, side: T.BackSide, depthWrite: false, fog: false,
    defines: { ['SKY_' + kind.toUpperCase()]: 1 },
    uniforms: {
      map: { value: texture }, time, low: { value: new T.Color(palette.low) },
      high: { value: new T.Color(palette.high) }, ridge: { value: new T.Color(palette.ridge) },
      sun: { value: new T.Color(palette.sun) },
      bearing: { value: new T.Vector3(...palette.bearing).normalize() },
    },
    vertexShader: /* glsl */`
      varying vec3 direction;
      void main() {
        direction = position;
        // Only rotate the sky. Use the far plane even in the free camera.
        vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0);
        gl_Position = vec4(p.xy, p.w * 0.99999, p.w);
      }`,
    fragmentShader: /* glsl */`
      uniform sampler2D map;
      uniform vec3 low, high, ridge, sun, bearing;
      uniform float time;
      varying vec3 direction;

      float hash(float x) {
        x = fract(x * 0.1031);
        x *= x + 33.33;
        return fract(x * (x + x));
      }
      // Angular noise wraps at the rear seam. Sharp ridges and soft
      // foothills use the same profile at different distances.
      float hills(float a, float n) {
        float u = a * n;
        float f = fract(u);
        return mix(hash(mod(floor(u), n)), hash(mod(floor(u)+1.0, n)), mix(f, f*f*(3.0-2.0*f), .38));
      }
      float mountain(float a) {
        return .51*hills(a,19.0) + .29*hills(a,51.0) + .13*hills(a,137.0)
          + .055*hills(a,389.0) + .015*hills(a,1103.0);
      }
      // These distant lanterns drift above the roofline on the night
      // market and palace stages. Each column has its own height and pace.
      vec3 lanterns(float a, float h, float scale) {
        float id = mod(floor(a*scale),scale);
        float seed = hash(id+14.1);
        float life = fract(seed*31.0 + time*(.011+.007*seed));
        vec2 p = vec2(fract(a*scale)-.5+.15*sin(seed*53.0+time*.41), (h-life*.38+.035)*scale*.15915);
        float mask = smoothstep(.03,.26,life)*(1.0-smoothstep(.77,.99,life))*step(.39,seed);
        float core = 1.0-smoothstep(.016,.043,length(p*vec2(1.25,.82)));
        return vec3(1.,.31,.042)*mask*(core*1.7+.56*exp(-dot(p,p)*59.0));
      }
      void main() {
        vec3 d = normalize(direction);
        float a = atan(d.x,-d.z)/6.2831853+.5;
        float h = d.y;
        float u = a*2.0;
        float v = clamp(.704+h*.78,.694,.993);
        vec3 vapour = texture2D(map,vec2(u+time*.0013,v)).rgb;
        float haze = texture2D(map,vec2(u*2.0-time*.0021,clamp(.72+h*.72,.695,.99)),1.65).r;
        float veil = smoothstep(-.011,.043,h)*(1.0-smoothstep(.23,.36,h));
        float cloud = smoothstep(.046,.20,vapour.r+haze*.44)*veil;
        float alignment = dot(d,bearing);
        float glow = exp((alignment-1.0)*14.0);
        vec3 col = mix(low,high,smoothstep(-.085,.32,h));
        #if defined(SKY_RIFT) || defined(SKY_NIGHT) || defined(SKY_FROST)
          col += vapour * vec3(.43,.56,.68)*smoothstep(.03,.21,h)*veil;
          // Keep the constellations motionless while the wisps drift.
          vec3 stars = texture2D(map,vec2(u,clamp(.70+h*.8,.69,.996))).rgb;
          col += vec3(1.3,1.48,1.8)*smoothstep(.32,.85,stars.g)*smoothstep(.04,.13,h)*veil;
        #endif
        #ifdef SKY_RIFT
          vec3 side = normalize(cross(bearing,vec3(0.,1.,0.)));
          vec2 q = vec2(dot(d,side),dot(d,cross(side,bearing)))/max(alignment,.05);
          q.y += .24*q.x;
          float r = length(q*vec2(1.,1.19));
          float phi = atan(q.y,q.x);
          float spin = phi/3.14159265 - time*.022 + log(.03+r)*.7;
          float gas = texture2D(map,vec2(spin,.70+min(.29,r*.54))).r;
          float arms = .5+.5*sin(3.0*phi+log(.016+r)*9.0+gas*5.0-time*.82);
          float disc = smoothstep(.042,.096,r)*(1.0-smoothstep(.083,.55,r));
          float ring = abs(r-.082+gas*.015);
          vec3 nebula = mix(vec3(.23,.032,.63), vec3(.009,.61,.89), arms);
          col += vec3(.07,.02,.19)*(cloud*1.4+haze)*veil;
          col += nebula*(.46+arms*gas*4.0)*disc + sun*.95*exp(-ring*125.0);
          col *= .055+.945*smoothstep(.039,.081,r);
          col += vec3(.018,.16,.23)*exp(-abs(h+.045)*18.0);
          col *= .13+.87*smoothstep(-.29,-.012,h);
        #else
          float halo = exp((alignment-1.0)*94.0);
          float disc = smoothstep(.99815,.99834,alignment);
          #ifdef SKY_CITADEL
            col = mix(col,vec3(.68,.129,.065), .53*cloud*veil);
            col += sun*(.53*glow+.74*halo+disc*1.5);
            col += vec3(1.,.47,.09)*smoothstep(.18,.57,cloud)*(.77-.64*cloud)*veil;
          #elif defined(SKY_EMBER)
            col = mix(col,vec3(.105,.008,.018),.83*cloud*veil);
            col += sun*(.28*glow+.54*halo);
            col = mix(col,vec3(1.,.19,.065)*(.64+cloud*.57),disc);
            col += vec3(1.,.138,.009)*exp(-abs(h-.025)*15.)*(.29+haze*veil);
          #else
            vec3 moon = sun*mix(.66,1.18,smoothstep(.02,.25,h+vapour.r));
            col += sun*(.075*glow+.24*halo);
            col = mix(col,moon,disc);
            col = mix(col,high,(.13+.31*cloud)*veil);
            #ifdef SKY_FROST
              float wave = h-.156-.034*sin(49.0*a+time*.13)-.027*sin(76.0*a-time*.20);
              float curtain = exp(-abs(wave)*14.0)*smoothstep(-.038,.014,wave);
              col += vec3(.011,.28,.195)*curtain*(.2+hills(a+time*.00025,267.0));
            #endif
          #endif
          #if defined(SKY_NIGHT) || defined(SKY_CITADEL)
            col += lanterns(a,h,88.0)+.55*lanterns(a+.247,h,191.0);
          #endif
          if (h < .37) {
            float edge = mountain(a+.039);
            float nearEdge = mountain(a+.535);
            #ifdef SKY_FROST
              float top = edge*.46-.09;
              float front = nearEdge*.30-.108;
              float fluting = hills(a+h*.035,641.0)*.6+hills(a-h*.18,95.0);
              float snow = smoothstep(.02,.095,h+.055*fluting-.051*edge);
              vec3 stone = mix(ridge,vec3(.42,.69,.92),snow*fluting*.58);
            #else
              float top = edge*.256-.064;
              float front = nearEdge*.16-.072;
              vec3 stone = ridge;
            #endif
            vec3 mist = mix(low, sun, .37*glow);
            vec3 slope = mix(stone,mist,.19+.35*glow+.07*cloud);
            col = mix(col,slope,smoothstep(-.001,.002,top-h));
            col = mix(col,mix(ridge,mist,.048+.096*glow),smoothstep(-.001,.002,front-h));
            col = mix(col,mist,.24*exp(-abs(h+.012)*25.0)*(.41+cloud));
            col = mix(ridge*.51,col,smoothstep(-.16,.015,h));
          }
        #endif
        gl_FragColor = vec4(col,1.);
        #include <colorspace_fragment>
      }`,
  });
  const sky = new T.Mesh(new T.SphereGeometry(1,24,12), material);
  sky.name = name;
  sky.frustumCulled = false;
  // Draw behind opaque architecture without shading the hidden sky.
  sky.renderOrder = 1;
  return sky;
}
