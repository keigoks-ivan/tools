// 戰鬥：敵機 AI、玩家武器（光束步槍、多重鎖定飛彈、防護罩、覺醒）、子彈與飛彈、傷害與失衡、擊毀碎片、波次
import { shortLine, GAP, HOLD } from './terse.mjs?v=1';
import * as THREE from 'three';
import { toughness } from './toughness.mjs?v=1';
import { stepDeath } from './death-show.mjs?v=1';
import { CQ, CloseCombat, equipSaber, cleavePose, blade } from './close-quarters.mjs?v=5';
import { planEntry, stepEntry } from './enemy-entry.mjs?v=1';
import { Heat } from './heat.mjs?v=1';
import { PartDamage, PARTS } from './mech-parts.mjs?v=1';
import { BossPhases, DUEL } from './boss-phases.mjs?v=2';
import { Mech } from './mechs.js';
import { Vehicles, VKIND } from './vehicles.js';
import { parse, encGroups, setRoute, Encounter } from './encounter.js';
import { STAGE_DATA } from './stages.js';
import { steer, squadFlank, searchPoint, coveringFire, shareContact, flankAvailable, segmentBox, routeDirection, allyInLane, brakeForTurn } from './tactics.js';
import { FLIGHT, airInterceptHeight, rayCapsule } from './flight.mjs';
import { BAY, inRiver, overBay } from './battlefields.js';
import { companionSpawn, MechCompanion } from './mech-companion.mjs?v=10';
import { Early, assistGrip } from './mech-feel.mjs?v=1';

const FIELD = { x0: -700, x1: 700, z0: -700, z1: 700 };   // 沒指定活動範圍的場地
const clamp = THREE.MathUtils.clamp;
const rand = (a, b) => a + Math.random() * (b - a);
const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
const wrap = (a) => { while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2; return a; };
const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const _a = V3(), _b = V3(), _c = V3(), _d = V3(), _n = V3(), _q = new THREE.Quaternion();
const UP = new THREE.Vector3(0, 1, 0);

// 敵機種類：耐久、走速、衝刺速、喜歡的距離、失衡上限
const KIND = {
  grunt: { style: 'grunt', scheme: 'grunt', ap: 2400, walk: 15, boost: 50, pref: [130, 260], stag: 60, range: 520, score: 100 },
  ace: { style: 'grunt', scheme: 'ace', ap: 6000, walk: 18, boost: 66, pref: [55, 150], stag: 118, range: 420, score: 400 },
  heavy: { style: 'heavy', scheme: 'heavy', ap: 7800, walk: 10, boost: 34, pref: [230, 420], stag: 165, range: 760, score: 300 },
  // 突擊型：比王牌脆、比雜兵耐打；貼身散彈＋光劍突擊，主要往前逼近
  brawler: { style: 'grunt', scheme: 'brawler', ap: 3700, walk: 18, boost: 58, pref: [20, 60], stag: 82, range: 220, score: 180 },
};
// 走位節奏：隔 pace 秒換一次方向；dash＝換位時用噴射的機率、len＝噴射幾秒；react＝被你打中時側閃的機率（每秒）、hop＝換位時順勢跳起的機率
const TEMPO = {
  grunt: { pace: [.9, 2.0], dash: .62, len: [.45, .95], react: .9, hop: .22 },
  brawler: { pace: [.6, 1.3], dash: .75, len: [.4, .8], react: 1.4, hop: .16 },
  ace: { pace: [.55, 1.3], dash: .82, len: [.45, .9], react: 1.6, hop: .30 },
  heavy: { pace: [2.0, 3.8], dash: .42, len: [.7, 1.3], react: 0, hop: 0 },
};
// 關卡：資料在 stages.js（劇情、路線、任務）；有 route 的關解析成遭遇戰（enc），groups 只拿來算評價份量
export function prepareStages(data) { return data.map((D, i) => {
  const enc = D.route ? parse(D.route, i + 1) : null;
  return { ...D, enc, groups: enc ? encGroups(enc) : D.groups };
}); }
export const STAGES = prepareStages(STAGE_DATA);
// 評價用的「關卡份量」：雜兵機＝1、重裝 1.5、王牌 2；載具是砲灰，只算零頭
const WEIGHT = { grunt: 1, heavy: 1.5, ace: 2, brawler: 1.3 };
// 光劍突擊的突進計畫：回傳 {t 突進秒數, v 速度}；命中後固定收招 0.45 s（e.lunge 從 0.45+t 倒數）
export function lungePlan(LG, dist, rnd = Math.random) {
  if (!LG.arrive) return { t: 0.45, v: LG.v };
  const go = Math.max(0, dist - (LG.arrive[0] + rnd() * (LG.arrive[1] - LG.arrive[0])));
  const t = clamp(go / LG.v, LG.tMin, LG.tMax);
  return { t, v: go / t };
}
export function stageWeight(D) { return D.groups.flat().reduce((a, k) => a + (WEIGHT[k] ?? VKIND[k]?.weight ?? 1), 0); }
// 每關的難度：
//   atk＝同一時間最多幾台敵機出手（其他台包抄找射角）——前段兩台、後段四台
//   fire＝攻擊間隔倍率（大＝打得慢）、aim＝散布倍率（大＝打不準）、dmg＝打到你的傷害倍率
//   ap＝敵機耐打倍率、alt＝雜兵開不開火箭砲
const TIER = [
  { atk: 2, fire: 1.45, aim: 1.45, dmg: 0.5, ap: 0.7, alt: false },
  { atk: 2, fire: 1.25, aim: 1.25, dmg: 0.65, ap: 0.85, alt: false },
  { atk: 3, fire: 1.1, aim: 1.1, dmg: 0.8, ap: 1, alt: true },
  { atk: 3, fire: 1, aim: 1.05, dmg: 0.9, ap: 1, alt: true },
  { atk: 4, fire: 0.95, aim: 1.0, dmg: 1.0, ap: 1, alt: true },
  { atk: 4, fire: 0.92, aim: 0.95, dmg: 1.05, ap: 1.1, alt: true },
];
// 玩家武器
export const W = {
  rifle: { dmg: 430, stag: 24, mag: 40, rof: 0.27, reload: 2.0 },
  msl: { n: 6, dmg: 480, stag: 48, cd: 5, lockStep: 0.09, cone: 0.6, range: 900, speed: 230, acceleration: 320, turn: 6.6 },
  shield: { duration: 2.5, capacity: 1500, cooldown: 9 },
  // 突擊型敵機的光劍突擊（王牌維持原值）：r＝觸發距離、v＝衝刺速度、dmg＝傷害、max＝同時最多幾台在突擊
  //   brawler 另有 arrive（抵達時離你幾公尺，隨機取）、tMin／tMax（突進秒數範圍）：依觸發距離算突進時間與速度，揮下時剛好貼身；沒有 arrive＝照 v 衝滿 0.45 s
  lunge: { ace: { r: 90, v: 95, dmg: 1100, max: 9 }, brawler: { r: 110, v: 115, dmg: 800, max: 2, arrive: [15, 25], tMin: 0.3, tMax: 0.9 } },
  // 突擊型散彈：距離 range 內才開火，charge＝預兆（槍口閃光＋舉槍）秒數，n 發、單發 dmg、spread＝散布（每公尺）
  brawler: { range: 80, charge: 0.45, n: 7, dmg: 55, spread: 0.075 },
  // 光波砲：充能 charge 秒 → 粗光束掃 dur 秒（每 tick 秒結算一次）→ 冷卻 cd 秒
  //   r＝光束判定半徑、bld＝每次結算對建築的傷害（步槍一發＝1）、pierce＝最多穿過幾棟樓
  cannon: { dmg: 420, stag: 26, cd: 20, charge: 0.9, dur: 1.6, tick: 0.1, r: 5.5, range: 1500, bld: 1.2, pierce: 2 },
};
// 鎖定輔助：自動鎖定的錐角、準心吸附的錐角與力道、Tab 換目標時鏡頭轉過去的速度
//   switch：準心移到別台敵機旁（near 弧度內、比原目標近一半以上）多久就自動換鎖定
const LOCK = { auto: 0.62, assistCone: 0.38, assist: 4.5, snap: 13, snapT: 0.4, near: 0.13, away: 0.09, switch: 0.15 };
// 自動換彈：停火 idle 秒、剩不到 below 的彈量就先換；換到一半開火會中斷，剩下的子彈照打
const AUTO_RELOAD = { idle: 1.4, below: 0.5 };
const PINK = new THREE.Color(1, 0.35, 0.8), ORANGE = new THREE.Color(1, 0.55, 0.2), SHIELD_COLOR = new THREE.Color(0.24, 1.25, 2), CANNON = new THREE.Color(0.8, 1.6, 3);

const ENEMY_SABER = new THREE.Color(3, 0.6, 0.2);
// 光束從樓的表面 p 往 d 方向穿出去要走多遠（樓＝x0..x1、z0..z1、gy..top 的盒子）
function exitBox(p, d, b) {
  let t = 400;
  if (d.x > 1e-6) t = Math.min(t, (b.x1 - p.x) / d.x); else if (d.x < -1e-6) t = Math.min(t, (b.x0 - p.x) / d.x);
  if (d.z > 1e-6) t = Math.min(t, (b.z1 - p.z) / d.z); else if (d.z < -1e-6) t = Math.min(t, (b.z0 - p.z) / d.z);
  if (d.y > 1e-6) t = Math.min(t, (b.box.top - p.y) / d.y); else if (d.y < -1e-6) t = Math.min(t, (b.gy - p.y) / d.y);
  return Math.max(0, t);
}
// 點 c 到線段 a→b 的距離（飛彈一幀飛好幾公尺，小目標要用線段判定才不會穿過去）
function segDist(a, b, c) {
  const abx = b.x - a.x, aby = b.y - a.y, abz = b.z - a.z, L2 = abx * abx + aby * aby + abz * abz;
  const t = L2 > 1e-9 ? clamp(((c.x - a.x) * abx + (c.y - a.y) * aby + (c.z - a.z) * abz) / L2, 0, 1) : 0;
  return Math.hypot(a.x + abx * t - c.x, a.y + aby * t - c.y, a.z + abz * t - c.z);
}

// ---------------------------------------------------------------- 敵機
class Enemy {
  // scheme＝換塗裝（前傳的獨眼：王牌的打法、第一章的樣子）
  constructor(kind, id, scheme) {
    this.kind = kind; this.K = KIND[kind]; this.id = id;
    this.m = new Mech(this.K.style, scheme || this.K.scheme);
    if (W.lunge[kind]) equipSaber(this.m, ENEMY_SABER);
    this.pos = this.m.root.position;
    this.vel = V3();
    this.ap = this.K.ap; this.apMax = this.K.ap;
    this.stag = 0; this.stagT = 0; this.overT = 0; this.lastHit = 9;   // overT＝光劍砍空、衝過頭收不回來的秒數
    this.face = 0;
    this.strafe = Math.random() < 0.5 ? -1 : 1; this.strafeT = rand(1.5, 3.5);
    this.boostT = 0; this.qbT = 0; this.qbCd = rand(1, 3); this.qbV = V3();
    this.grounded = false; this.dropping = true;
    this.fireCd = rand(2.0, 3.5); this.altCd = rand(5, 9);
    this.burst = 0; this.burstT = 0; this.charge = 0; this.volley = 0; this.volleyT = 0; this.lunge = 0;
    this.los = false; this.losT = Math.random() * 0.3;
    this.dead = false; this.dying = 0;
    this.thrust = 0; this.hover = 0;
    this.airborne = false; this.airNavT = 0; this.airHeight = 0; this.airContact = 0;
    this.locks = 0;           // 被玩家飛彈鎖了幾發
    this.warn = 0;            // 準備開火的警示（HUD 用）0..1
    this.aim = V3();
    this.jumpCd = rand(3, 8);
    this.contactDir=V3(); this.walkVelocity=V3(); this.lastSeen = V3(); this.nav = V3(); this.navT = 0;
    this.cover = null; this.coverCd = 0; this.coverT = 0; this.lockReact = 0;
    this.role = kind === 'heavy' ? 'support' : kind === 'ace' || id % 3 === 0 ? 'flank' : 'line';
    this.reportedAt=-Infinity;
    this.flankSide = id % 2 ? 1 : -1; this.path = {}; this.navGoal = V3();
    this.reportT = rand(0, 1); this.pushT = 0; this.pushCd = 0; this.pushSide = this.flankSide; this.pushGoal = V3();
  }
  get scale() { return this.m.scale; }
  chest(out) { return out.set(this.pos.x, this.pos.y + 10.5 * this.scale, this.pos.z); }
  alive() { return !this.dead; }
}

// ---------------------------------------------------------------- 戰鬥管理
export class Combat {
  constructor(o) {
    Object.assign(this, o);   // scene, world, camera, player, hero, fx, audio, cockpit, post
    // stageDef＝不在 STAGES 裡的關（前傳第 6 章）：遭遇戰、評價都照它
    if (o.stageDef) Object.defineProperty(this, 'def', { value: o.stageDef, configurable: true, writable: true });
    this.sturdy = !o.stageDef;
    this.sub = null; this.subQ = [];   // 無線電對白（正在播的一句、排隊的）
    this.boss = null;                  // 畫面上方顯示血條的頭目
    this.companion = null;
    this.secondaryCompanion = null;
    this.companionCheck = 0;
    this.enemies = []; this.missiles = []; this.debris = []; this.events = [];
    this.stage = clamp(o.stage || 1, 1, STAGES.length);   // 第幾關
    this.group = 0; this.phase = 'idle'; this.phaseT = 0; this.nextId = 1;   // group＝已出動幾批敵機
    this.stats = { shots: 0, hits: 0, kills: 0, dmgTaken: 0, time: 0, chain: 0, maxChain: 0, lastKill: -99, score: 0 };
    this.rifle = { ammo: this.weapons.rifle.mag, mag: this.weapons.rifle.mag, reload: -1, cd: 0 };
    this.msl = { cd: 1, cooldownSeconds: this.weapons.msl.cd, locks: [], lockT: 0, locking: false, max: this.weapons.msl.n };
    this.shield = {
      remaining: 0, hp: 0, cooldown: 0, feedback: 0,
      get active() { return this.remaining > 0; },
      get level() { return this.active ? this.hp / W.shield.capacity : 1 - this.cooldown / W.shield.cooldown; },
    };
    this.cannon = { cd: 1, phase: null, t: 0, tick: 0, I: 0, dir: V3(0, 0, 1), from: V3(), to: V3(), n: V3(), stop: 'air', hit: new Set(),
      nb: 0, bld: [], bp: [V3(), V3(), V3()], bn: [V3(), V3(), V3()] };
    this.od = { gauge: 0, active: false, told: false };
    this.lockTarget = null; this.soft = null;
    this.hitstop = -1; this.slowmo = 0; this.timeScale = 1;
    this.parts = { head: 1, torso: 1, armL: 1, armR: 1, legL: 1, legR: 1 };
    this.dmgDirs = [];
    this.callout = null;               // 近身戰的大字（處決、極限閃避、精準格擋）
    this.hitMark = 0; this.critMark = 0; this.killMark = 0;
    this.banner = null; this.notes = [];
    this.incoming = 0; this.lockAlert = 0;
    this.aimPoint = V3(); this.aimDir = V3(0, 0, 1); this.eye = V3();
    this.aimSkip = 0;   // 後方視角：鏡頭到自機這一段（公尺）不算瞄準線（main.js 每幀設；駕駛艙＝0）
    this.damageFx = 0;
    this.dead = false;
    this.onEnd = o.onEnd || (() => {});
    this.cq = new CloseCombat(this);      // 光劍處決、極限閃避、精準格擋
    this.heat = new Heat(this);           // 連殺升溫
    this.wreck = new PartDamage(this);    // 打壞敵機部位
    this.duel = new BossPhases(this);     // 頭目分階段
    this.vehicles = new Vehicles(this);   // 戰車、直升機、戰機
    // 遭遇戰：先收起所有路障（prep() 再依關卡擺上）；從檢查點繼續＝沿用當時的成績、從那一區開始
    setRoute(this.world, null);
    this.cp = o.cp || null;
    if (this.cp) { this.cp.used++; Object.assign(this.stats, JSON.parse(JSON.stringify(this.cp.stats)), { cont: this.cp.used }); }
    this.enc = this.def.enc ? new Encounter(this, this.def.enc, this.cp ? this.cp.sec : 0) : null;
  }
  prep() {
    if (this.enc) this.enc.prep();
    this.joinCompanion(0);
  }

