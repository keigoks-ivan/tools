// The six facial primitives share the GLB's blend shapes, including lids,
// pupils, and the inner mouth. Drive them together after the body mixer.
// shape: jaw width, chin lift (mm), eye aperture, outer corner rise (mm).
// planes: cheek lift, chin breadth, mouth width and lip fullness.
// nose: width, tip lift and projection. All offsets are millimetres.
const features = {
  violet: { iris: 0x8752be, brow: 0x371a51, focus: .33, smile: .01, soft: 0, blink: 3.73,
    shape: [.98, 2, .86, 1.9], planes: [3.9, .21, 1.04, 1.13], nose: [.96, -.9, -1.8],
    tint: 0xffe4df, lip: 0xa33351, shadow: 0x703d64, browLine: [2, 2.8, .90], mark: 1 },
  azure:  { iris: 0x397bad, brow: 0x23324d, focus: .47, smile: 0, soft: 0, blink: 4.24,
    shape: [1.20, 1, .79, 1.7], planes: [1.3, .66, .95, .86], nose: [1.17, .1, -2.7],
    tint: 0xfee5e2, lip: 0xa45959, shadow: 0x493446, browLine: [1.2, .7, 1.10], mark: 2 },
  amber:  { iris: 0xba5a16, brow: 0x602620, focus: .10, smile: .62, soft: .09, blink: 2.75,
    shape: [1.08, 5, .96, -.25], planes: [2.2, .34, 1.08, .98], nose: [1.03, 1.8, -4.7],
    tint: 0xffd4bd, lip: 0xc2533e, shadow: 0x8e3d2c, browLine: [5, 3.2, .85], mark: 3 },
  jade:   { iris: 0x137e68, brow: 0x173932, focus: .035, smile: .39, soft: .37, blink: 3.22,
    shape: [1.06, 5.5, 1.085, -1.2], planes: [-1.9, .52, .86, 1.08], nose: [.84, 2.7, -5.3],
    tint: 0xffebe3, lip: 0xa95058, shadow: 0x65433c, browLine: [4, 1.7, .75], mark: 0 },
};

// Sculpt all primitives in the same space *after* expression morphs, so
// the liner, eyeball and eyelid keep their contact throughout a blink.
const sculpt = `
  vec3 p = (transformed - vec3(0.,1.5,0.))*1000.;
  float x = abs(p.x);
  float front = smoothstep(16.,41.,p.z);
  float lower = 1.-smoothstep(-30.,38.,p.y);
  float chin = 1.-smoothstep(-44.,-19.,p.y);
  float eye = smoothstep(6.,22.,x)*(1.-smoothstep(62.,83.,x))
    * smoothstep(19.,38.,p.y)*(1.-smoothstep(65.,90.,p.y));
  vec2 cheek = vec2((x-52.)/21.,(p.y-17.)/13.);
  float cheekBone = front*exp(-dot(cheek,cheek));
  float mouth = (1.-smoothstep(17.,35.,x))*(1.-smoothstep(5.,15.,abs(p.y+11.)));
  vec2 bridge = vec2(x/10.,(p.y-13.)/11.);
  float tip = front*exp(-dot(bridge,bridge));
  p.x *= 1.+front*lower*(uShape.x-1.+uPlanes.y*chin*(1.-smoothstep(13.,28.,x)));
  p.x *= 1.+front*mouth*(uPlanes.z-1.)+tip*(uNose.x-1.);
  p.y += front*mouth*(uPlanes.w-1.)*(p.y+11.) + uPlanes.x*cheekBone + tip*uNose.y;
  p.y += front*((uShape.y+(1.2+4.3*uPlanes.y)*exp(-x*x/400.))*chin + eye*((uShape.z-1.)*(p.y-52.)+uShape.w*(x-41.)/22.));
  p.x -= front*eye*sign(p.x)*(x-41.)*.074;
  p.z += front*1.3*chin + tip*uNose.z + (2.+.35*uPlanes.x)*cheekBone;
  transformed = p*.001 + vec3(0.,1.5,0.);
  #include <skinning_vertex>
`;

