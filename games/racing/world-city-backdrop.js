import * as THREE from 'three';

// Bearings follow the game's north (+Z), east (+X) convention. Routes are adapted,
// so these are geographic horizons rather than surveyed street panoramas.
export const CITY_BACKDROP_PROFILES = Object.freeze({
  taipei: { bearing: 0, span: 100, baseline: 0.39, skyStart: 0.65, land: '#738c7c', ridges: [[65, 24, 290], [110, 28, 370], [155, 25, 240], [340, 24, 120]] },
  kualalumpur: { bearing: 210, span: 64, baseline: 0.29, skyStart: 0.4, land: '#779386', ridges: [[35, 42, 125], [92, 24, 70]] },
  kobe: { bearing: 0, span: 75, baseline: 0.42, skyStart: 0.76, land: '#74887f', ridges: [[310, 26, 340], [355, 28, 420], [35, 25, 315]] },
  london: { bearing: 45, span: 98, baseline: 0.24, skyStart: 0.49, land: '#8d998a', ridges: [[275, 60, 32], [25, 45, 20]] },
  sydney: { bearing: 90, span: 88, baseline: 0.25, skyStart: 0.45, land: '#7c968e', ridges: [[40, 28, 54], [92, 22, 36], [280, 28, 46]] },
  goldcoast: { bearing: 90, span: 95, baseline: 0.41, skyStart: 0.57, land: '#819d86', ridges: [[55, 25, 220], [90, 22, 295], [135, 28, 160]] },
  melbourne: { bearing: 0, span: 108, baseline: 0.596, skyStart: 0.55, land: '#8b9b8b', ridges: [[82, 27, 68], [128, 28, 38], [290, 40, 22]] },
  paris: { bearing: 0, span: 135, baseline: 0.7, skyStart: 0.74, land: '#9caa98', ridges: [[10, 48, 36], [260, 45, 22]] },
  prague: { bearing: 270, span: 126, baseline: 0.604, skyStart: 0.63, land: '#8b9b87', ridges: [[250, 22, 105], [290, 29, 90], [60, 34, 65]] },
  newcastle: { bearing: 0, span: 15, baseline: 0.14, skyStart: 0.62, land: '#879b8b', ridges: [[325, 34, 44], [40, 42, 35], [180, 55, 18]] },
  bangkok: { bearing: 0, span: 128, baseline: 0.705, skyStart: 0.76, land: '#8f9c8d', ridges: [[75, 65, 12], [285, 65, 10]] },
  sanfrancisco: { bearing: 0, span: 105, baseline: 0.44, skyStart: 0.51, land: '#899991', ridges: [[0, 23, 210], [40, 22, 130], [225, 21, 220], [92, 30, 70]] },
  newyork: { bearing: 0, span: 118, baseline: 0.323, skyStart: 0.46, land: '#9aa6a1', ridges: [[280, 60, 13], [100, 60, 12]] },
  vancouver: { bearing: 0, span: 145, baseline: 0.25, skyStart: 0.47, land: '#6f8586', ridges: [[320, 19, 70], [352, 16, 100], [22, 17, 90], [58, 22, 70]] },
  hanoi: { bearing: 0, span: 118, baseline: 0.75, skyStart: 0.78, land: '#829987', ridges: [[60, 50, 24], [225, 65, 21]] },
  lisbon: { bearing: 0, span: 130, baseline: 0.55, skyStart: 0.65, land: '#99a388', ridges: [[335, 26, 125], [35, 28, 108], [180, 60, 38]] },
  marseille: { bearing: 180, span: 136, baseline: 0.38, skyStart: 0.53, land: '#97a698', ridges: [[80, 28, 245], [135, 27, 160], [270, 32, 82]] },
  nice: { bearing: 270, span: 115, baseline: 0.46, skyStart: 0.53, land: '#8a9c8b', ridges: [[345, 22, 199], [28, 22, 248], [72, 26, 173]] },
  warwick: { bearing: 0, span: 13, baseline: 0.31, skyStart: 0.71, land: '#889d80', ridges: [[40, 55, 31], [190, 48, 24], [290, 42, 29]] },
});

