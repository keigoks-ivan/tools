import * as THREE from 'three';
import { gridSlot } from './race.mjs?v=apex-21';
import { CITY_ROAD_PROFILES } from './world-city-roadmarkings.js?v=city-drive-17';
import { urbanJunctionAt } from './world-city-urban-details.js?v=city-drive-17';
import { taipeiJunctionAt } from './world-city-taipei-streets.js?v=city-drive-17';

// Pick the strongest change of heading in each braking zone. Working in
// metres keeps the signs consistent across short hairpins and long sweepers.
export function cornerZones(track) {
  const candidates = [];
  for (let s = 0; s < track.length; s += 6) {
    const delta = track.sample(s + 24).heading - track.sample(s - 24).heading;
    const turn = Math.atan2(Math.sin(delta), Math.cos(delta));
    if (Math.abs(turn) > .41) candidates.push({ s, turn });
  }
  const corners = [];
  for (const c of candidates.sort((a,b) => Math.abs(b.turn) - Math.abs(a.turn))) {
    if (corners.every(b => Math.min(Math.abs(b.s - c.s), track.length - Math.abs(b.s - c.s)) > 124)) corners.push(c);
  }
  return corners.sort((a,b) => a.s - b.s);
}

// Local event colours are confined to the sponsor panels. Brake boards and
// marshal signals keep the same meanings in every country.
const liveries = {
  costa: ['#135e75','#cb6435'], alpine: ['#1c443e','#bc3524'], canyon: ['#803822','#ba751e'], grandprix: ['#101c30','#ba1738'],
  taipei: ['#104d54','#ae342c'], kualalumpur: ['#0e5957','#9d7222'], kobe: ['#19324f','#be2b25'], london: ['#153e34','#76223b'],
  sydney: ['#154365','#b57c21'], goldcoast: ['#006b80','#be652b'], melbourne: ['#183c2c','#8b3536'], paris: ['#20375c','#913c43'],
  prague: ['#603035','#8d6738'], newcastle: ['#202e34','#3f6960'], bangkok: ['#4d2c56','#995625'], sanfrancisco: ['#26394d','#ba4023'],
  newyork: ['#142949','#bb6216'], vancouver: ['#0d4146','#377366'], hanoi: ['#94372c','#866529'], lisbon: ['#1b5175','#ae7424'],
  marseille: ['#275471','#267e88'], nice: ['#165077','#a4444a'], warwick: ['#403739','#6e3140'],
};

function raceArtwork(track) {
  const canvas = document.createElement('canvas'); canvas.width = 2048; canvas.height = 512;
  const ctx = canvas.getContext('2d'), ink = '#0c1d2a', amber = '#ffbc39', paper = '#f9f8ee';
  ctx.fillStyle = ink; ctx.fillRect(0,0,2048,512);
  ctx.fillStyle = amber; ctx.fillRect(0,168,2048,9);
  ctx.fillStyle = '#213344'; ctx.fillRect(0,0,2048,6);
  const text = (value,x,y,size,color,limit) => {
    ctx.fillStyle = color; ctx.textAlign = 'center'; ctx.font = 'italic 900 ' + size + 'px Arial';
    ctx.fillText(value,x,y,limit);
  };
  for (let i=0;i<6;i++) for (let j=0;j<4;j++) if ((i+j)%2===0) {
    ctx.fillStyle = paper;
    for (const x of [22,1804]) ctx.fillRect(x+i*37,12+j*37,37,37);
  }
  const label = track.id === 'grandprix' ? 'INTERNATIONAL CIRCUIT' : track.name.toUpperCase();
  text('APEX',476,126,116,amber,360);
  text(label,1210,125,104,paper,1000);
  for (const [i, distance] of ['100','50'].entries()) {
    ctx.fillStyle = paper; ctx.fillRect(i*300+4,193,292,203);
    ctx.fillStyle = '#ec5834'; ctx.fillRect(i*300+4,193,292,21);
    text(distance,i*300+150,365,164,ink,256);
  }
  for (const side of [-1,1]) {
    const x = side < 0 ? 841 : 1321;
    ctx.fillStyle = amber; ctx.fillRect(x-236,193,472,203);
    ctx.fillStyle = ink;
    for (const offset of [-146,0,146]) {
      ctx.beginPath();
      for (const [u,v] of [[-67,-101],[13,-101],[83,0],[13,101],[-67,101],[3,0]]) ctx.lineTo(x+offset+u*side,295+v);
      ctx.closePath(); ctx.fill();
    }
  }
  for (let i=0;i<4;i++) {
    const x=i*512;
    ctx.fillStyle = liveries[track.id][i%2]; ctx.fillRect(x,408,512,104);
    ctx.fillStyle = '#e5dcc5'; ctx.fillRect(x,408,512,3); ctx.fillRect(x,506,512,3);
    text(i%2 ? 'APEX' : label, x+256,487,i%2 ? 86 : 72,paper,450);
  }
  const map = new THREE.CanvasTexture(canvas); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4;
  return map;
}

