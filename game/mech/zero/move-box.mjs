// 會動的碰撞盒（車、攻擊機）：每一格搬一次。同一個盒子換位置、換格子，不會越積越多。box 給 null＝收掉
const cells = (solid, b, fn) => { const c = solid.cell; for (let gx = Math.floor(b.x0 / c); gx <= Math.floor(b.x1 / c); gx++) for (let gz = Math.floor(b.z0 / c); gz <= Math.floor(b.z1 / c); gz++) fn(gx * 73856 + gz); };
export function moveBox(solid, old, box) {
  if (!old) return box ? solid.add(box) : null;
  cells(solid, old, (k) => { const l = solid.grid.get(k), i = l ? l.indexOf(old) : -1; if (i >= 0) l.splice(i, 1); });
  if (!box) { old.dead = true; return null; }
  Object.assign(old, { dead: false }, box);
  cells(solid, old, (k) => { let l = solid.grid.get(k); if (!l) solid.grid.set(k, l = []); l.push(old); });
  return old;
}
