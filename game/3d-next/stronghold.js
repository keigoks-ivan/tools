import { Arena } from '../2d/combat.js?v=20261002j';
import { ENEMY_CAP, PX_PER_M, TUNING, rankFor, toPx } from './march.js?v=20261213a';

export const STRONGHOLD_LAYOUT = {
  minX: -45, maxX: 45, minZ: -89, maxZ: 9, heightAt: () => 0,
  sites: [
    { x: 0, z: 0, id: 'home', name: '本陣', radius: 5 },
    { x: -28, z: -34, id: 'west', name: '西營', radius: 5 },
    { x: 28, z: -40, id: 'east', name: '東營', radius: 5 },
    { x: 0, z: -77, id: 'keep', name: '天守閣', radius: 6 },
  ],
  obstacles: [
    [-15,-9,1.25,'maple'],[15,-9,1.25,'maple'],[-26,-19,2,'camp'],[26,-21,2,'camp'],
    [-10,-29,2.5,'tower'],[10,-30,2.5,'tower'],[-37,-47,1.25,'maple'],[37,-53,1.25,'maple'],
    [-16,-53,2,'camp'],[16,-55,2,'camp'],[-9,-68,2.5,'tower'],[9,-68,2.5,'tower'],
    [-30,-69,1.75,'rock'],[30,-70,1.75,'rock'],
  ].map(([x,z,radius,kind]) => ({ x, z, radius, kind })),
};

const layout = STRONGHOLD_LAYOUT;
const low = toPx(layout.minX, layout.minZ), high = toPx(layout.maxX, layout.maxZ);
const obstacles = layout.obstacles.map(o => ({ ...toPx(o.x, o.z), r: (o.radius + .4) * PX_PER_M }));
const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const clamp = (x, min, max) => Math.max(min, Math.min(max, x));

function contain(unit) {
  for (const rock of obstacles) {
    const d = distance(unit, rock);
    if (d >= rock.r) continue;
    unit.x = rock.x + (d ? (unit.x - rock.x) / d : 1) * rock.r;
    unit.y = rock.y + (d ? (unit.y - rock.y) / d : 0) * rock.r;
  }
  unit.x = clamp(unit.x, low.x, high.x);
  unit.y = clamp(unit.y, low.y, high.y);
}

// A tangent around the next obstruction keeps distant squads moving on either flank.
function move(unit, goal, speed, dt, stop = 0) {
  const d = distance(unit, goal);
  if (d <= stop) return;
  let dx = (goal.x - unit.x) / d, dy = (goal.y - unit.y) / d;
  for (const rock of obstacles) {
    const x = rock.x - unit.x, y = rock.y - unit.y;
    const forward = x * dx + y * dy, side = x * dy - y * dx;
    if (forward <= 0 || forward >= d || forward > rock.r + 75 || Math.abs(side) > rock.r) continue;
    const angle = Math.atan2(y, x) + (side < 0 ? -1 : 1) * Math.asin(Math.min(1, (rock.r + 8) / Math.hypot(x, y)));
    dx = Math.cos(angle); dy = Math.sin(angle);
    break;
  }
  const step = Math.min(d - stop, dt * speed);
  unit.x += dx * step;
  unit.y += dy * step;
  unit.facing = Math.atan2(dy, dx);
}

function closest(unit, group, range) {
  let target = null;
  for (const other of group) {
    if (other.hp <= 0) continue;
    const d = distance(unit, other);
    if (d < range) { target = other; range = d; }
  }
  return target;
}

export class StrongholdDirector {
  constructor({ mobile = false, heroProfile = null } = {}) {
    this.cap = mobile ? ENEMY_CAP.mobile : ENEMY_CAP.desktop;
    this.arena = new Arena({ seed: 17, heroProfile, warriorMode: true, musou: true, director: true,
      jump: true, musouFlurry: true, maxAttackers: 3, bounds: { minX: low.x, minY: low.y, maxX: high.x, maxY: high.y } });
    this.reset();
  }

