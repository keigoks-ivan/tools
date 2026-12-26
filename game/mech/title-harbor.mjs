// 主畫面站在港邊碼頭，與戰鬥地圖共用天空、六甲山、港塔和海岸材質。
import * as THREE from 'three';

function harborBackdrop(source) {
  const mesh = source.clone(false); mesh.castShadow = false;
  // 遠方街廓只保留鏡頭朝向的港區；頂點和材質仍共用，僅建立較短的索引。
  if (source.name === 'kobe-city-backdrop' || source.name === 'kobe-landmarks') {
    const original = source.geometry, p = original.attributes.position, indices = original.index, keep = [];
    for (let i = 0; i < indices.count; i += 3) {
      const a = indices.getX(i), b = indices.getX(i + 1), c = indices.getX(i + 2);
      const x = (p.getX(a) + p.getX(b) + p.getX(c)) / 3, z = (p.getZ(a) + p.getZ(b) + p.getZ(c)) / 3;
      if (x > -1900 && x < 900 && z > -3200 && z < 1200) keep.push(a, b, c);
    }
    mesh.geometry = new THREE.BufferGeometry();
    for (const [name, attribute] of Object.entries(original.attributes)) mesh.geometry.setAttribute(name, attribute);
    mesh.geometry.setIndex(keep); mesh.geometry.boundingSphere = original.boundingSphere;
  }
  return mesh;
}

export function createTitleHarbor(renderer, hero, world, post) {
  const scene = new THREE.Scene();
  scene.fog = world.scene.fog.clone(); scene.environment = world.envMap; scene.environmentIntensity = 1.0;
  const sky = world.skyDome.clone(); sky.onBeforeRender = () => {}; scene.add(sky);
  for (const source of [world.terrainMesh, world.mountainMesh, ...world.kobeBackdrop.meshes,
    ...['kobe-landmarks', 'kobe-bay', 'kobe-seawall'].map(name => world.scene.getObjectByName(name))]) {
    const mesh = harborBackdrop(source);
    if (source.name === 'kobe-bay') mesh.onBeforeRender = source.onBeforeRender;
    scene.add(mesh);
  }
  const quay = new THREE.Vector3(-335, 0, 1090);
  const floor = new THREE.BoxGeometry(72, 3, 82); floor.translate(quay.x, -1.5, quay.z);
  floor.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(floor.attributes.position.count * 3).fill(.66), 3));
  floor.setAttribute('surface', new THREE.Float32BufferAttribute(new Float32Array(floor.attributes.position.count).fill(1), 1));
  const pier = new THREE.Mesh(floor, world.scene.getObjectByName('kobe-seawall').material);
  pier.receiveShadow = true; scene.add(pier);
  const sun = new THREE.DirectionalLight(0xffca92, 4.6);
  sun.position.copy(quay).addScaledVector(world.lightDir, 150); sun.target.position.copy(quay);
  sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -35, right: 35, top: 35, bottom: -35, near: 40, far: 240 });
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.normalBias = .015; sun.shadow.bias = -.000015; sun.shadow.autoUpdate = false;
  const key = new THREE.DirectionalLight(0xc1e0ff, 3.8);
  key.position.copy(quay).add(new THREE.Vector3(-29, 19, 14)); key.target.position.copy(quay);
  scene.add(sun, sun.target, key, key.target, new THREE.HemisphereLight(0xc8dcec, 0x7a7266, 1.4));
  // 碼頭地勤導引線及邊燈。同一材質的零件共用一次繪製。
  const guide = new THREE.InstancedMesh(new THREE.BoxGeometry(), new THREE.MeshStandardMaterial({ color:0xe5b066, roughness:.72 }), 32);
  const lamps = new THREE.InstancedMesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial({ color:new THREE.Color(3.8,1.6,.45) }), 16);
  const mat = new THREE.Matrix4();
  for (let i=0;i<16;i++) {
    const side = i%2 ? 1 : -1, z=quay.z-19+Math.floor(i/2)*5.5;
    guide.setMatrixAt(i, mat.makeScale(.17,.024,5.5).setPosition(quay.x+side*6.6,.01,z));
    guide.setMatrixAt(16+i, mat.makeScale(.62,.025,2.4).setPosition(quay.x+side*7.3,.01,z));
    lamps.setMatrixAt(i, mat.makeScale(.36,.14,1.6).setPosition(quay.x+side*8.4,.065,z));
  }
  scene.add(guide, lamps);
  hero.root.position.copy(quay); hero.legYaw = -.46; scene.add(hero.root);
  const st = { vel: new THREE.Vector3(), grounded: true, boost: 0, torsoYaw: -.68, pitch: 0, thrust: 0, aim: null, lean: 0 };
  const target = quay.clone(); target.y = 8.55;
  let elapsed = 0, frame = 0;
  function render(dt, camera) {
    elapsed += dt; hero.animate(dt, st);
    const b = hero.bones;
    b.shoulderR.rotation.set(-.21, .18, .17); b.elbowR.rotation.x = -.58;
    b.shoulderL.rotation.set(.04, -.08, -.10); b.elbowL.rotation.x = -.18;
    b.head.rotation.set(.11, -.16, -.035);
    const orbit = Math.sin(elapsed * .10) * .8;
    camera.position.set(quay.x - 10 + orbit, 4.2, quay.z + 19.7); camera.lookAt(target);
    sky.position.copy(camera.position);
    sun.shadow.needsUpdate = (++frame % 2) === 0;
    // 沿用現有抗鋸齒與光暈目標，主畫面不重畫 AO 或駕駛艙。
    const playScene = post.world.scene, ao = post.gtao.enabled, cockpit = post.cockpit.enabled;
    post.world.scene = scene; post.gtao.enabled = post.cockpit.enabled = false; post.u.boot.value = 1;
    try { post.render(elapsed); }
    finally { post.world.scene = playScene; post.gtao.enabled = ao; post.cockpit.enabled = cockpit; }
  }
  return { scene, hero, render };
}
