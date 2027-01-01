// 突擊戰的機槍座、野戰砲、沙包：模型跟餘燼同一批（dev/yard-src、ember/assets），用到的章節才下載
import * as THREE from 'three';
import { loadPack, solo, scrapMaterial } from '../ember/scrap.mjs';

const packs = new Map(), pack = (n) => { if (!packs.has(n)) packs.set(n, loadPack(new URL(`../ember/assets/${n}.bin`, import.meta.url).href)); return packs.get(n); };
let M = null;
export async function dress(post, mats, models) {
  const big = post.g.kind === 'cannon', [road, shore] = await Promise.all([big ? null : pack('road'), pack('shore')]), rust = { map: mats.rust.map, normalMap: mats.rust.normalMap };
  M ||= { gun: scrapMaterial(rust, { wear: .14, panel: 1.7, tint: [.46, .52, .44] }) };
  if (big) {
    const base = solo(shore.gunBase, M.gun, '野戰砲座'), tube = solo(shore.gunBarrel, M.gun, '野戰砲管'); base.scale.setScalar(.46); tube.scale.setScalar(.40); tube.position.set(0, -.22, .35); post.turret.add(base); post.kick.add(tube);
  } else { post.turret.add(solo(road.tBase, M.gun, '機槍座')); post.kick.add(solo(road.tGun, M.gun, '雙管機槍')); }
  // 沙包：場景裡同一種麻布袋，圍成半圈疊五層，一層層錯開
  const bag = post.bags.length && models?.get('cement_bag'); if (!bag) return; const at = [], R = 1.42, n = 6, rnd = (i) => (Math.sin(i * 127.1) * 43758.5) % 1, q = new THREE.Quaternion(), e = new THREE.Euler(0, 0, 0, 'YXZ');
  for (let r = 0; r < 5; r++) for (let i = 0; i < n + (r % 2 ? 0 : 1); i++) for (const d of r < 2 ? [-.2, .22] : [0]) { const a = post.g.yaw + (i - n / 2 + (r % 2 ? .5 : 0)) * .44, k = at.length; at.push(new THREE.Matrix4().compose(new THREE.Vector3(Math.sin(a) * (R + d), r * .16, Math.cos(a) * (R + d)), q.setFromEuler(e.set(0, a + Math.PI / 2 + rnd(k) * .12, rnd(k + 9) * .06)), new THREE.Vector3(1, 1.05, 1))); }
  for (const p of bag.parts) { const m = new THREE.InstancedMesh(p.geo, p.mat, at.length); at.forEach((x, i) => m.setMatrixAt(i, x)); m.name = '機槍座・沙包'; m.castShadow = m.receiveShadow = true; post.root.add(m); }
}
