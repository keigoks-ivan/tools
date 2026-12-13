import test from 'node:test';
import assert from 'node:assert/strict';
import { stations } from '../relief-ops.mjs';
import { ENCOUNTERS } from '../script.js';
import { taskAt } from '../field-console.mjs';

function mission(id,story={}){
  const spec=stations.find(s=>s.id==='relief'+id);
  let done=null,saves=0,ops=0;
  const api={data:{},story,note(){},sound(){},save(){saves++;},finish(msg,flags){done={msg,flags};}};
  let ui=spec.create(api);
  function reload(){api.data=JSON.parse(JSON.stringify(api.data));ui=spec.create(api);}
  function click(x,y,u=x,v=y){
    ui.pointer('down',x,y);if(u!==x||v!==y)ui.pointer('move',u,v);ui.pointer('up',u,v);ops++;
  }
  function key(code){ui.key(code,true);ui.key(code,false);ops++;}
  return {
    click,key,reload,get f(){return api.data.field;},hint:()=>ui.hint(),tick:dt=>ui.tick(dt),
    next(n){
      const oldSaves=saves;
      assert.equal(api.data.round,n);
      assert.equal(done,null);
      reload();click(1012,486);
      if(n<2){
        assert.equal(api.data.round,n+1,spec.id+' '+n+' did not advance '+JSON.stringify(api.data.field));
        assert(saves>oldSaves);
      }else{
        assert(done?.flags?.[spec.id],spec.id+' did not set its flag');
        assert(ops>9);
      }
    },
  };
}

test('first pair operations hook every route, including transit and both alternate D1 exits',()=>{
  const events=Object.fromEntries(ENCOUNTERS.map(e=>[e.id,e]));
  for(const breach of ['factory','arcade','vehicle','street'])for(const bypass of [false,true])for(const rescued of [false,true]){
    const G={journeyState:{breach,rewire:bypass,cashier:bypass,transit:bypass,trainRescue:rescued}};
    const out=[];
    for(const id of ['A','B','B2','C','C2','C3','D0','D','D1','D2','D3'])for(const step of events[id].operation.steps(G)){
      const s=taskAt(stations,id,step.label);
      if(s)out.push(s.id);
    }
    assert.deepEqual(out,stations.map(s=>s.id));
  }
});

test('three smoke zones are solvable within inventory and restore after a mistaken placement',()=>{
  const o=mission('Vented');
  o.click(82,76);o.click(910,402);
  assert.equal(o.f.fans.length,0);
  for(const [n,[w,rows,places]]of [[7,4,[0,23,12,20]],[8,5,[9,7,18,33,29,32]],[9,5,[6,18,2,37,12,34,41]]].entries()){
    for(const j of places)o.click(31+(j%w+.5)*770/w,40+(Math.floor(j/w)+.5)*455/rows);
    o.next(n);
  }
});

test('dial and bearings work without sound and the rescue coordinates persist',()=>{
  const o=mission('Radio');
  for(const [n,[knobs,x,y]] of [[[32,71,58],210,174],[[76,36,82],518,295],[[56,88,23],345,361]].entries()){
    knobs.forEach((k,j)=>o.click(170,345+j*67,157+5.6*k,345+j*67));o.click(992,332);o.reload();
    assert(o.f.locate);o.click(x,y);o.click(998,244);o.click(x,y);
    o.click(80,110);assert(!o.f.sent);o.click(x,y);o.next(n);
  }
});

test('three current trees can be restored, both with and without radio assistance',()=>{
  for(const reliefRadio of [false,true]){
    const o=mission('Light',{reliefRadio});
    for(const [n,[w,rows]]of [[5,3],[6,4],[7,4]].entries()){
      if(reliefRadio){const old=o.f.wire[0];o.click(66,83);assert.equal(o.f.wire[0],old);}
      for(let t=0;t<60;t++){
        const hint=o.hint().match(/\d+/g);
        if(!hint)break;
        const [r,a,k]=hint.map(Number);
        for(let i=0;i<k;i++)o.click(34+(a-.5)*764/w,45+(r-.5)*450/rows);
      }
      o.next(n);
    }
  }
});

test('passengers must return the tractor and all three transfer plans fit battery capacity',()=>{
  const o=mission('East');
  for(const [n,moves] of [[[0,1],[0],[0,2]],[[0,1],[0],[2,3],[1],[0,1]],[[0,1],[0],[3,4],[1],[0,1],[0],[0,2]]].entries()){
    for(const ids of moves){
      for(const i of ids)o.click(o.f.east?652:121,130+i*80);
      o.click(412,448);assert(o.f.energy>=0);
    }
    o.next(n);
  }
});