function fanSections(group, track, mobile, crowd, corners) {
  const positions = [], uv = [], colors = [], indices = [];
  const gp = track.id === 'grandprix', slots = [];
  for (const side of [-1,1]) {
    for (const s of [-25,-14,-5,8,19,30,46,58,77,96]) slots.push([s,side]);
  }
  for (const {s, turn} of corners) {
    if (s < 175 || s > track.length - 120) continue;
    for (const offset of (mobile ? [-32,35] : [-39,-28,29,41])) slots.push([s + offset, -Math.sign(turn)]);
  }
  for (const [i,[s,side]] of slots.entries()) {
    if (track.id === 'taipei' ? taipeiJunctionAt(track,s,5) : urbanJunctionAt(track,s,5)) continue;
    const center = track.sample(s);
    if (Math.abs(center.curvature) > .022) continue;
    const row = (i + (side > 0 ? 1 : 0)) % 2, flip = i % 3 === 0;
    const h = 1.92 + .09 * Math.cos(i * 31), shade = .75 + .16 * Math.sin(i * 49);
    // Contiguous sections turn with the barrier, including on graded streets.
    const breaks = [0,.25,.5,.75,1];
    for (let j = 0; j < breaks.length - 1; j++) {
      const k = positions.length / 3;
      for (const edge of [j,j+1]) {
        const u = breaks[edge], p = track.sample(s + (u - .5) * h * 3.25);
        const x = side * (track.wallOffset + 1.12 + .53 * (i%2) - .54 * u + .14 * Math.sin(u * Math.PI));
        for (const v of [0,1]) {
          positions.push(p.x+p.nx*x, p.y+(gp ? -.35 : .07)+v*h, p.z+p.nz*x);
          uv.push(.003 + .994 * (flip ? 1-u : u), (1-row+.006+.988*v)/2);
          const light = shade * (v ? 1 : .38);
          colors.push(light,light,light);
        }
      }
      indices.push(k,k+2,k+1,k+1,k+2,k+3);
    }
  }
  const geo = new THREE.BufferGeometry();
  for (const [name,values,size] of [['position',positions,3],['uv',uv,2],['color',colors,3]]) geo.setAttribute(name,new THREE.Float32BufferAttribute(values,size));
  geo.setIndex(indices); geo.computeVertexNormals();
  const mat = new THREE.MeshLambertMaterial({ map:crowd, emissiveMap:crowd, emissive:'#ffffff', emissiveIntensity:.19, alphaTest:.49, vertexColors:true, side:THREE.DoubleSide });
  const mesh = new THREE.Mesh(geo,mat); mesh.name = 'Trackside spectators';
  mesh.receiveShadow = true; mesh.castShadow = !mobile; group.add(mesh);
}

