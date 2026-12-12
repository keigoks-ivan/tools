// Shared geometry, independent pose weights on each mech. The right hand
// keeps its single trigger target. Extra layers only affect the free hand.
import { BufferAttribute, Float16BufferAttribute } from 'three';

// [0] opens the whole hand. [1] lets the thumb release first and settle last.
// [2] fans the finger timing from index to little finger (reversed on closing).
// Store only the local finger deltas, before the campaign model's wrist roll.
const curl = [1, .32, -.47, -1];
function freeDigits(g) {
  const attributes = [g.morphAttributes.position, g.morphAttributes.normal];
  for (const a of attributes) {
    const size = a[0].count * 3;
    a.push(new Float16BufferAttribute(size, 3), new Float16BufferAttribute(size, 3));
  }
  return (start, end, digit) => {
    const thumb = digit < 0, weight = thumb ? 1 : curl[digit];
    for (const a of attributes) {
      const src = a[0], dst = a[thumb ? 1 : 2];
      for (let i = start; i < end; i++) dst.setXYZ(i, 0, src.getY(i) * weight, src.getZ(i) * weight);
    }
  };
}

export function poseFreeHand(weights, target, dt, signal = 0) {
  const change = target - weights[0];
  const open = weights[0] += change * (1 - Math.exp(-10 * dt));
  if (weights.length < 3) return;
  // Strongest separation mid-stroke. Limit the signed offsets at both ends
  // so even a sudden switch from signalling to a fist cannot overextend.
  const arc = open * (1 - open), speed = Math.abs(change);
  const thumb = .52 * arc + .31 * speed;
  const fingers = .33 * arc + .24 * speed + .08 * signal;
  weights[1] = Math.min(1 - open, weights[1] + (thumb - weights[1]) * (1 - Math.exp(-26 * dt)));
  weights[2] = Math.min(1 - open, open * .8, weights[2] + (fingers - weights[2]) * (1 - Math.exp(-15 * dt)));
}

function handTarget(geometry) {
  const p = geometry.attributes.position, n = geometry.attributes.normal;
  const dp = new Float32Array(p.count * 3), dn = new Float32Array(n.count * 3);
  geometry.morphTargetsRelative = true;
  geometry.morphAttributes.position = [new BufferAttribute(dp, 3)];
  geometry.morphAttributes.normal = [new BufferAttribute(dn, 3)];
  // Apply from fingertip back towards the wrist, so the child travels with its parent.
  return function hinge(start, end, y, z, radians) {
    const sin = Math.sin(radians), cos = Math.cos(radians) - 1;
    for (let i = start; i < end; i++) {
      const k = i * 3 + 1, py = p.getY(i) + dp[k] - y, pz = p.getZ(i) + dp[k+1] - z;
      const ny = n.getY(i) + dn[k], nz = n.getZ(i) + dn[k+1];
      dp[k] += py * cos - pz * sin; dp[k+1] += py * sin + pz * cos;
      dn[k] += ny * cos - nz * sin; dn[k+1] += ny * sin + nz * cos;
    }
  };
}

// The procedural builder tags phalanges before batching all pieces on the wrist.
export function buildGripTarget(geometry, parts, right) {
  const hinge = handTarget(geometry), pose = !right && freeDigits(geometry);
  let start = 0;
  for (const part of parts) {
    const end = start + part.attributes.position.count;
    if (part.userData.phalanx) {
      part.computeBoundingBox();
      const box = part.boundingBox, x = (box.min.x + box.max.x) * .5, z = (box.min.z + box.max.z) * .5;
      // On the plated hand the thumb tip curls over the index column.
      const thumb = Math.abs(x) > .41 || (!right && (box.min.y + box.max.y) * .5 > -.96);
      if (!right || (!thumb && x > .20)) {
        if (z > .38 && !thumb) hinge(start, end, -1.36, .35, .46);
        hinge(start, end, thumb ? -.66 : -1.02, thumb ? .33 : .12, thumb ? .38 : .51 + .16 * x);
        if (pose) pose(start, end, thumb ? -1 : Math.round(1.5 + x / .23));
      }
    }
    start = end;
  }
}

// These spans belong to the quantized Blender v11 campaign mesh. Each digit is
// three 144-vertex shaft/collar pairs from duel/art/arms.py. The rifle uses
// elbow-local coordinates, while the left forearm uses model coordinates.
export function buildCangyanGrip(mesh, right) {
  const g = mesh.geometry;
  if (!g.morphAttributes.position) {
    const rotate = handTarget(g), size = mesh.scale.y;
    const hinge = (a,b,y,z,angle) => rotate(a,b,y/size,z/size,angle);
    const pose = !right && freeDigits(g);
    const first = right ? 5299 : 1835, count = right ? 1 : 4;
    for (let digit = 0; digit < count; digit++) {
      const a = first + digit * 432;
      hinge(a+288, a+432, right ? -.20 : 9.35, right ? 2.48 : -.16, right ? -.52 : -.58);
      hinge(a+144, a+432, right ? -.02 : 9.45, right ? 2.40 : .025, right ? -.50 : -.57);
      hinge(a, a+432, right ? .01 : 9.69, right ? 2.18 : .055, right ? -.14 : -.18);
      if (pose) pose(a, a+432, digit);
    }
    if (!right) {
      hinge(847,903,9.73,-.18,-.35);
      hinge(791,903,9.93,0,-.36);
      pose(791,903,-1);
      // M07 batches the left hand onto the elbow. [3] swings the palm about
      // its socket on Z without rotating the cuff. A signed tangent gives
      // ±.20 radians in one layer, with the finger curl centred at half-open.
      const p = g.attributes.position, n = g.attributes.normal;
      const dp = new Float16BufferAttribute(p.count * 3, 3), dn = new Float16BufferAttribute(n.count * 3, 3);
      const tilt = Math.tan(.20), open = g.morphAttributes.position[0];
      for (const [a,b] of [[627,903],[1823,3563]]) {
        hinge(a,b,10.2056,.047,.21);
        for (let i = a; i < b; i++) {
          const x = p.getX(i) + 3.9248 / size, y = p.getY(i) + .5 * open.getY(i) - 10.094 / size;
          dp.setXYZ(i, -y * tilt, x * tilt, 0);
          dn.setXYZ(i, -n.getY(i) * tilt, n.getX(i) * tilt, 0);
        }
      }
      g.morphAttributes.position.push(dp);
      g.morphAttributes.normal.push(dn);
    }
  }
  mesh.updateMorphTargets();
}