  reset() {
    this.arena.reset();
    Object.assign(this.arena.hero, toPx(0, 3));
    this.time = this.combo = this.maxCombo = this.allyKills = 0;
    this.lastHit = -Infinity;
    this.state = 'play';
    this.result = null;
    this.events = [{ type: 'segment', index: 1 }];
    this.sites = layout.sites.map(s => ({ ...s, center: toPx(s.x, s.z), owner: s.id === 'home' ? 'ally' : 'foe',
      progress: s.id === 'home' ? 1 : 0, contested: false, captured: false }));
    const [home, west, east, keep] = this.sites;
    this.allies = [-1, 1, 0].map(side => ({
      ...toPx(side * 2.45, side ? 1.3 : -3.5), side, hp: 42, maxHp: 42, facing: -Math.PI / 2,
      action: 'idle', actionTime: 0, cooldown: 0, down: 0,
    }));
    this.commanders = new Map();
    for (const site of [west, east, keep]) {
      const boss = site === keep;
      const commander = this.spawn(site, boss ? 'boss' : 'officer', 0, -1.5, {
        name: boss ? '玄燼大將' : site === west ? '西將・赤牙' : '東將・朔影',
        hp: boss ? 96 : 42, damage: boss ? 17 : 11, guard: true, turnRate: boss ? 2.4 : 3.4,
        speed: boss ? 120 : 135, range: boss ? 145 : 115, recover: 1.15, telegraphTime: .78,
        variant: site === east ? 'shadow' : 'red',
      });
      this.commanders.set(commander.id, commander);
      for (const side of [-1, 1]) this.spawn(site, 'grunt', 2.7 * side, 1.5);
    }
    if (this.cap > 10) {
      for (const site of [west, east, keep]) this.spawn(site, 'elite', 0, 4);
      this.spawn(home, 'runner', -2.5, -14, { raid: true });
      this.spawn(home, 'grunt', 2.5, -15, { raid: true });
    }
    this.spawn(home, 'runner', 0, -12, { raid: true });
    this.reinforcements = [];
    this.finale = false;
  }

  spawn(site, role, dx, dz, options = {}) {
    const p = toPx(site.x + dx, site.z + dz);
    return this.arena.spawn(role, p.x, p.y, { station: site, post: p, ai: 'external',
      speed: role === 'runner' ? 182 : 136, ...options });
  }

  alive() { return this.arena.enemies.length; }
  drainEvents() { return this.events.splice(0); }
  view() { return { sites: this.sites, allies: this.allies }; }
  hint(text) { this.events.push({ type: 'hint', text, seconds: 3.5 }); }

  // Local duels use Arena's guard, telegraph and hit reactions. Off-screen garrisons
  // stay at their posts and raiders fight real allied units along their route.
  orders(e, dt) {
    const d = distance(e, this.arena.hero);
    const ally = closest(e, this.allies, 420);
    if ((d < (e.ai === 'external' ? 535 : 685) && (!ally || d < 210 || distance(e, ally) > d)) ||
        e.action === 'hit' || (e.ai !== 'external' && (e.action === 'attack' || e.action === 'telegraph'))) {
      if (e.ai === 'external') {
        if (e.action === 'telegraph') e.cooldown = .5;
        e.ai = 'arena'; e.action = 'chase'; e.actionTime = 0;
      }
      return;
    }
    e.ai = 'external';
    e.engaged = false;
    e.actionTime += dt;
    e.cooldown = Math.max(0, e.cooldown - dt);
    if (e.action === 'telegraph') {
      if (e.actionTime < .55) return;
      const victim = this.allies.find(a => a.side === e.victimSide);
      if (victim?.hp > 0 && distance(e, victim) < 141) {
        victim.hp = Math.max(0, victim.hp - (e.name ? 12 : 6));
        victim.action = victim.hp ? 'hit' : 'dead';
        victim.actionTime = 0;
        if (!victim.hp) victim.down = 16;
      }
      e.action = 'attack'; e.actionTime = 0; e.cooldown = 1.25;
    } else if (e.action === 'attack' && e.actionTime < .4) return;
    else if (ally && distance(e, ally) < 105 && !e.cooldown) {
      e.facing = Math.atan2(ally.y - e.y, ally.x - e.x);
      e.action = 'telegraph'; e.actionTime = 0; e.victimSide = ally.side;
    } else {
      e.action = 'chase';
      move(e, ally || (e.raid ? e.station.center : e.post), e.speed, dt, ally ? 82 : 18);
    }
  }

