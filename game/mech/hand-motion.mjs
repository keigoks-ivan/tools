// One shared open-hand target per hand. Mesh clones keep their own influence,
// while the palm, weapon and unselected fingers retain their original vertices.
import { BufferAttribute } from 'three';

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
  const hinge = handTarget(geometry);
  let start = 0;
  for (const part of parts) {
    const end = start + part.attributes.position.count;
    if (part.userData.phalanx) {
      part.computeBoundingBox();
      const box = part.boundingBox, x = (box.min.x + box.max.x) * .5, z = (box.min.z + box.max.z) * .5;
      const thumb = Math.abs(x) > .41;
      if (!right || (!thumb && x > .20)) {
        if (z > .38 && !thumb) hinge(start, end, -1.36, .35, .46);
        hinge(start, end, thumb ? -.66 : -1.02, thumb ? .33 : .12, thumb ? .38 : .51 + .16 * x);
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
    const first = right ? 5299 : 1835, count = right ? 1 : 4;
    for (let digit = 0; digit < count; digit++) {
      const a = first + digit * 432;
      hinge(a+288, a+432, right ? -.20 : 9.35, right ? 2.48 : -.16, right ? -.52 : -.58);
      hinge(a+144, a+432, right ? -.02 : 9.45, right ? 2.40 : .025, right ? -.50 : -.57);
      hinge(a, a+432, right ? .01 : 9.69, right ? 2.18 : .055, right ? -.14 : -.18);
    }
    if (!right) {
      hinge(847,903,9.73,-.18,-.35);
      hinge(791,903,9.93,0,-.36);
      // Palm, thumb, back plate and fingers share the small wrist roll.
      for (const [a,b] of [[627,903],[1823,3563]]) hinge(a,b,10.2056,.047,.21);
    }
  }
  mesh.updateMorphTargets();
}
