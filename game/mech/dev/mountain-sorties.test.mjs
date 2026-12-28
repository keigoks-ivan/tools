import test from 'node:test';
import assert from 'node:assert/strict';
import { BufferGeometry, Group, MeshStandardMaterial, Texture, Vector3 } from 'three';
import { World } from '../env.js';
import { fieldLayout } from '../battlefields.js';
import { STAGE_DATA } from '../stages.js';
import { Encounter, parse } from '../encounter.js';
import { buildMountainSortie } from '../mountain-sorties.mjs';
import { trace } from '../field-kit.mjs';

// 草葉貼圖在瀏覽器裡用畫布現畫，測試只需要一張空畫布
globalThis.document??={createElement:()=>({getContext:()=>new Proxy({},{get:()=>()=>{},set:()=>true})})};

function fixture(n,sec=0) {
  const D=STAGE_DATA[n-1],R=D.route,L=fieldLayout(D.battlefield,R),group=new Group();
  const w=Object.assign(Object.create(World.prototype),{fieldRoute:R,battlefield:D.battlefield,
    terrain:{height:()=>0},fieldPath:trace(R.pts),trample:[],
    A:{asphD:new Texture(),asphN:new Texture(),rubD:new Texture(),rubN:new Texture()},fieldRock:{geo:new BufferGeometry(),mat:new MeshStandardMaterial()},boxes:[],grid:new Map(),cellSize:60,fieldRoofMaterial:new MeshStandardMaterial(),
    blds:L.structures.filter(s=>s.target).map(s=>({cx:s.x,cz:s.z,gy:0,st:0,hpMax:7})),
    hitBuilding(p,dmg) {
      const b=this.blds.find(b=>b.cx===p.x&&b.cz===p.z);
      assert(b && dmg>=b.hpMax);b.st=1;
    }});
  let triangles=0;
  w.mountainSite=buildMountainSortie(w,group,L,{
    bucket:()=>({p:[],quad(...q) {
      for(const v of q.slice(0,5))assert(v.every(Number.isFinite));
      triangles+=2;
    }}),
    box(b,...v){assert(v.slice(0,6).every(Number.isFinite));b.p.push(...v.slice(0,6));triangles+=10;},
    put(b,material){const mesh=new Group();mesh.material=material;group.add(mesh);},
  });
  const C={player:{pos:new Vector3(),vel:new Vector3(),flying:false},world:w,stats:{},def:D,events:[],enemies:[],
    note(){},say(){},lines(){},audio:{ui(){}},fx:{explosion(){}},flee(a){a.fled=a.dead=true;},
    spawn(){const a={pos:new Vector3(),vel:new Vector3(),m:{animate(){}},stagT:0};this.enemies.push(a);return a;}};
  const E=parse(R,n),e=new Encounter(C,E,sec);
  e.state='move';
  return {w,C,e,R,E,site:w.mountainSite,p:C.player,group,triangles};
}

test('山區四線各有十二段（第 4 關中段換成搶巨砲，十段），沿途穿過實體設施後可以抵達終點',()=>{
  for(const n of [4,5,6,9]) {
    const {w,E,e,site,R,triangles,group}=fixture(n);
    assert.equal(E.secs.length,n===4?10:12);
    assert(E.len>=3300 && E.len<3700, n+' / '+E.len);
    assert(triangles<{4:42000,5:26000,6:98000,9:48000}[n], n+' / '+triangles);
    assert(group.children.length<=40, n+' / '+group.children.length);
    e.sec=E.secs.length-1;site.update(e,.05);
    for(let i=1;i<R.pts.length;i++){
      const [ax,az]=R.pts[i-1],[x,z]=R.pts[i],height=R.secs.find(c=>c.at===i)?.climb||0;
      for(let j=0;j<=80;j++){
        const p=new Vector3(ax+(x-ax)*j/80,height,az+(z-az)*j/80);
        assert(!w.collide(p,4.2,height),n+' / '+i+' / '+j);
      }
    }
  }
});

