// 支線只讀常駐駐軍，不改主線順序，也不靠附近模型是否載入判定清場。
import { DRONE } from './drone.mjs?v=1';
export class FieldOps {
  constructor(G, outposts) { this.G = G; this.outposts = outposts; this.claimed = new Set(); this.selected = null; }
  reset(saved) { this.claimed = new Set((Array.isArray(saved?.claimed) ? saved.claimed : []).filter(id => this.outposts.some(o => o.id === id))); this.selected = null; }
  snapshot() { return { claimed: [...this.claimed] }; }
  secured(o) { const rs = this.G.patrols.group(o); return rs.length === o.enemies.length && rs.length > 0 && rs.every(r => r.dead); }
  position(o) { return this.G.fieldItems[o.id]; }
  waypoint() { if(this.selected==='__pin')return this.pin ? { p: this.pin, name: '我的標記' } : null; if(this.selected==='__kitano')return this.G.scenicWaypoint || null;const o = this.outposts.find(o => o.id === this.selected); return o ? { p: this.position(o), name: o.name } : null; }
  status(o) { return this.claimed.has(o.id) ? '補給已領取' : this.secured(o) ? '已清除 · 可領補給' : '敵軍駐守'; }
  update(input) {
    const G = this.G;
    if (G.scout.active || G.player.dead || G.hud.prompt) return;
    for (const o of this.outposts) {
      if (this.claimed.has(o.id) || !this.secured(o)) continue;
      const p = this.position(o);
      if (G.player.pos.distanceTo(p) > 2.3 || !G.solid.sees(G.playerEye, p)) continue;
      G.hud.prompt = `按 E 領取 ${o.name}補給`;
      if (!input.pressed('KeyE') && !input.pressed('Tlock')) return;
      this.claimed.add(o.id); G.player.hp = Math.min(100, G.player.hp + 35); G.nadeN = Math.min(5, G.nadeN + 2); G.vm.refill();
      if (!G.scout.destroyed) { G.scout.hp = DRONE.hp; G.scout.missiles = DRONE.missile.max; G.scout.battery = DRONE.battery; }
      G.hud.prompt = null; G.hud.note('哨站補給：生命＋35、手榴彈＋2、彈匣補滿', '#b7efad');
      if (this.selected === o.id) this.selected = null;
      G.onFieldClaim?.(); return;
    }
  }
}
