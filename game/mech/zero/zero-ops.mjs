// 前傳徒步任務。引導與抵達判定共用 [x, z, 樓層高度]，舊遭遇 id 仍是存檔邊界。
import * as THREE from 'three';

const v = ([x, z, y = 0], h = 0) => new THREE.Vector3(x, y + h, z);
const inside = (p, [x, z, y = 0], r = 1.65) => Math.abs(p.y - y) < 1.35 && Math.hypot(p.x - x, p.z - z) < r;

export function createFootOperation(E, G, input) {
  const { journey, targets, items } = G.map;
  const state = G.journeyState;
  const spec = E.operation;
  const steps = spec.steps(G);
  let index = 0, hold = 0, route, selected, preview;
  const task = { time: 0, get index() { return index; }, get point() { return steps[index]?.at; } };
  const touch = input.touch?.on;
  function advance(step) {
    if (step.event==='radio'||step.event==='record') G.audio.radio('in');
    else if (step.use) G.audio.door(v(step.at));
    if (step.event) journey.act(step.event, G);
    if (step.say) G.hud.say(...step.say, 3.2, true);
    index++; hold = 0; route = null;
    if (index === steps.length && E.targets) G.hud.obj = null;
  }
  return {
    task, crew: [],
    get done() { return index === steps.length; },
    get status() { return steps[index]?.label || ''; },
    update(dt) {
      task.time += dt;
      const p = G.player.pos, step = steps[index];
      if (!step || G.player.dead) return;
      if (step.fork) {
        const side = p.z > -40 ? 'arcade' : p.z < -43.4 ? 'factory' : 'vehicle';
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
      if (step.auto) {
        if (step.auto(G)) advance(step);
        return;
      }
      if (step.alternate) {
        const target = targets[step.alternate]?.obj;
        if (target && !target.alive) { selected = 'alternate'; advance(step); return; }
        if (target?.alive) G.hud.pins.push({ p: targets[step.alternate].p, h: .5 });
      }
      if (G.scout?.active) return;
      if (step.item) G.hud.pins.push({ p: items[step.item].pin, h: .15 });
      if (!inside(p, step.at, step.r)) { hold = 0; return; }
      if (step.use) {
        hold = interact ? hold + dt : 0;
        const duration = step.use;
        G.hud.prompt = (touch ? '按住互動' : '按住 E') + '　' + step.label + ' ' + Math.min(100, Math.floor(hold / duration * 100)) + '%';
        if (hold < duration) return;
        G.hud.prompt = null;
      }
      advance(step);
    },
    complete() {
      if (spec.choice) state[spec.choice] = selected || 'manual';
      if (spec.success) G.hud.note(typeof spec.success === 'function' ? spec.success(G) : spec.success, '#b7edcf');
    },
    dispose() {},
  };
}
