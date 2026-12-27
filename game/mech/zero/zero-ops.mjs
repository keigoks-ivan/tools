// 前傳徒步任務。引導與抵達判定共用 [x, z, 樓層高度]，舊遭遇 id 仍是存檔邊界。
import * as THREE from 'three';

const v = ([x, z, y = 0], h = 0) => new THREE.Vector3(x, y + h, z);
const inside = (p, [x, z, y = 0], r = 1.65) => Math.abs(p.y - y) < 1.35 && Math.hypot(p.x - x, p.z - z) < r;

export function createFootOperation(E, G, input) {
  const { journey, targets, items } = G.map;
  const state = G.journeyState;
  const spec = E.operation;
  const steps = spec.steps(G);
  let index = 0, route, selected, preview, chosen;
  const resume = state.trail;
  if (resume?.id === E.id && Number.isInteger(resume.next) && resume.next>0 && resume.next<steps.length && steps[resume.next-1].checkpoint) index=resume.next;
  // 舊版只有完成現場互動後才寫入 work。保留已選的路線，接回原步驟。
  const pending=state.work?.encounter===E.id?state.work:null;
  const target=pending?steps.findIndex(step=>step.label===pending.label):-1;
  if(target>=0)index=target;
  else if(pending)delete state.work;
  const task = { time: 0, get index() { return index; }, get point() { return steps[index]?.at; } };
  const touch = input.touch?.on;
  function advance(step) {
    // 現場設備與救援動畫隨主線推進。
    if(E.id==='A'&&index===0)state.reliefVented=true;
    if(E.id==='D1')state.reliefTow=true;
    if(E.id==='D2')state.reliefRail=true;
    if(E.id==='D3'&&index===1)state.reliefCargo=true;
    if(E.id==='H2'&&index===steps.length-1)state.tracePatient=62;
    switch(step.event){
      case 'dispatch':state.reliefConvoy=true;break;
      case 'clinic':state.traceSlip='K42';break;
      case 'record':state.traceTape=true;break;
      case 'nurseCall':state.traceRescued=11;break;
      case 'stretcher':state.traceLanes=true;break;
      case 'split':state.traceRiders??=state.ambulance?4:2;break;
      case 'storeGate':state.traceLift=true;break;
    }
    if (step.event==='radio'||step.event==='record') G.audio.radio('in');
    else if (step.use) G.audio.door(v(step.at));
    if (step.event) journey.act(step.event, G);
    if (step.say && !(E.id==='A'&&state.householdActive)) G.hud.say(...step.say, 3.2, true);
    index++; route = null;
    if (step.checkpoint) {
      state.trail={id:E.id,next:index};
      G.saveJourney();
    }
    if (index === steps.length && E.targets) G.hud.obj = null;
  }
  const P = q => v(q), way = (step, id) => (step.fork[id] || [...step.via, step.at]).map(P);
  return {
    // 戰術地圖用：現在有哪幾條路、選了哪一條、附近的支線
    get chosen() { return chosen || preview; },
    get choices() { const step = steps[index]; return step?.fork && !state.transport ? ['arcade', 'vehicle', 'factory', 'street'].map(id => ({ id, pts: way(step, id) })) : []; },
    get spur() { const s = steps[index]?.spur; return s && !state[s.id] ? { label: s.label, p: v(s.at) } : null; },
    pick(id) { chosen = id; route = null; G.hud.obj = G.routeObj(steps[index].fork[id] || [...steps[index].via, steps[index].at]); preview = id; },
    task, crew: [],
    get done() { return index === steps.length; },
    get status() {
      const step=steps[index];
      if(!step||step.fork&&G.ground.occupied)return '';
      if(step.rescue&&state.ambulance)return '救護車已出發，穿過地下停車場前往西梯';
      return step.spur&&state[step.spur.id]?step.spur.after:step.label;
    },
    update(dt) {
      task.time += dt;
      const p = G.player.pos, step = steps[index];
      if (!step || G.player.dead) return;
      if(pending&&index===target){
        selected=pending.selected;
        if(pending.result?.flags)Object.assign(state,pending.result.flags);
        delete state.work;
        if(step.use)journey.operate(step.event,1);
        advance(step);
        return;
      }
      if (step.fork) {
        const side = chosen || (p.z > -40 ? 'arcade' : p.z < -43.4 ? 'factory' : 'vehicle');
        if (preview !== side || !G.hud.obj) {
          preview = side;
          route = G.routeObj(step.fork[side] || [...step.via, step.at]);
          G.hud.obj = route;
        }
      } else if (!route || step.fallback && p.y < 9 && !route.recovery) {
        const recovery = step.fallback && p.y < 9;
        route = G.routeObj([...(recovery ? step.fallback : step.via || []), step.at]);
        route.recovery = !!recovery;
        G.hud.obj = route;
      }
      const interact = input.keys.has('KeyE') || input.keys.has('Tlock');
      if (step.fork) {
        const branch = state.transport ? 'vehicle' : p.z < -48.4 && p.x > -36 && p.x < -6
          ? 'factory' : p.z > -34 && p.x > -36 && p.x < -14 ? 'arcade' : p.x > -27 ? 'street' : null;
        if (branch) { state.breach = branch; advance(step); }
        return;
      }
      // Side actions are available while following the current route. They
      // never consume its checkpoint or send the guide back to the side room.
      const spur=step.spur;
      if(spur&&!state[spur.id]&&!G.scout?.active){
        G.hud.pins.push({p:v(spur.at,1.05),h:.24});
        if(inside(p,spur.at,1.65)){
          G.hud.prompt=(touch?'點互動':'按 E')+'　支線・'+spur.label;
          if(input.pressed?.('KeyE')||input.pressed?.('Tlock')){
            journey.act(spur.id,G);
            route=null;G.hud.prompt=null;G.saveJourney();
          }
          return;
        }
      }
      if (step.auto) {
        if (step.auto(G,dt,input)) advance(step);
        return;
      }
      if (step.alternate) {
        const target = targets[step.alternate]?.obj;
        if (target && !target.alive) { selected = 'alternate'; advance(step); return; }
        if (target?.alive) G.hud.pins.push({ p: targets[step.alternate].p, h: .5 });
      }
      if (G.scout?.active) return;
      if(step.event==='diversion'&&state.diverted){advance(step);return;}
      if (step.rescue&&!state.ambulance) {
        const van=[-17,39.8,-4.2];
        G.hud.pins.push({p:v(van,1.3),h:.4});
        if (inside(p,van,1.55)) {
          G.hud.prompt=touch?'點互動　打開救護車車燈':'按 E　打開救護車車燈';
          if(input.pressed?.('KeyE')||input.pressed?.('Tlock')){
            G.hud.prompt=null;
            journey.act('ambulance',G);
            advance(step);
            return;
          }
        }
      }
      if (step.item) G.hud.pins.push({ p: items[step.item].pin, h: .15 });
      if (!inside(p, step.at, step.r)) return;
      if (step.use) {
        G.hud.prompt = (touch ? '點互動' : '按 E') + '　' + step.label;
        if (!interact&&!input.pressed?.('KeyE')&&!input.pressed?.('Tlock')) return;
        journey.operate(step.event,1);
        G.hud.prompt = null;
      }
      advance(step);
    },
    complete() {
      if (state.trail?.id===E.id) delete state.trail;
      if (spec.choice) state[spec.choice] = selected || 'manual';
      if (spec.success) G.hud.note(typeof spec.success === 'function' ? spec.success(G) : spec.success, '#b7edcf');
    },
    dispose() {},
  };
}