  joinCompanion(dt) {
    if (this.enc?.front) return;
    const order = this.def.companion;
    const first = this.companion;
    const assignment = first ? order?.second : order;
    if (!assignment || !this.enc || this.enc.sec < order.afterAreas || this.secondaryCompanion) return;
    this.companionCheck -= dt;
    if (this.companionCheck > 0) return;
    this.companionCheck = .55;
    const spawn = companionSpawn(this.world, this.player, first ? -first.side : 1, first?.pos);
    if (!spawn) return;
    const wingman = new MechCompanion(this, assignment, spawn);
    if (first) this.secondaryCompanion = wingman;
    else this.companion = wingman;
    if (this.phase === 'fight') this.note(wingman.name + '加入編隊', 'gr');
    wingman.update(0);
  }

  get alive() { return this.enemies.filter((e) => !e.dead); }

  start() { this.phase = 'intro'; this.phaseT = 1.2; this.group = 0; if (!this.enc?.wantsTutorial && !(this.enc?.hound && this.enc.sec > 0)) this.lines(this.def.start); }
  get weapons() { return this.loadout || W; }
  get power() { return (this.od.active ? 1.25 : 1) * (this.heat?.power || 1) * (this.enc?.front?.drive ?? 1); }   // 玩家武器的威力倍率：覺醒、連殺升溫、外傳任務的速度增幅
  get def() { return STAGES[this.stage - 1]; }
  get tier() { return TIER[clamp((this.def.tier ?? this.stage) - 1, 0, TIER.length - 1)]; }
  // 無線電對白：一句一句排隊播；now＝戰鬥喊話，插隊馬上播，被打斷的劇情句還沒看完七成就放回最前面重播
  radio(who, text, t = 3.6, now = false) {
    const it = { who, text, t, T: t, now };
    if (!now) { this.subQ.push(it); return; }
    const cur = this.sub;
    if (cur && !cur.now) { if (cur.T - cur.t < cur.T * 0.7) { cur.t = cur.T; this.subQ.unshift(cur); } this.sub = null; }
    let i = 0; while (i < this.subQ.length && this.subQ[i].now) i++;
    this.subQ.splice(i, 0, it);
  }
  // 一批只播一句短的（terse.mjs）；now0＝這一批沒寫 NOW 的要不要也插隊
  lines(L, now0 = false) {
    if (this.phase === 'fight' && this.stats.time - (this.talkAt ?? -99) < GAP) return;
    const s = shortLine(L); if (!s) return;
    this.talkAt = this.stats.time; this.radio(s[0], s[1], HOLD, s[2] ?? now0);
  }
  get talkLeft() { return (this.sub ? this.sub.t : 0) + this.subQ.reduce((a, s) => a + s.t, 0); }   // 還要講幾秒
  updRadio(rdt) {
    if (!this.sub && this.subQ.length) { this.sub = this.subQ.shift(); this.audio.ui('hover'); }
    if (this.sub && (this.sub.t -= rdt) <= 0) this.sub = null;
  }
  // 頭目剩 fleeAt 以下就撤退（不會被打死）：往遠離你的方向噴射升空，幾秒後消失；算這一區打完
  flee(e) {
    e.dead = true; e.fled = true; e.fleeT = 0; e.dying = 99;
    if (this.lockTarget === e) this.lockTarget = null;
    if (this.boss === e) this.boss = null;
    const a = Math.atan2(e.pos.x - this.player.pos.x, e.pos.z - this.player.pos.z);
    e.vel.set(Math.sin(a) * 45, 30, Math.cos(a) * 45);
    this.fx.explosion(e.chest(V3()), 1.2); this.audio.explosion(e.chest(V3()), 1.2);
    this.note('ENEMY RETREATING', 'am');
    if (e.onFlee) e.onFlee();
  }
  // 同時出手的台數有上限：輪不到的先移動、晚一點再打
  canAttack(e) {
    let n = 0;
    for (const o of this.enemies) if (o !== e && !o.dead && o.stagT <= 0 && (o.burst > 0 && o.los || o.charge > 0 || o.volley > 0 || o.lunge > 0 || o.slam)) n++;
    return n < this.tier.atk;
  }

  say(text, sub = '', t = 2.4, color = 'cy') { this.banner = { text, sub, t, T: t, color }; }
  note(text, color = 'cy') {
    const last = this.notes[this.notes.length - 1];
    if (last && last.text === text && last.t > 1.2) { last.t = 1.6; return; }   // 同一句話不連著疊兩行
    this.notes.push({ text, t: 1.6, color }); if (this.notes.length > 4) this.notes.shift();
  }

  // ---------------------------------------------------------------- 出動敵機（第一批＝開場，之後＝增援）
  spawnGroup() {
    const D = this.def, list = D.groups[this.group++], first = this.group === 1;
    if (first) this.say(`STAGE ${this.stage}　${D.name}`, D.tip, 4, this.stage === STAGES.length ? 'am' : 'cy');
    else this.say('REINFORCEMENTS', `敵方增援 ×${list.length}`, 2.6, 'am');
    this.audio.ui('wave');
    const t0 = first ? 1.2 : 2.2;
    list.forEach((k, i) => this.events.push({ spawn: true, t: t0 + i * 0.7, fn: () => this.spawn(k, i, list.length) }));
  }
  // at＝指定出現位置（遭遇戰）：ground＝從支路衝出來，其餘＝從 at.y 上方 150 m 降下（可降在樓頂）
  spawn(kind, i, n, at = null) {
    if (VKIND[kind]) { const v = this.vehicles.spawn(kind, i, n, at); this.enemies.push(v); return v; }
    const p = this.player.pos, w = this.world;
    const e = new Enemy(kind, this.nextId++, at?.scheme);
    e.groundAt = (x, z) => w.support(x, z, 0.45 * e.scale, e.pos.y);
    const T = this.tier;
    e.tough = toughness(this, kind); e.ap = e.apMax = Math.round(e.K.ap * T.ap * e.tough);
    e.fireCd *= T.fire; e.altCd *= T.fire;
    this.wreck?.attach(e);
    let x = at ? at.x : 0, z = at ? at.z : 0, fx = 0, fz = 0, found = !!at;
    const pc = _b.set(p.x, p.y + 12, p.z);
    for (let tries = 0; tries < 80 && !found; tries++) {
      const a = this.player.yaw + (i / Math.max(1, n - 1) - 0.5) * 1.6 + rand(-0.4, 0.4) + (tries > 40 ? rand(-2.2, 2.2) : 0);
      const d = rand(240, 400);
      x = clamp(p.x + Math.sin(a) * d, -680, 680); z = clamp(p.z + Math.cos(a) * d, -680, 680);
      const h = w.height(x, z);
      if (w.support(x, z, 5, h + 0.5) > h + 0.5) continue;
      const t = _a.set(x, h, z);
      if (w.collide(t, 5, h) || w.battlefield === 'skyline' && inRiver(x, z)) continue;
      if (!fx && !fz) { fx = x; fz = z; }
      // 落地後要看得到玩家（落地點在空地上、視線不被大樓擋）
      if (w.raycast(_c.set(x, h + 12, z), pc, null) < 0) found = true;
    }
    if (!found && (fx || fz)) { x = fx; z = fz; }
    const bay = w.fieldRoute?.bayCrossing;
    const sea = bay && overBay(w, { x, z });
    const scramble = bay && (sea || this.enc?.cur?.flight) && kind !== 'heavy'
      && this.enemies.filter(o => o.airborne && !o.dead && !o.gone).length < FLIGHT.enemies;
    // 攔截名額已滿時改由最近的岸線增援。地面單位不能從海床生成。
    if (sea && !scramble) x = Math.sign(x || 1) * (BAY.shore + 12);
    if (at?.harborAir) {
      e.pos.set(x, at.y, z); e.dropping = false; e.airborne = true;
      e.airHeight = at.y; e.harborAir = at.harborAir;
    } else if (scramble) {
      e.airHeight = clamp(p.y + 24 + i * 9, 36, FLIGHT.ceiling - 16);
      e.pos.set(x, Math.max(e.airHeight, w.support(x, z, 5, 1e4) + 22), z);
      e.airborne = true; e.grounded = e.dropping = false;
    } else if (at && at.ground) {
      // 從轉角衝出來：落在街上、朝路口噴射衝刺，晚一點才開火
      const a = Math.atan2((at.tx ?? p.x) - x, (at.tz ?? p.z) - z);
      e.pos.set(x, w.height(x, z), z); e.dropping = false; e.grounded = true;
      e.vel.set(Math.sin(a) * 34, 0, Math.cos(a) * 34); e.boostT = 1.1; e.fireCd += 1.2;
    } else {
      e.pos.set(x, (at && at.y != null ? at.y : w.height(x, z)) + 150 + i * 10, z);   // 從前方街上（out）出現的沒有高度：照地面算
      e.vel.set(0, -80, 0);
      e.entry = planEntry(this, e, x, at && at.y != null ? at.y : w.height(x, z), z);
      if (e.entry) e.pos.copy(e.entry.a);
    }
    e.face = Math.atan2(p.x - x, p.z - z);
    e.lastSeen.copy(p);
    e.m.legYaw = e.face;
    this.scene.add(e.m.root);
    this.enemies.push(e);
    return e;
  }

  updateEvents(dt) {
    this.spawnCd = Math.max(0, (this.spawnCd || 0) - dt);
    for (const ev of this.events) ev.t -= dt;
    let first = null;
    for (const ev of this.events) if (ev.spawn && ev.t <= 0 && (!first || ev.t < first.t)) first = ev;
    for (let i = this.events.length - 1; i >= 0; i--) {
      const ev = this.events[i]; if (ev.t > 0) continue;
      if (ev.spawn && (ev !== first || this.spawnCd > 0 || this.enemies.filter(e => !e.dead && !e.gone).length >= (this.enemyCap || 9))) continue;
      this.events.splice(i, 1); ev.fn(); if (ev.spawn) this.spawnCd = 0.7;
    }
  }

  // ---------------------------------------------------------------- 每幀
  update(dt, inp, rdt) {
    const S = this.stats;
    if (this.phase !== 'done') S.time += dt;
    this.hitstop -= rdt; this.slowmo -= rdt;
    // 停頓結束後用 .07 秒接回原速，不會突然彈一下
    const flow = this.slowmo > 0 ? 0.3 : this.cq?.focusT > 0 ? CQ.dodge.scale : 1;
    this.timeScale = this.hitstop > 0 ? 0.08 : this.hitstop > -.07 ? 0.08 + (flow - 0.08) * (-this.hitstop / .07) : flow;
    this.updateEvents(dt);
    if (this.banner) { this.banner.t -= rdt; if (this.banner.t <= 0) this.banner = null; }
    if (this.callout && (this.callout.t -= rdt) <= 0) this.callout = null;
    this.updRadio(rdt);
    for (const nt of this.notes) nt.t -= rdt;
    this.notes = this.notes.filter((nt) => nt.t > 0);
    this.hitMark = Math.max(0, this.hitMark - rdt * 5); this.critMark = Math.max(0, this.critMark - rdt * 2.5); this.killMark = Math.max(0, this.killMark - rdt * 1.6);
    this.damageFx = Math.max(0, this.damageFx - rdt * 3);
    for (const d of this.dmgDirs) d.t -= rdt;
    this.dmgDirs = this.dmgDirs.filter((d) => d.t > 0);

    // 關卡流程：開場 → 一批批打完 → 過關
    this.phaseT -= dt;
    if (this.phase === 'intro' && this.phaseT <= 0) { this.phase = 'fight'; if (this.enc) this.enc.begin(); else this.spawnGroup(); }
    else if (this.phase === 'fight' && (this.rush?.() ? true : this.enc ? this.enc.update(dt) : this.enemies.length === 0 && this.events.length === 0 && (!this.canAdvance || this.canAdvance()))) {
      if (!this.enc && this.group < this.def.groups.length) this.spawnGroup();
      else {
        const last = this.def.battlefield !== 'simulation' && this.stage === (this.campaignLength ?? STAGES.length);
        this.phase = 'done'; this.slowmo = 1.4;
        this.say(last ? 'ALL CLEAR' : 'STAGE CLEAR', last ? '全部過關' : `第 ${this.stage} 關完成`, 4, 'am');
        this.audio.ui('clear');
        // 過關對白講完才出結算
        this.lines(this.def.end);
        const done = () => { if (this.killcam?.active) this.events.push({ t: .25, fn: done }); else this.onEnd(true); };   // 頭目爆炸的鏡頭拍完才結算
        this.events.push({ t: Math.max(1.2, this.talkLeft + 0.6), fn: done });
      }
    }

    if (this.phase === 'done') this.enc?.stager?.linger?.(dt);   // 收尾的戲繼續演到結算
    if (this.enc) this.enc.fx(dt);
    const canFight = !this.dead && this.phase !== 'done' && inp;
    const lesson = this.enc?.training?.step || (this.phase !== 'fight' && this.enc?.wantsTutorial ? 'move' : null);
    if (!canFight) this.stopShield();
    const struck = this.cq.update(dt, rdt, canFight ? inp : null, !!canFight && !lesson && this.phase === 'fight');
    const GW = this.guardWant ||= new Early(.25), guard = GW.want(!!(canFight && !struck && inp.shield), rdt); if (struck || this.shield.active) GW.done();   // 冷卻快好時先按也會開
    this.updateShield(dt, canFight && !struck && guard && (!lesson || lesson === 'shield'));
    this.updateAim();
    if (canFight) this.playerWeapons(dt, lesson ? {
      fire: lesson === 'rifle' && inp.fire, reload: lesson === 'rifle' && inp.reload,
      lockHold: lesson === 'missile' && inp.lockHold, lockRelease: lesson === 'missile' && inp.lockRelease,
    } : this.cq.active ? {} : inp);
    if (canFight && this.phase === 'fight') {
      this.joinCompanion(dt);
      if (!this.enc?.front) {
        this.companion?.update(dt);
        this.secondaryCompanion?.update(dt);
      }
    }
    this.heat.update(dt); this.wreck.update(dt); this.duel.update(dt);
    this.updateEnemies(dt);
    this.vehicles.update(dt);
    this.updateMissiles(dt);
    this.updateDebris(dt);
    this.enemies = this.enemies.filter((e) => !e.gone);
    this.updateAlerts(dt);
  }

