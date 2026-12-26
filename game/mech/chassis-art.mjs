// Lightweight aircraft fairings. Cross-sections run from the centreline out:
// [span, lower edge, upper edge, trailing surface, leading surface]. The two
// wide faces carry recessed intake markings and paint, without extra decals.
import * as THREE from 'three';
import { setRestPositions } from './mech-surface.mjs';

const graphite = 0x17202b, carbon = 0x0b121c, steel = 0x596775, rim = 0xb3c0c5;
const blue = 0x33495e, cobalt = 0x203e5b, orange = 0xf16e2f, ice = 0x62e2ed;
const ivory = 0xdce8ee, navy = 0x183253, teal = 0x12758b, ochre = 0xffbf46;
const slate = 0x2c3747, zinc = 0x87999e, red = 0xc94a26;
const crimson = 0x9c2f27, gold = 0xc79a35;
const cache = new Map();

function bodywork() {
  const points = [], colors = [], finish = [], decal = [];
  const tint = new THREE.Color();
  function face(side, color, a, b, c, edge = false) {
    tint.setHex(color);
    // >= .2 keeps these factory colours independent of ally unit paint swaps.
    const metal = color === steel || color === rim || color === gold, seal = color === carbon;
    for (const p of side > 0 ? [a,b,c] : [a,c,b]) {
      points.push(p[0]*side,p[1],p[2]);
      colors.push(tint.r,tint.g,tint.b);
      finish.push(metal ? .77 : .21, seal ? .72 : metal ? .31 : .42, edge ? .7 : 0, 14);
      decal.push(0,0,0,1);
    }
  }
  function ring([x,lo,hi,back,front]) {
    const y = Math.min((hi-lo)*.19,.17), z = Math.min((front-back)*.21,.21);
    return [[x,lo,back+z],[x,lo,front-z],[x,lo+y,front],[x,hi-y,front],
      [x,hi,front-z],[x,hi,back+z],[x,hi-y,back],[x,lo+y,back]];
  }
  function shell(s, color, first, ...next) {
    let a = ring(first);
    for (let i=1;i<7;i++) face(s,color,a[0],a[i],a[i+1]);
    for (const station of next) {
      const b = ring(station);
      for (let i=0;i<8;i++) {
        const j = (i+1)%8, edge = i%2 === 1;
        face(s,color,a[i],b[i],b[j],edge);
        face(s,color,a[i],b[j],a[j],edge);
      }
      a = b;
    }
    for (let i=1;i<7;i++) face(s,color,a[0],a[i+1],a[i]);
  }
  // Coordinates on a single flat span, in fractions of the exposed face.
  function paint(s, start, end, color, u, v, w, h, slope = 0) {
    const a = ring(start), b = ring(end);
    for (const k of [2,7]) {
      function at(x,y) {
        const lerp = (p,q,t) => p+(q-p)*t;
        const level = r => lerp(r[k][1],r[k===2 ? 3 : 6][1],y);
        return [lerp(a[k][0],b[k][0],x), lerp(level(a),level(b),x),
          lerp(a[k][2],b[k][2],x)+(k===2 ? .013 : -.013)];
      }
      const p = at(u,v), q = at(u+w,v+slope), r = at(u+w,v+slope+h), t = at(u,v+h);
      face(s,color,p,k===2 ? q : r,k===2 ? r : q);
      face(s,color,p,k===2 ? r : t,k===2 ? t : r);
    }
  }
  function finishGeometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(points,3));
    g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
    g.setAttribute('pbr',new THREE.Float32BufferAttribute(finish,4));
    g.setAttribute('dcl',new THREE.Uint8BufferAttribute(decal,4));
    g.computeVertexNormals();
    return g;
  }
  return { shell, paint, finishGeometry };
}

