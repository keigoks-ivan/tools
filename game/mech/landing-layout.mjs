import { BASE_OPS } from './base-layout.mjs';

export const LANDING = {
  departure: -441, berth: -346, offset: -33, deck: 4.8, ramp: 27, travel: 7.8,
  seawall: -43, northGap: -61, southGap: 63, yard: 255,
};

export const LANDING_ROUTE = {
  extras: { 4: 'swarm*48', 7: 'whale' }, cp: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10], arena: 175, fin: 65, par: 1200, over: 2,
  pts: [[LANDING.departure + LANDING.offset, 0], [-187, 0], [54, 0], [LANDING.yard, 0], ...BASE_OPS.map(op=>op.point)],
  secs: [
    { at: 1, amb: 'heavy@out grunt@side tank@out' },
    { at: 2, amb: 'brawler@side grunt@side tank@out' },
    { at: 3, amb: 'heavy@out grunt@side tank@out' },
    ...BASE_OPS.map((op,i)=>({at:i+4,amb:op.waves[0],amb2:op.waves[1],amb3:op.waves.slice(2).join(' ')})),
  ],
};

export const BASE_LEVEL = 7.1;
const ease = t => { t = Math.min(1, Math.max(0, t)); return t * t * (3 - 2 * t); };

export function landingShore(z) {
  return -320 + 5 * Math.sin(z * .012) + 3.3 * Math.sin(z * .031);
}

export function landingGround(x, z) {
  const shore = x - landingShore(z);
  if (shore < 0) return Math.max(-28, shore * .15);
  // 基地的地坪整平成同一個高度，樓房與路面才接得上
  const flat = ease((x + 74) / 46) * ease((z - 178) / 34), h = (1 - Math.exp(-shore / 83)) * 7.1;
  return h + (BASE_LEVEL - h) * flat;
}

// 和地形材質、海水共用同一條岸線。
export const SHORE_GLSL = '(-320.0 + 5.0*sin(Z*.012) + 3.3*sin(Z*.031))';
