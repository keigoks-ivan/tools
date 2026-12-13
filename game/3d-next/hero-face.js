// The six facial primitives share the GLB's blend shapes, including lids,
// pupils, and the inner mouth. Drive them together after the body mixer.
const features = {
  violet: { iris: 0x9865e7, brow: 0x371a51, focus: .24, smile: .17, blink: 3.73, jaw: .98 },
  azure:  { iris: 0x419bdc, brow: 0x23324d, focus: .47, smile: .02, blink: 4.24, jaw: 1.07 },
  amber:  { iris: 0xe68626, brow: 0x602620, focus: .10, smile: .54, blink: 2.75, jaw: 1.03 },
  jade:   { iris: 0x2ba284, brow: 0x173932, focus: .16, smile: .26, blink: 3.22, jaw: .94 },
};

export function createHeroFace(T, meshes) {
  const faces = meshes.filter(mesh => mesh.morphTargetDictionary?.Fcl_EYE_Close !== undefined);
  const iris = new T.Color(), gaze = new T.Vector2(), jaw = { value: 1 };
  let style, time, tension, hurt, smile, voice, closed;
  for (const mesh of faces) {
    const m = mesh.material, eye = /EyeIris/.test(m.name), skin = /Atelier face skin/.test(m.name);
    if (m.side === T.BackSide) continue;
    m.onBeforeCompile = shader => {
      shader.uniforms.uJaw = jaw;
      shader.vertexShader = 'uniform float uJaw; varying vec3 bindFace;\n' + shader.vertexShader
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nbindFace = position;')
        .replace('#include <skinning_vertex>', `
          transformed.x *= mix(uJaw, 1.0, smoothstep(1.46,1.557,position.y));
          #include <skinning_vertex>
        `);
      if (eye) {
        // The GLB eye texture supplies the animated iris mask. Use the bind
        // position for both eyes so the catchlights point to the same source.
        shader.uniforms.uIris = { value: iris };
        shader.uniforms.uGaze = { value: gaze };
        shader.fragmentShader = 'uniform vec3 uIris; uniform vec2 uGaze; varying vec3 bindFace;\n' + shader.fragmentShader.replace('#include <opaque_fragment>', `
          vec2 p = (bindFace.xy - vec2(sign(bindFace.x)*0.0411,1.554)) / vec2(0.014,0.013);
          float r = length(p), d = length(p-uGaze);
          float fibre = sin(atan(p.y,p.x+0.0001)*49.0 + 3.0*sin(r*3.0));
          float lower = 1.0 - smoothstep(-0.65,0.65,p.y);
          vec3 ink = vec3(0.012,0.007,0.024);
          vec3 lens = uIris * (0.12 + 1.08*lower + 0.094*fibre);
          lens += vec3(0.21,0.12,0.047)*lower*exp(-62.0*(r-.62)*(r-.62));
          lens = mix(lens,ink,smoothstep(0.70,0.95,r));
          lens = mix(ink,lens,smoothstep(.28,.42,d));
          float glint = 1.0-smoothstep(.09,.18,length(p-vec2(-.33,.075)));
          glint += .72*(1.0-smoothstep(.03,.09,length(p-vec2(.36,-.36))));
          outgoingLight = lens + vec3(1.95,2.15,2.48)*glint;
          #include <opaque_fragment>
        `);
      } else if (skin) {
        shader.fragmentShader = 'varying vec3 bindFace;\n' + shader.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
          vec2 cheek = (vec2(abs(bindFace.x),bindFace.y) - vec2(.056,1.524)) / vec2(.026,.013);
          float blush = exp(-dot(cheek,cheek));
          vec2 lip = (bindFace.xy - vec2(0.,1.493)) / vec2(.018,.004);
          float rose = exp(-dot(lip,lip));
          float rim = 1.0 - abs(dot(normal, normalize(vViewPosition)));
          diffuseColor.rgb *= vec3(1.,.84,.86) * (1.0-.34*smoothstep(1.556,1.635,bindFace.y));
          diffuseColor.rgb *= mix(vec3(1.),vec3(1.,.47,.49),blush*.44+rose*.9);
          roughnessFactor -= rose*.46;
          totalEmissiveRadiance += vec3(.052,.028,.024) * (1. + rim*rim*2.);
        `);
      }
    };
    m.customProgramCacheKey = () => eye ? 'atelier-iris-v1' : skin ? 'atelier-skin-v1' : 'atelier-face-v1';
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
    closed += ((action === 'dead' ? 1 : pain ? .65 : 0) - closed) * ease;
    const lid = Math.max(closed, blink*(1-tension));
    gaze.set(Math.sin(time*2.1)*.07*(1-tension), -.03 + Math.sin(time*1.3)*.035);
    for (const mesh of faces) {
      const d = mesh.morphTargetDictionary, v = mesh.morphTargetInfluences;
      v[d.Fcl_BRW_Angry] = (style.focus + tension*.51) * (1-hurt);
      v[d.Fcl_BRW_Sorrow] = hurt*.71;
      v[d.Fcl_EYE_Angry] = (style.focus*.8 + tension*.45)*(1-lid);
      v[d.Fcl_EYE_Close] = lid;
      v[d.Fcl_MTH_Up] = smile*.64;
      v[d.Fcl_MTH_Fun] = smile;
      v[d.Fcl_MTH_Angry] = Math.max(tension*.42,hurt*.68);
      v[d.Fcl_MTH_A] = Math.max(voice,hurt*.24);
    }
  }
  return {
    apply(id) {
      style = features[id]; iris.setHex(style.iris); jaw.value = style.jaw;
      for (const mesh of faces) if (/FaceBrow/.test(mesh.material.name)) mesh.material.color.setHex(style.brow);
      time = .72; tension = hurt = closed = voice = 0; smile = style.smile;
      update(null, 0);
    },
    update,
  };
}