function thrusterWing(s, {shell,paint}) {
  shell(s,steel,[-.41,-.75,.58,-.69,.67],[.68,-.84,.88,-.68,.53],[1.35,-.27,.62,-.5,.16]);
  const root = [.35,-.42,1.21,-.83,.46], bend = [2.36,.54,3.05,-2.06,-1.22], tip = [5.28,4.06,4.61,-4.13,-3.78];
  shell(s,ivory,root,bend,tip);
  paint(s,root,bend,carbon,.07,.12,.61,.5,.11);
  paint(s,root,bend,gold,.12,.79,.55,.053,.05);
  paint(s,root,bend,graphite,.77,.04,.022,.92);
  for (let i=0;i<4;i++) paint(s,root,bend,steel,.13+i*.14,.15+i*.025,.044,.42);
  paint(s,bend,tip,graphite,.015,.045,.925,.44,.17);
  paint(s,bend,tip,rim,.015,.54,.52,.025,.095);
  paint(s,bend,tip,crimson,.53,.11,.125,.82);
  paint(s,bend,tip,ivory,.68,.17,.026,.71);
  for (let i=0;i<2;i++) paint(s,bend,tip,steel,.18+i*.09,.17,.022,.18);
  shell(s,steel,[.44,1.22,1.42,-.68,.32],[2.36,3.05,3.25,-2,-1.34],[5.28,4.61,4.67,-4.06,-3.84]);
  shell(s,graphite,[.36,-.77,-.41,-.89,.35],[2.3,.09,.42,-2.01,-1.34],[4.28,2.42,2.52,-3.69,-3.42]);
  // A second, swept-down vane leaves a daylight slot beneath the main spar.
  const vane = [1.01,-1.92,-.65,-1.58,-.56], end = [2.76,-2.83,-2.5,-3.59,-3.36];
  shell(s,cobalt,[.14,-1.37,-.34,-.64,.51],vane,end);
  paint(s,vane,end,crimson,.72,.12,.13,.76);
  paint(s,vane,end,steel,.09,.58,.21,.12,.11);
}

function sprintWing(s, {shell,paint}) {
  shell(s,navy,[-.52,-.51,.42,-.68,.47],[.93,-.71,.61,-.95,.58],[1.8,-.17,.35,-1.54,-.21]);
  const root = [.43,-.46,.79,-.86,.83], turn = [2.61,.59,2.5,-2.36,-1.42], tip = [5.62,2.36,2.64,-4.97,-4.7];
  shell(s,ivory,root,turn,tip);
  paint(s,root,turn,navy,.12,.14,.88,.33,-.08);
  paint(s,turn,tip,navy,0,.06,.81,.25,.47);
  paint(s,turn,tip,teal,.03,.45,.93,.16,.26);
  paint(s,turn,tip,ochre,.74,.13,.085,.70);
  paint(s,root,turn,teal,.17,.75,.67,.10,-.22);
  for (let i=0;i<3;i++) paint(s,root,turn,ice,.27+i*.11,.18,.06,.17);
  shell(s,teal,[.89,-.62,-.18,-1.62,-.2],[2.57,.08,.59,-2.61,-1.81],[4.44,.92,1.08,-4.46,-4.14]);
  shell(s,ivory,[.63,.74,.94,-.94,.42],[2.13,2.47,2.99,-2.39,-1.74],[2.61,2.68,3.42,-2.86,-2.54]);
}

function stabilizer(s,{shell,paint}) {
  shell(s,steel,[-.46,-1.04,.52,-.81,.74],[.86,-1.05,.94,-.78,.58],[1.67,-.4,.3,-1.09,-.19]);
  const base = [.3,-.37,1.45,-.92,.69], keel = [1.26,-.64,4.61,-1.92,-.38], edge = [2.21,1.23,4.98,-2.54,-1.56];
  shell(s,slate,base,keel,edge);
  paint(s,keel,edge,red,0,.72,1,.125,-.095);
  paint(s,keel,edge,rim,0,.68,1,.015,-.095);
  paint(s,keel,edge,carbon,.11,.22,.75,.32,-.14);
  for (let i=0;i<4;i++) paint(s,keel,edge,zinc,.16,.25+i*.078,.65,.019,-.125);
  shell(s,zinc,[2.21,1.23,4.98,-2.54,-1.56],[2.48,1.61,4.94,-2.68,-1.8],[2.66,2.08,4.34,-2.64,-2.12]);
  const a = [.66,-1.41,-.68,-1.43,.28], b = [2.26,-1.22,.91,-2.37,-1.18], c = [3.54,-.31,.54,-2.99,-2.23];
  shell(s,graphite,a,b,c);
  paint(s,b,c,red,.56,.04,.24,.9);
  paint(s,b,c,zinc,.07,.23,.26,.62);
  paint(s,base,keel,carbon,.18,.13,.69,.57,-.03);
  paint(s,base,keel,orange,.27,.25,.19,.25);
  paint(s,base,keel,steel,.51,.24,.15,.26);
}