const irisShader = `
  vec2 p = (bindFace.xy-vec2(sign(bindFace.x)*.0411,1.554))/vec2(.014,.013);
  vec2 pupil = p-uGaze*.36;
  float r = length(p), d = length(pupil);
  float a = atan(pupil.y,pupil.x+.00001);
  float fibre = sin(37.*a+sin(12.*d))*.075 + sin(61.*a+2.*sin(5.*d))*.055;
  fibre *= 1.-smoothstep(.024,.12,fwidth(d));
  float shadow = smoothstep(-.56,.28,p.y);
  vec3 ink = vec3(.005,.003,.013);
  vec3 lens = uIris*(1.12-.95*shadow+fibre);
  float ring = exp(-65.*(d-.59)*(d-.59));
  lens += vec3(.24,.13,.04)*ring*(1.-shadow);
  lens = mix(lens, ink, smoothstep(.70,.96,r));
  lens = mix(ink, lens, smoothstep(.30,.40,d));
  // A cool reflection under the upper eyelid, a narrow lower caustic
  // and two window highlights on the cornea above the moving pupil.
  lens += vec3(.032,.036,.064)*exp(-15.*(p.y-.09)*(p.y-.09));
  float lid = smoothstep(.08,.43,p.y-.09*sign(bindFace.x)*p.x);
  lens = mix(lens,lens*vec3(.34,.27,.43)+vec3(.009,.004,.018),lid);
  float crescent = exp(-220.*(r-.76)*(r-.76)) * smoothstep(.31,.7,-p.y);
  lens += (.17*uIris+vec3(.09,.045,.018))*crescent;
  vec2 window = (p-vec2(-.32,.038))*vec2(1.,1.35);
  float glint = 1.-smoothstep(.085,.162,length(window));
  glint += .68*(1.-smoothstep(.015,.076,length(p-vec2(-.14,.14))));
  glint += .92*(1.-smoothstep(.026,.087,length(p-vec2(.36,-.37))));
  outgoingLight = mix(lens+vec3(1.9,2.05,2.4)*glint,ink,smoothstep(.57,.86,uLid));
  #include <opaque_fragment>
`;

const whiteShader = `
  vec2 p = (vec2(abs(bindFace.x),bindFace.y)-vec2(.042,1.551))/vec2(.021,.011);
  float corner = smoothstep(.49,1.1,abs(p.x));
  float shade = smoothstep(-.36,.91,p.y-.22*p.x);
  outgoingLight *= mix(vec3(.92,.85,.82),vec3(.48,.26,.27),corner)
    * mix(vec3(1.),vec3(.31,.27,.38),shade);
  outgoingLight = mix(outgoingLight,vec3(.028,.012,.020),smoothstep(.53,.84,uLid));
  #include <opaque_fragment>
`;