  // ---------------------------------------------------------------- 瞄準
  updateAim() {
    const pl = this.player;
    const cp = Math.cos(pl.pitch);
    this.aimDir.set(Math.sin(pl.yaw) * cp, Math.sin(pl.pitch), Math.cos(pl.yaw) * cp);
    this.eye.copy(this.camera.position);
    // 軟鎖定：準心附近（約 9°）、看得到的敵人
    let best = null, bs = 1e9;
    for (const e of this.enemies) {
      if (e.dead || !e.los) continue;
      const c = e.chest(_a).sub(this.eye), d = c.length();
      if (d > 1100) continue;
      const ang = Math.acos(clamp(c.dot(this.aimDir) / d, -1, 1));
      if (ang > 0.22) continue;
      const s = ang + d / 4000;
      if (s < bs) { bs = s; best = e; }
    }
    this.soft = best;
    if (this.lockTarget && (this.lockTarget.dead || this.lockTarget.pos.distanceTo(pl.pos) > 1300)) this.lockTarget = null;
    const t = this.fireTarget(), spot = this.wreck?.aim(t && !t.vehicle ? t : null, this.eye, this.aimDir);
    if (spot) this.aimPoint.copy(spot.pos);
    else if (t) t.chest(this.aimPoint);
    else if (this.enc?.front?.aimAt?.(this.aimPoint, this.eye, this.aimDir)) /* 準星已吸附 */;   // 外傳任務的地面設備
    else {
      // 準心那條線（從鏡頭出發）打到的第一個東西；後方視角時鏡頭在機體後面，機體背後那段跳過
      const k = this.aimSkip, far = _b.copy(this.eye).addScaledVector(this.aimDir, 1400);
      const tt = this.world.raycast(k ? _c.copy(this.eye).addScaledVector(this.aimDir, k) : this.eye, far, _n);
      this.aimPoint.copy(this.eye).addScaledVector(this.aimDir, tt >= 0 ? Math.max(40 + k, k + tt * (1400 - k)) : 1400);
    }
  }
  // 步槍瞄誰：硬鎖定（在前方 60° 內）優先，其次軟鎖定
  fireTarget() {
    const L = this.lockTarget;
    if (L && !L.dead && L.los) {
      const c = L.chest(_c).sub(this.eye);
      if (c.normalize().dot(this.aimDir) > 0.5) return L;
    }
    return this.soft;
  }

  // ---------------------------------------------------------------- 玩家武器
  playerWeapons(dt, inp) {
    const FW = this.fireWant ||= new Early(.2), BW = this.cannonWant ||= new Early(.3);   // 提早按也算
    if (this.blade?.on) return this.blade.update(dt, inp);   // 右手沒了：只剩光劍
    const R = this.rifle, M = this.msl, CN = this.cannon, OD = this.od, pl = this.player;
    // 硬鎖定切換
    // Tab：換下一個目標（全方位，依離準心的角度排），鏡頭自動轉過去
    if (inp.hardLock) {
      const list = this.enemies.filter((e) => !e.dead && !e.dropping)
        .map((e) => ({ e, a: this.angTo(e) + (e.los ? 0 : 0.5) })).sort((a, b) => a.a - b.a).map((o) => o.e);
      if (list.length) {
        const i = list.indexOf(this.lockTarget);
        this.lockTarget = i < 0 ? list[0] : list[(i + 1) % list.length];
        this.snapT = LOCK.snapT;
        this.audio.lockTick();
      }
    }
    this.autoLock(dt);
    this.aimAssist(dt, inp);
    // 步槍
    R.cd -= dt;
    if (R.reload >= 0) {
      R.reload += dt / this.weapons.rifle.reload;
      if (R.reload >= 1) { R.reload = -1; R.ammo = R.mag; }
    } else if (inp.reload && R.ammo < R.mag) this.startReload();
    this.fireIdle = inp.fire ? 0 : (this.fireIdle || 0) + dt;
    if (R.reload < 0 && this.fireIdle > AUTO_RELOAD.idle && R.ammo <= R.mag * AUTO_RELOAD.below) this.startReload(true);
    // 點一下就是一發：上一發還沒好也先記住
    FW.want(!!inp.firePress, dt);
    if ((inp.fire || FW.t > 0) && CN.phase === null) { const n = R.ammo; this.fireRifle(); if (R.ammo < n) FW.done(); }
    // 飛彈：按住右鍵掃過敵人上鎖，放開發射
    if (M.cd < 1) M.cd = Math.min(1, M.cd + dt / this.weapons.msl.cd);
    if ((inp.lockHold || this.weapons.msl.tapFire && inp.lockRelease) && M.cd >= 1) {
      if (!M.locking) { M.locking = true; M.locks = []; M.lockT = 0.05; }
      M.lockT -= dt;
      if (M.lockT <= 0 && M.locks.length < this.weapons.msl.n) {
        let best = null, bs = 1e9;
        for (const e of this.enemies) {
          if (e.dead || !e.los || e.dropping) continue;
          const c = e.chest(_a).sub(this.eye), d = c.length();
          if (d > this.weapons.msl.range) continue;
          const ang = Math.acos(clamp(c.dot(this.aimDir) / d, -1, 1));
          if (ang > this.weapons.msl.cone) continue;
          const s = e.locks * 10 + ang - (e === this.lockTarget ? 0.3 : 0);
          if (s < bs) { bs = s; best = e; }
        }
        if (best) {
          M.locks.push(best); best.locks++; M.lockT = this.weapons.msl.lockStep;
          this.audio.lockTick();
          if (M.locks.length === this.weapons.msl.n) this.audio.lockMulti(M.locks.length);
        } else M.lockT = 0.05;
      }
    }
    if (M.locking && (!inp.lockHold || inp.lockRelease)) {
      M.locking = false;
      if (this.enc?.training?.step !== 'missile' || M.locks.length) this.launchSalvo(M.locks.slice());
      for (const e of M.locks) e.locks = 0;
      M.locks = [];
    }
    // 光波砲（覺醒中冷卻快一倍）
    if (CN.cd < 1 && CN.phase === null) CN.cd = Math.min(1, CN.cd + dt / this.weapons.cannon.cd * (OD.active ? 2 : 1));
    // E 是唯一的大招鍵：覺醒槽滿了就先覺醒，光波砲也好了就一起放（光波砲吃到覺醒加成）
    const burst = (inp.od || inp.cannon) && OD.gauge >= 1 && !OD.active;
    if (burst) {
      OD.active = true; OD.told = false; pl.odT = 10;
      this.audio.overdrive();
      this.say('OVERDRIVE', '覺醒', 1.6, 'rd');
      this.cockpit.kick('qb', 1);
    }
    if (BW.want(!!inp.cannon, dt) && CN.cd >= 1 && CN.phase === null) { BW.done(); this.startCannon(); }
    this.updateCannon(dt);
    if (OD.active) {
      OD.gauge -= dt / 10;
      if (OD.gauge <= 0) { OD.gauge = 0; OD.active = false; pl.odT = 0; this.note('OVERDRIVE END', 'dim'); }
    } else if (OD.gauge >= 1 && !OD.told) {
      // 槽剛滿：提醒一次（有別的大字正在顯示就改用小字，不蓋掉它）
      OD.told = true;
      if (!this.banner) this.say('OVERDRIVE READY', '覺醒可用　按 E', 2.2, 'pk');
      else this.note('OVERDRIVE READY  [E]', 'pk');
    }
  }

  // 準心方向和敵機胸口的夾角
  angTo(e) {
    const c = e.chest(_a).sub(this.eye), d = c.length();
    return Math.acos(clamp(c.dot(this.aimDir) / Math.max(d, 1e-3), -1, 1));
  }
  // 玩家把準心移到別台敵機上：回傳那一台，否則 null
  aimedAway(L) {
    if (this.snapT > 0) return null;
    const from = this.angTo(L);
    if (from < LOCK.away) return null;
    let best = null, near = Math.min(LOCK.near, from * .5);
    for (const e of this.enemies) {
      if (e === L || e.dead || e.dropping || !e.los) continue;
      const a = this.angTo(e);
      if (a < near) { near = a; best = e; }
    }
    return best;
  }
  // 自動鎖定：沒有目標（或目標躲起來太久）時，挑準心附近看得到的敵機
  autoLock(dt) {
    const L = this.lockTarget;
    if (L && !L.dead) {
      const aimed = this.aimedAway(L);
      if (aimed !== this.aimNext) { this.aimNext = aimed; this.aimNextT = 0; }
      if (aimed && (this.aimNextT += dt) > LOCK.switch) { this.lockTarget = aimed; this.aimNext = null; this.audio.lockTick(); return; }
      L.hideT = L.los ? 0 : (L.hideT || 0) + dt;
      if (L.hideT < 1.5 || this.snapT > 0) return;
    }
    let best = null, bs = 1e9;
    for (const e of this.enemies) {
      if (e.dead || e.dropping || !e.los || e === L) continue;
      const a = this.angTo(e);
      if (a > LOCK.auto) continue;
      const sc = a + e.pos.distanceTo(this.player.pos) / 2500;
      if (sc < bs) { bs = sc; best = e; }
    }
    if (best) { this.lockTarget = best; this.audio.lockTick(); }
    else if (L && L.dead) this.lockTarget = null;
  }
  // 輔助瞄準：鎖定目標在準心附近時，視線被輕輕吸過去；按 Tab 時快速轉向
  aimAssist(dt, inp) {
    const L = this.lockTarget, pl = this.player;
    this.snapT = Math.max(0, (this.snapT || 0) - dt);
    if (!L || L.dead || L.slam) return;   // 敵機跳起來重擊時不拉視線，牠會落在你前方
    const snap = this.snapT > 0;
    if (!snap && this.aimNext) return;   // 正要換目標：不要把準心拉回原來那台
    if (!snap && (!L.los || this.angTo(L) > LOCK.assistCone)) return;
    // 準心已經壓在某個部位上：改吸到那個部位，方便瞄著打
    const spot = !snap && this.wreck?.focus?.e === L ? this.wreck.focus.pos : null;
    const c = (spot ? _a.copy(spot) : L.chest(_a)).sub(this.eye);
    if (!Number.isFinite(c.lengthSq())) { this.lockTarget = null; this.snapT = 0; return; }
    const wy = Math.atan2(c.x, c.z), wp = Math.atan2(c.y, Math.hypot(c.x, c.z));
    const grip = snap ? 1 : assistGrip(wrap(wy - pl.yaw), wp - pl.pitch, -(inp?.lookX || 0), -(inp?.lookY || 0), dt);   // 玩家自己在拉準星時不跟他搶
    const k = 1 - Math.exp(-(snap ? LOCK.snap : LOCK.assist * grip) * dt);
    pl.yaw += wrap(wy - pl.yaw) * k;
    pl.pitch = clamp(pl.pitch + (wp - pl.pitch) * k, -FLIGHT.pitch, FLIGHT.pitch);
  }

  startReload(auto = false) { if (this.rifle.reload < 0) { this.rifle.reload = 0; this.rifle.auto = auto; this.audio.reload(); } }

  fireRifle() {
    const R = this.rifle, pl = this.player, hero = this.hero, w = this.world;
    if (R.reload >= 0 && R.auto && R.ammo > 0) R.reload = -1;
    if (R.reload >= 0 || R.cd > 0 || this.dead) return;
    if (R.ammo <= 0) { this.startReload(); return; }
    R.ammo--;
    R.cd = this.weapons.rifle.rof * (this.od.active ? .5 : 1) * (this.heat?.rof || 1);
    this.stats.shots++;
    hero.muzzle.updateWorldMatrix(true, false);
    const from = hero.muzzle.getWorldPosition(V3());
    let to = V3(), hitE = null, kind = 'ground';
    let tgt = this.fireTarget(), objectiveRange = null, sight = this.aimDir;
    // 外傳任務的地面設備：準星靠近就吸附
    if (this.enc?.front?.aimAt?.(to, this.eye, sight)) { sight = to.clone().sub(this.eye); objectiveRange = sight.length() + 4; sight.normalize(); tgt = null; }
    else if (this.enc?.tg?.some(t => t.b.box.missionTarget && !t.b.st)) {
      const k = this.aimSkip || 0;
      const start = _a.copy(this.eye).addScaledVector(this.aimDir, k);
      const far = _b.copy(this.eye).addScaledVector(this.aimDir, 1600);
      const hit = w.raycast(start, far, null);
      if (hit >= 0) {
        const surface = w.bldAt(_c.lerpVectors(start, far, hit));
        if (surface && this.enc.tg.some(t => t.b === surface)) {
          objectiveRange = k + hit * (1600 - k);
          tgt = null;
        }
      }
    }
    let part = tgt && this.wreck?.focus?.e === tgt ? this.wreck.focus.key : null;   // 準心壓著的部位
    if (tgt) {
      if (part) to.copy(this.wreck.focus.pos); else tgt.chest(to);
      const sc = Math.min(1, tgt.scale) * (part ? .3 : 1);   // 載具很矮，散布跟著縮（不然會打進地面）
      to.x += rand(-1.2, 1.2) * sc; to.y += rand(-2.5, 2.5) * sc; to.z += rand(-1.2, 1.2) * sc;
      // 王牌機會閃
      if (tgt.kind === 'ace' && tgt.stagT <= 0 && !this.cq?.crit && !(tgt.overT > 0) && tgt.qbCd <= 0 && Math.random() < 0.4 && !tgt.dropping) {
        this.enemyQB(tgt, 1);
        const side = _a.set(this.aimDir.z, 0, -this.aimDir.x).normalize().multiplyScalar(tgt.strafe * rand(9, 14));
        to.add(side);
        this.note('EVADED', 'am');
      } else hitE = tgt;
    } else {
      // 沒鎖定：照準心直射
      // 後方視角：鏡頭離槍口十幾公尺，要打「準心那條線上第一個碰到的東西」（建築／地面也算），不然會跟準心差好幾公尺
      const k = this.aimSkip;
      let best = objectiveRange ?? 1600;
      if (k && objectiveRange === null) { const t0 = w.raycast(_c.copy(this.eye).addScaledVector(this.aimDir, k), _b.copy(this.eye).addScaledVector(this.aimDir, 1600), null); if (t0 >= 0) best = k + t0 * (1600 - k); }
      for (const e of this.enemies) {
        if (e.dead) continue;
        const t = rayCapsule(this.eye, sight, e.m.capsule(), 1600);
        if (t >= k && t < best) { best = t; hitE = e; }
      }
      if (hitE && !hitE.vehicle) part = this.wreck?.pick(hitE, this.eye, sight);
      to.copy(this.eye).addScaledVector(sight, best);
    }
    // 被建築或地形擋住
    const dir = _d.subVectors(to, from);
    const len = dir.length(); dir.divideScalar(len);
    const ext = _b.copy(to).addScaledVector(dir, hitE ? 0 : 200);
    const tw = w.raycast(from, ext, _n);
    if (tw >= 0) {
      const hitP = V3().lerpVectors(from, ext, tw);
      if (!hitE || hitP.distanceTo(from) < len - 4) { hitE = null; to.copy(hitP); kind = _n.y > 0.7 ? 'ground' : 'building'; }
    } else if (!hitE) to.copy(ext);
    if(this.weapons.rifle.mobile){
      this.fx.tracer(from,to);this.fx.muzzle(from,dir,'mg');this.audio.mg(from);
    }else{
      this.fx.beam(from,to,'player');this.fx.muzzle(from,dir,'beam');this.audio.beam();
    }
    hero.recoil = 1;
    this.cockpit.kick('fire', 1); this.cockpit?.feel?.fire?.(this.weapons.rifle.kick || (this.weapons.rifle.mobile ? 'mg' : 'rifle'), this.od.active ? .75 : 1);
    this.cockpit.flashAt(this.weapons.rifle.mobile ? ORANGE : PINK, 5, -0.45, -0.25, -1.1);
    if (hitE) {
      const d = from.distanceTo(to), fall = d > 600 ? clamp(1 - (d - 600) / 800, 0.5, 1) : 1;
      const crit = this.cq?.takeCrit();   // 極限閃避後的重擊
      if (crit) { this.critMark = 1; this.hitstop = Math.max(this.hitstop, .07); this.note('重擊', 'cy'); this.fx.impact(to, _n.copy(dir).negate(), 'armor'); this.cockpit.kick('fire', 2); this.cockpit?.feel?.fire?.('crit'); }
      const dealt = this.weapons.rifle.dmg * fall * this.power * (crit ? crit.dmg : 1);
      this.damageEnemy(hitE, dealt, this.weapons.rifle.stag * (this.weapons.rifle.mobile && pl.speed >= 12 ? 1.65 : 1) + (crit ? crit.stag : 0), to, dir);
      this.fx.impact(to, _n.copy(dir).negate(), 'beam');
      this.audio.impact(to, 'beam');
      if (part) this.wreck.hit(hitE, part, dealt);
      if (this.pursuit?.ready && !hitE.dead && !hitE.gone) {
        this.pursuit.ready = false;
        this.queueMissiles([hitE], 3, true);
        this.note('追擊齊射 ×3', 'cy');
      }
    } else if (tw >= 0) {
      this.fx.impact(to, _n, kind);
      this.audio.impact(to, kind);
      w.hitBuilding(to, this.od.active ? 1.25 : 1, _n);   // 打到建築：扣結構耐久
    }
    if (R.ammo === 0) this.startReload();
  }

