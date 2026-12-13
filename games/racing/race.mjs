import { VEHICLES } from './vehicles.mjs?v=city-drive-17';
import { resetDriving } from './physics.mjs?v=city-drive-17';

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const wrapGap = (d, length) => d - length * Math.round(d / length);
const pace = { easy: .70, normal: .87, hard: 1.03 };
const field = ['bmwM4', 'nissanZ', 'lamborghiniRevuelto', 'ferrari296Speciale', 'mclaren750s'];
const colors = ['#1468dc', '#ffbe24', '#25ba87', '#ed3022'];

export function gridSlot(track, index) {
  return { distance: -4 - 5.6 * index, offset: (index % 2 ? 1 : -1) * track.width * .215 };
}

// A backward pass gives each corner its braking zone, even across the lap seam.
function speedProfile(track, grip) {
  const { samples, spacing } = track;
  const speeds = samples.map(({ curvature }, i) => {
    const next = samples[(i + 3) % samples.length], prev = samples[(i + samples.length - 3) % samples.length];
    const bend = Math.abs((prev.curvature + curvature * 2 + next.curvature) / 4);
    return Math.min(68, Math.sqrt(10.5 * grip / Math.max(.001, bend)));
  });
  for (let i = speeds.length * 2 - 1; i >= 0; i--) {
    const n = i % speeds.length;
    speeds[n] = Math.min(speeds[n], Math.sqrt(speeds[(n + 1) % speeds.length] ** 2 + 2 * 8.2 * grip * spacing));
  }
  return speeds;
}

function place(driver, track, p) {
  driver.x = p.x + p.nx * driver.offset; driver.y = p.y;
  driver.z = p.z + p.nz * driver.offset; driver.s = p.s;
  driver.roadHeading = p.heading; driver.heading = p.heading + Math.atan2(driver.sideSpeed || 0, Math.max(6, driver.speed));
  driver.roadSlope = (track.sample(p.s + 2).y - track.sample(p.s - 2).y) / 4;
}

export function createRace(track, state, vehicle, difficulty, laps = 1, grip = 1) {
  const rivals = field.filter(id => id !== vehicle.id).slice(0, 4).map((id, i) => {
    const driver = { ...gridSlot(track, i), id, color: colors[i], speed: 0, sideSpeed: 0, brake: 0,
      reaction: [.38, .27, .23, .34][i], skill: [.91, .95, 1, .98][i], lane: i % 2 ? 1 : -1, finish: null };
    place(driver, track, track.sample(driver.distance));
    return driver;
  });
  const slot = gridSlot(track, rivals.length);
  resetDriving(state, track); state.rpm = vehicle.idle; state.offset = slot.offset;
  place(state, track, track.sample(slot.distance));
  state._lastS = state.s; state._lastX = state.x; state._lastZ = state.z;
  return { track, laps, grip, rivals, time: 0, countdown: 3, level: pace[difficulty] ?? pace.normal,
    speeds: speedProfile(track, grip), target: laps * track.length,
    player: { id: vehicle.id, ...slot, speed: 0, finish: null } };
}

export function standings(race) {
  return [...race.rivals, race.player].sort((a, b) => {
    if (a.finish !== null || b.finish !== null) return (a.finish ?? Infinity) - (b.finish ?? Infinity);
    return b.distance - a.distance;
  });
}

