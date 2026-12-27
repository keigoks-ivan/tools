// 連殺升溫：接連擊破、處決、打壞部位、抓準時機閃避或格擋都會升溫，最多四級；停手太久一級一級冷卻
//   每級：射速、威力、覺醒槽累積都提高；升溫後擊破敵機會回一點耐久，鼓勵往前打
export const HEAT = { max: 4, hold: 9, drain: 3.5, rof: .07, power: .06, od: .15, repair: .006,
  gain: { kill: 1, heavy: 1.5, ace: 2, vehicle: .34, exec: .5, part: .5, dodge: .5, guard: .5, phase: 1 } };

export class Heat {
  constructor(C) { this.C = C; this.value = 0; this.left = 0; this.span = HEAT.hold; this.best = 0; }
  get level() { return Math.min(HEAT.max, Math.floor(this.value + 1e-6)); }
  get rof() { return 1 - HEAT.rof * this.level; }
  get power() { return 1 + HEAT.power * this.level; }
  get odGain() { return 1 + HEAT.od * this.level; }

  add(kind) {
    const C = this.C, was = this.level;
    this.value = Math.min(HEAT.max, this.value + (HEAT.gain[kind] || 0));
    this.left = this.span = HEAT.hold;
    const now = this.level;
    this.best = Math.max(this.best, now);
    if (now <= was) return;
    C.audio.lockMulti(2 + now);
    if (now === HEAT.max) C.cq?.callout('火力全開', '射速・威力最大', 'am');
    else C.note(`火力升溫 Lv.${now}`, 'am');
  }
  // 擊破一台：回傳這次回復的耐久
  kill(e) {
    const pl = this.C.player, add = Math.min(pl.apMax - pl.ap, pl.apMax * HEAT.repair * this.level * (e.vehicle ? .34 : 1)) || 0;
    if (add > 0) pl.ap += add;
    this.add(e.vehicle ? 'vehicle' : e.kind === 'ace' || e.kind === 'heavy' ? e.kind : 'kill');
    return add;
  }
  update(dt) {
    if (this.value <= 0 || (this.left -= dt) > 0) return;
    this.value = Math.max(0, Math.ceil(this.value - 1e-6) - 1);
    this.left = this.span = HEAT.drain;
  }
}
