// 第二章開場的狙擊關：還沒有無人機，先爬上屋頂。
//   S0 哨兵不知道屋頂有人：一槍一個；打偏在旁邊、屍體被看到就會被發現。
//   S1 對面屋頂冒出三個狙擊手對狙（紅色瞄準線＝正在瞄你）。S2 突擊隊衝過來。清完才下去搶無人機。
import * as THREE from 'three';
export const SQUAD = { need: 7, near: 5.5 };
// 突擊隊一段一段往前衝，每段停在屋頂看得到的地方開火；三條路線錯開，不會排成一列
export const LANES = [
  [[4, -43.6], [-5, -42.4], [-21, -42.3], [-27, -43.4]],
  [[8, -45.6], [-3.4, -45.6], [-23, -45.6], [-26, -45.6]],
  [[-1, -43], [-8.6, -43.4], [-24, -43.5], [-28, -42.4]],
];
export function createOverwatch() {
  let on = false, loud = false, wait = 0, first = false; const down = new Set();
  const mine = (e) => e.def?.squad;
  function hush(G, k) {
    on = k; G.hushed = k; G.loud = k ? 0 : undefined; G.vm?.suppress?.(k);
    if (k) G.dark = { sight: (_, __, base) => G.roofs?.on || G.roofs?.moving ? 0 : Math.min(base, 12), dazzle: () => 1 }; else if (G.dark) G.dark = null;
  }
  function rush(e, dt) {
    const lane = LANES[e.id % 3], w = e.rush ??= { i: Math.max(0, lane.findIndex((p) => p[0] < e.pos.x)), t: 0 }, p = lane[w.i];
    if (Math.hypot(e.pos.x - p[0], e.pos.z - p[1]) < 1.4 || e.phase !== 'move') { if ((w.t += dt) > 3.4 && w.i < lane.length - 1) { w.i++; w.t = 0; } }
    const q = lane[w.i]; e.hunt = false; e.fallT = 0; e.coverT = 9;
    if (!w.at || w.at.x !== q[0] || e.cover !== w.at) { w.at = new THREE.Vector3(q[0], e.pos.y, q[1]); w.at.protected = false; e.cover = w.at; e.phase = 'move'; }
    else if (e.phase === 'hide') { e.phase = 'peek'; e.phaseT = 2.6; }
  }
  return {
    get quiet() { return on; }, get loud() { return loud; }, get fallen() { return down.size; },
    hide(G) { if (on) hush(G, false); },
    reset(G, chapter, done) { this.hide(G); down.clear(); loud = first = false; wait = 0; if (chapter === 2 && !done.has('S0')) hush(G, true); },
    // 子彈打在牆上、地上：旁邊的哨兵會聽到
    near(p, G) { if (!on) return; for (const e of G.enemies) if (!e.dead && e.s && e.pos.distanceTo(p) < SQUAD.near) e.alert(p, .7); },
    squadDown: () => down.size >= SQUAD.need,
    update(dt, G, chapter, done) {
      if (chapter !== 2) return;
      for (const e of G.enemies) if (mine(e) && e.dead) down.add(e.id);
      if (G.roofs?.on) for (const e of G.enemies) if (mine(e) && !e.dead && e.s && e.state === 'combat') rush(e, dt);
      if (!on) return;
      if (G.roofs?.on && !first) { first = true; G.hud.note?.('他們還沒發現你　一槍一個', '#8dffb0'); }
      if (done.has('S0')) { hush(G, false); G.brawl?.hold?.(.5, .3); G.hud.note?.('全倒　沒人發現', '#8dffb0'); return; }
      if (G.enemies.some((e) => !e.dead && e.s && e.state === 'combat')) { if ((wait += dt) > .5) { hush(G, false); loud = true; G.hud.note?.('被發現了', '#ff6a55'); G.audio?.radio?.('enemy'); } } else wait = 0;
    },
  };
}
