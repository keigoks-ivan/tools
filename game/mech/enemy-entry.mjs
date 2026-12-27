// 敵機出場：不再一律從天上直直掉下來。落點由遭遇戰決定，這裡只管怎麼飛到落點。
//   dive＝從遠處高空俯衝，壓低後急煞落地；flyover＝從你背後掠過頭頂，落在前方轉身；
//   skim＝貼著地面高速衝進來；slam＝重裝不煞車直接砸下，單膝跪地再站起；weave＝王牌左右甩開射線切進來
import * as THREE from 'three';

const clamp = THREE.MathUtils.clamp, V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const STYLES = { grunt: ['dive', 'skim', 'dive', 'flyover'], brawler: ['skim', 'skim', 'dive'], ace: ['weave', 'flyover', 'weave'], heavy: ['slam'] };
export const ENTRY = { speed: { dive: 135, skim: 118, flyover: 128, weave: 142, slam: 125 }, flyoverGap: 14 };

const curve = (out, E, u) => {
  const a = (1 - u) ** 3, b = 3 * u * (1 - u) ** 2, c = 3 * u * u * (1 - u), d = u ** 3;
  out.set(E.a.x * a + E.b.x * b + E.c.x * c + E.d.x * d, E.a.y * a + E.b.y * b + E.c.y * c + E.d.y * d, E.a.z * a + E.b.z * b + E.c.z * c + E.d.z * d);
  if (E.weave) { const s = Math.sin(u * Math.PI * 3) * E.weave * (1 - u) * Math.min(1, u * 5); out.x += E.sx * s; out.z += E.sz * s; }
  return out;
};

// 全程要高過地形和屋頂；頂到就把中段抬高再試。真的不行回傳 null，照舊從上方降下
export function planEntry(C, e, x, y, z, rnd = Math.random) {
  const w = C.world, p = C.player.pos, list = STYLES[e.kind];
  if (!list || !w.support) return null;
  let style = list[Math.floor(rnd() * list.length)];
  const now = C.stats?.time || 0, dx = x - p.x, dz = z - p.z, dist = Math.hypot(dx, dz) || 1, nx = dx / dist, nz = dz / dist;
  const top = w.support(x, z, 5, 1e4);
  if (top > y + 2.5 && y > w.height(x, z) - 2.5) return null;   // 落點上面有屋頂
  y = top;   // 一定落在站得住的面上
  if (style === 'flyover' && (dist < 45 || dist > 260 || now - (C.flyoverAt ?? -99) < ENTRY.flyoverGap)) style = e.kind === 'ace' ? 'weave' : 'dive';
  for (let k = 0; k < 4; k++) {
    const side = (rnd() < .5 ? -1 : 1), sx = nz * side, sz = -nx * side, lift = k * 34, end = V3(x, y, z);
    let a, b, c;
    if (style === 'slam') { a = V3(x + sx * 26, y + 210, z + sz * 26); b = V3(x + sx * 8, y + 150, z + sz * 8); c = V3(x, y + 60, z); }
    else if (style === 'flyover') {
      a = V3(p.x - nx * 190 + sx * 40, p.y + 85 + lift, p.z - nz * 190 + sz * 40);
      b = V3(p.x + sx * 8, p.y + 44 + lift, p.z + sz * 8); c = V3(x + nx * 26, y + 26 + lift, z + nz * 26);
    } else if (style === 'skim') {
      a = V3(x + nx * 250 + sx * 95, y + 24 + lift, z + nz * 250 + sz * 95);
      b = V3(x + nx * 130 + sx * 80, y + 9 + lift, z + nz * 130 + sz * 80); c = V3(x + nx * 34 + sx * 34, y + 6 + lift * .4, z + nz * 34 + sz * 34);
    } else {
      a = V3(x + nx * 210 + sx * 150, y + 150 + lift, z + nz * 210 + sz * 150);
      b = V3(x + nx * 150 + sx * 40, y + 52 + lift, z + nz * 150 + sz * 40); c = V3(x + nx * 40 - sx * 12, y + 13 + lift * .5, z + nz * 40 - sz * 12);
    }
    const E = { style, a, b, c, d: end, sx, sz, weave: style === 'weave' ? 30 : 0, t: 0, face: Math.atan2(-nx, -nz), prev: null };
    let clear = true, len = 0; const q = V3(), o = a.clone();
    for (let i = 1; i <= 20; i++) {
      curve(q, E, i / 20); len += q.distanceTo(o); o.copy(q);
      if (i < 18 && q.y < w.support(q.x, q.z, 5, 1e4) + 5) { clear = false; break; }
    }
    if (!clear) continue;
    E.T = clamp(len / ENTRY.speed[style], 1.1, 3.4) * (style === 'slam' ? 1 : 1.18);
    if (style === 'flyover') C.flyoverAt = now;
    return E;
  }
  return null;
}

