import { toWorld } from './march.js?v=20261213a';

export function createSquad(T, scene, units, makeActor) {
  const allies = units.map(() => {
    const actor = makeActor();
    actor.root.scale.setScalar(.91);
    const marker = document.createElement('canvas');
    marker.width = 128; marker.height = 54;
    const ctx = marker.getContext('2d');
    const texture = new T.CanvasTexture(marker);
    texture.colorSpace = T.SRGBColorSpace;
    const flag = new T.Sprite(new T.SpriteMaterial({ map: texture, transparent: true, depthWrite: false, toneMapped: false }));
    flag.position.y = 2.35;
    flag.scale.set(.72, .30, 1);
    actor.root.add(flag);
    actor.marker = flag;
    scene.add(actor.root);
    actor.refresh = unit => {
      ctx.clearRect(0, 0, 128, 54);
      ctx.strokeStyle = '#092345'; ctx.lineWidth = 6;
      ctx.beginPath(); ctx.moveTo(41, 19); ctx.lineTo(64, 40); ctx.lineTo(87, 19); ctx.lineTo(64, 26); ctx.closePath();
      ctx.fillStyle = '#5bf6ff'; ctx.stroke(); ctx.fill();
      ctx.fillStyle = '#0a1b38'; ctx.fillRect(8, 0, 112, 13);
      ctx.fillStyle = '#64fff4'; ctx.fillRect(11, 3, 106 * unit.hp / unit.maxHp, 7);
      texture.needsUpdate = true;
      actor.hp = unit.hp;
    };
    return actor;
  });
  function sync(roster, dt) {
    roster.forEach((unit, i) => {
      const actor = allies[i];
      const p = toWorld(unit.x, unit.y);
      actor.root.position.set(p.x, 0, p.z);
      actor.root.rotation.y = Math.PI / 2 - unit.facing;
      actor.root.visible = unit.hp > 0;
      if (!actor.root.visible) return;
      if (unit.hp !== actor.hp) actor.refresh(unit);
      if (unit.action === 'telegraph' && actor.last !== unit.action) actor.onTelegraph?.(.42);
      if (unit.action === 'hit' && actor.last !== unit.action) actor.onHit?.('attack');
      actor.last = unit.action;
      actor.update(unit.action, unit.actionTime, dt, unit);
    });
  }
  function adjustMarkers(camera) {
    for (const actor of allies) {
      const p = actor.root.position;
      const d = Math.hypot(p.x - camera.position.x, p.z - camera.position.z);
      const k = Math.min(1, d / 5);
      actor.marker.visible = d > 1.4;
      actor.marker.scale.set(.72 * k, .3 * k, 1);
    }
  }
  return { allies, sync, adjustMarkers };
}

// Keep the four camps on screen while rotating the map with the camera.
export function createSiegeMap(canvas, layout) {
  const c = canvas.getContext('2d');
  canvas.hidden = false;
  canvas.setAttribute('aria-label', '烽火戰場全圖，青色是友軍，紅色是敵軍，金圈為下一個目標');
  const ally = '#4ffff1', foe = '#ff645e', gold = '#ffdb83';
  const middle = (layout.minZ + layout.maxZ) / 2;
  const scale = 60 / Math.hypot(layout.maxX, layout.maxZ - middle);
  function dot(x, y, r, color) {
    c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2);
    c.fillStyle = color; c.fill(); c.strokeStyle = '#170f21'; c.stroke();
  }
  return (march, view, yaw) => {
    c.setTransform(2, 0, 0, 2, 128, 128);
    c.clearRect(-64, -64, 128, 128);
    c.save();
    c.rotate(yaw - Math.PI);
    c.scale(scale, scale);
    c.translate(0, -middle);
    c.fillStyle = '#63435b9a';
    c.fillRect(layout.minX, layout.minZ, layout.maxX - layout.minX, layout.maxZ - layout.minZ);
    const { sites, allies } = view;
    c.lineWidth = 1.8;
    c.strokeStyle = '#ffe1b384';
    c.beginPath();
    for (const i of [0, 1, 3, 2, 0, 3]) c.lineTo(sites[i].x, sites[i].z);
    c.moveTo(sites[1].x, sites[1].z); c.lineTo(sites[2].x, sites[2].z); c.stroke();
    const { goal } = march.hud();
    for (const s of sites) {
      c.beginPath(); c.arc(s.x, s.z, 7.5, 0, 2 * Math.PI);
      c.fillStyle = s.owner === 'ally' ? '#12657d' : '#8e2837'; c.fill();
      c.strokeStyle = s.contested || s === goal ? gold : s.owner === 'ally' ? ally : foe;
      c.stroke();
      if (s.progress > 0 && s.progress < 1) {
        c.beginPath(); c.arc(s.x, s.z, 10, -Math.PI / 2, 2 * Math.PI * s.progress - Math.PI / 2);
        c.strokeStyle = ally; c.stroke();
      }
    }
    c.lineWidth = .9;
    for (const unit of [...march.arena.enemies, ...allies]) {
      if (!unit.hp) continue;
      const p = toWorld(unit.x, unit.y);
      dot(p.x, p.z, unit.name ? 3.7 : 2.3, unit.name ? '#ff9e41' : unit.station ? foe : ally);
    }
    const h = march.arena.hero, p = toWorld(h.x, h.y);
    c.translate(p.x, p.z);
    c.rotate(Math.PI - yaw);
    c.beginPath(); c.moveTo(0, -8); c.lineTo(5, 5); c.lineTo(0, 3); c.lineTo(-5, 5); c.closePath();
    c.lineWidth = 1.5; c.strokeStyle = '#220d33'; c.fillStyle = '#fff';
    c.fill(); c.stroke();
    c.restore();
  };
}

export function clearSight(position, hero, layout) {
  const x = Math.max(layout.minX - .15, Math.min(layout.maxX + .15, position.x));
  const z = Math.max(layout.minZ - .15, Math.min(layout.maxZ + .15, position.z));
  position.y += Math.hypot(x - position.x, z - position.z) * .65;
  position.x = x; position.z = z;
  const dx = position.x - hero.x, dz = position.z - hero.z;
  const length = dx * dx + dz * dz;
  if (length < .01) return;
  for (const o of layout.obstacles) {
    const x = o.x - hero.x, z = o.z - hero.z;
    const t = Math.min(1, (x * dx + z * dz) / length);
    if (t <= 0 || Math.hypot(x - dx * t, z - dz * t) > o.radius + .25) continue;
    const ratio = Math.max(.28, t - o.radius / Math.sqrt(length));
    position.x = hero.x + dx * ratio;
    position.z = hero.z + dz * ratio;
    position.y = Math.max(position.y, hero.y + 2.55);
    break;
  }
}
