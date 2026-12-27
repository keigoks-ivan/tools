import test from 'node:test';
import assert from 'node:assert/strict';
import { Solid } from '../kit.js';
import { contactPatches } from '../contact.mjs';

const world=(...boxes)=>{const s=new Solid();for(const b of boxes)s.add(b);return s;};
const box=(o={})=>({x0:0,x1:2,y0:0,y1:1,z0:0,z1:2,mat:'metal',...o});

test('落地的箱子四周有接觸陰影，貼著地面',()=>{
  const b=box(),p=contactPatches(b,world(b));
  assert(p?.length>0);
  for(let i=0;i<p.length;i+=6)assert(p[i+1]>0&&p[i+1]<.05,'影子離開地面');
});
test('懸空的樑、玻璃和已經打壞的東西沒有接觸陰影',()=>{
  for(const o of [{y0:3,y1:4},{mat:'glass'},{dead:true}]) {
    const b=box(o),p=contactPatches(b,world(b));
    assert(!p||!p.length,JSON.stringify(o));
  }
});
test('斜放的箱子，影子跟著轉',()=>{
  const b=box({obb:{cx:1,cz:1,hx:1,hz:.3,ry:.6}}),p=contactPatches(b,world(b));
  assert(p?.length>0);
  let far=0;for(let i=0;i<p.length;i+=6)far=Math.max(far,Math.hypot(p[i]-1,p[i+2]-1));
  assert(far<2.2);
});
