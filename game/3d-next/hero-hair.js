import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// Rounded, tapered locks follow the head; a small shader sway moves loose tips.
export function createHairKit(T, source, id, strandTexture = null) {
  const colors = {
    violet: [0x21162f, 0x311f45, 0x43235c], azure: [0x19233b, 0x263853, 0x3a506b],
    amber: [0x40201a, 0x592b1c, 0x73341a], jade: [0x102324, 0x163834, 0x21453e],
  }[id];
  const sheen = new T.Color({ violet: 0xd3aaff, azure: 0xb0d4ff, amber: 0xffb36a, jade: 0x94dec9 }[id]);
  const clock = { value: 0 }, speed = { value: 0 };
  const materials = colors.map(color => {
    const m = new T.MeshPhysicalMaterial({
      color, map: strandTexture,
      side: T.DoubleSide, roughness: .63, specularIntensity: .28, sheen: .08,
      sheenColor: sheen, sheenRoughness: .58, anisotropy: .62, envMapIntensity: .23,
    });
    m.onBeforeCompile = shader => {
      shader.uniforms.uHairTime = clock;
      shader.uniforms.uHairSpeed = speed;
      shader.uniforms.uHairLight = { value: sheen };
      shader.vertexShader = 'uniform float uHairTime, uHairSpeed; attribute vec2 lockData; varying vec4 hair;\n' + shader.vertexShader;
      shader.vertexShader = shader.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
        hair = vec4(uv,lockData);
        float fall = smoothstep(0.0,0.55,1.63-position.y) * smoothstep(0.15,0.22,-position.z);
        float phase = uHairTime*2.1 - fall*3.6 + position.x*6.0;
        float loose = smoothstep(0.076,0.105,abs(position.x)) * smoothstep(0.0,0.18,1.59-position.y);
        float flutter = sin(phase*1.78 + lockData.x*6.28) * (1.0-uv.y);
        transformed.x += (0.044*sin(phase) + 0.009*flutter)*fall*(1.0 + 0.6*uHairSpeed);
        transformed.x += loose*(0.005*sin(phase) + 0.012*uHairSpeed*sign(position.x) + 0.002*flutter);
        transformed.z += (cos(uHairTime*1.7 - fall*2.0)*0.018 - uHairSpeed*0.255 + .008*flutter)*fall;
        transformed.y += uHairSpeed*(0.125+0.018*sin(phase))*fall*fall;
      `);
      shader.fragmentShader = 'uniform vec3 uHairLight; varying vec4 hair;\n' + shader.fragmentShader;
      // Resolve a different narrow crop of the fibre atlas on each ribbon.
      shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>', `
        float edge = min(hair.x,1.-hair.x);
        float thread = hair.x * (18.0 + 43.0*hair.w) + .24*sin(hair.y*10. + hair.z*9.);
        float band = sin(thread) + .45*cos(thread*2.35);
        float fibre = 1. + .145*band*(1.-smoothstep(1.3,4.,fwidth(thread)));
        #ifdef USE_MAP
          vec2 crop = vec2(.22 + .56*hair.z + (hair.x-.5)*(.06+.28*hair.w), .012+.964*hair.y);
          vec4 texel = texture2D(map,crop);
          float value = dot(texel.rgb, vec3(.299,.587,.114));
          fibre *= clamp(.36 + 2.7*sqrt(value), .53, 1.42);
          fibre *= .67 + .33*texel.a;
        #endif
        diffuseColor.rgb *= fibre * (.65 + .35*smoothstep(.0,.36,edge)) * (.86 + .24*hair.z);
      `);
      // Two shifted lobes along the skinned fibre axis form a soft sheen and
      // a narrower secondary reflection that follows the locks as the head turns.
      shader.fragmentShader = shader.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        vec3 eye = normalize(vViewPosition);
        float rim = 1.0-abs(dot(normal,eye));
        #ifdef USE_TANGENT
          vec3 key = normalize(vec3(-.43,.72,.65));
          vec3 sweep = normalize(eye+key);
          float shift = dot(normalize(vTangent),sweep) + .05*(hair.z-.5) + .18*(fibre-1.);
          float echo = shift+.167;
          float gloss = exp(-shift*shift*76.) + .33*exp(-echo*echo*272.);
          float gather = (.31+.69*smoothstep(.0,.32,edge))*smoothstep(-.12,.57,dot(normal,key));
          totalEmissiveRadiance += uHairLight * (gloss * gather * fibre * .119);
        #endif
        totalEmissiveRadiance += uHairLight * (.105*rim*rim*rim*fibre);
      `);
    };
    m.customProgramCacheKey = () => 'atelier-hair-strands-v4';
    return m;
  });
  const geometries = [[], [], []], center = new T.Vector3(0, 1.595, -0.025);
  const headIndex = source.skeleton.bones.findIndex(b => b.name === 'J_Bip_C_Head');
  source.updateMatrixWorld(true);
  function skin(g) {
    const position = g.attributes.position, indices = [], weights = [];
    for (let i = 0; i < position.count; i++) {
      indices.push(headIndex, 0, 0, 0); weights.push(1, 0, 0, 0);
    }
    g.setAttribute('skinIndex', new T.Uint16BufferAttribute(indices, 4)); g.setAttribute('skinWeight', new T.Float32BufferAttribute(weights, 4));
    return g;
  }
  // Carry a frame along each spline. A projected radial normal on its own
  // can flip abruptly when a lock curls back toward the centre of the head.
  let sequence = 0;
  function lock(points, width, shade, rows = 18, axis = null) {
    const seed = (++sequence * .618033989) % 1;
    const curve = new T.CatmullRomCurve3(points.map(p => new T.Vector3(...p)));
    const sides = width < .003 ? 1 : width < .012 ? 3 : 5;
    const positions = [], tangents = [], uvs = [], data = [], indices = [];
    const normal = new T.Vector3(), across = new T.Vector3(), guide = new T.Vector3();
    for (let r = 0; r <= rows; r++) {
      const t = r / rows, p = curve.getPoint(t), tangent = curve.getTangent(t);
      if (axis) guide.set(...axis);
      else guide.subVectors(p,center);
      guide.addScaledVector(tangent,-guide.dot(tangent)).normalize();
      if (!r) normal.copy(guide);
      else {
        normal.addScaledVector(tangent,-normal.dot(tangent)).normalize();
        if (guide.dot(normal)<0) guide.negate();
        normal.lerp(guide,.28).normalize();
      }
      across.crossVectors(tangent,normal).normalize();
      const root = .01 + .99*T.MathUtils.smoothstep(t,0,.20);
      const tip = 1.002 - T.MathUtils.smoothstep(t,.52+.13*seed,1);
      const radius = width * root * tip * (.68+.38*Math.sin(t*Math.PI));
      for (let s = 0; s <= sides; s++) {
        const u = s/sides, x = 1-2*u;
        const arch = (1-x*x)*(.22+.07*seed);
        const v = p.clone().addScaledVector(across,radius*x).addScaledVector(normal,radius*arch);
        positions.push(v.x,v.y,v.z);
        tangents.push(tangent.x,tangent.y,tangent.z,1);
        uvs.push(u,1-t); data.push(seed,Math.min(1,width/.032));
        if (r < rows && s < sides) {
          const n = r*(sides+1) + s;
          indices.push(n,n+sides+1,n+1,n+1,n+sides+1,n+sides+2);
        }
      }
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
    g.setAttribute('tangent', new T.Float32BufferAttribute(tangents, 4));
    g.setAttribute('uv', new T.Float32BufferAttribute(uvs, 2));
    g.setAttribute('lockData', new T.Float32BufferAttribute(data, 2));
    g.setIndex(indices); g.computeVertexNormals(); geometries[shade].push(skin(g));
  }
  // A continuous hairline under the locks avoids a staircase of cut
  // triangles when the portrait camera passes the ears.
  const scalp = new T.SphereGeometry(1, 48, 22, 0, 2 * Math.PI, 0, 2.36);
  const { position, uv } = scalp.attributes;
  for (let i = 0; i < position.count; i++) {
    const azimuth = uv.getX(i) * Math.PI * 2;
    const rise = T.MathUtils.smoothstep(Math.sin(azimuth), -.15, .79);
    const theta = (1 - uv.getY(i)) * (2.32 - 1.22 * rise);
    const radius = Math.sin(theta);
    position.setXYZ(i, -.107 * radius * Math.cos(azimuth), 1.591 + .133 * Math.cos(theta), -.025 + .091 * radius * Math.sin(azimuth));
  }
  scalp.computeVertexNormals();
  const foundation = skin(scalp);
  // Sweep the temples upward and gather the nape at the tie. The part and
  // direction of the fringe follow each character's headpiece.
  const part = { violet: -.048, amber: .038, jade: -.011, azure: .046 }[id];
  const bias = id === 'jade' ? .118 : 0;
  for (const side of [-1,1]) {
    // The nape and temple locks share one fan. Keep the roots slightly
    // inside the hairline and comb them diagonally into the tie.
    for (let i=0; i<21; i++) {
      const a = (i+.23)/21*2.73-Math.PI*.5;
      const x = Math.cos(a), z = Math.sin(a), top = Math.max(0,z);
      const points = [[side*.078*x,1.486+.144*top+.013*Math.sin(i*2.03),-.051+.052*z],
        [side*.102*x,1.523+.121*top+.007*Math.sin(i*2.1),-.032+.085*z],
        [side*.113*x,1.578+.111*top,-.029+.106*z],
        [side*.109*x,1.631+.086*top,-.045+.092*z],
        [side*.086*x,1.666+.052*top,-.083+.054*z],
        [side*.042*x+bias*.18,1.672+.029*z,-.125+.025*z],
        [bias*.31,1.678,-.151]];
      lock(points,.017+.003*Math.cos(i*2.3),i%3,18);
      if (i%3===0) lock(points.map(([x,y,z],k) => [x+side*.007*Math.sin(k*.75),y+.003,z-.004]),.0011,2);
    }
    for (let i=0; i<6; i++) {
      const t = i / 5;
      lock([[side*.065,1.646,-.093], [side*.107,1.582,-.018-.029*t],
        [side*.098,1.53,-.006-.048*t], [side*.077,1.469+.022*t,-.028-.055*t]],
        .009-.003*t, i%3, 16);
    }
    // Wisps along the ear and nape soften the pulled-back hairline.
    for (let i=0; i<8; i++) {
      const a = i/7*Math.PI*.48, x = Math.cos(a), z = -Math.sin(a);
      lock([[side*.029,1.669,-.112],[side*.096*x,1.639,-.052+z*.088],
        [side*.117*x,1.582,-.033+z*.109],[side*.107*x,1.522,-.031+z*.102],
        [side*(.071*x+.009),1.452+.024*Math.sin(i*2.41),-.04+z*.064]],.00165+.0008*Math.sin(i),1+i%2,15);
    }
    // A continuous swept layer closes the crown between fringe and knot.
    for (let i=0; i<7; i++) {
      const t=i/6, x=side*t;
      lock([[part*.55,1.701,.033], [x*.068,1.73-.028*t*t,.007],
        [x*.087,1.718-.043*t*t,-.049], [x*.074,1.689-.038*t*t,-.091],
        [x*.027+bias*.2,1.678,-.138]],.019,i%3,20);
    }
    // A narrow travelling curl follows the outer sweep over each temple.
    for (let i=0; i<4; i++) {
      const h = i*.004;
      lock([[side*.031,1.711,-.03],[side*.062,1.718-h,.021],
        [side*.079,1.688-h,.057],[side*.101,1.651-h,.048],
        [side*.115,1.626-h,.005],[side*.111,1.627-h,-.048],
        [side*.082,1.646-h,-.105]], i===0 ? .0065 : .0017,1+i%2,23);
    }
    // Long curtain sections curve in toward the cheek, then trail outward.
    const length = { violet: .141, azure: .107, jade: .152, amber: .092 }[id];
    for (let i=0; i<5; i++) {
      const t = i/4, fall = length*(1-.31*t)+.012*Math.sin(i*2.9+side);
      const strand = [[side*.063,1.693,.008],
        [side*(.089+.015*t),1.647,.05-.031*t],
        [side*(.098+.019*t),1.585,.047-.042*t],
        [side*(.091+.025*t),1.551-fall*.38,.065-.047*t],
        [side*(.087+.024*t),1.55-fall*.82,.058-.043*t],
        [side*(.113+.016*t),1.54-fall,.036-.056*t]];
      lock(strand,.007+.003*(1-t),i%3,22,[side*.67,0,.74]);
      lock(strand.map(([x,y,z],k) => [x+side*.012*Math.sin(k*1.6+i),y-.01*t,z+.011]),.0019+.0006*t,2,20);
    }
  }

  // Sweep the fringe sideways above the brows. Split the ends into curved
  // wisps so the silhouette doesn't converge on a row of straight points.
  for (const side of [-1,1]) {
    const count = Math.round(8 - side*part*75);
    for (let i=0; i<count; i++) {
      const t = i/(count-1), wave = Math.sin(i*1.92 + side);
      const x = part*(1-t) + side*.092*t;
      const split = { violet: .042, azure: .018, amber: .047, jade: .059 }[id];
      const endX = x + side*(1-t)*split + wave*.004;
      const temple = T.MathUtils.smoothstep(Math.abs(endX),.064,.094);
      const endY = { violet: 1.593, azure: 1.615, amber: 1.598, jade: 1.6 }[id] + .01*wave - .032*temple;
      const fan = endX-x, lift = (id === 'azure' ? 1.685 : 1.674)-.016*t;
      const rootX = .25*part + .66*x;
      const z = (id === 'azure' ? .09 : .099)-.045*t*t;
      const arc = [[rootX*.51,1.703,-.051],
        [rootX,1.73-.025*t*t+.002*wave,.003],
        [rootX*.65+x*.35,1.712-.031*t,.056-.012*t*t],
        [x-side*.006*(1-t),lift+.004*wave,z-.011],
        [x+fan*.14,lift*.67+endY*.33,z+.004*wave],
        [x+fan*(.71+.14*wave)+.002*side*temple,lift*.35+endY*.65,z-.004-.007*temple],
        [endX,endY,z-.014+.004*wave-.013*temple]];
      lock(arc,.017+.002*wave,i%3,26);
      for (let j=0; j<3; j++) {
        const drift = Math.cos(i*2.71 + j*1.73);
        const wisp = arc.slice(1).map(([x,y,z],k) => [
          x+side*(.007*(j-1+temple)+.003*Math.sin(i+k*1.4+j)), y-k*.0012*(1+drift-temple), z+.005+.002*drift-.009*temple]);
        lock(wisp,j===1 ? .0019 : .00085,1+j%2,14);
      }
    }
  }
  if (id === 'azure') {
    for (let i=0; i<14; i++) {
      const a = i/14*Math.PI*2;
      const points = Array.from({length: 9},(_,k)=>{
        const turn = k*Math.PI/4, radius = .036+.017*Math.sin(turn), coil = a+turn*.27;
        return [radius*Math.cos(coil),1.681+radius*.71*Math.sin(coil),-.136+.034*Math.cos(turn)];
      });
      lock(points,.016,i%3,28);
    }
  } else {
    const length = id === 'violet' ? .67 : id === 'jade' ? .50 : .35;
    // Let broad locks cross and twist around one another. Loose fibres
    // describe the outer silhouette without needing transparent draw calls.
    for (let i=0; i<28; i++) {
      const a = i/28*Math.PI*2, x = Math.cos(a), z = Math.sin(a);
      const curl = Math.sin(i*2.17), fan = Math.sin(i*1.71);
      const drop = length*(.97+.085*fan+.091*curl);
      const path = [[x*.018,1.664+z*.011,-.105],
        [x*.021+bias*.23,1.697+z*.022,-.153],
        [x*.034+bias*.43,1.704+z*.024,-.196],
        [x*.052+bias*.72,1.657+z*.026,-.245-z*.022],
        [x*.065+bias+.002*curl,1.687-drop*.33,-.27-.041*z],
        [x*.058+bias+.003*fan-.018,1.687-drop*.57,-.286-.04*z+.002*curl],
        [x*.072+bias+.012*curl,1.692-drop*.81,-.269-.043*z],
        [x*.082+bias+.052*curl+.03,1.694-drop,-.28+.069*fan]];
      lock(path,.019+.003*curl,i%3,29,[x,z*.7,-z]);
      const flyaway = path.map(([px,py,pz],k)=>[px+.013*Math.sin(k*.93+a)+x*.014,py+.015*curl,pz-.018*Math.sin(k+a)-z*.012]);
      lock(flyaway,i%3===0 ? .0038 : .0011,1+i%2,23);
    }
  }
  const group = new T.Group(); group.name = `${id}_atelier_hair`;
  // Keep the roots attached while the tail lifts into the slipstream, then
  // settles gradually after a dash. Ignore teleports and character changes.
  const here = new T.Vector3(), previous = new T.Vector3(), scale = new T.Vector3();
  group.userData.updateHair = (seconds, root) => {
    const dt = seconds - clock.value;
    clock.value = seconds;
    if (!root || id === 'azure') return;
    root.getWorldPosition(here);
    const distance = here.distanceTo(previous) / (root.getWorldScale(scale).y || 1);
    if (dt <= 0 || dt > 0.4 || distance > 2) speed.value = 0;
    else speed.value += (Math.min(1, distance / (dt * 6)) - speed.value) * (1 - Math.exp(-dt * 9));
    previous.copy(here);
  };
  for (let i = 0; i < 3; i++) {
    const geometry = mergeGeometries(geometries[i]);
    const mesh = new T.SkinnedMesh(geometry, materials[i]); mesh.name = `${id}_hair_locks_${i}`;
    mesh.applyMatrix4(source.matrix); mesh.bind(source.skeleton, source.bindMatrix.clone()); mesh.frustumCulled = false; group.add(mesh);
    geometries[i].forEach(g => g.dispose());
  }
  const base = new T.SkinnedMesh(foundation, new T.MeshStandardMaterial({ color: colors[0], roughness: 0.91 }));
  base.name = `${id}_hair_foundation`; base.applyMatrix4(source.matrix); base.bind(source.skeleton, source.bindMatrix.clone()); base.frustumCulled = false; group.add(base);
  return group;
}

export function createHeroEnvironment(T, renderer) {
  const studio = new T.Scene(); studio.background = new T.Color(0x30313b);
  const panels = [[0, 5, 0, 4, 1, 5], [-4, 1, 1, 1, 4, 2], [4, 2, -1, 1, 3, 2], [0, 1, -5, 5, 3, 1], [-2, 2.5, 4, 1.5, 4, 0.3], [2, 1.2, 5, 0.7, 2, 0.3]];
  for (const [x, y, z, sx, sy, sz] of panels) {
    const mesh = new T.Mesh(new T.BoxGeometry(sx, sy, sz), new T.MeshBasicMaterial({ color: 0xd5dde3 })); mesh.position.set(x, y, z); studio.add(mesh);
  }
  const pmrem = new T.PMREMGenerator(renderer), target = pmrem.fromScene(studio, 0.02);
  pmrem.dispose(); studio.traverse(o => { if (o.isMesh) { o.geometry.dispose(); o.material.dispose(); } });
  return target;
}