function driveRival(race, car, dt) {
  if (race.time < car.reaction) return;
  const { track, player, level, grip, rivals } = race;
  const p = track.sample(car.distance), radius = track.width * .5 - 1.28;
  const limit = race.speeds[Math.floor(p.s / track.spacing)] * car.skill * level;
  let target = Math.min(limit, 61 * level);
  // Approach wide, turn in and unwind on exit. Keep staggered lanes at launch.
  const apex = track.sample(p.s + 6), entry = track.sample(p.s + 42);
  const line = clamp(apex.curvature * 95 - entry.curvature * 65, -.85, .85);
  let aim = car.distance < 20 ? car.lane * track.width * .215 : line * radius + car.lane * .32;
  let blocker = null, gap = Infinity;
  for (const other of [player, ...rivals]) {
    if (car === other || other.finish !== null) continue;
    const d = wrapGap(other.distance - car.distance, track.length);
    if (d > 0 && d < gap && Math.abs(other.offset - car.offset) < 2.42) {
      blocker = other; gap = d;
    }
  }
  if (blocker && gap < 12 + car.speed * .85) {
    // Take the free side and retain that line until clear of the slower car.
    const direction = blocker.offset > .05 ? -1 : blocker.offset < -.05 ? 1 : car.lane;
    aim = blocker.offset + direction * 2.85;
    target = Math.min(target, Math.max(0, blocker.speed + (gap - 6) * 1.15));
  }
  for (const other of [player, ...rivals]) {
    if (car === other || other.finish !== null) continue;
    const d = wrapGap(other.distance - car.distance, track.length);
    if (Math.abs(d) < 7.2 && Math.abs(car.offset - other.offset) >= 2.25) {
      aim = car.offset > other.offset ? Math.max(aim, other.offset + 2.55) : Math.min(aim, other.offset - 2.55);
    }
  }
  const accel = (5.65 - car.speed * .058) * car.skill * level * grip;
  car.longitudinalAccel = clamp((target - car.speed) * 4, -10 * grip, accel);
  car.brake = clamp(-car.longitudinalAccel / 6, 0, 1);
  car.speed = Math.max(0, car.speed + car.longitudinalAccel * dt);
  const sideLimit = Math.min((blocker ? 1.2 : 0) + car.speed * .24, 3.6);
  const desired = clamp((clamp(aim, -radius, radius) - car.offset) * 2, -sideLimit, sideLimit);
  car.sideSpeed += clamp(desired - car.sideSpeed, -6 * dt, 6 * dt);
  car.offset = clamp(car.offset + car.sideSpeed * dt, -radius, radius);
  car.steeringAngle = p.curvature * VEHICLES[car.id].dimensions.wheelbase + car.sideSpeed * .035;
  car.lateralAccel = car.speed * car.speed * p.curvature;
  car.distance += car.speed * dt;
}

function separate(race, state, a, b) {
  const d = wrapGap(b.distance - a.distance, race.track.length);
  if (Math.abs(d) > 5.2 || a.finish !== null || b.finish !== null) return;
  const sizeA = VEHICLES[a.id].dimensions, sizeB = VEHICLES[b.id].dimensions || { width: 1.94, length: 4.53 };
  const dx = b.offset - a.offset;
  const width = (sizeA.width + sizeB.width) / 2 + .08, length = (sizeA.length + sizeB.length) / 2 + .08;
  if (Math.abs(dx) >= width || Math.abs(d) >= length) return;
  const playerContact = b === race.player;
  if (Math.abs(dx) / width > Math.abs(d) / length) {
    const limit = race.track.width / 2 - 1.12;
    a.offset = clamp(b.offset - Math.sign(dx) * width, -limit, limit);
    a.sideSpeed = 0;
    if (!playerContact) b.offset = clamp(a.offset + Math.sign(dx) * width, -limit, limit);
  } else {
    const behind = d > 0 ? a : b, ahead = d > 0 ? b : a;
    if (behind === race.player) {
      const factor = clamp((ahead.speed * .92) / Math.max(.1, state.speed), 0, 1);
      state.vx *= factor; state.vz *= factor;
      state.speed *= factor; behind.speed = state.speed;
      ahead.distance += length - Math.abs(d);
    } else {
      behind.distance -= length - Math.abs(d);
      behind.speed = Math.min(behind.speed, Math.max(0, ahead.speed * .96));
      behind.brake = 1;
    }
  }
  if (playerContact) race.contact = .42;
}

// The player's validated lap counter prevents a reverse crossing from winning.
// The grid begins before the timing line, so its first crossing is lap zero.
export function stepRace(race, state, dt) {
  const { track, player, rivals } = race;
  if (player.finish !== null) return;
  if (race.countdown > 0) {
    race.countdown = Math.max(0, race.countdown - dt);
    return;
  }
  race.time += dt; race.contact = Math.max(0, (race.contact || 0) - dt);
  const delta = wrapGap(state.s - player.distance, track.length);
  player.distance += delta; player.offset = state.offset;
  player.speed = state.vx * Math.sin(state.roadHeading) + state.vz * Math.cos(state.roadHeading);
  for (const car of rivals) if (car.distance < race.target + 65) driveRival(race, car, dt);
  for (let i = 0; i < rivals.length; i++) {
    const car = rivals[i];
    for (let j = i + 1; j < rivals.length; j++) separate(race, state, car, rivals[j]);
    separate(race, state, car, player);
    if (car.distance >= race.target && car.finish === null) car.finish = race.time;
    place(car, track, track.sample(car.distance));
  }
  if (state.lap > race.laps) {
    player.finish = race.time; player.distance = race.target;
  }
}
