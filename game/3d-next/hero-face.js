// All six primitives share the GLB's expression targets. Sculpt them together
// in bind-space millimetres, after the expression and before the head turns.
// shape: jaw scale, chin lift, lid aperture, outer canthus rise.
// planes: cheek lift, chin breadth, mouth width, lip fullness.
// nose: nasal width, tip lift and bridge depth. Orbit: spacing, width, depth.
const features = {
  violet: { iris: 0x68434c, brow: 0x321d22, focus: .25, smile: .015, soft: 0, blink: 3.73,
    shape: [.99, -10.5, .62, .94], planes: [3.4, .245, 1.25, 1.13], nose: [1.36, -1.65, 3.1], orbit: [35.4, .714, 2.9],
    tint: 0xffeee8, lip: 0xa33346, shadow: 0x824544, browLine: [.3, 2.7, .98], mark: 1 },
  azure:  { iris: 0x414b50, brow: 0x241e21, focus: .34, smile: 0, soft: 0, blink: 4.24,
    shape: [1.14, -13.8, .57, .65], planes: [4.8, .51, 1.24, .87], nose: [1.53, -2.45, 4.7], orbit: [34.6, .685, 3.7],
    tint: 0xf9e6db, lip: 0xa85149, shadow: 0x78514f, browLine: [-.1, .42, 1.13], mark: 2 },
  amber:  { iris: 0x7d4d25, brow: 0x49261d, focus: .075, smile: .24, soft: .06, blink: 2.75,
    shape: [1.035, -6.7, .68, .5], planes: [1.6, .36, 1.24, .99], nose: [1.36, .55, 2.1], orbit: [36.1, .73, 1.55],
    tint: 0xffe1ce, lip: 0xb54832, shadow: 0x915548, browLine: [1.1, 3.2, 1.01], mark: 3 },
  jade:   { iris: 0x46564a, brow: 0x332526, focus: .025, smile: .17, soft: .23, blink: 3.22,
    shape: [.97, -10.6, .66, -.34], planes: [2.1, .27, 1.14, 1.2], nose: [1.24, -.65, 2.55], orbit: [36.3, .69, 2.25],
    tint: 0xfff1ea, lip: 0xa74a50, shadow: 0x82514f, browLine: [.2, 1.75, .96], mark: 0 },
};

const sculpt = `
  // Restrain the source's exaggerated smile at the lip corners, including
  // the inside of the mouth. Keep cheeks and eyelids free to move.
  vec2 bind = vec2(abs(position.x),position.y-1.5)*1000.;
  float corner = smoothstep(6.,16.,bind.x)*(1.-smoothstep(25.,36.,bind.x));
  float smile = uSmile*corner*(1.-smoothstep(5.,15.,abs(bind.y+11.)));
  transformed.xy = mix(transformed.xy,position.xy,vec2(.54,.35)*smile);
  vec3 p = (transformed - vec3(0.,1.5,0.))*1000.;
  float x = abs(p.x), side = sign(p.x);
  float front = smoothstep(10.,34.,p.z);
  float jaw = 1.-smoothstep(-30.,34.,p.y);
  float chin = (1.-smoothstep(-37.,-15.,p.y))*(1.-smoothstep(12.,34.,x));
  float eye = smoothstep(5.,17.,x)*(1.-smoothstep(68.,94.,x))
    * smoothstep(20.,35.,p.y)*(1.-smoothstep(73.,102.,p.y));
  vec2 cheek = vec2((x-49.)/23.,(p.y-24.)/17.);
  float cheekBone = exp(-dot(cheek,cheek));
  float mouth = (1.-smoothstep(16.,38.,x))*(1.-smoothstep(6.,17.,abs(p.y+11.)));
  vec2 bridge = vec2(x/8.3,(p.y-29.)/18.);
  vec2 wing = vec2((x-7.5)/5.5,(p.y-11.)/7.);
  float ridge = uNose.z*exp(-dot(bridge,bridge));
  float alar = 2.0*exp(-dot(wing,wing));
  float tip = (1.-smoothstep(5.,19.,x))*(1.-smoothstep(4.,18.,abs(p.y-12.)));
  float socket = (x-uOrbit.x-(x-41.1)*uOrbit.y)*eye;
  float orbitDepth = uOrbit.z*exp(-pow(abs(p.y-51.)/15.,2.));
  float lengthen = 1.-smoothstep(-44.,22.,p.y);
  float taper = smoothstep(23.,71.,x)*(1.-smoothstep(7.,61.,p.y));
  // Move eye whites, lids and brows together along the curve of the skull.
  float width = (uShape.x-1.)*jaw+uPlanes.y*chin+(uPlanes.z-1.)*mouth+(uNose.x-1.)*tip;
  p.x += front*side*(x*width - socket - 4.1*taper);
  p.y += front*(uShape.y*lengthen + uPlanes.x*cheekBone + uNose.y*tip
    + (uPlanes.w-1.)*mouth*(p.y+11.) + (1.0+2.6*exp(-x*x/112.))*chin
    + eye*((uShape.z-1.)*(p.y-52.)+uShape.w*(x-41.)/22.));
  p.z += front*(7.4*chin + ridge + alar - 3.35*tip*exp(-x*x/16.) + (2.+.45*uPlanes.x)*cheekBone
    + .38*socket - eye*orbitDepth);
  #if defined(USE_SKINNING) && !defined(FLAT_SHADED)
    // Compensate the original smooth normals for the new bridge and cheek slopes.
    vec2 slope = 2.*(ridge*bridge/vec2(8.3,18.)+alar*wing/vec2(5.5,7.)
      +(2.+.45*uPlanes.x)*cheekBone*cheek/vec2(23.,17.));
    slope.y -= 2.*eye*orbitDepth*(p.y-52.)/225.;
    vNormal = normalize(normalize(vNormal) + normalMatrix*mat3(skinMatrix)*vec3(slope*vec2(side,1.),0.)*front*.40);
  #endif
  transformed = p*.001 + vec3(0.,1.5,0.);
  #include <skinning_vertex>
`;

