// Characters receive a short local light. The baked floors use one matching translucent reflection.
export function createBattleLight(T, scene, groundAt) {
  const light = new T.PointLight(0xffffff, 0, 6, 2);
  const geometry = new T.PlaneGeometry(2, 2, 16, 16);
  geometry.rotateX(-Math.PI / 2);
  const positions = geometry.attributes.position;
  positions.setUsage(T.DynamicDrawUsage);
  const uniforms = { tint: { value: light.color }, power: { value: 0 } };
  const material = new T.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, blending: T.AdditiveBlending,
    vertexShader: `
      varying vec2 local, floorXZ;
      void main() {
        local = uv * 2.0 - 1.0;
        floorXZ = position.xz;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: `
      uniform vec3 tint;
      uniform float power;
      varying vec2 local, floorXZ;
      void main() {
        float r = dot(local, local);
        float sheen = max(0.0, 1.0 - r);
        float grain = fract(52.982 * fract(dot(floor(floorXZ * vec2(14.0, 56.0)), vec2(0.06711, 0.00584))));
        float sparkle = pow(grain, 7.0) * exp(-15.0 * local.x * local.x);
        gl_FragColor = vec4(tint, power * sheen * sheen * (0.52 + 0.35 * grain + 1.2 * sparkle));
      }`,
  });
  const glow = new T.Mesh(geometry, material);
  glow.frustumCulled = false;
  glow.visible = false;
  glow.renderOrder = -2;
  scene.add(light, glow);
  let strength = 0, elapsed = 0, duration = 0;
  function reset() {
    glow.visible = false;
    strength = light.intensity = 0;
  }
  function onEvent(event, pos, tint) {
    const finish = event.type === 'musouFinish' || event.type === 'land' && event.plunge;
    const skill = event.type === 'musouStart' || event.kind === 'special';
    const arrow = event.type === 'arrowImpact';
    if (!finish && !arrow && event.type !== 'musouStart' && event.type !== 'swing') return;
    // A fan of arrows shares one flash, even when several land together.
    if (arrow && strength && elapsed < 0.08) return;
    const heavy = event.kind === 'heavy';
    duration = finish ? .62 : skill ? .38 : heavy ? .33 : .22;
    strength = finish ? 1 : skill ? .7 : heavy ? .58 : arrow ? .28 : .38;
    elapsed = 0;
    const offset = arrow || finish || skill ? 0 : 1.08;
    const x = pos.x + offset * Math.cos(event.facing || 0), z = pos.z + offset * Math.sin(event.facing || 0);
    light.color.setHex(tint);
    light.position.set(x, groundAt(x, z) + 1.45, z);
    const radius = 1.9 + 3.2 * strength;
    for (let i = 0; i < positions.count; i++) {
      const px = x + radius * (geometry.attributes.uv.getX(i) * 2 - 1);
      const pz = z - radius * (geometry.attributes.uv.getY(i) * 2 - 1);
      positions.setXYZ(i, px, groundAt(px, pz) + .034, pz);
    }
    positions.needsUpdate = true;
    glow.visible = true;
  }
  function update(dt) {
    if (!strength) return;
    elapsed += dt;
    if (elapsed >= duration) return reset();
    const power = strength * (1 - elapsed / duration) ** 2;
    light.intensity = 17 * power;
    uniforms.power.value = power;
  }
  return { onEvent, update, reset };
}
