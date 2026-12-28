// 步行關的現場操作：一步一步走的任務和前傳共用；單純「按住 E」的控制站（試玩版的配電箱）在這裡。
import * as THREE from 'three';
import { createFootOperation as stepOperation } from '../zero/zero-ops.mjs';
import { Operation } from './operations.mjs';

const near = (p, x, z, r) => Math.hypot(p.x - x, p.z - z) < r;

export function createFootOperation(E, G, input) {
  if (E.operation.steps) return stepOperation(E, G, input);
  const def = E.operation, task = new Operation(def), props = [...(G.operationProps?.[E.id] || [])];
  const holding = () => input.keys.has('KeyE') || input.keys.has('Tlock');
  let shown = 0, guided = -1;
  for (const h of props) h.reset?.();
  return {
    task, crew: [], get done() { return task.done; }, get escaped() { return def.breakthrough && task.done; },
    get reader() { return props[task.index]?.reader; }, get scan() { return task.done ? 0 : task.fraction; },
    get status() { return task.done ? def.success || '完成' : `${task.point.label}　${Math.round(task.fraction * 100)}%`; },
    update(dt) {
      if (task.done) return;
      const p = G.player.pos, onFoot = !G.scout?.active && !G.player.dead && !G.ground?.occupied, point = task.point, level = Math.abs((p.y || 0) - (point.y || 0)) < 1.45;
      if (guided !== task.index && G.routeObj) { guided = task.index; G.hud.obj = G.routeObj([[point[0], point[1], point.y || 0]]); }
      if (onFoot && level) task.step(dt, { player: [p.x, p.z], held: holding(), hurt: G.player.hurtT < .25, onFoot, altitude: (p.y || 0) - (point.y || 0) });
      for (; shown < task.index; shown++) props[shown]?.install();
      if (task.done) { if (E.targets || E.pickups) G.hud.obj = null; return; }
      const now = task.point, prop = props[task.index];
      G.hud.pins.push({ p: prop?.pin || prop?.p || new THREE.Vector3(now[0], now.y || 0, now[1]), h: prop?.pin ? .25 : 1.2 });
      if (onFoot && level && near(p, now[0], now[1], def.radius || 2)) G.hud.prompt = `${input.touch?.on ? '按住互動' : '按住 E'}　${now.label} ${Math.round(task.fraction * 100)}%`;
    },
    complete() { G.hud.note(def.success || '完成', '#a5d9ad'); }, dispose() {},
  };
}