// 推進一格；回傳 true＝已落地
export function stepEntry(C, e, dt) {
  const E = e.entry, m = e.m, w = C.world, fx = C.fx, pl = C.player.pos;
  E.t += dt;
  const s = clamp(E.t / E.T, 0, 1), slam = E.style === 'slam';
  const u = slam ? s ** 1.35 : 1 - (1 - s) ** 1.55;   // 砸地越來越快；其他先衝再煞
  const last = E.last || (E.last = e.pos.clone()); last.copy(e.pos);
  curve(e.pos, E, u);
  if (dt > 0) e.vel.subVectors(e.pos, last).divideScalar(dt).clampLength(0, 170);
  const travel = Math.atan2(e.vel.x, e.vel.z), toP = Math.atan2(pl.x - e.pos.x, pl.z - e.pos.z), look = slam ? 1 : smooth(.45, .8, u);
  e.face += wrap(travel + wrap(toP - travel) * look - e.face) * (1 - Math.exp(-dt * 9));
  e.thrust = slam && s < .9 ? .35 : 1; e.airborne = false;
  const dist = e.pos.distanceTo(pl), ground = w.support(e.pos.x, e.pos.z, 3.4 * e.scale, e.pos.y);
  if (!E.passed && dist < 62) { E.passed = true; C.audio.whiz?.(e.pos); C.cockpit.kick('step', 1.3, 0); }   // 掠過身邊：風壓
  if (e.pos.y - ground < 16 && !slam) fx.thrusterWash?.(V3(e.pos.x, ground, e.pos.z), .8);
  // 整台往前趴著俯衝，煞車時往後仰、腳先著地
  const tilt = slam ? .12 : smooth(0, .12, s) * (1 - smooth(.55, .74, s)) * .95 - .30 * smooth(.66, .8, s) * (1 - smooth(.93, 1, s));
  m.root.rotation.order = 'YXZ'; m.root.rotation.x = s < 1 ? tilt : 0;
  if (s < 1) {
    C.audio.enemyBoost(e.id, e.pos, 1);
    const brake = slam ? 0 : smooth(.62, .95, s);
    m.animate(dt, { vel: e.vel, grounded: false, clearance: Math.max(0, e.pos.y - ground), boost: 0, flight: 1 - brake, torsoYaw: e.face, pitch: 0, thrust: e.thrust, aim: null,
      lookAt: V3(pl.x, pl.y + 12, pl.z), lean: slam ? .1 : .3 - .75 * brake, groundAt: e.groundAt });
    return false;
  }
  // 觸地
  const near = clamp(1 - dist / 240, 0, 1), k = e.scale;
  e.pos.y = E.d.y; e.entry = null; e.dropping = false; e.grounded = true; e.boostT = 0;
  if (slam) {
    e.vel.set(0, 0, 0); e.landT = .95; m.impact(1.6); m.landV = (m.landV || 0) + 11;
    fx.dust(_at(e), 4.6 * k);
    for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; fx.dust(V3(e.pos.x + Math.sin(a) * 13 * k, e.pos.y, e.pos.z + Math.cos(a) * 13 * k), 2.6 * k); } C.audio.explosion(e.pos, .7); C.audio.enemyStep(e.pos, 1.9);
    if (near > 0) C.cockpit.kick('land', near * 1.1);
  } else {
    // 帶著餘速滑出去，再接第一次側閃或開火
    const h = V3(E.d.x - E.c.x, 0, E.d.z - E.c.z).normalize();
    e.vel.set(h.x * 30, 0, h.z * 30); e.landT = .32; e.strafe = E.sx * h.z - E.sz * h.x > 0 ? 1 : -1; e.strafeT = .5; e.boostT = 0;
    m.impact(.9); m.landV = (m.landV || 0) + 6; fx.dust(_at(e), 2.2 * k); fx.skid(e.pos, h, 1); C.audio.enemyStep(e.pos, 1.4);
    if (near > 0) C.cockpit.kick('step', near * 1.5, 0);
  }
  return true;
}
const _at = (e) => V3(e.pos.x, e.pos.y, e.pos.z);
