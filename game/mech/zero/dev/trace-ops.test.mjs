import test from 'node:test';
import assert from 'node:assert/strict';
import { stations } from '../trace-ops.mjs';
import { taskAt } from '../field-console.mjs';
import { ENCOUNTERS } from '../script.js';

function rig(id,story={}) {
  const station=stations.find(s=>s.id==='trace'+id);
  let task;
  const t={
    data:{},story,sound(){},note(){},save(){t.stored=JSON.parse(JSON.stringify(t.data));},
    finish(msg,flags){t.done=flags;},
    hint(){return task.hint();},
    boot(){task=station.create(t);},
    reload(){t.data=structuredClone(t.stored);t.boot();},
    press(x,y){task.pointer('down',x,y);task.pointer('up',x,y);},
    drag(x,y,u,v){task.pointer('down',x,y);task.pointer('move',u,v);task.pointer('up',u,v);},
    key(code){task.key(code,true);task.key(code,false);},
    wait(seconds){for(let i=0;i<seconds*30;i++)task.tick(1/30);},
    next(){t.press(992,486);},
    undo(){t.press(992,419);}
  };
  t.boot();return t;
}
test('北野與高架各四座設備，病歷副本和車隊燈號不會跳過主線',()=>{
  assert.equal(new Set(stations.map(s=>s.id)).size,8);
  const map={kitano:{routes:Object.fromEntries(['walk','kazamidori','moegi','villa_8','villa_9'].map(k=>[k,Array(11).fill([1,2,3])]))}};
  for(const story of [{},{hillWarning:true,archiveLine:true,beacon:true}]){
    for(const s of stations){
      const e=ENCOUNTERS.find(e=>e.id===s.encounter);
      const steps=e.operation.steps({map,journeyState:story});
      assert.equal(steps.filter(p=>taskAt(stations,s.encounter,p.label)===s).length,1,s.id);
    }
  }
});

test('北野單據要先拼回正面。拖曳、旋轉與存檔可混用',()=>{
  const t=rig('Paper');
  t.next();assert.equal(t.data.i,0);assert(t.hint());
  for(const n of [3,4,3]){
    const w=780/n,h=480*n/t.data.tiles.length;
    const pt=i=>[26+w*(.5+i%n),27+h*(.5+Math.floor(i/n))];
    for(let i=0;i<t.data.tiles.length;i++){
      const j=t.data.tiles.findIndex(v=>Math.abs(v)===i+1);
      if(i!==j)t.drag(...pt(i),...pt(j));
      if(t.data.tiles[i]<0){t.press(...pt(i));t.press(...pt(i));}
      assert.equal(t.data.tiles[i],i+1);
    }
    t.reload();t.next();
  }
  assert.equal(t.done.traceSlip,'K42');
});

test('名冊交叉查驗、錄音同步，不能未比對就前進',()=>{
  const ward=rig('Ward');
  for(const [a,b,c]of [[1,3,0],[2,1,3],[4,0,2]]){
    ward.next();assert(!ward.done);assert(ward.hint());
    ward.drag(120,140+a*80,400,140+b*80);ward.reload();ward.press(670,140+c*80);ward.next();
  }
  assert.equal(ward.done.tracePatient,62);
  const tape=rig('Tape');
  for(const knobs of [[14,6,11],[5,17,7],[17,12,15]]){
    tape.next();assert(!tape.done);assert(tape.hint());
    knobs.forEach((k,i)=>tape.press(476+14.2*k,285+89*i));
    tape.reload();tape.key('Enter');
  }
  assert(tape.done.traceTape);
});