  support(a, dt) {
    const hero = this.arena.hero;
    a.actionTime += dt;
    if (!a.hp) {
      a.down -= dt;
      if (a.down > 0) return;
      Object.assign(a, toPx(2 * a.side, 0), { hp: a.maxHp, action: 'idle', actionTime: 0 });
    }
    if (a.action === 'hit' && a.actionTime < .25) return;
    a.cooldown = Math.max(0, a.cooldown - dt);
    if (a.action === 'telegraph') {
      if (a.actionTime < .42) return;
      a.action = 'attack'; a.actionTime = 0;
      const e = this.arena.enemies.find(e => e.id === a.victimId);
      if (e?.hp > 0 && distance(e, a) <= 137) {
        // A commander must be finished by the player. Allied blows never grant hero energy or combo.
        e.hp = Math.max(e.name ? 1 : 0, e.hp - 2);
        if (!e.hp) {
          this.allyKills++;
          e.action = 'dead';
          this.events.push({ type: 'allyKill', enemyId: e.id, x: e.x, y: e.y });
        } else this.events.push({ type: 'allyHit', enemyId: e.id, x: e.x, y: e.y });
      }
      return;
    }
    if (a.action === 'attack' && a.actionTime < .45) return;
    const guard = !a.side;
    const target = closest(a, this.arena.enemies, guard ? 495 : 380);
    const anchor = guard ? this.sites[0].center : hero;
    if (target && distance(a, anchor) < (guard ? 575 : 685)) {
      a.facing = Math.atan2(target.y - a.y, target.x - a.x);
      if (distance(a, target) < 108 && !a.cooldown) {
        a.victimId = target.id; a.cooldown = 1.52;
        a.action = 'telegraph'; a.actionTime = 0;
      } else { a.action = 'chase'; move(a, target, 235, dt, 85); }
    } else {
      a.action = 'chase';
      const aim = guard ? toPx(0, -3.5) : { x: hero.x + Math.sin(hero.facing) * a.side * 142 - Math.cos(hero.facing) * 49,
        y: hero.y - Math.cos(hero.facing) * a.side * 142 - Math.sin(hero.facing) * 49 };
      move(a, aim, distance(a, aim) > 325 ? 355 : 252, dt, 30);
    }
    contain(a);
  }

  occupy(site, dt) {
    const hero = this.arena.hero;
    const inside = u => distance(u, site.center) <= site.radius * PX_PER_M;
    const player = inside(hero);
    const friend = player || this.allies.some(a => a.hp && inside(a));
    const foe = this.arena.enemies.some(e => e.hp && inside(e));
    site.contested = foe && friend;
    site.threat = foe && site.owner === 'ally';
    if (site.contested) return;
    const [home, west, east, keep] = this.sites;
    if (foe) site.progress = Math.max(0, site.progress - dt / (site === home ? 16 : 10));
    else if (player && !this.locked(site)) site.progress = Math.min(1, site.progress + dt / 2.6);
    else if (friend && site.owner === 'ally') site.progress = Math.min(1, site.progress + dt / 5);
    if (site.progress === 0 && site.owner === 'ally') {
      site.owner = 'foe';
      if (site === home) {
        this.arena.state = 'dead';
        this.events.push({ type: 'dead' });
      } else this.hint(site.name + '失守，回營奪旗！');
    } else if (site.progress === 1 && site.owner === 'foe') {
      site.owner = 'ally';
      if (site === keep || site.captured) this.hint(site.name + '已攻下！');
      if (site.captured) return;
      site.captured = true;
      const amount = Math.min(22, hero.maxHp - hero.hp);
      hero.hp += amount;
      this.events.push({ type: 'pickup', kind: 'bigBun', amount });
      if (site === keep) return;
      // The first camp draws a sortie from the keep. The second exposes the home flank.
      const both = west.captured && east.captured;
      const target = both ? home : site;
      const from = both ? { x: site.x * .54, z: -27 } : keep;
      for (const side of [-1, 1]) this.reinforcements.push({
        source: site, target, dx: from.x - target.x + side * 2, dz: from.z - target.z + 6,
        role: side === 1 ? 'runner' : 'grunt',
      });
    }
  }