const irisShader = `
  // The iris cap also covers part of the sclera. Feather its circumference
  // inside that cap and keep the pupil circular through different lid shapes.
  vec2 p = (bindFace.xy-vec2(sign(bindFace.x)*.0411,1.5547)) * vec2(uOrbit.y,uShape.z) / .00855;
  float d = length(p);
  float a = atan(p.y,p.x+.00001);
  float fibre = sin(37.*a+sin(12.*d))*.17 + sin(61.*a+2.*sin(5.*d))*.13;
  fibre *= 1.-smoothstep(.03,.16,fwidth(d));
  float shadow = smoothstep(-.65,.35,p.y);
  vec3 ink = vec3(.006,.003,.005);
  vec3 lens = uIris*(.73-.52*shadow+fibre);
  lens += vec3(.055,.022,.006)*exp(-68.*(d-.53)*(d-.53));
  lens = mix(lens, ink, smoothstep(.71,.99,d));
  lens = mix(ink, lens, smoothstep(.42,.48,d));
  lens += vec3(.027,.025,.028)*exp(-11.*(p.y-.23)*(p.y-.23));
  vec2 window = (p-vec2(-.32,.12)+uGaze*.46)*vec2(1.,1.3);
  float glint = 1.-smoothstep(.06,.155,length(window));
  glint += .53*(1.-smoothstep(.015,.095,length(window-vec2(.22,-.04))));
  glint += .35*(1.-smoothstep(.015,.103,length(p-vec2(.39,-.47))));
  diffuseColor.a *= 1.-smoothstep(.91,1.055,d);
  outgoingLight = mix(lens+vec3(1.4,1.5,1.7)*glint,ink,smoothstep(.5,.86,uLid));
  #include <opaque_fragment>
`;

const whiteShader = `
  vec2 p = (vec2(abs(bindFace.x),bindFace.y)-vec2(.042,1.551))/vec2(.021,.011);
  float corner = smoothstep(.29,1.02,abs(p.x));
  float shade = smoothstep(-.54,.65,p.y-.09*p.x);
  outgoingLight = mix(vec3(.51,.465,.44),vec3(.29,.14,.12),corner)
    * mix(vec3(1.),vec3(.22,.18,.21),shade);
  outgoingLight = mix(outgoingLight,vec3(.036,.015,.019),smoothstep(.53,.84,uLid));
  #include <opaque_fragment>
`;

