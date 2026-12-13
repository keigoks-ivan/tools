// The street is baked, so a single transparent receiver follows its height field.
// Only the animated cast contributes to the light's depth map.
export function createBattleOptics(T, renderer, scene, moon, hero, groundAt, layout) {
  const shadow = moon.shadow, span = 28, direction = moon.position.clone().normalize().multiplyScalar(24);
  const { camera } = shadow;
  Object.assign(camera, { left: -span / 2, right: span / 2, bottom: -span / 2, top: span / 2, near: 1, far: 52 });
  camera.updateProjectionMatrix();
  shadow.mapSize.set(1024, 1024);
  shadow.bias = -0.0003;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  scene.add(moon.target);
  const floor = layout.stairs ? new T.PlaneGeometry(36, 120, 36, 240) : new T.PlaneGeometry(layout.maxX - layout.minX, layout.maxZ - layout.minZ);
  floor.rotateX(-Math.PI / 2);
  floor.translate(0, 0, layout.stairs ? -50 : (layout.minZ + layout.maxZ) / 2);
  const pos = floor.attributes.position;
  const { ramps, sideStairs } = layout.stairs || {};
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i);
    const steps = ramps?.some(r => z <= r.z0 && z >= r.z1)
      || (sideStairs && Math.abs(x) >= sideStairs.fromX && z <= sideStairs.maxZ && z >= sideStairs.minZ);
    pos.setY(i, groundAt(x, z) + (steps ? 0.086 : 0.019));
  }
  const matte = new T.ShadowMaterial({ color: 0x08051c, opacity: 0.51, depthWrite: false, toneMapped: false });
  matte.onBeforeCompile = shader => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <fog_fragment>', `
      #if NUM_DIR_LIGHT_SHADOWS > 0 && defined(USE_SHADOWMAP)
        vec2 edge = abs(vDirectionalShadowCoord[0].xy - 0.5);
        gl_FragColor.a *= 1.0 - smoothstep(0.38, 0.49, max(edge.x, edge.y));
      #endif
      #include <fog_fragment>`);
  };
  const receiver = new T.Mesh(floor, matte);
  receiver.name = 'campaign-cast-shadows';
  receiver.receiveShadow = true;
  receiver.renderOrder = -3;
  scene.add(receiver);
  const marked = new WeakSet();
  function cast(root) {
    if (marked.has(root)) return;
    marked.add(root);
    root.traverse(m => {
      if (!m.isMesh) return;
      // Ignore the inverted outline, aura, translucent hair wisps and tiny hardware.
      if (!m.isSkinnedMesh && m.geometry.attributes.position.count < 100) return;
      m.castShadow = [].concat(m.material).some(mat => mat.side !== T.BackSide && mat.depthWrite &&
        mat.blending !== T.AdditiveBlending && (!mat.transparent || mat.alphaTest > 0));
    });
  }
  const right = new T.Vector3(direction.z, 0, -direction.x).normalize();
  const up = new T.Vector3().crossVectors(direction, right).normalize();
  function follow(enemies, peers) {
    if (!moon.castShadow) return;
    const center = moon.target.position.copy(hero.position);
    center.y = groundAt(center.x, center.z);
    // Moving the shadow camera by whole shadow texels avoids crawling edges.
    const pitch = span / shadow.mapSize.x;
    for (const axis of [right, up]) {
      const offset = center.dot(axis);
      center.addScaledVector(axis, Math.round(offset / pitch) * pitch - offset);
    }
    moon.position.copy(center).add(direction);
    cast(hero);
    for (const actor of enemies.values()) cast(actor.root);
    if (peers) for (const peer of peers.values()) cast(peer.root);
  }
  let finish = null;
  function enable(on) {
    renderer.shadowMap.enabled = moon.castShadow = receiver.visible = on;
    if (on && !finish) finish = createBloom(T, renderer);
  }
  return {
    enable, follow,
    refreshHero() { marked.delete(hero); },
    render() { if (receiver.visible) finish(); },
    dispose() {
      enable(false);
      finish?.dispose();
      shadow.dispose();
      receiver.removeFromParent();
      moon.target.removeFromParent();
      floor.dispose();
      matte.dispose();
    },
  };
}

