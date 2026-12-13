import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../lib/three.module.js';
import { createActor } from './actor.js';
import { moonCuts } from './moon-motion.js';

const position=joint=>joint.getWorldPosition(new T.Vector3());
const rotation=joint=>joint.getWorldQuaternion(new T.Quaternion());
const materials={};

test('the two moon handoffs meet the belt on a translated, rotated actor',()=>{
  const actor=createActor(T,materials);
  actor.root.position.set(4.8,.75,-9);
  actor.root.rotation.y=-1.72;
  let t=0;
  for(const [move,p] of [['draw',.395],['sheathe',.613]]){
    actor.update(t+=1/60,0,move,p);
    const mark=new T.Vector3(0,-.108,0).applyEuler(new T.Euler(-2.24,-.36,.02,'YXZ'));
    assert.ok(position(actor.rightHand).distanceTo(actor.hipMount.localToWorld(mark))<.002);
    // The forearm must pass in front of the tunic at both handoffs.
    const elbow=actor.rightHand.parent.parent;
    const chest=elbow.parent.parent;
    assert.ok(chest.worldToLocal(position(elbow)).z>.16);
  }
});

test('the moon sequence continues through both seams, with three distinct beats',()=>{
  const a=createActor(T,materials);
  let t=0;
  a.update(t,0,'draw',1);
  const rest=position(a.rightHand);
  for(let combo=1;combo<=3;combo++){
    const {peak,duration}=moonCuts[combo-1];
    const sample=p=>{
      a.update(t+=1/120,0,'slash',p,'blade',combo,{drawn:true});
      return position(a.rightHand);
    };
    const last=position(a.rightHand),pose=rotation(a.rightHand);
    assert.ok(sample(0).distanceTo(last)<.015);
    assert.ok(rotation(a.rightHand).angleTo(pose)<.03);
    for(let i=1;i<duration*120*(peak-.03);i++)sample(i/(120*duration));
    const before=sample(peak-.03),hit=sample(peak),after=sample(peak+.03);
    assert.ok(hit.z>.40 && before.distanceTo(after)>.09);
    if(combo===1)assert.ok(after.x>before.x && after.y<before.y);
    if(combo===2)assert.ok(after.x<before.x && after.y>before.y);
    if(combo===3)assert.ok(after.y<before.y && hit.y<.65);
    const end=sample(1);
    if(combo<3)assert.ok(end.distanceTo(rest)>.28);
  }
  for(let i=0;i<20;i++)a.update(t+=1/120,0,'idle',0,'blade',1,{drawn:true});
  assert.ok(position(a.rightHand).distanceTo(rest)<.018);
  a.update(t+=1/60,0,'sheathe',0,'blade',1,{drawn:true});
  assert.ok(position(a.rightHand).distanceTo(rest)<.018);
});

test('the full-body take clears the cap and settles after a single airborne turn',()=>{
  const a=createActor(T,materials);
  const hip=a.hipMount.parent,head=a.backMount.parent.children.find(b=>b.isBone&&b.position.y>.4);
  let height=0,low=Infinity,t=0;
  for(let i=0;i<=240;i++){
    const combo=1+Math.min(2,Math.floor(i/80));
    a.update(t+=1/120,0,'slash',i/80-combo+1,'blade',combo,{drawn:true});
    const start=position(a.rightHand),end=a.rightHand.localToWorld(new T.Vector3(0,0,.92));
    const center=head.localToWorld(new T.Vector3(0,.105,0));
    const near=new T.Line3(start,end).closestPointToPoint(center,true,new T.Vector3());
    assert.ok(near.distanceTo(center)>.145);
    height=Math.max(height,hip.position.y);
    low=Math.min(low,hip.position.y);
  }
  assert.ok(height>1.2 && low<.5 && hip.position.y>.72 && hip.position.y<.92);
});

test('sun sigils stay separated through a long hold and follow through on release',()=>{
  const a=createActor(T,materials);
  const cast=(t,p)=>a.update(t,0,'cast',p,'bow');
  for(let i=0;i<=36;i++)cast(i/60,.56*i/36);
  const left=position(a.leftHand),right=position(a.rightHand);
  assert.ok(left.distanceTo(right)>.54 && right.y>1.34 && left.z>.64);
  let drift=0;
  for(let i=37;i<=217;i++){
    cast(i/60,.56);
    drift=Math.max(drift,left.distanceTo(position(a.leftHand)));
    assert.ok(right.distanceTo(position(a.rightHand))<.019);
  }
  assert.ok(drift>.003 && drift<.019);
  for(let i=1;i<=8;i++)cast((217+i)/60,.56+.02*i);
  assert.ok(position(a.rightHand).x<right.x-.22 && position(a.leftHand).z>.63);
  cast(4,1);
  assert.ok(position(a.leftHand).y<1 && position(a.rightHand).y<1);
});