const skinShader = `
  #include <emissivemap_fragment>
  vec2 p = vec2(abs(bindFace.x),bindFace.y-1.5)*1000.;
  vec2 q = vec2(bindFace.x*1000.,p.y);
  float rim = 1.-abs(dot(normal,normalize(vViewPosition)));
  float cheek = wash(p,vec2(50.,23.),vec2(23.,12.));
  float lid = wash(p,vec2(47.,62.),vec2(26.,9.));
  float lower = wash(p,vec2(42.,40.),vec2(17.,4.));
  float temple = wash(p,vec2(65.,52.),vec2(17.,8.));
  float bridge = wash(p,vec2(0.,27.),vec2(3.,12.));
  float tip = wash(p,vec2(0.,14.),vec2(3.,2.4));
  float plane = wash(p,vec2(38.,29.),vec2(16.,6.));
  float contour = wash(p,vec2(54.,6.),vec2(17.,13.));
  // Use the original lip island: it stretches with the corners of the
  // mouth and separates cleanly on a shout.
  vec2 lip = vec2(abs(vMapUv.x-.5)/.072,(vMapUv.y-.756)/.026);
  float rose = 1.-smoothstep(.68,1.,lip.x*lip.x + lip.y*lip.y + .36*lip.x);
  float light = wash(lip,vec2(.19,.48),vec2(.24,.14));
  float fold = wash(lip,vec2(0.,.04),vec2(.83,.10));
  float alar = wash(p,vec2(0.,7.),vec2(5.8,5.5));
  float front = smoothstep(.024,.043,bindFace.z);
  vec3 tone = uTint*(1.-.4*smoothstep(1.559,1.64,bindFace.y));
  tone *= mix(vec3(1.),vec3(1.,.48,.46),.62*cheek);
  tone *= mix(vec3(1.),uShadow,clamp(lid*.65+temple*.53+lower*.27+contour*.30,0.,.86));
  tone = mix(tone,uLip,rose*.67);
  tone *= 1.-.23*fold;
  if (uMark == 1) {
    tone *= 1.-.92*wash(q,vec2(-54.,32.),vec2(1.35));
  } else if (uMark == 2) {
    vec2 cut = vec2(q.x+.39*(q.y-62.)-59.,q.y-62.);
    tone *= 1.-vec3(.08,.36,.28)*wash(cut,vec2(0.),vec2(.95,19.));
  } else if (uMark == 3) {
    vec2 cell = floor(q/5.);
    float seed = fract(sin(dot(cell,vec2(54.3,76.1)))*438.82);
    vec2 spot = fract(q/5.)-.21-.57*vec2(seed,fract(seed*28.2));
    float speck = (1.-smoothstep(.055,.235,length(spot)))*smoothstep(.50,.92,seed);
    speck *= 1.-smoothstep(1.8,4.2,fwidth(q.x));
    tone *= 1.-vec3(.37,.53,.55)*speck*(cheek+wash(p,vec2(0.,19.),vec2(22.,5.)));
  }
  diffuseColor.rgb *= mix(vec3(1.),tone,front);
  roughnessFactor -= rose*.23 + .17*tip;
  normal = normalize(mix(normal,normalize(vViewPosition),.44*alar+.14*rose));
  totalEmissiveRadiance += vec3(.058,.031,.029)*(1.+rim*rim*1.28);
  totalEmissiveRadiance += front*(vec3(.105,.064,.052)*(.44*plane+.64*bridge+1.4*tip)
    + vec3(.19,.072,.068)*light + vec3(.108,.055,.039)*alar);
`;