function spectators(group, track, mobile) {
  const skin = ['#b57652','#83523d','#d69061','#f2c6a3','#efb585'];
  const shirts = ['#bd292c','#f9b029','#d6d3c7','#49607b','#226383','#576049','#222d42','#ae4339'];
  const parts = [], up = new THREE.Vector3(0,1,0);
  let seed = 4986;
  const rand = () => { seed = (Math.imul(seed,1664525)+1013904223) >>> 0; return seed/4294967296; };
  const pick = list => list[Math.floor(rand()*list.length)];
  for (const s of [-20,-11,5,12,26,39,56,69,81,105]) for (const side of [-1,1]) {
    if (mobile && (s > 36 || s < -12)) continue;
    const junction = track.id === 'taipei' ? taipeiJunctionAt(track,s,5) : urbanJunctionAt(track,s,5);
    if (junction && (junction.cross || junction.side === side || junction.sides?.includes(side))) continue;
    const count = mobile ? 3 : 4+Math.floor(rand()*5);
    for (let i=0;i<count;i++) {
      const p = track.sample(s + i*.84), r = side*(track.wallOffset + .89 + rand()*.26);
      const base = new THREE.Vector3(p.x+p.nx*r,p.y+.1,p.z+p.nz*r), size = .91+rand()*.18;
      const yaw = new THREE.Quaternion().setFromAxisAngle(up,p.heading-side*1.57+(rand()-.5)*.75);
      const point = (x,y,z) => new THREE.Vector3(x,y,z).multiplyScalar(size).applyQuaternion(yaw).add(base);
      function limb(a,b,w,d,color) {
        const delta = b.clone().sub(a), mid = a.clone().lerp(b,.5);
        const q = new THREE.Quaternion().setFromUnitVectors(up,delta.clone().normalize()).multiply(yaw);
        parts.push([new THREE.Matrix4().compose(mid,q,new THREE.Vector3(w*size,delta.length(),d*size)),new THREE.Color(color)]);
      }
      const face = pick(skin), shirt = pick(shirts), jeans = pick(['#1a2231','#444952','#344664','#746357']);
      const wave = rand() > .62, photo = !wave && rand()>.55;
      const hair = pick(['#342524','#292125','#694839','#b98f59']), cap = rand()>.64;
      limb(point(0,.83,0),point(0,1.42,.035),.41,.26,shirt);
      limb(point(0,1.46,.04),point(0,1.37,.04),.39,.22,shirt);
      limb(point(0,1.42,.04),point(0,1.54,.05),.132,.14,face);
      limb(point(0,1.485,.085),point(0,1.575,.06),.166,.18,face);
      limb(point(0,1.545,.055),point(0,1.698,.06),.185,.22,face);
      limb(point(0,1.57,-.015),point(0,1.705,-.012),.182,.119,hair);
      limb(point(0,1.765,.038),point(0,1.67,.044),.21,.235,cap ? shirt : hair);
      if (cap) limb(point(0,1.667,.176),point(0,1.69,.172),.18,.11,shirt);
      if (!mobile) {
        limb(point(0,1.586,.152),point(0,1.625,.165),.16,.039,'#252328');
        limb(point(0,1.555,.17),point(0,1.61,.174),.036,.035,face);
      }
      for (const k of [-1,1]) {
        const toe = point(k*.15,.06,.025);
        limb(toe,point(k*.095,.89,0),.164,.18,jeans);
        limb(point(k*.15,0,.07),point(k*.15,.105,.07),.145,.285,'#202326');
        const raised = wave && k>0;
        const elbow = raised ? point(k*.41,1.55,.09) : photo ? point(k*.22,1.22,.24) : point(k*.25,1.08,.08);
        const hand = raised ? point(k*.44,1.93,.13) : photo ? point(k*.085,1.62,.36) : point(k*.2,.78,.19);
        limb(point(k*.175,1.415,.018),elbow,.131,.133,shirt);
        limb(hand,elbow,.099,.103,face);
        limb(hand,hand.clone().lerp(elbow,.21),.104,.111,face);
      }
      if (photo) limb(point(0,1.565,.372),point(0,1.66,.372),.174,.035,'#1b1d22');
    }
  }
  const mesh = new THREE.InstancedMesh(new THREE.CylinderGeometry(.52,.415,1,mobile ? 5 : 8),
    new THREE.MeshStandardMaterial({ roughness:.86 }),parts.length);
  parts.forEach(([matrix,color],i) => { mesh.setMatrixAt(i,matrix); mesh.setColorAt(i,color); });
  mesh.castShadow = !mobile; mesh.receiveShadow = true; mesh.name = 'Start straight spectators'; group.add(mesh);
}

