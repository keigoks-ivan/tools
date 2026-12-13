// One small canvas at the HUD refresh rate. Map coordinates are camera-relative, just like movement.
export function createFieldMap(canvas, layout) {
  const ctx = canvas?.getContext('2d');
  if (!ctx) return null;
  canvas.hidden = false;
  const unit = 4.6;
  const scale = unit / layout.pxPerMetre;
  const circle = (x, y, r) => {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
  };
  function marker(x, y, color, r) {
    const edge = Math.max(1, Math.hypot(x, y) / 53);
    ctx.save();
    ctx.translate(x / edge, y / edge);
    ctx.rotate(Math.PI / 4);
    ctx.fillStyle = color;
    ctx.fillRect(-r, -r, r * 2, r * 2);
    ctx.strokeStyle = '#110e23';
    ctx.strokeRect(-r, -r, r * 2, r * 2);
    ctx.restore();
  }
  return function draw(march, view, yaw) {
    const h = march.arena.hero;
    const hx = (h.x - 640) * scale, hy = (h.y - 500) * scale;
    ctx.setTransform(2, 0, 0, 2, 128, 128);
    ctx.clearRect(-64, -64, 128, 128);
    ctx.save();
    circle(0, 0, 60);
    ctx.clip();
    ctx.rotate(yaw - Math.PI);
    ctx.fillStyle = '#71628177';
    ctx.strokeStyle = '#ecd5a8a6';
    const area = march.segment;
    if (area.shape === 'rect') {
      ctx.beginPath();
      ctx.rect(area.minX * unit - hx, area.minZ * unit - hy, (area.maxX - area.minX) * unit, (area.maxZ - area.minZ) * unit);
    } else circle(area.cx * unit - hx, area.cz * unit - hy, area.r * unit);
    ctx.fill(); ctx.stroke();
    if (view.segment === 1) {
      const p = layout.fountain;
      circle(p.x * unit - hx, p.z * unit - hy, p.r * unit);
      ctx.fillStyle = '#131025'; ctx.fill(); ctx.stroke();
      for (const spot of view.beacons || view.lanterns) {
        if (!spot.broken && !spot.lit) marker((spot.x - h.x) * scale, (spot.y - h.y) * scale, '#ffe591', 3.5);
      }
    }
    const goal = view.siegeGate || view.lamp;
    if (view.segment === 2 && !goal.broken && !goal.secured) marker((goal.x - h.x) * scale, (goal.y - h.y) * scale, '#ffe591', 4);
    const gate = view.gates[view.segment];
    if (gate?.open || (view.segment === 0 && march.advance)) marker(-hx, gate.z * unit - hy, '#ffec89', 4);
    for (const e of march.arena.enemies) {
      if (e.prop || e.action === 'dead') continue;
      const x = (e.x - h.x) * scale, y = (e.y - h.y) * scale;
      if (e.role === 'boss' || e.role === 'officer' || e.captain) {
        marker(x, y, '#ff7849', 4.2);
      } else {
        circle(x, y, 2.45);
        ctx.fillStyle = e.action === 'telegraph' ? '#ffd59c' : '#ff606b';
        ctx.strokeStyle = '#360e1d'; ctx.fill(); ctx.stroke();
      }
    }
    ctx.restore();
    ctx.beginPath();
    ctx.moveTo(0, -7); ctx.lineTo(5, 5); ctx.lineTo(0, 3); ctx.lineTo(-5, 5); ctx.closePath();
    ctx.fillStyle = '#f7fffe'; ctx.strokeStyle = '#1b0d36'; ctx.fill(); ctx.stroke();
  };
}
