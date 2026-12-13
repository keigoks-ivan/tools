import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Euler, Quaternion, Vector3 } from '../lib/three.module.js';
import { movementSources, sampleMove } from './movement.js';

// Independently read from the AMC root channels at the midpoint (round
// down) and last frame. Millimetres from the first frame, +Z forward.
// No network connection or copies of the raw recordings needed at runtime.
const sources={
  jump:['01_01',709,890,120, [4,260,488], [28,-10,925]],
  runningJump:['75_01',119,180,60, [-34,355,1150], [-68,171,1832]],
  climb:['01_12',1770,2050,120, [-206,458,166], [-248,699,107]],
  pullUp:['01_12',492,654,120, [0,341,336], [26,593,-31]],
  stepUp:['01_02',447,765,120, [160,342,307], [192,677,810]],
  ladder:['13_33',175,773,120, [124,447,220], [156,893,512]],
  turn:['01_01',1018,1198,120, [43,-8,20], [42,-7,211]],
  crouch:['140_06',261,381,120, [50,-118,1], [-48,-182,26]],
  sidestep:['83_01',261,522,120, [-483,-179,367], [-783,4,705]]
};

const rotation=xyz=>new Quaternion().setFromEuler(new Euler(...xyz,'XYZ'));
const distance=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i]));

test('nine retargeted clips match CMU trial, frame range, rate and recorded displacement',()=>{
  assert.deepEqual(Object.keys(movementSources).sort(),Object.keys(sources).sort());
  for(const [name,[id,start,end,fps,mid,last]] of Object.entries(sources)){
    assert.deepEqual(movementSources[name],[id,start,end,fps]);
    const p=Math.floor((end-start)/2)/(end-start);
    const mm=t=>sampleMove(name,t).root.map(v=>v*1000);
    assert.ok(distance(mm(0),[0,0,0])<.1,name);
    assert.ok(distance(mm(p),mid)<5,name+' midpoint');
    assert.ok(distance(mm(1),last)<1,name+' end');
  }
});

test('non-looping clips clamp at both ends, reject unknown names and return independent samples',()=>{
  assert.equal(sampleMove('missing',.5),null);
  assert.equal(sampleMove('constructor',.5),null);
  for(const name of Object.keys(sources)){
    const first=sampleMove(name,0),last=sampleMove(name,1);
    for(const p of [-Infinity,-1,NaN,undefined])assert.deepEqual(sampleMove(name,p),first);
    for(const p of [1.1,Infinity])assert.deepEqual(sampleMove(name,p),last);
    assert.notDeepEqual(first,last);
    const copy=sampleMove(name,0);
    copy.left[0][0]=90;
    copy.shift[0]=70;
    assert.deepEqual(sampleMove(name,0),first);
  }
});

test('all joints play continuously at each original capture rate',()=>{
  for(const [name,[,start,end]] of Object.entries(sources)){
    let prev=null;
    for(let i=0;i<=end-start;i++){
      const q=sampleMove(name,i/(end-start));
      const joints=[q.hip,q.chest,q.head,...q.left,...q.right];
      assert.equal(joints.length,13);
      assert.ok([q.shift,q.root,...joints].every(v=>v.length===3&&v.every(Number.isFinite)));
      assert.ok(Number.isFinite(q.yaw));
      const pose=joints.map(rotation);
      if(prev){
        const label=name+' frame '+(i+start);
        assert.ok(distance(q.root,prev.q.root)<.095,label+' root');
        assert.ok(distance(q.shift,prev.q.shift)<.06,label+' shift');
        assert.ok(Math.abs(q.yaw-prev.q.yaw)<.2,label+' yaw');
        pose.forEach((r,k)=>assert.ok(r.angleTo(prev.pose[k])<.35,label+' joint '+k));
      }
      prev={q,pose};
    }
  }
});

// Forward kinematics in the actor's bind pose, measured from the ground.
function wrist(q,side) {
  const hip=rotation(q.hip),chest=hip.clone().multiply(rotation(q.chest));
  const [a,b]=side===1?q.left:q.right;
  const arm=chest.clone().multiply(rotation(a)),fore=arm.clone().multiply(rotation(b));
  return new Vector3(...q.shift).add(new Vector3(0,.957,0))
    .add(new Vector3(0,.097,0).applyQuaternion(hip))
    .add(new Vector3(side*.193,.375,0).applyQuaternion(chest))
    .add(new Vector3(side*.052,-.296,-.011).applyQuaternion(arm))
    .add(new Vector3(side*.01,-.348,.052).applyQuaternion(fore));
}

test('reach, pull and step up have distinct support phases',()=>{
  const reach=sampleMove('climb',.3),both=sampleMove('climb',.66);
  assert.ok(wrist(reach,-1).y>1.7&&wrist(reach,1).y<1.2);
  for(const s of [-1,1]){
    assert.ok(wrist(both,s).y>1.55);
    const start=wrist(sampleMove('pullUp',0),s),end=wrist(sampleMove('pullUp',1),s);
    assert.ok(start.y-end.y>.46);
    assert.ok(Math.abs(start.y-end.y-sampleMove('pullUp',1).root[1])<.08);
  }
  assert.ok(sampleMove('stepUp',1).root[2]>.75);
  assert.ok(sampleMove('ladder',1).root[1]>.85);
});

test('both jumps load, leave the ground and absorb the landing without doubling the flight arc',()=>{
  for(const [name,load,peak,land] of [['jump',.26,.55,.79],['runningJump',.17,.53,.82]]){
    const up=sampleMove(name,peak);
    assert.ok(up.root[1]>.22);
    assert.ok(up.shift[1]<.07);
    assert.ok(sampleMove(name,load).shift[1]<-.11);
    const landing=sampleMove(name,land),end=sampleMove(name,1);
    assert.ok(landing.shift[1]<end.shift[1]-.05);
    for(const leg of ['left','right'])assert.ok(landing[leg][3][0]>end[leg][3][0]+.35);
  }
  assert.ok(sampleMove('crouch',1).shift[1]<-.2);
  assert.ok(sampleMove('turn',1).yaw<-3);
  assert.ok(sampleMove('sidestep',1).root[0]<-.7);
});