  launchSalvo(locks) {
    this.msl.cd = 0;
    this.queueMissiles(locks, this.weapons.msl.n);
  }

  queueMissiles(locks, count, direct = false) {
    const hero = this.hero, missile = this.weapons.msl;
    hero.bones.torso.updateWorldMatrix(true, false);
    for (let i = 0; i < count; i++) {
      const target = locks.length ? locks[i % locks.length] : null;
      this.events.push({
        t: missile.offsets?.[i] ?? i * 0.07, fn: () => {
          const side = i % 2 ? 1 : -1, row = Math.floor(i / 2);
          const port=hero.missilePorts?.[i % hero.missilePorts.length];
          const p = port ? port.getWorldPosition(V3()) : hero.bones.torso.localToWorld(V3(side * 2.4, 5.2 + row * 0.5, -1.6));
          const f = _a.copy(this.aimDir).setY(0).normalize();
          const r = _b.set(-f.z, 0, f.x);
          const v = V3();
          if (direct) {
            target.chest(v).sub(p).normalize().multiplyScalar(38).addScaledVector(r, -side * 10);
            v.y += 6;
          } else v.copy(f).multiplyScalar(18).addScaledVector(r, -side * rand(8, 16)).add(_c.set(0, rand(18, 26), 0));
          const aim = target ? null : V3().copy(this.eye).addScaledVector(this.aimDir, 700).add(_c.set(rand(-20, 20), rand(-10, 10), rand(-20, 20)));
          this.missiles.push({ own: 'player', pos: p, vel: v, target, aim, t: 0, speed: v.length(), vmax: missile.speed,
            acc: missile.acceleration, turn: missile.turn, guideDelay:direct ? 0 : .28, dmg: missile.dmg, h: this.fx.missile('player'), life: 6 });
          this.audio.missileLaunch(i); this.cockpit?.feel?.fire?.('missile');
        },
      });
    }
  }

  updateShield(dt, activate) {
    const shield = this.shield;
    shield.feedback = Math.max(0, shield.feedback - dt);
    if (shield.active) {
      if (shield.remaining <= dt) {
        this.stopShield();
        return;
      }
      shield.remaining -= dt;
    } else {
      shield.cooldown = Math.max(0, shield.cooldown - dt);
      if (!activate || shield.cooldown > 0) return;
      shield.remaining = W.shield.duration;
      shield.hp = W.shield.capacity;
      this.audio.ui('confirm');
    }
    this.hero.shieldField?.update(dt, true, shield.level);
  }

  stopShield(broken = false) {
    if (!this.shield.active) return;
    this.shield.remaining = 0;
    this.shield.cooldown = this.cq?.refund ? CQ.guard.refund : W.shield.cooldown;   // 精準格擋成功：很快就能再開
    if (this.cq) this.cq.refund = false;
    this.hero.shieldField?.update(0, false, 0);
    if (broken) this.note('防護罩破裂', 'am');
  }

  // ---------------------------------------------------------------- 光波砲
  startCannon() {
    const CN = this.cannon;
    CN.phase = 'charge'; CN.t = 0; CN.cd = 0; CN.I = 0; CN.hit.clear();
    CN.dir.copy(this.aimDir);
    this.hero.cannonState = CN; this.hero.cannonCharge = this.weapons.cannon.charge;
    this.audio.cannonCharge(this.weapons.cannon.charge);
    this.note('BEAM CANNON', 'cy');
  }
  updateCannon(dt) {
    const CN = this.cannon, K = this.weapons.cannon, hero = this.hero, ck = this.cockpit;
    if (CN.phase === null) return;
    CN.t += dt;
    hero.muzzle.updateWorldMatrix(true, false);
    const from = hero.muzzle.getWorldPosition(CN.from);
    // 光束朝準心的目標點；發射中慢慢跟過去（有重量感，可以拿來掃一整排）
    const want = _a.subVectors(this.aimPoint, from).normalize();
    if (CN.phase === 'charge') CN.dir.copy(want);
    else CN.dir.lerp(want, 1 - Math.exp(-4 * dt)).normalize();
    if (CN.phase === 'charge') {
      const k = Math.min(1, CN.t / K.charge);
      this.fx.cannon(from, CN.dir, null, k, 0);
      ck.vib = Math.max(ck.vib, 0.12 + 0.3 * k);
      ck.flashAt(CANNON, 2 + 4 * k, -0.45, -0.25, -1.1);
      if (CN.t < K.charge) return;
      // 發射
      CN.phase = 'fire'; CN.t = 0; CN.tick = 0;
      this.stats.shots++;
      this.fx.cannonBurst(from, CN.dir);
      this.audio.cannonFire(K.dur);
      hero.recoil = 1;
      ck.kick('fire', 3); ck.kick('qb', 1.3); ck.feel?.fire?.('cannon');
      ck.flashAt(CANNON, 12, -0.45, -0.25, -1.1);
    }
    // 發射中：前 0.08 秒亮起、最後 0.3 秒收細
    CN.I = Math.min(1, CN.t / 0.08) * Math.min(1, (K.dur - CN.t) / 0.3);
    this.cannonPath(from, CN.dir);
    this.fx.cannon(from, CN.dir, CN.to, 1, Math.max(0, CN.I), CN.stop !== 'air');
    hero.recoil = Math.max(hero.recoil, 0.6 * CN.I);
    ck.vib = Math.max(ck.vib, 0.6 * CN.I); ck.feel?.shake?.(.42 * CN.I);
    ck.flashAt(CANNON, 4 * CN.I, -0.45, -0.25, -1.1);
    CN.tick -= dt;
    if (CN.tick <= 0 && CN.t < K.dur) { CN.tick += K.tick; this.cannonHit(from, CN.to); }
    if (CN.t >= K.dur) {
      CN.phase = null; CN.cd = 0; CN.I = 0;
      if (CN.stop !== 'air') {   // 收尾：終點炸一下
        this.fx.explosion(CN.to, 1.4);
        this.audio.explosion(CN.to, 1.4);
        this.world.blast(CN.to, 18, 2);
      }
    }
  }
  // 光束路徑：穿過最多 pierce 棟樓（記下來結算傷害），碰到地面或下一棟樓就停
  cannonPath(from, dir) {
    const w = this.world, K = this.weapons.cannon, CN = this.cannon;
    const o = _b.copy(from);
    let left = K.range;
    CN.nb = 0; CN.stop = 'air';
    for (let k = 0; k <= K.pierce; k++) {
      const end = _c.copy(o).addScaledVector(dir, left);
      const t = w.raycast(o, end, _n);
      if (t < 0) { CN.to.copy(end); return; }
      const hp = _d.lerpVectors(o, end, t);
      const b = w.bldAt(hp, 1.5);
      if (b) { CN.bld[CN.nb] = b; CN.bp[CN.nb].copy(hp); CN.bn[CN.nb].copy(_n); CN.nb++; }
      if (!b || k === K.pierce) { CN.to.copy(hp); CN.n.copy(_n); CN.stop = b ? 'building' : 'ground'; return; }
      // 從這棟樓的另一面穿出去，繼續往前
      const ex = exitBox(hp, dir, b) + 0.5;
      left -= t * left + ex;
      o.copy(hp).addScaledVector(dir, ex);
      if (left <= 0) { CN.to.copy(o); return; }
      if (o.y < w.height(o.x, o.z) + 0.3) { CN.to.copy(o); CN.n.set(0, 1, 0); CN.stop = 'ground'; return; }
    }
  }
  // 一次結算：光束附近的敵人全部挨打，穿過的樓重擊
  cannonHit(from, to) {
    const CN = this.cannon, K = this.weapons.cannon, w = this.world, S = this.stats, OD = this.od;
    const mult = this.power, hits0 = S.hits, g0 = OD.gauge;
    let any = false, fresh = 0;
    this.quiet = true;
    for (const e of this.enemies) {
      if (e.dead) continue;
      const cap = e.m.capsule();
      let d = 1e9;
      for (let k = 0; k < 3; k++) d = Math.min(d, segDist(from, to, _a.set(cap.x, cap.y0 + (cap.y1 - cap.y0) * k / 2, cap.z)));
      if (d > K.r + cap.r) continue;
      const hp = e.chest(V3());
      this.damageEnemy(e, K.dmg * mult, K.stag, hp, CN.dir);
      if (!CN.hit.has(e)) { CN.hit.add(e); fresh++; }
      this.fx.impact(hp, _n.copy(CN.dir).negate(), 'beam');
      any = true;
    }
    this.quiet = false;
    S.hits = hits0 + fresh;   // 命中率：一台只算一次
    if (!OD.active) OD.gauge = Math.min(1, g0 + (OD.gauge - g0) * 0.35);   // 覺醒槽不要一發就灌滿
    if (any) this.audio.hitmarker();
    for (let i = 0; i < CN.nb; i++) w.hitBuilding(CN.bp[i], K.bld * mult, CN.bn[i]);
    if (CN.stop !== 'air') {
      this.fx.impact(to, CN.n, CN.stop);
      if (Math.random() < 0.4) this.audio.impact(to, CN.stop);
    }
  }

  // ---------------------------------------------------------------- 傷害
  damageEnemy(e, dmg, stag, pos, dir, crit = false, support = false) {
    const frontline = support === 'frontline';
    if (e.dead || (support && !frontline && (e === this.boss || e.bossName || e.fleeAt))) return;
    if (e.stagT > 0 && !crit) dmg *= 1.4;
    if (e.shieldEscort && !e.shieldEscort.dead) { dmg *= .35; stag *= .35; }
    const air = e.harborAir;
    if (air?.exposed > 0) { dmg *= 1.25; stag *= 1.2; }
    if (air?.shiftT > 0) dmg *= 0.25;
    const act = this.duel?.limit(e, dmg, stag);   // 頭目換階段：一下打不穿門檻
    if (act) { dmg = act.dmg; stag = act.stag; }
    if (e.fleeAt && e.ap - dmg <= e.apMax * e.fleeAt) { e.ap = e.apMax * e.fleeAt; this.flee(e); return; }
    const shift = air?.phase === 'beam' && e.ap - dmg <= e.apMax * .55;
    if (shift) dmg = Math.max(0, e.ap - e.apMax * .55);
    if (e.vehicle) dmg = Math.min(dmg, Math.max(1, e.ap));   // 載具：不多算溢出的分數
    if (support && (!frontline || e === this.boss)) {
      // 掩護火力保留敵人的最後一段耐久，玩家收尾、照常結算成績。
      dmg = Math.min(dmg, e.ap - (e.supportFloor ?? Math.ceil(e.apMax * .25)));
      if (dmg <= 0) return;
    }
    if (e.retreatAP) {
      dmg = Math.min(dmg, e.ap - e.retreatAP);
      if (dmg <= 0) return;
    }
    if (!support) this.enc?.front?.recordImpact?.(e,dmg);
    e.ap -= dmg; e.lastHit = 0;
    const relay = air?.relay;
    if (relay?.state === 'charging') {
      relay.progress = Math.min(1, relay.progress + dmg / 1200);
      if (relay.progress >= 1 || e.ap <= 0) this.finishHarborRelay(e, false);
    }
    if (!support) {
      this.stats.hits++;
      this.stats.score += Math.round(Math.min(dmg, Math.max(0, e.ap) + 400) / 10);   // 只算真的打掉的血，劇情一擊不灌分
      if (!this.od.active) this.od.gauge = Math.min(1, this.od.gauge + dmg / 9000 * (this.heat?.odGain || 1) * (this.enc?.front?.odGain ?? 1));
      this.hitMark = 1;
      if (!this.quiet) this.audio.hitmarker();
    }
    e.m.impact(clamp(dmg / 900, 0.25, 1.2), dir, pos && !e.vehicle && e.pos ? (pos.y - e.pos.y) / e.scale : undefined);
    if (e.stagT <= 0) {
      e.stag += stag;
      if (e.stag >= e.K.stag) {
        if (!support && !act) this.hitstop = Math.max(this.hitstop, .06);   // 打到失衡那一下要有感
        if (this.cq) this.cq.stagger(e);
        else { e.stag = 0; e.stagT = CQ.stagT; e.m.impact(1.4); this.note('STAGGER', 'am'); }
        this.audio.impact(pos, 'armor');
      }
    }
    if (shift) this.shiftHarborBoss(e);
    else if (act?.shift) this.duel.shift(e);
    else if (e.ap <= 0) { e.killAt = pos; e.killDir = dir; this.kill(e, frontline); }
  }
  shiftHarborBoss(e) {
    const air = e.harborAir;
    air.phase = 'missiles'; air.shiftT = .95; air.exposed = 0; air.warning = 0;
    e.charge = 0; e.lunge = 0; e.volley = 0; e.m.swing = 0;
    e.stag = 0; e.stagT = 0; e.warn = 1; e.fireCd = 1.5; e.airNavT = 0; e.navT = 0;
    this.say('第二階段・追蹤飛彈', '夜鷺正在爬升；齊射後裝甲會露出', 3.5, 'am');
    this.audio.alert('lock');
    this.fx.impact(e.chest(V3()), UP, 'armor');
  }
  // 大樓往哪邊倒：那一側壓得到幾台敵機（env.js 挑方向用）
  prey(b, x, z, half, wide, L) {
    let s = 0;
    for (const e of this.enemies) {
      if (e.dead || e.gone || !e.pos || e.frontFriendly || e.airborne) continue;
      const a = (e.pos.x - b.cx) * x + (e.pos.z - b.cz) * z, c = Math.abs((e.pos.x - b.cx) * z - (e.pos.z - b.cz) * x);
      if (a > half - 4 && a < half + L && c < wide + 6) s += e === this.boss ? 3 : 2;
    }
    return s;
  }
  // 倒下來的樓壓在帶子上：小兵直接壓垮，重裝和頭目重傷失衡
  crush(R, b) {
    const dx = R.bx - R.ax, dz = R.bz - R.az, n = dx * dx + dz * dz || 1; let kills = 0, hits = 0;
    for (const e of [...this.enemies]) {
      if (e.dead || e.gone || !e.pos || e.frontFriendly || e.dropping || e.training) continue;
      const t = clamp(((e.pos.x - R.ax) * dx + (e.pos.z - R.az) * dz) / n, 0, 1), d = Math.hypot(e.pos.x - R.ax - dx * t, e.pos.z - R.az - dz * t);
      if (d > R.r + 2 || e.pos.y > b.gy + b.top * .6) continue;
      const big = e === this.boss || !!e.bossName, at = e.vehicle ? V3(e.pos.x, e.pos.y + 3, e.pos.z) : e.chest(V3());
      hits++; this.damageEnemy(e, big ? e.apMax * .16 : e.kind === 'grunt' || e.vehicle ? e.ap + 1 : e.apMax * .7, 0, at, V3(0, -1, 0), true);
      if (e.dead) kills++; else if (!e.vehicle) this.cq?.stagger(e);
    }
    if (!hits) return;
    this.callout = { text: '大樓壓垮', sub: kills > 1 ? `${kills} 台` : '', color: 'am', t: 1.3, T: 1.3 };
    this.slowmo = Math.max(this.slowmo, .35); this.stats.score += 200 * hits; this.heat?.add?.('exec');
  }
  kill(e, byAlly = false) {
    e.dead = true; e.dying = .9; e.ap = 0;   // 演出在 death-show.mjs，下一幀開始
    if (!e.vehicle && e.m) {
      e.m.swing = 0;
      // 陣地戰的行進和朝向由戰線控制，交還給死亡動畫時沿用最後一幀。
      if (e.frontActor?.pose) {
        e.face = e.frontActor.face;
        e.vel.copy(e.frontActor.pose.vel);
      }
    }
    if (this.lockTarget === e) this.lockTarget = null;
    if (e.training) {
      e.gone = e.remove = true;
      const point = e.chest(V3());
      this.fx.explosion(point, .9); this.audio.explosion(point, .75);
      return;
    }
    if (byAlly) { if (e.vehicle) this.vehicles.killed(e); return; }
    if (this.pursuit) this.pursuit.ready = true;
    const S = this.stats;
    S.kills++;
    S.chain = S.time - S.lastKill < 8 ? S.chain + 1 : 1;
    S.maxChain = Math.max(S.maxChain, S.chain);
    S.lastKill = S.time;
    S.score += e.K.score * S.chain;
    this.killMark = 1;
    if (e === this.boss || e.bossName) this.killcam?.boss(e);
    this.heat?.kill(e);
    this.hitstop = Math.max(this.hitstop, e.vehicle ? 0.05 : 0.14);
    if (e.vehicle) this.vehicles.killed(e);
    if (!e.cleave) this.note(S.chain > 1 ? `DESTROYED  ×${S.chain}` : 'DESTROYED', 'rd');
  }
  boom(e) {
    const c = e.chest(V3()), w = this.world;
    this.fx.explosion(c, 3);
    this.audio.explosion(c, 3);
    if (!e.harborAir || e.pos.y - w.height(e.pos.x, e.pos.z) < 20) {
      w.blast(c, 32, 5);
      this.fx.smokeColumn(_a.set(e.pos.x, w.height(e.pos.x, e.pos.z), e.pos.z), 45);
    }
    const dist = c.distanceTo(this.player.pos);
    const s = clamp(1 - dist / 260, 0, 1);
    if (s > 0) { this.cockpit.kick('hit', s * 0.8, 0); this.cockpit.flashAt(ORANGE, 14 * s, 0, 0.2, -1.4); }
    if (dist < 32 && !e.cleave) this.hurt(900 * (1 - dist / 32), c, 'blast');
    // 拆成碎片，在原地垮下來：不往天上飛、不拖煙
    const pieces = e.m.shatter();
    for (const pc of e.harborAir ? pieces.slice(0, 12) : pieces) {
      const mesh = pc.mesh;
      if (!mesh.visible) continue;
      mesh.removeFromParent();
      mesh.position.copy(pc.pos); mesh.quaternion.copy(pc.q); mesh.scale.copy(pc.sc);
      this.scene.add(mesh);
      const out = _a.subVectors(pc.pos, c); out.y = 0; if (out.lengthSq() < .01) out.set(rand(-1, 1), 0, rand(-1, 1));
      const v = out.normalize().multiplyScalar(rand(2, 9)).add(_b.set(0, rand(-2, 3), 0)).add(_c.copy(e.vel).setY(0).multiplyScalar(0.2));
      const ax = V3(rand(-1, 1), rand(-1, 1), rand(-1, 1)).normalize();
      this.debris.push({ mesh, vel: v.clone(), ax,   // 每片要有自己的速度，不能共用暫存向量
        av: rand(.6, 2.6), t: 0, burn: false });
    }
    e.m.root.removeFromParent();
    e.gone = true;
  }