  locked(site) {
    const [, west, east, keep] = this.sites;
    return (site === keep && (west.owner !== 'ally' || east.owner !== 'ally')) ||
      [...this.commanders.values()].some(e => e.station === site && e.hp > 0);
  }

  update(dt, input = {}) {
    if (this.state !== 'play' || !Number.isFinite(dt) || dt <= 0) return;
    dt = Math.min(.1, dt);
    const arena = this.arena, hero = arena.hero;
    for (const e of arena.enemies) this.orders(e, dt);
    arena.update(dt, input);
    this.time = arena.time;
    if (this.time - this.lastHit > TUNING.comboWindow) this.combo = 0;
    for (const event of arena.drainEvents()) {
      if (event.type === 'hit') {
        this.maxCombo = Math.max(this.maxCombo, ++this.combo);
        this.lastHit = this.time;
      } else if (event.type === 'hurt') this.combo = 0;
      else if (event.type === 'kill') event.name = this.commanders.get(event.enemyId)?.name;
      this.events.push(event);
    }
    contain(hero);
    for (const e of arena.enemies) contain(e);
    if (arena.state === 'play') {
      for (const a of this.allies) this.support(a, dt);
      arena.enemies = arena.enemies.filter(e => e.hp > 0);
      for (const s of this.sites) this.occupy(s, dt);
      const [, west, east, keep] = this.sites;
      if (!this.finale && west.owner === 'ally' && east.owner === 'ally') {
        this.finale = true;
        this.events.push({ type: 'segment', index: 3 });
      }
      while (this.reinforcements.length && this.alive() < this.cap) {
        const { source, target, dx, dz, role } = this.reinforcements.shift();
        this.spawn(target, role, dx, dz, { raid: true });
        if (!this.reinforcements.length) this.hint(source.name + '已攻下！敵方增援正向' + target.name + '進軍。');
      }
      if (arena.state === 'play' && keep.owner === 'ally' && !this.locked(keep)) {
        arena.win();
        this.events.push(...arena.drainEvents());
      }
    }
    if (arena.state !== 'play') {
      this.state = arena.state === 'win' ? 'clear' : 'failed';
      const stats = { time: this.time, maxCombo: this.maxCombo, hp: hero.hp, maxHp: hero.maxHp, kills: arena.kills };
      this.result = this.state === 'clear' ? { ...stats, ...rankFor(stats) } : stats;
    }
  }

  hud() {
    const [home, west, east, keep] = this.sites;
    const hero = this.arena.hero;
    const camps = [west, east].filter(s => s.owner === 'foe');
    const foe = closest(hero, this.commanders.values(), 785);
    const nearby = this.sites.find(s => distance(hero, s.center) <= s.radius * PX_PER_M);
    const crisis = home.threat && home.progress < .9;
    const goal = crisis ? home : (camps.length ? camps.sort((a, b) => distance(hero, a.center) - distance(hero, b.center))[0] : keep);
    let objective = (crisis ? '回防' : '攻取') + goal.name + '　' + Math.round(distance(hero, goal.center) / PX_PER_M) + ' m';
    if (this.state === 'clear') objective = '全境制霸';
    else if (crisis) objective = '本陣告急　' + Math.ceil(home.progress * 100) + '%';
    else if (nearby?.contested) objective = nearby.name + '交戰中';
    else if (nearby === keep && camps.length) objective = '先奪回' + camps.map(c => c.name).join('、');
    else if (nearby?.owner === 'foe') objective = this.locked(nearby) ? '擊破' + nearby.name + '守將' : '佔領' + nearby.name + '　' + Math.floor(nearby.progress * 100) + '%';
    const segmentName = '烽火戰場　' + this.sites.filter(s => s.owner === 'ally').length + '/4 據點';
    return { segmentName, objective, foe, goal };
  }
}
