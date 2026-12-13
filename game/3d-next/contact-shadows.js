// 一次繪製整隊的接地陰影。主角另取鞋底位置，跑動與大跨步時仍能看出哪隻腳落地。
export function createContactShadows(T, scene, groundAt, { hero, heroModel, heroBaseY, moon, props = [], isBroken }) {
  const capacity = 2 * (24 + props.length) + 2;   // 行軍關最多 16 名敵兵、3 名隊員；每人和道具兩層，另留主角雙腳
  const grid = new T.PlaneGeometry(2, 2, 4, 4);
  const points = grid.attributes.position, indices = grid.index;
  const geometry = new T.BufferGeometry();
  const vertices = capacity * points.count;
  const positions = new T.BufferAttribute(new Float32Array(vertices * 3), 3).setUsage(T.DynamicDrawUsage);
  const mask = new T.BufferAttribute(new Float32Array(vertices * 3), 3).setUsage(T.DynamicDrawUsage);
  const triangles = new Uint16Array(capacity * indices.count);
  for (let i = 0; i < capacity; i++) {
    for (let j = 0; j < indices.count; j++) triangles[i * indices.count + j] = i * points.count + indices.getX(j);
  }
  geometry.setAttribute('position', positions);
  geometry.setAttribute('mask', mask);
  geometry.setIndex(new T.BufferAttribute(triangles, 1));
  geometry.setDrawRange(0, 0);
  const material = new T.ShaderMaterial({
    transparent: true, depthWrite: false, toneMapped: false,
    vertexShader: `
      attribute vec3 mask;
      varying vec3 vMask;
      void main() {
        vMask = mask;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: `
      varying vec3 vMask;
      void main() {
        float edge = max(0.0, 1.0 - dot(vMask.xy, vMask.xy));
        gl_FragColor = vec4(0.013, 0.009, 0.052, vMask.z * edge * edge);
      }`,
  });
  const mesh = new T.Mesh(geometry, material);
  mesh.name = 'contact-shadows';
  mesh.frustumCulled = false;
  mesh.renderOrder = -1;   // 先於地面提示圈與刀光
  scene.add(mesh);

  const direction = new T.Vector2(-moon.position.x, -moon.position.z).normalize();
  const feet = ['L', 'R'].map(side => heroModel.getObjectByName(`J_Bip_${side}_Foot`)).filter(Boolean);
  const sole = new T.Vector3();
  let count = 0, stepped = false;
  function ellipse(x, z, length, width, alpha, dx = 1, dz = 0) {
    if (count >= capacity || alpha < 0.01) return;
    // 夜市的階面比碰撞斜坡最多高 7.5 cm，其餘關卡的地坪比碰撞面高 1 cm。
    const onStairs = stepped && (groundAt(x, z - length) !== groundAt(x, z + length) || groundAt(x - length, z) !== groundAt(x + length, z));
    const clearance = onStairs ? 0.085 : 0.018;
    const offset = count++ * points.count;
    for (let i = 0; i < points.count; i++) {
      const u = points.getX(i), v = points.getY(i);
      const px = x + u * length * dx + v * width * dz;
      const pz = z + u * length * dz - v * width * dx;
      positions.setXYZ(offset + i, px, groundAt(px, pz) + clearance, pz);
      mask.setXYZ(offset + i, u, v, alpha);
    }
  }
  function body(root, scale, lift = 0) {
    if (!root.visible) return;
    const { x, y, z } = root.position;
    const height = Math.max(0, y + lift - groundAt(x, z));
    const fade = 1 / (1 + 1.6 * height);
    const radius = scale * (1 + 0.16 * Math.min(height, 2));
    const offset = 0.48 * radius;
    ellipse(x + direction.x * offset, z + direction.y * offset, 1.13 * radius, 0.53 * radius, 0.44 * fade, direction.x, direction.y);
    ellipse(x, z, 0.71 * radius, 0.67 * radius, 0.56 * fade);
  }
  return function syncShadows(enemies, peers, treads) {
    count = 0;
    stepped = treads;
    body(hero, 1, heroModel.position.y - heroBaseY);
    if (hero.visible) for (const foot of feet) {
      sole.setFromMatrixPosition(foot.matrixWorld);   // syncHero 已更新骨架
      const gap = Math.max(0, sole.y - groundAt(sole.x, sole.z) - 0.12);
      ellipse(sole.x, sole.z, 0.255, 0.22, 0.76 * Math.max(0, 1 - 3 * gap));
    }
    if (peers) for (const peer of peers.values()) body(peer.root, 1, peer.model ? peer.model.position.y - heroBaseY : 0);
    for (const { root, role } of enemies.values()) {
      body(root, root.scale.x * ((role || root.userData.role) === 'boss' ? 1.55 : 1.08));
    }
    for (let i = 0; i < props.length; i++) {
      if (isBroken(i)) continue;
      const { x, z, type } = props[i];
      const radius = type === 'jar' ? 0.61 : 0.82;
      ellipse(x + 0.32 * direction.x, z + 0.32 * direction.y, 0.93, 0.58, 0.49, direction.x, direction.y);
      ellipse(x, z, radius, radius, 0.89);
    }
    geometry.setDrawRange(0, count * indices.count);
    positions.needsUpdate = mask.needsUpdate = true;
  };
}