function interceptor(s,{shell,paint}) {
  // Leave the centre clear for the existing boarding hatch and markings.
  shell(s,graphite,[1.12,1.17,1.66,.99,2.03],[2.14,1.49,2.77,.56,1.97],[2.76,2.32,3.06,.01,1.69]);
  const a = [1.21,1.23,1.48,1.63,2.13], b = [2.18,1.66,2.43,1.13,2.12];
  shell(s,navy,a,b,[2.72,2.33,2.72,.84,1.76]);
  paint(s,a,b,crimson,.16,.38,.83,.26);
  const c = [2.06,2.93,3.47,.46,1.95], d = [3.29,3.22,4.07,-.81,1.54], e = [4.69,3.76,4.07,-1.87,-.92];
  shell(s,ivory,c,d,e);
  paint(s,c,d,carbon,.18,.18,.67,.38,.05);
  for (let i=0;i<4;i++) paint(s,c,d,steel,.25+i*.135,.24,.045,.3);
  paint(s,d,e,crimson,.09,.11,.19,.79);
  paint(s,d,e,rim,.32,.11,.06,.78);
  shell(s,steel,[2.08,2.87,2.95,.6,1.83],[3.29,3.08,3.23,-.72,1.44],[4.51,3.64,3.74,-1.61,-.89]);
  shell(s,navy,[3.04,2.46,3.19,-1.27,.83],[3.87,2.63,3.28,-1.7,.14],[4.21,2.86,3.24,-2.03,-.8]);
}

function pursuit(s,{shell,paint}) {
  // Broad, shallow cheek intakes wrap around a projecting centre fairing.
  const a = [.49,2.03,3.22,1.68,2.53], b = [1.39,1.87,3.61,1.76,2.60], c = [2.63,3.54,4.25,.71,1.87];
  shell(s,navy,a,b,c);
  paint(s,a,b,carbon,.13,.16,.74,.67);
  for(let i=0;i<3;i++) paint(s,a,b,steel,.21,.24+i*.20,.57,.056);
  paint(s,b,c,teal,.03,.09,.9,.23,.16);
  const d = [.46,3.18,3.44,1.73,2.54], e = [1.29,3.48,3.81,1.68,2.67], f = [2.81,4.15,4.53,.66,1.72];
  shell(s,ivory,d,e,f);
  paint(s,e,f,teal,.71,.12,.12,.74);
  shell(s,ivory,[0,1.51,4.21,1.83,2.95],[.24,1.69,4.12,1.72,2.9],[.58,2.48,3.43,1.42,2.62]);
  shell(s,teal,[0,2.21,2.88,2.83,3.02],[.29,2.55,2.93,2.74,2.96]);
  shell(s,ivory,[1.15,1.61,1.8,1.67,2.46],[1.78,2.1,2.34,1.33,2.18],[2.77,3.58,3.74,.6,1.60]);
  shell(s,navy,[1.42,4.4,4.6,-1.76,.4],[1.96,4.71,5.52,-2.13,-.3],[2.63,4.93,5.74,-2.46,-1.4]);
}

function bastion(s,{shell,paint}) {
  const a = [.69,1.79,3.41,1.27,2.44], b = [1.28,1.45,3.53,1.28,2.72], c = [2.38,2.03,3.96,.84,2.32];
  shell(s,slate,a,b,c);
  paint(s,b,c,carbon,.05,.23,.91,.68);
  for (let i=0;i<4;i++) paint(s,b,c,steel,.12,.31+i*.145,.77,.055);
  paint(s,b,c,red,.1,.04,.81,.082);
  const shoulder = [1.42,3.51,4.34,1.49,2.57], ridge = [2.32,3.92,4.77,.64,2.31];
  shell(s,zinc,[.4,3.09,3.71,1.71,2.55],shoulder,ridge,[2.86,4.16,4.57,-.41,1.57]);
  paint(s,shoulder,ridge,red,.53,.03,.26,.94);
  paint(s,shoulder,ridge,graphite,.44,.03,.053,.94);
  shell(s,graphite,[0,1.17,3.24,1.04,2.61],[.63,1.54,3.22,1.58,2.64],[.89,1.96,3.36,1.49,2.45]);
  shell(s,steel,[0,1.5,2.87,2.41,2.79],[.48,1.7,2.93,2.43,2.74]);
  shell(s,red,[0,2.86,3.37,2.2,2.84],[.48,2.94,3.42,2.11,2.79]);
  shell(s,slate,[1.42,4.27,4.72,-1.83,.89],[2.26,4.61,5.42,-2.19,.68],[3.38,4.93,5.8,-2.46,-.81]);
}

