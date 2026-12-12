// 標題保留機體右側展示空間；進入遊戲立即還原投影，不影響瞄準。
export function frameTitle(camera, visible) {
  const width = innerWidth, height = innerHeight;
  const offset = visible && (width >= 920 || width / height > 1.45) ? -Math.round(width * .21) : 0;
  const previous = camera.userData.titleFrame;
  if (visible && !previous) camera.userData.playFov = camera.fov;
  const fov = visible ? (width >= 920 ? 50 : 60) : camera.userData.playFov;
  if (visible) {
    if (previous?.width !== width || previous?.height !== height || previous?.offset !== offset || camera.fov !== fov) {
      camera.fov = fov; camera.setViewOffset(width, height, offset, 0, width, height);
      camera.userData.titleFrame = { width, height, offset };
    }
  } else if (previous) {
    camera.fov = fov; camera.clearViewOffset(); delete camera.userData.titleFrame;
  }
}

// 機庫內的維修工作燈只在標題顯示，戰鬥時不增加燈光運算。
export async function createHangarTitleLighting(scene, point, convoy) {
  const THREE = await import('three');
  const group = new THREE.Group(), target = new THREE.Object3D();
  target.position.copy(point).add(new THREE.Vector3(0, 10, 0)); scene.add(target);
  const key = new THREE.SpotLight(convoy ? 0xff7645 : 0xffc986, convoy ? 3700 : 2250, 42, .72, .72, 2);
  key.position.copy(point).add(new THREE.Vector3(13, 19, convoy ? -3 : -9)); key.target = target;
  const rim = new THREE.SpotLight(0x91dfff, convoy ? 2030 : 2300, 36, .77, .8, 2);
  rim.position.copy(point).add(new THREE.Vector3(-9, 16, convoy ? -11 : 5)); rim.target = target;
  if (convoy) {
    // 借用開場車隊的幾何與材質，標題結束整組隱藏。
    convoy.trucks.forEach((source, i) => {
      const truck = source.clone(), side = i ? 1 : -1;
      truck.visible = true;
      truck.position.set(point.x + side*6.4, point.y+.02, point.z - (i ? 5 : -1.8));
      truck.rotation.y = Math.PI + .52 - side*.21;
      group.add(truck);
    });
  }
  group.add(key, rim); scene.add(group); group.visible = false;
  return { set(visible) { group.visible = visible; } };
}

export function createFieldTitle(renderer,hero,world){
  const st={vel:hero.root.position.clone().set(0,0,0),grounded:true,boost:0,torsoYaw:2.78,pitch:0,thrust:0,aim:null,lean:0};
  let time=0;
  return {scene:world.scene,hero,render(dt,camera){
    time+=dt;const [x,z]=world.fieldRoute.pts[0];hero.root.position.set(x,world.height(x,z),z);
    hero.legYaw=st.torsoYaw;hero.animate(dt,st);const p=hero.root.position;
    camera.position.set(p.x+12+Math.sin(time*.12)*.8,p.y+9.4,p.z-25);
    camera.lookAt(p.x,p.y+9,p.z);world.skyDome.position.copy(camera.position);world.followShadow(p);
    renderer.render(world.scene,camera);
  }};
}
