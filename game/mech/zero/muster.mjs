// 後備隊：交火中敵人變少時，一小隊接一小隊從街口補上。每段總數固定，打完就沒有。
import EXTRA from './muster-posts.mjs?v=10';

// 每段多出來的駐守位置（座標已在實際地圖上驗過），接在原本名單後面，舊存檔的編號不變。
export function garrison(campaign, encounters) {
  const add = EXTRA[campaign] || {};
  for (const E of encounters) if (add[E.id]) E.enemies.push(...add[E.id].map(([type, x, z, yaw, y, patrol]) => ({ type, x, z, yaw, ...(y ? { y } : {}), ...(patrol ? { patrol } : {}) })));
}

export const SQUAD = { size: 3, gap: 9, thin: 4 };
// 開場第一段不派；護送與潛入只派一小隊；越後面的章節後備越多。
export function reserveCount(E) {
  if (E.noReserve || !E.enemies.length || E.enemies.length < 2 || E.ch === 1 && ['A', 'B'].includes(E.id)) return 0;
  if (E.stealth || E.operation?.kind === 'escort' || E.enemies.length < 3) return SQUAD.size;
  return SQUAD.size * Math.min(3, 1 + E.ch);
}
const TYPES = ['trooper', 'shield', 'trooper', 'trooper', 'officer', 'trooper', 'heavy', 'trooper', 'trooper'];

export class Reserve {
  constructor(E) { this.E = E; this.left = reserveCount(E); this.total = this.left; this.next = 0; this.hot = -99; }
  // fighting＝這一段正在交火的人數；回傳這次要派的小隊，沒有就回 null。
  tick(now, list, pending, player) {
    if (!this.left) return null;
    const fighting = list.filter(e => !e.dead && e.state === 'combat').length;
    if (fighting) { if (now - this.hot > 12) this.next = Math.max(this.next, now + 5); this.hot = now; }
    if (now - this.hot > 6 || now < this.next || pending || fighting > SQUAD.thin) return null;
    const posts = this.E.enemies.filter(d => d.type !== 'drone' && !d.post);
    if (!posts.length) { this.left = 0; return null; }
    const far = d => Math.hypot(d.x - player.x, d.z - player.z), at = [...posts].sort((a, b) => Math.abs(far(a) - 22) - Math.abs(far(b) - 22));
    const n = Math.min(SQUAD.size, this.left), from = this.total - this.left; this.left -= n; this.next = now + SQUAD.gap;
    return Array.from({ length: n }, (_, i) => {
      const d = at[i % Math.min(at.length, 3)], type = TYPES[(from + i) % TYPES.length];
      return { type: type === 'heavy' && this.E.ch < 3 ? 'trooper' : type, x: d.x, z: d.z, ...(d.y ? { y: d.y } : {}), yaw: d.yaw || 0 };
    });
  }
}

// 剛進關先給時間看清楚四周：沒走開、沒開火、沒放無人機以前，遠處的敵人不會先發現你（最多 25 秒）。
export class Calm {
  constructor(pos, t) { this.x = pos.x; this.z = pos.z; this.t = t; this.on = true; }
  update(G) {
    if (!this.on) return;
    const p = G.player.pos;
    if (G.t - this.t > 25 || Math.hypot(p.x - this.x, p.z - this.z) > 9 || G.lastShot > this.t || G.scout?.flying || G.grenades.length) this.on = false;
  }
}