export function addCircuit({ scene, track, mobile, crowd, crossings = [] }) {
  const group = new THREE.Group(); group.name = 'Race control'; scene.add(group);
  const corners = cornerZones(track);
  if (crowd) fanSections(group, track, mobile, crowd, corners);
  else if (Object.hasOwn(CITY_ROAD_PROFILES,track.id)) spectators(group, track, mobile);
  const boxes = [], pos = [], uv = [], indices = [];
  const steel = '#46535a', dark = '#15202a', amber = '#ffb22e';
  function point(p, x, y, z = 0) {
    return new THREE.Vector3(p.x+p.nx*x-p.nz*z, p.y+y, p.z+p.nz*x+p.nx*z);
  }
  function bar(a, b, w, h, color) {
    const d = b.clone().sub(a), mid = a.clone().lerp(b,.5);
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.atan2(d.y,Math.hypot(d.x,d.z)),Math.atan2(d.x,d.z),0,'YXZ'));
    boxes.push([new THREE.Matrix4().compose(mid,q,new THREE.Vector3(w,h,d.length())),new THREE.Color(color)]);
  }
  function face(a,b,h,x,y,w,height) {
    const k = pos.length / 3;
    for (const v of [a,b]) pos.push(v.x,v.y,v.z, v.x,v.y+h,v.z);
    const bottom = 1-(y+height-1)/512, top = 1-(y+1)/512;
    for (const u of [(x+1)/2048,(x+w-1)/2048]) uv.push(u,bottom,u,top);
    indices.push(k,k+2,k+1, k+1,k+2,k+3);
  }
  const gp = track.id === 'grandprix', start = track.sample(gp ? 20 : 0), span = track.wallOffset + .65;
  if (!gp) {
    for (const side of [-1,1]) {
      const x = side * span;
      for (const z of [-.48,.48]) bar(point(start,x,0,z),point(start,x,7.35,z),.18,.18,steel);
      for (let i=0;i<6;i++) bar(point(start,x,i+.22,-.48),point(start,x,i+1.22,.48),.1,.1,steel);
      bar(point(start,x,.06),point(start,x,1.22),.65,1.25,dark);
      bar(point(start,x,1.22),point(start,x,1.4),.66,1.26,amber);
      const y = side * .55;
      face(point(start,-side*span,5.7,y),point(start,side*span,5.7,y),1.66,0,0,2048,180);
    }
    bar(point(start,-span,6.52),point(start,span,6.52),1.08,1.66,dark);
    bar(point(start,-span-.18,7.40),point(start,span+.18,7.40),1.24,.10,steel);
  }
  for (const {kind,p} of crossings) {
    if (kind !== 'timing') continue;
    for (const side of [-1,1]) {
      face(point(p,-side*12,7,side*2.03),point(p,side*12,7,side*2.03),2.34,0,0,2048,180);
    }
    for (let i=-2;i<=2;i++) bar(point(p,i*1.1,5.19,-1.64),point(p,i*1.1,5.78,-1.64),.8,.32,dark);
  }
  const lampY = gp ? 6.46 : 5.26;
  const lights = new THREE.InstancedMesh(new THREE.CylinderGeometry(.19,.19,.09,18).rotateX(Math.PI/2),
    new THREE.MeshBasicMaterial({ toneMapped: false }),5);
  for (let i=0;i<5;i++) {
    const x = (i-2)*(gp ? 1 : .67);
    bar(point(start,x,lampY-.36,-.35),point(start,x,lampY+.45,-.35),.64,.46,dark);
    lights.setMatrixAt(i,new THREE.Matrix4().makeRotationY(start.heading).setPosition(point(start,x,lampY,-.62)));
  }
  group.add(lights);
  let last = -1;
  function setStartLights(race) {
    const phase = !race || race.time > 2 ? 0 : race.countdown <= 0 ? 6 : 1 + Math.floor((3-race.countdown)*5/3);
    if (last === phase) return;
    last = phase;
    for (let i=0;i<5;i++) lights.setColorAt(i,new THREE.Color(phase === 6 ? '#28ff88' : i<phase ? '#ff2617' : '#351c1d'));
    lights.instanceColor.needsUpdate = true;
  }
  setStartLights(null);

  for (let i=0;i<5;i++) {
    const { distance, offset } = gridSlot(track,i);
    const a = track.sample(distance+2.53), b = track.sample(distance-2.6);
    bar(point(a,offset-1.28,.066),point(a,offset+1.28,.066),.14,.008,'#efede2');
    for (const x of [offset-1.23,offset+1.23]) {
      bar(point(a,x,.066),point(track.sample(distance+1.5),x,.066),.1,.008,'#efede2');
      bar(point(b,x,.066),point(track.sample(distance-2),x,.066),.1,.008,'#efede2');
    }
  }
  for (const {s,turn} of corners) {
    const side = -Math.sign(turn);
    for (const d of [-100,-50,-14,0,14]) {
      const p = track.sample(s+d), arrow = d > -50;
      if (Math.min(p.s,track.length-p.s)<9) continue;
      const x = side*(track.wallOffset+(arrow ? 1.11 : .66));
      const yaw = side*(arrow ? .77 : .28), w = arrow ? 2.46 : 1.42;
      const dx = Math.cos(yaw)*w/2, dz = Math.sin(yaw)*w/2;
      const a = point(p,x+dx,1.06,-dz), b = point(p,x-dx,1.06,dz);
      bar(point(p,x,.05),point(p,x,2.03),.105,.105,steel);
      const rect = arrow ? [side<0 ? 605 : 1085,193,472,203] : [d===-100 ? 4 : 304,193,292,203];
      face(a,b,1.04,...rect);
      bar(point(p,x+dx,1.58,.07-dz),point(p,x-dx,1.58,.07+dz),.072,1.08,dark);
    }
  }
  // Longitudinal barrier skins follow the outer edge with the proper grade.
  for (const side of [-1,1]) {
    for (let s=0;s+4<track.length;s+=4) {
      const middle = track.sample(s+2);
      if (s>76 && s<track.length-55 && middle.curvature*side > -.006) continue;
      const x = side*(track.wallOffset-.31);
      const a = point(track.sample(s),x,.185), b = point(track.sample(s+3.92),x,.185);
      face(side>0 ? a : b,side>0 ? b : a,.47,Math.floor(s/8)%2*512,408,512,104);
    }
  }
  const hardware = new THREE.InstancedMesh(new THREE.BoxGeometry(),new THREE.MeshStandardMaterial({ roughness:.66, metalness:.14 }),boxes.length);
  boxes.forEach(([matrix,color],i) => { hardware.setMatrixAt(i,matrix); hardware.setColorAt(i,color); });
  hardware.castShadow = hardware.receiveShadow = true; group.add(hardware);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2)); geometry.setIndex(indices); geometry.computeVertexNormals();
  const panels = new THREE.Mesh(geometry,new THREE.MeshStandardMaterial({ map:raceArtwork(track), roughness:.52, side:THREE.DoubleSide }));
  panels.receiveShadow = true; group.add(panels);
  return setStartLights;
}