export function createHeroFace(T, meshes) {
  const faces = meshes.filter(mesh => mesh.morphTargetDictionary?.Fcl_EYE_Close !== undefined);
  const iris = new T.Color(), gaze = new T.Vector2(), shape = new T.Vector4();
  const planes = new T.Vector4(), nose = new T.Vector3(), closing = { value: 0 };
  const browLine = new T.Vector3(), brow = new T.Color();
  const tint = new T.Color(), lip = new T.Color(), shadow = new T.Color(), mark = { value: 0 };
  let style, time, tension, hurt, smile, voice, closed;
  for (const mesh of faces) {
    const m = mesh.material;
    if (m.side === T.BackSide) continue;
    const part = /EyeIris/.test(m.name) ? 'iris' : /Atelier face skin/.test(m.name) ? 'skin'
      : /EyeWhite/.test(m.name) ? 'white' : /FaceEyeline/.test(m.name) ? 'liner' : /FaceBrow/.test(m.name) ? 'brow' : /FaceMouth/.test(m.name) ? 'mouth' : 'face';
    m.onBeforeCompile = shader => {
      shader.uniforms.uShape = { value: shape };
      shader.uniforms.uNose = { value: nose };
      shader.uniforms.uPlanes = { value: planes };
      shader.uniforms.uLid = closing;
      shader.vertexShader = 'uniform vec4 uShape, uPlanes; uniform vec3 uNose; varying vec3 bindFace;\n' + shader.vertexShader
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nbindFace = position;')
        .replace('#include <skinning_vertex>', part === 'liner'
          ? 'eyePos = (transformed.xy-vec2(0.,1.5))*1000.;\n' + sculpt : sculpt);
      shader.fragmentShader = 'uniform float uLid; varying vec3 bindFace;\n' + shader.fragmentShader;
      if (part === 'iris') {
        shader.uniforms.uIris = { value: iris };
        shader.vertexShader = 'uniform vec2 uGaze;\n' + shader.vertexShader.replace('#include <skinning_vertex>', `
          transformed.xy += .009*uGaze;
          #include <skinning_vertex>
        `);
        shader.uniforms.uGaze = { value: gaze };
        shader.fragmentShader = 'uniform vec3 uIris; uniform vec2 uGaze;\n'
          + shader.fragmentShader.replace('#include <opaque_fragment>', irisShader);
      } else if (part === 'white') {
        shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', whiteShader);
      } else if (part === 'mouth') {
        // Upper and lower teeth occupy the first quadrant of the atlas.
        shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', `
          #ifdef USE_MAP
          float enamel = (1.-step(.5,vMapUv.x))*(1.-step(.5,vMapUv.y));
          vec3 oral = mix(vec3(.055,.004,.016),vec3(.28,.055,.063),smoothstep(.043,.068,bindFace.z));
          outgoingLight = mix(oral,vec3(.59,.45,.42),enamel);
          #endif
          #include <opaque_fragment>
        `);
      } else if (part === 'brow') {
        shader.uniforms.uBrow = { value: brow };
        shader.uniforms.uBrowLine = { value: browLine };
        shader.vertexShader = 'uniform vec3 uBrowLine;\n' + shader.vertexShader.replace('#include <skinning_vertex>', `
          float along = clamp((x-20.)/51.,0.,1.);
          float raise = mix(uBrowLine.x,-2.,along)+uBrowLine.y*sin(along*3.14159);
          transformed.y += raise*.001+(uBrowLine.z-1.)*(position.y-1.581);
          transformed.z += max(0.,raise)*.00023;
          #include <skinning_vertex>
        `);
        shader.fragmentShader = 'uniform vec3 uBrow;\n' + shader.fragmentShader.replace('#include <opaque_fragment>', `
          float taper = smoothstep(.021,.042,abs(bindFace.x));
          float grain = sin((abs(bindFace.x)-bindFace.y*1.1)*4200.);
          diffuseColor.a *= .66+.31*taper;
          outgoingLight = uBrow*(.48+.08*grain);
          #include <opaque_fragment>
        `);
      } else if (part === 'liner') {
        // A thin strip along the closed lid hides the white line where
        // upper and lower lid geometry meet at the end of the blink.
        shader.vertexShader = 'uniform float uLid; varying vec2 eyePos;\n' + shader.vertexShader
          .replace('#include <skinning_vertex>', `
          transformed.z += .0013*uLid;
          float sweep = smoothstep(56.,76.,x)*smoothstep(47.,59.,p.y);
          transformed.y += .002*sweep;
          transformed.x += .002*sign(p.x)*sweep;
          #include <skinning_vertex>
        `);
        shader.fragmentShader = 'varying vec2 eyePos;\n' + shader.fragmentShader.replace('#include <opaque_fragment>', `
          float wing = smoothstep(.038,.062,abs(bindFace.x));
          float along = (abs(eyePos.x)-43.)/25.;
          float closed = (1.-smoothstep(.82,1.,abs(along)))*smoothstep(.68,.98,uLid);
          float seam = (1.-smoothstep(.26,1.34,abs(eyePos.y-41.5-5.*along*along)))*closed*.88;
          float lash = smoothstep(1.544,1.553,bindFace.y);
          diffuseColor.a *= mix(.38,1.,lash);
          diffuseColor.a = max(seam,pow(diffuseColor.a, .84-.22*wing));
          outgoingLight = mix(outgoingLight,vec3(.012,.003,.01),max(seam,.44*wing));
          outgoingLight += vec3(.035,.018,.014)*(1.-lash);
          #include <opaque_fragment>
        `);
      } else if (part === 'skin') {
        shader.uniforms.uTint = { value: tint };
        shader.uniforms.uLip = { value: lip };
        shader.uniforms.uShadow = { value: shadow };
        shader.uniforms.uMark = mark;
        shader.fragmentShader = `
          uniform vec3 uTint, uLip, uShadow;
          uniform int uMark;
          float wash(vec2 p, vec2 origin, vec2 size) {
            vec2 d = (p-origin)/size;
            return exp(-dot(d,d));
          }
        ` + shader.fragmentShader.replace('#include <emissivemap_fragment>', skinShader);
      }
    };
    m.customProgramCacheKey = () => 'atelier-' + part + '-v2';
    m.needsUpdate = true;
  }
  function update(hero, dt) {
    if (!style) return;
    time += dt;
    const action = hero?.action, special = action === 'special';
    const attack = special || action === 'heavy' || action === 'attack' || action === 'airSlash' || action === 'plunge';
    const force = attack ? 1 : action === 'run' ? .24 : 0;
    const pain = action === 'hurt' || action === 'dead';
    const ease = 1 - Math.exp(-dt * 14);
    tension += (force - tension) * ease;
    hurt += ((pain ? 1 : 0) - hurt) * ease;
    smile += ((action === 'win' ? .83 : attack || pain ? 0 : style.smile) - smile) * ease;
    const elapsed = hero?.actionTime || 0;
    const cry = special ? .35 + .29*Math.cos(elapsed*8) : attack ? .37*Math.exp(-64*(elapsed-.16)**2) : 0;
    voice += (cry - voice) * ease;
    const beat = time % style.blink;
    const blink = beat < .174 ? Math.sin(Math.PI*beat/.174)**2 : 0;
    closed += ((action === 'dead' ? 1 : pain ? .85 : 0) - closed) * ease;
    const lid = Math.max(closed, blink*(1-tension));
    closing.value = lid;
    const free = (1-lid)*(1-tension);
    gaze.set(Math.tanh(Math.sin(time*2.1)*3)*.09*free, (-.03 + Math.sin(time*1.3)*.035)*free);
    for (const mesh of faces) {
      const d = mesh.morphTargetDictionary, v = mesh.morphTargetInfluences;
      v[d.Fcl_BRW_Angry] = (style.focus + tension*.51) * (1-hurt);
      v[d.Fcl_BRW_Sorrow] = hurt*.71;
      v[d.Fcl_EYE_Angry] = (style.focus*.8 + tension*.45)*(1-lid);
      v[d.Fcl_EYE_Sorrow] = style.soft*(1-lid)*(1-tension);
      v[d.Fcl_EYE_Close] = lid;
      v[d.Fcl_MTH_Up] = smile*.64;
      v[d.Fcl_MTH_Fun] = smile;
      v[d.Fcl_MTH_Angry] = Math.max(tension*.42,hurt*.68);
      v[d.Fcl_MTH_A] = Math.max(voice,hurt*.24)*(1-closed*closed);
    }
  }
  return {
    apply(id) {
      style = features[id]; iris.setHex(style.iris); shape.fromArray(style.shape);
      planes.fromArray(style.planes); nose.fromArray(style.nose);
      browLine.fromArray(style.browLine); brow.setHex(style.brow);
      tint.setHex(style.tint); lip.setHex(style.lip); shadow.setHex(style.shadow); mark.value = style.mark;
      for (const mesh of faces) if (/FaceBrow/.test(mesh.material.name)) mesh.material.color.setHex(style.brow);
      time = .72; tension = hurt = closed = voice = 0; smile = style.smile;
      update(null, 0);
    },
    update,
  };
}