  // e＝出手的敵機（光劍、光束、散彈才會帶），給精準格擋判斷
  hurt(dmg, from, kind = 'bullet', e = null) {
    if (this.cq?.safeT > 0) return false;   // 處決、極限閃避的瞬間不會受傷
    dmg *= this.tier.dmg;
    if (this.dead || this.phase === 'done') return false;
    const pl = this.player;
    if (this.od.active) dmg *= 0.75;
    if (this.blade?.on && !this.blade.duel) dmg *= 1.9;   // 只剩一隻手，又老是貼身打：挨到就痛
    const shield = this.shield;
    if (shield.active && dmg > 0) {
      const perfect = this.cq?.guard(e, kind, from), taken = perfect ? 0 : 1;
      const absorbed = Math.min(dmg, shield.hp);
      if (this.pursuit && !this.pursuit.ready && shield.hp === W.shield.capacity && absorbed > 0) {
        this.pursuit.ready = true;
        if (!perfect) this.note('格擋成功・追擊彈就緒', 'cy');
      }
      shield.hp -= absorbed * taken;
      dmg -= absorbed;
      this.hero.shieldField?.hit(from);
      if (shield.feedback <= 0) {
        shield.feedback = 0.18;
        this.audio.impact(from, 'beam');
        this.cockpit.flashAt(SHIELD_COLOR, 2.5);
      }
      if (shield.hp <= 0) this.stopShield(true);
      else this.hero.shieldField?.update(0, true, shield.level);
      if (dmg <= 0) return true;  // 防護罩完整吸收這次命中。
    }
    if (pl.ap - dmg <= 0 && this.lastStand?.()) return false;   // 這場戲不讓你倒在這裡
    pl.ap -= dmg;
    this.stats.dmgTaken += dmg;
    const src = this.stats.src || (this.stats.src = {});
    src[kind] = Math.round((src[kind] || 0) + dmg);
    if (!this.od.active) this.od.gauge = Math.min(1, this.od.gauge + dmg / 14000);
    // 從哪邊打來
    const d = _a.subVectors(from, pl.pos);
    const ang = wrap(Math.atan2(d.x, d.z) - pl.yaw);
    const s = clamp(dmg / 600, 0.15, 1.5);
    this.dmgDirs.push({ ang, t: 1.2, s });
    this.cockpit.kick('hit', s, -Math.sign(ang));
    this.hero.impact?.(Math.min(1.1, s), _b.copy(d).setY(0).normalize().negate());
    this.audio.hurt(s, -Math.sin(ang));
    this.damageFx = Math.min(1, this.damageFx + s * 0.6);
    // 部位損傷（看子彈打在哪個高度）
    const keys = ['head', 'torso', 'torso', 'armL', 'armR', 'legL', 'legR'];
    const k = keys[(Math.random() * keys.length) | 0];
    this.parts[k] = Math.max(0, this.parts[k] - dmg / pl.apMax * 3);
    if (pl.ap <= 0) {
      pl.ap = 0; this.dead = true;
      this.say('AP ZERO', '機體失去戰鬥能力', 4, 'rd');
      this.audio.alert('danger');
      this.slowmo = 1.5;
      const c = this.hero.bones.torso.getWorldPosition(V3());
      this.events.push({ t: 0.5, fn: () => { this.fx.explosion(c, 3); this.audio.explosion(c, 3); this.cockpit.kick('hit', 1.5, 0); this.cockpit.flashAt(ORANGE, 30); } });
      this.events.push({ t: 2.2, fn: () => this.onEnd(false) });
    }
    return false;
  }

