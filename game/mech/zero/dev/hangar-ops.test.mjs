import test from 'node:test';
import assert from 'node:assert/strict';
import { stations,patterns,breakers,reach } from '../hangar-ops.mjs';
import { taskAt,workIndex } from '../field-console.mjs';
import { watchLog,logPanel } from '../watch-log.mjs';
import { ENCOUNTERS } from '../script.js';

test('hangar operations reconnect by label with either path through the service floor',()=>{
  for(const engineer of [false,true]){
    const story={engineer},ids=[];
    for(const id of ['F','G1','G3','G4']){
      const steps=ENCOUNTERS.find(e=>e.id===id).operation.steps({journeyState:story});
      steps.forEach(({label},i)=>{
        const spec=taskAt(stations,id,label);
        if(!spec)return;
        ids.push(spec.id);
        assert.equal(workIndex({work:{encounter:id,label}},id,steps),i);
      });
    }
    assert.deepEqual(ids,stations.map(s=>s.id));
  }
});

function bench(spec,story){
  let data={},ui,done;
  const load=()=>{
    data=JSON.parse(JSON.stringify(data));
    ui=spec.create({data,story,sound(){},note(){},save(){},finish(_,flags){done=flags;}});
  };
  const tap=(x,y)=>{ui.pointer('down',x,y);ui.pointer('up',x,y);};
  const key=k=>ui.key(k,true);
  load();
  for(let n=0;n<3;n++){
    assert.equal(data.n,n);
    key('Enter');
    assert.equal(data.n,n);
    assert(!done);
    const f=data.unit;
    if(spec.id==='panelJig'){
      const rows=patterns[n],p=Math.floor(424/rows.length);
      for(const [i,q] of f.parts.entries()){
        if(q.at)continue;
        const letter=String.fromCharCode(65+i);
        const u=Math.min(...rows.map(row=>row.indexOf(letter)).filter(x=>x>=0));
        const v=rows.findIndex(row=>row.includes(letter));
        tap(540+i%2*144,75+Math.floor(i/2)*105);
        for(let j=0;q.r&&j<4;j++)key('Space');
        tap(54+(u+.5)*p,54+(v+.5)*p);
        assert.deepEqual(q.at,[u,v]);
      }
    }else if(spec.id==='cableRun'){
      const p=f.p,ring=i=>tap(414+315*Math.sin(2*Math.PI*i/p.length),269-202*Math.cos(2*Math.PI*i/p.length));
      for(let i=1;i<p.length;i++)if(p[i]!==i){ring(i);ring(p.indexOf(i));}
    }else if(spec.id==='driveShaft'){
      for(let j=0;f.slots.some(Boolean)&&j<20;j++){
        const [,letter,sign]=ui.hint().match(/([A-D]) 軸.*「(.)」/);
        key('Digit'+(letter.charCodeAt(0)-64));key(sign==='＋'?'ArrowRight':'ArrowLeft');
      }
      assert(!f.slots.some(Boolean));
    }else if(spec.id==='diagnostic'){
      const {w,cells,failed,left,size}=breakers[n];
      for(const mode of [1,2]){
        tap(mode===1?900:1100,165);
        for(const j of cells)if(!f.set[j]&&failed.includes(j)===(mode===1))tap(left+(j%w+.5)*size,42+(Math.floor(j/w)+.5)*size);
      }
    }else{
      for(let i=0;i<3+n;i++){
        const [a,b]=ui.hint().match(/-?\d+/g).map(Number);
        const [x,y]=reach(a,b)[1];
        assert(x>62&&x<765&&y>56&&y<476);
        tap(924+172*(a+82)/120,185);tap(924+172*(b-40)/90,287);tap(1010,346);
        assert.equal(f.done,i+1);
      }
    }
    load();tap(1020,482);
  }
  assert.equal(done?.[spec.id],true);
  Object.assign(story,done);
}
for(const support of [false,true])test('all 15 workshop sections can be solved and resumed '+(support?'with crew':'solo'),()=>{
  const story=support?{trainRescue:true,traceRiders:3,engineer:true,reliefConvoy:true}:{};
  for(const s of stations)bench(s,story);
  assert.deepEqual(story.sortieAid,{crew:support?3:0,charge:support?3:2});
});

test('foreground play log excludes pauses and idle time, and preserves previous chapters on resume',()=>{
  let saved;
  const log=watchLog(()=>saved,rows=>{saved=JSON.parse(JSON.stringify(rows));});
  log.start(false,0);
  for(let i=1;i<=60;i++)log.tick(i*1000,1,'operation',false);
  log.tick(65000,1,'travel',true);
  log.tick(66000,1,'combat',true);
  log.tick(67000,1,null,true);
  log.flush();log.start(true,90000);log.tick(91000,2,'rescue',true);
  assert.deepEqual(log.rows[0],{travel:0,operation:45,combat:1,rescue:0});
  assert.match(logPanel(log,2),/本輪累計 0 分 47 秒/);
  log.start(false,100000);
  assert.equal(log.rows[1].rescue,0);
});