const skinShader = `
  #include <emissivemap_fragment>
  vec2 p = vec2(abs(bindFace.x),bindFace.y-1.5)*1000.;
  vec2 q = vec2(bindFace.x*1000.,p.y);
  float rim = 1.-abs(dot(normal,normalize(vViewPosition)));
  float cheek = wash(p,vec2(45.,26.),vec2(25.,14.));
  float socket = wash(p,vec2(41.,58.),vec2(31.,15.));
  float lower = wash(p,vec2(42.,39.),vec2(19.,4.));
  float root = wash(p,vec2(15.,48.),vec2(9.,18.));
  float bridge = wash(p,vec2(0.,29.),vec2(4.5,16.));
  float tip = wash(p,vec2(0.,14.),vec2(4.1,3.5));
  float contour = wash(p,vec2(60.,8.),vec2(17.,18.));
  vec2 lip = vec2(abs(vMapUv.x-.5)/.072,(vMapUv.y-.756)/.026);
  float rose = 1.-smoothstep(.65,1.03,lip.x*lip.x + lip.y*lip.y + .32*lip.x);
  float light = wash(lip,vec2(.19,.43),vec2(.24,.12));
  float fold = wash(lip,vec2(0.,.02),vec2(1.05,.11));
  float front = smoothstep(.024,.043,bindFace.z);
  vec3 tone = uTint*(1.-.43*smoothstep(1.563,1.622,bindFace.y));
  tone *= mix(vec3(1.),vec3(1.,.57,.49),.50*cheek);
  tone *= mix(vec3(1.),uShadow,clamp(socket*.59+root*.38+lower*.43+contour*.37,0.,.87));
  // Lid fold, waterline and tear duct are anchored to the moving socket.
  float lidX = (p.x-45.)/23.;
  float lidDist = p.y - 60.7 + 5.4*lidX*lidX;
  float under = p.y - 41.6 - 8.8*lidX*lidX;
  float edge = 1.-smoothstep(.71,1.07,abs(lidX));
  float crease = edge*exp(-pow(abs(lidDist-4.6)/1.05,2.));
  float tear = edge*exp(-pow(abs(under+.9)/1.1,2.));
  tone *= 1.-.55*crease-.49*tear-.18*edge*exp(-pow(abs(under+5.)/2.3,2.));
  tone *= 1.-.26*wash(p,vec2(22.,51.),vec2(5.,4.));
  tone *= 1.-.28*uLid*wash(p,vec2(24.,50.),vec2(7.,10.));
  tone *= 1.+.20*edge*exp(-pow(abs(lidDist-2.3)/1.42,2.));
  tone = mix(tone,uLip,rose*.68);
  tone *= 1.-.63*fold;
  tone *= 1.-.13*wash(p,vec2(0.,.5),vec2(2.6,4.));
  // The nose wings and the groove beneath the lower lip turn away from the key light.
  float nostril = wash(p,vec2(6.9,10.5+.29*(p.x-6.9)),vec2(2.8,1.16));
  tone *= 1.-.68*nostril-.058*wash(p,vec2(0.,7.),vec2(12.,2.8))
    -.18*wash(p,vec2(0.,-21.),vec2(10.,3.));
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
  // Band-limit fine skin grain in the texture's rest coordinates for battle distances.
  vec2 cellUV = floor(vMapUv*1290.);
  float grain = fract(52.982*fract(dot(cellUV,vec2(.06711056,.00583715))))-.5;
  grain *= 1.-smoothstep(.5,2.4,fwidth(q.x));
  tone *= 1.+.077*grain;
  diffuseColor.rgb *= mix(vec3(1.),tone,front);
  roughnessFactor = clamp(.66 - rose*.18 - .07*bridge + grain*.16,.30,.80);
  float base = wash(p,vec2(0.,7.),vec2(7.,5.2));
  normal = normalize(mix(normal,normalize(vViewPosition),front*(.52*base+.28*rose)));
  totalEmissiveRadiance += front*(vec3(.087,.045,.033)*base+vec3(.056,.012,.009)*rose*(1.-fold));
  totalEmissiveRadiance += vec3(.022,.011,.009)*(1.+rim*rim*1.92);
  totalEmissiveRadiance += front*(vec3(.06,.042,.029)*(.7*bridge+.77*tip)
    + vec3(.113,.06,.049)*light);
`;