  // ---------------------------------------------------------------- 敵機
  updateEnemies(dt) {
    const pl = this.player, w = this.world;
    const pc = this.hero.bones.torso.getWorldPosition(_d);
    const playerChest = V3().copy(pc);
    const highPlayer=!pl.grounded&&pl.pos.y-w.height(pl.pos.x,pl.pos.z)>24&&!this.dead;
    let airSlots=FLIGHT.enemies;
    for(const e of this.enemies)if(e.airborne&&!e.dead&&!e.gone)airSlots--;
    for (const e of this.enemies) {
      if (e.gone || e.vehicle) continue;   // 載具在 vehicles.js 裡動
      if (e.frontActor && !e.dead) continue;
      const m = e.m, K = e.K, k = e.scale;
      const air = e.harborAir;
      const relay = air?.relay?.state === 'charging' ? air.relay : null;
      if (e.fled) {   // 撤退中：噴射升空飛遠，3.5 秒後消失
        e.fleeT += dt; e.vel.y = Math.min(70, e.vel.y + 30 * dt); e.pos.addScaledVector(e.vel, dt); e.thrust = 1;
        m.animate(dt, { vel: e.vel, grounded: false, boost: 1, flight: 1, torsoYaw: Math.atan2(e.vel.x, e.vel.z), pitch: 0, thrust: 1, aim: null, lean: .1 });
        if (e.fleeT > 3.5) { e.gone = true; m.root.removeFromParent(); }
        continue;
      }
      if (e.dead) {
        const done = stepDeath(this, e, dt);
        if (e.cleave) cleavePose(e, dt);
        if (done) this.boom(e);
        continue;
      }
      e.lastHit += dt; e.losT -= dt; e.qbCd -= dt; e.qbT -= dt; e.boostT -= dt; e.jumpCd -= dt;
      e.coverCd -= dt; e.coverT -= dt; e.navT -= dt; e.reportT -= dt; e.pushCd -= dt; e.pushT = Math.max(0, e.pushT - dt);
      if (e.lastHit > 1.3 && e.stagT <= 0) e.stag = Math.max(0, e.stag - K.stag * 0.12 * dt);
      // 看得到玩家嗎
      if (e.losT <= 0) {
        e.losT = 0.3;
        const ec = e.chest(_b);
        e.los = w.raycast(ec, playerChest, null) < 0 || w.raycast(_c.set(ec.x, ec.y + 5 * k, ec.z), _n.copy(playerChest).setY(playerChest.y + 4), null) < 0;
        if (e.los) e.lastSeen.copy(pl.pos);
      }
      if (e.los && e.reportT <= 0 && !e.dropping) {
        e.reportT = e.kind === 'ace' ? 0.7 : 1.1;
        shareContact(this.enemies,e,320,(ally,seen)=>{
          if(!ally.los){ally.lastSeen.copy(seen);ally.reportedAt=this.stats.time;}
        });
      }
      const toP = e.contactDir.subVectors(e.los ? pl.pos : e.lastSeen, e.pos); toP.y = 0;
      const dist = toP.length();
      const dirP = toP.divideScalar(Math.max(1, dist));
      e.noLos = e.los ? 0 : (e.noLos || 0) + dt;
      const heading = relay ? Math.atan2(relay.target.x - e.pos.x, relay.target.z - e.pos.z) : Math.atan2(dirP.x, dirP.z);
      e.face = e.face + wrap(heading - e.face) * (1 - Math.exp(-dt * (e.stagT > 0 ? 0.5 : 6.5)));

      if (e.dropping && e.entry) { stepEntry(this, e, dt); continue; }
      if (e.dropping) {
        // 從天而降：快落地時噴射減速
        const g = w.support(e.pos.x, e.pos.z, 3.4 * k, e.pos.y);
        const hgt = e.pos.y - g;
        // 自由落下，接近地面時反推煞車（v＝√(2·a·h)）
        e.vel.y = -clamp(Math.sqrt(2 * 55 * Math.max(0, hgt)), 9, 80);
        e.thrust = hgt < 60 ? 1 : 0.15;
        e.pos.addScaledVector(e.vel, dt);
        if (e.pos.y <= g) {
          e.pos.y = g; e.vel.set(0, 0, 0); e.dropping = false; e.grounded = true;
          m.impact(1.2); m.landV = (m.landV || 0) + 7;
          this.fx.dust(_b.set(e.pos.x, g, e.pos.z), 2.4 * k);
          this.audio.enemyStep(e.pos, 1.5);
          const ds = clamp(1 - dist / 200, 0, 1);
          if (ds > 0) this.cockpit.kick('step', ds * 1.5, 0);
        }
        this.audio.enemyBoost(e.id, e.pos, e.thrust);
        m.animate(dt, { vel: e.vel, grounded: e.grounded, clearance: Math.max(0,e.pos.y-g), boost: 0, torsoYaw: e.face, pitch: 0, thrust: e.thrust, aim: null, lean: 0, groundAt: e.groundAt });
        continue;
      }

      if (e.script?.(dt)) continue;   // 任務接手牠這一幀的動作（前傳追獨眼）
      if (e.slam) { this.duel.step(e, dt); continue; }   // 頭目跳躍重擊
      const grounding = !!e.components?.booster?.disabled;   // 推進器壞了：飛不起來
      if(e.los)e.airContact=3;else e.airContact=Math.max(0,e.airContact-dt);
      if(!grounding&&!e.airborne&&highPlayer&&e.los&&e.kind!=='heavy'&&airSlots>0&&dist<600&&e.stagT<=0) {
        e.airborne=true;airSlots--;e.grounded=false;e.vel.y=Math.max(e.vel.y,14);e.airNavT=0;
      }
      if (air) {
        e.airborne = true;
        air.shiftT = Math.max(0, (air.shiftT || 0) - dt);
        air.exposed = Math.max(0, (air.exposed || 0) - dt);
        if (e.grounded && e.stagT <= 0) { e.grounded = false; e.vel.y = 12; }
      } else if (!grounding && w.fieldRoute?.bayCrossing && e.kind !== 'heavy' && (e.airborne || airSlots > 0)
        && (this.enc?.cur?.flight || Math.abs(e.pos.x) < BAY.shore + 8 && e.pos.x * e.vel.x <= 0 || overBay(w, e.pos))) {
        if (!e.airborne) { airSlots--; e.airNavT = 0; e.vel.y = Math.max(12, e.vel.y); }
        e.airborne = true; e.grounded = false;
      } else if(!this.skyFight&&e.airborne&&(e.los&&!highPlayer||e.airContact<=0))e.airborne=false;   // skyFight：整場都在天上打
      if(e.airborne) {
        e.airNavT-=dt;
        if (relay) e.airHeight = relay.height;
        else if(e.airNavT<=0) {
          e.airNavT=.35;
          const roof=Math.max(w.support(e.pos.x,e.pos.z,5*k,1e4),w.support(e.pos.x+e.vel.x*1.4,e.pos.z+e.vel.z*1.4,5*k,1e4));
          const missilePhase = air?.phase === 'missiles';
          const aimY = air ? Math.max(e.lastSeen.y, w.height(e.lastSeen.x, e.lastSeen.z)+43)
            + (missilePhase ? 35 + 22 * Math.sin(this.stats.time * .9) : air.role === 'boss' ? 23 : air.heightBias) : e.lastSeen.y;
          e.airHeight=airInterceptHeight(w.height(e.pos.x,e.pos.z),roof,aimY,e.flankSide,this.stats.time);
        }
        e.cover=null;e.coverT=0;
      }

      // ---- 移動：保持喜歡的距離、左右繞、偶爾衝刺
      const wish = V3();
      if (e.stagT > 0) {
        e.stagT -= dt;
        if (air) {
          if (e.volley) e.fireCd = Math.max(e.fireCd, 2.2);
          e.charge = 0; e.volley = 0; e.warn = 0; air.warning = 0;
        }
      } else if (e.overT > 0) e.overT -= dt;
      else if (e.landT > 0) e.landT -= dt;   // 剛落地：先站穩
      else {
        const [lo, hi] = K.pref;
        const hunt = e.noLos > 1.2;
        const recentContact=e.los||this.stats.time-e.reportedAt<1.8;
        if (!air && recentContact && e.role === 'flank' && e.pushCd <= 0 && dist > lo && dist < K.range && (e.los && this.rifle.reload >= 0 || coveringFire(this.enemies, e))) {
          const goal = squadFlank(e.pos, e.lastSeen, this.enemies, e, e.flankSide, Math.max(lo, dist - 70));
          const side = Math.sign((e.pos.z - e.lastSeen.z) * (goal.x - e.lastSeen.x) - (e.pos.x - e.lastSeen.x) * (goal.z - e.lastSeen.z)) || e.flankSide;
          if (flankAvailable(this.enemies, e, side)) { e.pushGoal.set(goal.x, e.pos.y, goal.z); e.pushT = 2.5; e.pushCd = 5; e.pushSide = side; e.navT = 0; }
        }
        const rush = e.pushT > 0;
        const radial = hunt || rush ? 1 : dist > hi ? 1 : dist < lo ? -0.9 : 0.15 * Math.sin(this.stats.time * 0.7 + e.id);
        if (hunt && e.boostT <= 0 && Math.random() < dt * 0.8) e.boostT = rand(0.8, 1.6);
        if (hunt && e.grounded && e.bumped && e.jumpCd <= 0) {
          e.vel.y = 24; e.grounded = false; e.hover = rand(1.2, 2.2); e.jumpCd = rand(2, 4); e.noLos = 1.3;
        }
        e.strafeT -= dt;
        if (e.strafeT <= 0) {
          e.strafe = Math.random() < 0.7 ? -e.strafe : e.strafe;
          const P = TEMPO[e.kind];
          e.strafeT = rand(...P.pace);
          if (!e.lunge && Math.random() < P.dash) {
            e.boostT = rand(...P.len); e.strafeT = e.boostT + rand(.25, .8);   // 噴射換位，煞停後才開下一輪
            if (e.grounded && !e.airborne && e.los && Math.random() < P.hop) { e.vel.y = rand(15, 21); e.grounded = false; e.hover = rand(.3, .9); e.jumpCd = rand(2, 4); }
          }
        }
        const perp = _b.set(dirP.z, 0, -dirP.x).multiplyScalar(e.strafe);
        wish.copy(dirP).multiplyScalar(radial).addScaledVector(perp, hunt ? 0.35 : 0.85);
        e.navGoal.copy(e.pos).addScaledVector(wish, 70);
        // 側翼繞到另一個射角；失去視線只追最後看見的位置。
        if (!air && (hunt || e.role === 'flank' && dist > lo)) {
          const goal = rush ? e.pushGoal : hunt ? dist < 60 ? searchPoint(e.lastSeen, e.noLos, e.flankSide, 40, e.id) : e.lastSeen
            : squadFlank(e.pos, e.lastSeen, this.enemies, e, e.flankSide, (lo + hi) * 0.5);
          e.navGoal.set(goal.x, e.pos.y, goal.z);
          wish.set(goal.x - e.pos.x, 0, goal.z - e.pos.z).normalize();
        }
        if (rush) e.boostT = Math.max(e.boostT, 0.5);
        if(e.cover&&e.coverT>0&&e.navT<=0&&e.los&&w.raycast(playerChest,_c.copy(e.cover).addScaledVector(UP,10.5*k),null)<0){
          e.cover=null;e.coverT=0;e.coverCd=0;
        }
        if (!e.airborne && e.coverCd <= 0 && e.lastHit < 1.2 && (e.role === 'support' || e.ap < e.apMax * 0.4)) {
          e.coverCd = 4; e.cover = this.enemyCover(e, e.los ? playerChest : e.lastSeen.clone().add(V3(0, 12, 0))); e.coverT = e.cover ? 3 : 0;
        }
        if (e.cover && e.coverT > 0) {
          e.navGoal.copy(e.cover);
          wish.set(e.cover.x - e.pos.x, 0, e.cover.z - e.pos.z);
          if (wish.lengthSq() < 16) wish.set(0, 0, 0); else wish.normalize();
        }
        if (air) {
          const missilePhase = air.phase === 'missiles';
          const aimRange = missilePhase ? 170 : air.role === 'boss' ? 100 : air.range;
          const arc = missilePhase ? (air.exposed > 0 ? .24 : 1.05) : .65;
          const push = clamp((dist - aimRange) / 35, -1, 1);
          wish.set(dirP.x * push + dirP.z * arc * air.side, 0, dirP.z * push - dirP.x * arc * air.side);
          if (!e.los && e.noLos > .6) wish.addScaledVector(dirP, .65);
          // Keep long passes above the fight area, without teleporting or moving through buildings.
          const cx = clamp(e.pos.x, -140, 140), cz = clamp(e.pos.z, -70, 385);
          wish.x += (cx - e.pos.x) / 20; wish.z += (cz - e.pos.z) / 20;
          e.navGoal.copy(e.pos).addScaledVector(wish, 55);
          if (air.exposed > 0) e.boostT = 0;
          else if (missilePhase && (air.shiftT > 0 || air.warning > 0)) e.boostT = Math.max(e.boostT, .25);
        }
        if (wish.lengthSq() > 1) wish.normalize();
        // 避障每四分之一秒重算一次；同一側持續繞牆，避免每幀左右翻轉。
        if (!relay && e.navT <= 0) {
          e.navT = 0.25;
          const probe = V3();
          const boxes = [], clear = (ax, az, bx, bz) => {
            const radius = 3.8 * k, mx = (ax + bx) / 2, mz = (az + bz) / 2;
            for (const box of w.nearBoxes(mx, mz, Math.hypot(bx - ax, bz - az) / 2 + radius, boxes)) {
              if (box.top > e.pos.y + 1.5 && segmentBox(ax, az, bx, bz, box, radius)) return false;
            }
            for (const [x, z] of [[mx, mz], [bx, bz]]) if (Math.abs(w.support(x, z, 3.4 * k, e.pos.y) - e.pos.y) > 4) return false;
            return true;
          };
          const path = e.grounded && wish.lengthSq() > 0.01 ? routeDirection(e.path, e.pos, e.navGoal, clear, this.stats.time, 18 * k) : null;
          const routed = path && e.path.points.length;
          const nav = steer(routed ? path.x : wish.x, routed ? path.z : wish.z, (x, z) => {
            probe.set(e.pos.x + x * 10, e.pos.y, e.pos.z + z * 10);
            return w.collide(probe, 3.8 * k, e.pos.y) || e.grounded && w.support(probe.x, probe.z, 3.4 * k, e.pos.y) < e.pos.y - 4;
          }, e.strafe);
          e.nav.set(nav.x, 0, nav.z);
        }
        if (!relay) wish.copy(e.nav);
        else { wish.set(0, 0, 0); e.boostT = 0; }
        e.lockReact = !relay && e.locks > 0 ? e.lockReact + dt : 0;
        if (!relay && e.lockReact > 0.5 && e.kind !== 'heavy' && e.qbCd <= 0) { this.enemyQB(e, 1); e.lockReact = 0; }
        // 正被你打：往旁邊一噴，不站著挨子彈
        if (!relay && !air && e.lastHit < .12 && e.los && e.qbCd <= 0 && e.lunge <= 0 && e.charge <= 0 && Math.random() < TEMPO[e.kind].react * .5) {
          this.enemyQB(e, Math.random() < .5 ? 1 : -1); if (e.kind === 'grunt') e.qbCd += 1.6;
        }
        // 王牌近身：光劍突擊
        const LG = W.lunge[e.kind];
        if (LG && air?.phase !== 'missiles' && dist < LG.r * (e.eager ? 1.6 : 1) && Math.abs(e.pos.y-pl.pos.y)<45 && (e.fireCd < 0.8 || e.eager) && !(e.shiftT > 0) && e.lunge <= 0 && (e.kind !== 'brawler' || e.charge <= 0) && e.los && (e.eager || Math.random() < dt * (e.act ? 3.2 : 1.6)) && this.canAttack(e)
          && (LG.max >= 9 || this.enemies.reduce((n, o) => n + (o.lunge > 0 ? 1 : 0), 0) < LG.max)) {
          const pn = lungePlan(LG, dist); e.lunge = 0.45 + pn.t; e.lungeV = pn.v; e.eager = false;
          this.duel?.startCombo(e);
          this.note('WARNING  MELEE', 'rd'); this.audio.alert('lock');
          e.m.swing = 0;
        }
        if (e.jumpCd <= 0 && e.grounded) {
          e.jumpCd = rand(4, 10);
          if ((e.bumped || e.pushT>0&&e.lastHit<.5 || e.locks>=2) && e.kind!=='heavy') { e.vel.y = 20; e.grounded = false; e.hover = e.kind === 'ace' ? rand(0.8, 2) : rand(0, 0.6); }
        }
      }
      const vmax = e.airborne ? (e.boostT>0?Math.max(64,K.boost,Math.min(116,this.player.speed*.88)):air?.exposed>0?19:32) : e.boostT > 0 ? K.boost : K.walk;
      const hv = _b.set(e.vel.x, 0, e.vel.z);
      const braced=e.grounded&&e.kind==='heavy'&&(e.charge>0||e.volley>0);
      const tgtV = wish.multiplyScalar(vmax*(braced?.25:1));
      let rate = e.grounded ? (e.boostT > 0 ? K.boost * 1.5 : 34) : e.airborne?28:e.hover>0?30:10;
      if (hv.length() > vmax + 2) rate = e.grounded ? K.boost * 1.25 : 14;
      if (e.grounded && !braced && e.stagT <= 0 && !e.airborne) {
        rate *= 1 + brakeForTurn(hv, tgtV.x, tgtV.z) * (e.kind === 'heavy' ? .35 : .85);
      }
      if (e.qbT > 0) rate = 0;
      if (e.overT > 0) rate = 60;
      const dv = tgtV.sub(hv), L = dv.length();
      if (L > rate * dt) dv.multiplyScalar(rate * dt / L);
      e.vel.x += dv.x; e.vel.z += dv.z;
      // 光劍突擊
      if (e.lunge > 0) {
        e.lunge -= dt;
        // 最後 .30 秒進入揮擊；命中時 swing=.6，保留 .45 秒收招。
        m.swing = clamp(e.lunge / .75, 0, 1);
        if (e.lunge > 0.45) { const lv = Math.min(e.lungeV || W.lunge[e.kind].v, Math.max(0, dist - 15) * 14);   // 停在刀尖夠得到的距離，不整台貼上來
          e.vel.x = dirP.x * lv; e.vel.z = dirP.z * lv; if(e.airborne)e.vel.y=clamp((pl.pos.y-e.pos.y)*3,-32,32); e.thrust = 1; }
        else if (!e.lungeHit) {
          e.lungeHit = true;
          this.audio.saberSwing();
          const gap = e.pos.distanceTo(pl.pos), near = gap < 30, away = gap < 50 && (pl.qbT > 0 || this.cq?.qbAge <= CQ.dodge.window);   // 太遠的揮空不算閃避
          if (near && !away) this.hurt(W.lunge[e.kind].dmg, e.pos, 'saber', e);
          else if ((near || away) && !this.cq?.dodged(e, 'saber')) this.note('DODGED', 'gr');
        }
        if (e.lunge <= 0) { e.lungeHit = false; e.m.swing = 0; e.fireCd = rand(1.5, 2.5); this.duel?.nextSlash(e, dist, (d) => lungePlan(W.lunge[e.kind], d)); }
      }
      if (e.rushT > 0) { e.vel.x = e.rushV.x; e.vel.z = e.rushV.z; e.thrust = 1; }   // 破牆伏擊：穿牆突進（不做碰撞）
      const lastX=e.pos.x,lastZ=e.pos.z;
      this.moveEnemy(e, dt, false);
      e.walkVelocity.copy(e.vel);
      if(dt>0&&e.grounded){
        e.walkVelocity.x=(e.pos.x-lastX)/dt;e.walkVelocity.z=(e.pos.z-lastZ)/dt;
        e.walkVelocity.clampLength(0,Math.max(1,e.vel.length()));
      }
      if (e.rushT > 0) { e.rushT -= dt; this.fx.trackDust(e.pos, e.vel, 1); if (e.rushT <= 0) { e.vel.x *= 0.2; e.vel.z *= 0.2; } }   // 衝到牆前就收速
      const thr = e.components?.booster?.disabled ? 0 : Math.max(e.rushT > 0 ? 1 : 0, e.airborne ? .7 : 0,e.boostT > 0 ? 1 : 0, e.qbT > 0 ? 1 : 0, e.hover > 0 ? 1 : 0, e.lunge > 0.45 ? 1 : 0);
      e.thrust = damp(e.thrust, thr, 10, dt);
      this.audio.enemyBoost(e.id, e.pos, e.thrust);

      // ---- 開火
      const aim = relay ? relay.target : e.los && dist < K.range + 150 && e.stagT <= 0 ? playerChest : null;
      if (relay && !this.dead) {
        relay.left = Math.max(0, relay.left - dt);
        e.warn = 1;
        if (relay.left <= 0) this.finishHarborRelay(e, true);
      } else if (e.stagT <= 0 && e.lunge <= 0 && !(e.overT > 0)) this.enemyFire(e, dt, dist, playerChest);
      const firing = relay || e.burst > 0 || e.charge > 0 || e.volley > 0;
      const gunReady = e.lunge <= 0 && (firing || m.recoil > .1 || (e.kind === 'heavy' ? e.altCd : e.fireCd) < .6);
      m.animate(dt, {
        vel: e.walkVelocity, grounded: e.grounded, contactRange: dist, clearance: e.clearance, groundAt: e.groundAt,
        boost: !e.components?.booster?.disabled && e.grounded && (e.boostT > 0 || e.qbT > 0 || e.lunge > .45 || e.rushT > 0) ? 1 : 0, flight: e.airborne ? 1 : 0,
        torsoYaw: e.face, pitch: 0, thrust: e.thrust, lookAt: aim, aim: gunReady ? aim : null, low: braced ? .7 : e.lame ? .85 : 0,
        guard: !!e.cover && e.coverT > 0, stagger: e.stagT, over: e.overT, plant: e.landT,
        brace: firing ? 1 : 0,
      });
      if (m.swing > .4 && m.swing < .75) {
        const [a, b] = blade(m); this.fx.saberArc(a, b, ENEMY_SABER);
      }
      if (m.footfall) {
        const fp = m.bones[m.footfall > 0 ? 'ankleR' : 'ankleL'].getWorldPosition(_b); fp.y -= m.motion.ankleY * k;
        this.audio.enemyStep(fp, e.kind === 'heavy' ? 1.3 : 0.9);
        if (e.vel.lengthSq() > 30) this.fx.dust(fp, 0.6 * k);
        const ds = clamp(1 - dist / 90, 0, 1);
        if (ds > 0) this.cockpit.kick('step', ds * 0.8, m.footfall);
      }
      if (e.grounded && e.boostT > 0) this.fx.skid(e.pos, e.vel, 0.6);
    }
    // 互相推開（含玩家）
    const all = this.enemies.filter((e) => !e.gone && !e.dropping && !e.vehicle);
    for (let i = 0; i < all.length; i++) {
      const a = all[i];
      for (let j = i + 1; j <= all.length; j++) {
        const bp = j === all.length ? this.player.pos : all[j].pos;
        const dx = bp.x - a.pos.x, dz = bp.z - a.pos.z, d = Math.hypot(dx, dz), min = 11;
        if (d < min && d > 1e-3 && Math.abs(bp.y - a.pos.y) < 15 && !(a.dead && a.cleave)) {
          const push = (min - d) / d * 0.5;
          a.pos.x -= dx * push; a.pos.z -= dz * push;
          if (j === all.length) { bp.x += dx * push; bp.z += dz * push; }
          else { bp.x += dx * push; bp.z += dz * push; }
        }
      }
    }
  }
  moveEnemy(e, dt, dying) {
    const w = this.world, k = e.scale, r = 3.4 * k;
    if (!e.grounded) {
      if(e.airborne&&!dying&&e.stagT<=0&&e.lunge<=.45)e.vel.y=damp(e.vel.y,clamp((e.airHeight-e.pos.y)*1.2,-22,26),4,dt);
      else if(!e.airborne||dying||e.stagT>0)e.vel.y-=30*dt;
      if (!e.airborne && e.hover > 0 && !dying) { e.hover -= dt; e.vel.y = Math.min(12, e.vel.y + 36 * dt); }
    }
    if (!dying && e.components?.booster?.disabled) {
      const speed = Math.hypot(e.vel.x, e.vel.z), limit = e.K.walk * .52;
      if (speed > limit) { e.vel.x *= limit / speed; e.vel.z *= limit / speed; }
      e.vel.y = Math.min(e.vel.y, 9);
      e.thrust = 0;
    }
    e.pos.addScaledVector(e.vel, dt);
    const wasBlocked=e.bumped;
    e.bumped = e.rushT > 0 ? false : w.collide(e.pos, r, e.pos.y);
    if (e.bumped && !wasBlocked && !dying && !(e.noLos > 1.2)) { e.strafe *= -1; e.strafeT = rand(1.5, 3); }
    const lim = this.world.bounds || FIELD;
    e.pos.x = clamp(e.pos.x, lim.x0, lim.x1); e.pos.z = clamp(e.pos.z, lim.z0, lim.z1);
    if (!dying && w.fieldRoute?.bayCrossing && !e.airborne && Math.abs(e.pos.x)<BAY.shore+r) {
      e.pos.x = Math.sign(e.pos.x || 1) * (BAY.shore+r); e.vel.x = 0;
    }
    const g = w.support(e.pos.x, e.pos.z, r, e.pos.y);
    if (!dying && overBay(w, e.pos) && e.pos.y <= BAY.level + 1.5) {
      e.grounded = false; e.pos.y = BAY.level + 1.5; e.vel.y = Math.max(0, e.vel.y);
    } else if (e.grounded) {
      if (g < e.pos.y - 1.6) e.grounded = false;
      else { e.pos.y = damp(e.pos.y, g, 25, dt); e.vel.y = 0; }
    } else if (e.pos.y <= g && e.vel.y <= 0) {
      const s = clamp(-e.vel.y / 25, 0, 1.5);
      e.pos.y = g; e.vel.y = 0; e.grounded = true; e.hover = 0;
      e.m.impact(s); e.m.landV = (e.m.landV || 0) + s * 6;
      if (s > 0.3) { this.fx.dust(_c.set(e.pos.x, g, e.pos.z), 1.2 * s * k); this.audio.enemyStep(e.pos, s * 1.3); }
    }
    e.clearance = Math.max(0, e.pos.y - g);
    const sp = Math.hypot(e.vel.x, e.vel.z);
    if (e.grounded && sp > 3) w.stomp(e.pos.x, e.pos.z, 4 * k, e.vel.x, e.vel.z, (o) => this.audio.trample(_c.set(o.x, 0, o.z), o.kind));
  }
  enemyQB(e, side) {
    if (e.components?.booster?.disabled || e.qbCd > 0) return;
    const toP = _c.subVectors(e.los || !e.lastSeen ? this.player.pos : e.lastSeen, e.pos).setY(0).normalize();
    let perp = V3(toP.z, 0, -toP.x).multiplyScalar(e.strafe * side);
    if (this.world) {
      const k = e.scale, w = this.world, boxes = w.nearBoxes(e.pos.x, e.pos.z, 24 * k, []);
      const safe = d => {
        const p = e.pos.clone().addScaledVector(d, 16);
        return !boxes.some(b => b.top > e.pos.y + 1.5 && segmentBox(e.pos.x, e.pos.z, p.x, p.z, b, 3.8 * k)) && !w.collide(p, 3.8 * k, e.pos.y) && (!e.grounded || Math.abs(w.support(p.x, p.z, 3.4 * k, e.pos.y) - e.pos.y) <= 4);
      };
      if (!safe(perp)) { perp.negate(); if (!safe(perp)) { e.qbCd = 0.5; return; } }
    }
    e.vel.x = perp.x * 60; e.vel.z = perp.z * 60;
    e.qbT = 0.22; e.qbCd = rand(1.4, 2.6);
    this.audio.enemyBoost(e.id, e.pos, 1);
    if (e.grounded) this.fx.skid(e.pos, perp, 1);
  }

