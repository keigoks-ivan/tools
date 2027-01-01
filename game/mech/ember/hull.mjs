// 會動的碰撞盒：車、攻擊機。每一格搬一次，舊的從格子裡拿掉，不會越積越多
export function moveBox(solid, old, box) {
  if (old) {
    const c = solid.cell; old.dead = true;
    for (let gx = Math.floor(old.x0 / c); gx <= Math.floor(old.x1 / c); gx++) for (let gz = Math.floor(old.z0 / c); gz <= Math.floor(old.z1 / c); gz++) { const l = solid.grid.get(gx * 73856 + gz), i = l ? l.indexOf(old) : -1; if (i >= 0) l.splice(i, 1); }
    const i = solid.list.lastIndexOf(old); if (i >= 0 && i === solid.list.length - 1) solid.list.pop();
  }
  return box ? solid.add(box) : null;
}