const radians = degrees => THREE.MathUtils.degToRad(degrees);
const angleDistance = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
function geographyGeometry(profile, mobile) {
  // Two independent ridgelines, sharing a single draw. The nearer one is
  // broken into foothills and sits in front of the edges of the photo arc.
  const segments = mobile ? 72 : 128, positions = [], colors = [], indices = [], uv = [];
  const phase = profile.ridges.reduce((sum, [bearing, width, peak]) => sum + bearing * .017 + width * .013 + peak * .003, 0);
  for (const near of [false, true]) {
    const radius = near ? 1440 : 2050;
    const low = new THREE.Color(profile.land).lerp(new THREE.Color('#aebbbb'), near ? .16 : .52);
    const high = new THREE.Color(profile.land).lerp(new THREE.Color('#829aa7'), near ? .08 : .43);
    for (let i = 0; i <= segments; i++) {
      const angle = i / segments * Math.PI * 2;
      let relief = 0;
      for (const [bearing, width, peak] of profile.ridges) {
        const delta = angleDistance(angle, radians(bearing));
        relief += Math.exp(-((delta / radians(width)) ** 2)) * peak;
      }
      const detail = Math.sin(angle*7+phase)*.11 + Math.sin(angle*19-phase)*.062 + Math.cos(angle*43+phase)*.041;
      // Leave the centre of the photographed sector and open sea unobstructed.
      const offAxis = Math.abs(angleDistance(angle,radians(profile.bearing))) / radians(profile.span/2);
      const opening = THREE.MathUtils.smoothstep(offAxis,.55,1.08);
      const height = near ? 4 + relief * (.28 + .11*Math.cos(11*angle) - detail)*opening : 8 + relief*(1+detail);
      const k = positions.length/3;
      for (const [y, tint] of [[-45,low],[height,high]]) {
        positions.push(Math.sin(angle)*radius,y,Math.cos(angle)*radius);
        colors.push(tint.r,tint.g,tint.b);
        uv.push(i/segments,(y+45)/(height+45));
      }
      if (i < segments) indices.push(k,k+1,k+2,k+1,k+3,k+2);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  geometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  geometry.setIndex(indices); geometry.computeBoundingSphere();
  return geometry;
}

// Keep the relief in world space so the folds stay on the hillside in turns.
function ridgeLighting(shader) {
  shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 ridgePosition;')
    .replace('#include <begin_vertex>', '#include <begin_vertex>\nridgePosition = position;');
  shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>
    varying vec3 ridgePosition;
    float ridgeGrain(vec2 xy) {
      vec2 p = floor(xy), f = smoothstep(vec2(0.),vec2(1.),fract(xy));
      vec4 n = fract(sin(dot(p,vec2(12.23,47.71))+vec4(0.,12.23,47.71,59.94))*4358.43);
      return mix(mix(n.x,n.y,f.x),mix(n.z,n.w,f.x),f.y)-.5;
    }`).replace('#include <color_fragment>', `#include <color_fragment>
    vec2 hillside = vec2(atan(ridgePosition.x,ridgePosition.z)*1840.,ridgePosition.y);
    hillside.x += .42*hillside.y;
    float folds = .46*ridgeGrain(hillside/vec2(72.,147.))+.32*ridgeGrain(hillside/23.)+.22*ridgeGrain(hillside/5.);
    diffuseColor.rgb *= 1.+folds;
  `);
}
function photoGeometry(profile, aspect, mobile) {
  const radius = 1850, span = radians(profile.span), height = Math.min(940, radius * span / aspect), bottom = 5 - profile.baseline * height;
  const segments = mobile ? 32 : 64, positions = [], uvs = [], indices = [];
  for (let i = 0; i <= segments; i++) {
    const u = i / segments, angle = radians(profile.bearing) + (u - .5) * span;
    for (const [y, v] of [[bottom, 0], [bottom + height, 1]]) { positions.push(Math.sin(angle) * radius, y, Math.cos(angle) * radius); uvs.push(1 - u, v); }
    if (i < segments) { const a = i * 2; indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  }
  const geometry = new THREE.BufferGeometry(); geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3)); geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2)); geometry.setIndex(indices); geometry.computeBoundingSphere();
  return geometry;
}

export async function createCityBackdrop({ city, scene, mobile = false, season, resourcesOwnedByWorld = false, textureLoader = new THREE.TextureLoader() } = {}) {
  const profile = CITY_BACKDROP_PROFILES[city];
  if (!profile) return null;
  if (!scene?.isScene) throw new TypeError('City backdrop requires a Three scene');
  const group = new THREE.Group(); group.name = `${city} real geographic horizon`;
  const geometry = new Set(), materials = new Set(), textures = new Set();
  const geographicMaterial = new THREE.MeshBasicMaterial({ vertexColors: true, fog: true }); materials.add(geographicMaterial);
  geographicMaterial.onBeforeCompile = ridgeLighting;
  const geographicGeometry = geographyGeometry(profile, mobile); geometry.add(geographicGeometry);
  const geography = new THREE.Mesh(geographicGeometry, geographicMaterial); geography.name = `${city} original geographic silhouette`; group.add(geography);
  let mode = 'original-geography';
  if (profile.photograph !== false) try {
    const texture = await textureLoader.loadAsync(new URL(`./assets/city-photos/${city}.webp`, import.meta.url).href); textures.add(texture);
    const width = texture.image?.width, height = texture.image?.height;
    if (!(width > 0 && height > 0 && width <= 2048 && height <= 1600)) throw new RangeError('City photo exceeded its decoded texture budget');
    texture.colorSpace = THREE.SRGBColorSpace; texture.anisotropy = mobile ? 2 : 4;
    const photoMaterial = new THREE.MeshBasicMaterial({ map: texture, transparent: true, opacity: season?.sky === 'cloudy' ? .91 : 1, depthWrite: false, fog: true, color: season?.sky === 'cloudy' ? '#e2ebf1' : '#fffdf8' });
    // Each shot has its own shoreline and sky height. Use the local sky
    // colour to blend around towers while retaining their dark silhouettes.
    photoMaterial.onBeforeCompile = shader => {
      shader.uniforms.citySkyStart = { value:profile.skyStart };
      shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 cityHorizonUv;').replace('#include <uv_vertex>', '#include <uv_vertex>\ncityHorizonUv = uv;')
        .replace('#include <fog_vertex>', '#include <fog_vertex>\n#ifdef USE_FOG\n vFogDepth *= .52;\n#endif');
      shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 cityHorizonUv;\nuniform float citySkyStart;').replace('#include <alphamap_fragment>', `#include <alphamap_fragment>
        vec3 skySample = texture2D(map, vec2(cityHorizonUv.x, .94)).rgb;
        float skyZone = smoothstep(citySkyStart-.037, citySkyStart+.091, cityHorizonUv.y);
        float air = 1.-smoothstep(.105,.39,length(sampledDiffuseColor.rgb-skySample));
        diffuseColor.a *= 1.-skyZone * mix(.18,1.,air);
        diffuseColor.a *= smoothstep(0., .077, min(cityHorizonUv.x,1.-cityHorizonUv.x));
        diffuseColor.a *= smoothstep(0., .12, cityHorizonUv.y) * (1. - smoothstep(.68, .98, cityHorizonUv.y));
      `);
    };
    photoMaterial.customProgramCacheKey = () => 'city-photographic-horizon-v3'; materials.add(photoMaterial);
    const photo = photoGeometry(profile, width / height, mobile); geometry.add(photo);
    const mesh = new THREE.Mesh(photo, photoMaterial); mesh.name = `${city} licensed real photograph`; mesh.renderOrder = -1; group.add(mesh); mode = 'licensed-photograph';
  } catch (error) {
    // A failed photograph never prevents driving or substitutes another city's view.
    for (const texture of textures) texture.dispose(); textures.clear(); group.userData.photoUnavailable = true;
  }
  group.userData.city = city; group.userData.mode = mode; scene.add(group);
  let disposed = false;
  return {
    group, mode,
    dispose() {
      if (disposed) return; disposed = true; group.removeFromParent();
      if (!resourcesOwnedByWorld) { geometry.forEach(value => value.dispose()); materials.forEach(value => value.dispose()); textures.forEach(value => value.dispose()); }
    },
  };
}