// Keep the existing antialiased, tone-mapped scene (including custom sRGB effects).
// Extract highlights at quarter resolution; the wider halo is blurred at 1/12.
// No scene re-render, depth texture or full-resolution HDR buffers are required.
function createBloom(T, renderer) {
  const target = () => new T.WebGLRenderTarget(1, 1, { depthBuffer: false });
  const bright = target(), wide = target();
  const screen = new T.Scene(), camera = new T.Camera();
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.Float32BufferAttribute([-1,-1,0, 3,-1,0, -1,3,0], 3));
  const uniforms = {
    frame: { value: null }, glow: { value: bright.texture }, halo: { value: wide.texture },
    px: { value: new T.Vector2() },
  };
  function pass(main) {
    return new T.ShaderMaterial({
      uniforms, depthTest: false, depthWrite: false, toneMapped: false,
      vertexShader: 'varying vec2 st; void main(){st=position.xy*0.5+0.5; gl_Position=vec4(position,1.0);}',
      fragmentShader: `
        varying vec2 st;
        uniform sampler2D frame, glow, halo;
        uniform vec2 px;
        vec3 box4(sampler2D tex, vec2 d) {
          return 0.25 * (texture2D(tex, st+d).rgb + texture2D(tex, st-d).rgb
            + texture2D(tex, st+vec2(d.x,-d.y)).rgb + texture2D(tex, st+vec2(-d.x,d.y)).rgb);
        }
        void main(){ ${main} }`,
    });
  }
  const threshold = pass(`
    vec3 c = box4(frame, px);
    float peak = max(max(c.r,c.g),c.b);
    gl_FragColor = vec4(c*c*smoothstep(0.59,0.98, peak), 1.0);`);
  const diffuse = pass(`
    vec3 c = box4(glow, px*5.0)*0.48 + box4(glow, px*vec2(11.,4.))*0.26 + box4(glow, px*vec2(4.,11.))*0.26;
    gl_FragColor = vec4(c, 1.0);`);
  const combine = pass(`
    vec3 c = texture2D(frame, st).rgb;
    vec3 haze = texture2D(halo,st).rgb*0.45 + box4(halo,px*15.)*0.55;
    vec3 shine = box4(glow, px*2.5)*0.28 + haze*0.54;
    c = c + (c - c*c) * (c - 0.44) * 0.39;
    gl_FragColor = vec4(c + (1.0-c) * shine, 1.0);`);
  const quad = new T.Mesh(geometry, threshold);
  quad.frustumCulled = false;
  screen.add(quad);
  function render() {
    const { width, height } = renderer.domElement;
    if (!width || !height) return;
    const frame = uniforms.frame;
    if (!frame.value || frame.value.image.width !== width || frame.value.image.height !== height) {
      frame.value?.dispose();
      frame.value = new T.FramebufferTexture(width, height);
      frame.value.minFilter = frame.value.magFilter = T.LinearFilter;
      uniforms.px.value.set(1/width, 1/height);
      bright.setSize(Math.ceil(width/4), Math.ceil(height/4));
      wide.setSize(Math.ceil(width/12), Math.ceil(height/12));
    }
    renderer.copyFramebufferToTexture(frame.value);
    const auto = renderer.autoClear, reset = renderer.info.autoReset;
    renderer.autoClear = renderer.info.autoReset = false;
    try {
      quad.material = threshold;
      renderer.setRenderTarget(bright);
      renderer.render(screen, camera);
      quad.material = diffuse;
      renderer.setRenderTarget(wide);
      renderer.render(screen, camera);
      quad.material = combine;
      renderer.setRenderTarget(null);
      renderer.render(screen, camera);
    } finally {
      renderer.setRenderTarget(null);
      renderer.autoClear = auto;
      renderer.info.autoReset = reset;
    }
  }
  render.dispose = () => {
    uniforms.frame.value?.dispose();
    for (const resource of [geometry, threshold, diffuse, combine, bright, wide]) resource.dispose();
  };
  return render;
}