test('forklift can park all pallets using only keyboard input',()=>{
  const o=mission('Tow');
  for(const [n,s]of ['LLDLDLLULLDRRR','LLLUULLDDRRUULDRDRRRRURULL','LUULLLLRRRRURRDLLLLLDLURRRRDDRURULLLLL'].entries()){
    for(const ch of s)o.key('Arrow'+({L:'Left',R:'Right',U:'Up',D:'Down'}[ch]));
    o.next(n);
  }
});

test('turnout route only latches after a train crosses it; a misrouted car returns to the queue',()=>{
  const o=mission('Rail',{reliefTow:true});
  o.key('Space');for(let i=0;i<210;i++)o.tick(1/30);o.key('Space');
  const p=JSON.stringify(o.f);o.tick(.05);assert.equal(p,JSON.stringify(o.f));o.reload();
  assert(o.f.queue.includes(1));
  for(let n=0;n<3;n++){
    o.key('Space');
    for(let t=0;t<1800&&o.f.running;t++){
      for(const c of o.f.cars){
        const i=c.x<236?0:c.x<480?1+c.branch:-1;
        if(i===-1)continue;
        const needle=i?c.to%2:c.to>>1;
        if(o.f.switches[i]!==needle)o.key('Digit'+(i+1));
      }
      o.tick(1/30);
    }
    assert(!o.f.running);o.next(n);
  }
});

test('gantry clears every manifest without exceeding four layers, also after the crew shifts a container',()=>{
  for(const reliefRail of [false,true]){
    const o=mission('Cargo',{reliefRail});
    const pick=i=>o.click(162+i*170,312);
    for(let n=0;n<3;n++){
      for(let i=0;i<80;i++){
        const piles=o.f.piles,k=piles.findIndex(a=>a.includes(o.f.next));
        if(k<0)break;
        pick(k);
        if(piles[k].at(-1)===o.f.next)o.click(436,454);
        else pick(piles.findIndex((a,j)=>j!==k&&a.length<4));
        assert(piles.every(a=>a.length<=4));
      }
      o.next(n);
    }
  }
});

test('vehicle timing avoids both closures and simultaneous bookings, in all dispatches',()=>{
  const o=mission('Convoy',{reliefCargo:true});
  for(const [n,plan]of [[0,3,5],[0,1,3,5],[0,2,4,3,5]].entries()){
    plan.forEach((v,i)=>o.click(242,134+75*i,242+(v-o.f.slots[i])*58,134+75*i));
    o.next(n);
  }
});

test('radio starts with a surveyed bearing after the workshop rescue; the other station still has to tune in',()=>{
  const o=mission('Radio',{reliefVented:true});
  const bearing=o.f.headings[0];
  assert.equal(o.f.source,1);
  for(const [j,v]of [32,71,58].entries())o.click(157+5.6*v,345+67*j);
  o.click(987,332);
  o.click(210,174);o.reload();
  assert.equal(o.f.headings[0],bearing);
  assert(!o.f.sent);o.click(210,174);assert(o.f.sent);
});

test('supply traffic restores the bay at the saved height and lights only the available route',async()=>{
  const THREE=await import('three');
  const {Solid,SURFACES}=await import('../kit.js');
  const {createIndustrialDistrict}=await import('../industrial-district.mjs');
  const mats=Object.fromEntries([...SURFACES,'lamp','hazard','paint','painted','paint2','void'].map(k=>[k,new THREE.MeshStandardMaterial()]));
  const solid=new Solid(),root=new THREE.Group(),district=createIndustrialDistrict(root,solid,mats);
  const s={breach:'street'},done=new Set(),G={journeyState:s,player:{pos:new THREE.Vector3(5,0,-42)},ground:{}};
  district.reset(G,done);
  const deck=root.getObjectByName('荷役車・昇降台'),guide=root.getObjectByName('東側車庫・誘導灯');
  const high=deck.position.y;
  assert.equal(guide.visible,false);
  s.reliefTow=true;
  district.update(.5,G,done);
  assert(deck.position.y<high);
  const partial=deck.position.y;
  district.update(1,G,done);
  const low=deck.position.y;
  assert(low<partial);
  assert.equal(guide.visible,false);
  s.reliefRail=true;
  district.reset(G,done);
  assert.equal(deck.position.y,low);
  assert.equal(guide.visible,true);
  s.reliefTow=s.reliefRail=false;
  district.reset(G,done);
  assert.equal(deck.position.y,high);
  assert.equal(guide.visible,false);
});