test('三區病床可以逐格連線，疏散出口會啟用兩種不同支援',()=>{
  const t=rig('Call');
  const layouts=[
    [6,5,[[1,2,3,4,5,11,17,16],[29,23,22,21,15,9,8,7,13,19],[27,26,25,24,18,12,6,0]]],
    [7,6,[[28,21,22,15,8,9,10,11,12,13],[41,34,27,20,19,18,17,16],[33,26,25,24,23,30,37,36],[14,7,0,1,2,3,4,5,6]]],
    [8,6,[[25,26,18,19,11,12,13,21,22,30],[44,45,46,38,39,31,23,15,7,6],[32,40,41,42,43,35,36,37,29],[24,16,17,9,10,2,3,4,5]]]
  ];
  for(const [w,h,paths]of layouts){
    const p=Math.min(790/w,490/h),at=i=>[413+p*(i%w+.5-w/2),270+p*(Math.floor(i/w)+.5-h/2)];
    t.next();assert(t.hint());
    for(const path of paths){
      for(const i of path)t.press(...at(i));
      t.reload();
    }
    t.next();
  }
  assert(t.data.choice);t.next();assert.deepEqual(t.done,{silentExit:true,traceRescued:11});
  t.reload();t.undo();assert.deepEqual(t.done,{ambulance:true,traceRescued:11});
});
test('三批路肩車輛至少需要 5、12、14 步，解題提示能從偏離路線的進度接回',()=>{
  const t=rig('Lanes',{ambulance:true});
  const plans=[
    [[5,6],[6,2],[7,24],[2,21],[0,16]],
    [[4,14],[3,8],[8,2],[1,4],[5,22],[7,33],[4,20],[0,15],[4,14],[7,32],[9,23],[0,16]],
    [[1,0],[7,6],[10,2],[5,20],[6,30],[2,27],[5,26],[4,20],[12,22],[0,15],[10,8],[8,2],[9,5],[0,16]]
  ];
  const pt=k=>[207+k%6*82,65+Math.floor(k/6)*82];
  t.drag(...pt(12),...pt(16));assert.equal(t.data.cars[0],13);t.undo();
  t.drag(...pt(30),...pt(33));assert(t.hint());t.undo();
  for(const plan of plans){
    for(const [i,to]of plan){
      t.drag(...pt(t.data.cars[i]),...pt(to));assert.equal(t.data.cars[i],to);
    }
    t.reload();t.next();
  }
  assert(t.done.beacon&&t.done.traceLanes);
});

test('橋面有完整救援和直接駛離兩種可行分支，回溯時不會重複領人',()=>{
  function travel(start,middle){
    const t=rig('Convoy');
    t.next();assert(!t.done);
    for(const path of [start,middle,'2101234432','2321012332']){
      for(const k of path.slice(1)){
        const j=t.data.trail.at(-1);
        t.key(['ArrowUp','ArrowRight','ArrowDown'][+k-j+1]);
        assert.equal(t.data.trail.at(-1),+k);
      }
      t.reload();t.undo();assert.equal(t.data.trail.length,9);t.press(773,254);
      t.next();
    }
    return t.done.traceRiders;
  }
  assert.equal(travel('2210122332','2343210012'),4);
  assert.equal(travel('2110001122','2122211012'),2);
});
test('吊籃有碰撞，三名工人可循高低不同的空隙撤走，最後可分配電工',()=>{
  const t=rig('Hoist',{traceRiders:2});
  function go(x,y){t.press(x,y);t.wait(6);t.reload();}
  go(750,382);assert(t.data.x<184);t.undo();
  const routes=[
    [[75,146],[343,146],[343,340],[520,340],[520,149],[754,149],[754,381]],
    [[252,382],[252,116],[403,116],[403,352],[547,352],[547,118],[754,118],[754,381]],
    [[74,120],[216,120],[216,367],[356,367],[356,112],[490,112],[490,378],[625,378],[625,122],[754,122],[754,381]]
  ];
  for(const paths of routes){
    for(const [x,y]of paths){
      go(x,y);assert(Math.abs(t.data.x-x)<2&&Math.abs(t.data.y-y)<2,[t.data.i,x,y,t.data.x,t.data.y].join());
    }
    t.next();
  }
  assert(t.data.choice);t.next();assert(t.done.relayOff);
  t.reload();t.undo();assert.equal(t.done.traceRiders,3);
});
test('三座橋的配重使用力矩計算，支援拖曳和點選交換',()=>{
  const t=rig('Span');
  for(const a of [[2,1,3,4],[6,3,1,5,4,2],[3,5,2,4,1,6]]){
    const n=a.length/2,pt=i=>[110+(i>=n?392:0)+(i%n)*121+(n===2?60:0),426];
    t.next();assert(!t.done);assert(t.hint());
    a.forEach((v,i)=>{
      const j=t.data.masses.indexOf(v);
      if(i===j)return;
      if(i%2)t.drag(...pt(i),...pt(j));
      else {t.press(...pt(i));t.press(...pt(j));}
    });
    t.reload();t.next();
  }
  assert(t.done.traceSpan);
});
