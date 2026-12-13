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

test('雙側玻璃整合儀表，前窗保留視野，觸控時右下角留給按鍵',()=>{
  const cab=mockCockpit('cangyan'), shell=buildCockpitShell(cab);
  const housing=cab.holoRoot.children.find(g=>!cab.holos.some(h=>h.mesh.parent===g));
  for(const [w,h,touch] of [[1440,810,false],[1024,768,false],[1720,720,false],[1024,768,true],[812,375,true]]){
    shell.fit(w/h,h,touch);
    const glass=housing.children.filter(o=>o.material.isShaderMaterial);
    assert.equal(glass.length,1);
    assert.equal(glass[0].material.depthWrite,false);
    assert.equal(glass[0].geometry.attributes.position.count,touch&&h<700?6:12);
    assert(housing.children.reduce((n,m)=>n+m.geometry.attributes.position.count/3,0)<6000);
    const camera=new THREE.PerspectiveCamera(70,w/h,.05,20);
    cab.holoRoot.scale.x=camera.aspect/(16/9);
    cab.holoRoot.updateMatrixWorld(true);
    const boxes={};
    for(const {k,mesh} of cab.holos){
      if(!shell.active.has(k))continue;
      const p=mesh.geometry.attributes.position,box=boxes[k]=new THREE.Box3();
      for(let i=0;i<p.count;i++)box.expandByPoint(new THREE.Vector3().fromBufferAttribute(p,i).applyMatrix4(mesh.matrixWorld).project(camera));
      assert(box.max.x<-.6||box.min.x>.6,k+' 侵入前窗');
      if(!touch)assert(box.max.y<.25,k+' 遮住前窗上緣');
      if(touch&&box.min.x>0)assert(box.min.y>-.01,k+' 遮住操作區');
    }
    assert(boxes.arms&&boxes.radar);
    if(!touch){
      assert.equal(Object.keys(boxes).length,7);
      assert(boxes.status.min.y>boxes.radar.max.y-.05);
      assert(boxes.spd.max.x<boxes.alt.min.x);
    }
  }
});

test('全視野投影避開準星，旋轉平板與來回切換座艙後仍對齊鎖定影像',()=>{
  const cab=mockCockpit('cangyan'), shell=buildCockpitShell(cab);
  const housing=cab.holoRoot.children.find(g=>!cab.holos.some(h=>h.mesh.parent===g));
  for(const [w,h,touch] of [[1440,810,false],[1024,768,false],[1024,768,true],[812,375,true],[1720,720,false]]){
    for (const panorama of [true,false,true]) {
      cab.panorama=panorama;
      shell.fit(w/h,h,touch);
      assert.equal(housing.children.length,panorama?0:4);
      assert.deepEqual(cab.target.geometry.attributes.position.array,cab.arms.geometry.attributes.position.array);
      const camera=new THREE.PerspectiveCamera(70,w/h,.05,20);
      cab.holoRoot.scale.x=camera.aspect/(16/9);
      cab.holoRoot.updateMatrixWorld(true);
      assert(shell.active.has('radar') && shell.active.has('arms'));
      for(const {k,mesh} of cab.holos){
        if(!shell.active.has(k))continue;
        const pos=mesh.geometry.attributes.position;
        for(let i=0;i<pos.count;i++){
          const p=new THREE.Vector3().fromBufferAttribute(pos,i).applyMatrix4(mesh.matrixWorld).project(camera);
          assert(Math.abs(p.x)>.36 && Math.abs(p.x)<1 && Math.abs(p.y)<1,k+' 不在安全顯示範圍');
          assert(p.z>0 && p.z<1);
        }
      }
    }
  }
});