test('兩道高堰須同時滿足高度、通過位置和飛行狀態，從檢查點可以重新起飛',()=>{
  for(const [sec,h] of [[2,48],[6,74]]) {
    const {e,site,p,E}=fixture(4,sec),at=E.pts[e.cur.at];
    p.pos.set(at.x,0,at.z);
    e.update(.05);e.fx(.05);
    assert.equal(e.state,'move');
    assert(e.deviceHint.includes(h+'m'));
    p.pos.y=h+1;assert(site.blocked(e));
    p.flying=true;p.pos.x+=33;assert(site.blocked(e));
    p.pos.x=at.x;p.pos.y=h-1;assert(site.blocked(e));
    p.pos.y=h;e.update(.05);
    assert.equal(e.state,'fight');
  }
});

test('空中護航機實際沿纜線移動，擊落結果寫入檢查點並改變黑犬的護盾',()=>{
  for(const intercepted of [false,true]) {
    const {C,e,site,E}=fixture(5,5);
    site.update(e,.05);
    const courier=C.enemies[0],start=courier.pos.z;
    for(let i=0;i<30;i++)site.update(e,.05);
    assert(courier.pos.z<start-30);
    e.sec=6;
    if(intercepted)courier.dead=true;
    for(let i=0;i<500;i++)site.update(e,.05);
    assert.equal(!!C.stats.intercepted,intercepted);
    assert.equal(!!courier.fled,!intercepted);
    e.sec=7;C.rifle={};C.parts={};e.clear(e.cur);
    assert.equal(C.cp.sec,8);
    assert.equal(!!C.cp.stats.intercepted,intercepted);
    const retry=new Encounter(C,E,C.cp.sec);
    retry.sec=11;retry.bossE={};retry.state='fight';
    site.update(retry,.05);site.update(retry,.05);
    assert.equal(!!retry.bossE.shieldEscort,!intercepted);
    assert.equal(C.enemies.length,intercepted?1:2);
  }
});

test('四條生產線各自連鎖，擊破旁邊的倉庫不會引爆主泵，重試可再次觸發',()=>{
  const {e,C,w,site,E}=fixture(6,2);
  const row=w.blds;
  row[0].st=1;
  site.update(e,1.5);assert.deepEqual(row.slice(0,3).map(b=>b.st),[1,0,0]);
  for(let index=0;index<4;index++){
    const n=index*3;
    row[n+1].st=1;
    site.update(e,.5);assert.equal(row[n].st,1);assert.equal(row[n+2].st,0);
    site.update(e,.58);assert.equal(row[n+2].st,1);
    assert(row.slice(n+3).every(b=>b.st===0));
  }
  for(const b of row)b.st=0;
  const retry=new Encounter(C,E,4);
  row[4].st=1;site.update(retry,.5);site.update(retry,.6);
  assert.deepEqual(row.slice(3,6).map(b=>b.st),[1,1,1]);
});

test('要塞通訊塔與三個控制室逐道解除封鎖，沒有飛越屋頂跳段或卡住重生點',()=>{
  const {e,p,w,E,site,C}=fixture(9,5);
  const gates=[58,-60,-180,-298];
  const shut=x=>w.collide(new Vector3(x,0,-240),3.4,0);
  site.update(e,.05);assert(gates.every(shut));
  for(const [i,x] of gates.entries()) {
    e.sec=i+5;e.state='fight';
    e.tg=[{b:{st:0}}];site.update(e,2);assert(shut(x));
    e.tg[0].b.st=1;site.update(e,.1);assert(shut(x));
    site.update(e,1.2);assert(!shut(x));
    assert(gates.slice(i+1).every(shut));
    if(i) {
      const v=E.pts[e.cur.at];
      p.pos.set(v.x,68,v.z);assert(site.blocked(e));
      p.pos.y=0;assert(!site.blocked(e));
      for(let k=0;k<3;k++){
        const a=site.tunnel({k},v);
        assert(a.ground && !w.collide(new Vector3(a.x,0,a.z),4,0));
      }
    }
  }
  const retry=new Encounter(C,E,8);
  site.update(retry,.05);
  assert.deepEqual(gates.map(shut),[false,false,false,true]);
  site.update(new Encounter(C,E,0),.05);
  assert(gates.every(shut));
});