export function createHeroFace(T, meshes) {
  const faces = meshes.filter(mesh => mesh.morphTargetDictionary?.Fcl_EYE_Close !== undefined);
  const iris = new T.Color(), gaze = new T.Vector2(), shape = new T.Vector4();
  const orbit = new T.Vector3();
  const planes = new T.Vector4(), nose = new T.Vector3(), closing = { value: 0 };
  const browLine = new T.Vector3(), brow = new T.Color();
  const tint = new T.Color(), lip = new T.Color(), shadow = new T.Color(), mark = { value: 0 };
  const opening = { value: 0 }, grin = { value: 0 };
  let style, time, tension, hurt, smile, voice, closed;
  for (const mesh of faces) {
    const m = mesh.material;
    if (m.side === T.BackSide) continue;
    const part = /EyeIris/.test(m.name) ? 'iris' : /Atelier face skin/.test(m.name) ? 'skin'
      : /EyeWhite/.test(m.name) ? 'white' : /FaceEyeline/.test(m.name) ? 'liner' : /FaceBrow/.test(m.name) ? 'brow' : /FaceMouth/.test(m.name) ? 'mouth' : 'face';
    m.onBeforeCompile = shader => {
      shader.uniforms.uSmile = grin;
      shader.uniforms.uOrbit = { value: orbit };
      shader.uniforms.uShape = { value: shape };
      shader.uniforms.uNose = { value: nose };
      shader.uniforms.uPlanes = { value: planes };
      shader.uniforms.uLid = closing;
      shader.vertexShader = 'uniform float uSmile; uniform vec4 uShape, uPlanes; uniform vec3 uNose, uOrbit; varying vec3 bindFace;\n' + shader.vertexShader
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nbindFace = position;')
        .replace('#include <skinning_vertex>', part === 'liner'
          ? 'eyePos = (transformed.xy-vec2(0.,1.5))*1000.;\n' + sculpt : sculpt);
      shader.fragmentShader = 'uniform float uLid; varying vec3 bindFace;\n' + shader.fragmentShader;
      if (part === 'iris') {
        shader.uniforms.uIris = { value: iris };
        shader.vertexShader = 'uniform vec2 uGaze;\n' + shader.vertexShader.replace('#include <skinning_vertex>', `
          transformed.xy += .007*uGaze;
          #include <skinning_vertex>
        `);
        shader.uniforms.uGaze = { value: gaze };
        shader.fragmentShader = 'uniform vec3 uIris, uOrbit; uniform vec4 uShape; uniform vec2 uGaze;\n'
          + shader.fragmentShader.replace('#include <opaque_fragment>', irisShader);
      } else if (part === 'white') {
        shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', whiteShader);
      } else if (part === 'mouth') {
        shader.uniforms.uVoice = opening;
        shader.vertexShader = 'uniform float uVoice;\n' + shader.vertexShader.replace('#include <skinning_vertex>', `
          // Keep the upper incisors below the raised lip during a battle cry.
          if (uv.x < .5 && uv.y < .25) transformed.y -= .006*uVoice;
          #include <skinning_vertex>
        `);
        shader.fragmentShader = 'uniform float uVoice;\n' + shader.fragmentShader;
        // Upper and lower teeth occupy the first quadrant of the atlas.
        shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', `
          #ifdef USE_MAP
          float enamel = (1.-step(.5,vMapUv.x))*(1.-step(.5,vMapUv.y));
          vec3 oral = mix(vec3(.055,.004,.016),vec3(.11,.014,.022),smoothstep(.043,.068,bindFace.z));
          float upper = 1.-step(.25,vMapUv.y);
          float light = (1.-smoothstep(.004,.019,abs(bindFace.x)))*smoothstep(.04,.24,uVoice);
          float gap = 1.-smoothstep(.0,.16,abs(sin(bindFace.x*430.)));
          vec3 teeth = vec3(.47,.395,.333)*mix(.18,1.,upper)*(1.-.31*gap);
          outgoingLight = mix(oral,teeth,enamel*light);
          #endif
          #include <opaque_fragment>
        `);
      } else if (part === 'brow') {
        shader.uniforms.uBrow = { value: brow };
        shader.uniforms.uBrowLine = { value: browLine };
        shader.vertexShader = 'uniform vec3 uBrowLine;\n' + shader.vertexShader.replace('#include <skinning_vertex>', `
          float along = clamp((x-20.)/51.,0.,1.);
          float raise = mix(uBrowLine.x,-7.2,along)+uBrowLine.y*sin(along*3.14159);
          transformed.y += raise*.001+(uBrowLine.z-1.)*(position.y-1.581);
          transformed.z += .00068 + max(0.,raise)*.00023;
          #include <skinning_vertex>
        `);
        shader.fragmentShader = 'uniform vec3 uBrow;\n' + shader.fragmentShader.replace('#include <opaque_fragment>', `
          float t = (abs(vMapUv.x-.5)-.05)/.4;
          float line = .777-.27*smoothstep(0.,.83,t)+.033*smoothstep(.69,1.,t);
          float w = (.092-.072*smoothstep(.28,.98,t))*smoothstep(.0,.16,t);
          float h = vMapUv.y-line;
          float hair = sin((t+h*(.29+.37*t))*293.+sin(t*45.)*2.2)*(1.-smoothstep(.008,.021,fwidth(t)));
          float softness = .035+.022*(1.-smoothstep(.0,.33,t));
          float brow = 1.-smoothstep(w-softness,w+softness,abs(h)+.012*hair);
          diffuseColor.a = brow*smoothstep(.0,.22,t)*(1.-smoothstep(.84,1.,t))*(.81+.12*hair);
          outgoingLight = uBrow*(.69+.23*hair);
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
          float along = (abs(eyePos.x)-43.)/25.;
          float closed = (1.-smoothstep(.78,.96,abs(along)))*smoothstep(.68,.98,uLid);
          float seam = (1.-smoothstep(.26,1.34,abs(eyePos.y-41.5-5.*along*along)))*closed*.88;
          float t = (abs(vMapUv.x-.5)-.006)/.37;
          float v = vMapUv.y;
          float tip = smoothstep(.88,1.06,t);
          float base = .418+.013*tip;
          float stroke = smoothstep(.03,.54,t)*(1.-smoothstep(.9,1.09,t));
          float lash = smoothstep(base-.05-.112*stroke,base-.075*stroke,v)*(1.-smoothstep(.44,.50,v));
          float hairs = sin(t*159.+v*(3.+t*45.)+sin(t*27.))*(1.-smoothstep(.015,.04,fwidth(t)));
          lash = max(lash,smoothstep(.49,.86,hairs)*smoothstep(.18,.36,v)*step(v,.43)*stroke);
          float waterline = smoothstep(.47,.485,v)*(1.-smoothstep(.486,.518,v));
          diffuseColor.a = max(seam,min(1.,lash+.76*waterline)*smoothstep(.0,.14-.09*uLid,t)*(1.-smoothstep(.965,1.07,t)));
          outgoingLight = mix(vec3(.15,.056,.042),vec3(.010,.004,.007),min(1.,max(lash,closed)));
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
    m.customProgramCacheKey = () => 'atelier-' + part + '-v3';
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
    const cry = special ? .29 + .22*Math.cos(elapsed*8) : attack ? .37*Math.exp(-64*(elapsed-.16)**2) : 0;
    voice += (cry - voice) * ease;
    grin.value = smile;
    const beat = time % style.blink;
    const blink = beat < .174 ? Math.sin(Math.PI*beat/.174)**2 : 0;
    closed += ((action === 'dead' ? 1 : pain ? .85 : 0) - closed) * ease;
    const lid = Math.max(closed, blink*(1-tension));
    closing.value = lid;
    opening.value = Math.max(voice,hurt*.24)*(1-closed*closed);
    const free = (1-lid)*(1-tension);
    gaze.set(Math.tanh(Math.sin(time*2.1)*3)*.09*free, (-.03 + Math.sin(time*1.3)*.035)*free);
    for (const mesh of faces) {
      const d = mesh.morphTargetDictionary, v = mesh.morphTargetInfluences;
      v[d.Fcl_BRW_Angry] = (style.focus + tension*.38) * (1-hurt)*(1-smile*.84);
      v[d.Fcl_BRW_Sorrow] = hurt*.71;
      v[d.Fcl_EYE_Angry] = (style.focus*.8 + tension*.38)*(1-lid);
      v[d.Fcl_EYE_Sorrow] = style.soft*(1-lid)*(1-tension);
      v[d.Fcl_EYE_Close] = lid;
      v[d.Fcl_MTH_Up] = smile*.08;
      v[d.Fcl_MTH_Fun] = smile;
      v[d.Fcl_MTH_Angry] = Math.max(tension*.31,hurt*.42);
      v[d.Fcl_MTH_A] = opening.value;
    }
  }
  return {
    apply(id) {
      style = features[id]; iris.setHex(style.iris); shape.fromArray(style.shape);
      orbit.fromArray(style.orbit); planes.fromArray(style.planes); nose.fromArray(style.nose);
      browLine.fromArray(style.browLine); brow.setHex(style.brow);
      tint.setHex(style.tint); lip.setHex(style.lip); shadow.setHex(style.shadow); mark.value = style.mark;
      for (const mesh of faces) if (/FaceBrow/.test(mesh.material.name)) mesh.material.color.setHex(style.brow);
      time = .72; tension = hurt = closed = voice = 0; smile = style.smile;
      update(null, 0);
    },
    update,
  };
}
