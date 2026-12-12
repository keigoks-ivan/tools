import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { buildCockpitShell } from '../cockpit-shell.mjs';

function mockCockpit(unit) {
  const holoRoot=new THREE.Group(), plane=()=>new THREE.Mesh(new THREE.PlaneGeometry());
  const holos=['sys','gauge','status','arms','radar','spd','alt'].map(k=>{
    const mesh=plane();
    holoRoot.add(new THREE.Group().add(mesh));
    return {k,mesh};
  });
  const arms=holos.find(h=>h.k==='arms').mesh, target=unit==='ikaruga'?null:plane();
  if(target)arms.parent.add(target);
  const labels={W:1024,H:512,rect:new Proxy({},{get:()=>[0,0,80,36]})};
  return {falcon:unit==='falcon',ikaruga:unit==='ikaruga',holoRoot,holos,arms,target,labels,
    M:{frame:{roughnessMap:null},label:new THREE.MeshBasicMaterial()}};
}

for(const unit of ['cangyan','falcon','ikaruga'])test(unit+' 座艙切換比例後儀表可見、特寫對齊並釋放前一版幾何',()=>{
  const cab=mockCockpit(unit),shell=buildCockpitShell(cab),root=cab.holoRoot;
  const housing=root.children.find(g=>!cab.holos.some(h=>h.mesh.parent===g));
  const count=root.children.length;
  for(const [w,h,touch] of [[1366,768,false],[1024,768,false],[1024,768,true],[667,375,true],[812,375,true],[1366,768,false]]){
    const camera=new THREE.PerspectiveCamera(70,w/h,.05,20);
    const old=housing.children.map(m=>m.geometry),disposed=new Set();
    for(const g of old)g.addEventListener('dispose',()=>disposed.add(g));
    shell.fit(w/h,h,touch);
    assert.equal(disposed.size,old.length);
    assert.equal(root.children.length,count);
    const ids=()=>housing.children.map(m=>m.geometry.id);
    const current=ids();
    assert(current.length>0);
    shell.fit(w/h,h,touch);
    assert.deepEqual(ids(),current,'未跨版面分界時應重用幾何');
    root.scale.x=camera.aspect/(16/9);
    root.updateMatrixWorld(true);
    for(const k of ['radar','arms'])assert(shell.active.has(k));
    for(const {k,mesh} of cab.holos){
      assert.equal(mesh.parent.visible,shell.active.has(k));
      if(!mesh.parent.visible)continue;
      const p=mesh.geometry.attributes.position,box=new THREE.Box3();
      for(let i=0;i<p.count;i++)box.expandByPoint(new THREE.Vector3().fromBufferAttribute(p,i).applyMatrix4(mesh.matrixWorld).project(camera));
      assert(!box.isEmpty()&&box.min.x<box.max.x&&box.min.y<box.max.y);
      assert(new THREE.Box3(new THREE.Vector3(-1,-1,-1),new THREE.Vector3(1,1,1)).containsBox(box),k+' 超出 '+w+'×'+h);
    }
    if(cab.target)assert.deepEqual(cab.target.geometry.attributes.position.array,cab.arms.geometry.attributes.position.array);
  }
});