  enemyCover(e, pc) {
    const w = this.world, r = 5 * e.scale;
    let best = null, score = 80;
    // 只檢查附近八個樓體；用已有碰撞盒，沒有全城尋路或每幀搜尋。
    for (const b of w.nearBoxes(e.pos.x, e.pos.z, 65, []).slice(0, 8)) {
      if (b.top < e.pos.y + 14 * e.scale) continue;
      const cx = (b.x0 + b.x1) / 2, cz = (b.z0 + b.z1) / 2;
      const p = V3(cx, e.pos.y, cz);
      if (Math.abs(pc.x - cx) > Math.abs(pc.z - cz)) { p.x = pc.x < cx ? b.x1 + r : b.x0 - r; p.z = clamp(e.pos.z, b.z0 - r, b.z1 + r); }
      else { p.z = pc.z < cz ? b.z1 + r : b.z0 - r; p.x = clamp(e.pos.x, b.x0 - r, b.x1 + r); }
      const d = p.distanceTo(e.pos) + this.enemies.filter(o => o !== e && !o.dead && o.coverT > 0 && o.cover && o.cover.distanceTo(p) < 12 * e.scale).length * 35;
      if (d > score || w.collide(p.clone(), 3.4 * e.scale, p.y) || Math.abs(w.support(p.x, p.z, 3.4 * e.scale, p.y) - p.y) > 3) continue;
      if (w.raycast(pc, p.clone().add(V3(0, 10.5 * e.scale, 0)), null) < 0) continue;
      best = p; score = d;
    }
    return best;
  }

  enemyFire(e, dt, dist, pc) {
    const unarmed = e.components?.cannon?.disabled;
    if (unarmed && !(e.hull && e.kind === 'heavy')) { if (e.hull) e.fireCd -= dt; return; }   // 掉了槍：王牌與突擊型還有光劍，重裝還有肩部飛彈
    const K = e.K, T = this.tier;
    e.fireCd -= dt; e.altCd -= dt; e.warn = Math.max(0, e.warn - dt * 2);
    if (e.harborAir?.phase === 'missiles') { this.harborMissiles(e, dt, dist, pc); return; }
    const canSee = e.los && dist < K.range;
    const muz = () => (e.components?.cannon?.muzzle || e.m.muzzle).getWorldPosition(V3());
    if (e.kind === 'grunt') {
      // 機槍連射
      if (!canSee) e.burst = 0;
      if (e.burst > 0) {
        e.burstT -= dt;
        if (e.burstT <= 0) { e.burst--; e.burstT = 0.085; this.bullet(e, muz(), pc, dist); }
      } else if (e.fireCd <= 0 && canSee) {
        if (this.canAttack(e)) { e.burst = this.duel?.burst(e) || 9; e.burstT = 0; e.fireCd = rand(2.2, 3.6) * T.fire; } else e.fireCd = rand(0.3, 0.8);
      }
      // 火箭砲（前兩波不開）
      if (e.altCd <= 0 && canSee && dist < 450) {
        e.altCd = rand(7, 11) * T.fire;
        if (T.alt && this.canAttack(e)) this.shell(e, muz(), pc, 170, 650);
      }
    } else if (e.kind === 'brawler') {
      // 貼身散彈：距離夠近才舉槍（槍口閃光＋舉槍＝預兆，這段 QB 閃避就打不到），遠了不開槍、專心逼近
      const B = W.brawler;
      if (e.charge > 0) {
        e.charge -= dt; e.warn = 1;
        if (this.player.qbT > 0) e.dodged = true;
        if (e.charge <= 0) this.shotgun(e, muz(), pc, dist);
      } else if (e.fireCd <= 0 && canSee && dist < B.range) {
        if (this.canAttack(e)) {
          e.charge = B.charge; e.fireCd = rand(1.7, 2.6) * T.fire; e.dodged = false;
          const f = muz(); this.fx.muzzle(f, _a.subVectors(pc, f), 'mg'); this.audio.alert('lock');
        } else e.fireCd = rand(0.3, 0.8);
      }
    } else if (e.kind === 'ace') {
      // 光束步槍：先蓄 0.45 秒（有警示），這段時間閃避就打不到
      if (e.charge > 0) {
        e.charge -= dt; e.warn = 1;
        if (this.player.qbT > 0) e.dodged = true;
        if (e.charge <= 0) {
          const from = muz(), to = V3().copy(pc);
          const miss = e.dodged || Math.random() < clamp(this.player.speed / 110, 0, 0.5) + (T.aim - 1) * 0.5 + (e.blind ? .4 : 0);
          if (miss) to.add(_a.set(rand(-1, 1), rand(-0.3, 0.3), rand(-1, 1)).normalize().multiplyScalar(rand(10, 18)));
          const ext = V3().subVectors(to, from).normalize().multiplyScalar(miss ? 400 : 0).add(to);
          const tw = this.world.raycast(from, ext, _n);
          const end = tw >= 0 ? V3().lerpVectors(from, ext, tw) : ext;
          const blocked = tw >= 0 || allyInLane(from, to, this.enemies, e, 5, 19);
          e.m.recoil = 0.85;
          this.fx.beam(from, end, 'enemy');
          this.fx.muzzle(from, _a.subVectors(to, from), 'beam');
          this.audio.enemyBeam(from);
          if (!miss && !blocked) {
            this.hurt(520 * (e.follow ? DUEL.beam : 1), from, 'beam', e);
            this.fx.impact(to, _n.subVectors(from, to).normalize(), 'beam');
          }
          else { if (!(e.dodged && this.cq?.dodged(e, 'beam'))) this.note(e.dodged ? 'DODGED' : 'MISS', 'gr'); if (tw >= 0) { this.fx.impact(end, _n, 'building'); this.world.hitBuilding(end, 1.5, _n); } }
          e.dodged = false;
          if (e.shots > 0 && e.stagT <= 0) { e.shots--; e.follow = true; e.charge = DUEL.gap; }   // 最終階段：接著補光束
        }
      } else if (e.fireCd <= 0 && canSee) {
        if (this.canAttack(e)) { e.charge = 0.5; e.fireCd = rand(1.6, 2.4) * T.fire; e.dodged = false; e.follow = false; this.duel?.beams(e); } else e.fireCd = rand(0.3, 0.8);
      }
    } else {
      // 重裝：飛彈齊射（先響鎖定警報）＋砲擊
      if (e.volley > 0) {
        e.volleyT -= dt; e.warn = 1;
        if (e.volleyT <= 0) {
          e.volley--; e.volleyT = 0.12; e.m.recoil = 0.25;
          // 左右肩砲輪流，從砲口打出去
          const p = e.m.bones.torso.localToWorld(V3((e.volley % 2 ? 1 : -1) * 2.75, 6.5, 5.7));
          const v = V3(rand(-6, 6), rand(12, 18), 0).add(_a.set(Math.sin(e.face), 0, Math.cos(e.face)).multiplyScalar(28)); this.fx.muzzle(p, v, 'cannon');
          this.missiles.push({ own: 'enemy', pos: p, vel: v, target: 'player', t: 0, speed: v.length(), vmax: 115, acc: 90, turn: 1.45, dmg: 300, h: this.fx.missile('enemy'), life: 7.5, from: e.pos.clone() });
          this.audio.missileLaunch3d(p);
          if (!e.volley && e.act >= 2) this.duel.open(e, DUEL.open.volley);
        }
      } else if (e.fireCd <= 0 && canSee && dist > 90) {
        if (this.canAttack(e)) { e.volley = this.duel?.volley(e) || 6; e.volleyT = 1.1; e.fireCd = rand(8, 11) * T.fire; this.audio.alert('lock'); } else e.fireCd = rand(0.4, 1);
      }
      if (!unarmed && e.altCd <= 0 && canSee) { e.altCd = rand(3.5, 5.5) * T.fire; if (this.canAttack(e)) this.shell(e, muz(), pc, 210, 800); }
    }
  }
  harborMissiles(e, dt, dist, pc) {
    const air = e.harborAir, relay = air.relay;
    if (air.shiftT > 0) { e.warn = 1; return; }
    if (e.volley > 0) {
      air.warning = Math.max(0, air.warning - dt);
      if (air.warning > 0) e.warn = 1;
      e.volleyT -= dt;
      if (e.volleyT > 0) return;
      e.volley--; e.volleyT = .16; e.m.recoil = .28;
      const side = e.volley % 2 ? 1 : -1;
      const p = e.m.bones.torso.localToWorld(V3(2.4 * side, 5.2, -1));
      const v = V3(Math.sin(e.face), 0, Math.cos(e.face)).multiplyScalar(33);
      v.y = clamp((pc.y - p.y) * .5, -24, 30); v.x += Math.cos(e.face) * side * 13; v.z -= Math.sin(e.face) * side * 13;
      this.missiles.push({ own: 'enemy', harbor: true, pos: p, vel: v, target: 'player', t: 0, speed: v.length(), vmax: 126, acc: 95, turn: 1.8, dmg: 420,
        h: this.fx.missile('enemy'), life: 4.8, from: e.pos.clone() });
      this.audio.missileLaunch3d(p);
      if (!e.volley) {
        if (relay) relay.salvos++;
        air.exposed = 2.2; e.fireCd = 4.1; this.note('夜鷺裝甲露出　趁現在反擊', 'am');
      }
    } else if (e.fireCd <= 0 && !this.missiles.some(m => m.harbor)) {
      if (relay?.state === 'intact' && relay.salvos > 0 && !this.dead) {
        relay.probe -= dt;
        if (relay.probe <= 0) {
          relay.probe = .45;
          const from = e.m.muzzle.getWorldPosition(_b);
          if (from.distanceToSquared(relay.target) < 460 ** 2 && this.world.raycast(from, relay.target, null) < 0) {
            relay.state = 'charging'; relay.left = 5; relay.height = e.pos.y;
            e.qbT = 0; e.boostT = 0; e.warn = 1;
            this.say('夜鷺瞄準中繼台', '集中火力命中夜鷺，打斷蓄力', 3, 'rd');
            this.audio.alert('lock');
            return;
          }
        }
      }
      if (!e.los || dist >= 460) return;
      e.volley = 4; e.volleyT = air.warning = 1.15; e.warn = 1;
      this.note('飛彈鎖定！看到飛彈接近再點 Shift', 'rd'); this.audio.alert('lock');
    }
  }
  finishHarborRelay(e, fire) {
    const air = e.harborAir, relay = air.relay;
    relay.left = 0; e.warn = 0; e.fireCd = 4.5; e.airNavT = e.navT = 0;
    if (fire) {
      const from = e.m.muzzle.getWorldPosition(V3());
      const hit = this.world.raycast(from, relay.target, _n);
      const end = hit < 0 ? relay.target : V3().lerpVectors(from, relay.target, hit);
      this.fx.beam(from, end, 'enemy'); this.audio.enemyBeam(from);
      e.m.recoil = .85;
      if (hit < 0) {
        relay.state = 'disabled';
        this.fx.explosion(end, 1.5); this.audio.explosion(end, 1.5);
        this.say('中繼台斷電', '先擊落夜鷺，再降落走手動旁路', 3, 'rd');
        return;
      }
      this.fx.impact(end, _n, 'building');
    }
    relay.state = 'saved'; relay.progress = 1; air.exposed = 1.8;
    this.say('中繼台保住了', fire ? '掩體擋住了光束' : '蓄力已打斷，繼續攻擊夜鷺', 2.7, 'gr');
    this.audio.ui('confirm');
  }
  // 突擊型散彈：一次 n 發，各自散布、各自判定，單發傷害低；打到幾發算幾發（合成一次受傷）
  shotgun(e, from, pc, dist) {
    const B = W.brawler, pl = this.player, cap = this.hero.capsule(), miss = e.dodged;
    e.dodged = false; e.m.recoil = 0.85;
    this.fx.muzzle(from, _a.subVectors(pc, from), 'mg'); this.audio.cannon(from);
    if (allyInLane(from, pc, this.enemies, e, 5, 19)) return;
    const spread = B.spread * dist * this.tier.aim * (e.blind ? 2 : 1);
    let hits = 0;
    for (let i = 0; i < B.n; i++) {
      const to = V3().copy(pc).addScaledVector(pl.vel, dist / 700 * 0.5);
      to.x += rand(-spread, spread); to.y += rand(-spread * 0.7, spread * 0.7); to.z += rand(-spread, spread);
      if (miss) to.add(_a.set(rand(-1, 1), rand(-0.2, 0.2), rand(-1, 1)).normalize().multiplyScalar(rand(9, 16)));
      const dir = _c.subVectors(to, from).normalize();
      const t = rayCapsule(from, dir, cap, dist + 60);
      const end = V3().copy(from).addScaledVector(dir, dist + 300);
      const tw = this.world.raycast(from, end, _n);
      if (t >= 0 && (tw < 0 || tw * (dist + 300) > t)) {
        hits++;
        const hp = V3().copy(from).addScaledVector(dir, t);
        this.fx.tracer(from, hp); this.fx.impact(hp, _n.copy(dir).negate(), 'armor');
      } else {
        const hp = tw >= 0 ? V3().lerpVectors(from, end, tw) : end;
        this.fx.tracer(from, hp);
        if (tw >= 0 && i < 3) this.fx.impact(hp, _n, _n.y > 0.7 ? 'ground' : 'building');
      }
    }
    if (hits) { this.hurt(B.dmg * hits, from, 'shot', e); this.audio.impact(from, 'armor'); }
    else if (!(miss && this.cq?.dodged(e, 'shot'))) this.note(miss ? 'DODGED' : 'MISS', 'gr');
  }
  // 機槍子彈：瞬間判定，有散布，玩家跑得快就比較打不中
  bullet(e, from, pc, dist) {
    if (allyInLane(from, pc, this.enemies, e, 5, 19)) return;
    e.m.recoil = 0.5;
    const pl = this.player;
    // 子彈瞬間判定，提前量就是失準：玩家再快也只算到 70 m/s，高速飛行不會完全打不中
    const lead = dist / 900 * rand(0.3, 1.1) * Math.min(1, 70 / Math.max(1, pl.vel.length()));
    const to = V3().copy(pc).addScaledVector(pl.vel, lead);
    const spread = 0.022 * dist * this.tier.aim * (e.blind ? 2.2 : 1);
    to.x += rand(-spread, spread); to.y += rand(-spread * 0.7, spread * 0.7); to.z += rand(-spread, spread);
    const dir = _a.subVectors(to, from).normalize();
    const cap = this.hero.capsule();
    const t = rayCapsule(from, dir, cap, dist + 60);
    this.fx.muzzle(from, dir, 'mg');
    this.audio.mg(from);
    const end = V3().copy(from).addScaledVector(dir, dist + 300);
    const tw = this.world.raycast(from, end, _n);
    if (t >= 0 && (tw < 0 || tw * (dist + 300) > t)) {
      const hp = V3().copy(from).addScaledVector(dir, t);
      if (Math.random() < 0.5) this.fx.tracer(from, hp);
      this.hurt(40, from, 'bullet');
      this.fx.impact(hp, _n.copy(dir).negate(), 'armor');
      this.audio.impact(hp, 'armor');
    } else {
      const hp = tw >= 0 ? V3().lerpVectors(from, end, tw) : end;
      if (Math.random() < 0.6) this.fx.tracer(from, hp);
      if (tw >= 0) this.fx.impact(hp, _n, _n.y > 0.7 ? 'ground' : 'building');
      if (Math.random() < 0.35) this.audio.whiz(_b.copy(pc).addScaledVector(dir, 6));
    }
  }
  // 砲彈（直線飛、有提前量，看得到、閃得掉）
  shell(e, from, pc, speed, dmg, lead = true) {
    e.m.recoil = 1.2;
    const pl = this.player, dist = from.distanceTo(pc);
    const to = V3().copy(pc);
    if (lead) to.addScaledVector(pl.vel, dist / speed * rand(0.6, 1.0));
    if (e.blind) to.add(_c.set(rand(-1, 1), 0, rand(-1, 1)).multiplyScalar(dist * .09));
    const v = to.sub(from).normalize().multiplyScalar(speed);
    this.missiles.push({ own: 'enemy', pos: from.clone(), vel: v, target: null, t: 0, speed, vmax: speed, acc: 0, turn: 0, dmg, h: this.fx.missile('enemy'), life: 5, shell: true, from: e.pos.clone() });
    this.fx.muzzle(from, v, 'cannon');
    this.audio.cannon(from);
  }