function helmet(s,{shell,paint},name) {
  if (name==='蒼焰') {
    shell(s,ivory,[0,1.26,1.44,1.11,1.75],[.61,1.36,1.65,.37,1.57],[1.01,1.48,1.57,-.67,.4]);
    const a=[.67,.47,1.17,.13,1.44], b=[1.02,.61,1.38,-.71,.96];
    shell(s,graphite,a,b,[1.12,1.06,1.4,-1.08,-.61]);
    paint(s,a,b,crimson,.12,.77,.76,.09);
    // V 字天線與額頭紅色感測座
    shell(s,crimson,[0,.86,1.24,1.82,2.12],[.19,.94,1.2,1.78,2.04]);
    shell(s,gold,[.13,1.08,1.34,1.86,2.04],[.72,1.55,1.76,1.66,1.76],[1.86,2.62,2.66,1.16,1.21]);
  } else {
    const light = name==='白隼', shellColor = light ? ivory : zinc;
    shell(s,shellColor,[0,1.33,1.6,1.24,1.96],[.89,1.54,2.06,.6,1.56],[1.43,1.6,1.89,-.94,.79]);
    const l = [.94,.31,.85,.61,1.27], r = [1.53,.37,1.53,-.91,.73];
    shell(s,light ? teal : slate,l,r,[1.71,.81,1.67,-1.24,-.55]);
    paint(s,l,r,light ? ivory : orange,.12,.28,.75,.12,.25);
    if (!light) shell(s,slate,[0,1.63,1.93,.91,1.79],[.52,1.89,2.45,-.65,1.45],[.85,2.07,2.33,-1.08,.16]);
  }
}

function surfaces(name) {
  if (cache.has(name)) return cache.get(name);
  const chest = bodywork(), helm = bodywork();
  const wing = name==='蒼焰' ? thrusterWing : name==='白隼' ? sprintWing : stabilizer;
  const sides = [-1,1].map(s => {
    if (name==='蒼焰') interceptor(s,chest);
    else if (name==='白隼') pursuit(s,chest);
    else bastion(s,chest);
    helmet(s,helm,name);
    const panel = bodywork();
    wing(s,panel);
    return panel.finishGeometry();
  });
  const geometry = { chest:chest.finishGeometry(), head:helm.finishGeometry(), sides };
  cache.set(name,geometry);
  return geometry;
}

const mounts = { 蒼焰:[2.02,3.48,-3.13], 白隼:[1.89,4.47,-3.15], 斑鳩:[1.81,3.94,-3.13] };

// 靜止座標只看骨架的位置（不含動作旋轉），污損與分件才會固定在零件上。
function restOf(mesh) {
  if (mesh.geometry.attributes.restPos) return;
  const at = new THREE.Matrix4(), sum = mesh.position.clone();
  for (let o = mesh.parent; o && o.parent; o = o.parent) sum.add(o.position);
  setRestPositions(mesh.geometry, at.setPosition(sum));
}

// Geometry is immutable and shared. Each pilot has private transforms, so a
// wing on a parked ally never follows the player's current flight animation.
export function fitAirframe(m, name, material) {
  if (m.airframe === name) return;
  if (m.airframe) {
    for (const mesh of m.meshes) if (mesh.userData.fairing) mesh.removeFromParent();
    m.meshes = m.meshes.filter(o=>!o.userData.fairing);
    m.airframe = m.wings = null;
  }
  if (!Object.hasOwn(mounts,name)) return;
  const shape = surfaces(name);
  function attach(parent, geometry, part) {
    const mesh = new THREE.Mesh(geometry,material);
    mesh.name = 'Airframe ' + part;
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.userData.mech = m;
    mesh.userData.fairing = true;
    parent.add(mesh);
    m.meshes.push(mesh);
    return mesh;
  }
  restOf(attach(m.bones.torso,shape.chest,'chest'));
  restOf(attach(m.bones.head,shape.head,'helmet'));
  const [x,y,z] = mounts[name];
  m.wings = shape.sides.map((geometry,i)=>{
    const sx = i ? 1 : -1;
    const g = attach(m.bones.back,geometry,i ? 'port' : 'starboard');
    g.position.set(sx*x,y,z);
    restOf(g);
    return {g,sx};
  });
  m.airframe = name;
}