  // ---------------------------------------------------------------- 飛彈與砲彈
  updateMissiles(dt) {
    const w = this.world, pl = this.player;
    const pc = this.hero.bones.torso.getWorldPosition(V3());
    for (let i = this.missiles.length - 1; i >= 0; i--) {
      const M = this.missiles[i];
      M.t += dt;
      const prev = _a.copy(M.pos);
      // 玩家快速閃避：附近追蹤中的敵方飛彈失去鎖定
      if (M.own === 'enemy' && M.turn > 0 && pl.qbT > 0 && M.pos.distanceTo(pc) < 240) {
        M.turn = 0;
        if (M.pos.distanceTo(pc) < CQ.dodge.missile && this.cq?.dodged(null, 'missile')) this.evadeNote = this.stats.time;
        if (!this.evadeNote || this.stats.time - this.evadeNote > 0.5) { this.note('MISSILE EVADED', 'gr'); this.evadeNote = this.stats.time; }
      }
      let tp = null;
      if (M.target === 'player') tp = pc;
      else if (M.target && !M.target.gone) tp = M.target.chest(_b);
      else if (M.aim) tp = M.aim;
      // 追蹤彈對高速巡航的玩家會補油門，直線逃不掉，要轉彎或閃避
      const vmax = M.target === 'player' && pl.flying ? Math.max(M.vmax, Math.min(152, pl.speed * 1.14)) : M.vmax;
      M.speed = Math.min(vmax, M.speed + M.acc * dt);
      const dir = _c.copy(M.vel).normalize();
      if (tp && M.t > (M.guideDelay ?? .28) && M.turn > 0) {
        const want = _d.subVectors(tp, M.pos).normalize();
        const ang = dir.angleTo(want), mx = M.turn * dt;
        if (ang > 1e-4) { const ax = _n.crossVectors(dir, want).normalize(); dir.applyAxisAngle(ax, Math.min(ang, mx)); }
        // 閃過了（已經擦身而過）就不再轉
        if (ang > 1.6 && M.own === 'enemy') M.turn = 0;
      } else if (M.t <= 0.28 && M.own === 'player') M.vel.y -= 0;
      M.vel.copy(dir).multiplyScalar(M.speed);
      if (M.shell) M.vel.y -= 4 * dt;
      M.pos.addScaledVector(M.vel, dt);
      if (M.h) { M.h.pos.copy(M.pos); M.h.dir.copy(dir); }
      // 命中判定
      let hit = null, hitE = null;
      const tw = w.raycast(prev, M.pos, _n);
      if (tw >= 0) hit = V3().lerpVectors(prev, M.pos, tw);
      if (M.own === 'player') {
        // 高速飛彈檢查整段飛行路徑，只命中掩體前方最近的敵人。
        const length = prev.distanceTo(M.pos);
        let closest = tw < 0 ? length + 1e-6 : tw * length;
        for (const e of this.enemies) {
          if (e.dead || e.gone) continue;
          const delta = e.chest(_b).sub(prev), radius = e.vehicle ? e.K.hitR : 7 * e.scale;
          const along = delta.dot(dir);
          if (along < -radius || along > closest + radius) continue;
          const reach = radius * radius - (delta.lengthSq() - along * along);
          if (reach < 0) continue;
          const entry = Math.max(0, along - Math.sqrt(reach));
          if (entry < closest) { closest = entry; hitE = e; }
        }
        if (hitE) hit = V3().copy(prev).addScaledVector(dir, closest);
      } else if (!this.dead) {
        const cap = this.hero.capsule();
        // 相對速度高時一格會掠過機體，沿這一格的路徑分段查；命中範圍不變
        const n = Math.max(1, Math.ceil(_d.copy(M.vel).sub(pl.vel).length() * dt / 5));
        for (let k = 1; k <= n && !hit; k++) {
          const back = (1 - k / n) * dt, dx = M.pos.x - M.vel.x * back - cap.x + pl.vel.x * back, dz = M.pos.z - M.vel.z * back - cap.z + pl.vel.z * back, y = M.pos.y - (M.vel.y - pl.vel.y) * back;
          if (Math.hypot(dx, dz) < cap.r + 2 && y > cap.y0 - 2 && y < cap.y1 + 2) hit = M.pos.clone();
        }
        // 擦身而過：音效
        if (!M.whiz && M.pos.distanceTo(pc) < 25) { M.whiz = true; this.audio.whiz(M.pos); }
      }
      if (!hit && M.t > M.life) hit = M.pos.clone();
      if (hit) {
        this.fx.missileEnd(M.h);
        this.fx.explosion(hit, M.shell ? 1.4 : 1.1);
        this.audio.explosion(hit, M.shell ? 1.5 : 1);
        w.blast(hit, M.shell ? 9 : 8, M.own === 'player' ? 1 : M.shell ? 1 : 0.6);   // 爆炸波及建築
        if (M.own === 'player') {
          if (hitE) {
            this.damageEnemy(hitE, M.dmg * this.power, this.weapons.msl.stag, hit, M.vel.clone().normalize());
            // 飛彈炸在準心壓著的部位；沒特別瞄就炸腿
            if (!hitE.vehicle) this.wreck?.hit(hitE, this.wreck.focus?.e === hitE ? this.wreck.focus.key : 'legs', M.dmg * this.power * PARTS.missile);
          }
          const splash = _d.copy(hit);
          if (tw >= 0 && !hitE) splash.addScaledVector(dir, -.15);
          for (const e of this.enemies) {
            if (e === hitE || e.dead || e.gone || e.chest(_b).distanceToSquared(hit) >= 14 ** 2) continue;
            if (w.raycast(splash, _b, null) < 0) this.damageEnemy(e, M.dmg * .4, 10, hit, M.vel.clone().normalize());
          }
        } else {
          const d = hit.distanceTo(pc);
          if (d < 14) this.hurt(M.dmg * (1 - d / 22), M.from || hit, M.shell ? 'shell' : 'missile');
          const ds = clamp(1 - d / 120, 0, 1);
          if (ds > 0 && d >= 14) this.cockpit.kick('hit', ds * 0.4, 0);
        }
        this.missiles.splice(i, 1);
      }
    }
  }

  // 警報：敵機飛彈飛過來、重裝機在鎖你、王牌在蓄光束
  updateAlerts(dt) {
    const pc = this.player.pos;
    let inc = 0, lock = 0;
    for (const M of this.missiles) {
      if (M.own !== 'enemy' || M.shell) continue;
      const d = M.pos.distanceTo(pc);
      if (d < 600 && M.turn > 0) { inc++; lock = Math.max(lock, 1); }
    }
    for (const e of this.enemies) if (!e.dead && e.warn > 0) lock = Math.max(lock, e.kind === 'heavy' ? 0.6 : 0.4);
    if (inc > this.incoming) this.audio.alert('missile');
    this.incoming = inc;
    this.lockAlert = damp(this.lockAlert, lock, 12, dt);
    this.audio.setLockAlert(lock);
  }

  // ---------------------------------------------------------------- 碎片
  updateDebris(dt) {
    const w = this.world;
    for (let i = this.debris.length - 1; i >= 0; i--) {
      const d = this.debris[i], m = d.mesh;
      d.t += dt;
      if (d.t < 7) {
        d.vel.y -= 30 * dt;
        m.position.addScaledVector(d.vel, dt);
        _q.setFromAxisAngle(d.ax, d.av * dt);
        m.quaternion.premultiply(_q);
        const g = w.height(m.position.x, m.position.z) + 0.6;
        if (m.position.y < g) {
          m.position.y = g;
          if (d.vel.y < -6) { this.audio.debris(m.position); if (Math.random() < 0.5) this.fx.dust(m.position, 0.5); }
          d.vel.y *= -0.28; d.vel.x *= 0.55; d.vel.z *= 0.55; d.av *= 0.5;
        }
        if (d.burn && Math.random() < dt * 8) this.fx.trail(m.position);
      } else {
        m.position.y -= dt * 0.8;
        if (d.t > 11) { m.removeFromParent(); this.debris.splice(i, 1); }
      }
    }
  }

  // 雷達資料
  radar() {
    const out = [];
    if (this.companion) out.push({ x: this.companion.pos.x, z: this.companion.pos.z, kind: 'ally' });
    if (this.secondaryCompanion) out.push({ x: this.secondaryCompanion.pos.x, z: this.secondaryCompanion.pos.z, kind: 'ally' });
    this.enc?.front?.radar(out);
    for (const e of this.enemies) if (!e.gone) out.push({ x: e.pos.x, z: e.pos.z, kind: e.dead ? 'wreck' : e.kind, locked: e === this.lockTarget || e === this.soft });
    for (const M of this.missiles) if (M.own === 'enemy') out.push({ x: M.pos.x, z: M.pos.z, kind: 'missile' });
    return out;
  }

  // 清場（重新開始用）
  dispose() {
    this.stopShield(); this.duel?.dispose();
    this.companion?.dispose();
    this.companion = null;
    this.secondaryCompanion?.dispose();
    this.secondaryCompanion = null;
    if (this.enc) this.enc.dispose();
    for (const e of this.enemies) e.m.root.removeFromParent();
    for (const d of this.debris) d.mesh.removeFromParent();
    for (const M of this.missiles) this.fx.missileEnd(M.h);
    this.vehicles.dispose();
    this.enemies = []; this.debris = []; this.missiles = [];
  }
}
